import { createHmac, timingSafeEqual } from 'node:crypto';
import { parse } from 'csv-parse/sync';
import { z } from 'zod';
import { allow, audit, db, found, hash, id, Problem, requireThat, text, type Actor, type Tx } from './core';
import { replaceSupplier, supplierInput } from './procurement';

const row = supplierInput;
export const importInput = z.object({ format: z.enum(['csv','edi']), content: z.string().min(1).max(30000) }).strict();
export const exportInput = z.object({ format: z.enum(['csv','edi']).default('csv') }).strict();
const stringRow = z.tuple([z.string(), z.string(), z.string().regex(/^\d{1,3}$/)]).transform(([id, name, leadDays]) => ({ id, name, leadDays: Number(leadDays) })).pipe(row);
export function parseSuppliers(input: z.infer<typeof importInput>) {
  const normalized = input.content.trim();
  let rows: unknown[] = [];
  if (input.format === 'csv') {
    try { rows = parse(normalized, { bom: true, skip_empty_lines: true, max_record_size: 400 }); }
    catch { requireThat(false, 422, 'INVALID_CSV', 'CSV rows must have three columns.'); }
    requireThat(JSON.stringify(rows.shift()) === '["id","name","leadDays"]', 422, 'INVALID_HEADER', 'Expected CSV columns id,name,leadDays.');
  } else {
    rows = normalized.split(/\r?\n/).map(line => {
      const [segment, ...fields] = line.split('|');
      requireThat(segment === 'SUP', 422, 'INVALID_SEGMENT', 'Expected SUP|id|name|leadDays segments.');
      return fields;
    });
  }
  const records = z.array(stringRow).min(1).max(100).parse(rows);
  requireThat(new Set(records.map(r => r.id)).size === records.length, 422, 'DUPLICATE_ID', 'File contains duplicate supplier IDs.');
  return records;
}
export async function importSuppliers(tx: Tx, actor: Actor, input: z.infer<typeof importInput>) {
  allow(actor, 'PROCUREMENT');
  const records = parseSuppliers(input);
  for (const record of records.sort((a,b) => a.id.localeCompare(b.id))) await replaceSupplier(tx, actor, record);
  return { imported: records.length };
}
export async function exportSuppliers(actor: Actor, format: 'csv'|'edi') {
  allow(actor, 'PROCUREMENT');
  const items = await db.supplier.findMany({ where: { plantId: actor.plantId }, orderBy: { id: 'asc' }, take: 101 });
  requireThat(items.length <= 100, 409, 'EXPORT_LIMIT', 'Supplier catalog exceeds the 100-row exchange limit.');
  const rows = items.map(item => row.parse({ id: item.id, name: item.name, leadDays: item.leadDays }));
  const escape = (value: string) => '"' + value.replaceAll('"','""') + '"';
  return { content: format === 'edi' ? rows.map(r => ['SUP', r.id, r.name, r.leadDays].join('|')).join('\n') : ['id,name,leadDays', ...rows.map(r => [escape(r.id), escape(r.name), r.leadDays].join(','))].join('\n') };
}
export const lookupInput = z.object({ code: id, format: z.enum(['barcode','qr']) }).strict();
export async function lookup(actor: Actor, input: z.infer<typeof lookupInput>) {
  allow(actor, 'WAREHOUSE', 'QUALITY', 'PLANNER');
  const code = input.format === 'qr' ? input.code.replace(/^SS:/, '') : input.code;
  return found(await db.lot.findFirst({ where: { id: code, bin: { warehouse: { id: { in: actor.warehouseIds }, plantId: actor.plantId } } }, include: { item: true, bin: true, batch: { select: { id: true, status: true } } } }));
}
export function verifyCredential(secret: string | undefined, provided: string | undefined) {
  return Boolean(secret && secret.length >= 32 && provided && timingSafeEqual(Buffer.from(hash(secret)), Buffer.from(hash(provided))));
}
const supplierEvent = z.object({ id: z.uuid(), supplierId: id, leadDays: z.number().int().min(0).max(365) }).strict();
const signaturePattern = /^[a-f0-9]{64}$/;
const SIGNATURE_WINDOW_SECONDS = 300;

/** Per-supplier signing secret derived from the platform secret. Rotating bumps the supplier's version. */
export function supplierWebhookKey(supplierId: string, version: number, master = process.env.SUPPLIER_WEBHOOK_SECRET) {
  requireThat(master && master.length >= 32, 503, 'WEBHOOKS_NOT_CONFIGURED', 'Supplier webhooks are not configured.');
  return createHmac('sha256', master).update('supplier-webhook:' + supplierId + ':v' + version).digest('hex');
}
export function signSupplierEvent(key: string, timestamp: string, raw: Buffer | string) {
  return createHmac('sha256', key).update(timestamp + '.').update(raw).digest('hex');
}
export function signatureMatches(key: string, timestamp: string, raw: Buffer, signature: string) {
  if (!signaturePattern.test(signature)) return false;
  return timingSafeEqual(Buffer.from(signSupplierEvent(key, timestamp, raw), 'hex'), Buffer.from(signature, 'hex'));
}
export async function rotateWebhookKey(actor: Actor, supplierId: string) {
  allow(actor, 'PROCUREMENT');
  return db.$transaction(async tx => {
    found(await tx.supplier.findFirst({ where: { id: supplierId, plantId: actor.plantId } }));
    const supplier = await tx.supplier.update({ where: { id: supplierId }, data: { webhookKeyVersion: { increment: 1 } } });
    await audit(tx, actor, 'WEBHOOK_KEY_ROTATED', supplierId, { version: supplier.webhookKeyVersion });
    return { supplierId, version: supplier.webhookKeyVersion, secret: supplierWebhookKey(supplierId, supplier.webhookKeyVersion) };
  });
}
/** Verifies the supplier-specific signature before any body is trusted, then applies the event once. */
export async function supplierWebhook(raw: Buffer, supplierHeader?: string, timestamp?: string, signature?: string, now = Date.now()) {
  const signedAt = Number(timestamp);
  const claimed = id.safeParse(supplierHeader);
  requireThat(claimed.success && timestamp && Number.isSafeInteger(signedAt) && Math.abs(now / 1000 - signedAt) < SIGNATURE_WINDOW_SECONDS && signaturePattern.test(signature ?? ''), 401, 'SIGNATURE_REQUIRED', 'Supplier identity, timestamp and signature are required.');
  const supplier = await db.supplier.findFirst({ where: { id: claimed.data, active: true }, select: { id: true, webhookKeyVersion: true } });
  // Unknown and mismatched suppliers fail identically so supplier IDs cannot be enumerated.
  const key = supplierWebhookKey(supplier?.id ?? claimed.data!, supplier?.webhookKeyVersion ?? 0);
  requireThat(signatureMatches(key, timestamp!, raw, signature!) && supplier, 401, 'INVALID_SIGNATURE', 'Supplier signature is invalid.');
  let data: unknown;
  try { data = JSON.parse(raw.toString('utf8')); } catch { requireThat(false, 400, 'INVALID_JSON', 'Invalid supplier event body.'); }
  const input = supplierEvent.parse(data);
  requireThat(input.supplierId === supplier.id, 403, 'SUPPLIER_SCOPE', 'This credential cannot update this supplier.');
  const fingerprint = hash(JSON.stringify(input));
  return db.$transaction(async tx => {
    const op = 'supplier-webhook.' + supplier.id + '.' + input.id;
    const inserted = await tx.$executeRaw`INSERT INTO "Operation" ("key","fingerprint") VALUES (${op},${fingerprint}) ON CONFLICT DO NOTHING`;
    if (!inserted) {
      const original = await tx.operation.findUniqueOrThrow({ where: { key: op } });
      requireThat(original.fingerprint === fingerprint, 409, 'WEBHOOK_CONFLICT', 'Event ID was used for different data.');
      return { duplicate: true };
    }
    await tx.supplier.update({ where: { id: supplier.id }, data: { leadDays: input.leadDays } });
    await audit(tx, { id: 'supplier:' + supplier.id } as Actor, 'SUPPLIER_EVENT_APPLIED', supplier.id, { eventId: input.id, leadDays: input.leadDays });
    return { duplicate: false };
  });
}

export type ProviderOptions = { attempts?: number; timeoutMs?: number; budgetMs?: number; baseDelayMs?: number; maxBytes?: number; method?: 'GET' | 'POST'; body?: string };
type Attempt = { value: unknown } | { transient: Problem; wait?: number };
const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));
function retryAfterMs(header: string | null, cap: number) {
  const seconds = Number(header);
  return header !== null && Number.isFinite(seconds) && seconds >= 0 ? Math.min(seconds * 1000, cap) : undefined;
}
async function attemptOnce(provider: string, url: string, headers: Record<string, string>, o: Required<Pick<ProviderOptions, 'timeoutMs' | 'maxBytes' | 'method'>> & Pick<ProviderOptions, 'body'>): Promise<Attempt> {
  let response: Response;
  let text = '';
  try {
    response = await fetch(url, { method: o.method, headers, body: o.body, signal: AbortSignal.timeout(o.timeoutMs), redirect: 'error' });
    if (response.ok && response.body) {
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let bytes = 0;
      try {
        while (true) {
          const chunk = await reader.read();
          if (chunk.done) break;
          bytes += chunk.value.byteLength;
          if (bytes > o.maxBytes) {
            await reader.cancel().catch(() => undefined);
            throw new Problem(502, 'INTEGRATION_BAD_RESPONSE', provider + ' returned an oversized response.');
          }
          text += decoder.decode(chunk.value, { stream: true });
        }
        text += decoder.decode();
      } finally {
        reader.releaseLock();
      }
    }
    else await response.body?.cancel();
  } catch (error) {
    if (error instanceof Problem) throw error;
    const timedOut = error instanceof Error && (error.name === 'TimeoutError' || error.name === 'AbortError');
    return { transient: timedOut ? new Problem(504, 'INTEGRATION_TIMEOUT', provider + ' did not answer in time.') : new Problem(502, 'INTEGRATION_UNAVAILABLE', provider + ' could not be reached.') };
  }
  if (response.ok) {
    try { return { value: JSON.parse(text) as unknown }; } catch { throw new Problem(502, 'INTEGRATION_BAD_RESPONSE', provider + ' returned an unreadable response.'); }
  }
  if (response.status === 404) throw new Problem(404, 'INTEGRATION_NOT_FOUND', provider + ' does not know this record.');
  if (response.status === 401 || response.status === 403) throw new Problem(502, 'INTEGRATION_AUTH_FAILED', provider + ' rejected the service credential.');
  if (response.status === 429) return { transient: new Problem(503, 'INTEGRATION_RATE_LIMITED', provider + ' is rate limiting requests.'), wait: retryAfterMs(response.headers.get('retry-after'), 2000) };
  if (response.status >= 500) return { transient: new Problem(502, 'INTEGRATION_UNAVAILABLE', provider + ' is temporarily failing.') };
  throw new Problem(502, 'INTEGRATION_REJECTED', provider + ' rejected the request.');
}
/**
 * Bounded HTTP call to an external provider. Only transient failures (network error, timeout, 5xx, 429) are retried,
 * so callers must enable retries only for idempotent or pure requests. Errors never echo URLs, headers or bodies.
 */
export async function callProvider(provider: string, url: string, headers: Record<string, string>, options: ProviderOptions = {}) {
  const { attempts = 2, timeoutMs = 2500, baseDelayMs = 150, maxBytes = 65536, method = 'GET', body } = options;
  // One overall deadline: a hung dependency must not make a retry double the time a user waits.
  const budgetMs = options.budgetMs ?? attempts * timeoutMs;
  const started = Date.now();
  let failure = new Problem(502, 'INTEGRATION_UNAVAILABLE', provider + ' could not be reached.');
  for (let attempt = 1; attempt <= attempts; attempt++) {
    const remaining = budgetMs - (Date.now() - started);
    if (attempt > 1 && remaining < 100) break;
    const result = await attemptOnce(provider, url, headers, { timeoutMs: Math.max(50, Math.min(timeoutMs, remaining)), maxBytes, method, body });
    if ('value' in result) return result.value;
    failure = result.transient;
    console.error(JSON.stringify({ event: 'integration_attempt_failed', provider, attempt, code: failure.code }));
    const pause = result.wait ?? baseDelayMs * 2 ** (attempt - 1) + Math.floor(Math.random() * baseDelayMs);
    if (attempt < attempts && budgetMs - (Date.now() - started) > pause + 100) await sleep(pause);
    else if (attempt < attempts) break;
  }
  throw failure;
}
export async function mockSupplier(actor: Actor, supplierId: string, requestId: string) {
  allow(actor, 'PROCUREMENT');
  found(await db.supplier.findFirst({ where: { id: supplierId, plantId: actor.plantId } }));
  const result = await callProvider('Supplier API', (process.env.SUPPLIER_MOCK_URL ?? 'http://127.0.0.1:4115') + '/internal/supplier-mock/' + encodeURIComponent(supplierId), { 'x-service-token': process.env.SERVICE_TOKEN ?? '', 'x-request-id': requestId });
  const parsed = z.object({ supplierId: id, leadDays: z.number().int(), mode: z.literal('supplier-mock') }).safeParse(result);
  requireThat(parsed.success, 502, 'INTEGRATION_BAD_RESPONSE', 'Supplier API returned an unexpected response.');
  return parsed.data;
}
const shippingProviderUrl = 'https://api.easypost.com/v2/trackers';
const trackerIdPattern = /^trk_[a-zA-Z0-9]+$/;
function shippingTestHeaders() {
  const key = process.env.EASYPOST_TEST_API_KEY;
  requireThat(key?.startsWith('EZTK'), 503, 'SANDBOX_NOT_CONFIGURED', 'An authorized EasyPost test key is required.');
  return { authorization: 'Basic ' + Buffer.from(key + ':').toString('base64') };
}
function parseTestTracker(value: unknown, expectedId?: string) {
  const result = z.object({ id: z.string().regex(trackerIdPattern), status: z.string().min(1).max(100), mode: z.string() }).safeParse(value);
  requireThat(result.success, 502, 'INTEGRATION_BAD_RESPONSE', 'Shipping provider returned an unexpected tracker.');
  requireThat(result.data.mode === 'test', 502, 'INVALID_PROVIDER_MODE', 'Provider response was not in test mode.');
  requireThat(!expectedId || result.data.id === expectedId, 502, 'INTEGRATION_BAD_RESPONSE', 'Shipping provider returned a different tracker.');
  return { id: result.data.id, status: result.data.status, mode: 'test' as const };
}
export async function fetchShippingTestTracker(trackerId: string) {
  const headers = shippingTestHeaders();
  requireThat(trackerId.length <= 100 && trackerIdPattern.test(trackerId), 422, 'INVALID_TRACKER', 'Enter an EasyPost test tracker ID.');
  return parseTestTracker(await callProvider('Shipping provider', shippingProviderUrl + '/' + trackerId, headers), trackerId);
}
/** Operator-only sandbox fixture: never exposed by an HTTP route and never purchases labels. */
export async function createShippingTestTracker() {
  const headers = shippingTestHeaders();
  const value = await callProvider('Shipping provider', shippingProviderUrl, { ...headers, 'content-type': 'application/json' }, {
    method: 'POST',
    body: JSON.stringify({ tracker: { tracking_code: 'EZ1000000001', carrier: 'USPS' } }),
    attempts: 1, timeoutMs: 5000
  });
  return parseTestTracker(value);
}
const shippoFixtureStatuses = {
  SHIPPO_PRE_TRANSIT: 'PRE_TRANSIT', SHIPPO_TRANSIT: 'TRANSIT',
  SHIPPO_DELIVERED: 'DELIVERED', SHIPPO_RETURNED: 'RETURNED',
  SHIPPO_FAILURE: 'FAILURE', SHIPPO_UNKNOWN: 'UNKNOWN'
} as const;
export async function fetchShippoTestTracker(trackingNumber: string) {
  const key = process.env.SHIPPO_TEST_API_KEY;
  requireThat(key?.startsWith('shippo_test_') && key.length > 'shippo_test_'.length, 503, 'SANDBOX_NOT_CONFIGURED', 'An authorized Shippo test key is required.');
  requireThat(Object.hasOwn(shippoFixtureStatuses, trackingNumber), 422, 'INVALID_TRACKER', 'Enter a documented Shippo test tracking number.');
  const expected = shippoFixtureStatuses[trackingNumber as keyof typeof shippoFixtureStatuses];
  // Synthetic carrier and an explicit allowlist: no real carrier or tracking number can be queried.
  const value = await callProvider('Shippo test provider', 'https://api.goshippo.com/tracks/shippo/' + trackingNumber, {
    authorization: 'ShippoToken ' + key
  });
  const result = z.object({ carrier: z.string(), tracking_number: z.string(), test: z.boolean(), tracking_status: z.object({ status: z.string() }) }).safeParse(value);
  requireThat(result.success, 502, 'INTEGRATION_BAD_RESPONSE', 'Shipping provider returned an unexpected tracker.');
  requireThat(result.data.test === true, 502, 'INVALID_PROVIDER_MODE', 'Provider response was not in test mode.');
  requireThat(result.data.carrier === 'shippo' && result.data.tracking_number === trackingNumber && result.data.tracking_status.status === expected, 502, 'INTEGRATION_BAD_RESPONSE', 'Shipping provider returned an unexpected test tracker.');
  return { id: trackingNumber, status: expected === 'TRANSIT' ? 'in_transit' : expected.toLowerCase(), mode: 'test' as const };
}
export async function shippingSandbox(actor: Actor, trackerId: string) {
  allow(actor, 'WAREHOUSE');
  if (trackerId.startsWith('SHIPPO_')) return fetchShippoTestTracker(trackerId);
  return fetchShippingTestTracker(trackerId);
}
export async function retryJob(tx: Tx, actor: Actor, jobId: string) {
  allow(actor, 'FINANCE');
  const job = found(await tx.outbox.findFirst({ where: { id: jobId, status: 'FAILED' } }));
  const scoped = job.kind === 'receipt-recorded'
    ? await tx.receipt.findFirst({ where: { id: job.ref, order: { departmentId: actor.departmentId, warehouseId: { in: actor.warehouseIds } } } })
    : job.kind === 'work-released'
      ? await tx.workOrder.findFirst({ where: { id: job.ref, departmentId: actor.departmentId, warehouseId: { in: actor.warehouseIds } } })
      : await tx.shipment.findFirst({ where: { id: job.ref, batch: { order: { departmentId: actor.departmentId, warehouseId: { in: actor.warehouseIds } } } } });
  found(scoped);
  const updated = await tx.outbox.updateMany({ where: { id: jobId, status: 'FAILED' }, data: { status: 'RETRY' } });
  requireThat(updated.count === 1, 409, 'JOB_STATE', 'Job is already being retried.');
  await audit(tx, actor, 'JOB_RETRY_REQUESTED', jobId);
  return { queued: true };
}
