import { defineConfig } from 'vitest/config';
export default defineConfig({
  oxc: { jsx: { runtime: 'automatic' } },
  test: {
    include: ['test/**/*.test.ts','test/**/*.test.tsx'], testTimeout: 30000, hookTimeout: 30000,
    // Counters live in memory during tests so runs never inherit another run's lockouts; Redis is exercised in test/hardening.test.ts.
    env: { LIMITER_STORE: 'memory' },
    coverage: {
      provider: 'v8', include: ['api/**/*.ts','app/components/**/*.{ts,tsx}'], exclude: ['api/start.ts','api/worker.ts'],
      reporter: ['text-summary','json-summary','lcov'], reportsDirectory: 'coverage'
    }
  }
});
