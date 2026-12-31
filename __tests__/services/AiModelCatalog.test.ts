/** @jest-environment jsdom */
import {
  AUTO_MODEL_ID,
  formatAiModelHealthShort,
  getAiModelOptions,
  getBestAiModel,
  resolveAiModelPreference,
} from '@services/AiModelCatalog';
import { AiTelemetryService } from '@services/AiTelemetryService';

describe('AiModelCatalog', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('uses the recommended baseline when no telemetry exists and preserves manual choices', () => {
    expect(getBestAiModel('gemini')).toBe('gemini-3.1-pro-preview');
    expect(getBestAiModel('agentrouter')).toBe('deepseek/deepseek-chat');
    expect(resolveAiModelPreference(AUTO_MODEL_ID, 'gemini')).toBe('gemini-3.1-pro-preview');
    expect(resolveAiModelPreference('gemini-2.5-flash', 'gemini')).toBe('gemini-2.5-flash');
    expect(formatAiModelHealthShort(getAiModelOptions('gemini')[0]!)).toBe('chưa có dữ liệu');
  });

  it('prioritizes measured health over baseline priority and reacts to new failures', () => {
    AiTelemetryService.recordSuccess('gemini-2.5-flash', 800);

    expect(getBestAiModel('gemini')).toBe('gemini-2.5-flash');
    expect(resolveAiModelPreference(AUTO_MODEL_ID, 'gemini')).toBe('gemini-2.5-flash');
    expect(getAiModelOptions('gemini')[0]?.id).toBe('gemini-2.5-flash');
    expect(formatAiModelHealthShort(getAiModelOptions('gemini')[0]!)).toContain('/100');

    AiTelemetryService.recordFailure('gemini-2.5-flash', 'model_overloaded');

    expect(getBestAiModel('gemini')).toBe('gemini-3.1-pro-preview');
    // Người dùng vẫn có thể khóa model có điểm thấp hơn nếu đó là lựa chọn của họ.
    expect(resolveAiModelPreference('gemini-2.5-flash', 'gemini')).toBe('gemini-2.5-flash');
  });

  it('offers multiple free hosted models while keeping the configured model as baseline', () => {
    const hostedIds = getAiModelOptions('hosted').map(option => option.id);

    expect(hostedIds).toEqual(expect.arrayContaining([
      'gemini-3.5-flash-lite',
      'gemini-helium',
      'gemini-4-hydrogen',
      'gemini-3.8-flash',
    ]));
    expect(hostedIds).toHaveLength(4);
    expect(getBestAiModel('hosted')).toBe('gemini-3.5-flash-lite');
    expect(resolveAiModelPreference(undefined, 'hosted')).toBe('gemini-3.5-flash-lite');
    expect(resolveAiModelPreference('gemini-4-hydrogen', 'hosted')).toBe('gemini-4-hydrogen');
  });

  it('includes user custom models in the catalog and can rank them first after telemetry', () => {
    const withCustom = getAiModelOptions('gemini', ['gemini-2.5-pro-exp', 'gemini-2.5-pro-exp', 'auto']);
    expect(withCustom.filter(option => option.isCustom)).toHaveLength(1);
    expect(withCustom.find(option => option.id === 'gemini-2.5-pro-exp')?.isCustom).toBe(true);

    AiTelemetryService.recordSuccess('gemini-2.5-pro-exp', 400);
    expect(getBestAiModel('gemini', ['gemini-2.5-pro-exp'])).toBe('gemini-2.5-pro-exp');
    expect(resolveAiModelPreference('gemini-2.5-pro-exp', 'gemini')).toBe('gemini-2.5-pro-exp');
  });

  it('can reset telemetry for a single model or all models', () => {
    AiTelemetryService.recordSuccess('gemini-2.5-flash', 600);
    AiTelemetryService.recordSuccess('gemini-2.5-pro-exp', 500);

    AiTelemetryService.resetModel('gemini-2.5-pro-exp');
    expect(AiTelemetryService.getSnapshot('gemini-2.5-pro-exp').healthLabel).toBe('unknown');
    expect(AiTelemetryService.getSnapshot('gemini-2.5-flash').healthLabel).not.toBe('unknown');

    AiTelemetryService.resetAll();
    expect(AiTelemetryService.getSnapshot('gemini-2.5-flash').healthLabel).toBe('unknown');
    expect(getBestAiModel('gemini')).toBe('gemini-3.1-pro-preview');
  });
});
