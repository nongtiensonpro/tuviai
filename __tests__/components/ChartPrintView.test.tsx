/** @jest-environment jsdom */
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { ChartPrintView } from '@components/chart/ChartPrintView';
import { createMockChart } from '../fixtures/mockChart';

describe('ChartPrintView', () => {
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

  it('renders a print-only chart with all 12 palaces and no interactive controls', async () => {
    await act(async () => {
      root.render(React.createElement(ChartPrintView, { chart: createMockChart() }));
      await Promise.resolve();
    });

    expect(container.querySelectorAll('.print-palace-card')).toHaveLength(12);
    expect(container.querySelectorAll('button')).toHaveLength(0);
    expect(container.textContent).toContain('Mệnh bàn Tử Vi');
    expect(container.textContent).toContain('Bản mệnh');
    expect(container.textContent).toContain('Mệnh');
    expect(container.querySelector('.print-chart')?.getAttribute('aria-hidden')).toBe('true');
  });
});
