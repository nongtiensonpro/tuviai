import React from 'react';
import type { ZiweiChart } from '../../core/types/ZiweiTypes';
import { formatChartBirthSummary, getMainStarsLabel, getPalaceStatusLabels } from '../../utils/chartUtils';

interface ChartPrintViewProps {
  chart: ZiweiChart;
}

export const ChartPrintView: React.FC<ChartPrintViewProps> = ({ chart }) => (
  <section className="print-chart" aria-hidden="true">
    <header className="print-chart-header">
      <div>
        <p className="print-kicker">Tử Vi AI</p>
        <h1>Mệnh bàn Tử Vi</h1>
        <p>{formatChartBirthSummary(chart)}</p>
      </div>
      <div className="print-chart-meta">
        <p><strong>Bản mệnh:</strong> {chart.banMenh}</p>
        <p><strong>Mệnh cục:</strong> {chart.tenCuc}</p>
        <p><strong>Chủ tinh:</strong> {chart.menhChu} · {chart.thanChu}</p>
      </div>
    </header>

    <div className="print-chart-grid">
      {chart.palaces.map((palace) => {
        const statusLabels = getPalaceStatusLabels(palace);
        const auxStars = palace.auxStars
          .filter((star) => star.name !== 'Tuần Không' && star.name !== 'Triệt Không')
          .slice(0, 8)
          .map((star) => star.name)
          .join(', ');

        return (
          <article key={palace.palaceName} className="print-palace-card">
            <div className="print-palace-head">
              <strong>{palace.palaceName}</strong>
              <span>{palace.can}.{palace.chi}</span>
            </div>
            {statusLabels.length > 0 && (
              <p className="print-palace-status">{statusLabels.join(' · ')}</p>
            )}
            <p className="print-palace-main">{getMainStarsLabel(palace)}</p>
            {auxStars && <p className="print-palace-aux">{auxStars}</p>}
            <p className="print-palace-footer">
              Hạn {palace.daiHan}{palace.trangSinh ? ` · ${palace.trangSinh}` : ''}
            </p>
          </article>
        );
      })}
    </div>

    <footer className="print-chart-footer">
      Dữ liệu được tính toán trên thiết bị. Nội dung tham khảo, không phải kết luận định mệnh.
    </footer>
  </section>
);
