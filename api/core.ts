import { createHash } from 'node:crypto';
import { Prisma, PrismaClient, Role, type User } from '@prisma/client';
import { z } from 'zod';

export const db = new PrismaClient({ log: [{ emit: 'event', level: 'query' }] });
/** Statement counter used by tests to prove list endpoints do not issue per-row queries. */
export const queryStats = { count: 0 };
db.$on('query', () => { queryStats.count++; });
export type Tx = Prisma.TransactionClient;
export type Actor = Omit<User, 'passwordHash'>;
export class Problem extends Error {
  retryAfter?: number;
  constructor(public status: number, public code: string, message: string) { super(message); }
}
export function requireThat(condition: unknown, status: number, code: string, message: string): asserts condition {
  if (!condition) throw new Problem(status, code, message);
}
export function allow(actor: Actor, ...roles: Role[]) {
  requireThat(roles.includes(actor.role), 403, 'FORBIDDEN', 'This action is unavailable to your role.');
}
export function found<T>(value: T | null | undefined): T {
  requireThat(value != null, 404, 'NOT_FOUND', 'Record not found in your scope.');
  return value;
}
export const id = z.string().trim().min(1).max(100);
export const qty = z.number().int().positive().max(1_000_000);
export const text = (limit = 160) => z.string().trim().min(1).max(limit);
export const page = z.object({
  offset: z.coerce.number().int().min(0).max(100000).default(0),
  limit: z.coerce.number().int().min(1).max(100).default(40),
  status: z.string().max(40).optional()
}).strict();
export const departmentScope = (actor: Actor) =>
  actor.role === 'SUPPLIER' ? {} : { departmentId: actor.departmentId };
export const warehouseScope = (actor: Actor) => ({ id: { in: actor.warehouseIds }, plantId: actor.plantId });
export const orderScope = (actor: Actor) => ({
  warehouse: warehouseScope(actor), ...departmentScope(actor),
  ...(actor.role === 'SUPPLIER' ? { supplierId: actor.supplierId ?? '' } : {})
});
export const workScope = (actor: Actor) => ({ warehouse: warehouseScope(actor), departmentId: actor.departmentId });
export const hash = (value: string) => createHash('sha256').update(value).digest('hex');
function canonical(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(canonical);
  if (value !== null && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).sort(([a], [b]) => a.localeCompare(b)).map(([k, v]) => [k, canonical(v)]));
  }
  return value;
}
export async function operation<T>(actor: Actor, key: unknown, action: string, payload: unknown, run: (tx: Tx) => Promise<T>) {
  const token = z.string().uuid().parse(key);
  const operationId = actor.id + '.' + token;
  const fingerprint = hash(JSON.stringify(canonical({ action, payload })));
  return db.$transaction(async tx => {
    await tx.$executeRaw`INSERT INTO "Operation" ("key","fingerprint") VALUES (${operationId},${fingerprint}) ON CONFLICT DO NOTHING`;
    const existing = await tx.operation.findUniqueOrThrow({ where: { key: operationId } });
    requireThat(existing.fingerprint === fingerprint, 409, 'IDEMPOTENCY_MISMATCH', 'This request key already belongs to a different action or payload.');
    if (existing.result !== null) return existing.result as T;
    const result = await run(tx);
    await tx.operation.update({ where: { key: operationId }, data: { result: JSON.parse(JSON.stringify(result)) } });
    return result;
  }, { timeout: 15000 });
}
export async function audit(tx: Tx, actor: Actor, action: string, target: string, details: Prisma.InputJsonValue = {}) {
  await tx.audit.create({ data: { actorId: actor.id, action, target, details } });
}
