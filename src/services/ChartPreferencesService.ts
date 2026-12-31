import type { BirthInfo } from '../core/types/ZiweiTypes';

export type ChartViewMode = 'overview' | 'list' | 'board' | 'atlas' | 'cosmos';
export type ChartZoom = '80' | '100' | '125';

export interface ChartPreferences {
  viewMode: ChartViewMode;
  showAuxStars: boolean;
  showAdvancedTime: boolean;
  denseMode: boolean;
  zoom: ChartZoom;
  rememberBirthInfo: boolean;
}

export const DEFAULT_CHART_PREFERENCES: ChartPreferences = {
  viewMode: 'overview',
  showAuxStars: false,
  showAdvancedTime: false,
  denseMode: false,
  zoom: '100',
  rememberBirthInfo: false,
};

const PREFS_STORAGE_KEY = 'tuviai_chart_preferences_v1';
const BIRTH_INFO_STORAGE_KEY = 'tuviai_saved_birth_info_v1';

function getStorage(): Storage | null {
  if (typeof window === 'undefined' || !window.localStorage) {
    return null;
  }
  return window.localStorage;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object';
}

function parsePreferences(raw: string | null): ChartPreferences {
  if (!raw) {
    return { ...DEFAULT_CHART_PREFERENCES };
  }

  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed)) {
      return { ...DEFAULT_CHART_PREFERENCES };
    }

    const viewMode: ChartViewMode = parsed.viewMode === 'list'
      || parsed.viewMode === 'board'
      || parsed.viewMode === 'atlas'
      || parsed.viewMode === 'cosmos'
      ? parsed.viewMode
      : 'overview';
    const zoom: ChartZoom = parsed.zoom === '80' || parsed.zoom === '125' ? parsed.zoom : '100';

    return {
      viewMode,
      showAuxStars: parsed.showAuxStars === true,
      showAdvancedTime: parsed.showAdvancedTime === true,
      denseMode: parsed.denseMode === true,
      zoom,
      rememberBirthInfo: parsed.rememberBirthInfo === true,
    };
  } catch {
    return { ...DEFAULT_CHART_PREFERENCES };
  }
}

function parseBirthInfo(value: unknown): BirthInfo | null {
  if (!isRecord(value)) {
    return null;
  }

  const day = Number(value.day);
  const month = Number(value.month);
  const year = Number(value.year);
  const gender = value.gender === 'female' ? 'female' : value.gender === 'male' ? 'male' : null;
  const hourMode = value.hourMode === 'exact' || value.hourMode === 'chi' ? value.hourMode : null;
  const birthPlace = typeof value.birthPlace === 'string' ? value.birthPlace : null;

  if (
    !Number.isInteger(day) || day < 1 || day > 31
    || !Number.isInteger(month) || month < 1 || month > 12
    || !Number.isInteger(year) || year < 1900 || year > 2100
    || !gender || !hourMode || !birthPlace
  ) {
    return null;
  }

  const leapMonthMode = value.leapMonthMode === 'none'
    || value.leapMonthMode === 'prev'
    || value.leapMonthMode === 'next'
    ? value.leapMonthMode
    : 'first_half';

  return {
    day,
    month,
    year,
    gender,
    hourMode,
    hourIndex: typeof value.hourIndex === 'number' ? value.hourIndex : undefined,
    exactHour: typeof value.exactHour === 'number' ? value.exactHour : undefined,
    exactMinute: typeof value.exactMinute === 'number' ? value.exactMinute : undefined,
    birthPlace,
    customLongitude: typeof value.customLongitude === 'number' ? value.customLongitude : undefined,
    leapMonthMode,
  };
}

export class ChartPreferencesService {
  static load(): ChartPreferences {
    const storage = getStorage();
    if (!storage) {
      return { ...DEFAULT_CHART_PREFERENCES };
    }

    return parsePreferences(storage.getItem(PREFS_STORAGE_KEY));
  }

  static save(preferences: ChartPreferences): void {
    const storage = getStorage();
    if (!storage) {
      return;
    }

    try {
      storage.setItem(PREFS_STORAGE_KEY, JSON.stringify(preferences));
    } catch {
      // Bỏ qua nếu trình duyệt chặn localStorage.
    }
  }

  static update(partial: Partial<ChartPreferences>): ChartPreferences {
    const next = { ...this.load(), ...partial };
    this.save(next);
    return next;
  }

  static loadSavedBirthInfo(): BirthInfo | null {
    const storage = getStorage();
    if (!storage) {
      return null;
    }

    try {
      const raw = storage.getItem(BIRTH_INFO_STORAGE_KEY);
      if (!raw) {
        return null;
      }
      return parseBirthInfo(JSON.parse(raw));
    } catch {
      return null;
    }
  }

  static saveBirthInfo(info: BirthInfo): void {
    const storage = getStorage();
    if (!storage) {
      return;
    }

    try {
      storage.setItem(BIRTH_INFO_STORAGE_KEY, JSON.stringify(info));
    } catch {
      // Bỏ qua nếu không lưu được.
    }
  }

  static clearSavedBirthInfo(): void {
    getStorage()?.removeItem(BIRTH_INFO_STORAGE_KEY);
  }

  static setRememberBirthInfo(remember: boolean): void {
    this.update({ rememberBirthInfo: remember });
    if (!remember) {
      this.clearSavedBirthInfo();
    }
  }
}
