/** @jest-environment jsdom */
import {
  AiPreferencesService,
  normalizeAiTemperature,
  normalizeCustomModelId,
} from '@services/AiPreferencesService';
import { AUTO_MODEL_ID } from '@services/AiModelCatalog';

describe('AiPreferencesService', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('falls back to safe defaults when storage is empty or corrupted', () => {
    expect(AiPreferencesService.getTemperature()).toBe(0.7);
    expect(AiPreferencesService.getAutoRerunOnModelChange()).toBe(false);
    expect(AiPreferencesService.getModelPreference('gemini')).toBe(AUTO_MODEL_ID);
    expect(AiPreferencesService.getCustomModels('gemini')).toEqual([]);

    localStorage.setItem('tuviai_ai_preferences_v1', '{not valid json');
    expect(AiPreferencesService.getTemperature()).toBe(0.7);
    expect(AiPreferencesService.getModelPreference('agentrouter')).toBe(AUTO_MODEL_ID);
  });

  it('keeps model choices separate per provider and migrates legacy keys', () => {
    localStorage.setItem('gemini_model_preference', 'gemini-2.5-flash');
    expect(AiPreferencesService.getModelPreference('gemini')).toBe('gemini-2.5-flash');
    expect(AiPreferencesService.getModelPreference('hosted')).toBe(AUTO_MODEL_ID);

    AiPreferencesService.setModelPreference('gemini', 'gemini-3.1-pro-preview');
    AiPreferencesService.setModelPreference('hosted', 'gemini-helium');

    expect(AiPreferencesService.getModelPreference('gemini')).toBe('gemini-3.1-pro-preview');
    expect(AiPreferencesService.getModelPreference('hosted')).toBe('gemini-helium');
    expect(localStorage.getItem('gemini_model_preference')).toBe('gemini-3.1-pro-preview');
  });

  it('validates and stores custom model IDs with a per-provider cap', () => {
    expect(normalizeCustomModelId('  gemini-2.5-pro-exp ')).toBe('gemini-2.5-pro-exp');
    expect(normalizeCustomModelId('openai/gpt-4.1-mini')).toBe('openai/gpt-4.1-mini');
    expect(normalizeCustomModelId('auto')).toBeNull();
    expect(normalizeCustomModelId('   ')).toBeNull();
    expect(normalizeCustomModelId('-bad id')).toBeNull();
    expect(normalizeCustomModelId('x'.repeat(121))).toBeNull();

    expect(AiPreferencesService.addCustomModel('gemini', 'gemini-2.5-pro-exp')).toBe('gemini-2.5-pro-exp');
    expect(AiPreferencesService.addCustomModel('gemini', 'gemini-2.5-pro-exp')).toBe('gemini-2.5-pro-exp');
    expect(AiPreferencesService.getCustomModels('gemini')).toEqual(['gemini-2.5-pro-exp']);
    expect(AiPreferencesService.getCustomModels('agentrouter')).toEqual([]);

    for (let index = 0; index < 11; index += 1) {
      expect(AiPreferencesService.addCustomModel('gemini', `gemini-custom-${index}`)).toBeTruthy();
    }
    expect(AiPreferencesService.addCustomModel('gemini', 'gemini-over-limit')).toBeNull();
    expect(AiPreferencesService.getCustomModels('gemini')).toHaveLength(12);

    AiPreferencesService.setModelPreference('gemini', 'gemini-2.5-pro-exp');
    const remaining = AiPreferencesService.removeCustomModel('gemini', 'gemini-2.5-pro-exp');
    expect(remaining).not.toContain('gemini-2.5-pro-exp');
    expect(AiPreferencesService.getModelPreference('gemini')).toBe(AUTO_MODEL_ID);
  });

  it('clamps temperature and persists auto-rerun preference', () => {
    expect(normalizeAiTemperature(2)).toBe(1.5);
    expect(normalizeAiTemperature(-1)).toBe(0);
    expect(normalizeAiTemperature(0.86)).toBe(0.9);
    expect(normalizeAiTemperature(Number.NaN)).toBe(0.7);

    expect(AiPreferencesService.setTemperature(0.4)).toBe(0.4);
    expect(AiPreferencesService.getTemperature()).toBe(0.4);

    AiPreferencesService.setAutoRerunOnModelChange(true);
    expect(AiPreferencesService.getAutoRerunOnModelChange()).toBe(true);

    const updated = AiPreferencesService.update({ temperature: 99 });
    expect(updated.temperature).toBe(1.5);
    expect(AiPreferencesService.getAutoRerunOnModelChange()).toBe(true);
  });
});
