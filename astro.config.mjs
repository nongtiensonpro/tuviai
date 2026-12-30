// @ts-check
import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import tailwindcss from '@tailwindcss/vite';
import { loadEnv } from 'vite';
import { fileURLToPath } from 'node:url';

const astroPrerenderEntrypoint = fileURLToPath(
  new URL('./node_modules/astro/dist/entrypoints/prerender.js', import.meta.url),
);

const commandLine = process.argv.slice(2).join(' ');
const envMode = /\bdev\b/.test(commandLine) ? 'development' : 'production';
const env = loadEnv(envMode, process.cwd(), '');
const publicValue = (key) => JSON.stringify(env[key] ?? '');

// https://astro.build/config
export default defineConfig({
  // Static output — no server required, GitHub Pages compatible
  output: 'static',
  site: 'https://nongtiensonpro.github.io',
  base: '/tuviai', // Sửa đường dẫn theo Tên Repository của bạn trên Github

  integrations: [react()],

  vite: {
    plugins: [tailwindcss()],
    define: {
      __FIREBASE_API_KEY__: publicValue('PUBLIC_FIREBASE_API_KEY'),
      __FIREBASE_AUTH_DOMAIN__: publicValue('PUBLIC_FIREBASE_AUTH_DOMAIN'),
      __FIREBASE_PROJECT_ID__: publicValue('PUBLIC_FIREBASE_PROJECT_ID'),
      __FIREBASE_STORAGE_BUCKET__: publicValue('PUBLIC_FIREBASE_STORAGE_BUCKET'),
      __FIREBASE_MESSAGING_SENDER_ID__: publicValue('PUBLIC_FIREBASE_MESSAGING_SENDER_ID'),
      __FIREBASE_APP_ID__: publicValue('PUBLIC_FIREBASE_APP_ID'),
      __FIREBASE_MEASUREMENT_ID__: publicValue('PUBLIC_FIREBASE_MEASUREMENT_ID'),
      __FIREBASE_APP_CHECK_SITE_KEY__: publicValue('PUBLIC_FIREBASE_APP_CHECK_SITE_KEY'),
      __FIREBASE_APP_CHECK_DEBUG_TOKEN__: publicValue('PUBLIC_FIREBASE_APP_CHECK_DEBUG_TOKEN'),
      __FIREBASE_AI_MODEL__: publicValue('PUBLIC_FIREBASE_AI_MODEL'),
      __APP_DEV__: JSON.stringify(envMode === 'development'),
    },
    resolve: {
      alias: {
        'astro/entrypoints/prerender': astroPrerenderEntrypoint,
      },
    },
  },
});
