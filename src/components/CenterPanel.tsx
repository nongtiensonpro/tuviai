/**
 * CenterPanel.tsx — thông tin cốt lõi của lá số ở trung tâm bàn 4×4.
 * Gom thành 3 nhóm dễ đọc; hiệu chỉnh thiên văn nằm trong mục mở rộng.
 */
import React from 'react';
import type { InsightStarSelection, InsightTermSelection, ZiweiChart } from '../core/types/ZiweiTypes';
import { getGlossaryDescription } from '../data/GlossaryDescriptions';
import { getStarDescription } from '../data/StarDescriptions';

interface CenterPanelProps {
  chart: ZiweiChart;
  showAdvancedTime?: boolean;
  onGlossaryClick?: (selection: InsightTermSelection) => void;
  onStarClick?: (selection: InsightStarSelection) => void;
}

export const CenterPanel: React.FC<CenterPanelProps> = ({
  chart,
  showAdvancedTime = false,
  onGlossaryClick,
  onStarClick,
}) => {
  const {
    solarDate, lunarDate,
    namCanChi, tenCuc, banMenh,
    amDuongNamNu, amDuongLy, menhCucSinhKhac,
    menhChu, thanChu, gender,
  } = chart;

  const glossarySelection = (name: string): InsightTermSelection => ({ name });
  const starSelection = (name: string): InsightStarSelection => ({ name });

  const hourText = `${String(solarDate.hour).padStart(2, '0')}:${String(solarDate.minute ?? 0).padStart(2, '0')}`;
  const lunarMonthLabel = `${lunarDate.month}${lunarDate.isLeap ? ' nhuận' : ''}`;
  const hasAdvancedTime = Boolean(
    solarDate.isTrueSolarTimeApplied
    || solarDate.isHistoricalTimezoneApplied
    || (solarDate.birthPlace && solarDate.birthPlace !== 'none'),
  );

  return (
    <div className="palace-center">
      <div className="center-heading">
        <h3 className="center-title">Lá số Tử Vi</h3>
        <span className="center-subtitle">{gender === 'male' ? 'Nam' : 'Nữ'}</span>
      </div>

      <div className="center-groups">
        <section className="center-group">
          <h4 className="center-group-title">Thời gian</h4>
          <dl className="center-grid">
            <div className="center-row">
              <dt>Dương lịch</dt>
              <dd>
                {solarDate.day}/{solarDate.month}/{solarDate.year}
                <span className="text-[var(--color-text-subtle)]"> · {hourText}</span>
              </dd>
            </div>
            <div className="center-row">
              <dt>Âm lịch</dt>
              <dd>
                Ngày {lunarDate.day}, tháng {lunarMonthLabel}
                <span className="text-[var(--color-text-subtle)]"> · Giờ {lunarDate.hourChi}</span>
              </dd>
            </div>
          </dl>
        </section>

        <section className="center-group">
          <h4 className="center-group-title">Bản mệnh</h4>
          <dl className="center-grid">
            <div className="center-row">
              <dt>Năm sinh</dt>
              <dd>
                <button
                  type="button"
                  title={getGlossaryDescription(namCanChi.displayName)}
                  onClick={() => onGlossaryClick?.(glossarySelection(namCanChi.displayName))}
                  className="center-link text-gold"
                >
                  {namCanChi.displayName}
                </button>
              </dd>
            </div>
            <div className="center-row">
              <dt>Bản mệnh</dt>
              <dd>
                <button
                  type="button"
                  title={getGlossaryDescription('Bản Mệnh')}
                  onClick={() => onGlossaryClick?.(glossarySelection('Bản Mệnh'))}
                  className="center-link"
                >
                  {banMenh}
                </button>
              </dd>
            </div>
            <div className="center-row">
              <dt>Âm dương</dt>
              <dd>
                <button
                  type="button"
                  title={getGlossaryDescription(amDuongNamNu)}
                  onClick={() => onGlossaryClick?.(glossarySelection(amDuongNamNu))}
                  className="center-link"
                >
                  {amDuongNamNu}
                </button>
                <span className="block text-[0.68rem] text-[var(--color-text-subtle)]">
                  <button
                    type="button"
                    title={getGlossaryDescription(amDuongLy)}
                    onClick={() => onGlossaryClick?.(glossarySelection(amDuongLy))}
                    className="center-link text-[0.68rem] font-normal text-inherit"
                  >
                    {amDuongLy}
                  </button>
                </span>
              </dd>
            </div>
          </dl>
        </section>

        <section className="center-group">
          <h4 className="center-group-title">Cục &amp; chủ tinh</h4>
          <dl className="center-grid">
            <div className="center-row">
              <dt>Mệnh cục</dt>
              <dd>
                <button
                  type="button"
                  title={getGlossaryDescription(tenCuc)}
                  onClick={() => onGlossaryClick?.(glossarySelection(tenCuc))}
                  className="center-link"
                >
                  {tenCuc}
                </button>
                <span className="block text-[0.68rem] text-[var(--color-text-subtle)]">
                  {menhCucSinhKhac}
                </span>
              </dd>
            </div>
            <div className="center-row">
              <dt>Chủ tinh</dt>
              <dd className="center-chips">
                <span>
                  <button
                    type="button"
                    title={getGlossaryDescription('Mệnh Chủ')}
                    onClick={() => onGlossaryClick?.(glossarySelection('Mệnh Chủ'))}
                    className="center-link text-[var(--color-text-muted)]"
                  >
                    Mệnh:
                  </button>{' '}
                  <button
                    type="button"
                    title={getStarDescription(menhChu)}
                    onClick={() => onStarClick?.(starSelection(menhChu))}
                    className="center-link"
                  >
                    {menhChu}
                  </button>
                </span>
                <span className="text-[var(--color-text-subtle)]">·</span>
                <span>
                  <button
                    type="button"
                    title={getGlossaryDescription('Thân Chủ')}
                    onClick={() => onGlossaryClick?.(glossarySelection('Thân Chủ'))}
                    className="center-link text-[var(--color-text-muted)]"
                  >
                    Thân:
                  </button>{' '}
                  <button
                    type="button"
                    title={getStarDescription(thanChu)}
                    onClick={() => onStarClick?.(starSelection(thanChu))}
                    className="center-link"
                  >
                    {thanChu}
                  </button>
                </span>
              </dd>
            </div>
          </dl>
        </section>
      </div>

      {hasAdvancedTime && (
        <details className="center-details" open={showAdvancedTime || undefined}>
          <summary>Hiệu chỉnh giờ sinh</summary>
          <div className="center-details-body">
            {solarDate.birthPlace && (
              <p>
                Nơi sinh: {solarDate.birthPlace}
                {typeof solarDate.longitude === 'number' ? ` (${solarDate.longitude.toFixed(2)}°E)` : ''}
              </p>
            )}
            {typeof solarDate.timezoneUsed === 'number' && (
              <p>Múi giờ tính toán: UTC+{solarDate.timezoneUsed}</p>
            )}
            {solarDate.isTrueSolarTimeApplied && (
              <>
                <p>
                  Hiệu chỉnh: EOT {solarDate.eot ?? 0}m, kinh độ {solarDate.longitudeOffset ?? 0}m.
                </p>
                <p className="text-gold">
                  Giờ Mặt Trời thực: {String(solarDate.trueSolarHour ?? solarDate.hour).padStart(2, '0')}:
                  {String(solarDate.trueSolarMinute ?? solarDate.minute ?? 0).padStart(2, '0')} (Giờ {lunarDate.hourChi})
                </p>
              </>
            )}
          </div>
        </details>
      )}

      <p className="center-hint">
        Chọn tên cung để làm nổi bật, biểu tượng thông tin để xem chi tiết.
      </p>
    </div>
  );
};
