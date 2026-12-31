import { __testing } from '../../src/services/FirebaseAiService';

describe('FirebaseAiService error normalization', () => {
  const { normalizeHostedError, getErrorRetryAfterMs } = __testing;

  it('maps Firebase App Check failures to app_check_failed', () => {
    const error = normalizeHostedError(
      {
        code: 'ai/fetch-error',
        status: 401,
        message: 'Firebase App Check token is invalid.',
      },
      'gemini-2.5-flash',
      1,
      3,
      false,
    );

    expect(error.code).toBe('app_check_failed');
    expect(error.retryable).toBe(false);
  });

  it('distinguishes per-minute rate limits from exhausted quota', () => {
    const rateLimit = normalizeHostedError(
      {
        status: 429,
        message: 'Quota exceeded for quota metric GenerateContentRequestsPerMinutePerProjectPerUser',
      },
      'gemini-2.5-flash',
      1,
      3,
      false,
    );
    const quota = normalizeHostedError(
      {
        status: 429,
        message: 'Quota exceeded for quota metric GenerateContentRequestsPerDayPerProjectPerUser',
      },
      'gemini-2.5-flash',
      1,
      3,
      false,
    );

    expect(rateLimit.code).toBe('rate_limited');
    expect(rateLimit.retryable).toBe(true);
    expect(quota.code).toBe('quota_exceeded');
    expect(quota.retryable).toBe(false);
  });

  it('maps missing anonymous auth or disabled AI Logic to hosted_unavailable', () => {
    const authError = normalizeHostedError(
      {
        code: 'auth/operation-not-allowed',
        message: 'Firebase: Error (auth/operation-not-allowed).',
      },
      'gemini-2.5-flash',
      1,
      3,
      false,
    );
    const apiError = normalizeHostedError(
      {
        code: 'ai/api-not-enabled',
        status: 403,
        message: 'Firebase AI Logic API is not enabled for this project.',
      },
      'gemini-2.5-flash',
      1,
      3,
      false,
    );

    expect(authError.code).toBe('hosted_unavailable');
    expect(apiError.code).toBe('hosted_unavailable');
  });

  it('extracts retry delay from Google API error details', () => {
    const retryAfterMs = getErrorRetryAfterMs({
      customErrorData: {
        status: 429,
        errorDetails: [{ retryDelay: '12.5s' }],
      },
    });

    expect(retryAfterMs).toBe(12500);
  });

  it('maps aborted requests to user_cancelled', () => {
    const abortError = new DOMException('Aborted', 'AbortError');
    const error = normalizeHostedError(
      abortError,
      'gemini-2.5-flash',
      1,
      3,
      false,
    );

    expect(error.code).toBe('user_cancelled');
  });

  it('maps truncated SSE stream errors to retryable invalid_json', () => {
    const parseError = Object.assign(new Error('AI: Failed to parse stream (AI/parse-failed)'), {
      code: 'ai/parse-failed',
    });

    const error = normalizeHostedError(
      parseError,
      'gemini-3.5-flash-lite',
      1,
      3,
      false,
    );

    expect(error.code).toBe('invalid_json');
    expect(error.retryable).toBe(true);
  });
});
