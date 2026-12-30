import React from 'react';
import type { AnalysisFocusArea, AnalysisThread, PalaceName } from '../core/types/ZiweiTypes';
import type { StructuredAiResponse } from '../services/PromptBuilder';
import { AiProse } from './ui/AiProse';
import { Icon } from './ui/Icon';

interface AnalysisResultCardsProps {
  data: StructuredAiResponse;
  currentThread: AnalysisThread | null;
  currentFocus: AnalysisFocusArea;
  visiblePalaceFocus?: PalaceName;
  onNavigateFocus: (focusArea: AnalysisFocusArea) => void;
  onPickSuggestion: (suggestion: string) => void;
}

export const AnalysisResultCards: React.FC<AnalysisResultCardsProps> = ({
  data,
  currentThread,
  currentFocus,
  visiblePalaceFocus,
  onNavigateFocus,
  onPickSuggestion,
}) => {
  const suggestions = currentThread?.memory.suggestedQuestions.length
    ? currentThread.memory.suggestedQuestions
    : data.follow_up_suggestions;
  const relatedPalaces = currentThread?.memory.relatedPalaces
    ?? data.referenced_palaces.filter((palace) => palace !== currentFocus);

  return (
    <div className="analysis-results">
      {currentThread?.memory.bridgeContext && (
        <p className="result-context-note">
          {currentThread.memory.bridgeContext.transitionReason}{' '}
          <span>Neo theo mạch trước: {currentThread.memory.bridgeContext.summary}</span>
        </p>
      )}

      <section className="result-card surface-subtle">
        <h3 className="result-card-title">
          <Icon name="book" size={18} className="result-icon" />
          Tóm tắt
        </h3>
        <p className="result-card-body">{data.summary}</p>
      </section>

      {data.key_points.length > 0 && (
        <section className="result-card surface-subtle">
          <h3 className="result-card-title">
            <Icon name="check" size={18} className="result-icon" />
            Điểm nổi bật
          </h3>
          <ul className="result-list">
            {data.key_points.map((point, index) => (
              <li key={`${point}-${index}`}>{point}</li>
            ))}
          </ul>
        </section>
      )}

      {data.modern_advice && (
        <section className="result-card surface-subtle">
          <h3 className="result-card-title">
            <Icon name="sparkles" size={18} className="result-icon" />
            Lời khuyên thực tế
          </h3>
          <AiProse html={data.modern_advice} />
        </section>
      )}

      {data.palace_analysis && (
        <section className="result-card surface-subtle">
          <h3 className="result-card-title">
            <Icon name="book" size={18} className="result-icon" />
            {visiblePalaceFocus ? `Phân tích cung ${visiblePalaceFocus}` : 'Phân tích tổng quan'}
          </h3>
          <AiProse html={data.palace_analysis} />
        </section>
      )}

      <details className="advanced-panel result-details">
        <summary>Phân tích chuyên sâu</summary>
        <div className="result-details-block">
          {data.sihua_triggers && (
            <section className="result-card surface-muted">
              <h3 className="result-card-title">Tứ Hóa và Cục</h3>
              <AiProse html={data.sihua_triggers} />
            </section>
          )}

          {data.karmic_interactions.length > 0 && (
            <section className="result-card surface-muted">
              <h3 className="result-card-title">Tương tác giữa các cung</h3>
              <ul className="result-list">
                {data.karmic_interactions.map((interaction, index) => (
                  <li key={`${interaction}-${index}`}>{interaction}</li>
                ))}
              </ul>
            </section>
          )}

          {currentThread?.memory.conversationRecap && currentThread.turns.length >= 4 && (
            <section className="result-card surface-muted">
              <h3 className="result-card-title">Tóm tắt cuộc trao đổi</h3>
              <p className="result-card-body">{currentThread.memory.conversationRecap}</p>
            </section>
          )}
        </div>
      </details>

      {(relatedPalaces.length > 0 || currentFocus !== 'overall') && (
        <section className="result-card surface-subtle">
          <h3 className="result-card-title">Xem tiếp cung liên quan</h3>
          <div className="flex flex-wrap gap-2">
            {currentFocus !== 'overall' && (
              <button
                type="button"
                onClick={() => onNavigateFocus('overall')}
                className="btn btn-secondary btn-sm"
              >
                Về tổng quan
              </button>
            )}
            {relatedPalaces.map((palace) => (
              <button
                key={palace}
                type="button"
                onClick={() => onNavigateFocus(palace)}
                className="btn btn-secondary btn-sm"
              >
                Cung {palace}
              </button>
            ))}
          </div>
        </section>
      )}

      {suggestions.length > 0 && (
        <section className="result-card surface-subtle">
          <h3 className="result-card-title">Hỏi tiếp theo mạch này</h3>
          <div className="result-suggestions">
            {suggestions.map((suggestion, index) => (
              <button
                key={`${suggestion}-${index}`}
                type="button"
                onClick={() => onPickSuggestion(suggestion)}
                className="suggestion-button"
              >
                {suggestion}
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
