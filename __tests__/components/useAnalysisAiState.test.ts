/** @jest-environment jsdom */
import React from 'react';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { createMockChart } from '../fixtures/mockChart';
import { AiTelemetryService } from '@services/AiTelemetryService';
import { AnalysisThreadService } from '@services/AnalysisThreadService';
import { useAnalysisAiState } from '@components/useAnalysisAiState';

const mockAnalyzeChartJSON = jest.fn();
const mockCreateChatSession = jest.fn();
const mockHostedAnalyze = jest.fn();
const mockHostedCreateChatSession = jest.fn();

jest.mock('../../src/services/GeminiService', () => ({
  GeminiService: {
    analyzeChartJSON: (...args: unknown[]) => mockAnalyzeChartJSON(...args),
    createChatSession: (...args: unknown[]) => mockCreateChatSession(...args),
  },
}));

jest.mock('../../src/services/FirebaseAiService', () => ({
  FirebaseAiService: {
    analyzeChartJSON: (...args: unknown[]) => mockHostedAnalyze(...args),
    createChatSession: (...args: unknown[]) => mockHostedCreateChatSession(...args),
  },
}));

type HookResult = ReturnType<typeof useAnalysisAiState>;

function flushPromises(): Promise<void> {
  return new Promise(resolve => {
    setTimeout(resolve, 0);
  });
}

async function flushReact(): Promise<void> {
  await act(async () => {
    await flushPromises();
  });
}

async function waitFor(check: () => void, attempts: number = 10): Promise<void> {
  let lastError: unknown;

  for (let index = 0; index < attempts; index += 1) {
    try {
      check();
      return;
    } catch (error) {
      lastError = error;
      await flushReact();
    }
  }

  throw lastError instanceof Error ? lastError : new Error('waitFor failed');
}

describe('useAnalysisAiState', () => {
  let container: HTMLDivElement;
  let root: Root;
  let latestResult: HookResult | null = null;

  const chart = createMockChart();

  function Harness() {
    latestResult = useAnalysisAiState({ chart });
    return null;
  }

  beforeEach(() => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    document.body.innerHTML = '';
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    latestResult = null;
    localStorage.clear();
    sessionStorage.clear();
    mockAnalyzeChartJSON.mockReset();
    mockCreateChatSession.mockReset();
    mockHostedAnalyze.mockReset();
    mockHostedCreateChatSession.mockReset();
    mockHostedCreateChatSession.mockReturnValue({
      sendMessage: jest.fn(),
    });
  });

  afterEach(async () => {
    await act(async () => {
      root.unmount();
      await flushPromises();
    });
  });

  async function renderHarness(): Promise<HookResult> {
    await act(async () => {
      root.render(React.createElement(Harness));
      await flushPromises();
    });

    if (!latestResult) {
      throw new Error('Hook did not render');
    }

    return latestResult;
  }

  it('suggests a backup model after failure and only switches when the user retries manually', async () => {
    mockAnalyzeChartJSON.mockImplementation(async (_apiKey, _chart, _target, _question, modelName) => {
      if (modelName === 'gemini-3.1-pro-preview') {
        throw {
          code: 'model_overloaded',
          message: 'Model overloaded',
          retryable: true,
          suggestedAction: 'retry',
        };
      }

      return {
        summary: `resolved by ${modelName}`,
        palace_analysis: 'ok',
        key_points: ['a'],
        karmic_interactions: ['b'],
        referenced_palaces: ['Mệnh'],
        sihua_triggers: 'c',
        modern_advice: 'd',
        follow_up_suggestions: ['e'],
      };
    });

    await renderHarness();

    await act(async () => {
      latestResult?.handleKeyReady('AIza-fake', 'gemini-3.1-pro-preview');
      await flushPromises();
    });

    await act(async () => {
      await latestResult?.handleAnalyze();
      await flushPromises();
    });

    await waitFor(() => {
      expect(latestResult?.analysisResult).toBeNull();
      expect(latestResult?.errorState?.code).toBe('model_overloaded');
      expect(latestResult?.suggestedRecoveryModel).toBe('gemini-2.5-flash');
      expect(latestResult?.activeModel).toBe('gemini-3.1-pro-preview');
    });

    await act(async () => {
      latestResult?.retryAnalyzeWithSuggestedModel();
      await flushPromises();
    });

    await waitFor(() => {
      expect(latestResult?.analysisResult?.summary).toBe('resolved by gemini-2.5-flash');
      expect(latestResult?.activeModel).toBe('gemini-2.5-flash');
    });

    const primarySnapshot = AiTelemetryService.getSnapshot('gemini-3.1-pro-preview');
    const backupSnapshot = AiTelemetryService.getSnapshot('gemini-2.5-flash');

    expect(primarySnapshot.lastErrorCode).toBe('model_overloaded');
    expect(backupSnapshot.healthLabel).not.toBe('unknown');
    expect(mockAnalyzeChartJSON).toHaveBeenCalledTimes(2);
  });

  it('keeps the chat draft when follow-up sending fails', async () => {
    mockAnalyzeChartJSON.mockResolvedValue({
      summary: 'summary',
      palace_analysis: 'analysis',
      key_points: ['a'],
      karmic_interactions: ['b'],
      referenced_palaces: ['Mệnh'],
      sihua_triggers: 'c',
      modern_advice: 'd',
      follow_up_suggestions: ['e'],
    });

    const sendMessage = jest.fn<Promise<string>, [unknown, string]>()
      .mockRejectedValueOnce({
        code: 'network_unavailable',
        message: 'network down',
        retryable: true,
        suggestedAction: 'retry',
      })
      .mockResolvedValueOnce('Đã gửi lại thành công');

    mockCreateChatSession.mockReturnValue({
      sendMessage,
    });

    await renderHarness();

    await act(async () => {
      latestResult?.handleKeyReady('AIza-fake', 'gemini-3.1-pro-preview');
      await flushPromises();
    });

    await act(async () => {
      await latestResult?.handleAnalyze();
      await flushPromises();
    });

    await waitFor(() => {
      expect(latestResult?.currentChatSession).not.toBeNull();
      expect(latestResult?.currentThread).not.toBeNull();
    });

    await act(async () => {
      latestResult?.setQuestion('Câu hỏi giữ lại khi lỗi');
      await flushPromises();
    });

    await act(async () => {
      await latestResult?.handleSendMessage({ preventDefault() {} } as React.FormEvent);
      await flushPromises();
    });

    expect(latestResult?.question).toBe('Câu hỏi giữ lại khi lỗi');
    expect(latestResult?.errorState?.code).toBe('network_unavailable');
    expect(latestResult?.lastFailureScope).toBe('chat');
    expect(latestResult?.suggestedRecoveryModel).toBe('gemini-2.5-flash');
    expect(latestResult?.currentThread?.turns).toHaveLength(0);

    await act(async () => {
      await latestResult?.retryLastMessage();
      await flushPromises();
    });

    await waitFor(() => {
      expect(latestResult?.question).toBe('');
      expect(latestResult?.currentThread?.turns).toHaveLength(2);
      expect(latestResult?.currentThread?.turns[1]?.msg).toBe('Đã gửi lại thành công');
    });
    expect(sendMessage).toHaveBeenCalledWith(
      expect.anything(),
      expect.any(String),
      expect.objectContaining({ chart }),
    );
  });

  it('uses the healthiest model in auto mode and respects a manual model override', async () => {
    AiTelemetryService.recordSuccess('gemini-2.5-flash', 700);
    mockAnalyzeChartJSON.mockResolvedValue({
      summary: 'summary',
      palace_analysis: 'analysis',
      key_points: ['a'],
      karmic_interactions: ['b'],
      referenced_palaces: ['Mệnh'],
      sihua_triggers: 'c',
      modern_advice: 'd',
      follow_up_suggestions: ['e'],
    });

    await renderHarness();

    await act(async () => {
      latestResult?.handleKeyReady('AIza-fake', 'auto');
      await flushPromises();
    });

    expect(latestResult?.selectedModel).toBe('auto');
    expect(latestResult?.activeModel).toBe('gemini-2.5-flash');

    await act(async () => {
      await latestResult?.handleAnalyze();
      await flushPromises();
    });

    expect(mockAnalyzeChartJSON.mock.calls[0]?.[4]).toBe('gemini-2.5-flash');

    await act(async () => {
      latestResult?.handleModelChange('gemini-3.1-pro-preview');
      await flushPromises();
    });

    expect(latestResult?.selectedModel).toBe('gemini-3.1-pro-preview');
    expect(latestResult?.activeModel).toBe('gemini-3.1-pro-preview');

    await act(async () => {
      await latestResult?.handleAnalyze();
      await flushPromises();
    });

    const lastCall = mockAnalyzeChartJSON.mock.calls[mockAnalyzeChartJSON.mock.calls.length - 1];
    expect(lastCall?.[4]).toBe('gemini-3.1-pro-preview');
  });

  it('updates health text from telemetry after a successful analysis', async () => {
    mockAnalyzeChartJSON.mockResolvedValue({
      summary: 'summary',
      palace_analysis: 'analysis',
      key_points: ['a'],
      karmic_interactions: ['b'],
      referenced_palaces: ['Mệnh'],
      sihua_triggers: 'c',
      modern_advice: 'd',
      follow_up_suggestions: ['e'],
    });

    await renderHarness();

    await act(async () => {
      latestResult?.handleKeyReady('AIza-fake', 'gemini-3.1-pro-preview');
      await flushPromises();
    });

    await act(async () => {
      await latestResult?.handleAnalyze();
      await flushPromises();
    });

    await waitFor(() => {
      expect(latestResult?.analysisResult?.summary).toBe('summary');
      expect(latestResult?.activeModelHealth.healthLabel).not.toBe('unknown');
      expect(latestResult?.activeModelHealthText).not.toContain('Chưa đủ dữ liệu');
    });

    const savedThread = AnalysisThreadService.loadThread(chart, 'overall');
    expect(savedThread?.analysis.summary).toBe('summary');
  });

  it('runs hosted Firebase analysis without requiring an API key', async () => {
    mockHostedAnalyze.mockResolvedValue({
      summary: 'hosted summary',
      palace_analysis: 'hosted analysis',
      key_points: ['a'],
      karmic_interactions: ['b'],
      referenced_palaces: ['Mệnh'],
      sihua_triggers: 'c',
      modern_advice: 'd',
      follow_up_suggestions: ['e'],
    });

    await renderHarness();

    expect(latestResult?.isHostedMode).toBe(true);
    expect(latestResult?.isAiReady).toBe(true);
    expect(latestResult?.hostedAvailable).toBe(true);
    expect(latestResult?.apiKey).toBe('');
    expect(latestResult?.activeModel).toBe('gemini-3.5-flash-lite');

    await act(async () => {
      await latestResult?.handleAnalyze();
      await flushPromises();
    });

    await waitFor(() => {
      expect(latestResult?.analysisResult?.summary).toBe('hosted summary');
      expect(latestResult?.errorState).toBeNull();
    });

    expect(mockHostedAnalyze).toHaveBeenCalledTimes(1);
    expect(mockHostedAnalyze.mock.calls[0]?.[0]).toBe(chart);
    expect(mockHostedAnalyze.mock.calls[0]?.[3]).toBe('gemini-3.5-flash-lite');
    expect(mockAnalyzeChartJSON).not.toHaveBeenCalled();
  });

  it('lets the user select another hosted model without entering an API key', async () => {
    mockHostedAnalyze.mockResolvedValue({
      summary: 'hosted alternative',
      palace_analysis: 'analysis',
      key_points: ['a'],
      karmic_interactions: ['b'],
      referenced_palaces: ['Mệnh'],
      sihua_triggers: 'c',
      modern_advice: 'd',
      follow_up_suggestions: ['e'],
    });

    await renderHarness();

    expect(latestResult?.modelOptions.length).toBeGreaterThan(1);

    await act(async () => {
      latestResult?.handleModelChange('gemini-3.8-flash');
      await flushPromises();
    });

    expect(latestResult?.selectedModel).toBe('gemini-3.8-flash');
    expect(latestResult?.activeModel).toBe('gemini-3.8-flash');
    expect(latestResult?.apiKey).toBe('');

    await act(async () => {
      await latestResult?.handleAnalyze();
      await flushPromises();
    });

    expect(mockHostedAnalyze.mock.calls[0]?.[3]).toBe('gemini-3.8-flash');
    expect(latestResult?.analysisResult?.summary).toBe('hosted alternative');
  });

  it('offers BYOK after hosted quota is exhausted and can switch back to hosted mode', async () => {
    mockHostedAnalyze.mockRejectedValue({
      code: 'quota_exceeded',
      message: 'Quota exceeded',
      retryable: false,
      suggestedAction: 'wait or use own key',
    });

    await renderHarness();

    await act(async () => {
      await latestResult?.handleAnalyze();
      await flushPromises();
    });

    await waitFor(() => {
      expect(latestResult?.errorState?.code).toBe('quota_exceeded');
      expect(latestResult?.isHostedLimitReached).toBe(true);
    });

    expect(latestResult?.errorState?.message).toContain('Lượt luận giải miễn phí');
    expect(latestResult?.suggestedRecoveryModel).toBeNull();

    await act(async () => {
      latestResult?.handleUseOwnKey();
      await flushPromises();
    });

    expect(latestResult?.isHostedMode).toBe(false);
    expect(latestResult?.isAiReady).toBe(false);
    expect(latestResult?.apiKey).toBe('');
    expect(latestResult?.errorState).toBeNull();
    expect(latestResult?.activeModel).toBe('gemini-3.1-pro-preview');

    await act(async () => {
      latestResult?.handleUseHosted();
      await flushPromises();
    });

    expect(latestResult?.isHostedMode).toBe(true);
    expect(latestResult?.isAiReady).toBe(true);
    expect(latestResult?.errorState).toBeNull();
    // Model mặc định vừa bị lỗi quota nên auto ưu tiên model hosted kế tiếp.
    expect(latestResult?.activeModel).toBe('gemini-helium');
  });

  it('treats App Check failures as hosted limits instead of invalid BYOK keys', async () => {
    mockHostedAnalyze.mockRejectedValue({
      code: 'app_check_failed',
      message: 'Firebase App Check token is invalid',
      retryable: false,
      suggestedAction: 'retry or use own key',
    });

    await renderHarness();

    await act(async () => {
      await latestResult?.handleAnalyze();
      await flushPromises();
    });

    await waitFor(() => {
      expect(latestResult?.errorState?.code).toBe('app_check_failed');
      expect(latestResult?.isHostedLimitReached).toBe(true);
    });

    expect(latestResult?.suggestedRecoveryModel).toBeNull();
    expect(latestResult?.errorState?.message).toContain('Chưa thể xác minh phiên truy cập');

    await act(async () => {
      latestResult?.handleDismissError();
      await flushPromises();
    });

    expect(latestResult?.errorState).toBeNull();
    expect(latestResult?.isHostedLimitReached).toBe(false);
  });

  it('passes temperature, reruns analysis, manages custom models and resets telemetry', async () => {
    mockAnalyzeChartJSON.mockImplementation(async (_apiKey, _chart, _target, _question, modelName) => ({
      summary: `summary by ${modelName}`,
      palace_analysis: 'analysis',
      key_points: ['a'],
      karmic_interactions: ['b'],
      referenced_palaces: ['Mệnh'],
      sihua_triggers: 'c',
      modern_advice: 'd',
      follow_up_suggestions: ['e'],
    }));

    await renderHarness();

    await act(async () => {
      latestResult?.handleKeyReady('AIza-fake', 'gemini-3.1-pro-preview');
      await flushPromises();
    });

    await act(async () => {
      latestResult?.handleTemperatureChange(0.3);
      await flushPromises();
    });
    expect(latestResult?.temperature).toBe(0.3);

    await act(async () => {
      await latestResult?.handleAnalyze();
      await flushPromises();
    });

    await waitFor(() => {
      expect(latestResult?.analysisResult?.summary).toBe('summary by gemini-3.1-pro-preview');
    });
    expect(mockAnalyzeChartJSON.mock.calls[0]?.[6]).toEqual(expect.objectContaining({ temperature: 0.3 }));

    await act(async () => {
      latestResult?.handleModelChange('gemini-2.5-flash');
      await flushPromises();
    });
    expect(mockAnalyzeChartJSON).toHaveBeenCalledTimes(1);

    await act(async () => {
      latestResult?.handleRerunAnalysis();
      await flushPromises();
    });

    await waitFor(() => {
      expect(latestResult?.analysisResult?.summary).toBe('summary by gemini-2.5-flash');
      expect(mockAnalyzeChartJSON).toHaveBeenCalledTimes(2);
    });
    expect(mockAnalyzeChartJSON.mock.calls[1]?.[4]).toBe('gemini-2.5-flash');

    await act(async () => {
      const result = latestResult?.handleAddCustomModel('gemini-2.5-pro-exp');
      expect(result).toEqual({ ok: true, modelId: 'gemini-2.5-pro-exp' });
      await flushPromises();
    });

    expect(latestResult?.selectedModel).toBe('gemini-2.5-pro-exp');
    expect(latestResult?.activeModel).toBe('gemini-2.5-pro-exp');
    expect(latestResult?.modelOptions.some(option => option.id === 'gemini-2.5-pro-exp' && option.isCustom)).toBe(true);

    await act(async () => {
      latestResult?.handleResetTelemetry();
      await flushPromises();
    });
    expect(latestResult?.activeModelHealth.healthLabel).toBe('unknown');

    await act(async () => {
      latestResult?.handleRemoveCustomModel('gemini-2.5-pro-exp');
      await flushPromises();
    });
    expect(latestResult?.selectedModel).toBe('auto');
    expect(latestResult?.modelOptions.some(option => option.isCustom)).toBe(false);
  });

  it('regenerates the last chat question and can auto-rerun it when the model changes', async () => {
    mockAnalyzeChartJSON.mockResolvedValue({
      summary: 'summary',
      palace_analysis: 'analysis',
      key_points: ['a'],
      karmic_interactions: ['b'],
      referenced_palaces: ['Mệnh'],
      sihua_triggers: 'c',
      modern_advice: 'd',
      follow_up_suggestions: ['e'],
    });

    const sendMessage = jest.fn<Promise<string>, [unknown, string]>()
      .mockResolvedValueOnce('answer-1')
      .mockResolvedValueOnce('answer-2')
      .mockResolvedValueOnce('answer-3');
    mockCreateChatSession.mockImplementation(() => ({ sendMessage }));

    await renderHarness();

    await act(async () => {
      latestResult?.handleKeyReady('AIza-fake', 'gemini-3.1-pro-preview');
      await flushPromises();
    });

    await act(async () => {
      await latestResult?.handleAnalyze();
      await flushPromises();
    });

    await waitFor(() => {
      expect(latestResult?.currentChatSession).not.toBeNull();
      expect(latestResult?.hasLastChatQuestion).toBe(false);
    });

    await act(async () => {
      latestResult?.setQuestion('Câu hỏi gốc');
      await flushPromises();
    });
    await act(async () => {
      await latestResult?.handleSendMessage({ preventDefault() {} } as React.FormEvent);
      await flushPromises();
    });

    await waitFor(() => {
      expect(latestResult?.currentThread?.turns).toHaveLength(2);
      expect(latestResult?.currentThread?.turns[1]?.msg).toBe('answer-1');
      expect(latestResult?.currentThread?.turns[1]?.modelName).toBe('gemini-3.1-pro-preview');
      expect(latestResult?.hasLastChatQuestion).toBe(true);
    });

    await act(async () => {
      await latestResult?.handleRegenerateLastChat();
      await flushPromises();
    });

    await waitFor(() => {
      expect(latestResult?.currentThread?.turns).toHaveLength(2);
      expect(latestResult?.currentThread?.turns[0]?.msg).toBe('Câu hỏi gốc');
      expect(latestResult?.currentThread?.turns[1]?.msg).toBe('answer-2');
    });
    expect(sendMessage).toHaveBeenCalledTimes(2);
    expect(sendMessage.mock.calls[1]?.[0]).toEqual(expect.objectContaining({ turns: [] }));

    await act(async () => {
      latestResult?.handleAutoRerunChange(true);
      await flushPromises();
    });
    expect(latestResult?.autoRerunOnModelChange).toBe(true);

    await act(async () => {
      latestResult?.handleModelChange('gemini-2.5-flash');
      await flushPromises();
    });

    await waitFor(() => {
      expect(sendMessage).toHaveBeenCalledTimes(3);
      expect(latestResult?.currentThread?.turns).toHaveLength(2);
      expect(latestResult?.currentThread?.turns[1]?.msg).toBe('answer-3');
      expect(latestResult?.currentThread?.turns[1]?.modelName).toBe('gemini-2.5-flash');
    });
    expect(latestResult?.activeModel).toBe('gemini-2.5-flash');
  });
});
