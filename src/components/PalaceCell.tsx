/**
 * PalaceCell.tsx — Ô cung Tử Vi trên bàn 4×4.
 * Mặc định chỉ hiển thị chính tinh + trạng thái quan trọng; phụ tinh mở theo tuỳ chọn.
 */
import React from 'react';
import type { InsightStarSelection, InsightTermSelection, Palace } from '../core/types/ZiweiTypes';
import { getGlossaryDescription } from '../data/GlossaryDescriptions';
import { getStarDescription } from '../data/StarDescriptions';
import { Icon } from './ui/Icon';

const BAD_STARS = [
  'Kình Dương', 'Đà La', 'Hỏa Tinh', 'Linh Tinh', 'Địa Không', 'Địa Kiếp',
  'Thiên Khốc', 'Thiên Hư', 'Tang Môn', 'Bạch Hổ', 'Điếu Khách', 'Tuế Phá',
  'Thiên Hình', 'Thiên Diêu', 'Phá Toái', 'Cô Thần', 'Quả Tú', 'Đẩu Quân',
  'Âm Sát', 'Kiếp Sát', 'Đại Hao', 'Tiểu Hao', 'Tử Phù', 'Quan Phù', 'Quan Phủ',
  'Trực Phù', 'Tai Sát', 'Thiên Sát', 'Đại Sát', 'Lưu Hà', 'Phi Liêm', 'Bệnh Phù',
  'Hóa Kỵ', 'Mộc Dục', 'Suy', 'Bệnh', 'Tử', 'Mộ', 'Tuyệt', 'Thai',
];

export function getNguHanhClass(nguHanh: string): string {
  switch (nguHanh) {
    case 'Kim': return 'ngu-hanh-kim';
    case 'Mộc': return 'ngu-hanh-moc';
    case 'Thủy': return 'ngu-hanh-thuy';
    case 'Hỏa': return 'ngu-hanh-hoa';
    case 'Thổ': return 'ngu-hanh-tho';
    default: return '';
  }
}

interface PalaceCellProps {
  palace: Palace;
  isActive?: boolean;
  isDimmed?: boolean;
  showAuxStars?: boolean;
  onClick?: () => void;
  onStarClick?: (selection: InsightStarSelection) => void;
  onGlossaryClick?: (selection: InsightTermSelection) => void;
}

const buildStarTooltip = (name: string, nguHanh?: string, borrowed = false): string => {
  const segments = [`${borrowed ? 'Mượn sao' : 'Sao'}: ${name}`];

  if (nguHanh) {
    segments.push(`Ngũ hành: ${nguHanh}`);
  }

  segments.push(getStarDescription(name));
  return segments.join('\n');
};

export const PalaceCell: React.FC<PalaceCellProps> = ({
  palace,
  isActive,
  isDimmed,
  showAuxStars = false,
  onClick,
  onStarClick,
  onGlossaryClick,
}) => {
  const mainStars = palace.mainStars;
  const isVCD = mainStars.length === 0;
  const thanTitle = getGlossaryDescription('Cung Thân');
  const daiHanTitle = getGlossaryDescription('Đại Hạn');
  const trangSinhTitle = palace.trangSinh ? getGlossaryDescription(palace.trangSinh) : '';

  const filteredAux = palace.auxStars.filter(s => s.name !== 'Tuần Không' && s.name !== 'Triệt Không');
  const leftStars = filteredAux.filter(s => !BAD_STARS.includes(s.name) && s.category !== 'sha');
  const rightStars = filteredAux.filter(s => BAD_STARS.includes(s.name) || s.category === 'sha');

  const tuanTriet: string[] = [];
  if (palace.hasTuanKhong) tuanTriet.push('Tuần');
  if (palace.hasTrietKhong) tuanTriet.push('Triệt');

  const glossarySelection = (name: string): InsightTermSelection => ({
    name,
    palaceName: palace.palaceName,
    chi: palace.chi,
  });

  const starSelection = (name: string, isMainStar: boolean, isBorrowed = false): InsightStarSelection => ({
    name,
    palaceName: palace.palaceName,
    chi: palace.chi,
    isMainStar,
    isBorrowed,
  });

  const renderStarButton = (
    star: Palace['mainStars'][number],
    isMainStar: boolean,
    borrowed = false,
  ) => (
    <button
      key={`${borrowed ? 'borrowed-' : ''}${star.name}-${isMainStar ? 'main' : 'aux'}`}
      type="button"
      title={buildStarTooltip(star.name, star.nguHanh, borrowed)}
      onClick={(event) => {
        event.stopPropagation();
        onStarClick?.(starSelection(star.name, isMainStar, borrowed));
      }}
      className={`star-button ${getNguHanhClass(star.nguHanh)}`}
    >
      <span>{star.name}</span>
      {star.brightness && <span className="star-brightness">({star.brightness})</span>}
      {star.sihua && <span className="star-sihua">[{star.sihua}]</span>}
      {borrowed && <span className="star-brightness">(Chiếu)</span>}
    </button>
  );

  return (
    <article
      aria-label={`Cung ${palace.palaceName}`}
      onClick={onClick}
      className={`palace-cell ${isActive ? 'is-active' : ''} ${isDimmed ? 'is-dimmed' : ''}`}
    >
      <div className="palace-cell-header">
        <div className="min-w-0">
          <button
            type="button"
            title={`Chọn cung ${palace.palaceName}`}
            onClick={(event) => {
              event.stopPropagation();
              onClick?.();
            }}
            aria-pressed={Boolean(isActive)}
            className="palace-cell-name"
          >
            {palace.palaceName}
          </button>

          {(palace.isThanPalace || tuanTriet.length > 0) && (
            <div className="palace-cell-badges">
              {palace.isThanPalace && (
                <button
                  type="button"
                  title={thanTitle}
                  onClick={(event) => {
                    event.stopPropagation();
                    onGlossaryClick?.(glossarySelection('Cung Thân'));
                  }}
                  className="palace-mini-badge is-than"
                >
                  Thân
                </button>
              )}
              {tuanTriet.map((marker) => (
                <button
                  key={marker}
                  type="button"
                  title={getGlossaryDescription(marker)}
                  onClick={(event) => {
                    event.stopPropagation();
                    onGlossaryClick?.(glossarySelection(marker));
                  }}
                  className="palace-mini-badge"
                >
                  {marker}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="palace-cell-header-right">
          <span className="palace-cell-meta">{palace.can}.{palace.chi}</span>
          <button
            type="button"
            className="palace-cell-info"
            title={`Xem chi tiết cung ${palace.palaceName}`}
            aria-label={`Xem chi tiết cung ${palace.palaceName}`}
            onClick={(event) => {
              event.stopPropagation();
              onGlossaryClick?.(glossarySelection(palace.palaceName));
            }}
          >
            <Icon name="info" size={13} />
          </button>
        </div>
      </div>

      <div className="palace-main-stars">
        {mainStars.map((star) => renderStarButton(star, true))}

        {isVCD && palace.borrowedStars.length > 0 && (
          <div className="palace-borrowed">
            {palace.borrowedStars.map((star) => renderStarButton(star, true, true))}
          </div>
        )}

        {isVCD && palace.borrowedStars.length === 0 && (
          <span className="palace-empty">Vô chính diệu</span>
        )}
      </div>

      {showAuxStars ? (
        <div className="palace-aux-grid">
          <div className="palace-aux-col">
            {leftStars.map((star) => renderStarButton(star, false))}
          </div>
          <div className="palace-aux-col is-right">
            {rightStars.map((star) => renderStarButton(star, false))}
          </div>
        </div>
      ) : (
        filteredAux.length > 0 && (
          <span className="palace-aux-summary">+{filteredAux.length} phụ tinh</span>
        )
      )}

      <div className="palace-cell-footer">
        <button
          type="button"
          title={daiHanTitle}
          onClick={(event) => {
            event.stopPropagation();
            onGlossaryClick?.(glossarySelection('Đại Hạn'));
          }}
          className="palace-footer-text"
        >
          Hạn {palace.daiHan}
        </button>
        {palace.trangSinh && (
          <button
            type="button"
            title={trangSinhTitle}
            onClick={(event) => {
              event.stopPropagation();
              onGlossaryClick?.(glossarySelection(palace.trangSinh));
            }}
            className="palace-footer-text"
          >
            {palace.trangSinh}
          </button>
        )}
      </div>
    </article>
  );
};
