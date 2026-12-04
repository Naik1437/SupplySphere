import { z } from 'zod';
import { orderTotalPaise } from './rules';
import { allow, audit, db, found, id, orderScope, qty, requireThat, text, warehouseScope, type Actor, type Tx } from './core';

export const supplierInput = z.object({
  id: z.string().regex(/^[A-Z0-9-]{1,60}$/),
  name: text().refine(value => !/^[=+@-]/.test(value) && !/[\r\n|]/.test(value), 'Enter a supplier name suitable for CSV and EDI exchange.'),
  leadDays: z.number().int().min(0).max(365)
}).strict();
export const orderInput = z.object({
  supplierId: id, warehouseId: id, dueAt: z.iso.datetime(),
  lines: z.array(z.object({ itemId: id, quantity: qty, unitCostPaise: qty }).strict()).min(1).max(30)
}).strict().refine(input => new Set(input.lines.map(line => line.itemId)).size === input.lines.length, 'Each item may appear only once.');
export const receiptInput = z.object({
  orderId: id, lineId: id, binId: id, quantity: qty, accepted: z.boolean().default(true),
  deliveryReference: z.string().trim().toUpperCase().regex(/^[A-Z0-9][A-Z0-9._/-]{0,79}$/, 'Enter the delivery note reference using letters, digits, . _ / or -.')
}).strict();
export const adjustmentInput = z.object({ lotId: id, quantityDelta: z.number().int().min(-1000000).max(1000000).refine(x => x !== 0), reason: text(500) }).strict();
export async function replaceSupplier(tx: Tx, actor: Actor, input: z.infer<typeof supplierInput>) {
  allow(actor, 'PROCUREMENT');
  const existing = await tx.supplier.findUnique({ where: { id: input.id } });
  if (existing) found(existing.plantId === actor.plantId ? existing : null);
  const supplier = existing
    ? await tx.supplier.update({ where: { id: input.id }, data: { name: input.name, leadDays: input.leadDays } })
    : await tx.supplier.create({ data: { ...input, plantId: actor.plantId } });
  await audit(tx, actor, existing ? 'SUPPLIER_UPDATED' : 'SUPPLIER_CREATED', supplier.id);
  return supplier;
}
export async function createOrder(tx: Tx, actor: Actor, input: z.infer<typeof orderInput>) {
  allow(actor, 'PROCUREMENT');
  requireThat(input.dueAt.slice(0, 10) >= new Date().toISOString().slice(0, 10), 422, 'PAST_DUE_DATE', 'Expected receipt date must be today or later (UTC).');
  found(await tx.warehouse.findFirst({ where: { AND: [warehouseScope(actor), { id: input.warehouseId }] } }));
  found(await tx.supplier.findFirst({ where: { id: input.supplierId, plantId: actor.plantId, active: true } }));
  const items = await tx.item.count({ where: { id: { in: input.lines.map(l => l.itemId) }, kind: 'RAW' } });
  requireThat(items === input.lines.length, 422, 'INVALID_ITEM', 'Purchase lines must refer to existing raw material items.');
  return tx.purchaseOrder.create({ data: { supplierId: input.supplierId, warehouseId: input.warehouseId, departmentId: actor.departmentId, dueAt: input.dueAt, lines: { create: input.lines } }, include: { lines: true } });
}
async function lockedOrder(tx: Tx, actor: Actor, orderId: string) {
  found(await tx.purchaseOrder.findFirst({ where: { id: orderId, ...orderScope(actor) }, select: { id: true } }));
  await tx.$queryRaw`SELECT "id" FROM "PurchaseOrder" WHERE "id" = ${orderId} FOR UPDATE`;
  return tx.purchaseOrder.findUniqueOrThrow({ where: { id: orderId }, include: { lines: true } });
}
export async function advanceOrder(tx: Tx, actor: Actor, orderId: string, action: 'approve' | 'acknowledge') {
  allow(actor, action === 'approve' ? 'FINANCE' : 'SUPPLIER');
  const order = await lockedOrder(tx, actor, orderId);
  requireThat(order.status === (action === 'approve' ? 'DRAFT' : 'APPROVED'), 409, 'ORDER_STATE', 'Purchase order is not ready for this action.');
  if (action === 'approve') {
    const total = orderTotalPaise(order.lines);
    requireThat(total <= actor.approvalLimit, 403, 'APPROVAL_LIMIT', 'Order total exceeds your approval limit.');
  }
  const status = action === 'approve' ? 'APPROVED' : 'ACKNOWLEDGED';
  await audit(tx, actor, status, orderId);
  return tx.purchaseOrder.update({ where: { id: orderId }, data: { status } });
}
export async function receive(tx: Tx, actor: Actor, input: z.infer<typeof receiptInput>) {
  allow(actor, 'WAREHOUSE');
  const order = await lockedOrder(tx, actor, input.orderId);
  const line = found(order.lines.find(row => row.id === input.lineId));
  const previous = await tx.receipt.findUnique({
    where: { lineId_deliveryReference: { lineId: line.id, deliveryReference: input.deliveryReference } }, include: { lot: true }
  });
  if (previous) {
    requireThat(previous.quantity === input.quantity && previous.accepted === input.accepted && previous.receivedBinId === input.binId,
      409, 'DELIVERY_CONFLICT', 'This delivery reference is already recorded with different receipt details.');
    return previous;
  }
  requireThat(['ACKNOWLEDGED', 'PARTIAL'].includes(order.status), 409, 'ORDER_STATE', 'Only acknowledged or partially received orders can be received.');
  found(await tx.bin.findFirst({ where: { id: input.binId, warehouseId: order.warehouseId } }));
  requireThat(input.quantity <= line.quantity - line.received, 409, 'OVER_RECEIPT', 'Quantity exceeds the outstanding purchase line.');
  const receipt = await tx.receipt.create({ data: {
    orderId: order.id, lineId: line.id, quantity: input.quantity, accepted: input.accepted,
    deliveryReference: input.deliveryReference, receivedBinId: input.binId
  } });
  if (!input.accepted) {
    await audit(tx, actor, 'RECEIPT_REJECTED', receipt.id, { binId: input.binId });
    return { ...receipt, lot: null };
  }
  await tx.purchaseLine.update({ where: { id: line.id }, data: { received: { increment: input.quantity } } });
  const complete = order.lines.every(row => row.received + (row.id === line.id ? input.quantity : 0) === row.quantity);
  await tx.purchaseOrder.update({ where: { id: order.id }, data: { status: complete ? 'RECEIVED' : 'PARTIAL' } });
  const lot = await tx.lot.create({ data: { itemId: line.itemId, binId: input.binId, receiptId: receipt.id, onHand: 0 } });
  await tx.ledger.create({ data: { lotId: lot.id, actorId: actor.id, ref: receipt.id, type: 'RECEIPT', quantityDelta: input.quantity, reservedDelta: 0 } });
  await tx.outbox.create({ data: { kind: 'receipt-recorded', ref: receipt.id } });
  return { ...receipt, lot: await tx.lot.findUniqueOrThrow({ where: { id: lot.id } }) };
}
export async function adjust(tx: Tx, actor: Actor, input: z.infer<typeof adjustmentInput>) {
  allow(actor, 'WAREHOUSE');
  const lot = found(await tx.lot.findFirst({ where: { id: input.lotId, bin: { warehouse: warehouseScope(actor) }, item: { kind: 'RAW' } } }));
  const [balance] = await tx.$queryRaw<{onHand:number;reserved:number}[]>`
    SELECT "onHand", reserved FROM "Lot" WHERE id=${lot.id} FOR UPDATE`;
  requireThat(balance && balance.onHand + input.quantityDelta >= balance.reserved, 409, 'STOCK_RESERVED', 'Adjustment would consume reserved stock or make on-hand negative.');
  await tx.ledger.create({ data: { lotId: lot.id, actorId: actor.id, ref: lot.id, type: 'ADJUSTMENT', quantityDelta: input.quantityDelta, reservedDelta: 0, reason: input.reason } });
  await audit(tx, actor, 'STOCK_ADJUSTED', lot.id, { reason: input.reason, quantityDelta: input.quantityDelta });
  return tx.lot.findUniqueOrThrow({ where: { id: lot.id } });
}
export async function reconciliation(actor: Actor) {
  allow(actor, 'WAREHOUSE', 'FINANCE');
  return db.$queryRaw`
    SELECT l.id, l."onHand", l.reserved, COALESCE(SUM(m."quantityDelta"),0)::int AS "ledgerQuantity",
      COALESCE(SUM(m."reservedDelta"),0)::int AS "ledgerReserved"
    FROM "Lot" l JOIN "Bin" b ON b.id=l."binId" JOIN "Warehouse" w ON w.id=b."warehouseId"
    LEFT JOIN "Ledger" m ON m."lotId"=l.id
    WHERE w."plantId"=${actor.plantId} AND w.id=ANY(${actor.warehouseIds}::text[])
    GROUP BY l.id HAVING l."onHand"<>COALESCE(SUM(m."quantityDelta"),0) OR l.reserved<>COALESCE(SUM(m."reservedDelta"),0)
    ORDER BY l.id LIMIT 100`;
}
