import React from 'react';
import type { AnalysisThread } from '../core/types/ZiweiTypes';
import type { AnalysisStreamStatus } from './useAnalysisAiState';
import { AiProse } from './ui/AiProse';
import { Icon } from './ui/Icon';

interface AnalysisChatBoxProps {
  currentThread: AnalysisThread;
  isLoading: boolean;
  question: string;
  pendingChatMessage: string | null;
  pendingChatElapsedMs: number;
  streamStatus: AnalysisStreamStatus;
  hasChatError: boolean;
  suggestedRecoveryModel: string | null;
  onQuestionChange: (value: string) => void;
  onSubmit: (e: React.FormEvent) => Promise<void>;
  onCancelActiveChatRequest: () => void;
  onRetryLastMessage: () => Promise<void>;
  onRetryLastMessageWithSuggestedModel: () => Promise<void>;
  onResetThread: () => void;
}

function formatRetryDelay(ms: number): string {
  return `${(ms / 1000).toFixed(ms >= 10_000 ? 0 : 1)} giây`;
}

function formatElapsed(ms: number): string {
  const seconds = Math.max(1, Math.round(ms / 1000));
  return `${seconds} giây`;
}

export const AnalysisChatBox: React.FC<AnalysisChatBoxProps> = ({
  currentThread,
  isLoading,
  question,
  pendingChatMessage,
  pendingChatElapsedMs,
  streamStatus,
  hasChatError,
  suggestedRecoveryModel,
  onQuestionChange,
  onSubmit,
  onCancelActiveChatRequest,
  onRetryLastMessage,
  onRetryLastMessageWithSuggestedModel,
  onResetThread,
}) => {
  const focusLabel = currentThread.focusArea === 'overall'
    ? 'tổng quan'
    : `cung ${currentThread.focusArea}`;

  return (
    <section className="analysis-chat" aria-label="Hỏi tiếp về lá số">
      <h4 className="analysis-chat-title">
        <Icon name="message" size={18} />
        Hỏi tiếp về lá số
      </h4>
      <p className="analysis-chat-subtitle">
        {currentThread.turns.length > 0
          ? `Đang tiếp tục ${currentThread.turns.length} lượt trao đổi cho ${focusLabel}.`
          : `Bạn có thể hỏi sâu hơn về ${focusLabel} hoặc một vấn đề cụ thể.`}
      </p>

      {currentThread.memory.bridgeContext && (
        <p className="result-context-note mb-3">
          Nối tiếp từ {currentThread.memory.bridgeContext.sourceFocusArea === 'overall'
            ? 'tổng quan'
            : `cung ${currentThread.memory.bridgeContext.sourceFocusArea}`}.
        </p>
      )}

      {currentThread.turns.length > 0 && (
        <div className="analysis-chat-log">
          {currentThread.turns.map((turn) => (
            <div
              key={turn.id}
              className={`chat-turn ${turn.role === 'user' ? 'is-user' : 'is-ai'}`}
            >
              <strong className="chat-role">
                {turn.role === 'ai' ? 'Trợ lý AI' : 'Bạn'}
                {turn.role === 'ai' && turn.modelName && (
                  <span className="chat-role-model">{turn.modelName}</span>
                )}
              </strong>
              {turn.role === 'ai' ? (
                <AiProse html={turn.msg} />
              ) : (
                <div className="whitespace-pre-line">{turn.msg}</div>
              )}
            </div>
          ))}
        </div>
      )}

      {pendingChatMessage && (
        <div className="chat-turn is-user mb-3">
          <strong className="chat-role">Bạn</strong>
          <div className="whitespace-pre-line">{pendingChatMessage}</div>
          <p className="mt-2 mb-0 text-xs opacity-75">
            {streamStatus.phase === 'retrying'
              ? `Đang thử lại${streamStatus.retryAfterMs > 0 ? ` sau ${formatRetryDelay(streamStatus.retryAfterMs)}` : ''}...`
              : `AI đang trả lời${pendingChatElapsedMs > 0 ? ` · ${formatElapsed(pendingChatElapsedMs)}` : ''}...`}
          </p>
        </div>
      )}

      <form onSubmit={onSubmit} className="chat-form">
        <div className="chat-input-row">
          <label className="sr-only" htmlFor="chat-question">Câu hỏi tiếp theo</label>
          <input
            id="chat-question"
            type="text"
            className="input"
            placeholder={isLoading ? 'Vui lòng chờ AI trả lời...' : `Hỏi tiếp về ${focusLabel}...`}
            value={question}
            onChange={e => onQuestionChange(e.target.value)}
            disabled={isLoading}
          />
        </div>
        <button type="submit" disabled={isLoading || !question.trim()} className="btn btn-primary">
          Gửi
        </button>
      </form>

      {(pendingChatMessage || hasChatError) && (
        <div className="chat-actions mt-3">
          {pendingChatMessage && (
            <button
              type="button"
              onClick={onCancelActiveChatRequest}
              disabled={!isLoading}
              className="btn btn-ghost btn-sm"
            >
              Dừng
            </button>
          )}
          {hasChatError && (
            <>
              <button
                type="button"
                onClick={() => void onRetryLastMessage()}
                disabled={isLoading}
                className="btn btn-secondary btn-sm"
              >
                Gửi lại
              </button>
              {suggestedRecoveryModel && (
                <button
                  type="button"
                  onClick={() => void onRetryLastMessageWithSuggestedModel()}
                  disabled={isLoading}
                  className="btn btn-secondary btn-sm"
                >
                  Gửi lại bằng {suggestedRecoveryModel}
                </button>
              )}
              <button
                type="button"
                onClick={onResetThread}
                disabled={isLoading}
                className="btn btn-ghost btn-sm"
              >
                Xóa hội thoại
              </button>
            </>
          )}
        </div>
      )}
    </section>
  );
};
