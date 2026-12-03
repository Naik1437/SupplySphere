import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { allocateInOrder, convertToBase, splitConsumption } from './rules';
import { allow, audit, found, id, qty, requireThat, text, warehouseScope, workScope, type Actor, type Tx } from './core';

export const bomInput = z.object({
  itemId: id, version: qty, minutesPerUnit: qty,
  lines: z.array(z.object({ itemId: id, quantity: z.number().positive().max(1000000), unit: id }).strict()).min(1).max(50)
}).strict().refine(input => new Set(input.lines.map(l => l.itemId)).size === input.lines.length, 'BOM components must be unique.');
export const workInput = z.object({ bomId: id, warehouseId: id, quantity: qty }).strict();
export const outputInput = z.object({ binId: id, quantity: qty, scrap: z.number().int().min(0).max(1_000_000).default(0), scrapReason: text(300).optional() }).strict()
  .refine(input => input.scrap === 0 || Boolean(input.scrapReason), { message: 'Explain why material was scrapped.', path: ['scrapReason'] });
export const consumeInput = z.object({
  actuals: z.array(z.object({ itemId: id, quantity: z.number().int().min(0).max(1_000_000_000) }).strict()).max(50).optional()
}).strict().refine(input => !input.actuals || new Set(input.actuals.map(a => a.itemId)).size === input.actuals.length, 'Each component may appear only once.');
export const inspectionInput = z.object({ result: z.enum(['PASS', 'FAIL']), notes: text(500) }).strict();
export const noteInput = z.object({ reason: text(500) }).strict();
export const downtimeInput = z.object({ minutes: qty, reason: text(500) }).strict();
export const dispatchInput = z.object({ destination: text() }).strict();

export async function createBom(tx: Tx, actor: Actor, input: z.infer<typeof bomInput>) {
  allow(actor, 'PLANNER');
  found(await tx.item.findFirst({ where: { id: input.itemId, kind: 'FINISHED' } }));
  const items = await tx.item.findMany({ where: { id: { in: input.lines.map(l => l.itemId) }, kind: 'RAW' }, include: { conversions: true } });
  const lines = input.lines.map(line => {
    const item = items.find(x => x.id === line.itemId);
    const factor = item?.conversions.find(x => x.unit === line.unit)?.multiplier;
    requireThat(factor, 422, 'INVALID_UNIT', 'Each component must have a supported unit conversion.');
    const basePerUnit = convertToBase(line.quantity, factor);
    return { ...line, basePerUnit };
  });
  return tx.bomVersion.create({ data: { ...input, plantId: actor.plantId, departmentId: actor.departmentId, lines: { create: lines } }, include: { lines: true } });
}
export async function createWork(tx: Tx, actor: Actor, input: z.infer<typeof workInput>) {
  allow(actor, 'PLANNER');
  const bom = found(await tx.bomVersion.findFirst({ where: { id: input.bomId, plantId: actor.plantId, departmentId: actor.departmentId }, include: { lines: true } }));
  found(await tx.warehouse.findFirst({ where: { AND: [warehouseScope(actor), { id: input.warehouseId }] } }));
  requireThat(bom.lines.every(l => l.basePerUnit * input.quantity <= 1_000_000_000), 422, 'QUANTITY_LIMIT', 'The requested work order exceeds supported material quantities.');
  return tx.workOrder.create({ data: { ...input, departmentId: actor.departmentId } });
}
async function lockedWork(tx: Tx, actor: Actor, orderId: string) {
  found(await tx.workOrder.findFirst({ where: { id: orderId, ...workScope(actor) }, select: { id: true } }));
  await tx.$queryRaw`SELECT "id" FROM "WorkOrder" WHERE "id" = ${orderId} FOR UPDATE`;
  return tx.workOrder.findUniqueOrThrow({ where: { id: orderId }, include: { bom: { include: { lines: true } }, reservations: { include: { lot: { select: { itemId: true } } }, orderBy: { lotId: 'asc' } } } });
}
function state(actual: string, ...expected: string[]) {
  requireThat(expected.includes(actual), 409, 'INVALID_STATE', 'Current record state does not allow this action.');
}
async function movement(tx: Tx, actor: Actor, lotId: string, ref: string, type: string, quantityDelta: number, reservedDelta: number) {
  const changed = await tx.$executeRaw`UPDATE "Lot" SET "onHand"="onHand"+${quantityDelta}, "reserved"="reserved"+${reservedDelta}
    WHERE id=${lotId} AND "reserved"+${reservedDelta}>=0 AND "onHand"+${quantityDelta}>="reserved"+${reservedDelta}`;
  requireThat(changed === 1, 409, 'STOCK_CONFLICT', 'Stock changed. Refresh and check available material.');
  await tx.ledger.create({ data: { lotId, actorId: actor.id, ref, type, quantityDelta, reservedDelta } });
}
export async function progressWork(tx: Tx, actor: Actor, orderId: string, action: 'reserve'|'release'|'consume'|'cancel', input: z.infer<typeof consumeInput> = {}) {
  if (action === 'consume') allow(actor, 'WAREHOUSE'); else allow(actor, 'PLANNER');
  const work = await lockedWork(tx, actor, orderId);
  let status: string;
  let details: Prisma.InputJsonValue = {};
  if (action === 'reserve') {
    state(work.status, 'DRAFT');
    const lots = await tx.$queryRaw<{id:string;itemId:string;onHand:number;reserved:number}[]>`
      SELECT l.id, l."itemId", l."onHand", l.reserved FROM "Lot" l JOIN "Bin" b ON b.id=l."binId"
      WHERE b."warehouseId"=${work.warehouseId} AND l."itemId"=ANY(${work.bom.lines.map(l=>l.itemId)}::text[])
      ORDER BY l.id FOR UPDATE OF l`;
    for (const component of work.bom.lines) {
      const { allocations, shortfall } = allocateInOrder(component.basePerUnit * work.quantity,
        lots.filter(l => l.itemId === component.itemId).map(l => ({ id: l.id, available: l.onHand - l.reserved })));
      for (const take of allocations) {
        await movement(tx, actor, take.id, work.id, 'RESERVE', 0, take.quantity);
        await tx.reservation.create({ data: { orderId: work.id, lotId: take.id, quantity: take.quantity } });
      }
      requireThat(shortfall === 0, 409, 'MATERIAL_SHORTAGE', 'Insufficient available material: ' + component.itemId + '.');
    }
    status = 'RESERVED';
  } else if (action === 'release') {
    state(work.status, 'RESERVED');
    status = 'RELEASED';
    await tx.outbox.create({ data: { kind: 'work-released', ref: work.id } });
  } else {
    if (action === 'consume') state(work.status, 'RELEASED'); else state(work.status, 'DRAFT', 'RESERVED', 'RELEASED');
    const consuming = action === 'consume';
    const held = work.reservations.filter(row => row.status === 'HELD');
    const requested = new Map((input.actuals ?? []).map(a => [a.itemId, a.quantity]));
    const components = new Set(work.bom.lines.map(l => l.itemId));
    requireThat(consuming || requested.size === 0, 422, 'VALIDATION_ERROR', 'Actual quantities apply only to material issue.');
    requireThat([...requested.keys()].every(item => components.has(item)), 422, 'INVALID_COMPONENT', 'Actual quantities must refer to components of this BOM.');
    const variance: { itemId: string; reserved: number; consumed: number }[] = [];
    for (const itemId of components) {
      const rows = held.filter(r => r.lot.itemId === itemId);
      const reserved = rows.reduce((sum, r) => sum + r.quantity, 0);
      const actual = consuming ? requested.get(itemId) ?? reserved : 0;
      requireThat(actual <= reserved, 422, 'OVER_ISSUE', 'Cannot issue more than the reserved quantity for ' + itemId + '. Reserve more material first.');
      const split = splitConsumption(actual, rows.map(r => ({ id: r.lotId, reserved: r.quantity })));
      for (const { id: lotId, used, released } of split) {
        if (used > 0) await movement(tx, actor, lotId, work.id, 'CONSUME', -used, -used);
        if (released > 0) await movement(tx, actor, lotId, work.id, 'UNRESERVE', 0, -released);
        await tx.reservation.update({ where: { orderId_lotId: { orderId, lotId } }, data: { status: used > 0 ? 'CONSUMED' : 'CANCELED', consumed: used } });
      }
      if (consuming) variance.push({ itemId, reserved, consumed: actual });
    }
    if (consuming) details = { variance };
    status = consuming ? 'CONSUMED' : 'CANCELED';
  }
  await audit(tx, actor, status, orderId, details);
  return tx.workOrder.update({ where: { id: orderId }, data: { status } });
}
export async function recordDowntime(tx: Tx, actor: Actor, orderId: string, input: z.infer<typeof downtimeInput>) {
  allow(actor, 'PLANNER');
  const work = await lockedWork(tx, actor, orderId);
  state(work.status, 'RELEASED', 'CONSUMED');
  await tx.downtime.create({ data: { orderId, minutes: input.minutes, reason: input.reason, actorId: actor.id } });
  await audit(tx, actor, 'DOWNTIME', orderId, input);
  return tx.workOrder.update({ where: { id: orderId }, data: { downtimeMin: { increment: input.minutes } } });
}
export async function receiveOutput(tx: Tx, actor: Actor, orderId: string, input: z.infer<typeof outputInput>) {
  allow(actor, 'PLANNER');
  const work = await lockedWork(tx, actor, orderId);
  state(work.status, 'CONSUMED');
  requireThat(input.quantity + input.scrap <= work.quantity, 409, 'OVER_OUTPUT', 'Good output plus scrap cannot exceed the planned quantity.');
  found(await tx.bin.findFirst({ where: { id: input.binId, warehouseId: work.warehouseId } }));
  const batch = await tx.batch.create({ data: { orderId, quantity: input.quantity, scrap: input.scrap, scrapReason: input.scrapReason ?? null } });
  const lot = await tx.lot.create({ data: { itemId: work.bom.itemId, binId: input.binId, batchId: batch.id, onHand: input.quantity } });
  await tx.ledger.create({ data: { lotId: lot.id, actorId: actor.id, ref: batch.id, type: 'OUTPUT', quantityDelta: input.quantity, reservedDelta: 0 } });
  await tx.workOrder.update({ where: { id: orderId }, data: { status: 'COMPLETE' } });
  await audit(tx, actor, 'OUTPUT_HELD', batch.id, { workOrder: orderId, scrap: input.scrap });
  return { ...batch, lot };
}
async function lockedBatch(tx: Tx, actor: Actor, batchId: string) {
  found(await tx.batch.findFirst({ where: { id: batchId, order: workScope(actor) }, select: { id: true } }));
  await tx.$queryRaw`SELECT "id" FROM "Batch" WHERE id=${batchId} FOR UPDATE`;
  return tx.batch.findUniqueOrThrow({ where: { id: batchId }, include: { lot: true } });
}
async function lastInspection(tx: Tx, batchId: string) {
  return tx.inspection.findFirst({ where: { batchId }, orderBy: { sequence: 'desc' } });
}
export async function inspect(tx: Tx, actor: Actor, batchId: string, input: z.infer<typeof inspectionInput>) {
  allow(actor, 'QUALITY');
  const batch = await lockedBatch(tx, actor, batchId);
  state(batch.status, 'HOLD', 'RELEASED');
  const previous = await lastInspection(tx, batchId);
  const result = await tx.inspection.create({ data: { batchId, sequence: (previous?.sequence ?? 0) + 1, actorId: actor.id, ...input } });
  if (input.result === 'FAIL') await tx.batch.update({ where: { id: batchId }, data: { status: 'HOLD' } });
  return result;
}
export async function disposition(tx: Tx, actor: Actor, batchId: string, action: 'hold'|'release', reason: string) {
  allow(actor, 'QUALITY');
  const batch = await lockedBatch(tx, actor, batchId);
  state(batch.status, 'HOLD', 'RELEASED');
  const previous = await lastInspection(tx, batchId);
  if (action === 'release') {
    requireThat(previous?.result === 'PASS', 409, 'QUALITY_HOLD', 'A passing inspection is required before release.');
  } else {
    await tx.inspection.create({ data: { batchId, sequence: (previous?.sequence ?? 0) + 1, actorId: actor.id, result: 'HOLD', notes: reason } });
  }
  const status = action === 'hold' ? 'HOLD' : 'RELEASED';
  await audit(tx, actor, 'QUALITY_' + status, batchId, { reason });
  return tx.batch.update({ where: { id: batchId }, data: { status } });
}
export async function dispatch(tx: Tx, actor: Actor, batchId: string, destination: string) {
  allow(actor, 'WAREHOUSE');
  const batch = await lockedBatch(tx, actor, batchId);
  requireThat(batch.status === 'RELEASED', 409, 'DISPATCH_NOT_READY', 'Only a quality-released batch can be dispatched.');
  await movement(tx, actor, found(batch.lot).id, batch.id, 'DISPATCH', -batch.quantity, 0);
  const shipment = await tx.shipment.create({ data: { batchId, destination } });
  await tx.batch.update({ where: { id: batchId }, data: { status: 'DISPATCHED' } });
  await audit(tx, actor, 'DISPATCHED', batchId, { shipmentId: shipment.id });
  await tx.outbox.create({ data: { kind: 'shipment-recorded', ref: shipment.id } });
  return shipment;
}
