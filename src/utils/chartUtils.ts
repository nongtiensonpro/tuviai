import type { Palace, ZiweiChart } from '../core/types/ZiweiTypes';

export interface HighlightedPalace {
  palace: Palace;
  reasons: string[];
}

function pad2(value: number): string {
  return String(value).padStart(2, '0');
}

export function formatChartBirthSummary(chart: ZiweiChart): string {
  const { solarDate, gender } = chart;
  const hour = `${pad2(solarDate.hour)}:${pad2(solarDate.minute ?? 0)}`;
  const place = solarDate.birthPlace && solarDate.birthPlace !== 'none'
    ? solarDate.birthPlace
    : 'Không hiệu chỉnh';
  return `${pad2(solarDate.day)}/${pad2(solarDate.month)}/${solarDate.year} · ${hour} · ${place} · ${gender === 'male' ? 'Nam' : 'Nữ'}`;
}

export function getMainStarsLabel(palace: Palace): string {
  const stars = palace.mainStars.length > 0 ? palace.mainStars : palace.borrowedStars;
  if (stars.length === 0) {
    return 'Vô chính diệu';
  }

  const label = stars.map((star) => star.name).join(', ');
  return palace.mainStars.length === 0 ? `${label} (chiếu)` : label;
}

export function getPalaceAuxStars(palace: Palace): Palace['auxStars'] {
  return palace.auxStars.filter((star) => star.name !== 'Tuần Không' && star.name !== 'Triệt Không');
}

export function getPalaceStatusLabels(palace: Palace): string[] {
  const labels: string[] = [];
  if (palace.isThanPalace) labels.push('Thân');
  if (palace.hasTuanKhong) labels.push('Tuần');
  if (palace.hasTrietKhong) labels.push('Triệt');
  return labels;
}

export function getHighlightedPalaces(chart: ZiweiChart): HighlightedPalace[] {
  const highlighted: HighlightedPalace[] = [];

  for (const palace of chart.palaces) {
    const reasons: string[] = [];
    const sihuaStars = palace.mainStars.filter((star) => Boolean(star.sihua));
    if (sihuaStars.length > 0) {
      reasons.push(sihuaStars.map((star) => `${star.name} hóa ${star.sihua}`).join(', '));
    } else if (palace.sihua.length > 0) {
      reasons.push(palace.sihua.map((trigger) => `${trigger.starName} hóa ${trigger.type}`).join(', '));
    }

    if (palace.isThanPalace) reasons.push('Thân cư');
    if (palace.mainStars.length === 0) reasons.push('Vô chính diệu');
    if (palace.hasTuanKhong) reasons.push('Có Tuần');
    if (palace.hasTrietKhong) reasons.push('Có Triệt');

    if (reasons.length > 0) {
      highlighted.push({ palace, reasons });
    }
  }

  return highlighted.slice(0, 4);
}
