import React, { useEffect, useId, useRef, useState } from 'react';
import type {
  InsightStarSelection,
  NguHanh,
  Palace,
  PalaceName,
  SihuaType,
  Star,
  TwoelveChi,
  ZiweiChart,
} from '../../core/types/ZiweiTypes';
import { getBrightnessText, getChiNguHanh } from '../../services/AnalysisContextBuilder';
import { getPalaceAuxStars, getPalaceStatusLabels } from '../../utils/chartUtils';
import { getNguHanhClass } from '../PalaceCell';
import { Icon } from '../ui/Icon';

export type AtlasLens = 'relations' | 'sihua' | 'elements' | 'time';

interface ChartAtlasProps {
  chart: ZiweiChart;
  activePalace?: PalaceName;
  showAuxStars?: boolean;
  onSelectPalace?: (palaceName: PalaceName) => void;
  onOpenInsight?: (palace: Palace) => void;
  onAnalyzePalace?: (palaceName: PalaceName) => void;
  onStarClick?: (selection: InsightStarSelection) => void;
}

const ATLAS_SIZE = 760;
const ATLAS_CENTER = ATLAS_SIZE / 2;
const ATLAS_RADIUS = 270;
const CORE_RADIUS = 102;

const LENSES: Array<{ value: AtlasLens; label: string }> = [
  { value: 'relations', label: 'Quan hệ' },
  { value: 'sihua', label: 'Tứ Hóa' },
  { value: 'elements', label: 'Ngũ hành' },
  { value: 'time', label: 'Thời vận' },
];

const LENS_COPY: Record<AtlasLens, { title: string; description: string }> = {
  relations: {
    title: 'Tam phương Tứ chính thành mạng lưới',
    description: 'Chạm hoặc di chuột qua một cung để thấy tam hợp, xung chiếu, nhị hợp và giáp cung được nối sáng. Hồ sơ cung đầy đủ nằm bên cạnh.',
  },
  sihua: {
    title: 'Dòng chảy Lộc · Quyền · Khoa · Kỵ',
    description: 'Bốn điểm hóa được nối về tâm thiên đồ và tô màu theo loại hóa. Chọn một điểm để xem cung chứa nó.',
  },
  elements: {
    title: 'Cân bằng Ngũ hành toàn lá số',
    description: 'Màu sắc cung và biểu đồ tâm thiên đồ cho biết hành nào chiếm ưu thế trong toàn bộ tinh đẩu.',
  },
  time: {
    title: 'Nhịp Đại hạn và Tràng Sinh',
    description: 'Vòng trong hiển thị tuổi khởi đại hạn của từng cung. Chọn một cung để xem Tràng Sinh, Tiểu hạn và hồ sơ đầy đủ.',
  },
};

const ELEMENT_ORDER: NguHanh[] = ['Kim', 'Mộc', 'Thủy', 'Hỏa', 'Thổ'];
const ELEMENT_COLORS: Record<NguHanh, string> = {
  Kim: '#d5d8df',
  Mộc: '#82cf9e',
  Thủy: '#78bfd0',
  Hỏa: '#ef9485',
  Thổ: '#e2bc72',
};
const SIHUA_ORDER: SihuaType[] = ['Lộc', 'Quyền', 'Khoa', 'Kỵ'];
const SIHUA_COLORS: Record<SihuaType, string> = {
  Lộc: '#8fd3a8',
  Quyền: '#f0b36a',
  Khoa: '#91b9c4',
  Kỵ: '#f08b7c',
};
const NHI_HOP_INDICES = [1, 0, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2] as const;
const HIDDEN_AUX_NAMES = new Set(['Tuần Không', 'Triệt Không', 'Tuần', 'Triệt']);

interface AtlasPoint {
  palace: Palace;
  x: number;
  y: number;
  angle: number;
}

interface SihuaRecord {
  starName: string;
  type: SihuaType;
  palaceName: PalaceName;
  chi: TwoelveChi;
  chiIndex: number;
}

function getNhiHopIndex(chiIndex: number): number {
  return NHI_HOP_INDICES[chiIndex] ?? chiIndex;
}

function getPalacePoint(chiIndex: number): { x: number; y: number; angle: number } {
  const angle = ((90 + chiIndex * 30) * Math.PI) / 180;
  return {
    x: ATLAS_CENTER + ATLAS_RADIUS * Math.cos(angle),
    y: ATLAS_CENTER + ATLAS_RADIUS * Math.sin(angle),
    angle,
  };
}

function getPct(value: number): string {
  return `${(value / ATLAS_SIZE) * 100}%`;
}

function polar(radius: number, angle: number): { x: number; y: number } {
  return {
    x: ATLAS_CENTER + radius * Math.cos(angle),
    y: ATLAS_CENTER + radius * Math.sin(angle),
  };
}

function getSectorPath(chiIndex: number): string {
  const centerAngle = ((90 + chiIndex * 30) * Math.PI) / 180;
  const half = (13 * Math.PI) / 180;
  const outer = 368;
  const inner = 340;
  const startOuter = polar(outer, centerAngle - half);
  const endOuter = polar(outer, centerAngle + half);
  const endInner = polar(inner, centerAngle + half);
  const startInner = polar(inner, centerAngle - half);

  return [
    `M ${startOuter.x.toFixed(2)} ${startOuter.y.toFixed(2)}`,
    `A ${outer} ${outer} 0 0 1 ${endOuter.x.toFixed(2)} ${endOuter.y.toFixed(2)}`,
    `L ${endInner.x.toFixed(2)} ${endInner.y.toFixed(2)}`,
    `A ${inner} ${inner} 0 0 0 ${startInner.x.toFixed(2)} ${startInner.y.toFixed(2)}`,
    'Z',
  ].join(' ');
}

function getAuxPipPositions(chiIndex: number, count: number): Array<{ x: number; y: number }> {
  const baseAngle = ((90 + chiIndex * 30) * Math.PI) / 180;
  const perRow = 6;
  const step = 0.034;
  const cappedCount = Math.min(count, 12);

  return Array.from({ length: cappedCount }, (_, index) => {
    const row = Math.floor(index / perRow);
    const inRow = index % perRow;
    const rowCount = Math.min(perRow, cappedCount - row * perRow);
    const offset = (inRow - (rowCount - 1) / 2) * step;
    const radius = 196 - row * 10;
    return polar(radius, baseAngle + offset);
  });
}

function formatAuxSummary(palace: Palace): string {
  const aux = getPalaceAuxStars(palace);
  return aux.length > 0 ? `+${aux.length} sao` : '';
}

export const ChartAtlas: React.FC<ChartAtlasProps> = ({
  chart,
  activePalace,
  showAuxStars = false,
  onSelectPalace,
  onOpenInsight,
  onAnalyzePalace,
  onStarClick,
}) => {
  const rawId = useId();
  const idPrefix = rawId.replace(/[^a-zA-Z0-9_-]/g, '');
  const backgroundGradientId = `atlas-bg-${idPrefix}`;
  const glowFilterId = `atlas-glow-${idPrefix}`;
  const nodeRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const mapScrollRef = useRef<HTMLDivElement | null>(null);

  const orderedPalaces = chart.palaces.slice().sort((left, right) => left.chiIndex - right.chiIndex);
  const initialPalaceName: PalaceName = activePalace
    ?? orderedPalaces.find((palace) => palace.palaceName === 'Mệnh')?.palaceName
    ?? orderedPalaces[0]?.palaceName
    ?? 'Mệnh';

  const [selectedName, setSelectedName] = useState<PalaceName>(initialPalaceName);
  const [previewName, setPreviewName] = useState<PalaceName | null>(null);
  const [lens, setLens] = useState<AtlasLens>('relations');

  useEffect(() => {
    const preferred = activePalace
      ?? chart.palaces.find((palace) => palace.palaceName === 'Mệnh')?.palaceName
      ?? chart.palaces[0]?.palaceName
      ?? 'Mệnh';
    setSelectedName(preferred);
  }, [chart]);

  useEffect(() => {
    if (activePalace && chart.palaces.some((palace) => palace.palaceName === activePalace)) {
      setSelectedName(activePalace);
    }
  }, [activePalace, chart.palaces]);

  useEffect(() => {
    const scrollContainer = mapScrollRef.current;
    if (!scrollContainer) {
      return;
    }

    const centerMap = () => {
      if (scrollContainer.scrollWidth > scrollContainer.clientWidth) {
        scrollContainer.scrollLeft = (scrollContainer.scrollWidth - scrollContainer.clientWidth) / 2;
      }
    };

    centerMap();
    window.addEventListener('resize', centerMap);
    return () => window.removeEventListener('resize', centerMap);
  }, []);

  const points: AtlasPoint[] = orderedPalaces.map((palace) => {
    const point = getPalacePoint(palace.chiIndex);
    return { palace, ...point };
  });
  const pointByChiIndex = new Map<number, AtlasPoint>(points.map((point) => [point.palace.chiIndex, point]));

  const selectedPalace = chart.palaces.find((palace) => palace.palaceName === selectedName)
    ?? chart.palaces.find((palace) => palace.palaceName === 'Mệnh')
    ?? chart.palaces[0];
  const previewPalace = previewName
    ? chart.palaces.find((palace) => palace.palaceName === previewName)
    : undefined;
  const focusedPalace = previewPalace ?? selectedPalace;

  if (!selectedPalace || !focusedPalace) {
    return <div className="loading-inline mx-auto">Không có dữ liệu thiên đồ.</div>;
  }

  const focusPoint = pointByChiIndex.get(focusedPalace.chiIndex) ?? getPalacePoint(focusedPalace.chiIndex);
  const tamHopPointA = pointByChiIndex.get((focusedPalace.chiIndex + 4) % 12) ?? getPalacePoint((focusedPalace.chiIndex + 4) % 12);
  const tamHopPointB = pointByChiIndex.get((focusedPalace.chiIndex + 8) % 12) ?? getPalacePoint((focusedPalace.chiIndex + 8) % 12);
  const oppositePoint = pointByChiIndex.get((focusedPalace.chiIndex + 6) % 12) ?? getPalacePoint((focusedPalace.chiIndex + 6) % 12);
  const nhiHopPoint = pointByChiIndex.get(getNhiHopIndex(focusedPalace.chiIndex)) ?? getPalacePoint(getNhiHopIndex(focusedPalace.chiIndex));
  const giapLeftPoint = pointByChiIndex.get((focusedPalace.chiIndex + 11) % 12) ?? getPalacePoint((focusedPalace.chiIndex + 11) % 12);
  const giapRightPoint = pointByChiIndex.get((focusedPalace.chiIndex + 1) % 12) ?? getPalacePoint((focusedPalace.chiIndex + 1) % 12);

  const focusedRelatedNames = new Set<PalaceName>([
    focusedPalace.palaceName,
    chart.palaces[(focusedPalace.chiIndex + 4) % 12]?.palaceName,
    chart.palaces[(focusedPalace.chiIndex + 8) % 12]?.palaceName,
    chart.palaces[(focusedPalace.chiIndex + 6) % 12]?.palaceName,
    chart.palaces[getNhiHopIndex(focusedPalace.chiIndex)]?.palaceName,
    chart.palaces[(focusedPalace.chiIndex + 11) % 12]?.palaceName,
    chart.palaces[(focusedPalace.chiIndex + 1) % 12]?.palaceName,
  ]);

  const selectedTamHop = [4, 8]
    .map((offset) => chart.palaces[(selectedPalace.chiIndex + offset) % 12])
    .filter((palace): palace is Palace => Boolean(palace));
  const selectedOpposite = chart.palaces[(selectedPalace.chiIndex + 6) % 12];
  const selectedNhiHop = chart.palaces[getNhiHopIndex(selectedPalace.chiIndex)];
  const selectedGiap = [11, 1]
    .map((offset) => chart.palaces[(selectedPalace.chiIndex + offset) % 12])
    .filter((palace): palace is Palace => Boolean(palace));

  const selectedElement = getChiNguHanh(selectedPalace.chi);
  const selectedMainStars = selectedPalace.mainStars.length > 0
    ? selectedPalace.mainStars
    : selectedPalace.borrowedStars;
  const selectedIsBorrowed = selectedPalace.mainStars.length === 0 && selectedPalace.borrowedStars.length > 0;
  const selectedAuxStars = selectedPalace.auxStars;
  const selectedAuxWithoutMarkers = getPalaceAuxStars(selectedPalace);
  const selectedStatuses = getPalaceStatusLabels(selectedPalace);

  const sihuaRecords: SihuaRecord[] = chart.palaces.flatMap((palace) =>
    palace.sihua.map((trigger) => ({
      starName: trigger.starName,
      type: trigger.type,
      palaceName: palace.palaceName,
      chi: palace.chi,
      chiIndex: palace.chiIndex,
    })),
  );

  const elementCounts: Record<NguHanh, number> = { Kim: 0, Mộc: 0, Thủy: 0, Hỏa: 0, Thổ: 0 };
  let totalAuxStars = 0;
  let totalMainStars = 0;
  for (const palace of chart.palaces) {
    for (const star of palace.mainStars) {
      elementCounts[star.nguHanh] += 1;
      totalMainStars += 1;
    }
    for (const star of getPalaceAuxStars(palace)) {
      elementCounts[star.nguHanh] += 1;
      totalAuxStars += 1;
    }
  }
  const maxElementCount = Math.max(1, ...ELEMENT_ORDER.map((element) => elementCounts[element]));
  const totalStars = totalMainStars + totalAuxStars;
  const voidPalaceCount = chart.palaces.filter((palace) => palace.mainStars.length === 0).length;
  const tuanCount = chart.palaces.filter((palace) => palace.hasTuanKhong).length;
  const trietCount = chart.palaces.filter((palace) => palace.hasTrietKhong).length;

  const selectPalace = (palaceName: PalaceName, moveFocus = false) => {
    setSelectedName(palaceName);
    setPreviewName(null);
    onSelectPalace?.(palaceName);
    if (moveFocus) {
      window.requestAnimationFrame?.(() => {
        nodeRefs.current[palaceName]?.focus();
      });
    }
  };

  const moveSelection = (direction: 1 | -1, currentPalace: Palace) => {
    const nextChiIndex = (currentPalace.chiIndex + direction + 12) % 12;
    const nextPalace = chart.palaces[nextChiIndex];
    if (nextPalace) {
      selectPalace(nextPalace.palaceName, true);
    }
  };

  const handleNodeKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>, palace: Palace) => {
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
      event.preventDefault();
      moveSelection(1, palace);
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
      event.preventDefault();
      moveSelection(-1, palace);
    } else if (event.key === 'Home') {
      event.preventDefault();
      const first = orderedPalaces[0];
      if (first) selectPalace(first.palaceName, true);
    } else if (event.key === 'End') {
      event.preventDefault();
      const last = orderedPalaces[orderedPalaces.length - 1];
      if (last) selectPalace(last.palaceName, true);
    }
  };

  const nodeAccent = (palace: Palace): string => {
    if (lens === 'sihua') {
      const sihua = palace.sihua[0]?.type
        ?? palace.mainStars.find((star) => star.sihua)?.sihua
        ?? palace.auxStars.find((star) => star.sihua)?.sihua;
      if (sihua) {
        return SIHUA_COLORS[sihua];
      }
    }
    return ELEMENT_COLORS[getChiNguHanh(palace.chi)];
  };

  const renderInspectorStar = (star: Star, isMainStar: boolean, borrowed = false) => {
    const content = (
      <>
        <span className="atlas-inspector-star-name">{star.name}</span>
        <span className="atlas-inspector-star-meta">
          {star.nguHanh}
          {star.brightness ? ` · ${getBrightnessText(star.brightness)}` : ''}
        </span>
        {star.sihua && (
          <span
            className={`atlas-sihua-badge is-${star.sihua.toLowerCase()}`}
            style={{ '--sihua-color': SIHUA_COLORS[star.sihua] } as React.CSSProperties}
          >
            Hóa {star.sihua}
          </span>
        )}
        {borrowed && <span className="atlas-borrowed-tag">mượn</span>}
      </>
    );
    const className = `atlas-inspector-star ${getNguHanhClass(star.nguHanh)}`;
    const title = `${star.name}${star.brightness ? ` (${getBrightnessText(star.brightness)})` : ''} — hành ${star.nguHanh}`;

    if (!onStarClick) {
      return (
        <span key={`${star.name}-${isMainStar ? 'main' : 'aux'}-${borrowed ? 'borrowed' : 'direct'}`} className={className} title={title}>
          {content}
        </span>
      );
    }

    return (
      <button
        key={`${star.name}-${isMainStar ? 'main' : 'aux'}-${borrowed ? 'borrowed' : 'direct'}`}
        type="button"
        className={className}
        title={`${title}. Bấm để tra cứu sao.`}
        onClick={() => onStarClick({
          name: star.name,
          palaceName: selectedPalace.palaceName,
          chi: selectedPalace.chi,
          isMainStar,
          isBorrowed: borrowed,
        })}
      >
        {content}
      </button>
    );
  };

  const renderSihuaBadge = (sihua: SihuaType) => (
    <span
      className={`atlas-sihua-badge is-${sihua.toLowerCase()}`}
      style={{ '--sihua-color': SIHUA_COLORS[sihua] } as React.CSSProperties}
    >
      {sihua}
    </span>
  );

  const coreSihuaRows = SIHUA_ORDER
    .map((type) => sihuaRecords.find((record) => record.type === type))
    .filter((record): record is SihuaRecord => Boolean(record));

  return (
    <section className="chart-atlas" aria-label="Thiên đồ mạng quan hệ lá số">
      <div className="atlas-heading">
        <div>
          <p className="eyebrow">Thiên đồ</p>
          <h3 className="atlas-title">{LENS_COPY[lens].title}</h3>
          <p className="atlas-desc">{LENS_COPY[lens].description}</p>
        </div>
        <div className="segmented atlas-lens-tabs" role="group" aria-label="Lớp phân tích thiên đồ">
          {LENSES.map((item) => (
            <button
              key={item.value}
              type="button"
              className={`segment ${lens === item.value ? 'is-active' : ''}`}
              onClick={() => setLens(item.value)}
              aria-pressed={lens === item.value}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      <div className="atlas-layout">
        <div className="atlas-map-panel">
          <div className="atlas-map-scroll" ref={mapScrollRef}>
            <div className="atlas-canvas" data-lens={lens}>
              <svg
                className="atlas-svg"
                viewBox={`0 0 ${ATLAS_SIZE} ${ATLAS_SIZE}`}
                role="img"
                aria-label={`Thiên đồ 12 cung, đang soi cung ${focusedPalace.palaceName}`}
              >
                <defs>
                  <radialGradient id={backgroundGradientId} cx="50%" cy="46%" r="58%">
                    <stop offset="0%" stopColor="#1c1811" />
                    <stop offset="55%" stopColor="#11100c" />
                    <stop offset="100%" stopColor="#0a0907" />
                  </radialGradient>
                  <filter id={glowFilterId} x="-50%" y="-50%" width="200%" height="200%">
                    <feGaussianBlur stdDeviation="4" result="blur" />
                    <feMerge>
                      <feMergeNode in="blur" />
                      <feMergeNode in="SourceGraphic" />
                    </feMerge>
                  </filter>
                </defs>

                <circle cx={ATLAS_CENTER} cy={ATLAS_CENTER} r="374" fill={`url(#${backgroundGradientId})`} />
                <circle cx={ATLAS_CENTER} cy={ATLAS_CENTER} r="330" className="atlas-orbit" />
                <circle cx={ATLAS_CENTER} cy={ATLAS_CENTER} r="300" className="atlas-orbit is-dashed" />
                <circle cx={ATLAS_CENTER} cy={ATLAS_CENTER} r={CORE_RADIUS + 10} className="atlas-core-orbit" />

                {points.map((point) => (
                  <g key={`sector-${point.palace.chiIndex}`} className="atlas-sector-group">
                    <path
                      d={getSectorPath(point.palace.chiIndex)}
                      className="atlas-sector"
                      style={{ fill: ELEMENT_COLORS[getChiNguHanh(point.palace.chi)] }}
                    />
                    <line
                      x1={polar(330, point.angle).x}
                      y1={polar(330, point.angle).y}
                      x2={polar(340, point.angle).x}
                      y2={polar(340, point.angle).y}
                      className="atlas-tick"
                    />
                  </g>
                ))}

                <g className="atlas-mesh" aria-hidden="true">
                  {[0, 1, 2, 3].map((groupIndex) => {
                    const groupPoints = points.filter((point) => point.palace.chiIndex % 4 === groupIndex);
                    if (groupPoints.length !== 3) return null;
                    return (
                      <path
                        key={`mesh-${groupIndex}`}
                        d={`M ${groupPoints[0]!.x} ${groupPoints[0]!.y} L ${groupPoints[1]!.x} ${groupPoints[1]!.y} L ${groupPoints[2]!.x} ${groupPoints[2]!.y} Z`}
                        className="atlas-mesh-triangle"
                      />
                    );
                  })}
                  {[0, 1, 2, 3, 4, 5].map((index) => {
                    const start = pointByChiIndex.get(index) ?? getPalacePoint(index);
                    const end = pointByChiIndex.get(index + 6) ?? getPalacePoint(index + 6);
                    return (
                      <line
                        key={`axis-${index}`}
                        x1={start.x}
                        y1={start.y}
                        x2={end.x}
                        y2={end.y}
                        className="atlas-mesh-axis"
                      />
                    );
                  })}
                </g>

                <g key={`focus-${focusedPalace.palaceName}`} className="atlas-focus-lines" aria-hidden="true">
                  <path
                    d={`M ${focusPoint.x} ${focusPoint.y} L ${tamHopPointA.x} ${tamHopPointA.y} L ${tamHopPointB.x} ${tamHopPointB.y} Z`}
                    pathLength="1"
                    className="atlas-focus-tamhop"
                  />
                  <line
                    x1={focusPoint.x}
                    y1={focusPoint.y}
                    x2={oppositePoint.x}
                    y2={oppositePoint.y}
                    pathLength="1"
                    className="atlas-focus-xung"
                  />
                  <line
                    x1={focusPoint.x}
                    y1={focusPoint.y}
                    x2={nhiHopPoint.x}
                    y2={nhiHopPoint.y}
                    pathLength="1"
                    className="atlas-focus-nhi"
                  />
                  <line
                    x1={focusPoint.x}
                    y1={focusPoint.y}
                    x2={giapLeftPoint.x}
                    y2={giapLeftPoint.y}
                    pathLength="1"
                    className="atlas-focus-giap"
                  />
                  <line
                    x1={focusPoint.x}
                    y1={focusPoint.y}
                    x2={giapRightPoint.x}
                    y2={giapRightPoint.y}
                    pathLength="1"
                    className="atlas-focus-giap"
                  />
                </g>

                {lens === 'sihua' && (
                  <g className="atlas-sihua-arcs" aria-hidden="true">
                    {sihuaRecords.map((record, index) => {
                      const target = pointByChiIndex.get(record.chiIndex) ?? getPalacePoint(record.chiIndex);
                      const ux = (target.x - ATLAS_CENTER) / ATLAS_RADIUS;
                      const uy = (target.y - ATLAS_CENTER) / ATLAS_RADIUS;
                      const startX = ATLAS_CENTER + ux * (CORE_RADIUS + 8);
                      const startY = ATLAS_CENTER + uy * (CORE_RADIUS + 8);
                      const endX = ATLAS_CENTER + ux * (ATLAS_RADIUS - 64);
                      const endY = ATLAS_CENTER + uy * (ATLAS_RADIUS - 64);
                      const bow = index % 2 === 0 ? 1 : -1;
                      const controlX = ATLAS_CENTER + ux * 188 - uy * 26 * bow;
                      const controlY = ATLAS_CENTER + uy * 188 + ux * 26 * bow;

                      return (
                        <g key={`sihua-arc-${record.type}-${record.starName}`} className="atlas-sihua-arc-group">
                          <path
                            d={`M ${startX} ${startY} Q ${controlX} ${controlY} ${endX} ${endY}`}
                            pathLength="1"
                            className="atlas-sihua-arc"
                            style={{ stroke: SIHUA_COLORS[record.type] }}
                          />
                          <circle
                            cx={endX}
                            cy={endY}
                            r="4.5"
                            className="atlas-sihua-end"
                            style={{ fill: SIHUA_COLORS[record.type], filter: `url(#${glowFilterId})` }}
                          />
                        </g>
                      );
                    })}
                  </g>
                )}

                {lens === 'time' && (
                  <g className="atlas-time-ring" aria-hidden="true">
                    {points.map((point) => {
                      const inner = polar(162, point.angle);
                      const isSelected = point.palace.palaceName === selectedPalace.palaceName;
                      return (
                        <g key={`time-${point.palace.chiIndex}`} className={`atlas-time-tag ${isSelected ? 'is-selected' : ''}`}>
                          <rect x={inner.x - 25} y={inner.y - 10} width="50" height="20" rx="10" />
                          <text x={inner.x} y={inner.y + 3.5} textAnchor="middle">
                            ĐH {point.palace.daiHan}
                          </text>
                        </g>
                      );
                    })}
                  </g>
                )}

                {showAuxStars && (
                  <g className="atlas-aux-orbit" aria-hidden="true">
                    {points.flatMap((point) => {
                      const auxStars = point.palace.auxStars.filter((star) => !HIDDEN_AUX_NAMES.has(star.name));
                      const positions = getAuxPipPositions(point.palace.chiIndex, auxStars.length);
                      return auxStars.slice(0, positions.length).map((star, index) => {
                        const position = positions[index]!;
                        return (
                          <circle
                            key={`aux-${point.palace.chiIndex}-${star.name}-${index}`}
                            cx={position.x}
                            cy={position.y}
                            r="2.2"
                            fill="currentColor"
                            className={`atlas-aux-pip ${getNguHanhClass(star.nguHanh)}`}
                          >
                            <title>{star.name} · {point.palace.palaceName}</title>
                          </circle>
                        );
                      });
                    })}
                  </g>
                )}
              </svg>

              <div className="atlas-core" data-lens={lens}>
                {lens === 'relations' && (
                  <>
                    <p className="atlas-core-eyebrow">Đang soi</p>
                    <strong className="atlas-core-title">{selectedPalace.palaceName}</strong>
                    <span className="atlas-core-sub">
                      {selectedPalace.can} {selectedPalace.chi} · <span className={getNguHanhClass(selectedElement)}>{selectedElement}</span>
                    </span>
                    <div className="atlas-core-relation-list">
                      {selectedTamHop.map((palace) => (
                        <button
                          key={palace.palaceName}
                          type="button"
                          className="atlas-core-relation-button is-tamhop"
                          onClick={() => selectPalace(palace.palaceName)}
                        >
                          Tam hợp · {palace.palaceName}
                        </button>
                      ))}
                      {selectedOpposite && (
                        <button
                          type="button"
                          className="atlas-core-relation-button is-xung"
                          onClick={() => selectPalace(selectedOpposite.palaceName)}
                        >
                          Xung chiếu · {selectedOpposite.palaceName}
                        </button>
                      )}
                    </div>
                  </>
                )}

                {lens === 'sihua' && (
                  <>
                    <p className="atlas-core-eyebrow">Tứ Hóa</p>
                    <div className="atlas-core-sihua-list">
                      {coreSihuaRows.map((record) => (
                        <button
                          key={`${record.type}-${record.starName}`}
                          type="button"
                          className="atlas-core-sihua-button"
                          onClick={() => selectPalace(record.palaceName)}
                        >
                          <span className="atlas-sihua-dot" style={{ background: SIHUA_COLORS[record.type] }} />
                          <span className="atlas-core-sihua-copy">
                            <strong>{record.starName}</strong>
                            <small>Hóa {record.type} · {record.palaceName}</small>
                          </span>
                        </button>
                      ))}
                    </div>
                  </>
                )}

                {lens === 'elements' && (
                  <>
                    <p className="atlas-core-eyebrow">Ngũ hành</p>
                    <div className="atlas-core-element-list">
                      {ELEMENT_ORDER.map((element) => (
                        <div key={element} className="atlas-core-element-row">
                          <span className={`atlas-core-element-name ${getNguHanhClass(element)}`}>{element}</span>
                          <span className="atlas-core-element-track">
                            <span
                              className="atlas-core-element-fill"
                              style={{
                                width: `${Math.round((elementCounts[element] / maxElementCount) * 100)}%`,
                                background: ELEMENT_COLORS[element],
                              }}
                            />
                          </span>
                          <strong>{elementCounts[element]}</strong>
                        </div>
                      ))}
                    </div>
                    <p className="atlas-core-note">
                      Cung {selectedPalace.palaceName}: <span className={getNguHanhClass(selectedElement)}>{selectedElement}</span>
                    </p>
                  </>
                )}

                {lens === 'time' && (
                  <>
                    <p className="atlas-core-eyebrow">Thời vận</p>
                    <strong className="atlas-core-title">{selectedPalace.palaceName}</strong>
                    <span className="atlas-core-sub">{selectedPalace.chi} · {selectedPalace.trangSinh || 'Chưa có Tràng Sinh'}</span>
                    <div className="atlas-core-time-pair">
                      <div>
                        <span>Đại hạn</span>
                        <strong>{selectedPalace.daiHan}</strong>
                      </div>
                      <div>
                        <span>Tràng Sinh</span>
                        <strong>{selectedPalace.trangSinh || '—'}</strong>
                      </div>
                    </div>
                    {selectedPalace.tieuHan && (
                      <p className="atlas-core-note">{selectedPalace.tieuHan}</p>
                    )}
                  </>
                )}
              </div>

              {points.map(({ palace }) => {
                const point = getPalacePoint(palace.chiIndex);
                const mainStars = palace.mainStars.length > 0 ? palace.mainStars : palace.borrowedStars;
                const isBorrowed = palace.mainStars.length === 0 && palace.borrowedStars.length > 0;
                const isSelected = palace.palaceName === selectedPalace.palaceName;
                const isRelated = focusedRelatedNames.has(palace.palaceName);
                const sihuaTypes = [
                  ...palace.sihua.map((trigger) => trigger.type),
                  ...palace.mainStars.map((star) => star.sihua).filter((value): value is SihuaType => Boolean(value)),
                  ...palace.auxStars.map((star) => star.sihua).filter((value): value is SihuaType => Boolean(value)),
                ];
                const hasSihua = sihuaTypes.length > 0;
                const statusLabels = getPalaceStatusLabels(palace);
                const auxSummary = formatAuxSummary(palace);
                const nodeTitle = [
                  `Cung ${palace.palaceName} tại ${palace.can} ${palace.chi}`,
                  mainStars.length > 0 ? mainStars.map((star) => star.name).join(', ') : 'Vô chính diệu',
                  `Đại hạn ${palace.daiHan}`,
                  palace.trangSinh,
                ].filter(Boolean).join(' · ');

                return (
                  <button
                    key={palace.palaceName}
                    ref={(element) => {
                      nodeRefs.current[palace.palaceName] = element;
                    }}
                    type="button"
                    className={`atlas-node ${isSelected ? 'is-selected' : ''} ${isRelated ? 'is-related' : ''} ${hasSihua ? 'has-sihua' : ''}`}
                    style={{
                      left: getPct(point.x),
                      top: getPct(point.y),
                      '--atlas-accent': nodeAccent(palace),
                    } as React.CSSProperties}
                    data-element={getChiNguHanh(palace.chi)}
                    aria-pressed={isSelected}
                    aria-label={`Cung ${palace.palaceName} tại ${palace.chi}, ${mainStars.length > 0 ? mainStars.map((star) => star.name).join(', ') : 'vô chính diệu'}. Bấm để xem hồ sơ.`}
                    title={nodeTitle}
                    onMouseEnter={() => setPreviewName(palace.palaceName)}
                    onMouseLeave={() => setPreviewName(null)}
                    onFocus={() => setPreviewName(palace.palaceName)}
                    onBlur={() => setPreviewName(null)}
                    onClick={() => selectPalace(palace.palaceName)}
                    onKeyDown={(event) => handleNodeKeyDown(event, palace)}
                  >
                    <span className="atlas-node-head">
                      <span className="atlas-node-chi">{palace.chi}</span>
                      <span className="atlas-node-flags">
                        {statusLabels.map((label) => (
                          <span
                            key={label}
                            className={`atlas-flag ${label === 'Thân' ? 'is-than' : ''}`}
                          >
                            {label}
                          </span>
                        ))}
                      </span>
                    </span>
                    <strong className="atlas-node-name">{palace.palaceName}</strong>
                    <span className="atlas-node-stars">
                      {mainStars.length > 0 ? mainStars.map((star, index) => (
                        <span
                          key={`${star.name}-${index}`}
                          className={`atlas-star ${getNguHanhClass(star.nguHanh)} ${isBorrowed ? 'is-borrowed' : ''}`}
                        >
                          <span>{star.name}</span>
                          {star.brightness && <em>{star.brightness}</em>}
                          {star.sihua && renderSihuaBadge(star.sihua)}
                        </span>
                      )) : (
                        <span className="atlas-empty">Vô chính diệu</span>
                      )}
                    </span>
                    <span className="atlas-node-foot">
                      <span>ĐH {palace.daiHan}{palace.trangSinh ? ` · ${palace.trangSinh}` : ''}</span>
                      {auxSummary && <span className="atlas-node-aux">{auxSummary}</span>}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="atlas-map-footer">
            <div className="atlas-legend" aria-label="Chú giải thiên đồ">
              <span><i className="atlas-legend-line is-tamhop" />Tam hợp</span>
              <span><i className="atlas-legend-line is-xung" />Xung chiếu</span>
              <span><i className="atlas-legend-line is-nhi" />Nhị hợp</span>
              <span><i className="atlas-legend-line is-giap" />Giáp cung</span>
              <span><i className="atlas-legend-dot" />Sao phụ{tuanCount + trietCount > 0 ? ' / Tuần · Triệt' : ''}</span>
            </div>
            <p className="atlas-scroll-hint">Màn hình nhỏ: vuốt ngang để xem trọn thiên đồ · Dùng phím mũi tên để di chuyển giữa 12 cung.</p>
          </div>

          <div className="atlas-overview-stats" aria-label="Tổng quan dữ liệu lá số">
            <div><span>Tổng tinh đẩu</span><strong>{totalStars}</strong></div>
            <div><span>Chính tinh</span><strong>{totalMainStars}</strong></div>
            <div><span>Phụ tinh &amp; tạp diệu</span><strong>{totalAuxStars}</strong></div>
            <div><span>Tứ Hóa</span><strong>{sihuaRecords.length}</strong></div>
            <div><span>Vô chính diệu</span><strong>{voidPalaceCount}</strong></div>
            <div><span>Tuần / Triệt</span><strong>{tuanCount} / {trietCount}</strong></div>
          </div>
        </div>

        <aside className="atlas-inspector" aria-label={`Hồ sơ cung ${selectedPalace.palaceName}`}>
          <header className="atlas-inspector-head">
            <div>
              <p className="eyebrow">Hồ sơ cung</p>
              <h3>{selectedPalace.palaceName}</h3>
              <p className="atlas-inspector-meta">
                {selectedPalace.can} {selectedPalace.chi} · <span className={getNguHanhClass(selectedElement)}>{selectedElement}</span>
              </p>
            </div>
            <div className="atlas-inspector-badges">
              {selectedStatuses.length > 0
                ? selectedStatuses.map((label) => (
                  <span key={label} className={`badge ${label === 'Thân' ? 'badge-gold' : ''}`}>{label}</span>
                ))
                : <span className="badge">Bình</span>}
            </div>
          </header>

          <div className="atlas-inspector-actions">
            {onOpenInsight && (
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => onOpenInsight(selectedPalace)}
              >
                <Icon name="info" size={15} />
                Chi tiết cung
              </button>
            )}
            {onAnalyzePalace && (
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => onAnalyzePalace(selectedPalace.palaceName)}
              >
                <Icon name="sparkles" size={15} />
                Luận giải cung này
              </button>
            )}
          </div>

          <div className="atlas-inspector-stats">
            <div>
              <span>Đại hạn</span>
              <strong>{selectedPalace.daiHan}</strong>
            </div>
            <div>
              <span>Tràng Sinh</span>
              <strong>{selectedPalace.trangSinh || '—'}</strong>
            </div>
            {selectedPalace.tieuHan && (
              <div>
                <span>Tiểu hạn</span>
                <strong>{selectedPalace.tieuHan}</strong>
              </div>
            )}
          </div>

          <section className="atlas-inspector-section">
            <h4>Tam phương Tứ chính</h4>
            <div className="atlas-relation-grid">
              <div className="atlas-relation-group is-tamhop">
                <span className="atlas-relation-label">Tam hợp</span>
                <div className="atlas-relation-buttons">
                  {selectedTamHop.map((palace) => (
                    <button
                      key={palace.palaceName}
                      type="button"
                      className="atlas-relation-button"
                      onClick={() => selectPalace(palace.palaceName)}
                    >
                      <strong>{palace.palaceName}</strong>
                      <small>{palace.chi}{palace.mainStars[0] ? ` · ${palace.mainStars[0].name}` : ''}</small>
                    </button>
                  ))}
                </div>
              </div>

              {selectedOpposite && (
                <div className="atlas-relation-group is-xung">
                  <span className="atlas-relation-label">Xung chiếu</span>
                  <div className="atlas-relation-buttons">
                    <button
                      type="button"
                      className="atlas-relation-button"
                      onClick={() => selectPalace(selectedOpposite.palaceName)}
                    >
                      <strong>{selectedOpposite.palaceName}</strong>
                      <small>{selectedOpposite.chi}{selectedOpposite.mainStars[0] ? ` · ${selectedOpposite.mainStars[0].name}` : ''}</small>
                    </button>
                  </div>
                </div>
              )}

              {selectedNhiHop && (
                <div className="atlas-relation-group is-nhi">
                  <span className="atlas-relation-label">Nhị hợp</span>
                  <div className="atlas-relation-buttons">
                    <button
                      type="button"
                      className="atlas-relation-button"
                      onClick={() => selectPalace(selectedNhiHop.palaceName)}
                    >
                      <strong>{selectedNhiHop.palaceName}</strong>
                      <small>{selectedNhiHop.chi}</small>
                    </button>
                  </div>
                </div>
              )}

              {selectedGiap.length > 0 && (
                <div className="atlas-relation-group is-giap">
                  <span className="atlas-relation-label">Giáp cung</span>
                  <div className="atlas-relation-buttons">
                    {selectedGiap.map((palace) => (
                      <button
                        key={palace.palaceName}
                        type="button"
                        className="atlas-relation-button"
                        onClick={() => selectPalace(palace.palaceName)}
                      >
                        <strong>{palace.palaceName}</strong>
                        <small>{palace.chi}</small>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </section>

          <section className="atlas-inspector-section">
            <h4>
              Chính tinh
              <small>{selectedMainStars.length > 0 ? selectedMainStars.length : 'VCD'}</small>
            </h4>
            {selectedMainStars.length > 0 ? (
              <div className="atlas-inspector-stars">
                {selectedMainStars.map((star) => renderInspectorStar(star, true, selectedIsBorrowed))}
              </div>
            ) : (
              <p className="atlas-inspector-empty">Vô chính diệu — không có chính tinh tọa thủ tại cung này.</p>
            )}
            {selectedIsBorrowed && selectedPalace.borrowedStars.length > 0 && (
              <p className="atlas-inspector-note">
                Sao mượn từ cung xung chiếu {selectedOpposite?.palaceName ?? ''} ({selectedOpposite?.chi ?? ''}).
              </p>
            )}
            {selectedIsBorrowed && selectedPalace.borrowedStars.length === 0 && (
              <p className="atlas-inspector-empty">Chưa có dữ liệu sao mượn cho cung này.</p>
            )}
          </section>

          <section className="atlas-inspector-section">
            <h4>
              Tứ Hóa tại cung
              <small>{selectedPalace.sihua.length}</small>
            </h4>
            {selectedPalace.sihua.length > 0 ? (
              <div className="atlas-inspector-sihua">
                {selectedPalace.sihua.map((trigger) => (
                  <span key={`${trigger.starName}-${trigger.type}`} className="atlas-inspector-sihua-item">
                    <strong>{trigger.starName}</strong>
                    {renderSihuaBadge(trigger.type)}
                    {trigger.fromYear && <small>bản mệnh</small>}
                  </span>
                ))}
              </div>
            ) : (
              <p className="atlas-inspector-empty">Không có Tứ Hóa bản mệnh tại cung này.</p>
            )}
          </section>

          <section className="atlas-inspector-section">
            <h4>
              Phụ tinh &amp; tạp diệu
              <small>{selectedAuxWithoutMarkers.length}</small>
            </h4>
            {selectedAuxWithoutMarkers.length > 0 ? (
              <div className="atlas-inspector-aux">
                {selectedAuxWithoutMarkers.map((star) => renderInspectorStar(star, false, false))}
              </div>
            ) : (
              <p className="atlas-inspector-empty">Không có phụ tinh tại cung này.</p>
            )}
            {selectedAuxStars.length > selectedAuxWithoutMarkers.length && (
              <p className="atlas-inspector-note">
                Chỉ dấu Tuần/Triệt đã được hiển thị ở nhãn trạng thái phía trên.
              </p>
            )}
          </section>

          <p className="atlas-inspector-disclaimer">
            Dữ liệu hiển thị trực tiếp từ engine an sao. Đây là bản đồ quan hệ, không phải kết luận luận giải.
          </p>
        </aside>
      </div>
    </section>
  );
};
