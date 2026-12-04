import { randomUUID } from 'node:crypto';
import express, { type NextFunction, type Request, type Response } from 'express';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { ipKeyGenerator, rateLimit } from 'express-rate-limit';
import swaggerUi from 'swagger-ui-express';
import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { authenticate, login, loginSchema, logout, refreshSession } from './auth';
import { allow, db, found, id, operation, orderScope, page, Problem, requireThat, warehouseScope, workScope, type Actor, type Tx } from './core';
import * as procurement from './procurement';
import * as production from './production';
import * as integrations from './integrations';
import * as reports from './reporting';
import { consume, redisReady } from './limits';
import { responses as responseContracts } from './contracts';

type Context = { req: Request; res: Response; actor: Actor; requestId: string; page: z.infer<typeof page> };
type Handler = (context: Context) => unknown;
const api = '/api/v1';
const empty = z.object({}).strict();
const app = express();
app.disable('x-powered-by');
// Number of reverse proxies in front of Express (the Caddy gateway is one). Zero when exposed directly.
app.set('trust proxy', Number(process.env.TRUST_PROXY_HOPS ?? 0));
app.use(helmet());
app.use(cookieParser());
const counts: Record<string, number> = {};
app.use((req, res, next) => {
  const incoming = req.get('x-request-id');
  const requestId = incoming && /^[a-zA-Z0-9-]{8,60}$/.test(incoming) ? incoming : randomUUID();
  res.locals.requestId = requestId;
  res.set('X-Request-Id', requestId).set('Cache-Control','no-store');
  const start = performance.now();
  res.on('finish', () => {
    counts[res.statusCode] = (counts[res.statusCode] ?? 0) + 1;
    console.log(JSON.stringify({ requestId, method: req.method, route: req.route?.path ?? 'unmatched', status: res.statusCode, elapsedMs: Math.round(performance.now() - start) }));
  });
  next();
});
app.use(api, async (req, _res, next) => {
  try { await consume({ name: 'ip', key: req.ip ?? 'unknown', max: Number(process.env.IP_RATE_LIMIT ?? 1200), windowSeconds: 60 }); next(); } catch (error) { next(error); }
});
function answer(res: Response, data: unknown, status = 200, meta: object = {}) {
  res.status(status).json({ data, meta: { requestId: res.locals.requestId, ...meta } });
}
const openapi = {
  openapi: '3.1.0', info: { title: 'SupplySphere Operations API', version: '1.0.0' }, servers: [{ url: api }],
  components: { securitySchemes: { bearer: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' } } },
  paths: {} as Record<string, Record<string, unknown>>
};
export const contracts: { method: string; route: string; summary: string; public: boolean }[] = [];
function describe(method: string, route: string, summary: string, schema?: z.ZodType, mutation = false, list = false, publicRoute = false, extraParameters: object[] = []) {
  contracts.push({ method, route, summary, public: publicRoute });
  const success = responseContracts[method + ' ' + route];
  const dataSchema = success ? z.toJSONSchema(success, { unrepresentable: 'any', io: 'output' }) : {};
  const path = route.replace(/:([\w]+)/g, '{$1}');
  const responses = Object.fromEntries([
    [200, 'Success'], [400, 'Malformed request'], [401, 'Authentication required'], [403, 'Forbidden'], [404, 'Resource not found in scope'],
    [409, 'State, stock or idempotency conflict'], [413, 'Payload too large'], [422, 'Validation failed'], [429, 'Too many requests'], [502, 'Integration failure'], [503, 'Dependency unavailable'], [504, 'Upstream timeout']
  ].map(([code, description]) => [code, { description, content: { 'application/json': { schema: code === 200
    ? { type: 'object', required: ['data','meta'], properties: { data: dataSchema, meta: { type: 'object', required: ['requestId'], properties: { requestId: { type: 'string' }, ...(list ? { limit: { type: 'integer' }, offset: { type: 'integer' }, returned: { type: 'integer' } } : {}) } } } }
    : { type: 'object', required: ['error'], properties: { error: { type: 'object', required: ['code','message','requestId'], properties: { code: { type: 'string' }, message: { type: 'string' }, requestId: { type: 'string' }, details: { type: 'array', items: { type: 'object' } } } } } }
  } } }]));
  const parameters: object[] = [...route.matchAll(/:([\w]+)/g)].map(([, name]) => ({ in: 'path', name, required: true, schema: { type: 'string' } }));
  if (mutation) parameters.push({ in: 'header', name: 'Idempotency-Key', required: true, schema: { type: 'string', format: 'uuid' } });
  if (list) for (const [name, type] of [['offset','integer'],['limit','integer'],['status','string']]) parameters.push({ in: 'query', name, schema: { type } });
  parameters.push(...extraParameters);
  (openapi.paths[path] ??= {})[method] = { summary, security: publicRoute ? [] : [{ bearer: [] }], responses, parameters, ...(schema ? { requestBody: { required: true, content: { 'application/json': { schema: z.toJSONSchema(schema, { unrepresentable: 'any' }) } } } } : {}) };
}
function get(route: string, summary: string, run: Handler, list = false, parameters: object[] = []) {
  describe('get', route, summary, undefined, false, list, false, parameters);
  app.get(api + route, async (req, res) => {
    const actor = await authenticate(req);
    const pagination = page.parse(list ? req.query : {});
    const result = await run({ req, res, actor, requestId: res.locals.requestId, page: pagination });
    answer(res, result, 200, list ? { limit: pagination.limit, offset: pagination.offset, returned: Array.isArray(result) ? result.length : 0 } : {});
  });
}
function post<T extends z.ZodType>(route: string, summary: string, schema: T, run: (tx: Tx, actor: Actor, input: z.infer<T>, resource: string) => Promise<unknown>) {
  describe('post', route, summary, schema, true);
  app.post(api + route, async (req, res) => {
    const actor = await authenticate(req);
    await consume({ name: 'mutation', key: actor.id, max: Number(process.env.MUTATION_RATE_LIMIT ?? 240), windowSeconds: 60 });
    const input = schema.parse(req.body ?? {});
    const resource = req.params.id ? id.parse(req.params.id) : '';
    const data = await operation(actor, req.get('idempotency-key'), route, { resource, input }, tx => run(tx, actor, input, resource));
    answer(res, data);
  });
}
function readPage(p: Context['page']) { return { skip: p.offset, take: p.limit }; }
const newest = [{ createdAt: 'desc' as const }, { id: 'desc' as const }];
const status = (p: Context['page']) => p.status ? { status: p.status } : {};

describe('get', '/health', 'Liveness probe', undefined, false, false, true);
describe('get', '/ready', 'Readiness probe for PostgreSQL, Redis and calculation services', undefined, false, false, true);
app.get(api + '/health', (_req, res) => answer(res, { ok: true, service: 'api' }));
app.get(api + '/ready', async (_req, res) => {
  const services = [
    process.env.PLANNING_URL ?? 'http://localhost:8116',
    process.env.ANALYTICS_URL ?? 'http://localhost:8117'
  ];
  const [database, redis, ...calculations] = await Promise.all([
    db.$queryRaw`SELECT 1`.then(() => true, () => false),
    redisReady(),
    ...services.map(url => fetch(url + '/health', { signal: AbortSignal.timeout(1200) })
      .then(response => { void response.body?.cancel().catch(() => undefined); return response.ok; }, () => false))
  ]);
  requireThat(database, 503, 'DATABASE_UNAVAILABLE', 'Database is not ready.');
  requireThat(redis && calculations.every(Boolean), 503, 'DEPENDENCIES_UNAVAILABLE', 'One or more services are not ready.');
  answer(res, { ok: true, database: 'ready' });
});
// Internal callers connect directly on the private network. Ignore forwarded headers here.
// Cap each peer before expensive work, including failed service-token checks. Retain a
// Redis-backed shared budget across replicas in addition to the local process limiter.
const internalRateWindowSeconds = 60;
const internalRateMax = 120;
const internalPeer = (req: Request) => ipKeyGenerator(req.socket.remoteAddress ?? 'unknown');
const internalLimiter = rateLimit({
  windowMs: internalRateWindowSeconds * 1000,
  limit: internalRateMax,
  keyGenerator: internalPeer,
  standardHeaders: false,
  legacyHeaders: false,
  handler: (_req, _res, next) => {
    const problem = new Problem(429, 'RATE_LIMITED', 'Too many requests. Try again later.');
    problem.retryAfter = internalRateWindowSeconds;
    next(problem);
  }
});
async function internalSharedLimit(req: Request, _res: Response, next: NextFunction) {
  try {
    await consume({ name: 'internal-ip', key: internalPeer(req), max: internalRateMax, windowSeconds: internalRateWindowSeconds });
    next();
  } catch (error) { next(error); }
}
app.get('/internal/metrics', internalLimiter, internalSharedLimit, async (req, res) => {
  requireThat(integrations.verifyCredential(process.env.SERVICE_TOKEN, req.get('x-service-token')), 401, 'AUTH_REQUIRED', 'Internal service credential required.');
  const jobs = await db.outbox.groupBy({ by:['status'], _count:true });
  const jobMetrics = ['PENDING', 'RETRY', 'FAILED', 'DONE'].map(status =>
    'supplysphere_outbox_jobs{status="' + status + '"} ' + (jobs.find(row => row.status === status)?._count ?? 0));
  const requests = Object.entries(counts).map(([code, total]) => 'supplysphere_requests_total{status="' + code + '"} ' + total);
  res.type('text/plain').send([...requests,...jobMetrics].join('\n') + '\n');
});
app.get('/internal/supplier-mock/:id', internalLimiter, internalSharedLimit, async (req, res) => {
  requireThat(integrations.verifyCredential(process.env.SERVICE_TOKEN, req.get('x-service-token')), 401, 'AUTH_REQUIRED', 'Internal service credential required.');
  const supplier = found(await db.supplier.findUnique({ where: { id: id.parse(req.params.id) }, select: { id: true, leadDays: true } }));
  res.json({ supplierId: supplier.id, leadDays: supplier.leadDays, mode: 'supplier-mock' });
});
describe('post', '/webhooks/supplier', 'Signed supplier event (X-Supplier-Id, X-Supplier-Timestamp, X-Supplier-Signature = HMAC-SHA256 of "timestamp.body" with the supplier key)',
  z.object({ id: z.uuid(), supplierId: z.string(), leadDays: z.number().int().min(0).max(365) }), false, false, true,
  ['X-Supplier-Id', 'X-Supplier-Timestamp', 'X-Supplier-Signature'].map(name => ({ in: 'header', name, required: true, schema: { type: 'string' } })));
app.post(api + '/webhooks/supplier', express.raw({ type: 'application/json', limit: '16kb' }), async (req, res) => {
  requireThat(Buffer.isBuffer(req.body), 400, 'BODY_REQUIRED', 'Send the signed JSON body.');
  answer(res, await integrations.supplierWebhook(req.body, req.get('x-supplier-id'), req.get('x-supplier-timestamp'), req.get('x-supplier-signature')));
});
app.use(express.json({ limit: '48kb' }));
describe('post', '/auth/login', 'Sign in with a business account', loginSchema, false, false, true);
app.post(api + '/auth/login', async (req, res) => answer(res, await login(req, res)));
for (const [route, summary, action] of [
  ['/auth/refresh', 'Rotate the refresh cookie and access token', refreshSession],
  ['/auth/logout', 'Revoke the session family and clear the cookie', logout]
] as const) {
  describe('post', route, summary, undefined, false, false, true);
  app.post(api + route, async (req, res) => answer(res, await action(req, res)));
}

get('/catalog', 'Get scoped warehouses, bins and item units', async ({ actor }) => {
  const warehouses = actor.role === 'SUPPLIER' ? [] : await db.warehouse.findMany({ where: warehouseScope(actor), include: { bins: { orderBy: { id: 'asc' } } }, orderBy: { id: 'asc' } });
  const items = actor.role === 'SUPPLIER' ? [] : await db.item.findMany({ include: { conversions: true }, orderBy: { id: 'asc' }, take: 100 });
  return { warehouses, items, plantId: actor.plantId, departmentId: actor.departmentId };
});
get('/items', 'List item codes and units', ({ actor, page: p }) => {
  allow(actor, 'PROCUREMENT', 'WAREHOUSE', 'PLANNER', 'QUALITY', 'FINANCE');
  const kind = z.enum(['RAW', 'FINISHED']).optional().parse(p.status);
  return db.item.findMany({ where: { kind }, ...readPage(p), include: { conversions: true }, orderBy: { id: 'asc' } });
}, true);
get('/suppliers', 'List scoped suppliers', ({ actor, page: p }) => {
  allow(actor, 'PROCUREMENT','FINANCE','SUPPLIER','WAREHOUSE');
  return db.supplier.findMany({ where: { plantId: actor.plantId, ...(actor.role === 'SUPPLIER' ? { id: actor.supplierId ?? '' } : {}) }, ...readPage(p), orderBy: { id: 'asc' } });
}, true);
post('/suppliers', 'Create or update a supplier', procurement.supplierInput, procurement.replaceSupplier);
// Deliberately outside the idempotent helper: the response carries a secret that must not be stored with replayable results.
// Every call rotates the key, so clients must not retry it blindly.
describe('post', '/suppliers/:id/webhook-key/rotate', 'Rotate a supplier webhook signing secret (shown once; not idempotent)', undefined);
app.post(api + '/suppliers/:id/webhook-key/rotate', async (req, res) => {
  const actor = await authenticate(req);
  await consume({ name: 'mutation', key: actor.id, max: Number(process.env.MUTATION_RATE_LIMIT ?? 240), windowSeconds: 60 });
  answer(res, await integrations.rotateWebhookKey(actor, id.parse(req.params.id)));
});
get('/purchase-orders', 'List purchase orders with receipt and line quantities', ({ actor, page: p }) => {
  allow(actor, 'PROCUREMENT','FINANCE','SUPPLIER','WAREHOUSE');
  return db.purchaseOrder.findMany({ where: { ...orderScope(actor), ...status(p) }, ...readPage(p), orderBy: newest, include: { lines: { include: { item: true } }, supplier: true } });
}, true);
post('/purchase-orders', 'Create a draft purchase order', procurement.orderInput, procurement.createOrder);
for (const action of ['approve','acknowledge'] as const) post('/purchase-orders/:id/' + action, action + ' purchase order', empty, (tx, actor, _input, id) => procurement.advanceOrder(tx, actor, id, action));
get('/receipts', 'List goods receipts and raw lots', ({ actor, page: p }) => {
  allow(actor, 'WAREHOUSE','PROCUREMENT','FINANCE');
  return db.receipt.findMany({ where: { order: orderScope(actor) }, ...readPage(p), orderBy: [{ receivedAt: 'desc' }, { id: 'desc' }], include: { lot: true, line: { include: { item: true } } } });
}, true);
post('/receipts', 'Record one delivered quantity and create a raw lot if accepted', procurement.receiptInput, procurement.receive);
get('/inventory', 'List warehouse lot balances', ({ actor, page: p }) => {
  allow(actor, 'WAREHOUSE','PLANNER','FINANCE','QUALITY');
  return db.lot.findMany({ where: { bin: { warehouse: warehouseScope(actor) } }, ...readPage(p), orderBy: newest, include: { item: true, bin: true, batch: { select: { id: true, status: true } } } });
}, true);
get('/ledger', 'List immutable stock and reservation movements', ({ actor, page: p }) => {
  allow(actor, 'WAREHOUSE','FINANCE','PLANNER');
  return db.ledger.findMany({ where: { lot: { bin: { warehouse: warehouseScope(actor) } } }, ...readPage(p), orderBy: newest });
}, true);
get('/inventory/reconciliation', 'Find lot balances that disagree with movements', ({ actor }) => procurement.reconciliation(actor));
post('/inventory/adjustments', 'Adjust raw stock with an audit reason', procurement.adjustmentInput, procurement.adjust);
get('/boms', 'List immutable BOM revisions', ({ actor, page: p }) => {
  allow(actor, 'PLANNER','FINANCE');
  return db.bomVersion.findMany({ where: { plantId: actor.plantId, departmentId: actor.departmentId }, ...readPage(p), orderBy: newest, include: { item: true, lines: { include: { item: true } } } });
}, true);
post('/boms', 'Create a BOM revision with converted component quantities', production.bomInput, production.createBom);
get('/work-orders', 'List scoped production work orders', ({ actor, page: p }) => {
  allow(actor, 'PLANNER','WAREHOUSE','FINANCE','QUALITY');
  return db.workOrder.findMany({ where: { ...workScope(actor), ...status(p) }, ...readPage(p), orderBy: newest, include: { bom: { include: { item: true, lines: { include: { item: true } } } }, batch: true, reservations: true } });
}, true);
post('/work-orders', 'Create a work order tied to one BOM revision', production.workInput, production.createWork);
for (const action of ['reserve','release','cancel'] as const) post('/work-orders/:id/' + action, action + ' work order materials', empty, (tx, actor, _input, id) => production.progressWork(tx, actor, id, action));
post('/work-orders/:id/consume', 'Issue reserved materials, optionally with actual quantities; unused reservation is returned to stock', production.consumeInput, (tx, actor, input, id) => production.progressWork(tx, actor, id, 'consume', input));
post('/work-orders/:id/output', 'Receive a finished batch into quality hold', production.outputInput, (tx, actor, input, id) => production.receiveOutput(tx, actor, id, input));
post('/work-orders/:id/downtime', 'Record production downtime with a reason', production.downtimeInput, (tx, actor, input, id) => production.recordDowntime(tx, actor, id, input));
get('/batches', 'List batches with quality and dispatch state', ({ actor, page: p }) => {
  allow(actor, 'PLANNER','WAREHOUSE','FINANCE','QUALITY');
  return db.batch.findMany({ where: { order: workScope(actor), ...status(p) }, ...readPage(p), orderBy: newest, include: { order: { include: { bom: { include: { item: true } } } }, inspections: { take: 3, orderBy: { sequence: 'desc' } }, shipment: true, lot: true } });
}, true);
get('/batches/:id/trace', 'Trace batch to work order, input lots, receipts, inspection, and dispatch', async ({ req, actor }) => {
  allow(actor, 'PLANNER','WAREHOUSE','FINANCE','QUALITY');
  const {offset,limit} = page.omit({status:true}).parse(req.query);
  const take = limit + 1;
  const batch = found(await db.batch.findFirst({ where: { id: id.parse(req.params.id), order: workScope(actor) }, include: {
    inspections: { skip:offset,take,orderBy: { sequence:'desc' } }, shipment: true, lot: true,
    order: { include: { bom: true, reservations: { where: { status:'CONSUMED' }, skip:offset,take,orderBy:{lotId:'asc'},
      include: { lot: { include: { receipt: { include: { order: { select: { id:true,supplierId:true } } } } } } } } } }
  } }));
  return { ...batch, inspections:batch.inspections.slice(0,limit),
    order:{ ...batch.order, reservations:batch.order.reservations.slice(0,limit) },
    tracePage:{offset,limit,hasMore:batch.inspections.length>limit || batch.order.reservations.length>limit}
  };
}, false, [
  {in:'query',name:'offset',schema:{type:'integer',minimum:0,maximum:100000,default:0}},
  {in:'query',name:'limit',schema:{type:'integer',minimum:1,maximum:100,default:40}}
]);
post('/batches/:id/inspections', 'Record a passing or failed inspection', production.inspectionInput, (tx, actor, input, id) => production.inspect(tx, actor, id, input));
for (const action of ['hold','release'] as const) post('/batches/:id/' + action, action + ' batch quality disposition', production.noteInput, (tx, actor, input, id) => production.disposition(tx, actor, id, action, input.reason));
post('/batches/:id/dispatch', 'Dispatch a quality-released batch', production.dispatchInput, (tx, actor, input, id) => production.dispatch(tx, actor, id, input.destination));

describe('post', '/planning', 'Calculate MRP, reorder, forecast and capacity', reports.planInput);
app.post(api + '/planning', async (req, res) => answer(res, await reports.planning(await authenticate(req), reports.planInput.parse(req.body), res.locals.requestId)));
get('/analytics', 'Collect five operations metrics from FastAPI for an optional from/to window', ({ actor, req, requestId }) => reports.analytics(actor, requestId, reports.analyticsQuery.parse(req.query)));
(openapi.paths['/analytics'].get as { parameters: object[] }).parameters.push(...['from', 'to'].map(name => ({ in: 'query', name, schema: { type: 'string', format: 'date-time' } })));
post('/integrations/suppliers/import', 'Validate and import CSV or EDI supplier data', integrations.importInput, integrations.importSuppliers);
get('/integrations/suppliers/export', 'Export suppliers as CSV or EDI', ({ actor, req }) => integrations.exportSuppliers(actor, integrations.exportInput.parse(req.query).format));
get('/integrations/supplier-mock/:id', 'Fetch lead time from the authenticated supplier mock', ({ actor, req, requestId }) => integrations.mockSupplier(actor, id.parse(req.params.id), requestId));
get('/integrations/scan', 'Resolve a barcode or QR lot identifier', ({ actor, req }) => integrations.lookup(actor, integrations.lookupInput.parse(req.query)));
get('/integrations/shipping-sandbox/:id', 'Read a tracker from the shipping test provider', ({ actor, req }) => integrations.shippingSandbox(actor, id.parse(req.params.id)));
get('/jobs', 'List scoped background processing events', async ({ actor, page: p }) => {
  allow(actor, 'FINANCE');
  return db.$queryRaw`SELECT e.* FROM "Outbox" e WHERE (${p.status ?? ''}='' OR e.status=${p.status ?? ''})
    AND ((e.kind='receipt-recorded' AND EXISTS(SELECT FROM "Receipt" r JOIN "PurchaseOrder" po ON po.id=r."orderId" WHERE r.id=e.ref AND po."warehouseId"=ANY(${actor.warehouseIds}::text[]) AND po."departmentId"=${actor.departmentId}))
    OR (e.kind='work-released' AND EXISTS(SELECT FROM "WorkOrder" w WHERE w.id=e.ref AND w."warehouseId"=ANY(${actor.warehouseIds}::text[]) AND w."departmentId"=${actor.departmentId}))
    OR (e.kind='shipment-recorded' AND EXISTS(SELECT FROM "Shipment" s JOIN "Batch" b ON b.id=s."batchId" JOIN "WorkOrder" w ON w.id=b."orderId" WHERE s.id=e.ref AND w."warehouseId"=ANY(${actor.warehouseIds}::text[]) AND w."departmentId"=${actor.departmentId})))
    ORDER BY e."createdAt" DESC,e.id DESC LIMIT ${p.limit} OFFSET ${p.offset}`;
}, true);
post('/jobs/:id/retry', 'Retry a failed event within scope', empty, (tx, actor, _input, id) => integrations.retryJob(tx, actor, id));

app.get(api + '/openapi.json', (_req, res) => res.json(openapi));
if (process.env.ENABLE_DOCS !== 'false') {
  // Swagger UI needs inline script and style, so it gets its own narrow policy instead of dropping the CSP.
  const docsPolicy = { contentSecurityPolicy: { directives: { defaultSrc: ["'self'"], scriptSrc: ["'self'", "'unsafe-inline'"], styleSrc: ["'self'", "'unsafe-inline'"], imgSrc: ["'self'", 'data:'], connectSrc: ["'self'"], frameAncestors: ["'none'"], objectSrc: ["'none'"], baseUri: ["'self'"] } } };
  app.use(api + '/docs', helmet(docsPolicy), swaggerUi.serve, swaggerUi.setup(openapi));
}
app.use((_req, _res, next) => next(new Problem(404, 'NOT_FOUND', 'Unknown route.')));
app.use((error: unknown, _req: Request, res: Response, next: NextFunction) => {
  if (res.headersSent) return next(error);
  let result = error;
  if (error instanceof z.ZodError) {
    return res.status(422).json({ error: { code: 'VALIDATION_ERROR', message: 'Check the submitted values.', requestId: res.locals.requestId, details: error.issues.map(issue => ({ field: issue.path.join('.'), message: issue.message })) } });
  }
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (['P2002','P2003','P2004','P2028','P2034'].includes(error.code)) result = new Problem(409, 'DATA_CONFLICT', 'The change conflicts with existing records or a concurrent transaction.');
    if (error.code === 'P2025') result = new Problem(404,'NOT_FOUND','Record not found.');
  }
  if (error && typeof error === 'object' && 'type' in error && error.type === 'entity.parse.failed') result = new Problem(400,'INVALID_JSON','Request body must be valid JSON.');
  if (error && typeof error === 'object' && 'type' in error && error.type === 'entity.too.large') result = new Problem(413,'PAYLOAD_LIMIT','Request body exceeds the size limit.');
  if (!(result instanceof Problem)) {
    console.error(JSON.stringify({ event: 'unexpected_error', requestId: res.locals.requestId, type: (error as Error)?.name, code: error instanceof Prisma.PrismaClientKnownRequestError ? error.code : undefined }));
    result = new Problem(500, 'INTERNAL_ERROR', 'The service could not complete this request.');
  }
  const issue = result as Problem;
  if (issue.retryAfter) res.set('Retry-After', String(issue.retryAfter));
  res.status(issue.status).json({ error: { code: issue.code, message: issue.message, requestId: res.locals.requestId } });
});
export { app, openapi };
