/** @jest-environment jsdom */
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { ChartCosmos } from '@components/chart/ChartCosmos';
import { createMockChart } from '../fixtures/mockChart';

function findButton(root: ParentNode, text: string): HTMLButtonElement | undefined {
  return Array.from(root.querySelectorAll<HTMLButtonElement>('button'))
    .find((button) => button.textContent?.includes(text));
}

describe('ChartCosmos', () => {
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

  async function renderCosmos(overrides: Partial<React.ComponentProps<typeof ChartCosmos>> = {}): Promise<void> {
    await act(async () => {
      root.render(React.createElement(ChartCosmos, {
        chart: createMockChart(),
        ...overrides,
      }));
      await Promise.resolve();
    });
  }

  it('renders an artistic sky with 12 constellations and Sihua ribbon', async () => {
    await renderCosmos();

    expect(container.querySelector('.cosmos-stage')).toBeTruthy();
    expect(container.querySelector('.cosmos-canvas')).toBeTruthy();
    expect(container.querySelectorAll('.cosmos-node')).toHaveLength(12);
    expect(container.querySelector('.cosmos-heart')?.textContent).toContain('Mệnh');
    expect(container.querySelector('.cosmos-node.is-selected')?.textContent).toContain('Mệnh');
    expect(container.querySelectorAll('.cosmos-sihua-pill')).toHaveLength(3);
    expect(container.querySelector('.cosmos-inspector')?.textContent).toContain('Tử Vi');
    expect(container.querySelector('.cosmos-poem')?.textContent).toContain('tự sáng');
  });

  it('selects a constellation and opens full stars and analysis actions', async () => {
    const onSelectPalace = jest.fn();
    const onOpenInsight = jest.fn();
    const onAnalyzePalace = jest.fn();
    await renderCosmos({ onSelectPalace, onOpenInsight, onAnalyzePalace });

    const taiBachNode = Array.from(container.querySelectorAll<HTMLButtonElement>('.cosmos-node'))
      .find((node) => node.getAttribute('aria-label')?.includes('Chòm Tài Bạch'));
    expect(taiBachNode).toBeTruthy();

    await act(async () => {
      taiBachNode?.click();
      await Promise.resolve();
    });

    expect(onSelectPalace).toHaveBeenCalledWith('Tài Bạch');
    expect(container.querySelector('.cosmos-inspector h3')?.textContent).toBe('Tài Bạch');
    expect(container.querySelector('.cosmos-inspector')?.textContent).toContain('Vũ Khúc');

    const details = container.querySelector<HTMLDetailsElement>('.cosmos-details')!;
    await act(async () => {
      details.querySelector('summary')?.click();
      await Promise.resolve();
    });
    expect(details.open).toBe(true);
    expect(details.textContent).toContain('Lộc Tồn');
    expect(details.textContent).toContain('Quan hệ trên bầu trời');

    await act(async () => {
      findButton(container.querySelector('.cosmos-inspector')!, 'Chi tiết')?.click();
      await Promise.resolve();
    });
    expect(onOpenInsight).toHaveBeenCalledWith(expect.objectContaining({ palaceName: 'Tài Bạch' }));

    await act(async () => {
      findButton(container.querySelector('.cosmos-inspector')!, 'Luận giải')?.click();
      await Promise.resolve();
    });
    expect(onAnalyzePalace).toHaveBeenCalledWith('Tài Bạch');
  });

  it('supports motion, meteor and fullscreen controls', async () => {
    await renderCosmos();

    const motionButton = findButton(container, 'Tạm dừng');
    expect(motionButton?.getAttribute('aria-pressed')).toBe('true');
    await act(async () => {
      motionButton?.click();
      await Promise.resolve();
    });
    expect(findButton(container, 'Chuyển động')?.getAttribute('aria-pressed')).toBe('false');

    const meteorButton = findButton(container, 'Sao băng');
    const initialMeteorState = meteorButton?.getAttribute('aria-pressed');
    await act(async () => {
      meteorButton?.click();
      await Promise.resolve();
    });
    expect(findButton(container, 'Sao băng')?.getAttribute('aria-pressed')).not.toBe(initialMeteorState);

    const fullscreenButton = findButton(container, 'Toàn màn hình');
    await act(async () => {
      fullscreenButton?.click();
      await Promise.resolve();
    });
    expect(container.querySelector('.cosmos-stage')?.classList.contains('is-expanded')).toBe(true);

    await act(async () => {
      findButton(container, 'Thu nhỏ')?.click();
      await Promise.resolve();
    });
    expect(container.querySelector('.cosmos-stage')?.classList.contains('is-expanded')).toBe(false);
  });

  it('supports keyboard navigation across constellations', async () => {
    const onSelectPalace = jest.fn();
    await renderCosmos({ onSelectPalace });

    const menhNode = container.querySelector<HTMLButtonElement>('.cosmos-node.is-selected')!;
    menhNode.focus();
    await act(async () => {
      menhNode.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }));
      await Promise.resolve();
    });

    // Từ Mệnh tại Dần (index 2), đi ngược một cung về Phụ Mẫu tại Sửu (index 1).
    expect(onSelectPalace).toHaveBeenCalledWith('Phụ Mẫu');
    expect(container.querySelector('.cosmos-inspector h3')?.textContent).toBe('Phụ Mẫu');
  });
});
