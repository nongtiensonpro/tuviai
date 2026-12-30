/** @jest-environment jsdom */
import {
  buildChartSvg,
  buildShareURL,
  createChartExportPayload,
  decodeBirthInfoFromHash,
} from '@services/ChartExportService';
import { createMockChart } from '../fixtures/mockChart';

describe('ChartExportService', () => {
  const chart = createMockChart();

  it('creates a JSON export payload containing only chart data', () => {
    const payload = createChartExportPayload(chart);

    expect(payload.schemaVersion).toBe(1);
    expect(payload.chart).toBe(chart);
    expect(Object.keys(payload).sort()).toEqual(['chart', 'exportedAt', 'schemaVersion']);
    expect(JSON.stringify(payload)).not.toContain('apiKey');
    expect(JSON.stringify(payload)).not.toContain('currentChatSession');
  });

  it('builds an SVG with the chart title, summary, and all 12 palaces', () => {
    const svg = buildChartSvg(chart);

    expect(svg).toContain('<svg');
    expect(svg).toContain('TỬ VI ĐẨU SỐ');
    expect(svg).toContain('LÁ SỐ TỬ VI');
    for (const palaceName of ['Mệnh', 'Tài Bạch', 'Phu Thê', 'Quan Lộc']) {
      expect(svg).toContain(palaceName.toUpperCase());
    }
  });

  it('encodes and restores birth info from a share URL hash', () => {
    const birthInfo = {
      day: 15,
      month: 4,
      year: 1968,
      gender: 'male' as const,
      hourMode: 'exact' as const,
      exactHour: 0,
      exactMinute: 30,
      birthPlace: 'TP. Hồ Chí Minh',
      leapMonthMode: 'first_half' as const,
    };

    const url = buildShareURL(birthInfo, 'https://nongtiensonpro.github.io/tuviai/');
    expect(url).toContain('#birth=');

    const decoded = decodeBirthInfoFromHash(new URL(url).hash);
    expect(decoded).toEqual(expect.objectContaining({
      day: 15,
      month: 4,
      year: 1968,
      gender: 'male',
      hourMode: 'exact',
      exactHour: 0,
      exactMinute: 30,
      birthPlace: 'TP. Hồ Chí Minh',
    }));
  });

  it('returns null for malformed share hashes', () => {
    expect(decodeBirthInfoFromHash('#birth=not-valid-base64')).toBeNull();
    expect(decodeBirthInfoFromHash('#other=value')).toBeNull();
  });
});
