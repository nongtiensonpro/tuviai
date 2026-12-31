/** @jest-environment jsdom */
import { ChartPreferencesService, DEFAULT_CHART_PREFERENCES } from '@services/ChartPreferencesService';
import type { BirthInfo } from '@core/types/ZiweiTypes';

const sampleBirthInfo: BirthInfo = {
  day: 1,
  month: 1,
  year: 1990,
  gender: 'male',
  hourMode: 'chi',
  hourIndex: 6,
  birthPlace: 'Hà Nội',
  leapMonthMode: 'first_half',
};

describe('ChartPreferencesService', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('returns defaults when storage is empty', () => {
    expect(ChartPreferencesService.load()).toEqual(DEFAULT_CHART_PREFERENCES);
  });

  it('saves and normalizes chart preferences', () => {
    ChartPreferencesService.save({
      viewMode: 'board',
      showAuxStars: true,
      showAdvancedTime: true,
      denseMode: true,
      zoom: '125',
      rememberBirthInfo: false,
    });

    expect(ChartPreferencesService.load()).toEqual({
      viewMode: 'board',
      showAuxStars: true,
      showAdvancedTime: true,
      denseMode: true,
      zoom: '125',
      rememberBirthInfo: false,
    });
  });

  it('persists the atlas chart view mode', () => {
    ChartPreferencesService.update({ viewMode: 'atlas' });

    expect(ChartPreferencesService.load().viewMode).toBe('atlas');
  });

  it('persists the cosmos art view mode', () => {
    ChartPreferencesService.update({ viewMode: 'cosmos' });

    expect(ChartPreferencesService.load().viewMode).toBe('cosmos');
  });

  it('falls back safely on malformed or invalid preference values', () => {
    localStorage.setItem('tuviai_chart_preferences_v1', JSON.stringify({
      viewMode: 'unknown',
      zoom: '999',
      showAuxStars: 'yes',
    }));

    expect(ChartPreferencesService.load()).toEqual({
      ...DEFAULT_CHART_PREFERENCES,
      viewMode: 'overview',
      zoom: '100',
      showAuxStars: false,
    });
  });

  it('stores and clears remembered birth info only when explicitly enabled', () => {
    ChartPreferencesService.setRememberBirthInfo(true);
    ChartPreferencesService.saveBirthInfo(sampleBirthInfo);

    expect(ChartPreferencesService.load().rememberBirthInfo).toBe(true);
    expect(ChartPreferencesService.loadSavedBirthInfo()).toEqual(sampleBirthInfo);

    ChartPreferencesService.setRememberBirthInfo(false);
    expect(ChartPreferencesService.load().rememberBirthInfo).toBe(false);
    expect(ChartPreferencesService.loadSavedBirthInfo()).toBeNull();
  });
});
