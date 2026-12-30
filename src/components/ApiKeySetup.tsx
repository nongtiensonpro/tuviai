/**
 * ApiKeySetup.tsx — kết nối AI theo mô hình BYOK.
 * Luồng chính chỉ gồm API Key, mật khẩu bảo vệ và nút kết nối.
 * Nhà cung cấp, model và công cụ kiểm tra nằm trong "Tùy chọn nâng cao".
 */
import React, { useState, useEffect } from 'react';
import { Icon } from './ui/Icon';

export type AiProvider = 'gemini' | 'agentrouter';

interface ApiKeySetupProps {
  onKeyReady: (decryptedKey: string, modelName: string, provider: AiProvider) => void;
}

type KeyStatus = 'idle' | 'testing' | 'valid' | 'invalid';

interface ModelsInfo {
  type: 'info' | 'error';
  text: string;
  ids?: string[];
}

const STORED_API_KEY_GEMINI = 'tuviai_encrypted_apikey_gemini';
const STORED_API_KEY_LEGACY = 'tuviai_encrypted_apikey';
const STORED_API_KEY_AGENTROUTER = 'tuviai_encrypted_apikey_agentrouter';

let googleGenAiModulePromise: Promise<typeof import('@google/genai')> | null = null;
let cryptoServiceModulePromise: Promise<typeof import('../services/CryptoService')> | null = null;

function loadGoogleGenAiModule(): Promise<typeof import('@google/genai')> {
  if (!googleGenAiModulePromise) {
    googleGenAiModulePromise = import('@google/genai');
  }
  return googleGenAiModulePromise;
}

function loadCryptoServiceModule(): Promise<typeof import('../services/CryptoService')> {
  if (!cryptoServiceModulePromise) {
    cryptoServiceModulePromise = import('../services/CryptoService');
  }
  return cryptoServiceModulePromise;
}

export const ApiKeySetup: React.FC<ApiKeySetupProps> = ({ onKeyReady }) => {
  const [provider, setProvider] = useState<AiProvider>('gemini');
  const [apiKey, setApiKey] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [hasEncryptedKey, setHasEncryptedKey] = useState(false);
  const [mode, setMode] = useState<'setup' | 'unlock'>('unlock');
  const [keyStatus, setKeyStatus] = useState<KeyStatus>('idle');
  const [showGuide, setShowGuide] = useState(false);
  const [selectedModel, setSelectedModel] = useState('gemini-flash-latest');
  const [modelsInfo, setModelsInfo] = useState<ModelsInfo | null>(null);
  const [showResetConfirm, setShowResetConfirm] = useState(false);

  const geminiModels = [
    { id: 'gemini-3.1-pro-preview', name: 'Gemini 3.1 Pro (Khuyên dùng)', desc: 'Mạnh nhất, luận giải chuyên sâu' },
    { id: 'gemini-3.1-flash-lite-preview', name: 'Gemini 3.1 Flash-Lite (Mini)', desc: 'Phiên bản rút gọn 3.1' },
    { id: 'gemini-3-flash-preview', name: 'Gemini 3 Flash (Khuyên dùng)', desc: 'Mạnh nhất, nhanh, giá rẻ' },
    { id: 'gemini-pro-latest', name: 'Gemini Pro (Mới nhất)', desc: 'Phiên Pro mới nhất' },
    { id: 'gemini-flash-latest', name: 'Gemini Flash (Mới nhất)', desc: 'Phiên nhanh mới nhất' },
    { id: 'gemini-2.5-pro', name: 'Gemini 2.5 Pro (Ổn định)', desc: 'Phiên bản Pro ổn định cao' },
    { id: 'gemini-2.5-flash', name: 'Gemini 2.5 Flash (Tốc độ)', desc: 'Nhanh, phổ thông, ít lỗi API nhất' },
  ];

  const agentRouterModels = [
    { id: 'claude-opus-4-6', name: 'Claude Opus 4.6 (Mới)', desc: 'Model Opus mới nhất' },
    { id: 'claude-opus-4-7', name: 'Claude Opus 4.7 (Mới)', desc: 'Model Opus mới nhất' },
    { id: 'claude-opus-4-8', name: 'Claude Opus 4.8 (Mới)', desc: 'Model Opus mới nhất' },
    { id: 'glm-5.2', name: 'GLM 5.2 (Mới)', desc: 'ChatGLM phiên bản mới' },
    { id: 'gpt-5.5', name: 'GPT 5.5 (Mới)', desc: 'Model OpenAI GPT thế hệ mới' },
    { id: 'deepseek/deepseek-chat', name: 'DeepSeek Chat (V3)', desc: 'Mạnh mẽ, cực rẻ và phân tích tốt' },
    { id: 'anthropic/claude-3-5-sonnet', name: 'Claude 3.5 Sonnet', desc: 'Cực kỳ thông minh và tự nhiên' },
    { id: 'openai/gpt-4o-mini', name: 'GPT-4o Mini', desc: 'Rất nhanh và hiệu quả' },
    { id: 'openai/gpt-4o', name: 'GPT-4o', desc: 'Model đa năng hàng đầu' },
    { id: 'deepseek/deepseek-reasoner', name: 'DeepSeek Reasoner (R1)', desc: 'Mô hình suy luận chuyên sâu' },
  ];

  const models = provider === 'gemini' ? geminiModels : agentRouterModels;

  const updateStateForProvider = (targetProvider: AiProvider) => {
    let keyExists = false;
    if (targetProvider === 'gemini') {
      keyExists = Boolean(localStorage.getItem(STORED_API_KEY_GEMINI) || localStorage.getItem(STORED_API_KEY_LEGACY));
    } else {
      keyExists = Boolean(localStorage.getItem(STORED_API_KEY_AGENTROUTER));
    }
    setHasEncryptedKey(keyExists);
    setMode(keyExists ? 'unlock' : 'setup');

    if (targetProvider === 'gemini') {
      const savedModel = localStorage.getItem('gemini_model_preference') || 'gemini-flash-latest';
      setSelectedModel(savedModel);
    } else {
      const savedModel = localStorage.getItem('agentrouter_model_preference') || 'deepseek/deepseek-chat';
      setSelectedModel(savedModel);
    }

    setApiKey('');
    setPassword('');
    setError('');
    setKeyStatus('idle');
    setModelsInfo(null);
    setShowResetConfirm(false);
    setShowGuide(false);
  };

  useEffect(() => {
    const savedProvider = localStorage.getItem('tuviai_ai_provider');
    const currentProvider: AiProvider = savedProvider === 'agentrouter' ? 'agentrouter' : 'gemini';
    setProvider(currentProvider);
    updateStateForProvider(currentProvider);
  }, []);

  const handleProviderChange = (newProvider: AiProvider) => {
    setProvider(newProvider);
    localStorage.setItem('tuviai_ai_provider', newProvider);
    updateStateForProvider(newProvider);
  };

  const testApiKey = async (keyToTest: string) => {
    if (!keyToTest || keyToTest.length < 5) return;
    setKeyStatus('testing');

    if (provider === 'gemini') {
      try {
        const { GoogleGenAI } = await loadGoogleGenAiModule();
        const ai = new GoogleGenAI({ apiKey: keyToTest });
        await ai.models.generateContent({
          model: selectedModel,
          contents: 'Hello',
          config: { maxOutputTokens: 5 },
        });
        setKeyStatus('valid');
      } catch {
        setKeyStatus('invalid');
      }
      return;
    }

    try {
      const response = await fetch('https://agentrouter.org/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${keyToTest}`,
        },
        body: JSON.stringify({
          model: selectedModel,
          messages: [{ role: 'user', content: 'say hi' }],
          max_tokens: 5,
        }),
      });

      setKeyStatus(response.ok ? 'valid' : 'invalid');
    } catch {
      setKeyStatus('invalid');
    }
  };

  const checkAvailableModels = async (keyToTest: string) => {
    if (!keyToTest) {
      setModelsInfo({ type: 'error', text: 'Vui lòng nhập API Key trước khi kiểm tra.' });
      return;
    }

    setModelsInfo({ type: 'info', text: 'Đang lấy danh sách model...' });

    try {
      if (provider === 'gemini') {
        const { GoogleGenAI } = await loadGoogleGenAiModule();
        const ai = new GoogleGenAI({ apiKey: keyToTest });
        const response = await ai.models.list();
        const allModels: string[] = [];

        for await (const model of response) {
          const candidate = model as { name?: unknown };
          if (typeof candidate.name === 'string') {
            allModels.push(candidate.name.replace('models/', ''));
          }
        }

        setModelsInfo({
          type: 'info',
          text: `Tìm thấy ${allModels.length} model khả dụng cho API Key này.`,
          ids: allModels,
        });
      } else {
        const response = await fetch('https://agentrouter.org/v1/models', {
          headers: {
            Authorization: `Bearer ${keyToTest}`,
          },
        });
        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }
        const payload: unknown = await response.json();
        const rows = typeof payload === 'object'
          && payload !== null
          && 'data' in payload
          && Array.isArray((payload as { data?: unknown }).data)
          ? (payload as { data: unknown[] }).data
          : [];
        const modelIds = rows
          .map((row) => (
            typeof row === 'object' && row !== null && 'id' in row
              ? (row as { id?: unknown }).id
              : undefined
          ))
          .filter((id): id is string => typeof id === 'string');

        setModelsInfo({
          type: 'info',
          text: `Tìm thấy ${modelIds.length} model khả dụng cho API Key này.`,
          ids: modelIds,
        });
      }
    } catch (err: unknown) {
      const detail = err instanceof Error ? err.message : 'Không xác định';
      setModelsInfo({
        type: 'error',
        text: `Không lấy được danh sách model (${detail}). Hãy kiểm tra lại API Key.`,
      });
    }
  };

  const handleSetup = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!apiKey || !password) {
      setError('Vui lòng nhập đủ API Key và mật khẩu bảo vệ.');
      return;
    }
    if (password.length < 6) {
      setError('Mật khẩu bảo vệ cần ít nhất 6 ký tự.');
      return;
    }

    try {
      const { CryptoService } = await loadCryptoServiceModule();
      const encrypted = await CryptoService.encrypt(apiKey, password);

      if (provider === 'gemini') {
        localStorage.setItem(STORED_API_KEY_GEMINI, encrypted);
        localStorage.setItem('gemini_model_preference', selectedModel);
      } else {
        localStorage.setItem(STORED_API_KEY_AGENTROUTER, encrypted);
        localStorage.setItem('agentrouter_model_preference', selectedModel);
      }

      setHasEncryptedKey(true);
      setShowResetConfirm(false);
      onKeyReady(apiKey, selectedModel, provider);
    } catch {
      setError('Không thể mã hóa API Key trên thiết bị này.');
    }
  };

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    try {
      const encrypted = provider === 'gemini'
        ? (localStorage.getItem(STORED_API_KEY_GEMINI) || localStorage.getItem(STORED_API_KEY_LEGACY))
        : localStorage.getItem(STORED_API_KEY_AGENTROUTER);

      if (!encrypted) {
        throw new Error('Không tìm thấy khóa.');
      }

      const { CryptoService } = await loadCryptoServiceModule();
      const decryptedKey = await CryptoService.decrypt(encrypted, password);

      if (provider === 'gemini') {
        localStorage.setItem('gemini_model_preference', selectedModel);
      } else {
        localStorage.setItem('agentrouter_model_preference', selectedModel);
      }

      onKeyReady(decryptedKey, selectedModel, provider);
    } catch {
      setError('Mật khẩu chưa đúng hoặc dữ liệu đã lưu bị lỗi.');
    }
  };

  const handleReset = () => {
    if (provider === 'gemini') {
      localStorage.removeItem(STORED_API_KEY_GEMINI);
      localStorage.removeItem(STORED_API_KEY_LEGACY);
    } else {
      localStorage.removeItem(STORED_API_KEY_AGENTROUTER);
    }
    setHasEncryptedKey(false);
    setMode('setup');
    setShowResetConfirm(false);
    setApiKey('');
    setPassword('');
    setError('');
    setKeyStatus('idle');
    setModelsInfo(null);
  };

  const keyStatusLabel = keyStatus === 'testing'
    ? 'Đang kiểm tra...'
    : keyStatus === 'valid'
      ? 'Key hợp lệ'
      : keyStatus === 'invalid'
        ? 'Key chưa hợp lệ'
        : '';

  const guideContent = provider === 'gemini' ? (
    <div className="models-panel">
      <strong className="text-gold">Lấy Gemini API Key</strong>
      <ol className="mt-2 mb-0 list-decimal pl-5">
        <li>
          Mở{' '}
          <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener noreferrer" className="text-gold underline">
            aistudio.google.com/apikey
          </a>
          .
        </li>
        <li>Đăng nhập bằng tài khoản Google.</li>
        <li>Chọn “Create API Key” và sao chép khóa bắt đầu bằng “AIza...”.</li>
      </ol>
    </div>
  ) : (
    <div className="models-panel">
      <strong className="text-gold">Lấy AgentRouter API Key</strong>
      <ol className="mt-2 mb-0 list-decimal pl-5">
        <li>
          Mở{' '}
          <a href="https://agentrouter.org/console/token" target="_blank" rel="noopener noreferrer" className="text-gold underline">
            agentrouter.org/console/token
          </a>
          .
        </li>
        <li>Đăng nhập bằng tài khoản GitHub.</li>
        <li>Tạo token và sao chép mã khóa (thường bắt đầu bằng “sk-...”).</li>
      </ol>
    </div>
  );

  const providerSwitcher = (
    <div>
      <span className="label">Nhà cung cấp AI</span>
      <div className="provider-tabs" role="group" aria-label="Chọn nhà cung cấp AI">
        <button
          type="button"
          onClick={() => handleProviderChange('gemini')}
          className={`provider-tab ${provider === 'gemini' ? 'is-active' : ''}`}
          aria-pressed={provider === 'gemini'}
        >
          Google Gemini
        </button>
        <button
          type="button"
          onClick={() => handleProviderChange('agentrouter')}
          className={`provider-tab ${provider === 'agentrouter' ? 'is-active' : ''}`}
          aria-pressed={provider === 'agentrouter'}
        >
          AgentRouter
        </button>
      </div>
    </div>
  );

  const modelSelect = (id: string) => (
    <div>
      <label className="label" htmlFor={id}>Chọn model</label>
      <select
        id={id}
        className="input"
        value={selectedModel}
        onChange={e => setSelectedModel(e.target.value)}
      >
        {models.map(m => (
          <option key={m.id} value={m.id}>{m.name} — {m.desc}</option>
        ))}
      </select>
    </div>
  );

  return (
    <div className="api-key-card">
      <div className="api-key-heading">
        <p className="eyebrow">{mode === 'unlock' ? 'Mở khóa AI' : 'Kết nối AI'}</p>
        <h3>
          {mode === 'unlock'
            ? `Mở khóa ${provider === 'gemini' ? 'Gemini' : 'AgentRouter'}`
            : 'Dùng API Key của riêng bạn'}
        </h3>
        <p>
          {mode === 'unlock'
            ? 'Nhập mật khẩu cục bộ để giải mã API Key đã lưu trên thiết bị này.'
            : 'API Key được mã hóa bằng AES-GCM và chỉ lưu trên trình duyệt của bạn. Không có máy chủ nào nhận khóa.'}
        </p>
      </div>

      {mode === 'unlock' ? (
        <form onSubmit={handleUnlock} className="api-key-form">
          <div>
            <label className="label" htmlFor="unlock-password">Mật khẩu cục bộ</label>
            <input
              id="unlock-password"
              type="password"
              autoComplete="current-password"
              placeholder="Nhập mật khẩu đã dùng khi lưu key"
              className="input"
              value={password}
              onChange={e => setPassword(e.target.value)}
            />
          </div>

          {error && <p className="field-error" role="alert">{error}</p>}

          <div className="api-key-actions">
            <button type="submit" className="btn btn-primary">Mở khóa</button>
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => setShowResetConfirm(true)}
            >
              Dùng key khác
            </button>
          </div>

          {showResetConfirm && (
            <div className="inline-confirm" role="alert">
              <span>Xóa API Key đã lưu trên thiết bị này?</span>
              <button type="button" className="btn btn-danger btn-sm" onClick={handleReset}>
                Xóa key
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setShowResetConfirm(false)}
              >
                Hủy
              </button>
            </div>
          )}

          <details className="advanced-panel">
            <summary>Tùy chọn nâng cao</summary>
            <div className="advanced-body grid gap-4">
              {providerSwitcher}
              {modelSelect('unlock-model')}
              <p className="field-hint">
                Bạn có thể đổi model mỗi lần mở khóa mà không cần nhập lại API Key.
              </p>
            </div>
          </details>
        </form>
      ) : (
        <form onSubmit={handleSetup} className="api-key-form">
          <div>
            <div className="mb-1.5 flex items-center justify-between gap-3">
              <label className="label mb-0" htmlFor="setup-api-key">
                {provider === 'gemini' ? 'Google Gemini API Key' : 'AgentRouter API Token'}
              </label>
              {keyStatusLabel && (
                <span className={`key-status is-${keyStatus}`}>{keyStatusLabel}</span>
              )}
            </div>
            <input
              id="setup-api-key"
              type="password"
              autoComplete="off"
              placeholder={provider === 'gemini' ? 'AIzaSy...' : 'sk-...'}
              className="input"
              value={apiKey}
              onChange={e => {
                setApiKey(e.target.value);
                setKeyStatus('idle');
              }}
            />
          </div>

          <div>
            <label className="label" htmlFor="setup-password">Mật khẩu bảo vệ</label>
            <input
              id="setup-password"
              type="password"
              autoComplete="new-password"
              placeholder="Ít nhất 6 ký tự để mở khóa lần sau"
              className="input"
              value={password}
              onChange={e => setPassword(e.target.value)}
            />
            <p className="field-hint">Mật khẩu không được gửi đi đâu; chỉ dùng để mã hóa khóa trên thiết bị.</p>
          </div>

          {error && <p className="field-error" role="alert">{error}</p>}

          <div className="api-key-actions">
            <button type="submit" className="btn btn-primary">Lưu và kết nối</button>
          </div>

          <details className="advanced-panel">
            <summary>Tùy chọn nâng cao</summary>
            <div className="advanced-body grid gap-4">
              {providerSwitcher}
              {modelSelect('setup-model')}

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={!apiKey || keyStatus === 'testing'}
                  onClick={() => void testApiKey(apiKey)}
                  className="btn btn-secondary btn-sm"
                >
                  Kiểm tra key
                </button>
                <button
                  type="button"
                  onClick={() => setShowGuide((value) => !value)}
                  className="btn btn-ghost btn-sm"
                >
                  {showGuide ? 'Ẩn hướng dẫn' : 'Cách lấy key'}
                </button>
                <button
                  type="button"
                  onClick={() => void checkAvailableModels(apiKey)}
                  disabled={!apiKey}
                  className="btn btn-ghost btn-sm"
                >
                  Xem model hỗ trợ
                </button>
              </div>

              {showGuide && guideContent}

              {modelsInfo && (
                <div className={`alert ${modelsInfo.type === 'error' ? 'alert-error' : 'alert-info'}`}>
                  <Icon name={modelsInfo.type === 'error' ? 'alert' : 'info'} size={16} />
                  <div>
                    <p className="m-0">{modelsInfo.text}</p>
                    {modelsInfo.ids && modelsInfo.ids.length > 0 && (
                      <pre className="models-panel-code">{modelsInfo.ids.join('\n')}</pre>
                    )}
                  </div>
                </div>
              )}
            </div>
          </details>

          <ul className="api-key-benefits">
            <li>Mã hóa cục bộ</li>
            <li>Không gửi key tới máy chủ khác</li>
            <li>Có thể khóa hoặc đổi key bất cứ lúc nào</li>
          </ul>
        </form>
      )}
    </div>
  );
};
