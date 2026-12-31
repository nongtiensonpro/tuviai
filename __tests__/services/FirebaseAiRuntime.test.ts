jest.mock('firebase/app', () => ({
  getApps: () => [],
  getApp: () => ({}),
  initializeApp: jest.fn(() => ({})),
}));

jest.mock('firebase/app-check', () => ({
  initializeAppCheck: jest.fn(),
  ReCaptchaEnterpriseProvider: class ReCaptchaEnterpriseProvider {},
}));

jest.mock('firebase/auth', () => ({
  getAuth: jest.fn(() => ({
    authStateReady: () => Promise.resolve(),
    currentUser: { uid: 'test-user' },
  })),
  signInAnonymously: jest.fn(),
}));

jest.mock('firebase/ai', () => {
  const getAI = jest.fn();
  const getGenerativeModel = jest.fn();
  const GoogleAIBackend = class GoogleAIBackend {};

  return { getAI, getGenerativeModel, GoogleAIBackend };
});

import { FirebaseAiService, __testing } from '../../src/services/FirebaseAiService';
import { getAI, getGenerativeModel } from 'firebase/ai';
import { createMockChart } from '../fixtures/mockChart';

describe('FirebaseAiService runtime configuration', () => {
  beforeEach(() => {
    __testing.ensureFirebaseRuntimeReset();
    jest.clearAllMocks();
    (globalThis as { window?: unknown }).window = {};
  });

  afterEach(() => {
    delete (globalThis as { window?: unknown }).window;
    __testing.ensureFirebaseRuntimeReset();
  });

  it('uses limited-use App Check tokens to satisfy AI Logic replay protection', async () => {
    jest.mocked(getAI).mockReturnValue({} as never);
    jest.mocked(getGenerativeModel).mockReturnValue({
      generateContentStream: jest.fn(async () => ({
        stream: (async function* () {
          yield { text: () => '{"summary":"ok"}' };
        })(),
      })),
    } as never);

    const result = await FirebaseAiService.analyzeChartJSON(
      createMockChart(),
      undefined,
      undefined,
      'gemini-3.5-flash-lite',
    );

    expect(result.summary).toBe('ok');
    expect(getAI).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ useLimitedUseAppCheckTokens: true }),
    );
  });

  it('falls back to non-streaming generateContent when the SSE stream fails to parse', async () => {
    const parseError = Object.assign(new Error('AI: Failed to parse stream (AI/parse-failed)'), {
      code: 'ai/parse-failed',
    });
    const generateContent = jest.fn(async () => ({
      response: { text: () => '{"summary":"fallback ok"}' },
    }));
    jest.mocked(getAI).mockReturnValue({} as never);
    jest.mocked(getGenerativeModel).mockReturnValue({
      generateContentStream: jest.fn(async () => {
        throw parseError;
      }),
      generateContent,
    } as never);

    const result = await FirebaseAiService.analyzeChartJSON(
      createMockChart(),
      undefined,
      undefined,
      'gemini-3.5-flash-lite',
    );

    expect(result.summary).toBe('fallback ok');
    expect(generateContent).toHaveBeenCalledTimes(1);
  });
});
