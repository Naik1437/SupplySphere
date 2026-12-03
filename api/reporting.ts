import { z } from 'zod';
import { allow, db, found, id, orderScope, qty, requireThat, warehouseScope, workScope, type Actor } from './core';

export const planInput = z.object({ bomId: id, warehouseId: id, units: qty, availableMinutes: z.number().int().min(0).max(1000000) }).strict();
const dayMs = 86400_000;
async function service(name: 'planning'|'analytics', endpoint: string, payload: unknown, requestId: string) {
  const url = name === 'planning' ? process.env.PLANNING_URL : process.env.ANALYTICS_URL;
  try {
    const response = await fetch((url ?? (name === 'planning' ? 'http://localhost:8116' : 'http://localhost:8117')) + '/v1/' + endpoint, {
      method: 'POST', body: JSON.stringify(payload), signal: AbortSignal.timeout(3500),
      headers: { 'content-type': 'application/json', 'x-service-token': process.env.SERVICE_TOKEN ?? '', 'x-request-id': requestId }
    });
    requireThat(response.ok, 502, 'SERVICE_ERROR', name + ' could not process the request.');
    return await response.json();
  } catch {
    requireThat(false, 503, 'UPSTREAM_UNAVAILABLE', name + ' service is temporarily unavailable.');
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
    db.purchaseLine.findMany({ where: { itemId: { in: itemIds }, order: { ...orderScope(actor), warehouseId: input.warehouseId, status: { in: ['APPROVED', 'ACKNOWLEDGED', 'PARTIAL'] }, dueAt: { gte: now, lte: new Date(+now + 7 * dayMs) } } }, include: { order: { include: { supplier: true } } } }),
    db.ledger.findMany({ where: { type: 'CONSUME', createdAt: { gte: new Date(+now - 30 * dayMs) }, lot: { itemId: { in: itemIds }, bin: { warehouseId: input.warehouseId } } }, select: { quantityDelta: true, lot: { select: { itemId: true } } } }),
    db.shipment.findMany({ where: { createdAt: { gte: new Date(+weekBoundary - 21 * dayMs), lt: weekBoundary }, batch: { order: { ...workScope(actor), warehouseId: input.warehouseId, bom: { itemId: bom.itemId } } } }, include: { batch: { select: { quantity: true } } } })
  ]);
  const items = await db.item.findMany({ where: { id: { in: itemIds } } });
  const materials = bom.lines.map(row => {
    const lot = lots.find(l => l.itemId === row.itemId);
    const orders = incoming.filter(l => l.itemId === row.itemId);
    return {
      itemId: row.itemId, perUnit: row.basePerUnit, available: (lot?._sum.onHand ?? 0) - (lot?._sum.reserved ?? 0),
      incoming: orders.reduce((sum, l) => sum + l.quantity - l.received, 0),
      safetyStock: found(items.find(i => i.id === row.itemId)).safetyStock,
      leadDays: Math.max(0, ...orders.map(l => l.order.supplier.leadDays)),
      averageDailyDemand: -consumption.filter(c => c.lot.itemId === row.itemId).reduce((sum, c) => sum + c.quantityDelta, 0) / 30
    };
  });
  const demandHistory = [3, 2, 1].map(weeks => shipments.filter(s => +s.createdAt >= +weekBoundary - weeks * 7 * dayMs && +s.createdAt < +weekBoundary - (weeks - 1) * 7 * dayMs).reduce((sum, s) => sum + s.batch.quantity, 0));
  return service('planning', 'plan', { units: input.units, availableMinutes: input.availableMinutes, minutesPerUnit: bom.minutesPerUnit, demandHistory, materials }, requestId);
}
export async function analytics(actor: Actor, requestId: string) {
  allow(actor, 'FINANCE');
  const [receipts, lots, orders] = await Promise.all([
    db.receipt.findMany({ where: { order: orderScope(actor) }, orderBy: { receivedAt: 'desc' }, take: 10000, include: { order: true } }),
    db.lot.findMany({ where: { bin: { warehouse: warehouseScope(actor) }, onHand: { gt: 0 } }, orderBy: { createdAt: 'desc' }, take: 10000, select: { onHand: true, createdAt: true } }),
    db.workOrder.findMany({ where: { ...workScope(actor), status: { not: 'CANCELED' } }, orderBy: { createdAt: 'desc' }, take: 10000, include: { batch: { include: { shipment: true } } } })
  ]);
  const work = { rows: orders.map(w => ({ quantity: w.quantity, output: w.batch?.quantity ?? null, dispatched: Boolean(w.batch?.shipment), downtimeMin: w.downtimeMin })) };
  const [supplierPerformance, inventoryAging, productionYield, fulfillment, downtime] = await Promise.all([
    service('analytics', 'supplier-performance', { rows: receipts.map(r => ({ supplierId: r.order.supplierId, dueAt: r.order.dueAt, receivedAt: r.receivedAt, quantity: r.quantity, accepted: r.accepted })) }, requestId),
    service('analytics', 'inventory-aging', { asOf: new Date(), rows: lots }, requestId),
    service('analytics', 'production-yield', work, requestId),
    service('analytics', 'fulfillment', work, requestId),
    service('analytics', 'downtime', work, requestId)
  ]);
  return { supplierPerformance, inventoryAging, productionYield, fulfillment, downtime, scope: { plant: actor.plantId, warehouseIds: actor.warehouseIds, maxRecordsPerMetric: 10000 } };
}
