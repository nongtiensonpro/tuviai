/**
 * Cấu hình public cho Firebase project tuviai-1301e.
 *
 * Đây là các giá trị public của Firebase Web App, không phải Gemini API Key bí mật.
 * Có thể ghi đè bằng biến môi trường PUBLIC_FIREBASE_* khi build/deploy.
 */
export interface FirebasePublicConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket: string;
  messagingSenderId: string;
  appId: string;
  measurementId?: string;
}

declare const __FIREBASE_API_KEY__: string | undefined;
declare const __FIREBASE_AUTH_DOMAIN__: string | undefined;
declare const __FIREBASE_PROJECT_ID__: string | undefined;
declare const __FIREBASE_STORAGE_BUCKET__: string | undefined;
declare const __FIREBASE_MESSAGING_SENDER_ID__: string | undefined;
declare const __FIREBASE_APP_ID__: string | undefined;
declare const __FIREBASE_MEASUREMENT_ID__: string | undefined;
declare const __FIREBASE_APP_CHECK_SITE_KEY__: string | undefined;
declare const __FIREBASE_APP_CHECK_DEBUG_TOKEN__: string | undefined;
declare const __FIREBASE_AI_MODEL__: string | undefined;
declare const __APP_DEV__: boolean | undefined;

function readCompiledString(value: string | undefined): string {
  return typeof value === 'string' ? value.trim() : '';
}

const compiledApiKey = typeof __FIREBASE_API_KEY__ === 'string' ? __FIREBASE_API_KEY__ : undefined;
const compiledAuthDomain = typeof __FIREBASE_AUTH_DOMAIN__ === 'string' ? __FIREBASE_AUTH_DOMAIN__ : undefined;
const compiledProjectId = typeof __FIREBASE_PROJECT_ID__ === 'string' ? __FIREBASE_PROJECT_ID__ : undefined;
const compiledStorageBucket = typeof __FIREBASE_STORAGE_BUCKET__ === 'string' ? __FIREBASE_STORAGE_BUCKET__ : undefined;
const compiledMessagingSenderId = typeof __FIREBASE_MESSAGING_SENDER_ID__ === 'string' ? __FIREBASE_MESSAGING_SENDER_ID__ : undefined;
const compiledAppId = typeof __FIREBASE_APP_ID__ === 'string' ? __FIREBASE_APP_ID__ : undefined;
const compiledMeasurementId = typeof __FIREBASE_MEASUREMENT_ID__ === 'string' ? __FIREBASE_MEASUREMENT_ID__ : undefined;
const compiledSiteKey = typeof __FIREBASE_APP_CHECK_SITE_KEY__ === 'string' ? __FIREBASE_APP_CHECK_SITE_KEY__ : undefined;
const compiledDebugToken = typeof __FIREBASE_APP_CHECK_DEBUG_TOKEN__ === 'string' ? __FIREBASE_APP_CHECK_DEBUG_TOKEN__ : undefined;
const compiledAiModel = typeof __FIREBASE_AI_MODEL__ === 'string' ? __FIREBASE_AI_MODEL__ : undefined;

export const FIREBASE_PUBLIC_CONFIG: FirebasePublicConfig = {
  apiKey: readCompiledString(compiledApiKey) || 'AIzaSyBrydNZS5GBxt_btyDU9KcnVdYlcHF72f0',
  authDomain: readCompiledString(compiledAuthDomain) || 'tuviai-1301e.firebaseapp.com',
  projectId: readCompiledString(compiledProjectId) || 'tuviai-1301e',
  storageBucket: readCompiledString(compiledStorageBucket) || 'tuviai-1301e.firebasestorage.app',
  messagingSenderId: readCompiledString(compiledMessagingSenderId) || '274950527720',
  appId: readCompiledString(compiledAppId) || '1:274950527720:web:794d0c1c693c22bb6f875d',
  measurementId: readCompiledString(compiledMeasurementId) || 'G-T8P5BN05GQ',
};

export const FIREBASE_APP_CHECK_SITE_KEY = readCompiledString(compiledSiteKey);
export const IS_FIREBASE_APP_CHECK_CONFIGURED = Boolean(FIREBASE_APP_CHECK_SITE_KEY);

/** Chỉ dùng khi phát triển local với App Check debug provider. */
export const FIREBASE_APP_CHECK_DEBUG_TOKEN = readCompiledString(compiledDebugToken);

/** Model ổn định, tiết kiệm quota cho chế độ miễn phí. */
export const HOSTED_GEMINI_MODEL = readCompiledString(compiledAiModel) || 'gemini-3.5-flash-lite';

export const IS_DEV_BUILD = typeof __APP_DEV__ === 'boolean' ? __APP_DEV__ : false;

export const IS_FIREBASE_HOSTED_CONFIGURED = Boolean(
  FIREBASE_PUBLIC_CONFIG.apiKey
  && FIREBASE_PUBLIC_CONFIG.authDomain
  && FIREBASE_PUBLIC_CONFIG.projectId
  && FIREBASE_PUBLIC_CONFIG.appId,
);
