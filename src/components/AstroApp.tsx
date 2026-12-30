/**
 * AstroApp.tsx
 * Thành phần gắn kết luồng chính: nhập thông tin → mệnh bàn → tra cứu → luận giải AI.
 */
import React, { Suspense, lazy, startTransition, useEffect, useState } from 'react';
import { BirthForm, type BirthInfo } from './BirthForm';
import type { ZiweiChart, PalaceName } from '../core/types/ZiweiTypes';
import { ChartWorkerService } from '../services/ChartWorkerService';
import { ChartPreferencesService } from '../services/ChartPreferencesService';
import { decodeBirthInfoFromHash } from '../services/ChartExportService';
import { ChartHeader } from './chart/ChartHeader';
import { ChartPrintView } from './chart/ChartPrintView';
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

function getInitialBirthInfo(): BirthInfo | null {
  if (typeof window === 'undefined') {
    return null;
  }

  const sharedInfo = decodeBirthInfoFromHash(window.location.hash);
  if (sharedInfo) {
    return sharedInfo;
  }

  const preferences = ChartPreferencesService.load();
  return preferences.rememberBirthInfo ? ChartPreferencesService.loadSavedBirthInfo() : null;
}

export const AstroApp: React.FC = () => {
  const [chart, setChart] = useState<ZiweiChart | null>(null);
  const [birthInfo, setBirthInfo] = useState<BirthInfo | null>(() => getInitialBirthInfo());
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
          setBirthInfo(info);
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
          <BirthForm
            onSubmit={handleGenerateChart}
            isLoading={isLoading}
            initialInfo={birthInfo}
          />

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
          <ChartHeader chart={chart} onReset={handleResetChart} />

          <Suspense fallback={boardLoadingFallback}>
            <ZiWeiBoard
              chart={chart}
              birthInfo={birthInfo}
              activePalace={activePalace}
              onPalaceClick={handlePalaceClick}
              onAnalyzePalace={handleAnalyzePalace}
            />
          </Suspense>

          <ChartPrintView chart={chart} />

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
