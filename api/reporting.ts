import { z } from 'zod';
import { allow, db, found, id, orderScope, Problem, qty, requireThat, warehouseScope, workScope, type Actor } from './core';
import { callProvider } from './integrations';

export const planInput = z.object({ bomId: id, warehouseId: id, units: qty, availableMinutes: z.number().int().min(0).max(1000000), needByDay: z.number().int().min(0).max(30).default(0) }).strict();
export const analyticsQuery = z.object({ from: z.iso.datetime().optional(), to: z.iso.datetime().optional() }).strict()
  .refine(q => !q.from || !q.to || q.from <= q.to, { message: 'from must not be after to', path: ['from'] });
const ANALYTICS_LIMIT = 10000;
const dayMs = 86400_000;
async function service(name: 'planning'|'analytics', endpoint: string, payload: unknown, requestId: string) {
  const url = name === 'planning' ? process.env.PLANNING_URL : process.env.ANALYTICS_URL;
  // The calculation services are pure, so one retry after a transient failure cannot duplicate any effect.
  try {
    return await callProvider(name + ' service', (url ?? (name === 'planning' ? 'http://localhost:8116' : 'http://localhost:8117')) + '/v1/' + endpoint, {
      'content-type': 'application/json', 'x-service-token': process.env.SERVICE_TOKEN ?? '', 'x-request-id': requestId
    }, { method: 'POST', body: JSON.stringify(payload), timeoutMs: 3500, attempts: 2, budgetMs: 4000 });
  } catch (error) {
    if (error instanceof Problem && ['INTEGRATION_BAD_RESPONSE', 'INTEGRATION_REJECTED', 'INTEGRATION_AUTH_FAILED'].includes(error.code)) throw new Problem(502, 'SERVICE_ERROR', name + ' returned an invalid response.');
    throw new Problem(503, 'UPSTREAM_UNAVAILABLE', name + ' service is temporarily unavailable.');
  }
}
export async function planning(actor: Actor, input: z.infer<typeof planInput>, requestId: string) {
  allow(actor, 'PLANNER');
  const bom = found(await db.bomVersion.findFirst({ where: { id: input.bomId, plantId: actor.plantId, departmentId: actor.departmentId }, include: { lines: true } }));
  found(await db.warehouse.findFirst({ where: { AND: [warehouseScope(actor), { id: input.warehouseId }] } }));
  const itemIds = bom.lines.map(l => l.itemId);
  const now = new Date();
  const weekBoundary = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - ((now.getUTCDay() + 6) % 7)));
  const [lots, incoming, consumption, shipments] = await Promise.all([
    db.lot.groupBy({ by: ['itemId'], where: { itemId: { in: itemIds }, bin: { warehouseId: input.warehouseId } }, _sum: { onHand: true, reserved: true } }),
    db.purchaseLine.findMany({ where: { itemId: { in: itemIds }, order: { ...orderScope(actor), warehouseId: input.warehouseId, status: { in: ['APPROVED', 'ACKNOWLEDGED', 'PARTIAL'] }, dueAt: { gte: now, lte: new Date(+now + 30 * dayMs) } } }, include: { order: { include: { supplier: true } } } }),
    db.ledger.findMany({ where: { type: 'CONSUME', createdAt: { gte: new Date(+now - 30 * dayMs) }, lot: { itemId: { in: itemIds }, bin: { warehouseId: input.warehouseId } } }, select: { quantityDelta: true, lot: { select: { itemId: true } } } }),
    db.shipment.findMany({ where: { createdAt: { gte: new Date(+weekBoundary - 56 * dayMs), lt: weekBoundary }, batch: { order: { ...workScope(actor), warehouseId: input.warehouseId, bom: { itemId: bom.itemId } } } }, include: { batch: { select: { quantity: true } } } })
  ]);
  const items = await db.item.findMany({ where: { id: { in: itemIds } } });
  const materials = bom.lines.map(row => {
    const lot = lots.find(l => l.itemId === row.itemId);
    const orders = incoming.filter(l => l.itemId === row.itemId);
    return {
      itemId: row.itemId, perUnit: row.basePerUnit, available: (lot?._sum.onHand ?? 0) - (lot?._sum.reserved ?? 0),
      incoming: orders.reduce((sum, l) => sum + l.quantity - l.received, 0),
      schedule: orders.filter(l => l.quantity - l.received > 0).map(l => ({ day: Math.min(30, Math.max(0, Math.ceil((+l.order.dueAt - +now) / dayMs))), quantity: l.quantity - l.received })),
      safetyStock: found(items.find(i => i.id === row.itemId)).safetyStock,
      leadDays: Math.max(0, ...orders.map(l => l.order.supplier.leadDays)),
      averageDailyDemand: -consumption.filter(c => c.lot.itemId === row.itemId).reduce((sum, c) => sum + c.quantityDelta, 0) / 30
    };
  });
  const demandHistory = [8, 7, 6, 5, 4, 3, 2, 1].map(weeks => shipments.filter(s => +s.createdAt >= +weekBoundary - weeks * 7 * dayMs && +s.createdAt < +weekBoundary - (weeks - 1) * 7 * dayMs).reduce((sum, s) => sum + s.batch.quantity, 0));
  return service('planning', 'plan', { units: input.units, availableMinutes: input.availableMinutes, needByDay: input.needByDay, minutesPerUnit: bom.minutesPerUnit, demandHistory, materials }, requestId);
}
export async function analytics(actor: Actor, requestId: string, window: z.infer<typeof analyticsQuery> = {}) {
  allow(actor, 'FINANCE');
  const from = window.from ? new Date(window.from) : undefined;
  const to = window.to ? new Date(window.to) : undefined;
  const between = (field: string) => from || to ? { [field]: { ...(from ? { gte: from } : {}), ...(to ? { lte: to } : {}) } } : {};
  const [receipts, lots, orders, events] = await Promise.all([
    db.receipt.findMany({ where: { order: orderScope(actor), ...between('receivedAt') }, orderBy: { receivedAt: 'desc' }, take: ANALYTICS_LIMIT + 1, include: { order: true } }),
    db.lot.findMany({ where: { bin: { warehouse: warehouseScope(actor) }, onHand: { gt: 0 }, ...(to ? { createdAt: { lte: to } } : {}) }, orderBy: { createdAt: 'desc' }, take: ANALYTICS_LIMIT + 1, select: { onHand: true, createdAt: true } }),
    db.workOrder.findMany({ where: { ...workScope(actor), status: { not: 'CANCELED' }, ...between('createdAt') }, orderBy: { createdAt: 'desc' }, take: ANALYTICS_LIMIT + 1, include: { batch: { include: { shipment: true } } } }),
    db.downtime.findMany({ where: { order: workScope(actor), ...between('createdAt') }, orderBy: { createdAt: 'desc' }, take: ANALYTICS_LIMIT + 1, select: { reason: true, minutes: true } })
  ]);
  const truncated = [receipts, lots, orders, events].some(rows => rows.length > ANALYTICS_LIMIT);
  const cap = <T>(rows: T[]) => rows.slice(0, ANALYTICS_LIMIT);
  const work = { rows: cap(orders).map(w => ({ quantity: w.quantity, output: w.batch?.quantity ?? null, dispatched: Boolean(w.batch?.shipment), downtimeMin: w.downtimeMin, scrap: w.batch?.scrap ?? 0 })) };
  const [supplierPerformance, inventoryAging, productionYield, fulfillment, downtime] = await Promise.all([
    service('analytics', 'supplier-performance', { rows: cap(receipts).map(r => ({ supplierId: r.order.supplierId, dueAt: r.order.dueAt, receivedAt: r.receivedAt, quantity: r.quantity, accepted: r.accepted })) }, requestId),
    service('analytics', 'inventory-aging', { asOf: to ?? new Date(), rows: cap(lots) }, requestId),
    service('analytics', 'production-yield', work, requestId),
    service('analytics', 'fulfillment', work, requestId),
    service('analytics', 'downtime', { ...work, events: cap(events) }, requestId)
  ]);
  return { supplierPerformance, inventoryAging, productionYield, fulfillment, downtime, scope: { plant: actor.plantId, warehouseIds: actor.warehouseIds, from: window.from ?? null, to: window.to ?? null, maxRecordsPerMetric: ANALYTICS_LIMIT, truncated } };
}
