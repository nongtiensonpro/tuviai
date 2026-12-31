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
});
