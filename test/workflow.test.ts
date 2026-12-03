import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { app } from '../api/app';
import { db } from '../api/core';
import { contract } from './support';

const root = request(app);
const api = '/api/v1';
const suffix = randomUUID().slice(0, 8).toUpperCase();
const raw = 'WF-RAW-' + suffix;
const finished = 'WF-FG-' + suffix;
const roles = ['procurement', 'supplier', 'warehouse', 'planner', 'quality', 'finance'] as const;
type Role = typeof roles[number];
const tokens: Partial<Record<Role, string>> = {};
const get = (role: Role, path: string) => root.get(api + path).set('authorization', 'Bearer ' + tokens[role]);
const post = (role: Role, path: string, body: object = {}) => root.post(api + path).set('authorization', 'Bearer ' + tokens[role]).set('idempotency-key', randomUUID()).send(body);
const tomorrow = () => new Date(Date.now() + 86400000).toISOString();
let bomId = '', lotId = '', work = '', batch = '';

async function newOrder(quantity: number) {
  const res = await post('planner', '/work-orders', { bomId, warehouseId: 'PUN-RAW', quantity });
  contract('post /work-orders', res);
  return res.body.data.id as string;
}
async function toReleased(quantity: number) {
  const id = await newOrder(quantity);
  contract('post /work-orders/:id/reserve', await post('planner', '/work-orders/' + id + '/reserve'));
  contract('post /work-orders/:id/release', await post('planner', '/work-orders/' + id + '/release'));
  return id;
}
const lot = () => db.lot.findUniqueOrThrow({ where: { id: lotId } });

beforeAll(async () => {
  for (const role of roles) {
    const res = await root.post(api + '/auth/login').set('X-Forwarded-For', '198.51.100.' + (1 + Math.floor(Math.random() * 250))).send({ email: role + '@demo.supplysphere.test', password: process.env.DEMO_PASSWORD });
    expect(res.status, JSON.stringify(res.body)).toBe(200);
    tokens[role] = res.body.data.accessToken;
  }
  await db.item.create({ data: { id: raw, name: 'Workflow raw material', baseUnit: 'ea', kind: 'RAW', safetyStock: 0, conversions: { create: { unit: 'ea', multiplier: 1 } } } });
  await db.item.create({ data: { id: finished, name: 'Workflow product', baseUnit: 'ea', kind: 'FINISHED', safetyStock: 0, conversions: { create: { unit: 'ea', multiplier: 1 } } } });
});
afterAll(async () => { await db.$disconnect(); });

describe.sequential('typed contracts across the production chain', () => {
  it('procures and receives raw material', async () => {
    const created = await post('procurement', '/purchase-orders', { supplierId: 'NORTHSTAR', warehouseId: 'PUN-RAW', dueAt: tomorrow(), lines: [{ itemId: raw, quantity: 1000, unitCostPaise: 1 }] });
    contract('post /purchase-orders', created);
    const id = created.body.data.id as string;
    contract('post /purchase-orders/:id/approve', await post('finance', '/purchase-orders/' + id + '/approve'));
    contract('post /purchase-orders/:id/acknowledge', await post('supplier', '/purchase-orders/' + id + '/acknowledge'));
    const receipt = await post('warehouse', '/receipts', { orderId: id, lineId: created.body.data.lines[0].id, binId: 'RAW-A1', quantity: 1000 });
    contract('post /receipts', receipt);
    lotId = receipt.body.data.lot.id;
  });
  it('creates a BOM and plans a shortfall with a dated, late suggested order', async () => {
    const created = await post('planner', '/boms', { itemId: finished, version: 1, minutesPerUnit: 10, lines: [{ itemId: raw, quantity: 5, unit: 'ea' }] });
    contract('post /boms', created);
    bomId = created.body.data.id;
    const plan = await post('planner', '/planning', { bomId, warehouseId: 'PUN-RAW', units: 300, availableMinutes: 2000, needByDay: 1 });
    contract('post /planning', plan);
    const row = plan.body.data.materials[0];
    expect(row).toMatchObject({ itemId: raw, gross: 1500, available: 1000, shortage: 500, firstCoveredDay: null });
    expect(row.suggestedOrder).toEqual({ quantity: 500, orderByDay: 1, lateByDays: 0 });
    expect(plan.body.data).toMatchObject({ requiredMinutes: 3000, capacityShortfallMinutes: 1000, maxUnitsInCapacity: 200 });
    expect(plan.body.data.forecast.method).toBe('moving-average-3');
    expect((await post('planner', '/planning', { bomId, warehouseId: 'PUN-RAW', units: 1, availableMinutes: 1, needByDay: 31 })).status).toBe(422);
  });
  it('issues less than reserved and returns the difference to free stock with a variance audit', async () => {
    work = await toReleased(10);
    expect(await lot()).toMatchObject({ onHand: 1000, reserved: 50 });
    const issued = await post('warehouse', '/work-orders/' + work + '/consume', { actuals: [{ itemId: raw, quantity: 45 }] });
    contract('post /work-orders/:id/consume', issued);
    expect(await lot()).toMatchObject({ onHand: 955, reserved: 0 });
    expect(await db.reservation.findUniqueOrThrow({ where: { orderId_lotId: { orderId: work, lotId } } })).toMatchObject({ quantity: 50, consumed: 45, status: 'CONSUMED' });
    const moves = await db.ledger.findMany({ where: { ref: work, type: { in: ['CONSUME', 'UNRESERVE'] } }, orderBy: { type: 'asc' } });
    expect(moves.map(m => [m.type, m.quantityDelta, m.reservedDelta])).toEqual([['CONSUME', -45, -45], ['UNRESERVE', 0, -5]]);
    const audit = await db.audit.findFirstOrThrow({ where: { target: work, action: 'CONSUMED' } });
    expect(audit.details).toEqual({ variance: [{ itemId: raw, reserved: 50, consumed: 45 }] });
    contract('get /inventory/reconciliation', await get('warehouse', '/inventory/reconciliation'));
    expect((await get('warehouse', '/inventory/reconciliation')).body.data).toEqual([]);
  });
  it('rejects over-issue, unknown components and duplicate lines without touching stock', async () => {
    const id = await toReleased(4);
    const before = await lot();
    for (const [body, code] of [
      [{ actuals: [{ itemId: raw, quantity: 21 }] }, 'OVER_ISSUE'],
      [{ actuals: [{ itemId: 'NOT-A-COMPONENT', quantity: 1 }] }, 'INVALID_COMPONENT']
    ] as const) {
      const res = await post('warehouse', '/work-orders/' + id + '/consume', body);
      expect(res.status, JSON.stringify(res.body)).toBe(422);
      expect(res.body.error.code).toBe(code);
    }
    expect((await post('warehouse', '/work-orders/' + id + '/consume', { actuals: [{ itemId: raw, quantity: 1 }, { itemId: raw, quantity: 2 }] })).status).toBe(422);
    expect((await post('warehouse', '/work-orders/' + id + '/consume', { actuals: [{ itemId: raw, quantity: -1 }] })).status).toBe(422);
    expect((await post('warehouse', '/work-orders/' + id + '/consume', { unexpected: true })).status).toBe(422);
    expect((await post('planner', '/work-orders/' + id + '/consume')).status).toBe(403);
    expect(await lot()).toMatchObject({ onHand: before.onHand, reserved: before.reserved });
    const full = await post('warehouse', '/work-orders/' + id + '/consume');
    contract('post /work-orders/:id/consume', full);
    expect(await lot()).toMatchObject({ onHand: before.onHand - 20, reserved: before.reserved - 20 });
    expect(await db.reservation.findUniqueOrThrow({ where: { orderId_lotId: { orderId: id, lotId } } })).toMatchObject({ consumed: 20, status: 'CONSUMED' });
  });
  it('issuing zero returns the whole reservation, and cancel releases a reservation', async () => {
    const id = await toReleased(2);
    contract('post /work-orders/:id/consume', await post('warehouse', '/work-orders/' + id + '/consume', { actuals: [{ itemId: raw, quantity: 0 }] }));
    expect(await db.reservation.findUniqueOrThrow({ where: { orderId_lotId: { orderId: id, lotId } } })).toMatchObject({ consumed: 0, status: 'CANCELED' });
    const other = await newOrder(3);
    await post('planner', '/work-orders/' + other + '/reserve').expect(200);
    const held = (await lot()).reserved;
    contract('post /work-orders/:id/cancel', await post('planner', '/work-orders/' + other + '/cancel'));
    expect((await lot()).reserved).toBe(held - 15);
    expect((await post('planner', '/work-orders/' + other + '/cancel')).status).toBe(409);
    expect((await db.ledger.findMany({ where: { lotId } })).reduce((s, m) => s + m.reservedDelta, 0)).toBe((await lot()).reserved);
  });
  it('records itemised downtime and scrap with reasons', async () => {
    contract('post /work-orders/:id/downtime', await post('planner', '/work-orders/' + work + '/downtime', { minutes: 20, reason: 'Tool change' }));
    await post('planner', '/work-orders/' + work + '/downtime', { minutes: 15, reason: 'tool change' }).expect(200);
    expect(await db.downtime.count({ where: { orderId: work } })).toBe(2);
    expect((await post('planner', '/work-orders/' + work + '/downtime', { minutes: 0, reason: 'x' })).status).toBe(422);
    const bin = { binId: 'FG-B1' };
    expect((await post('planner', '/work-orders/' + work + '/output', { ...bin, quantity: 8, scrap: 2 })).status).toBe(422);
    const over = await post('planner', '/work-orders/' + work + '/output', { ...bin, quantity: 9, scrap: 2, scrapReason: 'Tool wear' });
    expect(over.status).toBe(409);
    expect(over.body.error.code).toBe('OVER_OUTPUT');
    const output = await post('planner', '/work-orders/' + work + '/output', { ...bin, quantity: 8, scrap: 2, scrapReason: 'Tool wear' });
    contract('post /work-orders/:id/output', output);
    expect(output.body.data).toMatchObject({ quantity: 8, scrap: 2, scrapReason: 'Tool wear', status: 'HOLD' });
    batch = output.body.data.id;
    await expect(db.$executeRaw`UPDATE "Downtime" SET "minutes" = 1 WHERE "orderId" = ${work}`).rejects.toThrow(/append only/);
  });
  it('windows analytics, reports scrap and downtime reasons, and flags nothing as truncated', async () => {
    const all = await get('finance', '/analytics');
    contract('get /analytics', all);
    expect(all.body.data.productionYield.scrap).toBeGreaterThanOrEqual(2);
    expect(all.body.data.downtime.byReason).toEqual(expect.arrayContaining([expect.objectContaining({ reason: 'tool change', minutes: expect.any(Number) })]));
    expect(all.body.data.scope).toMatchObject({ truncated: false, from: null, to: null });
    const future = await get('finance', '/analytics?from=' + encodeURIComponent(new Date(Date.now() + 86400000 * 30).toISOString()));
    contract('get /analytics', future);
    expect(future.body.data.fulfillment.orders).toBe(0);
    expect(future.body.data.downtime.byReason).toEqual([]);
    const past = await get('finance', '/analytics?to=2001-01-01T00:00:00.000Z');
    expect(past.body.data.supplierPerformance).toEqual([]);
    expect(past.body.data.productionYield).toMatchObject({ planned: 0, output: 0, yieldPercent: null });
    expect((await get('finance', '/analytics?from=2026-12-02T00:00:00.000Z&to=2026-12-01T00:00:00.000Z')).status).toBe(422);
    expect((await get('finance', '/analytics?from=yesterday')).status).toBe(422);
    expect((await get('finance', '/analytics?unknown=1')).status).toBe(422);
    expect((await get('warehouse', '/analytics')).status).toBe(403);
  });
  it('holds, inspects, releases and dispatches, keeping inspection history append-only', async () => {
    const fail = await post('quality', '/batches/' + batch + '/inspections', { result: 'FAIL', notes: 'Burr on flange' });
    contract('post /batches/:id/inspections', fail);
    await post('quality', '/batches/' + batch + '/inspections', { result: 'PASS', notes: 'Reworked' }).expect(200);
    contract('post /batches/:id/hold', await post('quality', '/batches/' + batch + '/hold', { reason: 'Customer audit' }));
    expect((await post('quality', '/batches/' + batch + '/release', { reason: 'Too early' })).status).toBe(409);
    await post('quality', '/batches/' + batch + '/inspections', { result: 'PASS', notes: 'Audit complete' }).expect(200);
    contract('post /batches/:id/release', await post('quality', '/batches/' + batch + '/release', { reason: 'Final inspection passed' }));
    await expect(db.$executeRaw`UPDATE "Inspection" SET "result" = 'PASS' WHERE "batchId" = ${batch}`).rejects.toThrow(/append only/);
    contract('post /batches/:id/dispatch', await post('warehouse', '/batches/' + batch + '/dispatch', { destination: 'Synthetic customer' }));
    const trace = await get('quality', '/batches/' + batch + '/trace');
    contract('get /batches/:id/trace', trace);
    expect(trace.body.data.order.reservations).toEqual([expect.objectContaining({ lotId, quantity: 50, consumed: 45 })]);
    expect(trace.body.data.inspections.length).toBeGreaterThanOrEqual(4);
  });
  it('serves every list, lookup and exchange endpoint in its documented shape', async () => {
    const supplier = 'WF-' + suffix;
    contract('post /suppliers', await post('procurement', '/suppliers', { id: supplier, name: 'Workflow supplier', leadDays: 6 }));
    const rotated = await post('procurement', '/suppliers/' + supplier + '/webhook-key/rotate');
    contract('post /suppliers/:id/webhook-key/rotate', rotated);
    contract('post /integrations/suppliers/import', await post('procurement', '/integrations/suppliers/import', { format: 'csv', content: 'id,name,leadDays\n' + supplier + ',Workflow supplier,6' }));
    contract('get /integrations/suppliers/export', await get('procurement', '/integrations/suppliers/export?format=csv'));
    contract('post /inventory/adjustments', await post('warehouse', '/inventory/adjustments', { lotId, quantityDelta: 1, reason: 'Cycle count' }));
    contract('get /integrations/scan', await get('warehouse', '/integrations/scan?format=barcode&code=' + lotId));
    const reads: [Role, string, string][] = [
      ['warehouse', '/catalog', 'get /catalog'], ['procurement', '/suppliers', 'get /suppliers'], ['finance', '/purchase-orders', 'get /purchase-orders'],
      ['warehouse', '/receipts', 'get /receipts'], ['warehouse', '/inventory', 'get /inventory'], ['warehouse', '/ledger', 'get /ledger'],
      ['planner', '/boms', 'get /boms'], ['planner', '/work-orders', 'get /work-orders'], ['quality', '/batches', 'get /batches'], ['finance', '/jobs', 'get /jobs']
    ];
    for (const [role, path, key] of reads) contract(key, await get(role, path + (path === '/catalog' ? '' : '?limit=100')));
    for (const [path, key] of [['/health', 'get /health'], ['/ready', 'get /ready']] as const) contract(key, await root.get(api + path));
  });
  it('rejects every session-bound read without credentials', async () => {
    for (const path of ['/catalog', '/suppliers', '/inventory', '/analytics', '/work-orders']) expect((await root.get(api + path)).status, path).toBe(401);
  });
});
