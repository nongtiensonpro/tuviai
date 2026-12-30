import React, { useEffect, useState } from 'react';
import type { Palace, PalaceName } from '../../core/types/ZiweiTypes';
import { getMainStarsLabel, getPalaceAuxStars, getPalaceStatusLabels } from '../../utils/chartUtils';
import { getNguHanhClass } from '../PalaceCell';

interface PalaceCardProps {
  palace: Palace;
  isActive?: boolean;
  isDimmed?: boolean;
  showAuxStars?: boolean;
  onSelect: (palaceName: PalaceName) => void;
  onOpenInsight: (palace: Palace) => void;
}

export const PalaceCard: React.FC<PalaceCardProps> = ({
  palace,
  isActive,
  isDimmed,
  showAuxStars = false,
  onSelect,
  onOpenInsight,
}) => {
  const [auxOpen, setAuxOpen] = useState(showAuxStars);
  const mainStars = palace.mainStars.length > 0 ? palace.mainStars : palace.borrowedStars;
  const isBorrowed = palace.mainStars.length === 0 && palace.borrowedStars.length > 0;
  const statusLabels = getPalaceStatusLabels(palace);
  const auxStars = getPalaceAuxStars(palace);

  useEffect(() => {
    setAuxOpen(showAuxStars);
  }, [showAuxStars]);

  return (
    <li className={`palace-list-item ${isActive ? 'is-active' : ''} ${isDimmed ? 'is-dimmed' : ''}`}>
      <button
        type="button"
        className="palace-list-select"
        onClick={() => onSelect(palace.palaceName)}
        aria-pressed={isActive}
        aria-label={`Chọn cung ${palace.palaceName}`}
      >
        <span className="palace-list-head">
          <span className="palace-list-name">{palace.palaceName}</span>
          {statusLabels.map((label) => (
            <span
              key={label}
              className={`palace-mini-badge ${label === 'Thân' ? 'is-than' : ''}`}
            >
              {label}
            </span>
          ))}
        </span>
        <span className="palace-list-meta block">
          {palace.can}.{palace.chi} · Đại hạn {palace.daiHan} · {palace.trangSinh}
        </span>
        <span className="palace-list-stars">
          {mainStars.length > 0 ? (
            mainStars.map((star, index) => (
              <span key={`${star.name}-${index}`} className={getNguHanhClass(star.nguHanh)}>
                {star.name}
                {star.sihua ? ` [${star.sihua}]` : ''}
                {isBorrowed ? ' (chiếu)' : ''}
              </span>
            ))
          ) : (
            <span className="palace-empty">{getMainStarsLabel(palace)}</span>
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

      {auxStars.length > 0 && (
        <div className="palace-card-aux-wrap">
          <button
            type="button"
            className="palace-aux-toggle"
            onClick={() => setAuxOpen((value) => !value)}
            aria-expanded={auxOpen}
          >
            {auxOpen ? 'Ẩn phụ tinh' : `+${auxStars.length} phụ tinh`}
          </button>
          {auxOpen && (
            <div className="palace-card-aux">
              {auxStars.map((star, index) => (
                <span key={`${star.name}-${index}`} className={getNguHanhClass(star.nguHanh)}>
                  {star.name}
                  {star.sihua ? ` [${star.sihua}]` : ''}
                </span>
              ))}
            </div>
          )}
        </div>
      )}
    </li>
  );
};
