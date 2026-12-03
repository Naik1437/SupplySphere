import { spawnSync } from 'node:child_process';
import { chmodSync, existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const bash = process.platform === 'win32' ? [] : ['bash'];
const sha = 'a'.repeat(40);
const base = { DEPLOY_KEY: 'KEY', DEPLOY_KNOWN_HOSTS: 'host ssh-ed25519 AAAA', DEPLOY_TARGET: 'deploy@app.example.test', RELEASE_SHA: sha, DEPLOY_HEALTH_URL: 'https://app.example.test', DEPLOY_ENV: 'staging' };
function stubbedRun(script: string, env: Record<string, string | undefined>) {
  const bin = mkdtempSync(join(process.env.EXEC_TMP ?? tmpdir(), 'stubs-'));
  const log = join(bin, 'calls.log');
  for (const tool of ['git', 'ssh', 'curl']) {
    writeFileSync(join(bin, tool), '#!/bin/sh\necho "' + tool + ' $*" >> "' + log + '"\ncat >/dev/null 2>&1 < /dev/null\n');
    chmodSync(join(bin, tool), 0o755);
  }
  const result = spawnSync('bash', [script], { env: { PATH: bin + ':' + process.env.PATH, ...env } as unknown as NodeJS.ProcessEnv, encoding: 'utf8' });
  return { ...result, calls: existsSync(log) ? readFileSync(log, 'utf8') : '' };
}
describe.skipIf(!bash.length)('deployment scripts', () => {
  it('ship the exact commit to the pinned host and check HTTPS health on success', () => {
    const run = stubbedRun('ops/deploy-ci.sh', base);
    expect(run.status, run.stderr).toBe(0);
    expect(run.calls).toContain('git archive ' + sha);
    expect(run.calls).toMatch(/ssh .*StrictHostKeyChecking=yes .*deploy@app\.example\.test \/opt\/supplysphere\/bin\/deploy a{40} staging/);
    expect(run.calls).toContain('curl --fail --max-time 15 --retry 3 https://app.example.test/api/v1/ready');
    expect(run.calls).toContain('curl --fail --max-time 15 https://app.example.test/');
  });
  it.each([
    ['a missing deploy key', { DEPLOY_KEY: undefined }],
    ['a missing pinned host key', { DEPLOY_KNOWN_HOSTS: undefined }],
    ['a missing target environment', { DEPLOY_ENV: undefined }],
    ['an unknown environment', { DEPLOY_ENV: 'qa' }],
    ['a shell-injection target', { DEPLOY_TARGET: 'deploy@app.example.test; rm -rf /' }],
    ['a short commit', { RELEASE_SHA: 'abc123' }],
    ['an uppercase or non-hex commit', { RELEASE_SHA: 'Z'.repeat(40) }],
    ['a plain HTTP health URL', { DEPLOY_HEALTH_URL: 'http://app.example.test' }],
    ['a health URL with a path', { DEPLOY_HEALTH_URL: 'https://app.example.test/x?y=1' }]
  ])('refuses %s before contacting any host', (_name, override) => {
    const run = stubbedRun('ops/deploy-ci.sh', { ...base, ...override });
    expect(run.status).not.toBe(0);
    expect(run.calls).not.toContain('ssh');
  });
  it('fails the release when the health check fails', () => {
    const bin = mkdtempSync(join(process.env.EXEC_TMP ?? tmpdir(), 'stubs-'));
    for (const [tool, code] of [['git', 0], ['ssh', 0], ['curl', 22]] as const) { writeFileSync(join(bin, tool), '#!/bin/sh\ncat >/dev/null\nexit ' + code + '\n'); chmodSync(join(bin, tool), 0o755); }
    expect(spawnSync('bash', ['ops/deploy-ci.sh'], { env: { PATH: bin + ':' + process.env.PATH, ...base } as unknown as NodeJS.ProcessEnv, encoding: 'utf8' }).status).toBe(22);
  });
  it.each([[[]], [[sha]], [[sha, 'qa']], [['abc', 'staging']], [[sha, 'staging', 'extra']]])('the host script rejects arguments %j before touching Docker', args => {
    const run = spawnSync('bash', ['ops/deploy-host.sh', ...args], { encoding: 'utf8', env: { PATH: '/nonexistent:/usr/bin:/bin' } as unknown as NodeJS.ProcessEnv });
    expect(run.status).not.toBe(0);
    expect(run.stderr).not.toContain('docker');
  });
  it('keeps staging and production apart on the host', () => {
    const script = readFileSync('ops/deploy-host.sh', 'utf8');
    for (const needle of ['"$root/$target.env"', 'supplysphere-$target', '"$env_root.release.lock"', 'compose.staging.yaml', 'pg_dump']) expect(script, needle).toContain(needle);
    expect(script.indexOf('pg_dump')).toBeLessThan(script.indexOf('run --rm --no-deps migrate'));
    expect(script.indexOf('"${compose[@]}" build')).toBeLessThan(script.indexOf('pg_dump'));
  });
  it('all operational shell scripts parse', () => {
    for (const file of ['ops/deploy-ci.sh', 'ops/deploy-host.sh', 'ops/backup-restore.sh', 'ops/init-db.sh', 'ops/schema-drift.sh', 'ops/shutdown-drill.sh', 'ops/query-plans.sh']) {
      expect(spawnSync('bash', ['-n', file], { encoding: 'utf8' }).status, file).toBe(0);
    }
  });
});
