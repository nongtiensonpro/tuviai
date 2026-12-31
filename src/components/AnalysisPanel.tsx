/**
 * AnalysisPanel.tsx
 * Khung luận giải AI: kết nối BYOK gọn, kết quả theo thẻ, hỏi tiếp và xác nhận thay đổi.
 */
import React, { Suspense, lazy, useState } from 'react';
import type { AnalysisFocusArea, PalaceName, ZiweiChart } from '../core/types/ZiweiTypes';
import { AnalysisChatBox } from './AnalysisChatBox';
import { AnalysisHeader } from './AnalysisHeader';
import { AnalysisResultCards } from './AnalysisResultCards';
import { AnalysisStatusStack } from './AnalysisStatusStack';
import { ConfirmDialog } from './ui/ConfirmDialog';
import { Icon } from './ui/Icon';
import { useAnalysisAiState } from './useAnalysisAiState';

export interface AnalysisPanelProps {
  chart: ZiweiChart;
  targetPalaceName?: PalaceName;
  onNavigateFocus?: (focusArea: AnalysisFocusArea) => void;
}

const ApiKeySetup = lazy(async () => {
  const module = await import('./ApiKeySetup');
  return { default: module.ApiKeySetup };
});

export const AnalysisPanel: React.FC<AnalysisPanelProps> = ({ chart, targetPalaceName, onNavigateFocus }) => {
  const [confirmAction, setConfirmAction] = useState<'reset' | 'lock' | null>(null);

  const {
    apiKey,
    selectedModel,
    activeModel,
    modelOptions,
    aiProvider,
    isHostedMode,
    isAiReady,
    hostedAvailable,
    isHostedLimitReached,
    isLoading,
    analysisResult,
    currentThread,
    currentChatSession,
    errorState,
    fallbackState,
    isShowingLastGoodResult,
    question,
    pendingChatMessage,
    pendingChatElapsedMs,
    streamStatus,
    currentFocus,
    visiblePalaceFocus,
    loadingFocusArea,
    loadingMessage,
    loadingHint,
    activeModelHealthText,
    activeModelLatencyText,
    temperature,
    autoRerunOnModelChange,
    hasLastChatQuestion,
    setQuestion,
    handleAnalyze,
    handleSendMessage,
    handleResetThread,
    handleNavigateFocus,
    retryAnalyze,
    retryAnalyzeWithSuggestedModel,
    cancelActiveChatRequest,
    retryLastMessage,
    retryLastMessageWithSuggestedModel,
    handleKeyReady,
    handleLockKey,
    handleUseOwnKey,
    handleUseHosted,
    handleModelChange,
    handleRerunAnalysis,
    handleRegenerateLastChat,
    handleTemperatureChange,
    handleAutoRerunChange,
    handleAddCustomModel,
    handleRemoveCustomModel,
    handleResetTelemetry,
    handleDismissError,
    suggestedRecoveryModel,
    lastFailureScope,
  } = useAnalysisAiState({
    chart,
    targetPalaceName,
    onNavigateFocus,
  });

  const handleConfirm = () => {
    if (confirmAction === 'reset') {
      handleResetThread();
    } else if (confirmAction === 'lock') {
      handleLockKey();
    }
    setConfirmAction(null);
  };

  return (
    <div className="analysis-panel surface">
      <div className="analysis-panel-inner">
        <AnalysisHeader
          activeModel={activeModel}
          selectedModel={selectedModel}
          modelOptions={modelOptions}
          activeModelHealthText={activeModelHealthText}
          activeModelLatencyText={activeModelLatencyText}
          visiblePalaceFocus={visiblePalaceFocus}
          apiKey={apiKey}
          isAiReady={isAiReady}
          isHostedMode={isHostedMode}
          currentThread={currentThread}
          temperature={temperature}
          autoRerunOnModelChange={autoRerunOnModelChange}
          hasAnalysisResult={Boolean(analysisResult)}
          hasLastChatQuestion={hasLastChatQuestion}
          isLoading={isLoading}
          onResetThread={() => setConfirmAction('reset')}
          onLockKey={() => setConfirmAction('lock')}
          onModelChange={handleModelChange}
          onRerunAnalysis={handleRerunAnalysis}
          onRegenerateLastChat={() => void handleRegenerateLastChat()}
          onTemperatureChange={handleTemperatureChange}
          onAutoRerunChange={handleAutoRerunChange}
          onAddCustomModel={handleAddCustomModel}
          onRemoveCustomModel={handleRemoveCustomModel}
          onResetTelemetry={handleResetTelemetry}
        />

        {!isAiReady ? (
          <div className="surface-subtle p-5 sm:p-6">
            {hostedAvailable && aiProvider !== 'hosted' && (
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[rgba(255,248,232,0.02)] px-4 py-3">
                <p className="m-0 text-sm text-[var(--color-text-muted)]">
                  Bạn muốn tiếp tục không cần nhập key?
                </p>
                <button
                  type="button"
                  onClick={handleUseHosted}
                  className="btn btn-secondary btn-sm"
                >
                  Dùng lượt miễn phí
                </button>
              </div>
            )}
            <Suspense fallback={<div className="loading-inline mx-0 max-w-none">Đang chuẩn bị biểu mẫu kết nối AI...</div>}>
              <ApiKeySetup onKeyReady={handleKeyReady} />
            </Suspense>
          </div>
        ) : (
          <div className="analysis-intro">
            {!analysisResult && !isLoading && (
              <div className="analysis-cta surface-subtle">
                <div className="analysis-cta-copy">
                  <h3>
                    {targetPalaceName
                      ? `Luận giải cung ${targetPalaceName}`
                      : 'Luận giải tổng quan mệnh bàn'}
                  </h3>
                  <p>
                    AI sẽ đọc các chỉ dấu chính trên lá số và đưa ra góc nhìn tham khảo.
                    Sau khi có kết quả, bạn có thể hỏi tiếp ngay bên dưới.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void handleAnalyze(targetPalaceName)}
                  disabled={isLoading}
                  className="btn btn-primary"
                >
                  <Icon name="sparkles" size={17} />
                  {targetPalaceName ? `Luận giải cung ${targetPalaceName}` : 'Xem tổng quan'}
                </button>
              </div>
            )}

            <AnalysisStatusStack
              errorState={errorState}
              fallbackState={fallbackState}
              suggestedRecoveryModel={suggestedRecoveryModel}
              lastFailureScope={lastFailureScope}
              isShowingLastGoodResult={isShowingLastGoodResult}
              analysisResultExists={Boolean(analysisResult)}
              isLoading={isLoading}
              streamStatus={streamStatus}
              loadingFocusArea={loadingFocusArea}
              loadingMessage={loadingMessage}
              loadingHint={loadingHint}
              onRetryAnalyze={retryAnalyze}
              onRetryAnalyzeWithSuggestedModel={retryAnalyzeWithSuggestedModel}
              isHostedLimitReached={isHostedLimitReached}
              onUseOwnKey={handleUseOwnKey}
              onDismissError={handleDismissError}
            />

            {analysisResult && (
              <AnalysisResultCards
                data={analysisResult}
                currentThread={currentThread}
                currentFocus={currentFocus}
                visiblePalaceFocus={visiblePalaceFocus}
                onNavigateFocus={handleNavigateFocus}
                onPickSuggestion={setQuestion}
              />
            )}

            {currentChatSession && analysisResult && currentThread && (
              <AnalysisChatBox
                currentThread={currentThread}
                isLoading={isLoading}
                question={question}
                pendingChatMessage={pendingChatMessage}
                pendingChatElapsedMs={pendingChatElapsedMs}
                streamStatus={streamStatus}
                hasChatError={lastFailureScope === 'chat'}
                suggestedRecoveryModel={suggestedRecoveryModel}
                onQuestionChange={setQuestion}
                onSubmit={handleSendMessage}
                onCancelActiveChatRequest={cancelActiveChatRequest}
                onRetryLastMessage={retryLastMessage}
                onRetryLastMessageWithSuggestedModel={retryLastMessageWithSuggestedModel}
                onResetThread={() => setConfirmAction('reset')}
              />
            )}
          </div>
        )}
      </div>

      <ConfirmDialog
        open={confirmAction !== null}
        title={confirmAction === 'lock' ? 'Khóa AI và đổi API Key?' : 'Xóa mạch trao đổi?'}
        description={confirmAction === 'lock'
          ? 'API Key đã lưu vẫn còn trên thiết bị nhưng sẽ cần mở khóa lại trước khi tiếp tục luận giải.'
          : 'Các câu hỏi và câu trả lời trong mạch hiện tại sẽ bị xóa. Kết quả phân tích ban đầu vẫn được giữ.'}
        confirmLabel={confirmAction === 'lock' ? 'Khóa AI' : 'Xóa mạch'}
        tone={confirmAction === 'lock' ? 'danger' : 'default'}
        onConfirm={handleConfirm}
        onCancel={() => setConfirmAction(null)}
      />
    </div>
  );
};
