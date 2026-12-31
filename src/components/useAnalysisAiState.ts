import { useEffect, useMemo, useRef, useState } from 'react';
import type {
  AiErrorCode,
  AiModelHealthSnapshot,
  AiModelOption,
  AiRetryAttempt,
  AiServiceErrorDetails,
  AnalysisFocusArea,
  AnalysisThread,
  PalaceName,
  ZiweiChart,
} from '../core/types/ZiweiTypes';
import { IS_FIREBASE_HOSTED_CONFIGURED } from '../config/firebase';
import { AiTelemetryService } from '../services/AiTelemetryService';
import {
  AiPreferencesService,
  normalizeCustomModelId,
} from '../services/AiPreferencesService';
import type { GeminiChatSession } from '../services/GeminiService';
import type { AgentRouterChatSession } from '../services/AgentRouterService';
import type { StructuredAiResponse } from '../services/PromptBuilder';
import { AnalysisThreadService } from '../services/AnalysisThreadService';
import {
  AUTO_MODEL_ID,
  getAiModelOptions,
  getBestAiModel,
  resolveAiModelPreference,
} from '../services/AiModelCatalog';

export type AiProvider = 'hosted' | 'gemini' | 'agentrouter';

const INITIAL_AI_PROVIDER: AiProvider = IS_FIREBASE_HOSTED_CONFIGURED ? 'hosted' : 'gemini';
const INITIAL_AI_MODEL = getBestAiModel(INITIAL_AI_PROVIDER);

type AnalysisStreamPhase = 'idle' | 'requesting' | 'receiving' | 'retrying';

export interface AnalysisStreamStatus {
  phase: AnalysisStreamPhase;
  focusArea: AnalysisFocusArea | null;
  receivedChars: number;
  receivedChunks: number;
  attemptNumber: number;
  maxAttempts: number;
  retryAfterMs: number;
  retryCode: AiErrorCode | null;
}

export interface UiErrorState {
  message: string;
  suggestion: string;
  retryable: boolean;
  code: AiErrorCode;
  technicalMessage?: string;
}

export interface ModelFallbackState {
  fromModel: string;
  toModel: string;
  reasonCode: AiErrorCode;
}

interface ModelAttemptResult {
  response: StructuredAiResponse;
  modelName: string;
}

interface UseAnalysisAiStateParams {
  chart: ZiweiChart;
  targetPalaceName?: PalaceName;
  onNavigateFocus?: (focusArea: AnalysisFocusArea) => void;
}

interface UseAnalysisAiStateResult {
  apiKey: string;
  /** "auto" hoặc ID model do người dùng khóa thủ công */
  selectedModel: string;
  activeModel: string;
  modelOptions: AiModelOption[];
  aiProvider: AiProvider;
  isHostedMode: boolean;
  isAiReady: boolean;
  hostedAvailable: boolean;
  isHostedLimitReached: boolean;
  isLoading: boolean;
  analysisResult: StructuredAiResponse | null;
  currentThread: AnalysisThread | null;
  currentChatSession: GeminiChatSession | AgentRouterChatSession | null;
  errorState: UiErrorState | null;
  fallbackState: ModelFallbackState | null;
  suggestedRecoveryModel: string | null;
  lastFailureScope: 'analysis' | 'chat' | null;
  isShowingLastGoodResult: boolean;
  activeModelHealth: AiModelHealthSnapshot;
  question: string;
  pendingChatMessage: string | null;
  pendingChatElapsedMs: number;
  streamStatus: AnalysisStreamStatus;
  currentFocus: AnalysisFocusArea;
  hasAnalysisResult: boolean;
  visiblePalaceFocus?: PalaceName;
  loadingFocusArea: AnalysisFocusArea;
  loadingMessage: string;
  loadingHint: string;
  activeModelHealthText: string;
  activeModelLatencyText: string;
  temperature: number;
  autoRerunOnModelChange: boolean;
  customModelIds: string[];
  hasLastChatQuestion: boolean;
  setQuestion: (value: string) => void;
  handleAnalyze: (specificPalace?: PalaceName) => Promise<void>;
  handleSendMessage: (e: React.FormEvent) => Promise<void>;
  handleResetThread: () => void;
  handleNavigateFocus: (focusArea: AnalysisFocusArea) => void;
  retryAnalyze: () => void;
  retryAnalyzeWithSuggestedModel: () => void;
  cancelActiveAnalysis: () => void;
  cancelActiveChatRequest: () => void;
  retryLastMessage: () => Promise<void>;
  retryLastMessageWithSuggestedModel: () => Promise<void>;
  handleKeyReady: (key: string, model: string, provider?: AiProvider) => void;
  handleLockKey: () => void;
  handleUseOwnKey: () => void;
  handleUseHosted: () => void;
  handleModelChange: (preference: string, options?: { rerun?: boolean }) => void;
  handleRerunAnalysis: () => void;
  handleRegenerateLastChat: () => Promise<void>;
  handleTemperatureChange: (value: number) => void;
  handleAutoRerunChange: (enabled: boolean) => void;
  handleAddCustomModel: (rawModelId: string) => { ok: boolean; modelId?: string; error?: string };
  handleRemoveCustomModel: (modelId: string) => void;
  handleResetTelemetry: () => void;
  handleDismissError: () => void;
}

const HOSTED_LIMIT_ERROR_CODES: AiErrorCode[] = [
  'quota_exceeded',
  'rate_limited',
  'app_check_failed',
  'hosted_unavailable',
  'invalid_api_key',
];

let firebaseAiServiceModulePromise: Promise<typeof import('../services/FirebaseAiService')> | null = null;

function loadFirebaseAiServiceModule(): Promise<typeof import('../services/FirebaseAiService')> {
  if (!firebaseAiServiceModulePromise) {
    firebaseAiServiceModulePromise = import('../services/FirebaseAiService');
  }
  return firebaseAiServiceModulePromise;
}

const IDLE_STREAM_STATUS: AnalysisStreamStatus = {
  phase: 'idle',
  focusArea: null,
  receivedChars: 0,
  receivedChunks: 0,
  attemptNumber: 0,
  maxAttempts: 0,
  retryAfterMs: 0,
  retryCode: null,
};

const STREAM_STATUS_UPDATE_INTERVAL_MS = 500;
const FALLBACK_MODEL_ORDER = [
  'gemini-2.5-flash',
  'gemini-flash-latest',
  'gemini-3-flash-preview',
  'gemini-3.1-flash-lite-preview',
  'gemini-pro-latest',
  'gemini-2.5-pro',
  'gemini-3.1-pro-preview',
] as const;

const AGENTROUTER_FALLBACK_MODEL_ORDER = [
  'openai/gpt-4o-mini',
  'deepseek/deepseek-chat',
  'anthropic/claude-3-5-sonnet',
  'openai/gpt-4o',
];

let geminiServiceModulePromise: Promise<typeof import('../services/GeminiService')> | null = null;
let agentRouterServiceModulePromise: Promise<typeof import('../services/AgentRouterService')> | null = null;

function loadGeminiServiceModule(): Promise<typeof import('../services/GeminiService')> {
  if (!geminiServiceModulePromise) {
    geminiServiceModulePromise = import('../services/GeminiService');
  }
  return geminiServiceModulePromise;
}

function loadAgentRouterServiceModule(): Promise<typeof import('../services/AgentRouterService')> {
  if (!agentRouterServiceModulePromise) {
    agentRouterServiceModulePromise = import('../services/AgentRouterService');
  }
  return agentRouterServiceModulePromise;
}

function formatFocusAreaLabel(focusArea: AnalysisFocusArea): string {
  return focusArea === 'overall' ? 'tổng quan' : `cung ${focusArea}`;
}

function formatStreamSize(receivedChars: number): string {
  if (receivedChars < 1024) {
    return `${receivedChars} ký tự`;
  }

  return `${(receivedChars / 1024).toFixed(1)} KB`;
}

function isThinkingHeavyModel(modelName: string): boolean {
  return modelName.includes('2.5') || modelName.includes('reasoner') || modelName.includes('opus');
}

function isAiServiceErrorDetails(value: unknown): value is AiServiceErrorDetails {
  if (!value || typeof value !== 'object') {
    return false;
  }

  const candidate = value as Partial<AiServiceErrorDetails>;
  return typeof candidate.code === 'string'
    && typeof candidate.message === 'string'
    && typeof candidate.retryable === 'boolean'
    && typeof candidate.suggestedAction === 'string';
}

function toUiErrorState(error: unknown, fallbackMessage: string): UiErrorState {
  if (isAiServiceErrorDetails(error)) {
    const friendlyMessageByCode: Partial<Record<AiErrorCode, string>> = {
      model_overloaded: 'AI đang bận xử lý nhiều yêu cầu cùng lúc.',
      request_timeout: 'AI phản hồi chậm hơn bình thường nên lần thử này chưa hoàn tất.',
      network_unavailable: 'Kết nối tới AI đang chập chờn nên câu trả lời chưa về kịp.',
      empty_response: 'AI vừa rồi chưa trả lại nội dung rõ ràng.',
      invalid_json: 'AI đã phản hồi nhưng phần dữ liệu trả về chưa trọn vẹn.',
      rate_limited: 'AI đang tạm giới hạn nhịp gửi yêu cầu trong ít giây.',
      quota_exceeded: 'API Key hiện tại đã chạm hạn mức sử dụng.',
      invalid_api_key: 'API Key hiện tại chưa dùng được cho yêu cầu này.',
      content_blocked: 'Yêu cầu bị chặn do chính sách nội dung hoặc giới hạn tài khoản của AgentRouter.',
      app_check_failed: 'Chưa xác minh được ứng dụng với Firebase App Check.',
      hosted_unavailable: 'Dịch vụ Gemini miễn phí tạm thời chưa sẵn sàng.',
    };

    const friendlySuggestionByCode: Partial<Record<AiErrorCode, string>> = {
      model_overloaded: 'Bạn có thể chờ một chút rồi thử lại, hoặc đổi tạm sang model nhẹ hơn nếu muốn tiếp tục nhanh.',
      request_timeout: 'Bạn có thể thử lại ngay, hoặc đổi sang model phản hồi nhanh hơn nếu muốn.',
      network_unavailable: 'Bạn có thể gửi lại sau ít giây. Nếu mạng vẫn chập chờn, hãy thử lại bằng model khác.',
      empty_response: 'Bạn có thể gửi lại nguyên câu hỏi vừa rồi, hoặc thử lại bằng model khác.',
      invalid_json: 'Bạn có thể thử lại ngay để nhận phản hồi trọn vẹn hơn.',
      rate_limited: 'Bạn có thể đợi ít giây rồi thử lại, hoặc tạm đổi model nếu đang cần phản hồi ngay.',
      quota_exceeded: 'Hãy dùng API Key khác hoặc chờ hạn mức được làm mới rồi thử lại.',
      invalid_api_key: 'Hãy kiểm tra lại API Key hoặc mở khóa lại bằng key khác.',
      content_blocked: 'Vui lòng kiểm tra lại số dư/gói tài khoản trên AgentRouter Console, hoặc thử chuyển sang mô hình khác như DeepSeek Chat hay GPT-4o Mini.',
      app_check_failed: 'Bạn có thể thử lại sau, hoặc dùng API Key Gemini riêng để tiếp tục ngay.',
      hosted_unavailable: 'Bạn có thể thử lại sau, hoặc dùng API Key Gemini riêng để tiếp tục ngay.',
    };

    const friendlyMessage = friendlyMessageByCode[error.code] ?? error.message;
    const technicalMessage = error.message && error.message !== friendlyMessage
      ? error.message
      : undefined;

    return {
      message: friendlyMessage,
      suggestion: friendlySuggestionByCode[error.code] ?? error.suggestedAction,
      retryable: error.retryable,
      code: error.code,
      technicalMessage,
    };
  }

  if (error instanceof Error && error.message) {
    return {
      message: error.message,
      suggestion: 'Bạn có thể thử lại sau ít giây. Nếu lỗi lặp lại, hãy đổi model hoặc mở khóa lại API Key.',
      retryable: false,
      code: 'unknown',
    };
  }

  return {
    message: fallbackMessage,
    suggestion: 'Bạn có thể thử lại sau ít giây. Nếu lỗi lặp lại, hãy đổi model hoặc mở khóa lại API Key.',
    retryable: false,
    code: 'unknown',
  };
}

function toHostedUiError(error: UiErrorState): UiErrorState {
  switch (error.code) {
    case 'quota_exceeded':
      return {
        ...error,
        message: 'Lượt luận giải miễn phí đã tạm hết.',
        suggestion: 'Bạn có thể chờ lượt miễn phí mới, hoặc dùng API Key Gemini riêng để tiếp tục ngay.',
      };
    case 'rate_limited':
      return {
        ...error,
        message: 'Dịch vụ AI miễn phí đang giới hạn tốc độ trong ít giây.',
        suggestion: 'Bạn có thể thử lại sau, hoặc dùng API Key Gemini riêng để tiếp tục ngay.',
      };
    case 'app_check_failed':
      return {
        ...error,
        message: 'Chưa thể xác minh phiên truy cập cho dịch vụ AI miễn phí.',
        suggestion: 'Hãy thử tải lại trang hoặc kiểm tra domain App Check; nếu chạy local cần debug token. Hoặc dùng API Key Gemini riêng để tiếp tục ngay.',
      };
    case 'hosted_unavailable':
      return {
        ...error,
        message: 'Dịch vụ AI miễn phí tạm thời chưa sẵn sàng.',
        suggestion: 'Bạn có thể chờ một chút rồi thử lại, hoặc dùng API Key Gemini riêng để tiếp tục ngay.',
      };
    default:
      return error;
  }
}

function formatRetryDelay(ms: number): string {
  return `${(ms / 1000).toFixed(ms >= 10_000 ? 0 : 1)} giây`;
}

function shouldTryFallbackModel(code: AiErrorCode): boolean {
  return code === 'model_overloaded'
    || code === 'request_timeout'
    || code === 'network_unavailable'
    || code === 'empty_response'
    || code === 'invalid_json'
    || code === 'rate_limited';
}

function getFallbackModels(preferredModel: string, currentModel: string, provider: AiProvider): string[] {
  const order = provider === 'hosted'
    ? getAiModelOptions('hosted').map(option => option.id)
    : provider === 'gemini'
      ? FALLBACK_MODEL_ORDER
      : AGENTROUTER_FALLBACK_MODEL_ORDER;
  const preferredCandidate = preferredModel === AUTO_MODEL_ID
    ? getBestAiModel(provider)
    : preferredModel;
  const candidates = [preferredCandidate, currentModel, ...order]
    .filter((model, index, items): model is string => Boolean(model) && items.indexOf(model) === index)
    .filter(model => model !== currentModel);

  return AiTelemetryService.rankModels(candidates);
}

function formatHealthLabel(snapshot: AiModelHealthSnapshot): string {
  switch (snapshot.healthLabel) {
    case 'excellent':
      return 'Độ ổn định rất tốt';
    case 'good':
      return 'Độ ổn định tốt';
    case 'watch':
      return 'Đang cần theo dõi';
    case 'risky':
      return 'Độ ổn định thấp';
    default:
      return 'Chưa đủ dữ liệu ổn định';
  }
}

export function useAnalysisAiState({
  chart,
  targetPalaceName,
  onNavigateFocus,
}: UseAnalysisAiStateParams): UseAnalysisAiStateResult {
  const [apiKey, setApiKey] = useState<string>('');
  const [selectedModel, setSelectedModel] = useState<string>(() =>
    AiPreferencesService.getModelPreference(INITIAL_AI_PROVIDER));
  const [activeModel, setActiveModel] = useState<string>(() =>
    resolveAiModelPreference(
      AiPreferencesService.getModelPreference(INITIAL_AI_PROVIDER),
      INITIAL_AI_PROVIDER,
    ));
  const [customModelIds, setCustomModelIds] = useState<string[]>(() =>
    AiPreferencesService.getCustomModels(INITIAL_AI_PROVIDER));
  const [temperature, setTemperature] = useState<number>(() => AiPreferencesService.getTemperature());
  const [autoRerunOnModelChange, setAutoRerunOnModelChange] = useState<boolean>(() =>
    AiPreferencesService.getAutoRerunOnModelChange());
  const [telemetryVersion, setTelemetryVersion] = useState(0);
  const [aiProvider, setAiProvider] = useState<AiProvider>(INITIAL_AI_PROVIDER);
  const [isLoading, setIsLoading] = useState(false);
  const [analysisResult, setAnalysisResult] = useState<StructuredAiResponse | null>(null);
  const [currentThread, setCurrentThread] = useState<AnalysisThread | null>(null);
  const [currentChatSession, setCurrentChatSession] = useState<GeminiChatSession | AgentRouterChatSession | null>(null);
  const [errorState, setErrorState] = useState<UiErrorState | null>(null);
  const [fallbackState, setFallbackState] = useState<ModelFallbackState | null>(null);
  const [suggestedRecoveryModel, setSuggestedRecoveryModel] = useState<string | null>(null);
  const [lastFailureScope, setLastFailureScope] = useState<'analysis' | 'chat' | null>(null);
  const [isShowingLastGoodResult, setIsShowingLastGoodResult] = useState(false);
  const [activeModelHealth, setActiveModelHealth] = useState<AiModelHealthSnapshot>(() => AiTelemetryService.getSnapshot(INITIAL_AI_MODEL));
  const [question, setQuestion] = useState<string>('');
  const [pendingChatMessage, setPendingChatMessage] = useState<string | null>(null);
  const [pendingChatStartedAt, setPendingChatStartedAt] = useState<number | null>(null);
  const [pendingChatElapsedMs, setPendingChatElapsedMs] = useState(0);
  const lastFailedRequestRef = useRef<{
    message: string;
    baseThread: AnalysisThread | null;
    preserveDraft?: boolean;
  } | null>(null);
  const [streamStatus, setStreamStatus] = useState<AnalysisStreamStatus>(IDLE_STREAM_STATUS);
  const analyzeRequestIdRef = useRef(0);
  const activeRequestAbortRef = useRef<AbortController | null>(null);
  const activeAttemptRef = useRef<{ attemptNumber: number; maxAttempts: number }>({ attemptNumber: 1, maxAttempts: 3 });
  const pendingStreamStatusRef = useRef<AnalysisStreamStatus | null>(null);
  const streamStatusTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastStreamStatusCommitAtRef = useRef(0);

  const currentFocus: AnalysisFocusArea = targetPalaceName ?? 'overall';
  const hasAnalysisResult = !!analysisResult;
  const visiblePalaceFocus = currentThread && currentThread.focusArea !== 'overall'
    ? currentThread.focusArea
    : targetPalaceName;
  const isHostedMode = aiProvider === 'hosted';
  const isAiReady = isHostedMode ? IS_FIREBASE_HOSTED_CONFIGURED : Boolean(apiKey);
  const isHostedLimitReached = isHostedMode
    && Boolean(errorState && HOSTED_LIMIT_ERROR_CODES.includes(errorState.code));

  const syncThreadState = (thread: AnalysisThread | null) => {
    setCurrentThread(thread);
    setAnalysisResult(thread?.analysis ?? null);
  };

  const cancelActiveAnalysis = () => {
    analyzeRequestIdRef.current += 1;
    activeRequestAbortRef.current?.abort('user_cancelled');
    activeRequestAbortRef.current = null;
    pendingStreamStatusRef.current = null;
    if (streamStatusTimerRef.current) {
      clearTimeout(streamStatusTimerRef.current);
      streamStatusTimerRef.current = null;
    }
    setIsLoading(false);
    setStreamStatus(IDLE_STREAM_STATUS);
  };

  const cancelActiveChatRequest = () => {
    activeRequestAbortRef.current?.abort('user_cancelled');
    activeRequestAbortRef.current = null;
    setIsLoading(false);
    setPendingChatMessage(null);
    setPendingChatStartedAt(null);
  };

  const commitStreamStatus = (status: AnalysisStreamStatus) => {
    pendingStreamStatusRef.current = null;

    if (streamStatusTimerRef.current) {
      clearTimeout(streamStatusTimerRef.current);
      streamStatusTimerRef.current = null;
    }

    lastStreamStatusCommitAtRef.current = Date.now();
    setStreamStatus(status);
  };

  const scheduleStreamStatus = (status: AnalysisStreamStatus) => {
    pendingStreamStatusRef.current = status;

    const now = Date.now();
    const elapsed = now - lastStreamStatusCommitAtRef.current;
    const shouldCommitNow = status.receivedChunks <= 1 || elapsed >= STREAM_STATUS_UPDATE_INTERVAL_MS;

    if (shouldCommitNow) {
      commitStreamStatus(status);
      return;
    }

    if (streamStatusTimerRef.current) {
      return;
    }

    streamStatusTimerRef.current = setTimeout(() => {
      streamStatusTimerRef.current = null;
      if (pendingStreamStatusRef.current) {
        commitStreamStatus(pendingStreamStatusRef.current);
      }
    }, STREAM_STATUS_UPDATE_INTERVAL_MS - elapsed);
  };

  useEffect(() => {
    setActiveModelHealth(AiTelemetryService.getSnapshot(activeModel));
  }, [activeModel]);

  useEffect(() => {
    if (!pendingChatStartedAt) {
      setPendingChatElapsedMs(0);
      return;
    }

    setPendingChatElapsedMs(Math.max(0, Date.now() - pendingChatStartedAt));
    const timer = setInterval(() => {
      setPendingChatElapsedMs(Math.max(0, Date.now() - pendingChatStartedAt));
    }, 1000);

    return () => {
      clearInterval(timer);
    };
  }, [pendingChatStartedAt]);

  useEffect(() => {
    if (!isAiReady || !hasAnalysisResult) {
      setCurrentChatSession(null);
      return;
    }

    let cancelled = false;
    setCurrentChatSession(null);

    if (aiProvider === 'hosted') {
      void loadFirebaseAiServiceModule()
        .then(({ FirebaseAiService }) => {
          if (cancelled) {
            return;
          }
          setCurrentChatSession(FirebaseAiService.createChatSession(activeModel));
        })
        .catch(() => {
          if (!cancelled) {
            setCurrentChatSession(null);
          }
        });
    } else if (aiProvider === 'gemini') {
      void loadGeminiServiceModule()
        .then(({ GeminiService }) => {
          if (cancelled) {
            return;
          }
          setCurrentChatSession(GeminiService.createChatSession(apiKey, activeModel));
        })
        .catch(() => {
          if (!cancelled) {
            setCurrentChatSession(null);
          }
        });
    } else {
      void loadAgentRouterServiceModule()
        .then(({ AgentRouterService }) => {
          if (cancelled) {
            return;
          }
          setCurrentChatSession(AgentRouterService.createChatSession(apiKey, activeModel));
        })
        .catch(() => {
          if (!cancelled) {
            setCurrentChatSession(null);
          }
        });
    }

    return () => {
      cancelled = true;
    };
  }, [apiKey, activeModel, hasAnalysisResult, aiProvider, isAiReady]);

  useEffect(() => () => {
    analyzeRequestIdRef.current += 1;
    activeRequestAbortRef.current?.abort('user_cancelled');
    activeRequestAbortRef.current = null;
    pendingStreamStatusRef.current = null;
    if (streamStatusTimerRef.current) {
      clearTimeout(streamStatusTimerRef.current);
      streamStatusTimerRef.current = null;
    }
  }, []);

  const handleAnalyze = async (specificPalace?: PalaceName) => {
    // Ở chế độ auto, mỗi request đều đọc lại telemetry mới nhất để chọn model
    // đang có chỉ số tốt nhất. Nếu người dùng khóa model, resolve giữ nguyên ID đó.
    const modelName = resolveAiModelPreference(selectedModel, aiProvider);
    await analyzeWithModel(modelName, specificPalace);
  };

  const analyzeWithModel = async (
    modelName: string,
    specificPalace?: PalaceName,
    options?: { suppressFallback?: boolean },
  ) => {
    if (!isAiReady) {
      setErrorState({
        message: 'Vui lòng mở khóa API key trước.',
        suggestion: 'Sau khi mở khóa, bạn có thể chạy lại phân tích ngay.',
        retryable: false,
        code: 'invalid_api_key',
      });
      return;
    }

    setActiveModel(modelName);
    setActiveModelHealth(AiTelemetryService.getSnapshot(modelName));

    const sourceThread = currentThread;
    const focusArea: AnalysisFocusArea = specificPalace ?? 'overall';
    const bridgeContext = AnalysisThreadService.buildBridgeContext(sourceThread, focusArea);
    const requestId = analyzeRequestIdRef.current + 1;
    const abortController = new AbortController();
    analyzeRequestIdRef.current = requestId;
    activeRequestAbortRef.current?.abort('user_cancelled');
    activeRequestAbortRef.current = abortController;

    setIsLoading(true);
    setErrorState(null);
    setLastFailureScope(null);
    setSuggestedRecoveryModel(null);
    if (modelName === activeModel) {
      setFallbackState(null);
    }
    setIsShowingLastGoodResult(!!analysisResult);
    setStreamStatus({
      phase: 'requesting',
      focusArea,
      receivedChars: 0,
      receivedChunks: 0,
      attemptNumber: 1,
      maxAttempts: 3,
      retryAfterMs: 0,
      retryCode: null,
    });
    activeAttemptRef.current = { attemptNumber: 1, maxAttempts: 3 };

    try {
      let response;
      const startedAt = Date.now();
      const requestOptions = {
        abortSignal: abortController.signal,
        temperature,
        onStreamEvent: (event: { receivedChars: number; receivedChunks: number }) => {
          if (analyzeRequestIdRef.current !== requestId) {
            return;
          }

          scheduleStreamStatus({
            phase: 'receiving',
            focusArea,
            receivedChars: event.receivedChars,
            receivedChunks: event.receivedChunks,
            attemptNumber: activeAttemptRef.current.attemptNumber,
            maxAttempts: activeAttemptRef.current.maxAttempts,
            retryAfterMs: 0,
            retryCode: null,
          });
        },
        onRetryAttempt: (attempt: AiRetryAttempt) => {
          if (analyzeRequestIdRef.current !== requestId) {
            return;
          }

          commitStreamStatus({
            phase: 'retrying',
            focusArea,
            receivedChars: 0,
            receivedChunks: 0,
            attemptNumber: attempt.attemptNumber,
            maxAttempts: attempt.maxAttempts,
            retryAfterMs: attempt.retryAfterMs,
            retryCode: attempt.code,
          });
          activeAttemptRef.current = {
            attemptNumber: attempt.attemptNumber,
            maxAttempts: attempt.maxAttempts,
          };
        },
      };

      if (aiProvider === 'hosted') {
        const { FirebaseAiService } = await loadFirebaseAiServiceModule();
        activeAttemptRef.current = { attemptNumber: 1, maxAttempts: 3 };
        response = await FirebaseAiService.analyzeChartJSON(
          chart,
          specificPalace,
          undefined,
          modelName,
          bridgeContext,
          requestOptions,
        );
      } else if (aiProvider === 'gemini') {
        const { GeminiService } = await loadGeminiServiceModule();
        activeAttemptRef.current = { attemptNumber: 1, maxAttempts: 3 };
        response = await GeminiService.analyzeChartJSON(
          apiKey,
          chart,
          specificPalace,
          undefined,
          modelName,
          bridgeContext,
          requestOptions,
        );
      } else {
        const { AgentRouterService } = await loadAgentRouterServiceModule();
        activeAttemptRef.current = { attemptNumber: 1, maxAttempts: 3 };
        response = await AgentRouterService.analyzeChartJSON(
          apiKey,
          chart,
          specificPalace,
          undefined,
          modelName,
          bridgeContext,
          requestOptions,
        );
      }

      AiTelemetryService.recordSuccess(modelName, Date.now() - startedAt);
      setTelemetryVersion(value => value + 1);
      const result: ModelAttemptResult = {
        response,
        modelName,
      };
      if (analyzeRequestIdRef.current !== requestId) {
        return;
      }

      const thread = sourceThread && sourceThread.focusArea === focusArea
        ? AnalysisThreadService.replaceAnalysis(chart, sourceThread, focusArea, result.response, bridgeContext)
        : AnalysisThreadService.createThread(chart, focusArea, result.response, bridgeContext);
      AnalysisThreadService.saveThread(thread);
      syncThreadState(thread);
      if (!options?.suppressFallback && modelName !== activeModel) {
        setFallbackState({
          fromModel: activeModel,
          toModel: modelName,
          reasonCode: errorState?.code ?? 'unknown',
        });
      }
      setActiveModel(modelName);
      setActiveModelHealth(AiTelemetryService.getSnapshot(result.modelName));
      setIsShowingLastGoodResult(false);
      setLastFailureScope(null);
      setSuggestedRecoveryModel(null);
    } catch (err: unknown) {
      if (analyzeRequestIdRef.current !== requestId) {
        return;
      }

      const baseError = toUiErrorState(err, 'Lỗi khi gọi AI.');
      const nextError = aiProvider === 'hosted' ? toHostedUiError(baseError) : baseError;
      const backupModel = shouldTryFallbackModel(nextError.code)
        ? getFallbackModels(selectedModel, modelName, aiProvider)[0] ?? null
        : null;
      setSuggestedRecoveryModel(backupModel);
      setLastFailureScope('analysis');
      setActiveModelHealth(AiTelemetryService.recordFailure(modelName, nextError.code));
      setTelemetryVersion(value => value + 1);
      if (nextError.code !== 'user_cancelled') {
        setErrorState(nextError);
        setIsShowingLastGoodResult(!!analysisResult);
      }
    } finally {
      if (analyzeRequestIdRef.current === requestId) {
        activeRequestAbortRef.current = null;
        pendingStreamStatusRef.current = null;
        if (streamStatusTimerRef.current) {
          clearTimeout(streamStatusTimerRef.current);
          streamStatusTimerRef.current = null;
        }
        setIsLoading(false);
        setStreamStatus(IDLE_STREAM_STATUS);
        activeAttemptRef.current = { attemptNumber: 1, maxAttempts: 3 };
      }
    }
  };

  useEffect(() => {
    if (!isAiReady) {
      return;
    }

    const savedThread = AnalysisThreadService.loadThread(chart, currentFocus);
    if (savedThread) {
      syncThreadState(savedThread);
      setErrorState(null);
      return;
    }

    if (targetPalaceName) {
      void handleAnalyze(targetPalaceName);
    }
  }, [targetPalaceName, apiKey, isAiReady, chart, aiProvider]);

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!question.trim() || !currentChatSession || !currentThread) {
      return;
    }

    await sendMessageWithModel(
      question.trim(),
      resolveAiModelPreference(selectedModel, aiProvider),
    );
  };

  const sendMessageWithModel = async (
    userMessage: string,
    modelName: string,
    baseThread: AnalysisThread | null = currentThread,
    options?: { preserveDraft?: boolean; forceNewSession?: boolean },
  ) => {
    if (!baseThread) {
      return;
    }

    setErrorState(null);
    setLastFailureScope(null);
    setSuggestedRecoveryModel(null);
    if (modelName === activeModel) {
      setFallbackState(null);
    }

    try {
      const abortController = new AbortController();
      activeRequestAbortRef.current?.abort('user_cancelled');
      activeRequestAbortRef.current = abortController;
      setIsLoading(true);
      setPendingChatMessage(userMessage);
      setPendingChatStartedAt(Date.now());
      setStreamStatus({
        phase: 'requesting',
        focusArea: baseThread.focusArea,
        receivedChars: 0,
        receivedChunks: 0,
        attemptNumber: 1,
        maxAttempts: 3,
        retryAfterMs: 0,
        retryCode: null,
      });

      let session;
      const canReuseSession = !options?.forceNewSession
        && modelName === activeModel
        && Boolean(currentChatSession);
      if (aiProvider === 'hosted') {
        const { FirebaseAiService } = await loadFirebaseAiServiceModule();
        session = canReuseSession
          ? currentChatSession!
          : FirebaseAiService.createChatSession(modelName);
      } else if (aiProvider === 'gemini') {
        const { GeminiService } = await loadGeminiServiceModule();
        session = canReuseSession
          ? currentChatSession!
          : GeminiService.createChatSession(apiKey, modelName);
      } else {
        const { AgentRouterService } = await loadAgentRouterServiceModule();
        session = canReuseSession
          ? currentChatSession!
          : AgentRouterService.createChatSession(apiKey, modelName);
      }

      if (!canReuseSession) {
        setCurrentChatSession(session);
      }
      const startedAt = Date.now();
      const aiResponse = await session.sendMessage(baseThread, userMessage, {
        abortSignal: abortController.signal,
        chart,
        temperature,
      });
      AiTelemetryService.recordSuccess(modelName, Date.now() - startedAt);
      setTelemetryVersion(value => value + 1);
      setActiveModel(modelName);
      setActiveModelHealth(AiTelemetryService.getSnapshot(modelName));

      const threadWithUserTurn = AnalysisThreadService.appendTurn(baseThread, 'user', userMessage);
      const threadWithReply = AnalysisThreadService.appendTurn(
        threadWithUserTurn,
        'ai',
        aiResponse,
        Date.now(),
        modelName,
      );
      syncThreadState(threadWithReply);
      AnalysisThreadService.saveThread(threadWithReply);
      if (!options?.preserveDraft) {
        setQuestion('');
      }
      lastFailedRequestRef.current = null;
      setPendingChatMessage(null);
    } catch (err: unknown) {
      const baseError = toUiErrorState(err, 'Lỗi khi gửi tin nhắn.');
      const nextError = aiProvider === 'hosted' ? toHostedUiError(baseError) : baseError;
      const backupModel = shouldTryFallbackModel(nextError.code)
        ? getFallbackModels(selectedModel, modelName, aiProvider)[0] ?? null
        : null;
      setSuggestedRecoveryModel(backupModel);
      setLastFailureScope('chat');
      lastFailedRequestRef.current = {
        message: userMessage,
        baseThread,
        preserveDraft: options?.preserveDraft,
      };
      setActiveModelHealth(AiTelemetryService.recordFailure(modelName, nextError.code));
      setTelemetryVersion(value => value + 1);
      if (nextError.code !== 'user_cancelled') {
        setErrorState(nextError);
      }
      setPendingChatMessage(null);
    } finally {
      activeRequestAbortRef.current = null;
      setIsLoading(false);
      setPendingChatStartedAt(null);
      setStreamStatus(IDLE_STREAM_STATUS);
    }
  };

  const regenerateLastChatTurn = async (modelName: string) => {
    if (!currentThread) {
      return;
    }

    const { turns } = currentThread;
    let lastUserIndex = -1;
    for (let index = turns.length - 1; index >= 0; index -= 1) {
      if (turns[index]?.role === 'user') {
        lastUserIndex = index;
        break;
      }
    }

    if (lastUserIndex < 0) {
      return;
    }

    const userMessage = turns[lastUserIndex]!.msg;
    const baseThread = AnalysisThreadService.truncateTurns(currentThread, lastUserIndex);
    await sendMessageWithModel(userMessage, modelName, baseThread, {
      preserveDraft: true,
      forceNewSession: true,
    });
  };

  const handleRegenerateLastChat = async () => {
    if (isLoading) {
      return;
    }
    await regenerateLastChatTurn(resolveAiModelPreference(selectedModel, aiProvider));
  };

  const handleRerunAnalysis = () => {
    if (isLoading) {
      return;
    }
    void handleAnalyze(currentFocus === 'overall' ? undefined : currentFocus);
  };

  const handleResetThread = () => {
    if (!currentThread) return;
    const reset = AnalysisThreadService.resetConversation(currentThread);
    syncThreadState(reset);
    setErrorState(null);
    setLastFailureScope(null);
    setSuggestedRecoveryModel(null);
    setQuestion('');
    lastFailedRequestRef.current = null;
  };

  const handleNavigateFocus = (focusArea: AnalysisFocusArea) => {
    cancelActiveAnalysis();
    if (onNavigateFocus) {
      onNavigateFocus(focusArea);
    }
  };

  const loadingFocusArea = isLoading
    ? (streamStatus.focusArea ?? currentFocus)
    : currentFocus;

  const palaceLabel = formatFocusAreaLabel(loadingFocusArea);

  const getLoadingMessage = () => {
    if (streamStatus.phase === 'requesting') {
      return `Đang kết nối tới AI để luận giải ${palaceLabel}...`;
    }
    if (streamStatus.phase === 'receiving') {
      return `Đang nhận kết quả (${formatStreamSize(streamStatus.receivedChars)})...`;
    }
    if (streamStatus.phase === 'retrying') {
      return `Đang thử lại lần ${streamStatus.attemptNumber}/${streamStatus.maxAttempts} sau ${formatRetryDelay(streamStatus.retryAfterMs)}...`;
    }
    return '';
  };

  const getLoadingHint = () => {
    if (isThinkingHeavyModel(activeModel)) {
      return 'Model chuyên sâu có thể cần 10–30 giây để phân tích các tổ hợp sao.';
    }
    return 'Model phản hồi nhanh thường hoàn tất dưới 10 giây.';
  };

  const loadingMessage = getLoadingMessage();
  const loadingHint = getLoadingHint();

  const modelOptions = useMemo(
    () => getAiModelOptions(aiProvider, customModelIds),
    [aiProvider, customModelIds, telemetryVersion],
  );
  const hasLastChatQuestion = Boolean(currentThread?.turns.some(turn => turn.role === 'user'));
  const activeModelHealthText = formatHealthLabel(activeModelHealth);
  const activeModelLatencyText = activeModelHealth.averageLatencyMs
    ? `Độ trễ gần đây khoảng ${(activeModelHealth.averageLatencyMs / 1000).toFixed(1)} giây.`
    : 'Chưa có dữ liệu độ trễ cho model này.';

  const handleModelChange = (preference: string, options?: { rerun?: boolean }) => {
    if (!preference) {
      return;
    }

    cancelActiveAnalysis();
    cancelActiveChatRequest();
    const resolved = resolveAiModelPreference(preference, aiProvider);
    setSelectedModel(preference);
    setActiveModel(resolved);
    setCurrentChatSession(null);
    AiPreferencesService.setModelPreference(aiProvider, preference);
    setErrorState(null);
    setFallbackState(null);
    setIsShowingLastGoodResult(false);
    setLastFailureScope(null);
    setSuggestedRecoveryModel(null);

    const shouldRerun = options?.rerun ?? autoRerunOnModelChange;
    if (!shouldRerun || !isAiReady) {
      return;
    }

    if (hasLastChatQuestion) {
      void regenerateLastChatTurn(resolved);
      return;
    }

    if (hasAnalysisResult || lastFailureScope === 'analysis' || currentThread) {
      const focus = currentThread?.focusArea ?? currentFocus;
      void analyzeWithModel(
        resolved,
        focus === 'overall' ? undefined : focus,
        { suppressFallback: true },
      );
    }
  };

  const handleTemperatureChange = (value: number) => {
    setTemperature(AiPreferencesService.setTemperature(value));
  };

  const handleAutoRerunChange = (enabled: boolean) => {
    AiPreferencesService.setAutoRerunOnModelChange(enabled);
    setAutoRerunOnModelChange(enabled);
  };

  const handleAddCustomModel = (rawModelId: string): { ok: boolean; modelId?: string; error?: string } => {
    const normalized = normalizeCustomModelId(rawModelId);
    if (!normalized) {
      return {
        ok: false,
        error: 'ID model không hợp lệ. Chỉ dùng chữ, số và các ký tự . _ : / - (tối đa 120 ký tự).',
      };
    }

    const existingOption = modelOptions.find(option => option.id === normalized);
    if (existingOption && !existingOption.isCustom) {
      handleModelChange(normalized);
      return { ok: true, modelId: normalized };
    }

    const saved = AiPreferencesService.addCustomModel(aiProvider, normalized);
    if (!saved) {
      return {
        ok: false,
        error: 'Không thể thêm model. Mỗi nhà cung cấp tối đa 12 model tùy chỉnh.',
      };
    }

    setCustomModelIds(AiPreferencesService.getCustomModels(aiProvider));
    handleModelChange(saved);
    return { ok: true, modelId: saved };
  };

  const handleRemoveCustomModel = (modelId: string) => {
    const next = AiPreferencesService.removeCustomModel(aiProvider, modelId);
    setCustomModelIds(next);
    if (selectedModel === modelId) {
      handleModelChange(AUTO_MODEL_ID, { rerun: false });
    }
  };

  const handleResetTelemetry = () => {
    AiTelemetryService.resetAll();
    setTelemetryVersion(value => value + 1);
    setActiveModelHealth(AiTelemetryService.getSnapshot(activeModel));
  };

  return {
    apiKey,
    selectedModel,
    activeModel,
    modelOptions,
    aiProvider,
    isHostedMode,
    isAiReady,
    hostedAvailable: IS_FIREBASE_HOSTED_CONFIGURED,
    isHostedLimitReached,
    isLoading,
    analysisResult,
    currentThread,
    currentChatSession,
    errorState,
    fallbackState,
    isShowingLastGoodResult,
    activeModelHealth,
    question,
    pendingChatMessage,
    pendingChatElapsedMs,
    streamStatus,
    currentFocus,
    hasAnalysisResult,
    visiblePalaceFocus,
    loadingFocusArea,
    loadingMessage,
    loadingHint,
    activeModelHealthText,
    activeModelLatencyText,
    temperature,
    autoRerunOnModelChange,
    customModelIds,
    hasLastChatQuestion,
    setQuestion,
    handleAnalyze,
    handleSendMessage,
    handleResetThread,
    handleNavigateFocus,
    suggestedRecoveryModel,
    lastFailureScope,
    retryAnalyze: () => {
      void handleAnalyze(currentFocus === 'overall' ? undefined : currentFocus);
    },
    retryAnalyzeWithSuggestedModel: () => {
      if (suggestedRecoveryModel) {
        void analyzeWithModel(suggestedRecoveryModel, currentFocus === 'overall' ? undefined : currentFocus);
      }
    },
    cancelActiveAnalysis,
    cancelActiveChatRequest,
    retryLastMessage: async () => {
      const failed = lastFailedRequestRef.current;
      if (failed) {
        await sendMessageWithModel(
          failed.message,
          resolveAiModelPreference(selectedModel, aiProvider),
          failed.baseThread ?? currentThread,
          { preserveDraft: failed.preserveDraft },
        );
      }
    },
    retryLastMessageWithSuggestedModel: async () => {
      const failed = lastFailedRequestRef.current;
      if (failed && suggestedRecoveryModel) {
        await sendMessageWithModel(
          failed.message,
          suggestedRecoveryModel,
          failed.baseThread ?? currentThread,
          { preserveDraft: failed.preserveDraft },
        );
      }
    },
    handleKeyReady: (key: string, model: string, provider: AiProvider = 'gemini') => {
      const targetProvider = provider === 'hosted' ? 'gemini' : provider;
      setApiKey(key);
      setSelectedModel(model);
      setActiveModel(resolveAiModelPreference(model, targetProvider));
      setAiProvider(targetProvider);
      setCustomModelIds(AiPreferencesService.getCustomModels(targetProvider));
      AiPreferencesService.setModelPreference(targetProvider, model);
      lastFailedRequestRef.current = null;
      setErrorState(null);
      setFallbackState(null);
      setIsShowingLastGoodResult(false);
      setLastFailureScope(null);
      setSuggestedRecoveryModel(null);
      setPendingChatMessage(null);
      setPendingChatStartedAt(null);
    },
    handleLockKey: () => {
      cancelActiveAnalysis();
      setApiKey('');
      setActiveModel(resolveAiModelPreference(selectedModel, aiProvider));
      syncThreadState(null);
      setCurrentChatSession(null);
      setQuestion('');
      setPendingChatMessage(null);
      setPendingChatStartedAt(null);
      lastFailedRequestRef.current = null;
    },
    handleUseOwnKey: () => {
      cancelActiveAnalysis();
      cancelActiveChatRequest();
      const preferred = AiPreferencesService.getModelPreference('gemini');
      setApiKey('');
      setAiProvider('gemini');
      setSelectedModel(preferred);
      setActiveModel(resolveAiModelPreference(preferred, 'gemini'));
      setCustomModelIds(AiPreferencesService.getCustomModels('gemini'));
      setCurrentChatSession(null);
      lastFailedRequestRef.current = null;
      setErrorState(null);
      setFallbackState(null);
      setIsShowingLastGoodResult(false);
      setLastFailureScope(null);
      setSuggestedRecoveryModel(null);
      setPendingChatMessage(null);
      setPendingChatStartedAt(null);
    },
    handleUseHosted: () => {
      if (!IS_FIREBASE_HOSTED_CONFIGURED) {
        return;
      }
      cancelActiveAnalysis();
      cancelActiveChatRequest();
      const preferred = AiPreferencesService.getModelPreference('hosted');
      setApiKey('');
      setAiProvider('hosted');
      setSelectedModel(preferred);
      setActiveModel(resolveAiModelPreference(preferred, 'hosted'));
      setCustomModelIds(AiPreferencesService.getCustomModels('hosted'));
      setCurrentChatSession(null);
      lastFailedRequestRef.current = null;
      setErrorState(null);
      setFallbackState(null);
      setIsShowingLastGoodResult(false);
      setLastFailureScope(null);
      setSuggestedRecoveryModel(null);
      setPendingChatMessage(null);
      setPendingChatStartedAt(null);
    },
    handleModelChange,
    handleRerunAnalysis,
    handleRegenerateLastChat,
    handleTemperatureChange,
    handleAutoRerunChange,
    handleAddCustomModel,
    handleRemoveCustomModel,
    handleResetTelemetry,
    handleDismissError: () => {
      setErrorState(null);
      setLastFailureScope(null);
      setSuggestedRecoveryModel(null);
    },
  };
}
