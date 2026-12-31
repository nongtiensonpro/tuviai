/** @jest-environment jsdom */
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { ChartAtlas } from '@components/chart/ChartAtlas';
import { createMockChart } from '../fixtures/mockChart';

function findButton(root: ParentNode, text: string): HTMLButtonElement | undefined {
  return Array.from(root.querySelectorAll<HTMLButtonElement>('button'))
    .find((button) => button.textContent?.includes(text));
}

describe('ChartAtlas', () => {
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

  async function renderAtlas(overrides: Partial<React.ComponentProps<typeof ChartAtlas>> = {}): Promise<void> {
    await act(async () => {
      root.render(React.createElement(ChartAtlas, {
        chart: createMockChart(),
        ...overrides,
      }));
      await Promise.resolve();
    });
  }

  it('renders 12 palace nodes and a complete inspector for the initial Mệnh palace', async () => {
    await renderAtlas();

    const nodes = container.querySelectorAll<HTMLButtonElement>('.atlas-node');
    expect(nodes).toHaveLength(12);
    expect(container.querySelector('.atlas-node.is-selected')?.textContent).toContain('Mệnh');
    expect(container.querySelector('.atlas-focus-tamhop')).toBeTruthy();
    expect(container.querySelectorAll('.atlas-focus-giap')).toHaveLength(2);

    const inspector = container.querySelector('.atlas-inspector')!;
    expect(inspector.textContent).toContain('Giáp Dần');
    expect(inspector.textContent).toContain('Tam phương Tứ chính');
    expect(inspector.textContent).toContain('Tài Bạch');
    expect(inspector.textContent).toContain('Quan Lộc');
    expect(inspector.textContent).toContain('Thiên Di');
    expect(inspector.textContent).toContain('Tử Vi');
    expect(inspector.textContent).toContain('Hóa Khoa');
    expect(inspector.textContent).toContain('Tả Phù');
    expect(inspector.textContent).toContain('Đại hạn');
  });

  it('selects a palace from the map and exposes complete detail and analysis actions', async () => {
    const onSelectPalace = jest.fn();
    const onAnalyzePalace = jest.fn();
    const onOpenInsight = jest.fn();
    await renderAtlas({ onSelectPalace, onAnalyzePalace, onOpenInsight });

    const taiBachNode = Array.from(container.querySelectorAll<HTMLButtonElement>('.atlas-node'))
      .find((node) => node.getAttribute('aria-label')?.includes('Cung Tài Bạch'));
    expect(taiBachNode).toBeTruthy();

    await act(async () => {
      taiBachNode?.click();
      await Promise.resolve();
    });

    expect(onSelectPalace).toHaveBeenCalledWith('Tài Bạch');
    expect(container.querySelector('.atlas-node.is-selected')?.textContent).toContain('Tài Bạch');
    expect(container.querySelector('.atlas-inspector h3')?.textContent).toBe('Tài Bạch');
    expect(container.querySelector('.atlas-inspector')?.textContent).toContain('Vũ Khúc');
    expect(container.querySelector('.atlas-inspector')?.textContent).toContain('Lộc Tồn');

    await act(async () => {
      findButton(container.querySelector('.atlas-inspector')!, 'Luận giải cung này')?.click();
      await Promise.resolve();
    });
    expect(onAnalyzePalace).toHaveBeenCalledWith('Tài Bạch');

    await act(async () => {
      findButton(container.querySelector('.atlas-inspector')!, 'Chi tiết cung')?.click();
      await Promise.resolve();
    });
    expect(onOpenInsight).toHaveBeenCalledWith(expect.objectContaining({
      palaceName: 'Tài Bạch',
      chi: 'Ngọ',
    }));
  });

  it('supports arrow-key navigation between palaces', async () => {
    const onSelectPalace = jest.fn();
    await renderAtlas({ onSelectPalace });

    const menhNode = container.querySelector<HTMLButtonElement>('.atlas-node.is-selected')!;
    menhNode.focus();

    await act(async () => {
      menhNode.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
      await Promise.resolve();
    });

    // Mệnh tại Dần (index 2) -> cung kế tiếp theo Địa Chi là Huynh Đệ tại Mão (index 3).
    expect(onSelectPalace).toHaveBeenCalledWith('Huynh Đệ');
    expect(container.querySelector('.atlas-inspector h3')?.textContent).toBe('Huynh Đệ');
  });

  it('switches between the four analysis lenses', async () => {
    await renderAtlas();

    const clickLens = async (label: string) => {
      const button = Array.from(container.querySelectorAll<HTMLButtonElement>('.atlas-lens-tabs button'))
        .find((item) => item.textContent === label);
      expect(button).toBeTruthy();
      await act(async () => {
        button?.click();
        await Promise.resolve();
      });
    };

    await clickLens('Tứ Hóa');
    expect(container.querySelectorAll('.atlas-sihua-arc').length).toBeGreaterThan(0);
    expect(container.querySelector('.atlas-core')?.textContent).toContain('Tử Vi');
    expect(container.querySelector('.atlas-core')?.textContent).toContain('Hóa Khoa');

    await clickLens('Ngũ hành');
    expect(container.querySelectorAll('.atlas-core-element-row')).toHaveLength(5);
    expect(container.querySelector('.atlas-core')?.textContent).toContain('Thổ');

    await clickLens('Thời vận');
    expect(container.querySelectorAll('.atlas-time-tag')).toHaveLength(12);
    expect(container.querySelector('.atlas-core')?.textContent).toContain('Đại hạn');
  });

  it('renders auxiliary star orbit only when the aux toggle is enabled', async () => {
    await renderAtlas();
    expect(container.querySelectorAll('.atlas-aux-pip')).toHaveLength(0);

    await renderAtlas({ showAuxStars: true });
    expect(container.querySelectorAll('.atlas-aux-pip').length).toBeGreaterThan(0);
  });

  it('links relation buttons in the core and inspector to other palaces', async () => {
    const onSelectPalace = jest.fn();
    await renderAtlas({ onSelectPalace });

    const xungButton = findButton(container.querySelector('.atlas-core')!, 'Xung chiếu');
    expect(xungButton?.textContent).toContain('Thiên Di');

    await act(async () => {
      xungButton?.click();
      await Promise.resolve();
    });

    expect(onSelectPalace).toHaveBeenCalledWith('Thiên Di');
    expect(container.querySelector('.atlas-inspector h3')?.textContent).toBe('Thiên Di');
    expect(container.querySelector('.atlas-inspector')?.textContent).toContain('Thất Sát');
  });
});
