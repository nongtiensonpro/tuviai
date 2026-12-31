/** @jest-environment jsdom */
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { ZiWeiBoard } from '@components/ZiWeiBoard';
import { createMockChart } from '../fixtures/mockChart';

function findButton(root: ParentNode, text: string): HTMLButtonElement | undefined {
  return Array.from(root.querySelectorAll<HTMLButtonElement>('button'))
    .find((button) => button.textContent?.includes(text));
}

describe('ZiWeiBoard', () => {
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

  async function renderBoard(overrides: Partial<React.ComponentProps<typeof ZiWeiBoard>> = {}): Promise<void> {
    await act(async () => {
      root.render(React.createElement(ZiWeiBoard, {
        chart: createMockChart(),
        ...overrides,
      }));
      await Promise.resolve();
    });
  }

  it('opens in the quick overview and shows all 12 palaces from the overview CTA', async () => {
    const onPalaceClick = jest.fn();
    const onAnalyzePalace = jest.fn();
    await renderBoard({ onPalaceClick, onAnalyzePalace });

    expect(container.querySelector('.chart-overview')).toBeTruthy();
    expect(container.querySelectorAll('.palace-list-item')).toHaveLength(0);

    const allPalacesButton = findButton(container, 'Xem toàn bộ 12 cung');
    expect(allPalacesButton).toBeTruthy();
    await act(async () => {
      allPalacesButton?.click();
      await Promise.resolve();
    });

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

    const analyzeButton = findButton(container.querySelector('.insight-drawer')!, 'Luận giải cung Tài Bạch bằng AI');
    await act(async () => {
      analyzeButton?.click();
      await Promise.resolve();
    });

    expect(onAnalyzePalace).toHaveBeenCalledWith('Tài Bạch');
    expect(container.querySelector('.insight-drawer')).toBeNull();
  });

  it('opens a star insight in the drawer with tabbed content and closes it', async () => {
    await renderBoard();

    const boardButton = findButton(container, 'Bàn 4×4');
    await act(async () => {
      boardButton?.click();
      await Promise.resolve();
    });

    const starButton = Array.from(container.querySelectorAll<HTMLButtonElement>('.palace-cell .star-button'))
      .find((button) => button.textContent?.includes('Tử Vi'));
    expect(starButton).toBeTruthy();

    await act(async () => {
      starButton?.click();
      await Promise.resolve();
    });

    expect(container.querySelector('#insight-drawer-title')?.textContent).toBe('Tử Vi');
    expect(container.querySelector('.insight-context-grid')?.textContent).toContain('Mệnh');

    const relatedTab = findButton(container.querySelector('.insight-tabs')!, 'Liên quan');
    await act(async () => {
      relatedTab?.click();
      await Promise.resolve();
    });
    expect(relatedTab?.getAttribute('aria-selected')).toBe('true');

    const closeButton = container.querySelector<HTMLButtonElement>('.insight-drawer button[aria-label="Đóng chi tiết"]');
    await act(async () => {
      closeButton?.click();
      await Promise.resolve();
    });

    expect(container.querySelector('.insight-drawer')).toBeNull();
  });

  it('switches between overview, list, board and atlas views and persists the choice', async () => {
    await renderBoard();

    const buttons = Array.from(container.querySelectorAll<HTMLButtonElement>('.chart-view-switcher button'));
    const overviewButton = buttons.find((button) => button.textContent?.includes('Đọc nhanh'));
    const listButton = buttons.find((button) => button.textContent?.includes('12 cung'));
    const boardButton = buttons.find((button) => button.textContent?.includes('Bàn 4×4'));
    const atlasButton = buttons.find((button) => button.textContent?.includes('Thiên đồ'));
    const cosmosButton = buttons.find((button) => button.textContent?.includes('Dạ Tinh'));

    expect(overviewButton?.getAttribute('aria-pressed')).toBe('true');
    expect(listButton?.getAttribute('aria-pressed')).toBe('false');
    expect(boardButton?.getAttribute('aria-pressed')).toBe('false');
    expect(atlasButton?.getAttribute('aria-pressed')).toBe('false');

    await act(async () => {
      boardButton?.click();
      await Promise.resolve();
    });

    expect(boardButton?.getAttribute('aria-pressed')).toBe('true');
    expect(container.querySelector('.ziwei-grid')).toBeTruthy();
    const saved = JSON.parse(localStorage.getItem('tuviai_chart_preferences_v1') || '{}') as { viewMode?: string };
    expect(saved.viewMode).toBe('board');

    await act(async () => {
      listButton?.click();
      await Promise.resolve();
    });
    expect(container.querySelectorAll('.palace-list-item')).toHaveLength(12);

    await act(async () => {
      atlasButton?.click();
      await Promise.resolve();
    });
    expect(container.querySelector('.chart-atlas')).toBeTruthy();
    expect(container.querySelectorAll('.atlas-node')).toHaveLength(12);
    expect(atlasButton?.getAttribute('aria-pressed')).toBe('true');

    const savedAtlas = JSON.parse(localStorage.getItem('tuviai_chart_preferences_v1') || '{}') as { viewMode?: string };
    expect(savedAtlas.viewMode).toBe('atlas');

    await act(async () => {
      cosmosButton?.click();
      await Promise.resolve();
    });
    expect(container.querySelector('.cosmos-stage')).toBeTruthy();
    expect(container.querySelectorAll('.cosmos-node')).toHaveLength(12);
    expect(cosmosButton?.getAttribute('aria-pressed')).toBe('true');

    const savedCosmos = JSON.parse(localStorage.getItem('tuviai_chart_preferences_v1') || '{}') as { viewMode?: string };
    expect(savedCosmos.viewMode).toBe('cosmos');
  });

  it('hides auxiliary stars by default and reveals them from the toolbar', async () => {
    await renderBoard();
    await act(async () => {
      findButton(container, 'Bàn 4×4')?.click();
      await Promise.resolve();
    });

    expect(container.querySelectorAll('.palace-aux-grid')).toHaveLength(0);
    expect(container.querySelectorAll('.palace-aux-summary').length).toBeGreaterThan(0);

    const auxToggle = findButton(container, 'Phụ tinh');
    await act(async () => {
      auxToggle?.click();
      await Promise.resolve();
    });

    expect(auxToggle?.getAttribute('aria-pressed')).toBe('true');
    expect(container.querySelectorAll('.palace-aux-grid').length).toBeGreaterThan(0);
  });

  it('shows focus mode actions for the selected palace', async () => {
    const onAnalyzePalace = jest.fn();
    const onPalaceClick = jest.fn();
    await renderBoard({
      activePalace: 'Mệnh',
      onAnalyzePalace,
      onPalaceClick,
    });

    await act(async () => {
      findButton(container, '12 cung')?.click();
      await Promise.resolve();
    });

    expect(container.querySelector('.focus-bar')?.textContent).toContain('Cung Mệnh');
    expect(container.querySelector('.palace-list-item.is-active')?.textContent).toContain('Mệnh');
    expect(container.querySelectorAll('.palace-list-item.is-dimmed').length).toBe(11);

    await act(async () => {
      findButton(container.querySelector('.focus-bar')!, 'Luận giải cung này')?.click();
      await Promise.resolve();
    });
    expect(onAnalyzePalace).toHaveBeenCalledWith('Mệnh');

    await act(async () => {
      findButton(container.querySelector('.focus-bar')!, 'Trở về toàn bộ')?.click();
      await Promise.resolve();
    });
    expect(onPalaceClick).toHaveBeenCalledWith('Mệnh');
  });
});
