import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { allow, audit, found, id, qty, requireThat, text, warehouseScope, workScope, type Actor, type Tx } from './core';

export const bomInput = z.object({
  itemId: id, version: qty, minutesPerUnit: qty,
  lines: z.array(z.object({ itemId: id, quantity: z.number().positive().max(1000000), unit: id }).strict()).min(1).max(50)
}).strict().refine(input => new Set(input.lines.map(l => l.itemId)).size === input.lines.length, 'BOM components must be unique.');
export const workInput = z.object({ bomId: id, warehouseId: id, quantity: qty }).strict();
export const outputInput = z.object({ binId: id, quantity: qty }).strict();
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
    const converted = new Prisma.Decimal(line.quantity).mul(factor);
    requireThat(converted.isInteger() && converted.gte(1) && converted.lte(1_000_000), 422, 'INVALID_QUANTITY', 'BOM quantity must convert to 1–1,000,000 whole base units.');
    return { ...line, basePerUnit: converted.toNumber() };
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
  return tx.workOrder.findUniqueOrThrow({ where: { id: orderId }, include: { bom: { include: { lines: true } }, reservations: { orderBy: { lotId: 'asc' } } } });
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
export async function progressWork(tx: Tx, actor: Actor, orderId: string, action: 'reserve'|'release'|'consume'|'cancel') {
  if (action === 'consume') allow(actor, 'WAREHOUSE'); else allow(actor, 'PLANNER');
  const work = await lockedWork(tx, actor, orderId);
  let status: string;
  if (action === 'reserve') {
    state(work.status, 'DRAFT');
    const lots = await tx.$queryRaw<{id:string;itemId:string;onHand:number;reserved:number}[]>`
      SELECT l.id, l."itemId", l."onHand", l.reserved FROM "Lot" l JOIN "Bin" b ON b.id=l."binId"
      WHERE b."warehouseId"=${work.warehouseId} AND l."itemId"=ANY(${work.bom.lines.map(l=>l.itemId)}::text[])
      ORDER BY l.id FOR UPDATE OF l`;
    for (const component of work.bom.lines) {
      let required = component.basePerUnit * work.quantity;
      for (const lot of lots.filter(l => l.itemId === component.itemId)) {
        const take = Math.min(required, lot.onHand - lot.reserved);
        if (take <= 0) continue;
        await movement(tx, actor, lot.id, work.id, 'RESERVE', 0, take);
        await tx.reservation.create({ data: { orderId: work.id, lotId: lot.id, quantity: take } });
        required -= take;
      }
      requireThat(required === 0, 409, 'MATERIAL_SHORTAGE', 'Insufficient available material: ' + component.itemId + '.');
    }
    status = 'RESERVED';
  } else if (action === 'release') {
    state(work.status, 'RESERVED');
    status = 'RELEASED';
    await tx.outbox.create({ data: { kind: 'work-released', ref: work.id } });
  } else {
    if (action === 'consume') state(work.status, 'RELEASED'); else state(work.status, 'DRAFT', 'RESERVED', 'RELEASED');
    const consuming = action === 'consume';
    for (const row of work.reservations) {
      if (row.status !== 'HELD') continue;
      await movement(tx, actor, row.lotId, work.id, consuming ? 'CONSUME' : 'UNRESERVE', consuming ? -row.quantity : 0, -row.quantity);
      await tx.reservation.update({ where: { orderId_lotId: { orderId, lotId: row.lotId } }, data: { status: consuming ? 'CONSUMED' : 'CANCELED' } });
    }
    status = consuming ? 'CONSUMED' : 'CANCELED';
  }
  await audit(tx, actor, status, orderId);
  return tx.workOrder.update({ where: { id: orderId }, data: { status } });
}
export async function recordDowntime(tx: Tx, actor: Actor, orderId: string, input: z.infer<typeof downtimeInput>) {
  allow(actor, 'PLANNER');
  const work = await lockedWork(tx, actor, orderId);
  state(work.status, 'RELEASED', 'CONSUMED');
  await audit(tx, actor, 'DOWNTIME', orderId, input);
  return tx.workOrder.update({ where: { id: orderId }, data: { downtimeMin: { increment: input.minutes } } });
}
export async function receiveOutput(tx: Tx, actor: Actor, orderId: string, input: z.infer<typeof outputInput>) {
  allow(actor, 'PLANNER');
  const work = await lockedWork(tx, actor, orderId);
  state(work.status, 'CONSUMED');
  requireThat(input.quantity <= work.quantity, 409, 'OVER_OUTPUT', 'Output cannot exceed the planned quantity.');
  found(await tx.bin.findFirst({ where: { id: input.binId, warehouseId: work.warehouseId } }));
  const batch = await tx.batch.create({ data: { orderId, quantity: input.quantity } });
  const lot = await tx.lot.create({ data: { itemId: work.bom.itemId, binId: input.binId, batchId: batch.id, onHand: input.quantity } });
  await tx.ledger.create({ data: { lotId: lot.id, actorId: actor.id, ref: batch.id, type: 'OUTPUT', quantityDelta: input.quantity, reservedDelta: 0 } });
  await tx.workOrder.update({ where: { id: orderId }, data: { status: 'COMPLETE' } });
  await audit(tx, actor, 'OUTPUT_HELD', batch.id, { workOrder: orderId });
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
