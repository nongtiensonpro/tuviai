/**
 * AstroApp.tsx
 * Thành phần gắn kết luồng chính: nhập thông tin → mệnh bàn → tra cứu → luận giải AI.
 */
import React, { Suspense, lazy, startTransition, useEffect, useState } from 'react';
import { BirthForm, type BirthInfo } from './BirthForm';
import type { ZiweiChart, PalaceName } from '../core/types/ZiweiTypes';
import { ChartWorkerService } from '../services/ChartWorkerService';
import { Icon } from './ui/Icon';

const ZiWeiBoard = lazy(async () => {
  const module = await import('./ZiWeiBoard');
  return { default: module.ZiWeiBoard };
});

const AnalysisPanel = lazy(async () => {
  const module = await import('./AnalysisPanel');
  return { default: module.AnalysisPanel };
});

const ANALYSIS_SCROLL_OPTIONS: ScrollIntoViewOptions = {
  behavior: 'smooth',
  block: 'start',
};

function getScrollOptions(): ScrollIntoViewOptions {
  if (typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    return { behavior: 'auto', block: 'start' };
  }
  return ANALYSIS_SCROLL_OPTIONS;
}

export const AstroApp: React.FC = () => {
  const [chart, setChart] = useState<ZiweiChart | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string>('');
  const [activePalace, setActivePalace] = useState<PalaceName | undefined>();
  const [shouldLoadAnalysisPanel, setShouldLoadAnalysisPanel] = useState(false);

  const handleGenerateChart = (info: BirthInfo) => {
    if (isLoading) {
      return;
    }

    void (async () => {
      setIsLoading(true);
      setError('');

      try {
        const newChart = await ChartWorkerService.buildChart(info);

        startTransition(() => {
          setActivePalace(undefined);
          setShouldLoadAnalysisPanel(false);
          setChart(newChart);
        });
      } catch (err: unknown) {
        const message = err instanceof Error
          ? err.message
          : 'Không thể tính toán mệnh bàn. Vui lòng thử lại.';
        setError(message);
      } finally {
        setIsLoading(false);
      }
    })();
  };

  const handleResetChart = () => {
    startTransition(() => {
      setActivePalace(undefined);
      setShouldLoadAnalysisPanel(false);
      setChart(null);
      setError('');
    });
  };

  const handleLoadAnalysisPanel = () => {
    setShouldLoadAnalysisPanel(true);
  };

  const handlePalaceClick = (palaceName: PalaceName) => {
    setActivePalace(palaceName === activePalace ? undefined : palaceName);
  };

  const handleAnalyzePalace = (palaceName: PalaceName) => {
    setActivePalace(palaceName);
    setShouldLoadAnalysisPanel(true);
    window.setTimeout(() => {
      document.getElementById('section-ai')?.scrollIntoView(getScrollOptions());
    }, 80);
  };

  useEffect(() => {
    window.dispatchEvent(new CustomEvent('tuviai:view-change', {
      detail: { hasChart: Boolean(chart) },
    }));
  }, [chart]);

  useEffect(() => {
    const handleOpenAnalysis = () => {
      if (!chart) {
        return;
      }
      setShouldLoadAnalysisPanel(true);
      window.setTimeout(() => {
        document.getElementById('section-ai')?.scrollIntoView(getScrollOptions());
      }, 60);
    };

    window.addEventListener('tuviai:open-analysis', handleOpenAnalysis);
    return () => window.removeEventListener('tuviai:open-analysis', handleOpenAnalysis);
  }, [chart]);

  useEffect(() => {
    if (!chart) {
      return;
    }

    requestAnimationFrame(() => {
      document.getElementById('section-board')?.scrollIntoView(getScrollOptions());
    });
  }, [chart]);

  const boardLoadingFallback = (
    <div className="loading-inline mx-auto" role="status">
      <span className="spinner" aria-hidden="true"></span>
      <span>Đang tải giao diện mệnh bàn...</span>
    </div>
  );

  const analysisLoadingFallback = (
    <div className="analysis-loading-inline" role="status">
      <span className="spinner" aria-hidden="true"></span>
      <p>Đang chuẩn bị phần luận giải...</p>
    </div>
  );

  return (
    <div className="app-stack">
      {!chart && (
        <section className="w-full" aria-label="Nhập thông tin sinh">
          <BirthForm onSubmit={handleGenerateChart} isLoading={isLoading} />

          {isLoading && (
            <div className="loading-inline" role="status" aria-live="polite">
              <span className="spinner" aria-hidden="true"></span>
              <span>Đang tính toán lá số từ ngày giờ bạn đã nhập...</span>
            </div>
          )}

          {error && (
            <div className="mx-auto mt-4 w-full max-w-[780px] alert alert-error" role="alert">
              <Icon name="alert" />
              <div>
                <p className="m-0 font-semibold">Chưa thể lập lá số</p>
                <p className="mt-1 mb-0">{error}</p>
              </div>
            </div>
          )}
        </section>
      )}

      {chart && (
        <section id="section-board" className="board-shell">
          <div className="board-header">
            <div>
              <p className="eyebrow">Kết quả</p>
              <h2 className="board-title">Mệnh bàn Tử Vi</h2>
            </div>
            <div className="board-tools">
              <button
                type="button"
                onClick={handleResetChart}
                className="btn btn-secondary btn-sm"
              >
                <Icon name="arrow-left" size={16} />
                Đổi thông tin
              </button>
            </div>
          </div>

          <Suspense fallback={boardLoadingFallback}>
            <ZiWeiBoard
              chart={chart}
              activePalace={activePalace}
              onPalaceClick={handlePalaceClick}
              onAnalyzePalace={handleAnalyzePalace}
            />
          </Suspense>

          <div id="section-ai" className="analysis-section">
            {shouldLoadAnalysisPanel ? (
              <Suspense fallback={analysisLoadingFallback}>
                <AnalysisPanel
                  chart={chart}
                  targetPalaceName={activePalace}
                  onNavigateFocus={(focusArea) => {
                    setActivePalace(focusArea === 'overall' ? undefined : focusArea);
                  }}
                />
              </Suspense>
            ) : (
              <div className="analysis-teaser surface">
                <div className="analysis-teaser-copy">
                  <p className="eyebrow">Luận giải AI</p>
                  <h3 className="section-title mt-1.5 text-[length:1.2rem]">
                    Cần góc nhìn sâu hơn?
                  </h3>
                  <p className="section-desc">
                    Bắt đầu miễn phí, không cần nhập key. Nếu hết lượt miễn phí,
                    bạn có thể chờ lượt mới hoặc dùng API Key riêng để tiếp tục ngay.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleLoadAnalysisPanel}
                  className="btn btn-primary"
                >
                  <Icon name="sparkles" size={17} />
                  Mở luận giải AI
                </button>
              </div>
            )}
          </div>

          <p className="mt-6 text-center text-xs text-[var(--color-text-subtle)]">
            Mệnh bàn được tính toán trên thiết bị. Phần luận giải do AI hỗ trợ.
          </p>
        </section>
      )}
    </div>
  );
};
