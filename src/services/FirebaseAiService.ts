/**
 * FirebaseAiService — gọi Gemini qua Firebase AI Logic.
 *
 * - Không chứa Gemini API Key trong trình duyệt.
 * - Tự khởi tạo Firebase App Check + đăng nhập ẩn danh trước khi gọi AI.
 * - Dùng chung chuẩn lỗi với GeminiService để UI chỉ cần xử lý một bộ mã lỗi.
 */
import { getApp, getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import { initializeAppCheck, ReCaptchaEnterpriseProvider } from 'firebase/app-check';
import { getAuth, signInAnonymously, type Auth } from 'firebase/auth';
import {
  getAI,
  getGenerativeModel,
  GoogleAIBackend,
  type AI,
  type GenerationConfig,
} from 'firebase/ai';
import {
  FIREBASE_APP_CHECK_DEBUG_TOKEN,
  FIREBASE_APP_CHECK_SITE_KEY,
  FIREBASE_PUBLIC_CONFIG,
  HOSTED_GEMINI_MODEL,
  IS_DEV_BUILD,
} from '../config/firebase';
import type {
  AnalysisBridgeContext,
  AnalysisThread,
  AiErrorCode,
  AiRetryAttempt,
  AiServiceErrorDetails,
  PalaceAnalysis,
  PalaceName,
  ZiweiChart,
} from '../core/types/ZiweiTypes';
import { analyzeSchema, PromptBuilder, type StructuredAiResponse } from './PromptBuilder';
import type {
  GeminiAnalyzeOptions,
  GeminiChatOptions,
  GeminiChatSession,
} from './GeminiService';

class HostedFirebaseAiError extends Error implements AiServiceErrorDetails {
  code: AiErrorCode;
  retryable: boolean;
  suggestedAction: string;
  status?: number;
  modelName?: string;
  attemptNumber?: number;
  maxAttempts?: number;
  retryAfterMs?: number;

  constructor(details: AiServiceErrorDetails) {
    super(details.message);
    this.name = 'HostedFirebaseAiError';
    this.code = details.code;
    this.retryable = details.retryable;
    this.suggestedAction = details.suggestedAction;
    this.status = details.status;
    this.modelName = details.modelName;
    this.attemptNumber = details.attemptNumber;
    this.maxAttempts = details.maxAttempts;
    this.retryAfterMs = details.retryAfterMs;
  }
}

interface FirebaseRuntime {
  app: FirebaseApp;
  ai: AI;
  auth: Auth;
}

const DEFAULT_ANALYZE_TIMEOUT_MS = 45_000;
const DEFAULT_CHAT_TIMEOUT_MS = 25_000;
const MAX_RETRY_ATTEMPTS = 3;
const BASE_RETRY_DELAY_MS = 1_200;
const PALACE_NAMES = new Set<PalaceName>([
  'Mệnh',
  'Phụ Mẫu',
  'Phúc Đức',
  'Điền Trạch',
  'Quan Lộc',
  'Nô Bộc',
  'Thiên Di',
  'Tật Ách',
  'Tài Bạch',
  'Tử Tức',
  'Phu Thê',
  'Huynh Đệ',
]);

let runtimePromise: Promise<FirebaseRuntime> | null = null;

function parseString(value: unknown, fallback: string = ''): string {
  return typeof value === 'string' ? value.trim() : fallback;
}

function parseStringArray(value: unknown): string[] {
  return Array.isArray(value)
    ? value
      .filter((item): item is string => typeof item === 'string')
      .map((item) => item.trim())
      .filter(Boolean)
    : [];
}

function normalizeAnalysisResponse(payload: unknown): PalaceAnalysis {
  const raw = (payload && typeof payload === 'object')
    ? (payload as Record<string, unknown>)
    : {};

  return {
    summary: parseString(raw.summary, 'Chưa thể tạo tóm tắt rõ ràng từ phản hồi AI.'),
    palace_analysis: parseString(raw.palace_analysis, 'AI chưa trả về phần luận giải chi tiết.'),
    key_points: parseStringArray(raw.key_points),
    karmic_interactions: parseStringArray(raw.karmic_interactions),
    referenced_palaces: parseStringArray(raw.referenced_palaces)
      .filter((item): item is PalaceName => PALACE_NAMES.has(item as PalaceName)),
    sihua_triggers: parseString(raw.sihua_triggers, 'Chưa có phân tích Tứ Hóa rõ ràng.'),
    modern_advice: parseString(raw.modern_advice, 'Chưa có lời khuyên thực hành rõ ràng.'),
    follow_up_suggestions: parseStringArray(raw.follow_up_suggestions),
  };
}

function extractJsonPayload(responseText: string): string {
  const trimmed = responseText.trim();
  const firstBrace = trimmed.indexOf('{');
  const lastBrace = trimmed.lastIndexOf('}');

  if (firstBrace >= 0 && lastBrace > firstBrace) {
    return trimmed.slice(firstBrace, lastBrace + 1);
  }

  return trimmed;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function isAbortError(error: unknown): boolean {
  if (error instanceof DOMException && error.name === 'AbortError') {
    return true;
  }

  if (error && typeof error === 'object') {
    const maybeName = (error as { name?: unknown }).name;
    if (maybeName === 'AbortError') {
      return true;
    }
  }

  return false;
}

function combineAbortSignals(externalSignal: AbortSignal | undefined, timeoutMs: number): {
  signal: AbortSignal;
  cleanup: () => void;
  wasTimeoutAbort: () => boolean;
} {
  const controller = new AbortController();
  let timeoutTriggered = false;
  let timeoutId: ReturnType<typeof setTimeout> | null = null;

  const abortFromExternal = () => {
    controller.abort(externalSignal?.reason ?? 'user_cancelled');
  };

  if (externalSignal?.aborted) {
    abortFromExternal();
  } else if (externalSignal) {
    externalSignal.addEventListener('abort', abortFromExternal, { once: true });
  }

  timeoutId = setTimeout(() => {
    timeoutTriggered = true;
    controller.abort('timeout');
  }, timeoutMs);

  return {
    signal: controller.signal,
    cleanup: () => {
      if (timeoutId) {
        clearTimeout(timeoutId);
        timeoutId = null;
      }

      if (externalSignal) {
        externalSignal.removeEventListener('abort', abortFromExternal);
      }
    },
    wasTimeoutAbort: () => timeoutTriggered,
  };
}

function getErrorStatus(error: unknown): number | undefined {
  if (!error || typeof error !== 'object') {
    return undefined;
  }

  const candidate = error as {
    status?: unknown;
    customErrorData?: { status?: unknown };
  };

  if (typeof candidate.status === 'number') {
    return candidate.status;
  }

  if (typeof candidate.customErrorData?.status === 'number') {
    return candidate.customErrorData.status;
  }

  return undefined;
}

function getErrorCode(error: unknown): string {
  if (!error || typeof error !== 'object') {
    return '';
  }

  const candidate = error as { code?: unknown };
  return typeof candidate.code === 'string' ? candidate.code.toLowerCase() : '';
}

function isStreamParseFailure(error: unknown): boolean {
  const code = getErrorCode(error);
  const message = getErrorMessage(error);
  return code.includes('parse-failed') || /parse-failed|failed to parse stream/i.test(message);
}

function getErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    return error.message;
  }

  if (error && typeof error === 'object' && 'message' in error) {
    const candidate = (error as { message?: unknown }).message;
    if (typeof candidate === 'string') {
      return candidate;
    }
  }

  return String(error ?? '');
}

function getErrorRetryAfterMs(error: unknown): number | undefined {
  if (!error || typeof error !== 'object') {
    return undefined;
  }

  const candidate = error as {
    customErrorData?: { errorDetails?: Array<{ retryDelay?: unknown }> };
  };

  const details = candidate.customErrorData?.errorDetails;
  if (Array.isArray(details)) {
    for (const detail of details) {
      if (typeof detail?.retryDelay === 'string') {
        const match = detail.retryDelay.match(/(\d+(?:\.\d+)?)s/i);
        if (match) {
          return Math.max(0, Math.round(Number(match[1]) * 1000));
        }
      }
    }
  }

  const message = getErrorMessage(error);
  const messageMatch = message.match(/retryDelay["':\s]+(\d+(?:\.\d+)?)s/i);
  if (messageMatch) {
    return Math.max(0, Math.round(Number(messageMatch[1]) * 1000));
  }

  return undefined;
}

function createHostedError(
  code: AiErrorCode,
  modelName: string,
  overrides?: Partial<AiServiceErrorDetails>,
): HostedFirebaseAiError {
  const defaults: Record<AiErrorCode, Omit<AiServiceErrorDetails, 'code' | 'modelName'>> = {
    invalid_api_key: {
      message: 'API Key hiện tại chưa dùng được cho yêu cầu này.',
      retryable: false,
      suggestedAction: 'Hãy kiểm tra lại API Key hoặc dùng API Key khác.',
    },
    quota_exceeded: {
      message: 'Lượt sử dụng Gemini miễn phí đã tạm hết.',
      retryable: false,
      suggestedAction: 'Bạn có thể chờ lượt miễn phí mới hoặc dùng API Key riêng để tiếp tục.',
    },
    rate_limited: {
      message: 'Gemini đang giới hạn tốc độ gọi nên yêu cầu tạm thời bị chặn.',
      retryable: true,
      suggestedAction: 'Bạn có thể thử lại sau ít giây hoặc dùng API Key riêng để tiếp tục ngay.',
    },
    model_overloaded: {
      message: 'Model Gemini đang quá tải nên chưa thể phản hồi ổn định.',
      retryable: true,
      suggestedAction: 'Hãy chờ một chút rồi thử lại.',
    },
    network_unavailable: {
      message: 'Không thể kết nối tới dịch vụ AI do mạng không ổn định.',
      retryable: true,
      suggestedAction: 'Kiểm tra kết nối mạng của bạn rồi thử lại.',
    },
    request_timeout: {
      message: 'Dịch vụ AI phản hồi quá chậm nên yêu cầu đã hết thời gian chờ.',
      retryable: true,
      suggestedAction: 'Hãy thử lại sau ít giây.',
    },
    empty_response: {
      message: 'Dịch vụ AI không trả về nội dung hợp lệ.',
      retryable: true,
      suggestedAction: 'Hãy thử lại.',
    },
    invalid_json: {
      message: 'Dữ liệu AI trả về chưa đúng cấu trúc yêu cầu.',
      retryable: true,
      suggestedAction: 'Hãy thử lại.',
    },
    content_blocked: {
      message: 'Nội dung yêu cầu bị bộ lọc an toàn chặn.',
      retryable: false,
      suggestedAction: 'Hãy thử diễn đạt lại hoặc đơn giản hóa yêu cầu.',
    },
    user_cancelled: {
      message: 'Yêu cầu AI đã được hủy.',
      retryable: false,
      suggestedAction: 'Bạn có thể chạy lại khi sẵn sàng.',
    },
    app_check_failed: {
      message: 'Chưa xác minh được ứng dụng với Firebase App Check.',
      retryable: false,
      suggestedAction: 'Hãy thử tải lại trang hoặc kiểm tra domain App Check; nếu chạy local cần debug token. Hoặc dùng API Key Gemini riêng để tiếp tục.',
    },
    hosted_unavailable: {
      message: 'Dịch vụ Gemini miễn phí chưa sẵn sàng.',
      retryable: false,
      suggestedAction: 'Bạn có thể thử lại sau, hoặc dùng API Key riêng để tiếp tục.',
    },
    unknown: {
      message: 'Dịch vụ AI miễn phí gặp lỗi chưa xác định.',
      retryable: false,
      suggestedAction: 'Bạn có thể thử lại sau hoặc dùng API Key riêng.',
    },
  };

  return new HostedFirebaseAiError({
    code,
    modelName,
    ...defaults[code],
    ...overrides,
  });
}

function normalizeHostedError(
  error: unknown,
  modelName: string,
  attemptNumber: number,
  maxAttempts: number,
  timeoutTriggered: boolean,
): HostedFirebaseAiError {
  if (error instanceof HostedFirebaseAiError) {
    return new HostedFirebaseAiError({
      ...error,
      code: error.code,
      message: error.message,
      retryable: error.retryable,
      suggestedAction: error.suggestedAction,
      status: error.status,
      modelName: error.modelName ?? modelName,
      attemptNumber,
      maxAttempts,
      retryAfterMs: error.retryAfterMs,
    });
  }

  if (timeoutTriggered) {
    return createHostedError('request_timeout', modelName, { attemptNumber, maxAttempts });
  }

  if (isAbortError(error)) {
    return createHostedError('user_cancelled', modelName, { attemptNumber, maxAttempts });
  }

  if (isStreamParseFailure(error)) {
    return createHostedError('invalid_json', modelName, {
      attemptNumber,
      maxAttempts,
      message: getErrorMessage(error) || undefined,
    });
  }

  const status = getErrorStatus(error);
  const code = getErrorCode(error);
  const message = getErrorMessage(error);
  const lower = message.toLowerCase();
  const combined = `${code} ${lower}`;
  const retryAfterMs = getErrorRetryAfterMs(error);

  if (/appcheck|app-check|app check|recaptcha|site key|debug token/i.test(combined)) {
    return createHostedError('app_check_failed', modelName, {
      status,
      attemptNumber,
      maxAttempts,
      message: message || undefined,
    });
  }

  if (
    /api-not-enabled|api not enabled|firebase ai logic api|has not been enabled|service_disabled|operation-not-allowed/i.test(combined)
  ) {
    return createHostedError('hosted_unavailable', modelName, {
      status,
      attemptNumber,
      maxAttempts,
      message: message || undefined,
    });
  }

  if (
    code.includes('auth/')
    || status === 401
    || /unauthenticated|anonymous auth|permission_denied|permission denied|missing or insufficient/i.test(combined)
  ) {
    return createHostedError('hosted_unavailable', modelName, {
      status,
      attemptNumber,
      maxAttempts,
      message: message || undefined,
    });
  }

  if (/safety|blocked|content_blocked|content-blocked/i.test(combined)) {
    return createHostedError('content_blocked', modelName, {
      status,
      attemptNumber,
      maxAttempts,
      message: message || undefined,
    });
  }

  if (/rate limit|rpm|per minute|perminute|requests per minute|requestsperminute|too many requests|per minute/i.test(combined)) {
    return createHostedError('rate_limited', modelName, {
      status,
      attemptNumber,
      maxAttempts,
      retryAfterMs,
      message: message || undefined,
    });
  }

  if (/quota|rpd|requests per day|requestsperday|per day|perday|daily|resource_exhausted|resource exhausted|exceeded your current quota|exceeded.*quota/i.test(combined)) {
    return createHostedError('quota_exceeded', modelName, {
      status,
      attemptNumber,
      maxAttempts,
      retryAfterMs,
      message: message || undefined,
    });
  }

  if (status === 429) {
    return createHostedError('rate_limited', modelName, {
      status,
      attemptNumber,
      maxAttempts,
      retryAfterMs,
      message: message || undefined,
    });
  }

  if (status === 503 || status === 502 || /overloaded|overload|temporarily unavailable|service unavailable|unavailable/i.test(combined)) {
    return createHostedError('model_overloaded', modelName, {
      status,
      attemptNumber,
      maxAttempts,
      message: message || undefined,
    });
  }

  if (status === 408 || status === 504 || /timed out|timeout|deadline/i.test(combined)) {
    return createHostedError('request_timeout', modelName, {
      status,
      attemptNumber,
      maxAttempts,
      message: message || undefined,
    });
  }

  if (/network|failed to fetch|fetch failed|offline|econnreset|enetunreach|dns|network-request-failed/i.test(combined)) {
    return createHostedError('network_unavailable', modelName, {
      status,
      attemptNumber,
      maxAttempts,
      message: message || undefined,
    });
  }

  if (
    status === 400
    || status === 403
    || code.includes('fetch-error')
    || /api key|invalid|permission|credential|forbidden/i.test(combined)
  ) {
    return createHostedError('hosted_unavailable', modelName, {
      status,
      attemptNumber,
      maxAttempts,
      message: message || undefined,
    });
  }

  return createHostedError('unknown', modelName, {
    status,
    attemptNumber,
    maxAttempts,
    message: message || undefined,
  });
}

function shouldRetry(error: HostedFirebaseAiError, attemptNumber: number, maxAttempts: number): boolean {
  return error.retryable && attemptNumber < maxAttempts;
}

function calculateRetryDelayMs(attemptNumber: number, retryAfterMs?: number): number {
  if (retryAfterMs && retryAfterMs > 0) {
    return Math.min(retryAfterMs, 10_000);
  }

  const jitter = Math.floor(Math.random() * 350);
  return BASE_RETRY_DELAY_MS * Math.pow(2, attemptNumber - 1) + jitter;
}

function ensureAppCheck(app: FirebaseApp): void {
  if (!FIREBASE_APP_CHECK_SITE_KEY) {
    if (IS_DEV_BUILD) {
      console.warn('[Firebase AI] Chưa cấu hình PUBLIC_FIREBASE_APP_CHECK_SITE_KEY; request hosted có thể bị từ chối nếu App Check đang bật.');
    }
    return;
  }

  if (IS_DEV_BUILD && FIREBASE_APP_CHECK_DEBUG_TOKEN) {
    const globalScope = globalThis as typeof globalThis & {
      FIREBASE_APPCHECK_DEBUG_TOKEN?: boolean | string;
    };
    // Biến môi trường luôn là string. Nếu người dùng đặt "true", phải chuyển
    // thành boolean true để SDK tự sinh token debug; nếu không SDK sẽ hiểu
    // nhầm chuỗi "true" là một token debug cố định.
    globalScope.FIREBASE_APPCHECK_DEBUG_TOKEN = /^(true|1)$/i.test(FIREBASE_APP_CHECK_DEBUG_TOKEN)
      ? true
      : FIREBASE_APP_CHECK_DEBUG_TOKEN;
  }

  try {
    initializeAppCheck(app, {
      provider: new ReCaptchaEnterpriseProvider(FIREBASE_APP_CHECK_SITE_KEY),
      isTokenAutoRefreshEnabled: true,
    });
  } catch (error: unknown) {
    const message = getErrorMessage(error);
    if (!/already-initialized|already initialized/i.test(message)) {
      throw error;
    }
  }
}

async function ensureFirebaseRuntime(): Promise<FirebaseRuntime> {
  if (runtimePromise) {
    return runtimePromise;
  }

  runtimePromise = (async () => {
    if (typeof window === 'undefined') {
      throw createHostedError('hosted_unavailable', HOSTED_GEMINI_MODEL);
    }

    const app = getApps().length > 0 ? getApp() : initializeApp(FIREBASE_PUBLIC_CONFIG);
    ensureAppCheck(app);

    const auth = getAuth(app);
    try {
      await auth.authStateReady();
    } catch {
      // Auth vẫn có thể sử dụng sau khi trạng thái đầu tiên chưa sẵn sàng.
    }

    if (!auth.currentUser) {
      try {
        await signInAnonymously(auth);
      } catch (error: unknown) {
        const code = getErrorCode(error);
        if (code !== 'auth/operation-not-allowed' && code !== 'auth/admin-restricted-operation') {
          throw error;
        }
        // Anonymous Auth chưa bật: vẫn thử gọi AI Logic; nếu project bật
        // authenticated-users mode thì request sẽ báo lỗi và UI chuyển sang BYOK.
      }
    }

    // Firebase AI Logic đang bật App Check replay protection: mỗi request phải
    // dùng limited-use token mới. Nếu dùng session token thường, backend trả
    // 401 "Firebase App Check token is invalid".
    const ai = getAI(app, {
      backend: new GoogleAIBackend(),
      useLimitedUseAppCheckTokens: true,
    });
    return { app, ai, auth };
  })().catch((error: unknown) => {
    runtimePromise = null;
    throw error;
  });

  return runtimePromise;
}

function normalizeTemperature(value: number | undefined): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return 0.7;
  }
  return Math.min(1.5, Math.max(0, value));
}

function buildGenerationConfig(overrides?: Partial<GenerationConfig>): GenerationConfig {
  return {
    temperature: 0.7,
    ...overrides,
  };
}

export class FirebaseAiService {
  static async analyzeChartJSON(
    chart: ZiweiChart,
    targetPalaceName?: PalaceName,
    userQuestion?: string,
    modelName: string = HOSTED_GEMINI_MODEL,
    bridgeContext?: AnalysisBridgeContext,
    options?: GeminiAnalyzeOptions,
  ): Promise<StructuredAiResponse> {
    const systemInstruction = PromptBuilder.buildSystemInstruction();
    const prompt = PromptBuilder.buildAnalysisPrompt(
      chart,
      targetPalaceName,
      userQuestion,
      bridgeContext,
    );

    for (let attemptNumber = 1; attemptNumber <= MAX_RETRY_ATTEMPTS; attemptNumber += 1) {
      const timeoutMs = options?.timeoutMs ?? DEFAULT_ANALYZE_TIMEOUT_MS;
      let combinedAbort = combineAbortSignals(options?.abortSignal, timeoutMs);

      try {
        const { ai } = await ensureFirebaseRuntime();
        const model = getGenerativeModel(ai, {
          model: modelName,
          systemInstruction,
          generationConfig: buildGenerationConfig({
            temperature: normalizeTemperature(options?.temperature),
            responseMimeType: 'application/json',
            responseJsonSchema: analyzeSchema,
          }),
        });

        let responseText = '';
        let receivedChunks = 0;

        try {
          const streamResult = await model.generateContentStream(prompt, {
            signal: combinedAbort.signal,
            timeout: timeoutMs,
          });

          for await (const chunk of streamResult.stream) {
            const chunkText = chunk.text();
            if (!chunkText) {
              continue;
            }

            responseText += chunkText;
            receivedChunks += 1;
            options?.onStreamEvent?.({
              chunkText,
              fullText: responseText,
              receivedChars: responseText.length,
              receivedChunks,
            });
          }
        } catch (streamError: unknown) {
          if (!isStreamParseFailure(streamError) || combinedAbort.signal.aborted) {
            throw streamError;
          }

          // SSE stream có thể bị cắt giữa chừng (proxy/mạng/backend) khiến SDK
          // báo AI/parse-failed. Thử lại bằng non-streaming generateContent để
          // không phụ thuộc vào SSE parser.
          combinedAbort.cleanup();
          combinedAbort = combineAbortSignals(options?.abortSignal, timeoutMs);

          const fallbackResult = await model.generateContent(prompt, {
            signal: combinedAbort.signal,
            timeout: timeoutMs,
          });
          responseText = fallbackResult.response.text();
          receivedChunks = responseText ? 1 : 0;

          if (responseText) {
            options?.onStreamEvent?.({
              chunkText: responseText,
              fullText: responseText,
              receivedChars: responseText.length,
              receivedChunks,
            });
          }
        }

        if (!responseText.trim()) {
          throw createHostedError('empty_response', modelName, {
            attemptNumber,
            maxAttempts: MAX_RETRY_ATTEMPTS,
          });
        }

        try {
          return normalizeAnalysisResponse(JSON.parse(extractJsonPayload(responseText)));
        } catch {
          throw createHostedError('invalid_json', modelName, {
            attemptNumber,
            maxAttempts: MAX_RETRY_ATTEMPTS,
          });
        }
      } catch (error: unknown) {
        const normalizedError = normalizeHostedError(
          error,
          modelName,
          attemptNumber,
          MAX_RETRY_ATTEMPTS,
          combinedAbort.wasTimeoutAbort(),
        );

        if (!shouldRetry(normalizedError, attemptNumber, MAX_RETRY_ATTEMPTS)) {
          throw normalizedError;
        }

        const retryAfterMs = calculateRetryDelayMs(attemptNumber, normalizedError.retryAfterMs);
        options?.onRetryAttempt?.({
          attemptNumber: attemptNumber + 1,
          maxAttempts: MAX_RETRY_ATTEMPTS,
          retryAfterMs,
          code: normalizedError.code,
          modelName,
        });
        await delay(retryAfterMs);
      } finally {
        combinedAbort.cleanup();
      }
    }

    throw createHostedError('unknown', modelName);
  }

  static createChatSession(
    modelName: string = HOSTED_GEMINI_MODEL,
  ): GeminiChatSession {
    return {
      sendMessage: async (
        thread: AnalysisThread,
        msg: string,
        options?: GeminiChatOptions,
      ) => {
        for (let attemptNumber = 1; attemptNumber <= MAX_RETRY_ATTEMPTS; attemptNumber += 1) {
          const timeoutMs = options?.timeoutMs ?? DEFAULT_CHAT_TIMEOUT_MS;
          const { signal, cleanup, wasTimeoutAbort } = combineAbortSignals(
            options?.abortSignal,
            timeoutMs,
          );

          try {
            const { ai } = await ensureFirebaseRuntime();
            const model = getGenerativeModel(ai, {
              model: modelName,
              systemInstruction: PromptBuilder.buildFollowUpSystemInstruction(),
              generationConfig: buildGenerationConfig({
                temperature: normalizeTemperature(options?.temperature),
              }),
            });

            const result = await model.generateContent(
              PromptBuilder.buildFollowUpPrompt(thread, msg, options?.chart),
              { signal, timeout: timeoutMs },
            );
            const text = result.response.text().trim();

            if (!text) {
              throw createHostedError('empty_response', modelName, {
                attemptNumber,
                maxAttempts: MAX_RETRY_ATTEMPTS,
              });
            }

            return text;
          } catch (error: unknown) {
            const normalizedError = normalizeHostedError(
              error,
              modelName,
              attemptNumber,
              MAX_RETRY_ATTEMPTS,
              wasTimeoutAbort(),
            );

            if (!shouldRetry(normalizedError, attemptNumber, MAX_RETRY_ATTEMPTS)) {
              throw normalizedError;
            }

            const retryAfterMs = calculateRetryDelayMs(attemptNumber, normalizedError.retryAfterMs);
            options?.onRetryAttempt?.({
              attemptNumber: attemptNumber + 1,
              maxAttempts: MAX_RETRY_ATTEMPTS,
              retryAfterMs,
              code: normalizedError.code,
              modelName,
            });
            await delay(retryAfterMs);
          } finally {
            cleanup();
          }
        }

        throw createHostedError('unknown', modelName);
      },
    };
  }
}

export const __testing = {
  normalizeHostedError,
  getErrorRetryAfterMs,
  ensureFirebaseRuntimeReset: () => {
    runtimePromise = null;
  },
};
