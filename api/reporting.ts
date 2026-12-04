import { z } from 'zod';
import { allow, db, found, id, orderScope, Problem, qty, requireThat, warehouseScope, workScope, type Actor } from './core';
import { callProvider } from './integrations';
import { Analytics, Plan } from './contracts';

export const planInput = z.object({ bomId: id, warehouseId: id, units: qty, availableMinutes: z.number().int().min(0).max(1000000), needByDay: z.number().int().min(0).max(30).default(0) }).strict();
export const analyticsQuery = z.object({ from: z.iso.datetime().optional(), to: z.iso.datetime().optional() }).strict()
  .refine(q => !q.from || !q.to || Date.parse(q.from) <= Date.parse(q.to), { message: 'from must not be after to', path: ['from'] });
const ANALYTICS_LIMIT = 10000;
const dayMs = 86400_000;
async function service<T>(name: 'planning'|'analytics', endpoint: string, payload: unknown, requestId: string, schema: z.ZodType<T>) {
  const url = name === 'planning' ? process.env.PLANNING_URL : process.env.ANALYTICS_URL;
  // The calculation services are pure, so one retry after a transient failure cannot duplicate any effect.
  try {
    const result = await callProvider(name + ' service', (url ?? (name === 'planning' ? 'http://localhost:8116' : 'http://localhost:8117')) + '/v1/' + endpoint, {
      'content-type': 'application/json', 'x-service-token': process.env.SERVICE_TOKEN ?? '', 'x-request-id': requestId
    }, { method: 'POST', body: JSON.stringify(payload), timeoutMs: 3500, attempts: 2, budgetMs: 4000, maxBytes: 2 * 1024 * 1024 });
    const parsed = schema.safeParse(result);
    requireThat(parsed.success, 502, 'INTEGRATION_BAD_RESPONSE', name + ' returned an invalid calculation.');
    return parsed.data;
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
  const today = new Date(now.toISOString().slice(0, 10));
  const weekBoundary = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - ((now.getUTCDay() + 6) % 7)));
  const [lots, incoming, consumption, shipments, suppliers] = await Promise.all([
    db.lot.groupBy({ by: ['itemId'], where: { itemId: { in: itemIds }, bin: { warehouseId: input.warehouseId } }, _sum: { onHand: true, reserved: true } }),
    db.purchaseLine.findMany({ where: { itemId: { in: itemIds }, order: { ...orderScope(actor), warehouseId: input.warehouseId, status: { in: ['APPROVED', 'ACKNOWLEDGED', 'PARTIAL'] }, dueAt: { gte: today, lt: new Date(+today + 31 * dayMs) } } }, include: { order: { include: { supplier: true } } } }),
    db.ledger.findMany({ where: { type: 'CONSUME', createdAt: { gte: new Date(+now - 30 * dayMs) }, lot: { itemId: { in: itemIds }, bin: { warehouseId: input.warehouseId } } }, select: { quantityDelta: true, lot: { select: { itemId: true } } } }),
    db.shipment.findMany({ where: { createdAt: { gte: new Date(+weekBoundary - 56 * dayMs), lt: weekBoundary }, batch: { order: { ...workScope(actor), warehouseId: input.warehouseId, bom: { itemId: bom.itemId } } } }, include: { batch: { select: { quantity: true } } } }),
    db.supplier.aggregate({ where: { plantId: actor.plantId, active: true }, _max: { leadDays: true } })
  ]);
  const items = await db.item.findMany({ where: { id: { in: itemIds } } });
  const materials = bom.lines.map(row => {
    const lot = lots.find(l => l.itemId === row.itemId);
    const orders = incoming.filter(l => l.itemId === row.itemId && l.quantity > l.received);
    const daily = new Map<number, number>();
    for (const order of orders) {
      const day = Math.floor((+order.order.dueAt - +today) / dayMs);
      daily.set(day, (daily.get(day) ?? 0) + order.quantity - order.received);
    }
    return {
      itemId: row.itemId, perUnit: row.basePerUnit, available: (lot?._sum.onHand ?? 0) - (lot?._sum.reserved ?? 0),
      incoming: orders.reduce((sum, l) => sum + l.quantity - l.received, 0),
      schedule: Array.from(daily, ([day, quantity]) => ({ day, quantity })),
      safetyStock: found(items.find(i => i.id === row.itemId)).safetyStock,
      leadDays: orders.length ? orders.reduce((longest, l) => Math.max(longest, l.order.supplier.leadDays), 0) : (suppliers._max.leadDays ?? 7),
      averageDailyDemand: -consumption.filter(c => c.lot.itemId === row.itemId).reduce((sum, c) => sum + c.quantityDelta, 0) / 30
    };
  });
  const demandHistory = [8, 7, 6, 5, 4, 3, 2, 1].map(weeks => shipments.filter(s => +s.createdAt >= +weekBoundary - weeks * 7 * dayMs && +s.createdAt < +weekBoundary - (weeks - 1) * 7 * dayMs).reduce((sum, s) => sum + s.batch.quantity, 0));
  return service('planning', 'plan', { units: input.units, availableMinutes: input.availableMinutes, needByDay: input.needByDay, minutesPerUnit: bom.minutesPerUnit, demandHistory, materials }, requestId, Plan);
}
export async function analytics(actor: Actor, requestId: string, window: z.infer<typeof analyticsQuery> = {}) {
  allow(actor, 'FINANCE');
  const from = window.from ? new Date(window.from) : undefined;
  const to = window.to ? new Date(window.to) : undefined;
  const between = (field: string) => from || to ? { [field]: { ...(from ? { gte: from } : {}), ...(to ? { lte: to } : {}) } } : {};
  const asOf = to ?? new Date();
  const [receipts, lots, orders, events] = await Promise.all([
    db.receipt.findMany({ where: { order: orderScope(actor), ...between('receivedAt') }, orderBy: [{receivedAt:'desc'},{id:'desc'}], take: ANALYTICS_LIMIT + 1, include: { order: true } }),
    db.$queryRaw<{onHand:number;createdAt:Date;unit:string}[]>`
      SELECT SUM(m."quantityDelta")::int AS "onHand", l."createdAt", i."baseUnit" AS unit
      FROM "Lot" l JOIN "Bin" b ON b.id=l."binId"
      JOIN "Warehouse" w ON w.id=b."warehouseId"
      JOIN "Item" i ON i.id=l."itemId"
      JOIN "Ledger" m ON m."lotId"=l.id AND m."createdAt" <= ${asOf}
      WHERE w."plantId"=${actor.plantId} AND w.id=ANY(${actor.warehouseIds}::text[]) AND l."createdAt" <= ${asOf}
      GROUP BY l.id, i."baseUnit" HAVING SUM(m."quantityDelta") > 0
      ORDER BY l."createdAt" DESC, l.id DESC LIMIT ${ANALYTICS_LIMIT + 1}`,
    db.workOrder.findMany({
      where: { ...workScope(actor), createdAt: { gte: from, lte: asOf },
        OR: [{status:{not:'CANCELED'}}, {canceledAt:{gt:asOf}}] },
      orderBy: [{createdAt:'desc'},{id:'desc'}], take: ANALYTICS_LIMIT + 1, include: { batch: { include: { shipment: true } } }
    }),
    db.$queryRaw<{orderId:string;minutes:number;reason:string}[]>`
      WITH scoped AS (
        SELECT w.id, w."downtimeMin" FROM "WorkOrder" w
        JOIN "Warehouse" h ON h.id=w."warehouseId"
        WHERE h."plantId"=${actor.plantId} AND h.id=ANY(${actor.warehouseIds}::text[])
          AND w."departmentId"=${actor.departmentId}
      ), timeline AS (
        SELECT d.id, d."orderId", d.minutes, d.reason, d."createdAt"
        FROM "Downtime" d JOIN scoped w ON w.id=d."orderId"
        WHERE d."createdAt" <= ${asOf} AND (${from ?? null}::timestamp IS NULL OR d."createdAt" >= ${from ?? null}::timestamp)
        UNION ALL
        SELECT w.id, w.id, (w."downtimeMin" - COALESCE(SUM(d.minutes),0))::int, 'Recorded before itemised downtime', NULL::timestamp
        FROM scoped w LEFT JOIN "Downtime" d ON d."orderId"=w.id
        WHERE ${!from && !to}
        GROUP BY w.id, w."downtimeMin" HAVING w."downtimeMin" > COALESCE(SUM(d.minutes),0)
      )
      SELECT "orderId", minutes, reason FROM timeline
      ORDER BY "createdAt" DESC NULLS LAST, id DESC LIMIT ${ANALYTICS_LIMIT + 1}`
  ]);
  const truncated = [receipts, lots, orders, events].some(rows => rows.length > ANALYTICS_LIMIT);
  const cap = <T>(rows: T[]) => rows.slice(0, ANALYTICS_LIMIT);
  const work = { rows: cap(orders).map(w => {
    const batch = w.batch && w.batch.createdAt <= asOf ? w.batch : null;
    return { quantity: w.quantity, output: batch?.quantity ?? null,
      dispatched: !!batch?.shipment && batch.shipment.createdAt <= asOf, downtimeMin: 0, scrap: batch?.scrap ?? 0 };
  }) };
  const byOrder = new Map<string, number>();
  const downtimeEvents = cap(events).map(({orderId, minutes, reason}) => {
    byOrder.set(orderId, (byOrder.get(orderId) ?? 0) + minutes);
    return {minutes, reason};
  });
  const downtimeRows = Array.from(byOrder.values(), downtimeMin => ({ quantity:0, output:null, dispatched:false, downtimeMin }));
  const [supplierPerformance, inventoryAging, productionYield, fulfillment, downtime] = await Promise.all([
    service('analytics', 'supplier-performance', { rows: cap(receipts).map(r => ({ supplierId: r.order.supplierId, dueAt: r.order.dueAt, receivedAt: r.receivedAt, quantity: r.quantity, accepted: r.accepted })) }, requestId, Analytics.shape.supplierPerformance),
    service('analytics', 'inventory-aging', { asOf, rows: cap(lots) }, requestId, Analytics.shape.inventoryAging),
    service('analytics', 'production-yield', work, requestId, Analytics.shape.productionYield),
    service('analytics', 'fulfillment', work, requestId, Analytics.shape.fulfillment),
    service('analytics', 'downtime', { rows:downtimeRows, events:downtimeEvents }, requestId, Analytics.shape.downtime)
  ]);
  return { supplierPerformance, inventoryAging, productionYield, fulfillment, downtime, scope: { plant: actor.plantId, warehouseIds: actor.warehouseIds, from: window.from ?? null, to: window.to ?? null, maxRecordsPerMetric: ANALYTICS_LIMIT, truncated } };
}
