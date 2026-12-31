import React from 'react';
import type { ChartViewMode } from '../../services/ChartPreferencesService';

interface ChartViewSwitcherProps {
  value: ChartViewMode;
  onChange: (mode: ChartViewMode) => void;
}

const MODES: Array<{ value: ChartViewMode; label: string }> = [
  { value: 'overview', label: 'Đọc nhanh' },
  { value: 'list', label: '12 cung' },
  { value: 'board', label: 'Bàn 4×4' },
  { value: 'atlas', label: 'Thiên đồ' },
  { value: 'cosmos', label: 'Dạ Tinh' },
];

export const ChartViewSwitcher: React.FC<ChartViewSwitcherProps> = ({ value, onChange }) => (
  <div className="segmented chart-view-switcher" role="group" aria-label="Kiểu hiển thị mệnh bàn">
    {MODES.map((mode) => (
      <button
        key={mode.value}
        type="button"
        className={`segment ${value === mode.value ? 'is-active' : ''}`}
        onClick={() => onChange(mode.value)}
        aria-pressed={value === mode.value}
      >
        {mode.label}
      </button>
    ))}
  </div>
);
