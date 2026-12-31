import type { AiModelProvider } from '../core/types/ZiweiTypes';
import { AUTO_MODEL_ID } from './AiModelCatalog';

const STORAGE_KEY = 'tuviai_ai_preferences_v1';
const LEGACY_MODEL_KEYS: Partial<Record<AiModelProvider, string>> = {
  gemini: 'gemini_model_preference',
  agentrouter: 'agentrouter_model_preference',
};
const MAX_CUSTOM_MODELS = 12;
const MAX_MODEL_ID_LENGTH = 120;
const MIN_TEMPERATURE = 0;
const MAX_TEMPERATURE = 1.5;
const DEFAULT_TEMPERATURE = 0.7;

export interface AiPreferences {
  modelByProvider: Partial<Record<AiModelProvider, string>>;
  customModelsByProvider: Partial<Record<AiModelProvider, string[]>>;
  temperature: number;
  autoRerunOnModelChange: boolean;
}

function getStorage(): Storage | null {
  if (typeof window === 'undefined' || !window.localStorage) {
    return null;
  }

  return window.localStorage;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object';
}

/** Chuẩn hóa ID model người dùng tự nhập; trả về null nếu không hợp lệ. */
export function normalizeCustomModelId(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > MAX_MODEL_ID_LENGTH) {
    return null;
  }

  if (trimmed.toLowerCase() === AUTO_MODEL_ID) {
    return null;
  }

  // Cho phép ID kiểu model của Gemini (dấu chấm/gạch) và AgentRouter (provider/model).
  if (!/^[A-Za-z0-9][A-Za-z0-9._:/-]*$/.test(trimmed)) {
    return null;
  }

  return trimmed;
}

export function normalizeAiTemperature(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return DEFAULT_TEMPERATURE;
  }

  const clamped = Math.min(MAX_TEMPERATURE, Math.max(MIN_TEMPERATURE, value));
  return Math.round(clamped * 10) / 10;
}

function sanitizeModelPreference(value: unknown): string | null {
  if (typeof value !== 'string') {
    return null;
  }

  const trimmed = value.trim();
  if (!trimmed) {
    return null;
  }

  if (trimmed.toLowerCase() === AUTO_MODEL_ID) {
    return AUTO_MODEL_ID;
  }

  return normalizeCustomModelId(trimmed);
}

function sanitizeStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) {
    return [];
  }

  const result: string[] = [];
  for (const item of value) {
    if (typeof item !== 'string') {
      continue;
    }
    const normalized = normalizeCustomModelId(item);
    if (normalized && !result.includes(normalized)) {
      result.push(normalized);
    }
    if (result.length >= MAX_CUSTOM_MODELS) {
      break;
    }
  }
  return result;
}

function createDefaultPreferences(): AiPreferences {
  return {
    modelByProvider: {},
    customModelsByProvider: {},
    temperature: DEFAULT_TEMPERATURE,
    autoRerunOnModelChange: false,
  };
}

function parseProviderRecord<T>(
  value: unknown,
  parseValue: (raw: unknown) => T | null,
): Partial<Record<AiModelProvider, T>> {
  if (!isRecord(value)) {
    return {};
  }

  const result: Partial<Record<AiModelProvider, T>> = {};
  const providers: AiModelProvider[] = ['hosted', 'gemini', 'agentrouter'];
  for (const provider of providers) {
    if (!(provider in value)) {
      continue;
    }
    const parsed = parseValue(value[provider]);
    if (parsed !== null) {
      result[provider] = parsed;
    }
  }
  return result;
}

export class AiPreferencesService {
  static readonly DEFAULT_TEMPERATURE = DEFAULT_TEMPERATURE;

  static load(): AiPreferences {
    const storage = getStorage();
    const defaults = createDefaultPreferences();
    if (!storage) {
      return defaults;
    }

    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) {
      return defaults;
    }

    try {
      const parsed: unknown = JSON.parse(raw);
      if (!isRecord(parsed)) {
        return defaults;
      }

      const modelByProvider = parseProviderRecord(parsed.modelByProvider, sanitizeModelPreference);
      const customModelsByProvider = parseProviderRecord(
        parsed.customModelsByProvider,
        (value) => {
          const list = sanitizeStringArray(value);
          return list.length > 0 || Array.isArray(value) ? list : null;
        },
      );

      return {
        modelByProvider,
        customModelsByProvider,
        temperature: normalizeAiTemperature(parsed.temperature),
        autoRerunOnModelChange: parsed.autoRerunOnModelChange === true,
      };
    } catch {
      return defaults;
    }
  }

  static save(preferences: AiPreferences): void {
    const storage = getStorage();
    if (!storage) {
      return;
    }

    storage.setItem(STORAGE_KEY, JSON.stringify(preferences));
  }

  static update(patch: Partial<AiPreferences>): AiPreferences {
    const next: AiPreferences = {
      ...this.load(),
      ...patch,
      temperature: normalizeAiTemperature(patch.temperature ?? this.load().temperature),
    };
    this.save(next);
    return next;
  }

  static getModelPreference(provider: AiModelProvider): string {
    const prefs = this.load();
    const saved = prefs.modelByProvider[provider];
    if (saved) {
      return saved;
    }

    const legacyKey = LEGACY_MODEL_KEYS[provider];
    if (legacyKey) {
      const legacy = getStorage()?.getItem(legacyKey);
      const sanitized = sanitizeModelPreference(legacy);
      if (sanitized) {
        return sanitized;
      }
    }

    return AUTO_MODEL_ID;
  }

  static setModelPreference(provider: AiModelProvider, model: string): void {
    const sanitized = sanitizeModelPreference(model) ?? AUTO_MODEL_ID;
    const prefs = this.load();
    prefs.modelByProvider = {
      ...prefs.modelByProvider,
      [provider]: sanitized,
    };
    this.save(prefs);

    const legacyKey = LEGACY_MODEL_KEYS[provider];
    if (legacyKey) {
      getStorage()?.setItem(legacyKey, sanitized);
    }
  }

  static getCustomModels(provider: AiModelProvider): string[] {
    return this.load().customModelsByProvider[provider] ?? [];
  }

  static addCustomModel(provider: AiModelProvider, rawModelId: string): string | null {
    const normalized = normalizeCustomModelId(rawModelId);
    if (!normalized) {
      return null;
    }

    const prefs = this.load();
    const current = prefs.customModelsByProvider[provider] ?? [];
    if (!current.includes(normalized) && current.length >= MAX_CUSTOM_MODELS) {
      return null;
    }

    if (!current.includes(normalized)) {
      prefs.customModelsByProvider = {
        ...prefs.customModelsByProvider,
        [provider]: [...current, normalized],
      };
      this.save(prefs);
    }

    return normalized;
  }

  static removeCustomModel(provider: AiModelProvider, modelId: string): string[] {
    const prefs = this.load();
    const current = prefs.customModelsByProvider[provider] ?? [];
    const next = current.filter((item) => item !== modelId);
    prefs.customModelsByProvider = {
      ...prefs.customModelsByProvider,
      [provider]: next,
    };
    this.save(prefs);

    if (this.getModelPreference(provider) === modelId) {
      this.setModelPreference(provider, AUTO_MODEL_ID);
    }

    return next;
  }

  static getTemperature(): number {
    return this.load().temperature;
  }

  static setTemperature(value: number): number {
    const normalized = normalizeAiTemperature(value);
    const prefs = this.load();
    prefs.temperature = normalized;
    this.save(prefs);
    return normalized;
  }

  static getAutoRerunOnModelChange(): boolean {
    return this.load().autoRerunOnModelChange;
  }

  static setAutoRerunOnModelChange(enabled: boolean): void {
    const prefs = this.load();
    prefs.autoRerunOnModelChange = enabled;
    this.save(prefs);
  }
}
