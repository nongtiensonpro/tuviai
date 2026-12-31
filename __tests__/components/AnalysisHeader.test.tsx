/** @jest-environment jsdom */
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { AnalysisHeader } from '@components/AnalysisHeader';
import { getAiModelOptions } from '@services/AiModelCatalog';

function setSelectValue(select: HTMLSelectElement, value: string): void {
  const setter = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value')?.set;
  setter?.call(select, value);
  select.dispatchEvent(new Event('change', { bubbles: true }));
}

function setInputValue(input: HTMLInputElement, value: string): void {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
  setter?.call(input, value);
  input.dispatchEvent(new Event('input', { bubbles: true }));
}

describe('AnalysisHeader model selection', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    localStorage.clear();
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(async () => {
    await act(async () => {
      root.unmount();
      await Promise.resolve();
    });
    container.remove();
  });

  async function renderHeader(
    onModelChange: jest.Mock,
    provider: 'gemini' | 'hosted' = 'gemini',
    extraProps: Partial<React.ComponentProps<typeof AnalysisHeader>> = {},
  ): Promise<void> {
    await act(async () => {
      root.render(React.createElement(AnalysisHeader, {
        activeModel: provider === 'hosted' ? 'gemini-3.5-flash-lite' : 'gemini-3.1-pro-preview',
        selectedModel: 'auto',
        modelOptions: getAiModelOptions(provider),
        activeModelHealthText: 'Chưa đủ dữ liệu ổn định',
        activeModelLatencyText: 'Chưa có dữ liệu độ trễ',
        apiKey: provider === 'hosted' ? '' : 'AIza-fake',
        isAiReady: true,
        isHostedMode: provider === 'hosted',
        currentThread: null,
        onResetThread: jest.fn(),
        onLockKey: jest.fn(),
        onModelChange,
        ...extraProps,
      }));
      await Promise.resolve();
    });
  }

  it('offers automatic selection and lets the user choose a model manually', async () => {
    const onModelChange = jest.fn();
    await renderHeader(onModelChange);

    const select = container.querySelector<HTMLSelectElement>('#analysis-model-preference')!;
    expect(select).toBeTruthy();
    expect(select.querySelector('option[value="auto"]')?.textContent).toContain('chỉ số tốt nhất');
    expect(container.textContent).toContain('Tự động');

    await act(async () => {
      setSelectValue(select, 'gemini-2.5-flash');
      await Promise.resolve();
    });

    expect(onModelChange).toHaveBeenCalledWith('gemini-2.5-flash');
  });

  it('shows alternative models in free hosted mode', async () => {
    const onModelChange = jest.fn();
    await renderHeader(onModelChange, 'hosted');

    const select = container.querySelector<HTMLSelectElement>('#analysis-model-preference')!;
    expect(select).toBeTruthy();
    expect(Array.from(select.options).map(option => option.value)).toEqual(expect.arrayContaining([
      'gemini-helium',
      'gemini-4-hydrogen',
      'gemini-3.8-flash',
      'gemini-3.5-flash-lite',
    ]));

    await act(async () => {
      setSelectValue(select, 'gemini-4-hydrogen');
      await Promise.resolve();
    });

    expect(onModelChange).toHaveBeenCalledWith('gemini-4-hydrogen');
  });

  it('exposes rerun analysis and regenerate last chat question actions', async () => {
    const onModelChange = jest.fn();
    const onRerunAnalysis = jest.fn();
    const onRegenerateLastChat = jest.fn();
    await renderHeader(onModelChange, 'gemini', {
      hasAnalysisResult: true,
      hasLastChatQuestion: true,
      onRerunAnalysis,
      onRegenerateLastChat,
    });

    const rerunButton = Array.from(container.querySelectorAll<HTMLButtonElement>('button'))
      .find(button => button.textContent?.includes('Chạy lại luận giải'));
    const regenerateButton = Array.from(container.querySelectorAll<HTMLButtonElement>('button'))
      .find(button => button.textContent?.includes('Hỏi lại câu gần nhất'));
    expect(rerunButton).toBeTruthy();
    expect(regenerateButton).toBeTruthy();

    await act(async () => {
      rerunButton?.click();
      regenerateButton?.click();
      await Promise.resolve();
    });

    expect(onRerunAnalysis).toHaveBeenCalledTimes(1);
    expect(onRegenerateLastChat).toHaveBeenCalledTimes(1);
  });

  it('provides advanced model controls for temperature, custom models, leaderboard and telemetry reset', async () => {
    const onModelChange = jest.fn();
    const onTemperatureChange = jest.fn();
    const onAutoRerunChange = jest.fn();
    const onAddCustomModel = jest.fn(() => ({ ok: true, modelId: 'gemini-custom-test' }));
    const onRemoveCustomModel = jest.fn();
    const onResetTelemetry = jest.fn();
    const modelOptions = getAiModelOptions('gemini', ['gemini-2.5-pro-exp']);

    await renderHeader(onModelChange, 'gemini', {
      modelOptions,
      temperature: 0.7,
      autoRerunOnModelChange: false,
      onTemperatureChange,
      onAutoRerunChange,
      onAddCustomModel,
      onRemoveCustomModel,
      onResetTelemetry,
    });

    const advancedPanel = container.querySelector('details.model-studio');
    expect(advancedPanel).toBeTruthy();
    expect(container.querySelectorAll('.model-rank-item')).toHaveLength(modelOptions.length);

    const temperatureInput = container.querySelector<HTMLInputElement>('#analysis-temperature')!;
    expect(temperatureInput).toBeTruthy();
    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
      setter?.call(temperatureInput, '0.3');
      temperatureInput.dispatchEvent(new Event('input', { bubbles: true }));
      await Promise.resolve();
    });
    expect(onTemperatureChange).toHaveBeenCalledWith(0.3);

    const autoRerunCheckbox = container.querySelector<HTMLInputElement>('.analysis-auto-rerun input')!;
    await act(async () => {
      autoRerunCheckbox.click();
      await Promise.resolve();
    });
    expect(onAutoRerunChange).toHaveBeenCalledWith(true);

    const customInput = container.querySelector<HTMLInputElement>('#analysis-custom-model')!;
    await act(async () => {
      setInputValue(customInput, 'gemini-custom-test');
      await Promise.resolve();
    });
    const form = container.querySelector<HTMLFormElement>('.model-studio .model-custom-editor')!;
    await act(async () => {
      form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
      await Promise.resolve();
    });
    expect(onAddCustomModel).toHaveBeenCalledWith('gemini-custom-test');

    const resetButton = Array.from(container.querySelectorAll<HTMLButtonElement>('button'))
      .find(button => button.textContent?.includes('Đặt lại chỉ số đo'));
    await act(async () => {
      resetButton?.click();
      await Promise.resolve();
    });
    expect(onResetTelemetry).toHaveBeenCalledTimes(1);

    const useButtons = Array.from(container.querySelectorAll<HTMLButtonElement>('.model-rank-actions button'));
    const useModelButton = useButtons.find(button => button.textContent?.trim() === 'Dùng model này');
    expect(useModelButton).toBeTruthy();
    await act(async () => {
      useModelButton?.click();
      await Promise.resolve();
    });
    expect(onModelChange).toHaveBeenCalledTimes(1);
  });
});
