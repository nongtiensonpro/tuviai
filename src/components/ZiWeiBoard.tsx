import React, { useState } from 'react';
import type {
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
import { buildStarInsightPayload, buildTermInsightPayload } from '../data/InsightBuilder';

const GRID_CELLS_ORDER = [
  /* R1 */ 5, 6, 7, 8,
  /* R2 */ 4, 'CENTER', 'CENTER', 9,
  /* R3 */ 3, 'CENTER', 'CENTER', 10,
  /* R4 */ 2, 1, 0, 11,
];

interface ZiWeiBoardProps {
  chart: ZiweiChart;
  onPalaceClick?: (palaceName: PalaceName) => void;
  onAnalyzePalace?: (palaceName: PalaceName) => void;
  activePalace?: PalaceName;
}

export const ZiWeiBoard: React.FC<ZiWeiBoardProps> = ({
  chart,
  onPalaceClick,
  onAnalyzePalace,
  activePalace,
}) => {
  const [activeInsight, setActiveInsight] = useState<InsightPayload | null>(null);
  const [viewMode, setViewMode] = useState<'list' | 'board'>('list');

  if (!chart || !chart.palaces) {
    return <div className="loading-inline mx-auto">Đang tải mệnh bàn...</div>;
  }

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

  return (
    <div className="ziwei-board-wrapper">
      <div className="mb-3 flex flex-col items-center gap-3 md:flex-row md:justify-between">
        <p className="board-hint md:mb-0 md:text-left">
          Chạm vào tên sao để xem ý nghĩa. Chọn cung để xem chi tiết hoặc luận giải.
        </p>

        <div className="segmented board-view-toggle max-w-[260px]" role="group" aria-label="Kiểu hiển thị mệnh bàn">
          <button
            type="button"
            className={`segment ${viewMode === 'list' ? 'is-active' : ''}`}
            onClick={() => setViewMode('list')}
            aria-pressed={viewMode === 'list'}
          >
            Danh sách
          </button>
          <button
            type="button"
            className={`segment ${viewMode === 'board' ? 'is-active' : ''}`}
            onClick={() => setViewMode('board')}
            aria-pressed={viewMode === 'board'}
          >
            Bàn 4×4
          </button>
        </div>
      </div>

      <div className={viewMode === 'list' ? 'block md:hidden' : 'hidden'}>
        <PalaceList
          chart={chart}
          activePalace={activePalace}
          onSelectPalace={(palaceName) => onPalaceClick?.(palaceName)}
          onOpenInsight={handleOpenPalaceInsight}
        />
      </div>

      <div className={`ziwei-scroll-container ${viewMode === 'board' ? 'block' : 'hidden md:block'}`}>
        <div className="ziwei-grid">
          {GRID_CELLS_ORDER.map((item, index) => {
            if (item === 'CENTER') {
              if (index === 5) {
                return (
                  <CenterPanel
                    key="center"
                    chart={chart}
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
                onClick={() => onPalaceClick?.(palace.palaceName)}
                onStarClick={handleStarClick}
                onGlossaryClick={handleGlossaryClick}
              />
            );
          })}
        </div>
      </div>

      <InsightDrawer
        insight={activeInsight}
        onClose={() => setActiveInsight(null)}
        onSelectRelated={handleRelatedInsightClick}
        onAnalyzePalace={onAnalyzePalace}
      />
    </div>
  );
};
