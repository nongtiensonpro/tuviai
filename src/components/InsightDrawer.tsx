import React, { useEffect, useRef, useState } from 'react';
import type {
  InsightExploreCategory,
  InsightPayload,
  InsightRelatedItem,
  PalaceName,
} from '../core/types/ZiweiTypes';
import { Icon } from './ui/Icon';

interface InsightDrawerProps {
  insight: InsightPayload | null;
  onClose: () => void;
  onSelectRelated: (item: InsightRelatedItem) => void;
  onAnalyzePalace?: (palaceName: PalaceName) => void;
}

type DrawerTab = 'meaning' | 'details' | 'related';

const CATEGORY_LABELS: Record<InsightExploreCategory, string> = {
  family: 'Bộ sao',
  counterpart: 'Đối cặp',
  'palace-impact': 'Cung chịu lực',
  theme: 'Chủ đề',
  related: 'Theo mạch',
};

const CATEGORY_ORDER: InsightExploreCategory[] = [
  'family',
  'counterpart',
  'palace-impact',
  'theme',
  'related',
];

const EYEBROW_BY_KIND: Record<InsightPayload['kind'], string> = {
  star: 'Tra cứu sao',
  palace: 'Tra cứu cung',
  glossary: 'Tra cứu thuật ngữ',
  'state-marker': 'Tra cứu chỉ dấu',
};

const TABS: Array<{ value: DrawerTab; label: string }> = [
  { value: 'meaning', label: 'Ý nghĩa' },
  { value: 'details', label: 'Chi tiết' },
  { value: 'related', label: 'Liên quan' },
];

function buildContextRows(insight: InsightPayload): Array<{ label: string; value: string }> {
  const rows: Array<{ label: string; value: string }> = [];
  const context = insight.context;

  if (context.palaceName) rows.push({ label: 'Cung', value: context.palaceName });
  if (context.chi) rows.push({ label: 'Địa chi', value: context.chi });
  if (context.nguHanh) rows.push({ label: 'Ngũ hành', value: context.nguHanh });
  if (context.brightness) rows.push({ label: 'Độ sáng', value: context.brightness });
  if (context.sihua) rows.push({ label: 'Tứ hóa', value: context.sihua });
  if (context.isBorrowed) rows.push({ label: 'Trạng thái', value: 'Mượn chiếu' });
  if (context.isMainStar === true) rows.push({ label: 'Vai trò', value: 'Chính tinh' });
  if (context.isMainStar === false) rows.push({ label: 'Vai trò', value: 'Phụ tinh' });
  if (context.trangSinh) rows.push({ label: 'Tràng sinh', value: context.trangSinh });
  if (context.daiHan !== undefined) rows.push({ label: 'Đại hạn', value: String(context.daiHan) });
  if (context.isThanPalace) rows.push({ label: 'Ghi chú', value: 'Thân cư cung này' });

  return rows;
}

export const InsightDrawer: React.FC<InsightDrawerProps> = ({
  insight,
  onClose,
  onSelectRelated,
  onAnalyzePalace,
}) => {
  const isOpen = Boolean(insight);
  const [activeTab, setActiveTab] = useState<DrawerTab>('meaning');
  const drawerRef = useRef<HTMLDivElement | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    previousFocusRef.current = document.activeElement instanceof HTMLElement
      ? document.activeElement
      : null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const focusTimer = window.setTimeout(() => {
      closeButtonRef.current?.focus();
    }, 30);

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onCloseRef.current();
        return;
      }

      if (event.key !== 'Tab' || !drawerRef.current) {
        return;
      }

      const focusable = drawerRef.current.querySelectorAll<HTMLElement>(
        'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), summary, [tabindex]:not([tabindex="-1"])',
      );

      if (focusable.length === 0) {
        return;
      }

      const first = focusable[0]!;
      const last = focusable[focusable.length - 1]!;
      const activeElement = document.activeElement;

      if (event.shiftKey && activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', handleKeyDown);

    return () => {
      window.clearTimeout(focusTimer);
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = previousOverflow;
      previousFocusRef.current?.focus();
    };
  }, [isOpen]);

  useEffect(() => {
    if (insight) {
      setActiveTab('meaning');
    }
  }, [insight]);

  if (!insight) {
    return null;
  }

  const contextRows = buildContextRows(insight);
  const orderedGroups = [...insight.exploreGroups].sort((a, b) => (
    CATEGORY_ORDER.indexOf(a.category) - CATEGORY_ORDER.indexOf(b.category)
  ));
  const hasRelatedGroup = orderedGroups.some((group) => group.category === 'related');
  const fallbackRelated = !hasRelatedGroup ? insight.relatedItems : [];

  return (
    <div
      className="insight-overlay"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <aside
        ref={drawerRef}
        className="insight-drawer animate-fade-up"
        role="dialog"
        aria-modal="true"
        aria-labelledby="insight-drawer-title"
      >
        <div className="insight-drawer-header">
          <div className="min-w-0">
            <p className="insight-eyebrow">{EYEBROW_BY_KIND[insight.kind]}</p>
            <h3 id="insight-drawer-title" className="insight-title">{insight.title}</h3>
            {insight.subtitle && <p className="insight-subtitle">{insight.subtitle}</p>}
          </div>
          <button
            ref={closeButtonRef}
            type="button"
            className="btn btn-ghost btn-icon"
            onClick={onClose}
            aria-label="Đóng chi tiết"
          >
            <Icon name="close" />
          </button>
        </div>

        <div className="insight-tabs" role="tablist" aria-label="Nội dung chi tiết">
          {TABS.map((tab) => (
            <button
              key={tab.value}
              type="button"
              role="tab"
              id={`insight-tab-${tab.value}`}
              aria-selected={activeTab === tab.value}
              aria-controls="insight-tab-panel"
              className={`insight-tab ${activeTab === tab.value ? 'is-active' : ''}`}
              onClick={() => setActiveTab(tab.value)}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div
          id="insight-tab-panel"
          className="insight-drawer-body"
          role="tabpanel"
          aria-labelledby={`insight-tab-${activeTab}`}
        >
          {activeTab === 'meaning' && (
            <>
              {(insight.keywords.length > 0 || insight.tags.length > 0) && (
                <div className="insight-badges">
                  {insight.keywords.map((keyword) => (
                    <span key={keyword} className="insight-chip">{keyword}</span>
                  ))}
                  {insight.tags.map((tag) => (
                    <span key={tag.label} className="insight-chip is-neutral">{tag.label}</span>
                  ))}
                </div>
              )}

              <p className="insight-description">{insight.description}</p>

              {contextRows.length > 0 && (
                <section className="insight-section" aria-label="Ngữ cảnh trên lá số">
                  <h4 className="insight-section-title">Trên lá số của bạn</h4>
                  <div className="insight-context-grid">
                    {contextRows.map((row) => (
                      <div key={`${row.label}-${row.value}`} className="insight-context-item">
                        <span className="insight-context-label">{row.label}</span>
                        <span className="insight-context-value">{row.value}</span>
                      </div>
                    ))}
                  </div>
                </section>
              )}
            </>
          )}

          {activeTab === 'details' && (
            <section className="insight-section insight-tab-section" aria-label="Giải thích chi tiết">
              {insight.sections.length > 0 ? (
                insight.sections.map((section) => (
                  <div key={`${section.title}-${section.body.slice(0, 24)}`} className="insight-section-block">
                    <h4>{section.title}</h4>
                    <p>{section.body}</p>
                  </div>
                ))
              ) : (
                <p className="insight-empty-note">Chưa có giải thích chuyên sâu cho mục này.</p>
              )}
            </section>
          )}

          {activeTab === 'related' && (
            <section className="insight-section insight-tab-section" aria-label="Khám phá thêm">
              {orderedGroups.map((group) => (
                <details key={`${group.category}-${group.id}`} className="insight-details">
                  <summary>
                    {CATEGORY_LABELS[group.category]} · {group.title}
                  </summary>
                  <div className="insight-details-body">
                    <p className="insight-details-desc">{group.description}</p>
                    <div className="insight-item-grid">
                      {group.items.map((item) => (
                        <button
                          key={`${group.id}-${item.kind}-${item.name}`}
                          type="button"
                          className="insight-related-button"
                          onClick={() => onSelectRelated(item)}
                        >
                          <span className="insight-related-label">{item.label}</span>
                          {item.hint && <span className="insight-related-hint">{item.hint}</span>}
                        </button>
                      ))}
                    </div>
                  </div>
                </details>
              ))}

              {fallbackRelated.length > 0 && (
                <details className="insight-details">
                  <summary>Mục liên quan</summary>
                  <div className="insight-details-body">
                    <div className="insight-item-grid">
                      {fallbackRelated.map((item) => (
                        <button
                          key={`${item.kind}-${item.name}`}
                          type="button"
                          className="insight-related-button"
                          onClick={() => onSelectRelated(item)}
                        >
                          <span className="insight-related-label">{item.label}</span>
                          {item.hint && <span className="insight-related-hint">{item.hint}</span>}
                        </button>
                      ))}
                    </div>
                  </div>
                </details>
              )}

              {orderedGroups.length === 0 && fallbackRelated.length === 0 && (
                <p className="insight-empty-note">Chưa có mục liên quan cho nội dung này.</p>
              )}
            </section>
          )}
        </div>

        {insight.context.palaceName && onAnalyzePalace && (
          <div className="insight-drawer-footer">
            <button
              type="button"
              className="btn btn-primary btn-block"
              onClick={() => {
                const palaceName = insight.context.palaceName;
                if (!palaceName) return;
                onClose();
                onAnalyzePalace(palaceName);
              }}
            >
              <Icon name="sparkles" size={17} />
              Luận giải cung {insight.context.palaceName} bằng AI
            </button>
          </div>
        )}
      </aside>
    </div>
  );
};
