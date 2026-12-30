import React from 'react';
import type { Palace, PalaceName, ZiweiChart } from '../core/types/ZiweiTypes';
import { PALACE_NAMES_ORDER } from '../core/types/ZiweiTypes';
import { PalaceCard } from './chart/PalaceCard';

interface PalaceListProps {
  chart: ZiweiChart;
  activePalace?: PalaceName;
  showAuxStars?: boolean;
  onSelectPalace: (palaceName: PalaceName) => void;
  onOpenInsight: (palace: Palace) => void;
}

export const PalaceList: React.FC<PalaceListProps> = ({
  chart,
  activePalace,
  showAuxStars = false,
  onSelectPalace,
  onOpenInsight,
}) => {
  const orderedPalaces = PALACE_NAMES_ORDER
    .map((name) => chart.palaces.find((palace) => palace.palaceName === name))
    .filter((palace): palace is Palace => Boolean(palace));

  return (
    <ul className="palace-list" aria-label="Danh sách 12 cung">
      {orderedPalaces.map((palace) => (
        <PalaceCard
          key={palace.palaceName}
          palace={palace}
          isActive={activePalace === palace.palaceName}
          isDimmed={Boolean(activePalace) && activePalace !== palace.palaceName}
          showAuxStars={showAuxStars}
          onSelect={onSelectPalace}
          onOpenInsight={onOpenInsight}
        />
      ))}
    </ul>
  );
};
