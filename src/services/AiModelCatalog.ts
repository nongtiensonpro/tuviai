import type {
  AiModelDefinition,
  AiModelOption,
  AiModelProvider,
} from '../core/types/ZiweiTypes';
import { HOSTED_GEMINI_MODEL } from '../config/firebase';
import { AiTelemetryService } from './AiTelemetryService';

export const AUTO_MODEL_ID = 'auto';

const GEMINI_MODELS: AiModelDefinition[] = [
  {
    id: 'gemini-3.1-pro-preview',
    name: 'Gemini 3.1 Pro',
    description: 'Ưu tiên luận giải chuyên sâu và suy luận đa tầng.',
    baselinePriority: 100,
  },
  {
    id: 'gemini-2.5-pro',
    name: 'Gemini 2.5 Pro',
    description: 'Dòng Pro ổn định, phù hợp phân tích dài.',
    baselinePriority: 95,
  },
  {
    id: 'gemini-pro-latest',
    name: 'Gemini Pro mới nhất',
    description: 'Alias dòng Pro mới nhất mà API Key hỗ trợ.',
    baselinePriority: 92,
  },
  {
    id: 'gemini-3-flash-preview',
    name: 'Gemini 3 Flash',
    description: 'Cân bằng giữa chất lượng luận giải và tốc độ.',
    baselinePriority: 88,
  },
  {
    id: 'gemini-flash-latest',
    name: 'Gemini Flash mới nhất',
    description: 'Alias dòng Flash mới nhất mà API Key hỗ trợ.',
    baselinePriority: 85,
  },
  {
    id: 'gemini-2.5-flash',
    name: 'Gemini 2.5 Flash',
    description: 'Nhanh, phổ biến và thường có độ ổn định tốt.',
    baselinePriority: 82,
  },
  {
    id: 'gemini-3.1-flash-lite-preview',
    name: 'Gemini 3.1 Flash-Lite',
    description: 'Nhẹ và nhanh, phù hợp khi cần tiết kiệm quota.',
    baselinePriority: 78,
  },
];

const AGENTROUTER_MODELS: AiModelDefinition[] = [
  {
    id: 'deepseek/deepseek-chat',
    name: 'DeepSeek Chat',
    description: 'Lựa chọn cân bằng mặc định cho phân tích và hội thoại.',
    baselinePriority: 100,
  },
  {
    id: 'openai/gpt-4o-mini',
    name: 'GPT-4o Mini',
    description: 'Nhanh và hiệu quả cho các yêu cầu thường ngày.',
    baselinePriority: 96,
  },
  {
    id: 'anthropic/claude-3-5-sonnet',
    name: 'Claude 3.5 Sonnet',
    description: 'Diễn đạt tự nhiên, phù hợp luận giải có chiều sâu.',
    baselinePriority: 93,
  },
  {
    id: 'openai/gpt-4o',
    name: 'GPT-4o',
    description: 'Model đa năng cho các yêu cầu phức tạp.',
    baselinePriority: 90,
  },
  {
    id: 'deepseek/deepseek-reasoner',
    name: 'DeepSeek Reasoner',
    description: 'Ưu tiên suy luận nhiều bước, có thể phản hồi chậm hơn.',
    baselinePriority: 87,
  },
  {
    id: 'claude-opus-4-8',
    name: 'Claude Opus 4.8',
    description: 'Model Opus mới; khả dụng tùy tài khoản AgentRouter.',
    baselinePriority: 84,
  },
  {
    id: 'claude-opus-4-7',
    name: 'Claude Opus 4.7',
    description: 'Model Opus mới; khả dụng tùy tài khoản AgentRouter.',
    baselinePriority: 82,
  },
  {
    id: 'claude-opus-4-6',
    name: 'Claude Opus 4.6',
    description: 'Model Opus; khả dụng tùy tài khoản AgentRouter.',
    baselinePriority: 80,
  },
  {
    id: 'gpt-5.5',
    name: 'GPT 5.5',
    description: 'Model GPT thế hệ mới; khả dụng tùy tài khoản AgentRouter.',
    baselinePriority: 78,
  },
  {
    id: 'glm-5.2',
    name: 'GLM 5.2',
    description: 'Model ChatGLM thế hệ mới; khả dụng tùy tài khoản.',
    baselinePriority: 76,
  },
];

function getHostedDefinitions(): AiModelDefinition[] {
  const definitions: AiModelDefinition[] = [
    {
      id: HOSTED_GEMINI_MODEL,
      name: 'Gemini hosted mặc định',
      description: `Model mặc định do cấu hình chọn: ${HOSTED_GEMINI_MODEL}. Không cần API Key riêng.`,
      baselinePriority: 100,
    },
    {
      id: 'gemini-helium',
      name: 'Gemini Helium',
      description: 'Model stable mới, hỗ trợ structured output và không yêu cầu billing theo Firebase AI Logic.',
      baselinePriority: 96,
    },
    {
      id: 'gemini-4-hydrogen',
      name: 'Gemini 4 Hydrogen',
      description: 'Model stable hiệu suất cao, hỗ trợ structured output và không yêu cầu billing theo Firebase AI Logic.',
      baselinePriority: 94,
    },
    {
      id: 'gemini-3.8-flash',
      name: 'Gemini 3.8 Flash',
      description: 'Model stable cân bằng tốc độ/chất lượng, không yêu cầu billing theo Firebase AI Logic.',
      baselinePriority: 92,
    },
  ];

  return definitions.filter((definition, index, items) =>
    items.findIndex(candidate => candidate.id === definition.id) === index,
  );
}

function getDefinitions(provider: AiModelProvider): AiModelDefinition[] {
  if (provider === 'hosted') {
    return getHostedDefinitions();
  }

  return provider === 'gemini' ? GEMINI_MODELS : AGENTROUTER_MODELS;
}

function buildCustomDefinitions(customModelIds: string[]): AiModelDefinition[] {
  const seen = new Set<string>();
  const definitions: AiModelDefinition[] = [];

  for (const rawId of customModelIds) {
    const id = rawId.trim();
    if (!id || id.toLowerCase() === AUTO_MODEL_ID || seen.has(id)) {
      continue;
    }
    seen.add(id);
    definitions.push({
      id,
      name: id,
      description: 'Model tùy chỉnh do bạn nhập. Khả dụng tùy quyền của API Key và nhà cung cấp.',
      baselinePriority: 70,
      isCustom: true,
    });
  }

  return definitions;
}

/**
 * Xếp hạng theo điểm health thực tế trước. Khi hòa điểm (ví dụ cùng chưa có
 * dữ liệu), baselinePriority quyết định model khuyến nghị được thử trước.
 */
export function getAiModelOptions(
  provider: AiModelProvider,
  customModelIds: string[] = [],
): AiModelOption[] {
  const definitions = [...getDefinitions(provider), ...buildCustomDefinitions(customModelIds)];
  const uniqueDefinitions = definitions.filter((definition, index, items) =>
    items.findIndex(candidate => candidate.id === definition.id) === index,
  );
  const snapshots = AiTelemetryService.getSnapshots(uniqueDefinitions.map(definition => definition.id));

  return uniqueDefinitions
    .map(definition => ({
      ...definition,
      health: snapshots[definition.id] ?? AiTelemetryService.getSnapshot(definition.id),
    }))
    .sort((left, right) => {
      const scoreDelta = right.health.score - left.health.score;
      if (Math.abs(scoreDelta) > 0.0001) {
        return scoreDelta;
      }

      const priorityDelta = right.baselinePriority - left.baselinePriority;
      if (priorityDelta !== 0) {
        return priorityDelta;
      }

      return left.id.localeCompare(right.id);
    });
}

export function getBestAiModel(
  provider: AiModelProvider,
  customModelIds: string[] = [],
): string {
  return getAiModelOptions(provider, customModelIds)[0]?.id ?? HOSTED_GEMINI_MODEL;
}

/** "auto" hoặc chuỗi rỗng chọn model tốt nhất; ID cụ thể là lựa chọn thủ công. */
export function resolveAiModelPreference(
  preference: string | undefined,
  provider: AiModelProvider,
): string {
  if (preference && preference !== AUTO_MODEL_ID) {
    return preference;
  }

  return getBestAiModel(provider);
}

export function isAutoModelPreference(preference: string): boolean {
  return preference === AUTO_MODEL_ID;
}

export function formatAiModelHealthShort(option: AiModelOption): string {
  if (option.health.successRate === null) {
    return 'chưa có dữ liệu';
  }

  const score = `${Math.round(option.health.score * 100)}/100`;
  const latency = option.health.averageLatencyMs !== null
    ? ` · ${(option.health.averageLatencyMs / 1000).toFixed(1)}s`
    : '';
  return `${score}${latency}`;
}
