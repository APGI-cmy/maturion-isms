import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Root browser-component tests exercise MMM and mock this same canonical alias.
  resolve: { alias: { '@': fileURLToPath(new URL('./apps/mmm/src/', import.meta.url)) } },
  test: {
    include: [
      'modules/mat/tests/**/*.test.ts',
      'modules/mat/tests/**/*.test.tsx',
      'modules/MMM/tests/B3-ui/**/*.test.ts',
      'modules/MMM/tests/B4-framework/**/*.test.ts',
      'modules/MMM/tests/B4-framework/**/*.test.tsx',
      'packages/ai-centre/src/__tests__/**/*.test.ts',
      'api/**/*.test.ts',
    ],
    globals: true,
    reporters: ['verbose'],
    env: {
      // Normalize VITE_LIVE_DEPLOYMENT_URL: trim() removes leading/trailing
      // whitespace (including \n, \r from copy-pasted secrets), then strip
      // trailing slash so fetch(`${liveUrl}/`) produces a valid URL (T-W13-E2E-1/2/4/5 fix).
      VITE_LIVE_DEPLOYMENT_URL: (process.env.VITE_LIVE_DEPLOYMENT_URL ?? '').trim().replace(/\/$/, ''),
    },
  },
});
