import { randomUUID } from 'node:crypto';
import Redis from 'ioredis';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { app } from '../api/app';
import { db, queryStats } from '../api/core';
import { RedisStore } from '../api/limits';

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
afterAll(async () => { await db.$disconnect(); });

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
    await expect(db.$executeRaw`UPDATE "Audit" SET "action" = 'FORGED' WHERE "id" = ${audit.id}`).rejects.toThrow(/append only/);
    await expect(db.$executeRaw`DELETE FROM "Audit" WHERE "id" = ${audit.id}`).rejects.toThrow();
    await expect(db.$executeRaw`UPDATE "Audit" SET "details" = '{}'::jsonb WHERE "target" = ${id}`).rejects.toThrow(/append only/);
    expect(await db.audit.findUniqueOrThrow({ where: { id: audit.id } })).toMatchObject({ action: 'SUPPLIER_CREATED' });
    const done = await db.operation.findFirstOrThrow({ where: { key: { startsWith: audit.actorId + '.' }, result: { not: undefined } }, orderBy: { createdAt: 'desc' } });
    await expect(db.$executeRaw`UPDATE "Operation" SET "result" = '{"forged":true}'::jsonb WHERE "key" = ${done.key}`).rejects.toThrow(/write once/);
    await expect(db.$executeRaw`UPDATE "Operation" SET "fingerprint" = 'x' WHERE "key" = ${done.key}`).rejects.toThrow(/write once/);
    await expect(db.$executeRaw`DELETE FROM "Operation" WHERE "key" = ${done.key}`).rejects.toThrow();
  });
  it('still lets the ledger refuse edits', async () => {
    const row = await db.ledger.findFirstOrThrow();
    await expect(db.$executeRaw`UPDATE "Ledger" SET "quantityDelta" = 1 WHERE "id" = ${row.id}`).rejects.toThrow(/append only/);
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
  it('treats a planning service rejection as a 502 service error', async () => {
    const boms = await get('planner', '/boms?limit=1');
    vi.spyOn(globalThis, 'fetch').mockImplementation(async () => Response.json({ detail: 'nope' }, { status: 422 }));
    const res = await post('planner', '/planning', { bomId: boms.body.data[0].id, warehouseId: 'PUN-RAW', units: 1, availableMinutes: 60 });
    expect(res.status).toBe(502);
    expect(res.body.error.code).toBe('SERVICE_ERROR');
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
  it.each(lists)('%s %s issues the same number of statements for 1 row or a full page (no N+1)', async (name, path) => {
    await statements(name, path + '?limit=1');
    const one = await statements(name, path + '?limit=1');
    const many = await statements(name, path + '?limit=100');
    expect(many.count).toBe(one.count);
    // Equal counts are the N+1 proof; the ceiling only catches a relation being added carelessly.
    expect(many.count).toBeLessThanOrEqual(12);
  });
  it('bounds a page at 100 rows and rejects larger requests', async () => {
    expect((await get('warehouse', '/inventory?limit=101')).status).toBe(422);
    expect((await get('warehouse', '/inventory?limit=0')).status).toBe(422);
    expect((await get('warehouse', '/inventory?offset=-1')).status).toBe(422);
    expect((await get('warehouse', '/inventory?bogus=1')).status).toBe(422);
  });
});
