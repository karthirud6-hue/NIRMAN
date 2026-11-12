/// <reference types="vitest/config" />
import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

/**
 * Production Content Security Policy, pinned to this deployment's Supabase project.
 * Injected as a <meta> tag at build time because the Supabase URL differs per environment;
 * frame-ancestors (not allowed in <meta>) is sent as a header from public/_headers.
 */
export function contentSecurityPolicy(supabaseUrl: string) {
  const origin = new URL(supabaseUrl).origin;
  const ws = origin.replace(/^http/, 'ws');
  return [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline'",
    `img-src 'self' data: blob: ${origin}`,
    "font-src 'self'",
    `connect-src 'self' ${origin} ${ws}`,
    "worker-src 'self'",
    "manifest-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ].join('; ');
}

function cspPlugin(mode: string): Plugin {
  return {
    name: 'nirman-csp',
    apply: 'build',
    transformIndexHtml() {
      const url = loadEnv(mode, process.cwd(), 'VITE_').VITE_SUPABASE_URL;
      if (!url || !/^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/.test(url)) {
        throw new Error('VITE_SUPABASE_URL must be set to https://<ref>.supabase.co for a production build');
      }
      return [{ tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: contentSecurityPolicy(url) }, injectTo: 'head-prepend' }];
    },
  };
}

export default defineConfig(({ mode }) => ({
  plugins: [react(), tailwindcss(), cspPlugin(mode)],
  build: { sourcemap: false },
  test: {
    projects: [
      {
        extends: true,
        test: { name: 'db', include: ['supabase/tests/**/*.test.ts'], environment: 'node', testTimeout: 30000, hookTimeout: 60000 },
      },
      {
        extends: true,
        test: { name: 'web', include: ['src/**/*.test.{ts,tsx}'], environment: 'jsdom' },
      },
    ],
  },
}));