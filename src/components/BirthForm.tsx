/**
 * BirthForm.tsx — Form nhập thông tin sinh theo hướng hiện đại, dễ đọc.
 * - Nơi sinh dùng combobox tìm kiếm thay cho dropdown 63 tỉnh thành.
 * - Có tóm tắt xem lại trước khi tạo lá số.
 * - Có tuỳ chọn nhớ thông tin trên thiết bị (mặc định tắt).
 */
import React, { useMemo, useRef, useState } from 'react';
import { VIETNAM_CITIES } from '../core/calendar/AstronomicalData';
import type { BirthInfo } from '../core/types/ZiweiTypes';
import { ChartPreferencesService } from '../services/ChartPreferencesService';
import { SearchableSelect, type SearchableOption } from './ui/SearchableSelect';

export type { BirthInfo } from '../core/types/ZiweiTypes';

interface BirthFormProps {
  onSubmit: (info: BirthInfo) => void;
  isLoading?: boolean;
  initialInfo?: BirthInfo | null;
}

type ErrorField = 'date' | 'time' | 'longitude' | 'general' | null;

const QUICK_FILLS = [
  { label: '1/1/1990 · Hà Nội', day: 1, month: 1, year: 1990, hourMode: 'chi' as const, hourIndex: 6, birthPlace: 'Hà Nội' },
  { label: '15/4/1968 · Sài Gòn', day: 15, month: 4, year: 1968, hourMode: 'exact' as const, exactHour: 0, exactMinute: 30, birthPlace: 'TP. Hồ Chí Minh' },
  { label: '20/3/2000 · Đà Nẵng', day: 20, month: 3, year: 2000, hourMode: 'exact' as const, exactHour: 10, exactMinute: 50, birthPlace: 'Đà Nẵng' },
];

const QUICK_PLACES = ['Hà Nội', 'TP. Hồ Chí Minh', 'Đà Nẵng'];

const CITY_SEARCH_ALIASES: Record<string, string[]> = {
  'Hà Nội': ['hn', 'ha noi', 'hanoi'],
  'TP. Hồ Chí Minh': ['hcm', 'tphcm', 'sai gon', 'saigon', 'sg', 'ho chi minh'],
  'Đà Nẵng': ['dn', 'da nang'],
  'Hải Phòng': ['hp', 'hai phong'],
  'Cần Thơ': ['ct', 'can tho'],
  'Quảng Ninh': ['qn', 'quang ninh'],
  'Khánh Hòa': ['kh', 'nha trang', 'khanh hoa'],
  'Lâm Đồng (Đà Lạt)': ['ld', 'da lat', 'lam dong'],
  'Bà Rịa - Vũng Tàu': ['vt', 'vung tau', 'ba ria'],
  'Thừa Thiên Huế': ['hue', 'thua thien hue'],
};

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

function pad2(value: number): string {
  return String(value).padStart(2, '0');
}

export const BirthForm: React.FC<BirthFormProps> = ({ onSubmit, isLoading, initialInfo }) => {
  const initial = initialInfo ?? null;
  const initialPreferences = ChartPreferencesService.load();

  const [day, setDay] = useState<string>(initial ? String(initial.day) : '');
  const [month, setMonth] = useState<string>(initial ? String(initial.month) : '');
  const [year, setYear] = useState<string>(initial ? String(initial.year) : '');

  const [hourMode, setHourMode] = useState<'exact' | 'chi'>(initial?.hourMode ?? 'chi');
  const [hourIndex, setHourIndex] = useState<number>(initial?.hourIndex ?? 6);
  const [exactHour, setExactHour] = useState<string>(String(initial?.exactHour ?? 12));
  const [exactMinute, setExactMinute] = useState<string>(String(initial?.exactMinute ?? 0));

  const [birthPlace, setBirthPlace] = useState<string>(initial?.birthPlace ?? 'Hà Nội');
  const [leapMonthMode, setLeapMonthMode] = useState<'first_half' | 'prev' | 'next' | 'none'>(initial?.leapMonthMode ?? 'first_half');
  const [customLongitude, setCustomLongitude] = useState<string>(String(initial?.customLongitude ?? 105.0));

  const [gender, setGender] = useState<'male' | 'female'>(initial?.gender ?? 'male');
  const [rememberInfo, setRememberInfo] = useState<boolean>(initialPreferences.rememberBirthInfo);
  const [error, setError] = useState<string>('');
  const [errorField, setErrorField] = useState<ErrorField>(null);
  const sampleMenuRef = useRef<HTMLDetailsElement | null>(null);

  const sortedCities = useMemo(
    () => [...VIETNAM_CITIES].sort((a, b) => a.name.localeCompare(b.name, 'vi')),
    [],
  );

  const placeOptions = useMemo<SearchableOption[]>(() => [
    {
      value: 'none',
      label: 'Không hiệu chỉnh',
      description: 'Dùng mặc định múi giờ 105°E',
      keywords: ['khong', 'none', 'mac dinh'],
    },
    {
      value: 'manual',
      label: 'Tự nhập kinh độ',
      description: 'Nhập kinh độ thủ công',
      keywords: ['manual', 'kinh do', 'thu cong'],
    },
    ...sortedCities.map((city) => ({
      value: city.name,
      label: city.name,
      description: `${city.longitude.toFixed(2)}°E`,
      keywords: CITY_SEARCH_ALIASES[city.name] ?? [],
    })),
  ], [sortedCities]);

  const placeSummary = birthPlace === 'none'
    ? 'Không hiệu chỉnh'
    : birthPlace === 'manual'
      ? `${customLongitude || '--'}°E`
      : birthPlace;

  const hourSummary = hourMode === 'chi'
    ? HOUR_OPTIONS.find((item) => item.value === hourIndex)?.label ?? 'Giờ Địa Chi'
    : `${pad2(Number(exactHour) || 0)}:${pad2(Number(exactMinute) || 0)}`;

  const summaryText = [
    `${day || '--'}/${month || '--'}/${year || '----'}`,
    hourSummary,
    placeSummary,
    gender === 'male' ? 'Nam' : 'Nữ',
  ].join(' · ');

  const setFormError = (field: ErrorField, message: string) => {
    setErrorField(field);
    setError(message);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setErrorField(null);

    const d = parseInt(day, 10);
    const m = parseInt(month, 10);
    const y = parseInt(year, 10);

    if (Number.isNaN(d) || Number.isNaN(m) || Number.isNaN(y)) {
      setFormError('date', 'Vui lòng nhập đầy đủ ngày, tháng và năm sinh.');
      return;
    }
    if (y < 1900 || y > 2100) {
      setFormError('date', 'Năm sinh cần nằm trong khoảng 1900–2100.');
      return;
    }
    if (m < 1 || m > 12 || d < 1 || d > 31 || !isValidCalendarDate(d, m, y)) {
      setFormError('date', 'Ngày tháng năm sinh chưa hợp lệ. Vui lòng kiểm tra lại.');
      return;
    }

    let h = 12;
    let min = 0;

    if (hourMode === 'exact') {
      h = parseInt(exactHour, 10);
      min = parseInt(exactMinute, 10);
      if (Number.isNaN(h) || Number.isNaN(min) || h < 0 || h > 23 || min < 0 || min > 59) {
        setFormError('time', 'Giờ sinh cần nằm trong khoảng 0–23 và phút 0–59.');
        return;
      }
    }

    let longitudeVal = 105.0;
    if (birthPlace === 'manual') {
      longitudeVal = parseFloat(customLongitude);
      if (Number.isNaN(longitudeVal) || longitudeVal < -180 || longitudeVal > 180) {
        setFormError('longitude', 'Kinh độ cần nằm trong khoảng -180° đến 180°.');
        return;
      }
    }

    const info: BirthInfo = {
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
    };

    ChartPreferencesService.update({ rememberBirthInfo: rememberInfo });
    if (rememberInfo) {
      ChartPreferencesService.saveBirthInfo(info);
    } else {
      ChartPreferencesService.clearSavedBirthInfo();
    }

    onSubmit(info);
  };

  const handleRememberChange = (checked: boolean) => {
    setRememberInfo(checked);
    ChartPreferencesService.setRememberBirthInfo(checked);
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
    setErrorField(null);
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
                    aria-invalid={errorField === 'date'}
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
                    aria-invalid={errorField === 'date'}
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
                    aria-invalid={errorField === 'date'}
                    required
                  />
                </div>
              </div>
              <p className="field-hint">Nhập theo ngày dương lịch trên giấy tờ.</p>
              {errorField === 'date' && error && <p className="field-error" role="alert">{error}</p>}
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
                  {hourIndex === 0 && (
                    <p className="field-hint">
                      Giờ Tý bắt đầu từ 23:00 hôm trước đến 01:00 hôm sau. Nếu sinh sau 23:00, nhập giờ chính xác để hệ thống tự xử lý.
                    </p>
                  )}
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
                      aria-invalid={errorField === 'time'}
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
                      aria-invalid={errorField === 'time'}
                      required
                    />
                  </div>
                </div>
              )}
              {errorField === 'time' && error && <p className="field-error" role="alert">{error}</p>}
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
              <label className="label" htmlFor="input-place">Tỉnh thành nơi sinh</label>
              <SearchableSelect
                id="input-place"
                value={birthPlace}
                options={placeOptions}
                onChange={setBirthPlace}
                placeholder="Gõ để tìm tỉnh/thành..."
              />
              <div className="place-quick-picks" aria-label="Chọn nhanh tỉnh thành">
                {QUICK_PLACES.map((place) => (
                  <button
                    key={place}
                    type="button"
                    className={`quick-pick ${birthPlace === place ? 'is-active' : ''}`}
                    onClick={() => setBirthPlace(place)}
                    aria-pressed={birthPlace === place}
                  >
                    {place}
                  </button>
                ))}
              </div>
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
                    aria-invalid={errorField === 'longitude'}
                    required
                  />
                  {errorField === 'longitude' && error && <p className="field-error" role="alert">{error}</p>}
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

          {errorField === 'general' && error && (
            <div className="alert alert-error" role="alert">
              <span>{error}</span>
            </div>
          )}

          <div className="form-summary" aria-live="polite">
            <span className="form-summary-label">Xem lại</span>
            <span className="form-summary-value">{summaryText}</span>
          </div>

          <div className="form-footer">
            <div className="form-footer-secondary">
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

              <label className="remember-check">
                <input
                  type="checkbox"
                  checked={rememberInfo}
                  onChange={(event) => handleRememberChange(event.target.checked)}
                />
                <span>Nhớ thông tin trên thiết bị này</span>
              </label>
            </div>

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
