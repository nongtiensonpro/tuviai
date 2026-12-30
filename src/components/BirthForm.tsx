/**
 * BirthForm.tsx — Form nhập thông tin sinh gọn, ưu tiên các trường cần thiết.
 * Các tùy chọn chuyên sâu nằm trong mục "Tùy chọn nâng cao".
 */
import React, { useRef, useState } from 'react';
import { VIETNAM_CITIES } from '../core/calendar/AstronomicalData';

export interface BirthInfo {
  day: number;
  month: number;
  year: number;
  gender: 'male' | 'female';
  hourMode: 'exact' | 'chi';
  hourIndex?: number;
  exactHour?: number;
  exactMinute?: number;
  birthPlace: string;
  customLongitude?: number;
  /** Quy tắc an sao tháng nhuận — mặc định 'first_half' (sách VN truyền thống) */
  leapMonthMode?: 'first_half' | 'prev' | 'next' | 'none';
}

interface BirthFormProps {
  onSubmit: (info: BirthInfo) => void;
  isLoading?: boolean;
}

const QUICK_FILLS = [
  { label: '1/1/1990 · Hà Nội', day: 1, month: 1, year: 1990, hourMode: 'chi' as const, hourIndex: 6, birthPlace: 'Hà Nội' },
  { label: '15/4/1968 · Sài Gòn', day: 15, month: 4, year: 1968, hourMode: 'exact' as const, exactHour: 0, exactMinute: 30, birthPlace: 'TP. Hồ Chí Minh' },
  { label: '20/3/2000 · Đà Nẵng', day: 20, month: 3, year: 2000, hourMode: 'exact' as const, exactHour: 10, exactMinute: 50, birthPlace: 'Đà Nẵng' },
];

const HOUR_OPTIONS = [
  { value: 0, label: 'Tý (23:00–01:00)' },
  { value: 1, label: 'Sửu (01:00–03:00)' },
  { value: 2, label: 'Dần (03:00–05:00)' },
  { value: 3, label: 'Mão (05:00–07:00)' },
  { value: 4, label: 'Thìn (07:00–09:00)' },
  { value: 5, label: 'Tỵ (09:00–11:00)' },
  { value: 6, label: 'Ngọ (11:00–13:00)' },
  { value: 7, label: 'Mùi (13:00–15:00)' },
  { value: 8, label: 'Thân (15:00–17:00)' },
  { value: 9, label: 'Dậu (17:00–19:00)' },
  { value: 10, label: 'Tuất (19:00–21:00)' },
  { value: 11, label: 'Hợi (21:00–23:00)' },
];

function isValidCalendarDate(day: number, month: number, year: number): boolean {
  const date = new Date(year, month - 1, day);
  return date.getFullYear() === year
    && date.getMonth() === month - 1
    && date.getDate() === day;
}

export const BirthForm: React.FC<BirthFormProps> = ({ onSubmit, isLoading }) => {
  const [day, setDay] = useState<string>('');
  const [month, setMonth] = useState<string>('');
  const [year, setYear] = useState<string>('');

  const [hourMode, setHourMode] = useState<'exact' | 'chi'>('chi');
  const [hourIndex, setHourIndex] = useState<number>(6);
  const [exactHour, setExactHour] = useState<string>('12');
  const [exactMinute, setExactMinute] = useState<string>('0');

  const [birthPlace, setBirthPlace] = useState<string>('Hà Nội');
  const [leapMonthMode, setLeapMonthMode] = useState<'first_half' | 'prev' | 'next' | 'none'>('first_half');
  const [customLongitude, setCustomLongitude] = useState<string>('105.0');

  const [gender, setGender] = useState<'male' | 'female'>('male');
  const [error, setError] = useState<string>('');
  const sampleMenuRef = useRef<HTMLDetailsElement | null>(null);

  const sortedCities = [...VIETNAM_CITIES].sort((a, b) => a.name.localeCompare(b.name, 'vi'));

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const d = parseInt(day, 10);
    const m = parseInt(month, 10);
    const y = parseInt(year, 10);

    if (Number.isNaN(d) || Number.isNaN(m) || Number.isNaN(y)) {
      setError('Vui lòng nhập đầy đủ ngày, tháng và năm sinh.');
      return;
    }
    if (y < 1900 || y > 2100) {
      setError('Năm sinh cần nằm trong khoảng 1900–2100.');
      return;
    }
    if (m < 1 || m > 12 || d < 1 || d > 31 || !isValidCalendarDate(d, m, y)) {
      setError('Ngày tháng năm sinh chưa hợp lệ. Vui lòng kiểm tra lại.');
      return;
    }

    let h = 12;
    let min = 0;

    if (hourMode === 'exact') {
      h = parseInt(exactHour, 10);
      min = parseInt(exactMinute, 10);
      if (Number.isNaN(h) || Number.isNaN(min) || h < 0 || h > 23 || min < 0 || min > 59) {
        setError('Giờ sinh cần nằm trong khoảng 0–23 và phút 0–59.');
        return;
      }
    }

    let longitudeVal = 105.0;
    if (birthPlace === 'manual') {
      longitudeVal = parseFloat(customLongitude);
      if (Number.isNaN(longitudeVal) || longitudeVal < -180 || longitudeVal > 180) {
        setError('Kinh độ cần nằm trong khoảng -180° đến 180°.');
        return;
      }
    }

    onSubmit({
      day: d,
      month: m,
      year: y,
      gender,
      hourMode,
      hourIndex: hourMode === 'chi' ? hourIndex : undefined,
      exactHour: hourMode === 'exact' ? h : undefined,
      exactMinute: hourMode === 'exact' ? min : undefined,
      birthPlace,
      customLongitude: birthPlace === 'manual' ? longitudeVal : undefined,
      leapMonthMode,
    });
  };

  const handleQuickFill = (q: typeof QUICK_FILLS[number]) => {
    setDay(String(q.day));
    setMonth(String(q.month));
    setYear(String(q.year));
    setHourMode(q.hourMode);

    if (q.hourMode === 'chi') {
      setHourIndex(q.hourIndex ?? 6);
    } else {
      setExactHour(String(q.exactHour ?? 12));
      setExactMinute(String(q.exactMinute ?? 0));
    }

    setBirthPlace(q.birthPlace);
    setError('');
    sampleMenuRef.current?.removeAttribute('open');
  };

  return (
    <div id="birth-form-container" className="w-full">
      <div className="form-card surface">
        <div className="form-heading">
          <p className="eyebrow">Thông tin sinh</p>
          <h2 className="form-title">Nhập ngày giờ sinh</h2>
          <p className="form-description">
            Chỉ cần các thông tin cơ bản. Hệ thống sẽ tự hiệu chỉnh giờ Mặt Trời
            thực theo nơi sinh nếu bạn chọn tỉnh/thành.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="birth-form" noValidate>
          <div className="form-grid">
            <fieldset className="fieldset">
              <legend className="fieldset-legend">Ngày sinh dương lịch</legend>
              <div className="date-grid">
                <div>
                  <label className="label" htmlFor="input-day">Ngày</label>
                  <input
                    id="input-day"
                    type="number"
                    inputMode="numeric"
                    min="1"
                    max="31"
                    placeholder="DD"
                    className="input"
                    value={day}
                    onChange={e => setDay(e.target.value)}
                    required
                  />
                </div>
                <div>
                  <label className="label" htmlFor="input-month">Tháng</label>
                  <input
                    id="input-month"
                    type="number"
                    inputMode="numeric"
                    min="1"
                    max="12"
                    placeholder="MM"
                    className="input"
                    value={month}
                    onChange={e => setMonth(e.target.value)}
                    required
                  />
                </div>
                <div>
                  <label className="label" htmlFor="input-year">Năm</label>
                  <input
                    id="input-year"
                    type="number"
                    inputMode="numeric"
                    min="1900"
                    max="2100"
                    placeholder="YYYY"
                    className="input"
                    value={year}
                    onChange={e => setYear(e.target.value)}
                    required
                  />
                </div>
              </div>
              <p className="field-hint">Nhập theo ngày dương lịch trên giấy tờ.</p>
            </fieldset>

            <fieldset className="fieldset">
              <legend className="fieldset-legend">Giờ sinh</legend>
              <div className="segmented" role="group" aria-label="Cách nhập giờ sinh">
                <button
                  type="button"
                  onClick={() => setHourMode('chi')}
                  className={`segment ${hourMode === 'chi' ? 'is-active' : ''}`}
                  aria-pressed={hourMode === 'chi'}
                >
                  Giờ Địa Chi
                </button>
                <button
                  type="button"
                  onClick={() => setHourMode('exact')}
                  className={`segment ${hourMode === 'exact' ? 'is-active' : ''}`}
                  aria-pressed={hourMode === 'exact'}
                >
                  Giờ và phút
                </button>
              </div>

              {hourMode === 'chi' ? (
                <div className="mt-3">
                  <label className="label" htmlFor="input-hour">Chọn giờ</label>
                  <select
                    id="input-hour"
                    className="input"
                    value={hourIndex}
                    onChange={e => setHourIndex(parseInt(e.target.value, 10))}
                  >
                    {HOUR_OPTIONS.map(h => (
                      <option key={h.value} value={h.value}>{h.label}</option>
                    ))}
                  </select>
                  <p className="field-hint">Nếu chỉ nhớ giờ Địa Chi, hệ thống dùng điểm giữa khung giờ để hiệu chỉnh.</p>
                </div>
              ) : (
                <div className="date-grid mt-3">
                  <div>
                    <label className="label" htmlFor="input-exact-hour">Giờ</label>
                    <input
                      id="input-exact-hour"
                      type="number"
                      inputMode="numeric"
                      min="0"
                      max="23"
                      placeholder="0–23"
                      className="input"
                      value={exactHour}
                      onChange={e => setExactHour(e.target.value)}
                      required
                    />
                  </div>
                  <div>
                    <label className="label" htmlFor="input-exact-minute">Phút</label>
                    <input
                      id="input-exact-minute"
                      type="number"
                      inputMode="numeric"
                      min="0"
                      max="59"
                      placeholder="0–59"
                      className="input"
                      value={exactMinute}
                      onChange={e => setExactMinute(e.target.value)}
                      required
                    />
                  </div>
                </div>
              )}
            </fieldset>

            <fieldset className="fieldset">
              <legend className="fieldset-legend">Giới tính</legend>
              <div className="choice-grid">
                <label className={`choice-card ${gender === 'male' ? 'is-active' : ''}`}>
                  <input
                    type="radio"
                    name="gender"
                    value="male"
                    checked={gender === 'male'}
                    onChange={() => setGender('male')}
                  />
                  <span>Nam</span>
                </label>
                <label className={`choice-card ${gender === 'female' ? 'is-active' : ''}`}>
                  <input
                    type="radio"
                    name="gender"
                    value="female"
                    checked={gender === 'female'}
                    onChange={() => setGender('female')}
                  />
                  <span>Nữ</span>
                </label>
              </div>
            </fieldset>

            <fieldset className="fieldset">
              <legend className="fieldset-legend">Nơi sinh</legend>
              <label className="sr-only" htmlFor="input-place">Tỉnh thành nơi sinh</label>
              <select
                id="input-place"
                className="input"
                value={birthPlace}
                onChange={e => setBirthPlace(e.target.value)}
              >
                <option value="none">Không hiệu chỉnh (mặc định 105°E)</option>
                <option value="manual">Tự nhập kinh độ...</option>
                <optgroup label="Tỉnh/Thành phố tại Việt Nam">
                  {sortedCities.map(c => (
                    <option key={c.name} value={c.name}>{c.name} ({c.longitude.toFixed(2)}°E)</option>
                  ))}
                </optgroup>
              </select>
              <p className="field-hint">Dùng để hiệu chỉnh giờ Mặt Trời thực theo nơi bạn sinh.</p>

              {birthPlace === 'manual' && (
                <div className="mt-3">
                  <label className="label" htmlFor="input-longitude">Kinh độ Đông (°E)</label>
                  <input
                    id="input-longitude"
                    type="number"
                    inputMode="decimal"
                    step="0.0001"
                    min="-180"
                    max="180"
                    placeholder="Ví dụ: 105.85"
                    className="input"
                    value={customLongitude}
                    onChange={e => setCustomLongitude(e.target.value)}
                    required
                  />
                </div>
              )}
            </fieldset>
          </div>

          <details className="advanced-panel">
            <summary>Tùy chọn nâng cao</summary>
            <div className="advanced-body">
              <div className="grid gap-4">
                <div>
                  <label className="label" htmlFor="select-leap-month-mode">
                    Quy tắc an sao tháng nhuận
                  </label>
                  <select
                    id="select-leap-month-mode"
                    className="input"
                    value={leapMonthMode}
                    onChange={e => setLeapMonthMode(e.target.value as 'first_half' | 'prev' | 'next' | 'none')}
                  >
                    <option value="first_half">Truyền thống VN (khuyên dùng)</option>
                    <option value="none">Theo chính số tháng nhuận</option>
                    <option value="prev">Cả tháng nhuận tính là tháng trước</option>
                    <option value="next">Cả tháng nhuận tính là tháng sau</option>
                  </select>
                  <p className="field-hint">
                    Chỉ ảnh hưởng khi bạn sinh vào tháng nhuận âm lịch.
                  </p>
                </div>

                <p className="field-hint">
                  Hệ thống tự hiệu chỉnh múi giờ lịch sử của Việt Nam và Phương
                  trình thời gian theo nơi sinh. Giờ Tý bắt đầu từ 23:00 hôm
                  trước đến 01:00 hôm sau.
                </p>
              </div>
            </div>
          </details>

          {error && (
            <div className="alert alert-error" role="alert">
              <span>{error}</span>
            </div>
          )}

          <div className="form-footer">
            <details ref={sampleMenuRef} className="sample-menu">
              <summary>Xem lá số mẫu</summary>
              <div className="sample-menu-panel">
                {QUICK_FILLS.map((q) => (
                  <button
                    key={q.label}
                    type="button"
                    onClick={() => handleQuickFill(q)}
                    className="sample-option"
                  >
                    {q.label}
                  </button>
                ))}
              </div>
            </details>

            <button
              type="submit"
              className="btn btn-primary w-full sm:w-auto"
              disabled={isLoading}
            >
              {isLoading ? (
                <>
                  <span className="spinner" aria-hidden="true"></span>
                  Đang tính toán...
                </>
              ) : (
                'Lập lá số'
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
