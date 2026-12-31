import React from 'react';
import type { AnalysisThread, AiModelOption, PalaceName } from '../core/types/ZiweiTypes';
import {
  AUTO_MODEL_ID,
  formatAiModelHealthShort,
} from '../services/AiModelCatalog';
import { Icon } from './ui/Icon';

interface AnalysisHeaderProps {
  activeModel: string;
  selectedModel: string;
  modelOptions: AiModelOption[];
  activeModelHealthText: string;
  activeModelLatencyText: string;
  visiblePalaceFocus?: PalaceName;
  apiKey: string;
  isAiReady: boolean;
  isHostedMode: boolean;
  currentThread: AnalysisThread | null;
  onResetThread: () => void;
  onLockKey: () => void;
  onModelChange: (preference: string) => void;
}

export const AnalysisHeader: React.FC<AnalysisHeaderProps> = ({
  activeModel,
  selectedModel,
  modelOptions,
  activeModelHealthText,
  activeModelLatencyText,
  visiblePalaceFocus,
  apiKey,
  isAiReady,
  isHostedMode,
  currentThread,
  onResetThread,
  onLockKey,
  onModelChange,
}) => {
  const isAutoModel = selectedModel === AUTO_MODEL_ID;
  const bestModel = modelOptions[0]?.id ?? activeModel;

  return (
    <header className="analysis-header">
      <div className="analysis-title-group">
        <p className="eyebrow">Trợ lý AI</p>
        <h2 className="analysis-title">Luận giải AI</h2>

        <div className="analysis-header-meta">
          {isHostedMode && <span className="badge badge-gold">Miễn phí</span>}
          <span className="badge">{activeModel}</span>
          {isAutoModel && <span className="badge badge-info">Tự động</span>}
          {visiblePalaceFocus && (
            <span className="badge badge-info">Đang xem: Cung {visiblePalaceFocus}</span>
          )}
          {!isAutoModel && activeModel !== selectedModel && (
            <span className="badge">Model dự phòng</span>
          )}
        </div>

        {isAiReady && modelOptions.length > 1 && (
          <div className="analysis-model-picker">
            <label htmlFor="analysis-model-preference">Model AI</label>
            <select
              id="analysis-model-preference"
              className="input analysis-model-select"
              value={selectedModel}
              onChange={event => onModelChange(event.target.value)}
            >
              <option value={AUTO_MODEL_ID}>
                Tự động — chỉ số tốt nhất ({bestModel})
              </option>
              {modelOptions.map(option => (
                <option key={option.id} value={option.id} title={option.description}>
                  {option.name} · {formatAiModelHealthShort(option)}
                </option>
              ))}
            </select>
            <p>
              {isAutoModel
                ? `Đang ưu tiên ${activeModel} theo tỉ lệ thành công và độ trễ trên thiết bị này.`
                : 'Bạn đang khóa model thủ công. Chọn “Tự động” để hệ thống ưu tiên model có chỉ số tốt nhất.'}
            </p>
          </div>
        )}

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
};
