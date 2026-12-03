// Boundary checks on the resolved Compose configuration. Run on a machine with Docker; CI runs it in the static job.
// Verifies network exposure, health checks, hardening flags, required-secret failures and per-environment differences.
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const failures = [];
const check = (condition, message) => { console.log((condition ? 'ok   ' : 'FAIL ') + message); if (!condition) failures.push(message); };
const secretsEnv = (() => {
  const file = join(mkdtempSync(join(tmpdir(), 'compose-')), 'env');
  writeFileSync(file, ['POSTGRES_PASSWORD', 'APP_DB_PASSWORD', 'JWT_SECRET', 'SERVICE_TOKEN', 'SUPPLIER_WEBHOOK_SECRET'].map(k => k + '=' + 'x'.repeat(40)).join('\n') + '\nAPP_DOMAIN=app.example.test\n');
  return file;
})();
const resolve = (files, env = secretsEnv) => JSON.parse(execFileSync('docker', ['compose', '--env-file', env, ...files.flatMap(f => ['-f', f]), 'config', '--format', 'json'], { encoding: 'utf8' }));
const longRunning = ['db', 'redis', 'planning', 'analytics', 'api', 'worker', 'web', 'gateway'];

const local = resolve(['compose.yaml']);
const published = Object.entries(local.services).filter(([, s]) => s.ports?.length).map(([name, s]) => name + ':' + s.ports.map(p => (p.host_ip ?? '') + ':' + p.published).join(','));
check(published.length === 1 && published[0].startsWith('gateway:127.0.0.1:'), 'local: only the gateway is published, on loopback (' + published.join(' ') + ')');
check(!local.services.db.ports && !local.services.redis.ports, 'local: PostgreSQL and Redis publish no ports');
check(longRunning.every(n => local.services[n]?.healthcheck?.test), 'local: every long-running service has a health check');
for (const n of ['api', 'worker', 'web', 'planning', 'analytics']) {
  check(local.services[n].read_only === true && local.services[n].cap_drop?.includes('ALL') && local.services[n].security_opt?.includes('no-new-privileges:true'), 'local: ' + n + ' is read-only, drops all capabilities and cannot gain privileges');
}
check(Object.values(local.services).every(s => !s.privileged && !s.volumes?.some(v => String(v.source).includes('docker.sock'))), 'local: no privileged container and no Docker socket mount');
check(local.services.api.environment.TRUST_PROXY_HOPS === '1', 'local: the API trusts exactly the gateway hop');
check(local.services.api.environment.DATABASE_URL.includes('supply_app:') && local.services.migrate.environment.DATABASE_URL.includes('supply_admin:'), 'local: runtime uses supply_app and only migrations use the schema owner');
check(local.services.api.stop_grace_period === '30s', 'local: the API gets 30 seconds to drain');

const production = resolve(['compose.yaml', 'compose.production.yaml']);
check(production.services.gateway.ports.map(p => p.published).sort().join() === '443,80', 'production: the gateway publishes 80 and 443');
check(production.services.api.environment.SECURE_COOKIES === 'true' && production.services.api.environment.ENABLE_DOCS === 'false', 'production: secure cookies on, Swagger off');
check(longRunning.every(n => production.services[n].restart === 'unless-stopped'), 'production: every long-running service restarts on failure');
check(!production.services.db.ports && !production.services.redis.ports, 'production: PostgreSQL and Redis publish no ports');
const staging = resolve(['compose.yaml', 'compose.production.yaml', 'compose.staging.yaml']);
check(staging.services.api.environment.ENABLE_DOCS === 'true' && staging.services.api.environment.SECURE_COOKIES === 'true', 'staging: production-like with Swagger on');

const noSecrets = join(mkdtempSync(join(tmpdir(), 'compose-')), 'empty');
writeFileSync(noSecrets, '');
const missing = spawnSync('docker', ['compose', '--env-file', noSecrets, '-f', 'compose.yaml', 'config', '--quiet'], { encoding: 'utf8' });
check(missing.status !== 0 && /init-env\.mjs/.test(missing.stderr), 'a missing secret stops Compose with a message that names scripts/init-env.mjs');
const noDomain = join(mkdtempSync(join(tmpdir(), 'compose-')), 'nodomain');
writeFileSync(noDomain, readEnv(secretsEnv).replace(/APP_DOMAIN=.*\n?/, ''));
const missingDomain = spawnSync('docker', ['compose', '--env-file', noDomain, '-f', 'compose.yaml', '-f', 'compose.production.yaml', 'config', '--quiet'], { encoding: 'utf8' });
check(missingDomain.status !== 0 && /APP_DOMAIN|verified HTTPS hostname/i.test(missingDomain.stderr), 'production refuses to start without a verified APP_DOMAIN');

function readEnv(file) { return execFileSync(process.platform === 'win32' ? 'powershell' : 'cat', process.platform === 'win32' ? ['-NoProfile', '-Command', 'Get-Content -Raw "' + file + '"'] : [file], { encoding: 'utf8' }); }
if (failures.length) { console.error('\n' + failures.length + ' check(s) failed'); process.exit(1); }
console.log('\nAll compose boundary checks passed');
