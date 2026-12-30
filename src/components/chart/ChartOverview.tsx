import React from 'react';
import type { Palace, PalaceName, ZiweiChart } from '../../core/types/ZiweiTypes';
import { Icon } from '../ui/Icon';
import {
  getHighlightedPalaces,
  getMainStarsLabel,
  getPalaceStatusLabels,
} from '../../utils/chartUtils';
import { getNguHanhClass } from '../PalaceCell';

interface ChartOverviewProps {
  chart: ZiweiChart;
  onOpenAllPalaces: () => void;
  onOpenPalace: (palace: Palace) => void;
}

export const ChartOverview: React.FC<ChartOverviewProps> = ({
  chart,
  onOpenAllPalaces,
  onOpenPalace,
}) => {
  const findPalace = (name: PalaceName): Palace | undefined => (
    chart.palaces.find((palace) => palace.palaceName === name)
  );
  const menhPalace = findPalace('Mệnh') ?? chart.palaces[chart.cungMenhIndex];
  const thanPalace = chart.palaces[chart.cungThanIndex];
  const highlights = getHighlightedPalaces(chart);

  return (
    <section className="chart-overview" aria-label="Đọc nhanh mệnh bàn">
      <div className="chart-overview-heading">
        <div>
          <p className="eyebrow">Đọc nhanh</p>
          <h3 className="chart-overview-title">Nắm ý chính trước khi xem chi tiết</h3>
          <p className="chart-overview-desc">
            Các dữ kiện dưới đây được lấy trực tiếp từ lá số, không phải kết luận của AI.
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenAllPalaces}
          className="btn btn-primary"
        >
          <Icon name="list" size={17} />
          Xem toàn bộ 12 cung
        </button>
      </div>

      <div className="overview-fact-grid">
        <article className="overview-fact-card">
          <span className="overview-fact-label">Cung Mệnh</span>
          <strong className="overview-fact-value">
            {menhPalace ? `${menhPalace.palaceName} tại ${menhPalace.can}.${menhPalace.chi}` : 'Không xác định'}
          </strong>
          {menhPalace && (
            <span className="overview-fact-detail">{getMainStarsLabel(menhPalace)}</span>
          )}
        </article>

        <article className="overview-fact-card">
          <span className="overview-fact-label">Cung Thân</span>
          <strong className="overview-fact-value">
            {thanPalace ? `${thanPalace.palaceName} tại ${thanPalace.can}.${thanPalace.chi}` : 'Không xác định'}
          </strong>
          {thanPalace && (
            <span className="overview-fact-detail">{getMainStarsLabel(thanPalace)}</span>
          )}
        </article>

        <article className="overview-fact-card">
          <span className="overview-fact-label">Bản mệnh &amp; Cục</span>
          <strong className="overview-fact-value">{chart.banMenh}</strong>
          <span className="overview-fact-detail">{chart.tenCuc}</span>
        </article>

        <article className="overview-fact-card">
          <span className="overview-fact-label">Mệnh Chủ &amp; Thân Chủ</span>
          <strong className="overview-fact-value">{chart.menhChu}</strong>
          <span className="overview-fact-detail">Thân Chủ: {chart.thanChu}</span>
        </article>
      </div>

      {highlights.length > 0 && (
        <div className="overview-highlights">
          <div className="overview-highlights-heading">
            <h4>Điểm đáng chú ý trên lá số</h4>
            <span>{highlights.length} cung có tín hiệu</span>
          </div>
          <div className="overview-highlight-grid">
            {highlights.map(({ palace, reasons }) => (
              <article key={palace.palaceName} className="overview-highlight-card">
                <div className="overview-highlight-head">
                  <div>
                    <strong>{palace.palaceName}</strong>
                    <span>{palace.can}.{palace.chi}</span>
                  </div>
                  <div className="overview-highlight-status">
                    {getPalaceStatusLabels(palace).map((label) => (
                      <span key={label} className="palace-mini-badge">{label}</span>
                    ))}
                  </div>
                </div>
                <div className="overview-highlight-stars">
                  {palace.mainStars.length > 0
                    ? palace.mainStars.map((star) => (
                      <span key={star.name} className={getNguHanhClass(star.nguHanh)}>
                        {star.name}
                        {star.sihua ? ` [${star.sihua}]` : ''}
                      </span>
                    ))
                    : <span className="palace-empty">Vô chính diệu</span>}
                </div>
                <p className="overview-highlight-reason">{reasons.join(' · ')}</p>
                <button
                  type="button"
                  onClick={() => onOpenPalace(palace)}
                  className="btn btn-ghost btn-sm overview-highlight-action"
                >
                  Xem chi tiết
                </button>
              </article>
            ))}
          </div>
        </div>
      )}
    </section>
  );
};
