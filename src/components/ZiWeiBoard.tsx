import React, { useEffect, useState } from 'react';
import { flushSync } from 'react-dom';
import type {
  BirthInfo,
  InsightPayload,
  InsightRelatedItem,
  InsightStarSelection,
  InsightTermSelection,
  Palace,
  PalaceName,
  ZiweiChart,
} from '../core/types/ZiweiTypes';
import { PalaceCell } from './PalaceCell';
import { CenterPanel } from './CenterPanel';
import { PalaceList } from './PalaceList';
import { InsightDrawer } from './InsightDrawer';
import { ChartOverview } from './chart/ChartOverview';
import { ChartAtlas } from './chart/ChartAtlas';
import { ChartCosmos } from './chart/ChartCosmos';
import { ChartViewSwitcher } from './chart/ChartViewSwitcher';
import { ExportMenu } from './chart/ExportMenu';
import { getMainStarsLabel } from '../utils/chartUtils';
import { buildStarInsightPayload, buildTermInsightPayload } from '../data/InsightBuilder';
import {
  ChartPreferencesService,
  type ChartViewMode,
  type ChartZoom,
} from '../services/ChartPreferencesService';
import { Icon } from './ui/Icon';

const GRID_CELLS_ORDER = [
  /* R1 */ 5, 6, 7, 8,
  /* R2 */ 4, 'CENTER', 'CENTER', 9,
  /* R3 */ 3, 'CENTER', 'CENTER', 10,
  /* R4 */ 2, 1, 0, 11,
];



interface ZiWeiBoardProps {
  chart: ZiweiChart;
  birthInfo?: BirthInfo | null;
  onPalaceClick?: (palaceName: PalaceName) => void;
  onAnalyzePalace?: (palaceName: PalaceName) => void;
  activePalace?: PalaceName;
}

export const ZiWeiBoard: React.FC<ZiWeiBoardProps> = ({
  chart,
  birthInfo,
  onPalaceClick,
  onAnalyzePalace,
  activePalace,
}) => {
  const [initialPreferences] = useState(() => ChartPreferencesService.load());
  const [activeInsight, setActiveInsight] = useState<InsightPayload | null>(null);
  const [viewMode, setViewMode] = useState<ChartViewMode>(initialPreferences.viewMode);
  const [showAuxStars, setShowAuxStars] = useState(initialPreferences.showAuxStars);
  const [showAdvancedTime, setShowAdvancedTime] = useState(initialPreferences.showAdvancedTime);
  const [denseMode, setDenseMode] = useState(initialPreferences.denseMode);
  const [zoom, setZoom] = useState<ChartZoom>(initialPreferences.zoom);
  const [isExpanded, setIsExpanded] = useState(false);

  useEffect(() => {
    ChartPreferencesService.update({
      viewMode,
      showAuxStars,
      showAdvancedTime,
      denseMode,
      zoom,
    });
  }, [viewMode, showAuxStars, showAdvancedTime, denseMode, zoom]);

  useEffect(() => {
    if (!isExpanded) {
      return;
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsExpanded(false);
      }
    };
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isExpanded]);

  if (!chart || !chart.palaces) {
    return <div className="loading-inline mx-auto">Đang tải mệnh bàn...</div>;
  }

  const activePalaceData = activePalace
    ? chart.palaces.find((palace) => palace.palaceName === activePalace)
    : undefined;

  const handleStarClick = (selection: InsightStarSelection) => {
    setActiveInsight(buildStarInsightPayload(chart, selection));
  };

  const handleGlossaryClick = (selection: InsightTermSelection) => {
    setActiveInsight(buildTermInsightPayload(chart, selection));
  };

  const handleRelatedInsightClick = (item: InsightRelatedItem) => {
    if (item.kind === 'star') {
      handleStarClick({ name: item.name });
      return;
    }
    handleGlossaryClick({ name: item.name });
  };

  const handleOpenPalaceInsight = (palace: Palace) => {
    handleGlossaryClick({
      name: palace.palaceName,
      palaceName: palace.palaceName,
      chi: palace.chi,
    });
  };

  const handleOpenAllPalaces = () => {
    if (activePalace) {
      onPalaceClick?.(activePalace);
    }
    setViewMode('list');
  };

  const handleZoom = (nextZoom: ChartZoom) => setZoom(nextZoom);

  const handleViewModeChange = (nextMode: ChartViewMode) => {
    if (nextMode === viewMode) {
      return;
    }

    const prefersReducedMotion = typeof window.matchMedia === 'function'
      && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (typeof document.startViewTransition !== 'function' || prefersReducedMotion) {
      setViewMode(nextMode);
      return;
    }

    // Progressive enhancement: trình duyệt hỗ trợ View Transitions sẽ chuyển
    // cảnh mượt giữa các cách nhìn; trình duyệt cũ dùng chuyển đổi trực tiếp.
    const transition = document.startViewTransition(() => {
      flushSync(() => setViewMode(nextMode));
    });
    transition.finished.catch(() => {
      // Bỏ qua lỗi transition nếu người dùng chuyển view liên tục.
    });
  };

  return (
    <div className={`ziwei-board-wrapper ${viewMode === 'atlas' ? 'is-atlas' : ''} ${viewMode === 'cosmos' ? 'is-cosmos' : ''}`}>
      <div className="chart-toolbar">
        <ChartViewSwitcher value={viewMode} onChange={handleViewModeChange} />

        <div className="chart-toolbar-actions">
          {viewMode !== 'overview' && (
            <button
              type="button"
              className={`btn btn-secondary btn-sm ${showAuxStars ? 'is-toggled' : ''}`}
              onClick={() => setShowAuxStars((value) => !value)}
              aria-pressed={showAuxStars}
            >
              <Icon name={showAuxStars ? 'eye-off' : 'eye'} size={15} />
              Phụ tinh
            </button>
          )}

          {viewMode === 'board' && (
            <>
              <button
                type="button"
                className={`btn btn-secondary btn-sm ${denseMode ? 'is-toggled' : ''}`}
                onClick={() => setDenseMode((value) => !value)}
                aria-pressed={denseMode}
                title="Giảm khoảng đệm để xem gọn hơn"
              >
                <Icon name="sliders" size={15} />
                Gọn
              </button>

              <div className="chart-zoom-control segmented" role="group" aria-label="Thu phóng bàn 4×4">
                {(['80', '100', '125'] as ChartZoom[]).map((value) => (
                  <button
                    key={value}
                    type="button"
                    className={`segment ${zoom === value ? 'is-active' : ''}`}
                    onClick={() => handleZoom(value)}
                    aria-pressed={zoom === value}
                  >
                    {value}%
                  </button>
                ))}
              </div>

              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setIsExpanded((value) => !value)}
                aria-pressed={isExpanded}
              >
                <Icon name={isExpanded ? 'minimize' : 'maximize'} size={15} />
                {isExpanded ? 'Thoát toàn màn hình' : 'Toàn màn hình'}
              </button>
            </>
          )}

          <ExportMenu chart={chart} birthInfo={birthInfo} />
        </div>
      </div>

      {activePalaceData && (viewMode === 'list' || viewMode === 'board') && (
        <div className="focus-bar" role="status">
          <div className="focus-bar-info">
            <span className="eyebrow">Đang xem</span>
            <strong>Cung {activePalaceData.palaceName}</strong>
            <span className="focus-bar-stars">{getMainStarsLabel(activePalaceData)}</span>
          </div>
          <div className="focus-bar-actions">
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => handleOpenPalaceInsight(activePalaceData)}
            >
              <Icon name="info" size={15} />
              Chi tiết cung
            </button>
            {onAnalyzePalace && (
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => onAnalyzePalace(activePalaceData.palaceName)}
              >
                <Icon name="sparkles" size={15} />
                Luận giải cung này
              </button>
            )}
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => onPalaceClick?.(activePalaceData.palaceName)}
            >
              Trở về toàn bộ
            </button>
          </div>
        </div>
      )}

      {viewMode === 'overview' && (
        <ChartOverview
          chart={chart}
          onOpenAllPalaces={handleOpenAllPalaces}
          onOpenPalace={handleOpenPalaceInsight}
        />
      )}

      {viewMode === 'list' && (
        <PalaceList
          chart={chart}
          activePalace={activePalace}
          showAuxStars={showAuxStars}
          onSelectPalace={(palaceName) => onPalaceClick?.(palaceName)}
          onOpenInsight={handleOpenPalaceInsight}
        />
      )}

      {viewMode === 'atlas' && (
        <ChartAtlas
          chart={chart}
          activePalace={activePalace}
          showAuxStars={showAuxStars}
          onSelectPalace={(palaceName) => onPalaceClick?.(palaceName)}
          onOpenInsight={handleOpenPalaceInsight}
          onAnalyzePalace={onAnalyzePalace}
          onStarClick={handleStarClick}
        />
      )}

      {viewMode === 'cosmos' && (
        <ChartCosmos
          chart={chart}
          activePalace={activePalace}
          showAuxStars={showAuxStars}
          onSelectPalace={(palaceName) => onPalaceClick?.(palaceName)}
          onOpenInsight={handleOpenPalaceInsight}
          onAnalyzePalace={onAnalyzePalace}
          onStarClick={handleStarClick}
        />
      )}

      {viewMode === 'board' && (
        <div
          className={`chart-board-stage ${isExpanded ? 'is-expanded' : ''} ${denseMode ? 'is-dense' : ''}`}
        >
          {isExpanded && (
            <div className="chart-expanded-bar">
              <div>
                <p className="eyebrow">Bàn 4×4</p>
                <strong>Mệnh bàn Tử Vi</strong>
              </div>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setIsExpanded(false)}
              >
                <Icon name="minimize" size={15} />
                Đóng toàn màn hình
              </button>
            </div>
          )}

          <div className="ziwei-scroll-container">
            <div
              className="ziwei-grid"
              style={{ zoom: Number(zoom) / 100 } as React.CSSProperties}
            >
              {GRID_CELLS_ORDER.map((item, index) => {
                if (item === 'CENTER') {
                  if (index === 5) {
                    return (
                      <CenterPanel
                        key="center"
                        chart={chart}
                        showAdvancedTime={showAdvancedTime}
                        onGlossaryClick={handleGlossaryClick}
                        onStarClick={handleStarClick}
                      />
                    );
                  }
                  return null;
                }

                const chiIndex = item as number;
                const palace = chart.palaces[chiIndex];
                if (!palace) return null;

                return (
                  <PalaceCell
                    key={`palace-${chiIndex}`}
                    palace={palace}
                    isActive={activePalace === palace.palaceName}
                    isDimmed={Boolean(activePalace) && activePalace !== palace.palaceName}
                    showAuxStars={showAuxStars}
                    onClick={() => onPalaceClick?.(palace.palaceName)}
                    onStarClick={handleStarClick}
                    onGlossaryClick={handleGlossaryClick}
                  />
                );
              })}
            </div>
          </div>
        </div>
      )}

      {viewMode === 'board' && (
        <p className="board-hint board-hint-bottom">
          Chọn tên cung để làm nổi bật, biểu tượng thông tin để xem chi tiết. Bật “Phụ tinh” khi cần xem đầy đủ.
        </p>
      )}

      <InsightDrawer
        insight={activeInsight}
        onClose={() => setActiveInsight(null)}
        onSelectRelated={handleRelatedInsightClick}
        onAnalyzePalace={onAnalyzePalace}
      />
    </div>
  );
};
