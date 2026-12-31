import React, { useState } from 'react';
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
  temperature?: number;
  autoRerunOnModelChange?: boolean;
  hasAnalysisResult?: boolean;
  hasLastChatQuestion?: boolean;
  isLoading?: boolean;
  onResetThread: () => void;
  onLockKey: () => void;
  onModelChange: (preference: string) => void;
  onRerunAnalysis?: () => void;
  onRegenerateLastChat?: () => void;
  onTemperatureChange?: (value: number) => void;
  onAutoRerunChange?: (enabled: boolean) => void;
  onAddCustomModel?: (rawModelId: string) => { ok: boolean; modelId?: string; error?: string };
  onRemoveCustomModel?: (modelId: string) => void;
  onResetTelemetry?: () => void;
}

function formatHealthLabel(option: AiModelOption): string {
  switch (option.health.healthLabel) {
    case 'excellent':
      return 'Rất ổn định';
    case 'good':
      return 'Ổn định';
    case 'watch':
      return 'Cần theo dõi';
    case 'risky':
      return 'Rủi ro';
    default:
      return 'Chưa có dữ liệu';
  }
}

function formatTemperatureMeaning(value: number): string {
  if (value <= 0.35) {
    return 'Chặt chẽ, bám sát dữ kiện';
  }
  if (value <= 0.9) {
    return 'Cân bằng giữa chính xác và diễn đạt';
  }
  return 'Sáng tạo, nhiều liên tưởng hơn';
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
  temperature = 0.7,
  autoRerunOnModelChange = false,
  hasAnalysisResult = false,
  hasLastChatQuestion = false,
  isLoading = false,
  onResetThread,
  onLockKey,
  onModelChange,
  onRerunAnalysis,
  onRegenerateLastChat,
  onTemperatureChange,
  onAutoRerunChange,
  onAddCustomModel,
  onRemoveCustomModel,
  onResetTelemetry,
}) => {
  const [customModelInput, setCustomModelInput] = useState('');
  const [customModelError, setCustomModelError] = useState('');

  const isAutoModel = selectedModel === AUTO_MODEL_ID;
  const bestModel = modelOptions[0]?.id ?? activeModel;
  const focusedModelId = isAutoModel ? activeModel : selectedModel;
  const focusedOption = modelOptions.find(option => option.id === focusedModelId);
  const customOptions = modelOptions.filter(option => option.isCustom);
  const hasAdvancedPanel = Boolean(onTemperatureChange || onAddCustomModel || onResetTelemetry);
  const canRerunAnalysis = Boolean(onRerunAnalysis && hasAnalysisResult);
  const canRegenerateChat = Boolean(onRegenerateLastChat && hasLastChatQuestion);

  const handleCustomModelSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!onAddCustomModel) {
      return;
    }
    const result = onAddCustomModel(customModelInput);
    if (!result.ok) {
      setCustomModelError(result.error ?? 'Không thể thêm model tùy chỉnh.');
      return;
    }
    setCustomModelInput('');
    setCustomModelError('');
  };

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
                  {option.name} · {formatAiModelHealthShort(option)}{option.isCustom ? ' · tùy chỉnh' : ''}
                </option>
              ))}
            </select>
            <p>
              {isAutoModel
                ? `Đang ưu tiên ${activeModel} theo tỉ lệ thành công và độ trễ trên thiết bị này.`
                : 'Bạn đang khóa model thủ công. Chọn “Tự động” để hệ thống ưu tiên model có chỉ số tốt nhất.'}
            </p>

            {focusedOption && (
              <div className="analysis-model-focus">
                <div className="analysis-model-focus-heading">
                  <strong>{focusedOption.name}</strong>
                  {focusedOption.isCustom && <span className="badge badge-info">Tùy chỉnh</span>}
                  <span className={`model-health is-${focusedOption.health.healthLabel}`}>
                    {formatHealthLabel(focusedOption)}
                    {focusedOption.health.successRate !== null
                      ? ` · ${Math.round(focusedOption.health.score * 100)}/100`
                      : ''}
                  </span>
                </div>
                <p>{focusedOption.description}</p>
                <div className="analysis-model-focus-stats">
                  {typeof focusedOption.health.successCount === 'number' && (
                    <span>{focusedOption.health.successCount} lần thành công</span>
                  )}
                  {typeof focusedOption.health.failureCount === 'number' && (
                    <span>{focusedOption.health.failureCount} lần lỗi</span>
                  )}
                  {focusedOption.health.averageLatencyMs !== null && (
                    <span>{(focusedOption.health.averageLatencyMs / 1000).toFixed(1)}s trung bình</span>
                  )}
                </div>
              </div>
            )}

            {(canRerunAnalysis || canRegenerateChat || onAutoRerunChange) && (
              <div className="analysis-model-actions">
                {canRerunAnalysis && (
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={onRerunAnalysis}
                    disabled={isLoading}
                    title={`Chạy lại luận giải hiện tại bằng ${activeModel}`}
                  >
                    <Icon name="refresh" size={15} />
                    Chạy lại luận giải
                  </button>
                )}
                {canRegenerateChat && (
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={onRegenerateLastChat}
                    disabled={isLoading}
                    title={`Hỏi lại câu gần nhất bằng ${activeModel}`}
                  >
                    <Icon name="message" size={15} />
                    Hỏi lại câu gần nhất
                  </button>
                )}
                {onAutoRerunChange && (
                  <label className="analysis-auto-rerun">
                    <input
                      type="checkbox"
                      checked={autoRerunOnModelChange}
                      onChange={event => onAutoRerunChange(event.target.checked)}
                    />
                    <span>Tự động chạy lại khi đổi model</span>
                  </label>
                )}
              </div>
            )}

            {hasAdvancedPanel && (
              <details className="advanced-panel model-studio">
                <summary>Bảng điều khiển model nâng cao</summary>
                <div className="advanced-body model-studio-body">
                  {onTemperatureChange && (
                    <div className="model-temperature">
                      <div className="model-temperature-heading">
                        <label htmlFor="analysis-temperature">Độ sáng tạo (temperature)</label>
                        <output htmlFor="analysis-temperature">{temperature.toFixed(1)}</output>
                      </div>
                      <input
                        id="analysis-temperature"
                        type="range"
                        min={0}
                        max={1.5}
                        step={0.1}
                        value={temperature}
                        onChange={event => onTemperatureChange(Number(event.target.value))}
                      />
                      <p className="field-hint">
                        {temperature.toFixed(1)} · {formatTemperatureMeaning(temperature)}. Thay đổi được áp dụng cho cả luận giải và hỏi tiếp.
                      </p>
                    </div>
                  )}

                  {onAddCustomModel && (
                    <form className="model-custom-editor" onSubmit={handleCustomModelSubmit}>
                      <label className="label" htmlFor="analysis-custom-model">Thêm model tùy chỉnh</label>
                      <div className="model-custom-row">
                        <input
                          id="analysis-custom-model"
                          type="text"
                          className="input"
                          placeholder={isHostedMode ? 'vd: gemini-3.8-flash' : 'vd: gemini-2.5-pro-exp'}
                          value={customModelInput}
                          onChange={event => {
                            setCustomModelInput(event.target.value);
                            setCustomModelError('');
                          }}
                        />
                        <button
                          type="submit"
                          className="btn btn-secondary btn-sm"
                          disabled={!customModelInput.trim()}
                        >
                          Thêm model
                        </button>
                      </div>
                      {customModelError && <p className="field-error" role="alert">{customModelError}</p>}
                      {customOptions.length > 0 && (
                        <div className="model-custom-list" aria-label="Model tùy chỉnh đã thêm">
                          {customOptions.map(option => (
                            <span key={option.id} className="model-custom-pill">
                              <span>{option.id}</span>
                              {onRemoveCustomModel && (
                                <button
                                  type="button"
                                  className="model-custom-remove"
                                  onClick={() => onRemoveCustomModel(option.id)}
                                  aria-label={`Xóa model tùy chỉnh ${option.id}`}
                                >
                                  <Icon name="close" size={12} />
                                </button>
                              )}
                            </span>
                          ))}
                        </div>
                      )}
                      <p className="field-hint">
                        Nhập đúng ID model mà API Key/nhà cung cấp cho phép. Model tùy chỉnh được lưu trên thiết bị này.
                      </p>
                    </form>
                  )}

                  <div className="model-leaderboard">
                    <div className="model-leaderboard-heading">
                      <div>
                        <strong>Bảng xếp hạng model</strong>
                        <p className="field-hint">
                          Xếp theo chỉ số đo thực tế trên thiết bị này; chọn trực tiếp một dòng để đổi model.
                        </p>
                      </div>
                      {onResetTelemetry && (
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={onResetTelemetry}
                          title="Xóa toàn bộ dữ liệu thành công/lỗi/độ trễ đã đo"
                        >
                          Đặt lại chỉ số đo
                        </button>
                      )}
                    </div>
                    <ol className="model-rank-list">
                      {modelOptions.map((option, index) => {
                        const isSelected = selectedModel === option.id
                          || (isAutoModel && activeModel === option.id);
                        return (
                          <li
                            key={option.id}
                            className={`model-rank-item ${isSelected ? 'is-selected' : ''}`}
                          >
                            <span className="model-rank-index">{index + 1}</span>
                            <div className="model-rank-info">
                              <div className="model-rank-title">
                                <strong>{option.name}</strong>
                                {option.isCustom && <span className="badge badge-info">Tùy chỉnh</span>}
                                {isAutoModel && activeModel === option.id && (
                                  <span className="badge badge-gold">Đang tự chọn</span>
                                )}
                              </div>
                              {option.name !== option.id && <code>{option.id}</code>}
                              <p>{option.description}</p>
                              <div className="model-rank-stats">
                                <span className={`model-health is-${option.health.healthLabel}`}>
                                  {formatHealthLabel(option)}
                                </span>
                                {option.health.successRate !== null && (
                                  <span>{Math.round(option.health.score * 100)}/100</span>
                                )}
                                {typeof option.health.successCount === 'number' && (
                                  <span>{option.health.successCount} đúng</span>
                                )}
                                {typeof option.health.failureCount === 'number' && option.health.failureCount > 0 && (
                                  <span>{option.health.failureCount} lỗi</span>
                                )}
                                {option.health.averageLatencyMs !== null && (
                                  <span>{(option.health.averageLatencyMs / 1000).toFixed(1)}s</span>
                                )}
                                {option.health.lastErrorCode && (
                                  <span>Lỗi gần nhất: {option.health.lastErrorCode}</span>
                                )}
                              </div>
                            </div>
                            <div className="model-rank-actions">
                              <button
                                type="button"
                                className="btn btn-ghost btn-sm"
                                onClick={() => onModelChange(option.id)}
                                disabled={isSelected || isLoading}
                              >
                                {isSelected ? 'Đang dùng' : 'Dùng model này'}
                              </button>
                              {option.isCustom && onRemoveCustomModel && (
                                <button
                                  type="button"
                                  className="btn btn-ghost btn-sm"
                                  onClick={() => onRemoveCustomModel(option.id)}
                                  disabled={isLoading}
                                  aria-label={`Xóa model tùy chỉnh ${option.id}`}
                                >
                                  Xóa
                                </button>
                              )}
                            </div>
                          </li>
                        );
                      })}
                    </ol>
                  </div>
                </div>
              </details>
            )}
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
