/** @jest-environment jsdom */
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { BirthForm } from '@components/BirthForm';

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

describe('BirthForm', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    document.body.innerHTML = '';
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
  });

  async function renderForm(onSubmit: jest.Mock): Promise<void> {
    await act(async () => {
      root.render(React.createElement(BirthForm, { onSubmit }));
      await Promise.resolve();
    });
  }

  it('submits a quick-fill sample with default advanced settings', async () => {
    const onSubmit = jest.fn();
    await renderForm(onSubmit);

    const sampleButton = Array.from(container.querySelectorAll('button'))
      .find((button) => button.textContent?.includes('1/1/1990 · Hà Nội'));
    expect(sampleButton).toBeTruthy();

    await act(async () => {
      sampleButton?.click();
      await Promise.resolve();
    });

    const submitButton = container.querySelector<HTMLButtonElement>('button[type="submit"]');
    await act(async () => {
      submitButton?.click();
      await Promise.resolve();
    });

    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({
      day: 1,
      month: 1,
      year: 1990,
      gender: 'male',
      hourMode: 'chi',
      hourIndex: 6,
      birthPlace: 'Hà Nội',
      leapMonthMode: 'first_half',
    }));
  });

  it('shows an inline error for an invalid calendar date and does not submit', async () => {
    const onSubmit = jest.fn();
    await renderForm(onSubmit);

    const dayInput = container.querySelector<HTMLInputElement>('#input-day');
    const monthInput = container.querySelector<HTMLInputElement>('#input-month');
    const yearInput = container.querySelector<HTMLInputElement>('#input-year');
    expect(dayInput && monthInput && yearInput).toBeTruthy();

    await act(async () => {
      setInputValue(dayInput!, '31');
      setInputValue(monthInput!, '2');
      setInputValue(yearInput!, '2000');
      await Promise.resolve();
    });

    const submitButton = container.querySelector<HTMLButtonElement>('button[type="submit"]');
    await act(async () => {
      submitButton?.click();
      await Promise.resolve();
    });

    expect(onSubmit).not.toHaveBeenCalled();
    expect(container.textContent).toContain('Ngày tháng năm sinh chưa hợp lệ');
  });

  it('passes the leap-month rule selected in advanced options', async () => {
    const onSubmit = jest.fn();
    await renderForm(onSubmit);

    const leapSelect = container.querySelector<HTMLSelectElement>('#select-leap-month-mode');
    expect(leapSelect).toBeTruthy();

    await act(async () => {
      setSelectValue(leapSelect!, 'none');
      setInputValue(container.querySelector<HTMLInputElement>('#input-day')!, '10');
      setInputValue(container.querySelector<HTMLInputElement>('#input-month')!, '5');
      setInputValue(container.querySelector<HTMLInputElement>('#input-year')!, '1995');
      await Promise.resolve();
    });

    const submitButton = container.querySelector<HTMLButtonElement>('button[type="submit"]');
    await act(async () => {
      submitButton?.click();
      await Promise.resolve();
    });

    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({
      day: 10,
      month: 5,
      year: 1995,
      leapMonthMode: 'none',
    }));
  });

  it('finds a birthplace by accent-insensitive alias and selects it', async () => {
    const onSubmit = jest.fn();
    await renderForm(onSubmit);

    const placeInput = container.querySelector<HTMLInputElement>('#input-place')!;
    await act(async () => {
      placeInput.focus();
      setInputValue(placeInput, 'hcm');
      await Promise.resolve();
    });

    const option = Array.from(container.querySelectorAll<HTMLLIElement>('[role="option"]'))
      .find((item) => item.textContent?.includes('TP. Hồ Chí Minh'));
    expect(option).toBeTruthy();

    await act(async () => {
      option?.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }));
      await Promise.resolve();
    });

    expect(placeInput.value).toContain('TP. Hồ Chí Minh');
    expect(container.querySelector('.form-summary')?.textContent).toContain('TP. Hồ Chí Minh');
  });

  it('saves birth info only when the remember option is enabled', async () => {
    const onSubmit = jest.fn();
    await renderForm(onSubmit);

    const sampleButton = Array.from(container.querySelectorAll('button'))
      .find((button) => button.textContent?.includes('1/1/1990 · Hà Nội'));
    await act(async () => {
      sampleButton?.click();
      await Promise.resolve();
    });

    const rememberCheckbox = container.querySelector<HTMLInputElement>('.remember-check input')!;
    await act(async () => {
      rememberCheckbox.click();
      await Promise.resolve();
    });

    const submitButton = container.querySelector<HTMLButtonElement>('button[type="submit"]');
    await act(async () => {
      submitButton?.click();
      await Promise.resolve();
    });

    const saved = localStorage.getItem('tuviai_saved_birth_info_v1');
    expect(saved).toBeTruthy();
    expect(JSON.parse(saved || '{}')).toEqual(expect.objectContaining({
      day: 1,
      month: 1,
      year: 1990,
      birthPlace: 'Hà Nội',
    }));
  });
});
