import React from 'react';
import type { Palace, PalaceName, ZiweiChart } from '../core/types/ZiweiTypes';
import { PALACE_NAMES_ORDER } from '../core/types/ZiweiTypes';
import { getNguHanhClass } from './PalaceCell';

interface PalaceListProps {
  chart: ZiweiChart;
  activePalace?: PalaceName;
  onSelectPalace: (palaceName: PalaceName) => void;
  onOpenInsight: (palace: Palace) => void;
}

export const PalaceList: React.FC<PalaceListProps> = ({
  chart,
  activePalace,
  onSelectPalace,
  onOpenInsight,
}) => {
  const orderedPalaces = PALACE_NAMES_ORDER
    .map((name) => chart.palaces.find((palace) => palace.palaceName === name))
    .filter((palace): palace is Palace => Boolean(palace));

  return (
    <ul className="palace-list" aria-label="Danh sách 12 cung">
      {orderedPalaces.map((palace) => {
        const isActive = activePalace === palace.palaceName;
        const stars = palace.mainStars.length > 0 ? palace.mainStars : palace.borrowedStars;
        const isBorrowed = palace.mainStars.length === 0 && palace.borrowedStars.length > 0;

        return (
          <li key={palace.palaceName} className={`palace-list-item ${isActive ? 'is-active' : ''}`}>
            <button
              type="button"
              className="palace-list-select"
              onClick={() => onSelectPalace(palace.palaceName)}
              aria-pressed={isActive}
              aria-label={`Chọn cung ${palace.palaceName}`}
            >
              <span className="palace-list-head">
                <span className="palace-list-name">{palace.palaceName}</span>
                {palace.isThanPalace && <span className="palace-mini-badge is-than">Thân</span>}
                {palace.hasTuanKhong && <span className="palace-mini-badge">Tuần</span>}
                {palace.hasTrietKhong && <span className="palace-mini-badge">Triệt</span>}
              </span>
              <span className="palace-list-meta block">
                {palace.can}.{palace.chi} · Đại hạn {palace.daiHan} · {palace.trangSinh}
              </span>
              <span className="palace-list-stars">
                {stars.length > 0 ? (
                  stars.map((star, index) => (
                    <span key={`${star.name}-${index}`} className={getNguHanhClass(star.nguHanh)}>
                      {star.name}
                      {star.sihua ? ` [${star.sihua}]` : ''}
                      {isBorrowed ? ' (chiếu)' : ''}
                    </span>
                  ))
                ) : (
                  <span className="palace-empty">Vô chính diệu</span>
                )}
              </span>
            </button>

            <div className="palace-list-actions">
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => onOpenInsight(palace)}
              >
                Chi tiết
              </button>
            </div>
          </li>
        );
      })}
    </ul>
  );
};
