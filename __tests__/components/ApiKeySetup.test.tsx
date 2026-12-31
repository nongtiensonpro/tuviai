/** @jest-environment jsdom */
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { ApiKeySetup } from '@components/ApiKeySetup';

const mockEncrypt = jest.fn(async (_value: string, _password: string) => 'encrypted-value');
const mockDecrypt = jest.fn(async (_value: string, _password: string) => 'AIza-decoded-key');

jest.mock('../../src/services/CryptoService', () => ({
  CryptoService: {
    encrypt: (value: string, password: string) => mockEncrypt(value, password),
    decrypt: (value: string, password: string) => mockDecrypt(value, password),
  },
}));

function setInputValue(input: HTMLInputElement, value: string): void {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
  setter?.call(input, value);
  input.dispatchEvent(new Event('input', { bubbles: true }));
}

function setSelectValue(select: HTMLSelectElement, value: string): void {
  const setter = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value')?.set;
  setter?.call(select, value);
  select.dispatchEvent(new Event('change', { bubbles: true }));
}

async function flush(): Promise<void> {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
}

describe('ApiKeySetup', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    document.body.innerHTML = '';
    localStorage.clear();
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    mockEncrypt.mockClear();
    mockDecrypt.mockClear();
  });

  afterEach(async () => {
    await act(async () => {
      root.unmount();
      await Promise.resolve();
    });
  });

  async function renderSetup(onKeyReady: jest.Mock): Promise<void> {
    await act(async () => {
      root.render(React.createElement(ApiKeySetup, { onKeyReady }));
      await Promise.resolve();
    });
    await flush();
  }

  it('shows the simple setup flow and saves an encrypted key', async () => {
    const onKeyReady = jest.fn();
    await renderSetup(onKeyReady);

    expect(container.querySelector('#setup-api-key')).toBeTruthy();
    expect(container.querySelector('#setup-password')).toBeTruthy();
    expect(container.querySelector('.advanced-panel')?.hasAttribute('open')).toBe(false);

    const keyInput = container.querySelector<HTMLInputElement>('#setup-api-key')!;
    const passwordInput = container.querySelector<HTMLInputElement>('#setup-password')!;
    const submitButton = container.querySelector<HTMLButtonElement>('button[type="submit"]')!;

    await act(async () => {
      setInputValue(keyInput, 'AIza-test-key');
      setInputValue(passwordInput, '123456');
      await Promise.resolve();
    });

    await act(async () => {
      submitButton.click();
      await Promise.resolve();
    });
    await flush();

    expect(mockEncrypt).toHaveBeenCalledWith('AIza-test-key', '123456');
    expect(localStorage.getItem('tuviai_encrypted_apikey_gemini')).toBe('encrypted-value');
    expect(onKeyReady).toHaveBeenCalledWith('AIza-test-key', 'auto', 'gemini');
  });

  it('unlocks a previously stored key with the local password', async () => {
    localStorage.setItem('tuviai_encrypted_apikey_gemini', 'encrypted-value');
    const onKeyReady = jest.fn();
    await renderSetup(onKeyReady);

    const passwordInput = container.querySelector<HTMLInputElement>('#unlock-password');
    expect(passwordInput).toBeTruthy();

    await act(async () => {
      setInputValue(passwordInput!, '123456');
      await Promise.resolve();
    });

    const unlockButton = container.querySelector<HTMLButtonElement>('button[type="submit"]')!;
    await act(async () => {
      unlockButton.click();
      await Promise.resolve();
    });
    await flush();

    expect(mockDecrypt).toHaveBeenCalledWith('encrypted-value', '123456');
    expect(onKeyReady).toHaveBeenCalledWith('AIza-decoded-key', 'auto', 'gemini');
  });

  it('lets the user lock a manual model instead of automatic selection', async () => {
    localStorage.setItem('tuviai_encrypted_apikey_gemini', 'encrypted-value');
    const onKeyReady = jest.fn();
    await renderSetup(onKeyReady);

    const modelSelect = container.querySelector<HTMLSelectElement>('#unlock-model')!;
    expect(modelSelect.querySelector('option[value="auto"]')).toBeTruthy();

    await act(async () => {
      setSelectValue(modelSelect, 'gemini-2.5-flash');
      setInputValue(container.querySelector<HTMLInputElement>('#unlock-password')!, '123456');
      await Promise.resolve();
    });

    await act(async () => {
      container.querySelector<HTMLButtonElement>('button[type="submit"]')!.click();
      await Promise.resolve();
    });
    await flush();

    expect(onKeyReady).toHaveBeenCalledWith('AIza-decoded-key', 'gemini-2.5-flash', 'gemini');
    expect(localStorage.getItem('gemini_model_preference')).toBe('gemini-2.5-flash');
  });

  it('lets the user add and select a custom model before unlocking a stored key', async () => {
    localStorage.setItem('tuviai_encrypted_apikey_gemini', 'encrypted-value');
    const onKeyReady = jest.fn();
    await renderSetup(onKeyReady);

    const customInput = container.querySelector<HTMLInputElement>('#unlock-custom-model')!;
    expect(customInput).toBeTruthy();

    await act(async () => {
      setInputValue(customInput, 'gemini-2.5-pro-exp');
      await Promise.resolve();
    });

    const addButton = Array.from(container.querySelectorAll<HTMLButtonElement>('button'))
      .find(button => button.textContent?.includes('Thêm model'));
    await act(async () => {
      addButton?.click();
      await Promise.resolve();
    });

    expect(container.querySelector<HTMLSelectElement>('#unlock-model')?.value).toBe('gemini-2.5-pro-exp');
    expect(container.textContent).toContain('gemini-2.5-pro-exp');

    await act(async () => {
      setInputValue(container.querySelector<HTMLInputElement>('#unlock-password')!, '123456');
      await Promise.resolve();
    });
    await act(async () => {
      container.querySelector<HTMLButtonElement>('button[type="submit"]')!.click();
      await Promise.resolve();
    });
    await flush();

    expect(onKeyReady).toHaveBeenCalledWith('AIza-decoded-key', 'gemini-2.5-pro-exp', 'gemini');
  });

  it('keeps AgentRouter behind advanced options', async () => {
    const onKeyReady = jest.fn();
    await renderSetup(onKeyReady);

    const agentRouterButton = Array.from(container.querySelectorAll<HTMLButtonElement>('.provider-tab'))
      .find((button) => button.textContent?.includes('AgentRouter'));
    expect(agentRouterButton).toBeTruthy();

    await act(async () => {
      agentRouterButton?.click();
      await Promise.resolve();
    });

    expect(localStorage.getItem('tuviai_ai_provider')).toBe('agentrouter');
    expect(container.querySelector<HTMLInputElement>('#setup-api-key')?.placeholder).toBe('sk-...');
  });
});
