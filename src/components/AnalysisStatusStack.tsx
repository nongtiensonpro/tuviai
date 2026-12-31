import React from 'react';
import type { AnalysisStreamStatus, ModelFallbackState, UiErrorState } from './useAnalysisAiState';
import { Icon } from './ui/Icon';

interface AnalysisStatusStackProps {
  errorState: UiErrorState | null;
  fallbackState: ModelFallbackState | null;
  suggestedRecoveryModel: string | null;
  lastFailureScope: 'analysis' | 'chat' | null;
  isShowingLastGoodResult: boolean;
  analysisResultExists: boolean;
  isLoading: boolean;
  streamStatus: AnalysisStreamStatus;
  loadingFocusArea: string;
  loadingMessage: string;
  loadingHint: string;
  onRetryAnalyze: () => void;
  onRetryAnalyzeWithSuggestedModel: () => void;
  isHostedLimitReached: boolean;
  onUseOwnKey: () => void;
  onDismissError: () => void;
}

function formatFocusLabel(focusArea: string): string {
  return focusArea === 'overall' ? 'tổng quan' : `cung ${focusArea}`;
}

function getHostedLimitTitle(errorCode: string): string {
  switch (errorCode) {
    case 'quota_exceeded':
      return 'Lượt luận giải miễn phí đã tạm hết';
    case 'rate_limited':
      return 'Dịch vụ miễn phí đang giới hạn tốc độ';
    case 'app_check_failed':
      return 'Chưa xác minh được App Check';
    default:
      return 'Dịch vụ AI miễn phí chưa sẵn sàng';
  }
}

export const AnalysisStatusStack: React.FC<AnalysisStatusStackProps> = ({
  errorState,
  fallbackState,
  suggestedRecoveryModel,
  lastFailureScope,
  isShowingLastGoodResult,
  analysisResultExists,
  isLoading,
  streamStatus,
  loadingFocusArea,
  loadingMessage,
  loadingHint,
  onRetryAnalyze,
  onRetryAnalyzeWithSuggestedModel,
  isHostedLimitReached,
  onUseOwnKey,
  onDismissError,
}) => (
  <div className="analysis-status-stack">
    {errorState ? (
      <div className="alert alert-error" role="alert">
        <Icon name="alert" size={18} />
        <div className="min-w-0 flex-1">
          <p className="m-0 font-semibold">
            {isHostedLimitReached
              ? getHostedLimitTitle(errorState.code)
              : 'Chưa thể hoàn tất yêu cầu'}
          </p>
          <p className="mt-1 mb-0">{errorState.message}</p>
          <p className="mt-1 mb-0 text-xs opacity-80">{errorState.suggestion}</p>

          {isHostedLimitReached ? (
            <div className="alert-actions">
              <button
                type="button"
                onClick={onUseOwnKey}
                className="btn btn-primary btn-sm"
              >
                Dùng API Key của tôi
              </button>
              {lastFailureScope === 'analysis' && (
                <button
                  type="button"
                  onClick={onRetryAnalyze}
                  disabled={isLoading}
                  className="btn btn-secondary btn-sm"
                >
                  Thử lại
                </button>
              )}
              <button
                type="button"
                onClick={onDismissError}
                disabled={isLoading}
                className="btn btn-ghost btn-sm"
              >
                Để sau
              </button>
            </div>
          ) : errorState.retryable && lastFailureScope === 'analysis' ? (
            <div className="alert-actions">
              <button
                type="button"
                onClick={onRetryAnalyze}
                disabled={isLoading}
                className="btn btn-secondary btn-sm"
              >
                Thử lại
              </button>
              {suggestedRecoveryModel && (
                <button
                  type="button"
                  onClick={onRetryAnalyzeWithSuggestedModel}
                  disabled={isLoading}
                  className="btn btn-ghost btn-sm"
                >
                  Thử với {suggestedRecoveryModel}
                </button>
              )}
            </div>
          ) : null}

          <details className="tech-details">
            <summary>Chi tiết kỹ thuật</summary>
            <p>Mã lỗi: {errorState.code}</p>
            {errorState.technicalMessage && <p>{errorState.technicalMessage}</p>}
            {fallbackState && (
              <p>
                Lần gần nhất chuyển từ {fallbackState.fromModel} sang {fallbackState.toModel}
                {' '}({fallbackState.reasonCode}).
              </p>
            )}
          </details>
        </div>
      </div>
    ) : fallbackState ? (
      <div className="alert alert-warning" role="status">
        <Icon name="info" size={18} />
        <div>
          <p className="m-0">
            Đang dùng tạm <strong>{fallbackState.toModel}</strong> thay cho{' '}
            <strong>{fallbackState.fromModel}</strong> để phản hồi ổn định hơn.
          </p>
          <details className="tech-details">
            <summary>Chi tiết kỹ thuật</summary>
            <p>Mã lý do: {fallbackState.reasonCode}</p>
          </details>
        </div>
      </div>
    ) : isShowingLastGoodResult && analysisResultExists ? (
      <div className="alert alert-info" role="status">
        <Icon name="info" size={18} />
        <p className="m-0">
          Kết quả gần nhất vẫn được giữ lại trong lúc thử lại hoặc đổi model.
        </p>
      </div>
    ) : null}

    {isLoading && streamStatus.phase !== 'idle' && !analysisResultExists && (
      <div className="analysis-loading-inline" role="status" aria-live="polite">
        <span className="spinner" aria-hidden="true"></span>
        <div>
          <p className="analysis-loading-title">{loadingMessage || 'Đang luận giải...'}</p>
          {loadingHint && <p className="analysis-loading-hint">{loadingHint}</p>}
        </div>
      </div>
    )}

    {isLoading && streamStatus.phase !== 'idle' && analysisResultExists && (
      <div className="analysis-loading-inline" role="status" aria-live="polite">
        <span className="spinner" aria-hidden="true"></span>
        <div>
          <p className="analysis-loading-title">
            Đang làm mới luận giải cho {formatFocusLabel(loadingFocusArea)}...
          </p>
          {loadingHint && <p className="analysis-loading-hint">{loadingHint}</p>}
        </div>
      </div>
    )}
  </div>
);
