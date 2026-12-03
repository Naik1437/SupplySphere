import { createHmac, timingSafeEqual } from 'node:crypto';
import { parse } from 'csv-parse/sync';
import { z } from 'zod';
import { allow, audit, db, found, hash, id, requireThat, text, type Actor, type Tx } from './core';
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
export async function supplierWebhook(raw: Buffer, timestamp?: string, signature?: string) {
  const key = process.env.SUPPLIER_WEBHOOK_SECRET;
  const signedAt = Number(timestamp);
  requireThat(key && key.length >= 32 && Number.isSafeInteger(signedAt) && Math.abs(Date.now()/1000 - signedAt) < 300 && /^[a-f0-9]{64}$/.test(signature ?? ''), 401, 'SIGNATURE_REQUIRED', 'Supplier signature is absent or expired.');
  const expected = createHmac('sha256', key).update(timestamp + '.').update(raw).digest();
  requireThat(timingSafeEqual(expected, Buffer.from(signature!, 'hex')), 401, 'INVALID_SIGNATURE', 'Supplier signature is invalid.');
  let data: unknown;
  try { data = JSON.parse(raw.toString('utf8')); } catch { requireThat(false, 400, 'INVALID_JSON', 'Invalid supplier event body.'); }
  const input = supplierEvent.parse(data);
  const fingerprint = hash(JSON.stringify(input));
  return db.$transaction(async tx => {
    const op = 'supplier-webhook.' + input.id;
    const inserted = await tx.$executeRaw`INSERT INTO "Operation" ("key","fingerprint") VALUES (${op},${fingerprint}) ON CONFLICT DO NOTHING`;
    if (!inserted) {
      const original = await tx.operation.findUniqueOrThrow({ where: { key: op } });
      requireThat(original.fingerprint === fingerprint, 409, 'WEBHOOK_CONFLICT', 'Event ID was used for different data.');
      return { duplicate: true };
    }
    const tenant = process.env.SUPPLIER_WEBHOOK_SUPPLIER_ID;
    requireThat(tenant === input.supplierId, 403, 'SUPPLIER_SCOPE', 'This credential cannot update this supplier.');
    await tx.supplier.update({ where: { id: input.supplierId }, data: { leadDays: input.leadDays } });
    return { duplicate: false };
  });
}
async function getIntegration(url: string, headers: Record<string,string>) {
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const response = await fetch(url, { headers, signal: AbortSignal.timeout(2500), redirect: 'error' });
      if (response.ok) return await response.json();
      if (response.status < 500 && response.status !== 429) break;
    } catch {}
    if (!attempt) await new Promise(resolve => setTimeout(resolve, 150));
  }
  requireThat(false, 502, 'INTEGRATION_UNAVAILABLE', 'Provider request could not be completed.');
}
export async function mockSupplier(actor: Actor, supplierId: string, requestId: string) {
  allow(actor, 'PROCUREMENT');
  found(await db.supplier.findFirst({ where: { id: supplierId, plantId: actor.plantId } }));
  const result = await getIntegration((process.env.SUPPLIER_MOCK_URL ?? 'http://127.0.0.1:4115') + '/internal/supplier-mock/' + encodeURIComponent(supplierId), { 'x-service-token': process.env.SERVICE_TOKEN ?? '', 'x-request-id': requestId });
  return z.object({ supplierId: id, leadDays: z.number().int(), mode: z.literal('supplier-mock') }).parse(result);
}
export async function shippingSandbox(actor: Actor, trackerId: string) {
  allow(actor, 'WAREHOUSE');
  const key = process.env.EASYPOST_TEST_API_KEY;
  requireThat(key?.startsWith('EZTK'), 503, 'SANDBOX_NOT_CONFIGURED', 'An authorized EasyPost test key is required.');
  requireThat(/^trk_[a-zA-Z0-9]+$/.test(trackerId), 422, 'INVALID_TRACKER', 'Enter an EasyPost test tracker ID.');
  const result = await getIntegration('https://api.easypost.com/v2/trackers/' + trackerId, { authorization: 'Basic ' + Buffer.from(key + ':').toString('base64') });
  requireThat(result.mode === 'test', 502, 'INVALID_PROVIDER_MODE', 'Provider response was not in test mode.');
  return { id: String(result.id), status: String(result.status), mode: 'test' };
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
