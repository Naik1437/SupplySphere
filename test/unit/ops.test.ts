import { spawnSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readlinkSync, writeFileSync } from 'node:fs';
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
    for (const needle of ['"$root/$target.env"', 'supplysphere-$target', '"$env_root/release.lock"', 'compose.staging.yaml', 'pg_dump', '$env_root/current', '$env_root/current-sha']) expect(script, needle).toContain(needle);
    expect(script.indexOf('pg_dump')).toBeLessThan(script.indexOf('run --rm --no-deps migrate'));
    expect(script.indexOf('"${compose[@]}" build')).toBeLessThan(script.indexOf('pg_dump'));
  });
  it('runs a staged release under the writable environment directory and preserves the pointer on migration failure', () => {
    const dir = mkdtempSync(join(process.env.EXEC_TMP ?? tmpdir(), 'release-'));
    const root = join(dir, 'host');
    const bin = join(dir, 'bin');
    mkdirSync(join(root,'staging'), {recursive:true});
    mkdirSync(bin);
    writeFileSync(join(root,'staging.env'),'');
    const script = join(dir,'deploy');
    writeFileSync(script,readFileSync('ops/deploy-host.sh','utf8').replace('root=/opt/supplysphere','root="'+root+'"'));
    const docker = join(bin,'docker');
    writeFileSync(docker, '#!/bin/sh\ncase "$*" in *pg_dump*) echo synthetic-dump;; *"run --rm --no-deps migrate"*) test "${MIGRATION_FAIL:-0}" = 0 || exit 42;; esac\n');
    chmodSync(docker,0o755);
    const archive = spawnSync('tar',['-cf','-','-T','/dev/null']).stdout;
    const deploy = (commit:string, fail:string) => spawnSync('bash',[script,commit,'staging'],{
      input:archive,encoding:'utf8',env:{...process.env,PATH:bin+':'+process.env.PATH,MIGRATION_FAIL:fail}
    });
    chmodSync(root,0o555);
    try {
      const good = deploy(sha,'0');
      expect(good.status,good.stderr).toBe(0);
      expect(readlinkSync(join(root,'staging','current'))).toBe(join(root,'staging','releases',sha));
      const failure = deploy('b'.repeat(40),'1');
      expect(failure.status).toBe(42);
      expect(readFileSync(join(root,'staging','current-sha'),'utf8').trim()).toBe(sha);
      expect(existsSync(join(root,'current-sha'))).toBe(false);
    } finally {
      chmodSync(root,0o755);
    }
  });
  it('the forced SSH command runs only the release command with a full hash and a known environment', () => {
    const run = (command: string) => spawnSync('bash', ['ops/deploy-ssh.sh'], { encoding: 'utf8', env: { PATH: '/usr/bin:/bin', SSH_ORIGINAL_COMMAND: command } as unknown as NodeJS.ProcessEnv });
    for (const bad of ['', 'ls', 'rm -rf /', '/opt/supplysphere/bin/deploy abc staging', '/opt/supplysphere/bin/deploy ' + sha + ' qa',
      '/opt/supplysphere/bin/deploy ' + sha + ' staging; id', '/opt/supplysphere/bin/deploy ' + sha + ' staging extra', 'bash -c id']) {
      const result = run(bad);
      expect(result.status, bad).toBe(126);
      expect(result.stderr).toContain('Refused');
    }
    // A valid command is handed to the release script, which is absent here: anything other than the refusal status proves it was accepted.
    expect(run('/opt/supplysphere/bin/deploy ' + sha + ' production').status).not.toBe(126);
  });
  it.each([[[]], [['staging']], [['qa', 'host.example.test', 'ssh-ed25519 AAAA']], [['staging', '10.0.0.1', 'ssh-ed25519 AAAA']],
    [['staging', 'host.example.test', 'ssh-rsa AAAA']], [['staging', 'host.example.test', 'ssh-ed25519 AAAA\nssh-ed25519 BBBB']]])('the bootstrap script rejects arguments %j before changing the host', args => {
    const result = spawnSync('bash', ['ops/bootstrap-host.sh', ...args], { encoding: 'utf8', env: { PATH: '/nonexistent:/usr/bin:/bin' } as unknown as NodeJS.ProcessEnv });
    expect(result.status).toBe(64);
    expect(result.stderr).not.toContain('apt-get');
  });
  it('the bootstrap script restricts the deploy key, generates secrets on the host and never seeds demo accounts', () => {
    const script = readFileSync('ops/bootstrap-host.sh', 'utf8');
    expect(script).toContain('command="%s/bin/deploy-ssh",restrict');
    expect(script).toContain('openssl rand -hex 24');
    expect(script).not.toMatch(/DEMO_PASSWORD=|--profile demo/);
    expect(script).toContain("printf 'ENABLE_DOCS=false\\n'");
    expect(script).toContain("printf 'ENABLE_DOCS=true\\n'");
  });
  it('the off-box backup encrypts before upload and refuses a loose settings file', () => {
    const script = readFileSync('ops/backup-offbox.sh', 'utf8');
    expect(script.indexOf('--symmetric')).toBeLessThan(script.indexOf('rclone copyto'));
    expect(script).toContain('must be mode 600');
  });
  it('all operational shell scripts parse', () => {
    for (const file of ['ops/deploy-ci.sh', 'ops/deploy-host.sh', 'ops/backup-restore.sh', 'ops/init-db.sh', 'ops/schema-drift.sh', 'ops/shutdown-drill.sh', 'ops/query-plans.sh', 'ops/bootstrap-host.sh', 'ops/deploy-ssh.sh', 'ops/backup-offbox.sh']) {
      expect(spawnSync('bash', ['-n', file], { encoding: 'utf8' }).status, file).toBe(0);
    }
  });
});
