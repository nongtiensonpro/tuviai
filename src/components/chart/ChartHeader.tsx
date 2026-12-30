import React from 'react';
import type { ZiweiChart } from '../../core/types/ZiweiTypes';
import { Icon } from '../ui/Icon';
import { formatChartBirthSummary } from '../../utils/chartUtils';

interface ChartHeaderProps {
  chart: ZiweiChart;
  onReset: () => void;
}

export const ChartHeader: React.FC<ChartHeaderProps> = ({ chart, onReset }) => (
  <header className="board-header chart-header">
    <div className="min-w-0">
      <p className="eyebrow">Kết quả</p>
      <h2 className="board-title">Mệnh bàn Tử Vi</h2>
      <p className="chart-birth-summary">{formatChartBirthSummary(chart)}</p>
    </div>
    <div className="board-tools">
      <button
        type="button"
        onClick={onReset}
        className="btn btn-secondary btn-sm"
      >
        <Icon name="arrow-left" size={16} />
        Chỉnh thông tin
      </button>
    </div>
  </header>
);
