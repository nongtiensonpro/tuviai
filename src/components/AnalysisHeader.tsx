import React from 'react';
import type { AnalysisThread, PalaceName } from '../core/types/ZiweiTypes';
import { Icon } from './ui/Icon';

interface AnalysisHeaderProps {
  activeModel: string;
  selectedModel: string;
  activeModelHealthText: string;
  activeModelLatencyText: string;
  visiblePalaceFocus?: PalaceName;
  apiKey: string;
  isAiReady: boolean;
  isHostedMode: boolean;
  currentThread: AnalysisThread | null;
  onResetThread: () => void;
  onLockKey: () => void;
}

export const AnalysisHeader: React.FC<AnalysisHeaderProps> = ({
  activeModel,
  selectedModel,
  activeModelHealthText,
  activeModelLatencyText,
  visiblePalaceFocus,
  apiKey,
  isAiReady,
  isHostedMode,
  currentThread,
  onResetThread,
  onLockKey,
}) => (
  <header className="analysis-header">
    <div className="analysis-title-group">
      <p className="eyebrow">Trợ lý AI</p>
      <h2 className="analysis-title">Luận giải AI</h2>

      <div className="analysis-header-meta">
        {isHostedMode && <span className="badge badge-gold">Miễn phí</span>}
        <span className="badge">{activeModel}</span>
        {visiblePalaceFocus && (
          <span className="badge badge-info">Đang xem: Cung {visiblePalaceFocus}</span>
        )}
        {activeModel !== selectedModel && (
          <span className="badge">Model dự phòng</span>
        )}
      </div>

      {isAiReady && (
        <details className="tech-details">
          <summary>Thông tin kỹ thuật</summary>
          <p>{activeModelHealthText}. {activeModelLatencyText}</p>
        </details>
      )}
    </div>

    <div className="analysis-actions">
      {isAiReady && currentThread && currentThread.turns.length > 0 && (
        <button
          type="button"
          onClick={onResetThread}
          className="btn btn-ghost btn-sm"
          title="Xóa mạch trao đổi hiện tại để bắt đầu lại"
        >
          <Icon name="refresh" size={15} />
          Mạch mới
        </button>
      )}
      {!isHostedMode && apiKey && (
        <button
          type="button"
          onClick={onLockKey}
          className="btn btn-secondary btn-sm"
          title="Khóa AI tạm thời hoặc đổi API Key khác"
        >
          <Icon name="lock" size={15} />
          Khóa / đổi key
        </button>
      )}
    </div>
  </header>
);
