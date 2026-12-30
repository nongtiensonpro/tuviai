import type { BirthInfo, Palace, ZiweiChart } from '../core/types/ZiweiTypes';
import { formatChartBirthSummary, getMainStarsLabel, getPalaceAuxStars, getPalaceStatusLabels } from '../utils/chartUtils';

export interface ChartExportPayload {
  schemaVersion: 1;
  exportedAt: string;
  chart: ZiweiChart;
}

const SVG_WIDTH = 1200;
const SVG_HEIGHT = 900;

const GRID_POSITIONS: Record<number, { row: number; col: number }> = {
  5: { row: 0, col: 0 },
  6: { row: 0, col: 1 },
  7: { row: 0, col: 2 },
  8: { row: 0, col: 3 },
  4: { row: 1, col: 0 },
  9: { row: 1, col: 3 },
  3: { row: 2, col: 0 },
  10: { row: 2, col: 3 },
  2: { row: 3, col: 0 },
  1: { row: 3, col: 1 },
  0: { row: 3, col: 2 },
  11: { row: 3, col: 3 },
};

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function splitText(text: string, maxChars: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length <= maxChars) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
    }
  }

  if (current) lines.push(current);
  return lines.length > 0 ? lines : [''];
}

function truncate(text: string, maxLength: number): string {
  return text.length > maxLength ? `${text.slice(0, maxLength - 1)}…` : text;
}

function renderPalaceBox(palace: Palace, x: number, y: number, width: number, height: number): string {
  const mainStars = getMainStarsLabel(palace);
  const statusLabels = getPalaceStatusLabels(palace);
  const auxStars = getPalaceAuxStars(palace);
  const auxSummary = auxStars.length > 0
    ? truncate(auxStars.slice(0, 4).map((star) => star.name).join(', '), 30)
    : '';
  const mainLines = splitText(mainStars, 18).slice(0, 2);

  return `
    <g>
      <rect x="${x}" y="${y}" width="${width}" height="${height}" rx="10" fill="#13110d" stroke="#403829" stroke-width="1.5"/>
      <text x="${x + 14}" y="${y + 28}" fill="#f0e8d8" font-size="17" font-weight="700" font-family="Georgia, serif">${escapeXml(palace.palaceName.toUpperCase())}</text>
      <text x="${x + width - 14}" y="${y + 27}" fill="#8b8374" font-size="13" text-anchor="end" font-family="Arial, sans-serif">${escapeXml(`${palace.can}.${palace.chi}`)}</text>
      ${statusLabels.length > 0 ? `<text x="${x + 14}" y="${y + 46}" fill="#e0b85c" font-size="11" font-family="Arial, sans-serif">${escapeXml(statusLabels.join(' · '))}</text>` : ''}
      ${mainLines.map((line, index) => `<text x="${x + width / 2}" y="${y + 78 + index * 20}" fill="#e0b85c" font-size="15" font-weight="700" text-anchor="middle" font-family="Arial, sans-serif">${escapeXml(line)}</text>`).join('')}
      ${auxSummary ? `<text x="${x + width / 2}" y="${y + 125}" fill="#b5ad9d" font-size="11" text-anchor="middle" font-family="Arial, sans-serif">${escapeXml(auxSummary)}</text>` : ''}
      <text x="${x + 14}" y="${y + height - 14}" fill="#8b8374" font-size="11" font-family="Arial, sans-serif">Hạn ${palace.daiHan}${palace.trangSinh ? ` · ${escapeXml(palace.trangSinh)}` : ''}</text>
    </g>
  `;
}

export function createChartExportPayload(chart: ZiweiChart): ChartExportPayload {
  return {
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    chart,
  };
}

export function buildChartSvg(chart: ZiweiChart): string {
  const cellWidth = 270;
  const cellHeight = 180;
  const gap = 10;
  const originX = 40;
  const originY = 110;
  const box = (row: number, col: number, width = cellWidth, height = cellHeight) => ({
    x: originX + col * (cellWidth + gap),
    y: originY + row * (cellHeight + gap),
    width,
    height,
  });

  const palaceBoxes = chart.palaces.map((palace) => {
    const position = GRID_POSITIONS[palace.chiIndex];
    if (!position) return '';
    const rect = box(position.row, position.col);
    return renderPalaceBox(palace, rect.x, rect.y, rect.width, rect.height);
  }).join('');

  const center = box(1, 1, cellWidth * 2 + gap, cellHeight * 2 + gap);
  const centerLines = [
    ['Dương lịch', `${chart.solarDate.day}/${chart.solarDate.month}/${chart.solarDate.year} · ${String(chart.solarDate.hour).padStart(2, '0')}:${String(chart.solarDate.minute ?? 0).padStart(2, '0')}`],
    ['Âm lịch', `Ngày ${chart.lunarDate.day}, tháng ${chart.lunarDate.month}${chart.lunarDate.isLeap ? ' nhuận' : ''} · Giờ ${chart.lunarDate.hourChi}`],
    ['Năm sinh', chart.namCanChi.displayName],
    ['Bản mệnh', chart.banMenh],
    ['Mệnh cục', chart.tenCuc],
    ['Chủ tinh', `Mệnh: ${chart.menhChu} · Thân: ${chart.thanChu}`],
  ];

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${SVG_WIDTH}" height="${SVG_HEIGHT}" viewBox="0 0 ${SVG_WIDTH} ${SVG_HEIGHT}">
  <rect width="${SVG_WIDTH}" height="${SVG_HEIGHT}" fill="#0b0a08"/>
  <text x="40" y="48" fill="#e0b85c" font-size="26" font-weight="700" font-family="Georgia, serif">TỬ VI ĐẨU SỐ</text>
  <text x="40" y="76" fill="#b5ad9d" font-size="14" font-family="Arial, sans-serif">${escapeXml(formatChartBirthSummary(chart))}</text>
  ${palaceBoxes}
  <rect x="${center.x}" y="${center.y}" width="${center.width}" height="${center.height}" rx="12" fill="#15130f" stroke="#7a693f" stroke-width="1.5"/>
  <text x="${center.x + 24}" y="${center.y + 38}" fill="#e0b85c" font-size="20" font-weight="700" font-family="Georgia, serif">LÁ SỐ TỬ VI</text>
  ${centerLines.map(([label, value], index) => (`
    <text x="${center.x + 24}" y="${center.y + 78 + index * 42}" fill="#8b8374" font-size="12" font-family="Arial, sans-serif">${escapeXml(label)}</text>
    <text x="${center.x + 124}" y="${center.y + 78 + index * 42}" fill="#f4efe5" font-size="14" font-weight="600" font-family="Arial, sans-serif">${escapeXml(value)}</text>
  `)).join('')}
</svg>`;
}

function buildFileName(chart: ZiweiChart, extension: string): string {
  const date = [
    chart.solarDate.year,
    String(chart.solarDate.month).padStart(2, '0'),
    String(chart.solarDate.day).padStart(2, '0'),
  ].join('');
  return `tuvi-${date}.${extension}`;
}

function triggerDownload(blob: Blob, fileName: string): void {
  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = objectUrl;
  anchor.download = fileName;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
}

export function downloadChartJson(chart: ZiweiChart): void {
  const payload = createChartExportPayload(chart);
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8' });
  triggerDownload(blob, buildFileName(chart, 'json'));
}

export async function downloadChartPng(chart: ZiweiChart): Promise<void> {
  const svg = buildChartSvg(chart);
  const svgUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;

  const image = new Image();
  image.decoding = 'async';
  await new Promise<void>((resolve, reject) => {
    image.onload = () => resolve();
    image.onerror = () => reject(new Error('Không thể dựng ảnh lá số.'));
    image.src = svgUrl;
  });

  const canvas = document.createElement('canvas');
  canvas.width = SVG_WIDTH;
  canvas.height = SVG_HEIGHT;
  const context = canvas.getContext('2d');
  if (!context) {
    throw new Error('Trình duyệt không hỗ trợ xuất ảnh canvas.');
  }

  context.drawImage(image, 0, 0, SVG_WIDTH, SVG_HEIGHT);
  const pngBlob = await new Promise<Blob | null>((resolve) => {
    canvas.toBlob(resolve, 'image/png');
  });
  if (!pngBlob) {
    throw new Error('Không thể tạo tệp PNG.');
  }

  triggerDownload(pngBlob, buildFileName(chart, 'png'));
}

function toBase64Url(value: string): string {
  const encoded = btoa(unescape(encodeURIComponent(value)));
  return encoded.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function fromBase64Url(value: string): string {
  const normalized = value.replace(/-/g, '+').replace(/_/g, '/');
  const padded = normalized + '='.repeat((4 - (normalized.length % 4)) % 4);
  return decodeURIComponent(escape(atob(padded)));
}

export function buildShareURL(birthInfo: BirthInfo, currentHref?: string): string {
  const href = currentHref ?? (typeof window !== 'undefined' ? window.location.href : 'https://example.com/');
  const url = new URL(href);
  url.hash = `birth=${toBase64Url(JSON.stringify({ v: 1, ...birthInfo }))}`;
  return url.toString();
}

export function decodeBirthInfoFromHash(hash: string): BirthInfo | null {
  const normalized = hash.startsWith('#') ? hash.slice(1) : hash;
  const match = normalized.match(/(?:^|&)birth=([^&]+)/);
  if (!match) {
    return null;
  }

  try {
    const parsed: unknown = JSON.parse(fromBase64Url(match[1]!));
    if (!parsed || typeof parsed !== 'object') {
      return null;
    }

    const candidate = parsed as Partial<BirthInfo>;
    if (
      typeof candidate.day !== 'number'
      || typeof candidate.month !== 'number'
      || typeof candidate.year !== 'number'
      || (candidate.gender !== 'male' && candidate.gender !== 'female')
      || (candidate.hourMode !== 'exact' && candidate.hourMode !== 'chi')
      || typeof candidate.birthPlace !== 'string'
    ) {
      return null;
    }

    return {
      day: candidate.day,
      month: candidate.month,
      year: candidate.year,
      gender: candidate.gender,
      hourMode: candidate.hourMode,
      hourIndex: typeof candidate.hourIndex === 'number' ? candidate.hourIndex : undefined,
      exactHour: typeof candidate.exactHour === 'number' ? candidate.exactHour : undefined,
      exactMinute: typeof candidate.exactMinute === 'number' ? candidate.exactMinute : undefined,
      birthPlace: candidate.birthPlace,
      customLongitude: typeof candidate.customLongitude === 'number' ? candidate.customLongitude : undefined,
      leapMonthMode: candidate.leapMonthMode === 'none'
        || candidate.leapMonthMode === 'prev'
        || candidate.leapMonthMode === 'next'
        ? candidate.leapMonthMode
        : 'first_half',
    };
  } catch {
    return null;
  }
}

export async function copyShareURL(birthInfo: BirthInfo): Promise<string> {
  const url = buildShareURL(birthInfo);
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(url);
      return url;
    } catch {
      // Thử fallback bên dưới nếu trình duyệt chặn clipboard API.
    }
  }

  const textarea = document.createElement('textarea');
  textarea.value = url;
  textarea.setAttribute('readonly', 'true');
  textarea.style.position = 'fixed';
  textarea.style.opacity = '0';
  document.body.appendChild(textarea);
  textarea.select();
  const copied = document.execCommand('copy');
  textarea.remove();
  if (!copied) {
    throw new Error('Không thể sao chép liên kết.');
  }
  return url;
}
