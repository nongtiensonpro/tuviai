import React, { useEffect, useMemo, useRef, useState } from 'react';
import type {
  InsightStarSelection,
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
import { CosmosCanvas } from './cosmos/CosmosCanvas';
import { COSMOS_SIHUA_COLORS, buildCosmosSky } from './cosmos/cosmosModel';

interface ChartCosmosProps {
  chart: ZiweiChart;
  activePalace?: PalaceName;
  showAuxStars?: boolean;
  onSelectPalace?: (palaceName: PalaceName) => void;
  onOpenInsight?: (palace: Palace) => void;
  onAnalyzePalace?: (palaceName: PalaceName) => void;
  onStarClick?: (selection: InsightStarSelection) => void;
}

const PALACE_POEMS: Record<PalaceName, string> = {
  Mệnh: 'Ngọn sao biết cách tự sáng giữa bầu trời của riêng mình.',
  'Phụ Mẫu': 'Những vì sao đầu tiên dạy ta cách nhìn lên.',
  'Phúc Đức': 'Ánh sáng dịu nhất thường đến từ nơi sâu lặng.',
  'Điền Trạch': 'Có một chòm sao luôn giữ hơi ấm của nhà.',
  'Quan Lộc': 'Những vì sao kiên trì kẻ đường dài cho ước mơ.',
  'Nô Bộc': 'Không một chòm sao nào sáng được một mình.',
  'Thiên Di': 'Chân trời rộng hơn khi ta dám bước ra ngoài.',
  'Tật Ách': 'Dù sao mờ, bầu trời vẫn chờ một đêm sáng lại.',
  'Tài Bạch': 'Ánh sao đong đầy những điều ta trân trọng.',
  'Tử Tức': 'Mầm sáng mới nối tiếp chuyện cũ của trời đêm.',
  'Phu Thê': 'Hai vì sao gần nhau làm nên một chòm sáng.',
  'Huynh Đệ': 'Những vệt sáng cùng hướng không bao giờ lạc nhau.',
};

interface SihuaRibbonItem {
  starName: string;
  type: SihuaType;
  palaceName: PalaceName;
  chi: TwoelveChi;
}

function getPrefersReducedMotion(): boolean {
  return typeof window !== 'undefined'
    && typeof window.matchMedia === 'function'
    && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export const ChartCosmos: React.FC<ChartCosmosProps> = ({
  chart,
  activePalace,
  showAuxStars = false,
  onSelectPalace,
  onOpenInsight,
  onAnalyzePalace,
  onStarClick,
}) => {
  const model = useMemo(() => buildCosmosSky(chart, showAuxStars), [chart, showAuxStars]);
  const [reducedMotion] = useState(getPrefersReducedMotion);
  const [playing, setPlaying] = useState(() => !getPrefersReducedMotion());
  const [meteorsEnabled, setMeteorsEnabled] = useState(() => !getPrefersReducedMotion());
  const [isExpanded, setIsExpanded] = useState(false);
  const [previewName, setPreviewName] = useState<PalaceName | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const nodeRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const pointerRef = useRef({ x: 0, y: 0 });

  const orderedPalaces = chart.palaces.slice().sort((left, right) => left.chiIndex - right.chiIndex);
  const initialName: PalaceName = activePalace
    ?? orderedPalaces.find((palace) => palace.palaceName === 'Mệnh')?.palaceName
    ?? orderedPalaces[0]?.palaceName
    ?? 'Mệnh';
  const [selectedName, setSelectedName] = useState<PalaceName>(initialName);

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
    const handleFullscreenChange = () => {
      setIsExpanded(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', handleFullscreenChange);
  }, []);

  useEffect(() => {
    if (!isExpanded) {
      return;
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsExpanded(false);
      }
    };
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', handleEscape);
    };
  }, [isExpanded]);

  const selectedPalace = chart.palaces.find((palace) => palace.palaceName === selectedName)
    ?? chart.palaces.find((palace) => palace.palaceName === 'Mệnh')
    ?? chart.palaces[0];

  if (!selectedPalace) {
    return <div className="loading-inline mx-auto">Không có dữ liệu bầu trời.</div>;
  }

  const selectedElement = getChiNguHanh(selectedPalace.chi);
  const selectedMainStars = selectedPalace.mainStars.length > 0
    ? selectedPalace.mainStars
    : selectedPalace.borrowedStars;
  const selectedIsBorrowed = selectedPalace.mainStars.length === 0 && selectedPalace.borrowedStars.length > 0;
  const selectedAuxStars = getPalaceAuxStars(selectedPalace);
  const selectedStatuses = getPalaceStatusLabels(selectedPalace);
  const selectedOpposite = chart.palaces[(selectedPalace.chiIndex + 6) % 12];
  const selectedTamHop = [4, 8]
    .map((offset) => chart.palaces[(selectedPalace.chiIndex + offset) % 12])
    .filter((palace): palace is Palace => Boolean(palace));
  const totalMainStars = chart.palaces.reduce((total, palace) => total + palace.mainStars.length, 0);
  const totalAuxStars = chart.palaces.reduce((total, palace) => total + getPalaceAuxStars(palace).length, 0);
  const totalStars = totalMainStars + totalAuxStars;

  const sihuaRibbon: SihuaRibbonItem[] = chart.palaces.flatMap((palace) =>
    palace.sihua.map((trigger) => ({
      starName: trigger.starName,
      type: trigger.type,
      palaceName: palace.palaceName,
      chi: palace.chi,
    })),
  );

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
    const nextPalace = chart.palaces[(currentPalace.chiIndex + direction + 12) % 12];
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

  const handlePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (reducedMotion) {
      return;
    }
    const rect = event.currentTarget.getBoundingClientRect();
    pointerRef.current = {
      x: ((event.clientX - rect.left) / Math.max(1, rect.width) - 0.5) * 2,
      y: ((event.clientY - rect.top) / Math.max(1, rect.height) - 0.5) * 2,
    };
  };

  const toggleFullscreen = () => {
    const stage = stageRef.current;
    if (!stage) {
      return;
    }

    if (document.fullscreenElement) {
      void document.exitFullscreen?.();
      return;
    }

    if (typeof stage.requestFullscreen === 'function') {
      try {
        void stage.requestFullscreen().catch(() => {
          setIsExpanded((value) => !value);
        });
      } catch {
        setIsExpanded((value) => !value);
      }
      return;
    }

    setIsExpanded((value) => !value);
  };

  const renderStarChip = (star: Star, isMainStar: boolean, borrowed = false) => {
    const content = (
      <>
        <span>{star.name}</span>
        {star.brightness && <small>{getBrightnessText(star.brightness)}</small>}
        {star.sihua && (
          <span className="cosmos-star-sihua" style={{ background: COSMOS_SIHUA_COLORS[star.sihua] }}>
            {star.sihua}
          </span>
        )}
        {borrowed && <small>mượn</small>}
      </>
    );
    const className = `cosmos-star-chip ${getNguHanhClass(star.nguHanh)}`;

    if (!onStarClick) {
      return <span key={`${star.name}-${isMainStar ? 'main' : 'aux'}-${borrowed ? 'borrowed' : 'direct'}`} className={className}>{content}</span>;
    }

    return (
      <button
        key={`${star.name}-${isMainStar ? 'main' : 'aux'}-${borrowed ? 'borrowed' : 'direct'}`}
        type="button"
        className={className}
        onClick={() => onStarClick({
          name: star.name,
          palaceName: selectedPalace.palaceName,
          chi: selectedPalace.chi,
          isMainStar,
          isBorrowed: borrowed,
        })}
        title={`Tra cứu ${star.name}`}
      >
        {content}
      </button>
    );
  };

  return (
    <section className="chart-cosmos" aria-label="Dạ Tinh Đồ — bầu trời nghệ thuật của lá số">
      <div
        ref={stageRef}
        className={`cosmos-stage ${isExpanded ? 'is-expanded' : ''}`}
        onPointerMove={handlePointerMove}
        onPointerLeave={() => {
          pointerRef.current = { x: 0, y: 0 };
        }}
      >
        <CosmosCanvas
          model={model}
          selectedName={selectedPalace.palaceName}
          previewName={previewName}
          playing={playing}
          meteorsEnabled={meteorsEnabled}
          reducedMotion={reducedMotion}
          pointerRef={pointerRef}
        />
        <div className="cosmos-vignette" aria-hidden="true" />

        <header className="cosmos-topbar">
          <div className="cosmos-heading">
            <p className="eyebrow">Dạ Tinh Đồ</p>
            <h3>Bầu trời của riêng bạn</h3>
            <p>12 chòm sao · {totalStars} tinh đẩu · một vũ trụ không lặp lại</p>
          </div>
          <div className="cosmos-controls" aria-label="Điều khiển bầu trời">
            <button
              type="button"
              className={`cosmos-control ${playing ? 'is-active' : ''}`}
              onClick={() => setPlaying((value) => !value)}
              aria-pressed={playing}
              disabled={reducedMotion}
              title={reducedMotion ? 'Đang tôn trọng chế độ giảm chuyển động' : 'Bật/tắt hiệu ứng sao lấp lánh'}
            >
              <Icon name={playing ? 'eye' : 'eye-off'} size={15} />
              {playing ? 'Tạm dừng' : 'Chuyển động'}
            </button>
            <button
              type="button"
              className={`cosmos-control ${meteorsEnabled ? 'is-active' : ''}`}
              onClick={() => setMeteorsEnabled((value) => !value)}
              aria-pressed={meteorsEnabled}
              disabled={reducedMotion}
              title="Bật/tắt sao băng"
            >
              <Icon name="sparkles" size={15} />
              Sao băng
            </button>
            <button
              type="button"
              className="cosmos-control"
              onClick={toggleFullscreen}
              aria-pressed={isExpanded}
              title="Xem toàn màn hình"
            >
              <Icon name={isExpanded ? 'minimize' : 'maximize'} size={15} />
              {isExpanded ? 'Thu nhỏ' : 'Toàn màn hình'}
            </button>
          </div>
        </header>

        <div className="cosmos-heart" aria-hidden="true">
          <span>Dạ Tinh Đồ</span>
          <strong>{selectedPalace.palaceName}</strong>
          <small>{selectedPalace.can} {selectedPalace.chi} · {selectedElement}</small>
        </div>

        {model.constellations.map((constellation) => {
          const palace = constellation.palace;
          const isSelected = palace.palaceName === selectedPalace.palaceName;
          const mainStars = palace.mainStars.length > 0 ? palace.mainStars : palace.borrowedStars;

          return (
            <button
              key={palace.palaceName}
              ref={(element) => {
                nodeRefs.current[palace.palaceName] = element;
              }}
              type="button"
              className={`cosmos-node ${isSelected ? 'is-selected' : ''}`}
              style={{ left: `${constellation.x * 100}%`, top: `${constellation.y * 100}%` }}
              aria-pressed={isSelected}
              aria-label={`Chòm ${palace.palaceName}, ${mainStars.map((star) => star.name).join(', ') || 'vô chính diệu'}`}
              onMouseEnter={() => setPreviewName(palace.palaceName)}
              onMouseLeave={() => setPreviewName(null)}
              onFocus={() => setPreviewName(palace.palaceName)}
              onBlur={() => setPreviewName(null)}
              onClick={() => selectPalace(palace.palaceName)}
              onKeyDown={(event) => handleNodeKeyDown(event, palace)}
            >
              <span className="cosmos-node-halo" aria-hidden="true" />
              <span className="cosmos-node-label">
                <span className="cosmos-node-chi">{palace.chi}</span>
                <strong className="cosmos-node-name">{palace.palaceName}</strong>
              </span>
              <span className="cosmos-node-tooltip">
                {mainStars.length > 0
                  ? mainStars.map((star) => star.name).join(' · ')
                  : 'Vô chính diệu'}
                <small>Đại hạn {palace.daiHan}{palace.trangSinh ? ` · ${palace.trangSinh}` : ''}</small>
              </span>
            </button>
          );
        })}

        <div className="cosmos-bottom">
          {sihuaRibbon.length > 0 && (
            <div className="cosmos-sihua-ribbon" aria-label="Dải sao băng Tứ Hóa">
              {sihuaRibbon.map((record) => (
                <button
                  key={`${record.starName}-${record.type}`}
                  type="button"
                  className="cosmos-sihua-pill"
                  onClick={() => selectPalace(record.palaceName)}
                  title={`Hóa ${record.type} tại ${record.palaceName} (${record.chi})`}
                >
                  <span className="cosmos-sihua-dot" style={{ background: COSMOS_SIHUA_COLORS[record.type] }} />
                  <strong>{record.starName}</strong>
                  <small>Hóa {record.type} · {record.palaceName}</small>
                </button>
              ))}
            </div>
          )}

          <aside className="cosmos-inspector" aria-label={`Hồ sơ chòm ${selectedPalace.palaceName}`}>
            <div className="cosmos-inspector-main">
              <p className="eyebrow">Chòm đang chọn</p>
              <h3>{selectedPalace.palaceName}</h3>
              <p className="cosmos-meta">
                {selectedPalace.can} {selectedPalace.chi} · <span className={getNguHanhClass(selectedElement)}>{selectedElement}</span>
                {selectedPalace.trangSinh ? ` · ${selectedPalace.trangSinh}` : ''}
              </p>
              <div className="cosmos-main-stars">
                {selectedMainStars.length > 0
                  ? selectedMainStars.map((star) => renderStarChip(star, true, selectedIsBorrowed))
                  : <span className="cosmos-empty">Vô chính diệu</span>}
              </div>
              <p className="cosmos-poem">“{PALACE_POEMS[selectedPalace.palaceName]}”</p>
            </div>

            <div className="cosmos-inspector-side">
              <div className="cosmos-facts">
                <span><strong>{selectedPalace.daiHan}</strong> Đại hạn</span>
                <span><strong>{selectedAuxStars.length}</strong> sao phụ</span>
                {selectedStatuses.map((status) => <span key={status}>{status}</span>)}
              </div>
              <div className="cosmos-actions">
                {onOpenInsight && (
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => onOpenInsight(selectedPalace)}
                  >
                    <Icon name="info" size={15} />
                    Chi tiết
                  </button>
                )}
                {onAnalyzePalace && (
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => onAnalyzePalace(selectedPalace.palaceName)}
                  >
                    <Icon name="sparkles" size={15} />
                    Luận giải
                  </button>
                )}
              </div>
            </div>

            <details className="cosmos-details">
              <summary>Mở toàn bộ tinh đẩu của chòm này</summary>
              <div className="cosmos-details-body">
                <section>
                  <h4>Tứ Hóa tại chòm</h4>
                  {selectedPalace.sihua.length > 0 ? (
                    <div className="cosmos-detail-chips">
                      {selectedPalace.sihua.map((trigger) => (
                        <span key={`${trigger.starName}-${trigger.type}`} className="cosmos-detail-chip">
                          {trigger.starName}
                          <span
                            className="cosmos-star-sihua"
                            style={{ background: COSMOS_SIHUA_COLORS[trigger.type] }}
                          >
                            {trigger.type}
                          </span>
                        </span>
                      ))}
                    </div>
                  ) : (
                    <p className="cosmos-empty">Không có Tứ Hóa bản mệnh tại chòm này.</p>
                  )}
                </section>

                <section>
                  <h4>Phụ tinh &amp; tạp diệu <small>{selectedAuxStars.length}</small></h4>
                  {selectedAuxStars.length > 0 ? (
                    <div className="cosmos-detail-chips">
                      {selectedAuxStars.map((star) => renderStarChip(star, false))}
                    </div>
                  ) : (
                    <p className="cosmos-empty">Không có phụ tinh tại chòm này.</p>
                  )}
                </section>

                <section>
                  <h4>Quan hệ trên bầu trời</h4>
                  <p className="cosmos-relations">
                    Tam hợp: {selectedTamHop.map((palace) => palace.palaceName).join(' · ') || '—'}<br />
                    Xung chiếu: {selectedOpposite?.palaceName ?? '—'}{selectedOpposite ? ` (${selectedOpposite.chi})` : ''}<br />
                    Tràng Sinh: {selectedPalace.trangSinh || '—'} · Đại hạn: {selectedPalace.daiHan}
                    {selectedPalace.tieuHan ? ` · Tiểu hạn: ${selectedPalace.tieuHan}` : ''}
                  </p>
                </section>
              </div>
            </details>
          </aside>

          <p className="cosmos-art-note">
            Một bầu trời được dệt từ lá số của bạn. Di chuột để cảm nhận thị sai, chọn một chòm để đọc hồ sơ.
          </p>
        </div>
      </div>
    </section>
  );
};
