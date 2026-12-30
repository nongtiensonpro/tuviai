/** @jest-environment jsdom */
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { ZiWeiBoard } from '@components/ZiWeiBoard';
import { createMockChart } from '../fixtures/mockChart';

describe('ZiWeiBoard', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    document.body.innerHTML = '';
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

  async function renderBoard(overrides: Partial<React.ComponentProps<typeof ZiWeiBoard>> = {}): Promise<void> {
    await act(async () => {
      root.render(React.createElement(ZiWeiBoard, {
        chart: createMockChart(),
        ...overrides,
      }));
      await Promise.resolve();
    });
  }

  it('renders all 12 palaces in the mobile list and opens palace details', async () => {
    const onPalaceClick = jest.fn();
    const onAnalyzePalace = jest.fn();
    await renderBoard({ onPalaceClick, onAnalyzePalace });

    const items = container.querySelectorAll('.palace-list-item');
    expect(items).toHaveLength(12);
    expect(items[0]?.textContent).toContain('Mệnh');

    const taiBachItem = Array.from(items).find((item) => item.textContent?.includes('Tài Bạch'));
    expect(taiBachItem).toBeTruthy();

    const selectButton = taiBachItem?.querySelector<HTMLButtonElement>('.palace-list-select');
    await act(async () => {
      selectButton?.click();
      await Promise.resolve();
    });
    expect(onPalaceClick).toHaveBeenCalledWith('Tài Bạch');

    const detailButton = Array.from(taiBachItem?.querySelectorAll<HTMLButtonElement>('button') ?? [])
      .find((button) => button.textContent?.includes('Chi tiết'));
    await act(async () => {
      detailButton?.click();
      await Promise.resolve();
    });

    expect(container.querySelector('.insight-drawer')).toBeTruthy();
    expect(container.querySelector('#insight-drawer-title')?.textContent).toBe('Tài Bạch');

    const analyzeButton = Array.from(container.querySelectorAll<HTMLButtonElement>('.insight-drawer button'))
      .find((button) => button.textContent?.includes('Luận giải cung Tài Bạch bằng AI'));
    await act(async () => {
      analyzeButton?.click();
      await Promise.resolve();
    });

    expect(onAnalyzePalace).toHaveBeenCalledWith('Tài Bạch');
    expect(container.querySelector('.insight-drawer')).toBeNull();
  });

  it('opens a star insight in the drawer and closes it with the close button', async () => {
    await renderBoard();

    const starButton = Array.from(container.querySelectorAll<HTMLButtonElement>('.palace-cell .star-button'))
      .find((button) => button.textContent?.includes('Tử Vi'));
    expect(starButton).toBeTruthy();

    await act(async () => {
      starButton?.click();
      await Promise.resolve();
    });

    expect(container.querySelector('#insight-drawer-title')?.textContent).toBe('Tử Vi');
    expect(container.querySelector('.insight-context-grid')?.textContent).toContain('Mệnh');

    const closeButton = container.querySelector<HTMLButtonElement>('.insight-drawer button[aria-label="Đóng chi tiết"]');
    await act(async () => {
      closeButton?.click();
      await Promise.resolve();
    });

    expect(container.querySelector('.insight-drawer')).toBeNull();
  });

  it('toggles between the list and 4×4 board view on mobile', async () => {
    await renderBoard();

    const buttons = Array.from(container.querySelectorAll<HTMLButtonElement>('.board-view-toggle button'));
    const listButton = buttons.find((button) => button.textContent?.includes('Danh sách'));
    const boardButton = buttons.find((button) => button.textContent?.includes('Bàn 4×4'));

    expect(listButton?.getAttribute('aria-pressed')).toBe('true');
    expect(boardButton?.getAttribute('aria-pressed')).toBe('false');

    await act(async () => {
      boardButton?.click();
      await Promise.resolve();
    });

    expect(boardButton?.getAttribute('aria-pressed')).toBe('true');
    expect(listButton?.getAttribute('aria-pressed')).toBe('false');
  });
});
