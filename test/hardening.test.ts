import { randomUUID } from 'node:crypto';
import Redis from 'ioredis';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { app } from '../api/app';
import { db, queryStats } from '../api/core';
import { RedisStore } from '../api/limits';
import { fixtureClient } from './support';

const fixtures = fixtureClient();

// Behind the Caddy gateway the API trusts exactly one proxy hop; tests send the forwarded address the gateway would.
app.set('trust proxy', 1);
const root = request(app);
const api = '/api/v1';
const password = process.env.DEMO_PASSWORD ?? '';
const octet = () => 1 + Math.floor(Math.random() * 250);
const address = () => '203.0.113.' + octet() + '.' + octet();
const fromAddress = (ip: string) => ip;
const signIn = (name: string, ip: string, pw = password) => root.post(api + '/auth/login').set('X-Forwarded-For', fromAddress(ip)).send({ email: name + '@demo.supplysphere.test', password: pw });
const tokens: Record<string, string> = {};
const get = (name: string, path: string) => root.get(api + path).set('authorization', 'Bearer ' + tokens[name]);
const post = (name: string, path: string, body: object = {}) => root.post(api + path).set('authorization', 'Bearer ' + tokens[name]).set('idempotency-key', randomUUID()).send(body);

beforeAll(async () => {
  if (!password) throw new Error('Pass the configured DEMO_PASSWORD and seed the database before running integration tests.');
  for (const name of ['procurement', 'warehouse', 'planner', 'quality', 'finance']) {
    const res = await signIn(name, address());
    expect(res.status, JSON.stringify(res.body)).toBe(200);
    tokens[name] = res.body.data.accessToken;
  }
});
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllEnvs(); });
afterAll(async () => { await Promise.all([db.$disconnect(),fixtures.$disconnect()]); });

describe('login protection', () => {
  it('locks an account after repeated failures from one address, even for the right password', async () => {
    const ip = address();
    for (let i = 0; i < 5; i++) expect((await signIn('quality', ip, 'wrong-password-' + i)).status).toBe(401);
    const locked = await signIn('quality', ip);
    expect(locked.status).toBe(429);
    expect(locked.body.error).toMatchObject({ code: 'RATE_LIMITED', requestId: expect.any(String) });
    expect(Number(locked.get('Retry-After'))).toBeGreaterThan(0);
  });
  it('does not let one address lock the same account for everyone else', async () => {
    const attacker = address();
    for (let i = 0; i < 5; i++) await signIn('planner', attacker, 'wrong-password-' + i);
    expect((await signIn('planner', attacker)).status).toBe(429);
    expect((await signIn('planner', address())).status).toBe(200);
    expect((await signIn('finance', attacker)).status).toBe(200);
  });
  it('resets the failure count after a successful sign-in', async () => {
    const ip = address();
    for (let i = 0; i < 3; i++) await signIn('warehouse', ip, 'wrong-password-' + i);
    expect((await signIn('warehouse', ip)).status).toBe(200);
    for (let i = 0; i < 3; i++) expect((await signIn('warehouse', ip, 'wrong-password-' + i)).status).toBe(401);
  });
  it('keys on the forwarded client address, not the proxy', async () => {
    const first = address();
    for (let i = 0; i < 5; i++) await signIn('procurement', first, 'wrong-password-' + i);
    expect((await signIn('procurement', first)).status).toBe(429);
    expect((await signIn('procurement', address())).status).toBe(200);
  });
});
describe('request rate limits', () => {
  it('limits each client address across the API and says when to retry', async () => {
    vi.stubEnv('IP_RATE_LIMIT', '3');
    const ip = fromAddress(address());
    for (let i = 0; i < 3; i++) expect((await root.get(api + '/health').set('X-Forwarded-For', ip)).status).toBe(200);
    const blocked = await root.get(api + '/health').set('X-Forwarded-For', ip);
    expect(blocked.status).toBe(429);
    expect(blocked.get('Retry-After')).toBe('60');
    expect(blocked.body.error.code).toBe('RATE_LIMITED');
    expect((await root.get(api + '/health').set('X-Forwarded-For', fromAddress(address()))).status).toBe(200);
  });
  it('limits business mutations per signed-in user', async () => {
    vi.stubEnv('MUTATION_RATE_LIMIT', '2');
    const supplier = () => post('finance', '/suppliers', { id: 'RL-' + randomUUID().slice(0, 8).toUpperCase(), name: 'Rate', leadDays: 1 });
    expect((await supplier()).status).toBe(403);
    expect((await supplier()).status).toBe(403);
    expect((await supplier()).status).toBe(429);
    vi.stubEnv('MUTATION_RATE_LIMIT', '1000');
    expect((await supplier()).status).toBe(403);
  });
  it('keeps counters in Redis so every API replica shares them', async () => {
    if (!process.env.REDIS_URL) return;
    const redis = new Redis(process.env.REDIS_URL, { maxRetriesPerRequest: 1 });
    try {
      const store = new RedisStore(redis);
      const key = 'test:' + randomUUID();
      expect(await store.increment(key, 1)).toBe(1);
      expect(await store.increment(key, 1)).toBe(2);
      expect(await store.read(key)).toBe(2);
      await new Promise(resolve => setTimeout(resolve, 1300));
      expect(await store.read(key)).toBe(0);
      await store.increment(key, 30);
      await store.clear(key);
      expect(await store.read(key)).toBe(0);
    } finally { redis.disconnect(); }
  });
});
describe('append-only history', () => {
  it('rejects edits to audit records and to a completed idempotency record', async () => {
    const id = 'IMM-' + randomUUID().slice(0, 8).toUpperCase();
    expect((await post('procurement', '/suppliers', { id, name: 'Immutable history', leadDays: 3 })).status).toBe(200);
    const audit = await db.audit.findFirstOrThrow({ where: { target: id } });
    await expect(fixtures.$executeRaw`UPDATE "Audit" SET "action" = 'FORGED' WHERE "id" = ${audit.id}`).rejects.toThrow(/append only/);
    await expect(db.$executeRaw`DELETE FROM "Audit" WHERE "id" = ${audit.id}`).rejects.toThrow();
    await expect(fixtures.$executeRaw`UPDATE "Audit" SET "details" = '{}'::jsonb WHERE "target" = ${id}`).rejects.toThrow(/append only/);
    expect(await db.audit.findUniqueOrThrow({ where: { id: audit.id } })).toMatchObject({ action: 'SUPPLIER_CREATED' });
    const done = await db.operation.findFirstOrThrow({ where: { key: { startsWith: audit.actorId + '.' }, result: { not: undefined } }, orderBy: { createdAt: 'desc' } });
    await expect(db.$executeRaw`UPDATE "Operation" SET "result" = '{"forged":true}'::jsonb WHERE "key" = ${done.key}`).rejects.toThrow(/write once/);
    await expect(fixtures.$executeRaw`UPDATE "Operation" SET "fingerprint" = 'x' WHERE "key" = ${done.key}`).rejects.toThrow(/write once/);
    await expect(db.$executeRaw`DELETE FROM "Operation" WHERE "key" = ${done.key}`).rejects.toThrow();
  });
  it('still lets the ledger refuse edits', async () => {
    const row = await db.ledger.findFirstOrThrow();
    await expect(fixtures.$executeRaw`UPDATE "Ledger" SET "quantityDelta" = 1 WHERE "id" = ${row.id}`).rejects.toThrow(/append only/);
  });
});
describe('integration failures stay safe and distinguishable', () => {
  const lookup = () => get('procurement', '/integrations/supplier-mock/NORTHSTAR');
  it('reports an unreachable supplier API as 502 without leaking addresses', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.stubEnv('SUPPLIER_MOCK_URL', 'http://127.0.0.1:9');
    const res = await lookup();
    expect(res.status).toBe(502);
    expect(res.body.error.code).toBe('INTEGRATION_UNAVAILABLE');
    expect(JSON.stringify(res.body)).not.toMatch(/127\.0\.0\.1|ECONNREFUSED|stack/i);
  });
  it('reports a provider timeout as 504', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(Object.assign(new Error('timeout'), { name: 'TimeoutError' }));
    const res = await lookup();
    expect(res.status).toBe(504);
    expect(res.body.error.code).toBe('INTEGRATION_TIMEOUT');
  });
  it('rejects a malformed provider answer instead of trusting it', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async () => Response.json({ supplierId: 'NORTHSTAR', leadDays: 'soon', mode: 'supplier-mock' }));
    const res = await lookup();
    expect(res.status).toBe(502);
    expect(res.body.error.code).toBe('INTEGRATION_BAD_RESPONSE');
  });
  it('reports a planning outage as 503 and recovers when it returns', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const boms = await get('planner', '/boms?limit=1');
    const plan = { bomId: boms.body.data[0].id, warehouseId: 'PUN-RAW', units: 1, availableMinutes: 60 };
    vi.stubEnv('PLANNING_URL', 'http://127.0.0.1:9');
    const down = await post('planner', '/planning', plan);
    expect(down.status).toBe(503);
    expect(down.body.error.code).toBe('UPSTREAM_UNAVAILABLE');
    vi.unstubAllEnvs();
    expect((await post('planner', '/planning', plan)).status).toBe(200);
  });
  it('rejects valid JSON with the wrong analytics response shape', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async () => Response.json({ invalid: true }));
    const result = await get('finance','/analytics');
    expect(result.status).toBe(502);
    expect(result.body.error.code).toBe('SERVICE_ERROR');
    expect(JSON.stringify(result.body)).not.toContain('invalid":true');
  });
  it('treats a planning service rejection as a 502 service error', async () => {
    const boms = await get('planner', '/boms?limit=1');
    vi.spyOn(globalThis, 'fetch').mockImplementation(async () => Response.json({ detail: 'nope' }, { status: 422 }));
    const res = await post('planner', '/planning', { bomId: boms.body.data[0].id, warehouseId: 'PUN-RAW', units: 1, availableMinutes: 60 });
    expect(res.status).toBe(502);
    expect(res.body.error.code).toBe('SERVICE_ERROR');
  });
});
it('gives the runtime login only the required table and column privileges', async () => {
  const [acl] = await db.$queryRaw<Record<string,string|boolean>[]>`
    SELECT current_user AS role,
      has_table_privilege(current_user, '"User"', 'INSERT') AS "canCreateUsers",
      has_column_privilege(current_user, '"User"', 'role', 'UPDATE') AS "canChangeUserRole",
      has_column_privilege(current_user, '"Lot"', 'onHand', 'UPDATE') AS "canSetStock",
      has_column_privilege(current_user, '"PurchaseOrder"', 'status', 'UPDATE') AS "canAdvancePurchases",
      has_column_privilege(current_user, '"PurchaseOrder"', 'dueAt', 'UPDATE') AS "canChangeDueDate",
      has_table_privilege(current_user, '"Audit"', 'DELETE') AS "canDeleteAudit",
      has_table_privilege(current_user, '"_prisma_migrations"', 'SELECT') AS "canReadMigrationHistory"`;
  expect(acl).toEqual({role:'supply_app',canCreateUsers:false,canChangeUserRole:false,canSetStock:false,
    canAdvancePurchases:true,canChangeDueDate:false,canDeleteAudit:false,canReadMigrationHistory:false});
  await expect(db.$executeRaw`UPDATE "User" SET role='FINANCE' WHERE false`).rejects.toThrow(/denied|privilege/i);
});
describe('logs never carry credentials or business payloads', () => {
  it('keeps passwords, tokens, signatures and request bodies out of every log line', async () => {
    const lines: string[] = [];
    const capture = (...args: unknown[]) => { lines.push(args.map(String).join(' ')); };
    vi.spyOn(console, 'log').mockImplementation(capture);
    vi.spyOn(console, 'error').mockImplementation(capture);
    const secretPassword = 'Sup3r-Secret-Password-' + randomUUID();
    const marker = 'CONFIDENTIAL-NOTE-' + randomUUID();
    await signIn('finance', address(), secretPassword);
    await post('procurement', '/suppliers', { id: 'bad id!', name: marker, leadDays: 1 });
    await post('quality', '/batches/none/hold', { reason: marker });
    await root.post(api + '/webhooks/supplier').type('json').set('x-supplier-id', 'NORTHSTAR').set('x-supplier-timestamp', String(Math.floor(Date.now() / 1000))).set('x-supplier-signature', 'f'.repeat(64)).send(JSON.stringify({ note: marker }));
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('fetch failed key=' + marker));
    await get('procurement', '/integrations/supplier-mock/NORTHSTAR');
    const text = lines.join(String.fromCharCode(10));
    expect(lines.length).toBeGreaterThan(3);
    for (const secret of [secretPassword, marker, tokens.procurement, 'f'.repeat(64), process.env.JWT_SECRET, process.env.SERVICE_TOKEN, process.env.SUPPLIER_WEBHOOK_SECRET]) {
      if (secret) expect(text).not.toContain(secret);
    }
    for (const line of lines.filter(l => l.startsWith('{'))) expect(Object.keys(JSON.parse(line)).every(k => ['requestId', 'method', 'route', 'status', 'elapsedMs', 'event', 'provider', 'attempt', 'code', 'type', 'store'].includes(k)), line).toBe(true);
  });
});
describe('response hardening', () => {
  it('sends no-store and nosniff on API responses and a scoped policy on Swagger', async () => {
    const res = await root.get(api + '/health');
    expect(res.get('Cache-Control')).toBe('no-store');
    expect(res.get('X-Content-Type-Options')).toBe('nosniff');
    expect(res.get('X-Powered-By')).toBeUndefined();
    const docs = await root.get(api + '/docs/');
    expect(docs.get('Content-Security-Policy')).toContain("frame-ancestors 'none'");
    expect(docs.get('Content-Security-Policy')).toContain("default-src 'self'");
  });
  it('can switch Swagger off for production while keeping the API contract', async () => {
    vi.stubEnv('ENABLE_DOCS', 'false');
    vi.resetModules();
    const { app: locked } = await import('../api/app');
    expect((await request(locked).get(api + '/docs/')).status).toBe(404);
    expect((await request(locked).get(api + '/openapi.json')).status).toBe(200);
  });
  it('returns the same safe envelope for unknown routes, bad JSON and oversized bodies', async () => {
    const unknown = await root.get(api + '/nothing-here');
    expect(unknown.status).toBe(404);
    expect(unknown.body.error).toMatchObject({ code: 'NOT_FOUND', requestId: expect.any(String) });
    const malformed = await root.post(api + '/auth/login').type('json').send('{"email":');
    expect(malformed.status).toBe(400);
    const huge = await root.post(api + '/auth/login').send({ email: 'a@example.test', password: 'x'.repeat(60_000) });
    expect(huge.status).toBe(413);
    for (const res of [unknown, malformed, huge]) expect(JSON.stringify(res.body)).not.toMatch(/at .*\.ts|node_modules|stack/i);
  });
  it('echoes a safe caller request id and replaces an unsafe one', async () => {
    expect((await root.get(api + '/health').set('X-Request-Id', 'client-request-0001')).get('X-Request-Id')).toBe('client-request-0001');
    const replaced = await root.get(api + '/health').set('X-Request-Id', 'bad id\twith spaces');
    expect(replaced.get('X-Request-Id')).toMatch(/^[0-9a-f-]{36}$/);
  });
});
describe('database access patterns', () => {
  const lists: [string, string, string][] = [
    ['warehouse', '/inventory', 'lots'], ['warehouse', '/ledger', 'ledger'], ['warehouse', '/receipts', 'receipts'],
    ['finance', '/purchase-orders', 'orders'], ['planner', '/work-orders', 'work orders'], ['planner', '/boms', 'boms'],
    ['quality', '/batches', 'batches'], ['finance', '/jobs', 'jobs'], ['procurement', '/suppliers', 'suppliers']
  ];
  async function statements(name: string, path: string) {
    await new Promise(resolve => setTimeout(resolve, 30));
    const before = queryStats.count;
    const res = await get(name, path);
    expect(res.status, path).toBe(200);
    await new Promise(resolve => setTimeout(resolve, 30));
    return { count: queryStats.count - before, rows: res.body.data.length as number };
  }
  it.each(lists)('%s %s uses a small constant number of statements however many rows it returns (no N+1)', async (name, path) => {
    // Warm both request shapes first so one-time engine work is not counted against either.
    await statements(name, path + '?limit=1');
    await statements(name, path + '?limit=100');
    const one = await statements(name, path + '?limit=1');
    const many = await statements(name, path + '?limit=100');
    // Relations are loaded once per relation, and only when a row in the page references one, so the counts may differ by a
    // relation or two between pages, but they never grow with the number of rows: an N+1 pattern would issue at least one per row.
    expect(many.count).toBeLessThanOrEqual(12);
    expect(Math.abs(many.count - one.count)).toBeLessThanOrEqual(3);
    if (many.rows >= 20) expect(many.count).toBeLessThan(many.rows / 2);
  });
  it('bounds a page at 100 rows and rejects larger requests', async () => {
    expect((await get('warehouse', '/inventory?limit=101')).status).toBe(422);
    expect((await get('warehouse', '/inventory?limit=0')).status).toBe(422);
    expect((await get('warehouse', '/inventory?offset=-1')).status).toBe(422);
    expect((await get('warehouse', '/inventory?bogus=1')).status).toBe(422);
  });
});
