import { z } from 'zod';

/**
 * Response contracts. These schemas feed the OpenAPI document and are used by test/contracts.test.ts to validate
 * live responses, so documentation cannot drift from behaviour without a failing test.
 * Dates are ISO strings and Prisma Decimals arrive as strings.
 */
const iso = z.string().describe('ISO 8601 timestamp');
const decimal = z.union([z.string(), z.number()]).describe('Decimal quantity');
const Role = z.enum(['PROCUREMENT', 'SUPPLIER', 'WAREHOUSE', 'PLANNER', 'QUALITY', 'FINANCE']);

export const Supplier = z.object({ id: z.string(), plantId: z.string(), name: z.string(), leadDays: z.number().int(), active: z.boolean(), webhookKeyVersion: z.number().int() });
export const Item = z.object({ id: z.string(), name: z.string(), baseUnit: z.string(), kind: z.enum(['RAW', 'FINISHED']), safetyStock: z.number().int() });
const PurchaseLine = z.object({ id: z.string(), orderId: z.string(), itemId: z.string(), quantity: z.number().int(), received: z.number().int(), unitCostPaise: z.number().int(), item: Item.optional() });
const PurchaseOrderBase = z.object({
  id: z.string(), supplierId: z.string(), warehouseId: z.string(), departmentId: z.string(),
  status: z.enum(['DRAFT', 'APPROVED', 'ACKNOWLEDGED', 'PARTIAL', 'RECEIVED']), dueAt: iso, createdAt: iso
});
export const PurchaseOrder = PurchaseOrderBase.extend({ lines: z.array(PurchaseLine).optional(), supplier: Supplier.optional() });
export const Lot = z.object({
  id: z.string(), itemId: z.string(), binId: z.string(), onHand: z.number().int(), reserved: z.number().int(), createdAt: iso,
  receiptId: z.string().nullable(), batchId: z.string().nullable()
});
const LotDetail = Lot.extend({
  item: Item, bin: z.object({ id: z.string(), warehouseId: z.string(), name: z.string() }),
  batch: z.object({ id: z.string(), status: z.string() }).nullable()
});
export const Receipt = z.object({ id: z.string(), orderId: z.string(), lineId: z.string(), quantity: z.number().int(), accepted: z.boolean(), receivedAt: iso, deliveryReference: z.string().nullable(), receivedBinId: z.string().nullable() });
const ReceiptWithLot = Receipt.extend({ lot: Lot.nullable() });
export const LedgerRow = z.object({
  id: z.string(), lotId: z.string(), type: z.enum(['RECEIPT', 'ADJUSTMENT', 'RESERVE', 'UNRESERVE', 'CONSUME', 'OUTPUT', 'DISPATCH']),
  quantityDelta: z.number().int(), reservedDelta: z.number().int(), ref: z.string(), actorId: z.string(), reason: z.string().nullable(), createdAt: iso
});
const BomLine = z.object({ bomId: z.string(), itemId: z.string(), quantity: decimal, unit: z.string(), basePerUnit: z.number().int() });
export const BomVersion = z.object({ id: z.string(), itemId: z.string(), plantId: z.string(), departmentId: z.string(), version: z.number().int(), minutesPerUnit: z.number().int(), createdAt: iso });
const WorkStatus = z.enum(['DRAFT', 'RESERVED', 'RELEASED', 'CONSUMED', 'COMPLETE', 'CANCELED']);
const WorkOrderBase = z.object({ id: z.string(), bomId: z.string(), warehouseId: z.string(), departmentId: z.string(), quantity: z.number().int(), status: WorkStatus, canceledAt: iso.nullable(), downtimeMin: z.number().int(), createdAt: iso });
const Reservation = z.object({ orderId: z.string(), lotId: z.string(), quantity: z.number().int(), consumed: z.number().int(), status: z.enum(['HELD', 'CONSUMED', 'CANCELED']) });
const Inspection = z.object({ id: z.string(), batchId: z.string(), sequence: z.number().int(), actorId: z.string(), result: z.enum(['PASS', 'FAIL', 'HOLD']), notes: z.string(), createdAt: iso });
const BatchBase = z.object({ id: z.string(), orderId: z.string(), quantity: z.number().int(), scrap: z.number().int(), scrapReason: z.string().nullable(), status: z.enum(['HOLD', 'RELEASED', 'DISPATCHED']), createdAt: iso });
const Shipment = z.object({ id: z.string(), batchId: z.string(), destination: z.string(), createdAt: iso });
const Session = z.object({ accessToken: z.string(), user: z.object({ id: z.string(), name: z.string(), role: Role, email: z.string() }) });
const Outbox = z.object({ id: z.string(), kind: z.string(), ref: z.string(), status: z.enum(['PENDING', 'RETRY', 'DONE', 'FAILED']), createdAt: iso, processedAt: iso.nullable() });
const PlanMaterial = z.object({
  itemId: z.string(), gross: z.number(), available: z.number(), incoming: z.number(), shortage: z.number(), needByShortage: z.number(), reorderPoint: z.number(),
  belowReorderPoint: z.boolean(), coverDays: z.number().nullable(), firstCoveredDay: z.number().int().nullable(),
  suggestedOrder: z.object({ quantity: z.number(), orderByDay: z.number().int(), lateByDays: z.number().int() }).nullable()
});
export const Plan = z.object({
  materials: z.array(PlanMaterial), shortages: z.array(PlanMaterial),
  nextPeriodForecast: z.number().nullable(),
  forecast: z.object({ method: z.string(), value: z.number().nullable(), trendValue: z.number().nullable(), periodsUsed: z.number().int(), backtestMapePercent: z.number().nullable() }),
  requiredMinutes: z.number(), availableMinutes: z.number(), capacityShortfallMinutes: z.number(),
  capacityUtilizationPercent: z.number().nullable(), maxUnitsInCapacity: z.number().int(), needByDay: z.number().int(), assumptions: z.array(z.string())
});
export const Analytics = z.object({
  supplierPerformance: z.array(z.object({ supplierId: z.string(), receivedUnits: z.number(), onTimePercent: z.number().nullable(), acceptedPercent: z.number().nullable(), receipts: z.number().int(), averageDelayDays: z.number() })),
  inventoryAging: z.array(z.object({ unit: z.string(), buckets: z.object({ '0–30': z.number(), '31–60': z.number(), '61–90': z.number(), '91+': z.number() }) })),
  productionYield: z.object({ planned: z.number(), output: z.number(), yieldPercent: z.number().nullable(), scrap: z.number(), scrapPercent: z.number().nullable() }),
  fulfillment: z.object({ orders: z.number().int(), shipped: z.number().int(), open: z.number().int(), fulfillmentPercent: z.number().nullable() }),
  downtime: z.object({ downtimeMinutes: z.number(), affectedOrders: z.number().int(), byReason: z.array(z.object({ reason: z.string(), minutes: z.number(), events: z.number().int() })) }),
  scope: z.object({ plant: z.string(), warehouseIds: z.array(z.string()), from: z.string().nullable(), to: z.string().nullable(), maxRecordsPerMetric: z.number().int(), truncated: z.boolean() })
});

const list = <T extends z.ZodType>(schema: T) => z.array(schema);
export const responses: Record<string, z.ZodType> = {
  'get /health': z.object({ ok: z.boolean(), service: z.string() }),
  'get /ready': z.object({ ok: z.boolean(), database: z.string() }),
  'post /auth/login': Session,
  'post /auth/refresh': Session,
  'post /auth/logout': z.object({ signedOut: z.boolean() }),
  'get /catalog': z.object({
    warehouses: list(z.object({ id: z.string(), plantId: z.string(), name: z.string(), bins: list(z.object({ id: z.string(), warehouseId: z.string(), name: z.string() })) })),
    items: list(Item.extend({ conversions: list(z.object({ itemId: z.string(), unit: z.string(), multiplier: decimal })) })),
    plantId: z.string(), departmentId: z.string()
  }),
  'get /items': list(Item.extend({ conversions: list(z.object({ unit: z.string(), multiplier: decimal })) })),
  'get /suppliers': list(Supplier),
  'post /suppliers': Supplier,
  'post /suppliers/:id/webhook-key/rotate': z.object({ supplierId: z.string(), version: z.number().int(), secret: z.string().length(64) }),
  'get /purchase-orders': list(PurchaseOrder),
  'post /purchase-orders': PurchaseOrder,
  'post /purchase-orders/:id/approve': PurchaseOrderBase,
  'post /purchase-orders/:id/acknowledge': PurchaseOrderBase,
  'get /receipts': list(Receipt.extend({ lot: Lot.nullable(), line: PurchaseLine })),
  'post /receipts': ReceiptWithLot,
  'get /inventory': list(LotDetail),
  'get /ledger': list(LedgerRow),
  'get /inventory/reconciliation': list(z.object({ id: z.string(), onHand: z.number().int(), reserved: z.number().int(), ledgerQuantity: z.number().int(), ledgerReserved: z.number().int() })),
  'post /inventory/adjustments': Lot,
  'get /boms': list(BomVersion.extend({ item: Item, lines: list(BomLine.extend({ item: Item })) })),
  'post /boms': BomVersion.extend({ lines: list(BomLine) }),
  'get /work-orders': list(WorkOrderBase.extend({ bom: BomVersion.extend({ item: Item, lines: list(BomLine.extend({ item: Item })) }), batch: BatchBase.nullable(), reservations: list(Reservation) })),
  'post /work-orders': WorkOrderBase,
  'post /work-orders/:id/reserve': WorkOrderBase,
  'post /work-orders/:id/release': WorkOrderBase,
  'post /work-orders/:id/consume': WorkOrderBase,
  'post /work-orders/:id/cancel': WorkOrderBase,
  'post /work-orders/:id/output': BatchBase.extend({ lot: Lot }),
  'post /work-orders/:id/downtime': WorkOrderBase,
  'get /batches': list(BatchBase.extend({ order: WorkOrderBase.extend({ bom: BomVersion.extend({ item: Item }) }), inspections: list(Inspection), shipment: Shipment.nullable(), lot: Lot.nullable() })),
  'get /batches/:id/trace': BatchBase.extend({
    tracePage:z.object({offset:z.number().int(),limit:z.number().int(),hasMore:z.boolean()}),
    inspections: list(Inspection), shipment: Shipment.nullable(), lot: Lot.nullable(),
    order: WorkOrderBase.extend({ bom: BomVersion, reservations: list(Reservation.extend({ lot: Lot.extend({ receipt: Receipt.extend({ order: z.object({ id: z.string(), supplierId: z.string() }) }).nullable() }) })) })
  }),
  'post /batches/:id/inspections': Inspection,
  'post /batches/:id/hold': BatchBase,
  'post /batches/:id/release': BatchBase,
  'post /batches/:id/dispatch': Shipment,
  'post /planning': Plan,
  'get /analytics': Analytics,
  'post /integrations/suppliers/import': z.object({ imported: z.number().int() }),
  'get /integrations/suppliers/export': z.object({ content: z.string() }),
  'get /integrations/supplier-mock/:id': z.object({ supplierId: z.string(), leadDays: z.number().int(), mode: z.literal('supplier-mock') }),
  'get /integrations/scan': LotDetail,
  'get /integrations/shipping-sandbox/:id': z.object({ id: z.string(), status: z.string(), mode: z.literal('test') }),
  'post /webhooks/supplier': z.object({ duplicate: z.boolean() }),
  'get /jobs': list(Outbox),
  'post /jobs/:id/retry': z.object({ queued: z.boolean() })
};
