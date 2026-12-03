import { spawnSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';

describe('tooling can import the API modules without leaving sockets open', () => {
  it('lets a script that imports auth and core exit even when Redis is configured', () => {
    // Regression: the demo seed imported api/auth, which opened a Redis connection at import time and never exited.
    const run = spawnSync(process.execPath, ['--import', 'tsx', '-e', 'await import("./api/auth.ts"); console.log("imported")'], {
      encoding: 'utf8', timeout: 20000,
      env: { ...process.env, REDIS_URL: 'redis://127.0.0.1:6399', LIMITER_STORE: '', DATABASE_URL: 'postgresql://u:p@127.0.0.1:1/x', JWT_SECRET: 'j'.repeat(40) } as unknown as NodeJS.ProcessEnv
    });
    expect(run.error, 'the process did not exit by itself').toBeUndefined();
    expect(run.stdout).toContain('imported');
    expect(run.status).toBe(0);
  });
});
