export type Role = 'PROCUREMENT'|'SUPPLIER'|'WAREHOUSE'|'PLANNER'|'QUALITY'|'FINANCE';
export interface Session { accessToken: string; user: { id: string; name: string; role: Role; email: string } }
export interface Item { id: string; name: string; kind: string; baseUnit: string; conversions: {unit: string; multiplier: string}[] }
export interface Bin { id: string; name: string; warehouseId: string }
export interface Catalog { plantId: string; departmentId: string; items: Item[]; warehouses: {id: string; name: string; bins: Bin[]}[] }
export interface Supplier { id: string; name: string; leadDays: number; webhookKeyVersion?: number }
export interface Line { id: string; itemId: string; item: Item; quantity: number; received: number; unitCostPaise: number }
export interface Order { id: string; supplier: Supplier; warehouseId: string; dueAt: string; lines: Line[]; status: string }
export interface Lot { id: string; item: Item; bin: Bin; onHand: number; reserved: number; batch?: { status: string } }
export interface Ledger { id: string; lotId: string; type: string; quantityDelta: number; reservedDelta: number; createdAt: string; reason?: string }
export interface Receipt { id: string; quantity: number; accepted: boolean; receivedAt: string; orderId: string; line: Line }
export interface Bom { id: string; item: Item; version: number; minutesPerUnit: number; lines: {item: Item; quantity: string; unit: string; basePerUnit: number}[] }
export interface Work { id: string; bom: Bom; quantity: number; warehouseId: string; status: string; downtimeMin: number; reservations?: { lotId: string; quantity: number; consumed: number; status: string }[] }
export interface Batch { id: string; order: Work; quantity: number; scrap: number; scrapReason?: string|null; status: string; inspections: {id: string; result: string; notes: string}[]; shipment?: {destination:string}; lot?: {id:string} }
export interface Job { id:string; kind:string; status:string; createdAt:string }
export interface PlanMaterial { itemId: string; gross: number; available: number; incoming: number; shortage: number; needByShortage: number; reorderPoint: number; belowReorderPoint: boolean; coverDays: number|null; firstCoveredDay: number|null; suggestedOrder: { quantity: number; orderByDay: number; lateByDays: number }|null }
export interface Plan {
  materials: PlanMaterial[];
  nextPeriodForecast: number|null; forecast: { method: string; value: number|null; trendValue: number|null; periodsUsed: number; backtestMapePercent: number|null };
  requiredMinutes: number; availableMinutes: number; capacityShortfallMinutes: number;
  capacityUtilizationPercent: number|null; maxUnitsInCapacity: number; needByDay: number; assumptions: string[];
}
export interface Analytics {
  supplierPerformance: {supplierId:string;receivedUnits:number;onTimePercent:number|null;acceptedPercent:number|null;receipts:number;averageDelayDays:number}[];
  inventoryAging: {unit:string;buckets:Record<string,number>}[];
  productionYield: {planned:number;output:number;yieldPercent:number|null;scrap:number;scrapPercent:number|null};
  fulfillment: {orders:number;shipped:number;open:number;fulfillmentPercent:number|null};
  downtime: {downtimeMinutes:number;affectedOrders:number;byReason:{reason:string;minutes:number;events:number}[]};
  scope: { from: string|null; to: string|null; maxRecordsPerMetric: number; truncated: boolean };
}
export class ApiError extends Error {
  constructor(public status: number, message: string, public requestId?:string) { super(message); }
}
export async function api<T>(path: string, options: { token?: string; body?: unknown; mutation?: boolean; operationId?:string; signal?: AbortSignal; method?: 'POST' } = {}) {
  const headers = new Headers();
  if (options.token) headers.set('authorization', 'Bearer ' + options.token);
  if (options.body !== undefined) headers.set('content-type', 'application/json');
  if (options.mutation) headers.set('idempotency-key', options.operationId ?? crypto.randomUUID());
  const response = await fetch('/api/v1' + path, {
    headers, signal: options.signal, method: options.method ?? (options.body === undefined ? 'GET' : 'POST'),
    body: options.body === undefined ? undefined : JSON.stringify(options.body), cache: 'no-store'
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    const details = (result.error?.details as { field:string; message:string }[] | undefined)?.map(issue => (issue.field ? issue.field + ': ' : '') + issue.message).join(' ');
    throw new ApiError(response.status, details || result.error?.message || 'The service is unavailable. Please retry.', result.error?.requestId);
  }
  return result.data as T;
}
export const roleNames: Record<Role, string> = { PROCUREMENT: 'Procurement officer', SUPPLIER: 'Supplier', WAREHOUSE: 'Warehouse operator', PLANNER: 'Production planner', QUALITY: 'Quality inspector', FINANCE: 'Finance officer' };
export const number = (value: number) => new Intl.NumberFormat('en-IN',{ maximumFractionDigits: 2 }).format(value);
export const money = (paise: number) => new Intl.NumberFormat('en-IN',{ style:'currency',currency:'INR' }).format(paise / 100);
export const date = (value: string) => new Intl.DateTimeFormat('en-IN',{ day:'numeric',month:'short',year:'numeric',timeZone:'UTC' }).format(new Date(value));
