import { randomBytes, randomUUID, scryptSync, timingSafeEqual } from 'node:crypto';
import type { Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { db, hash, requireThat } from './core';
import { assertNotLocked, clearFailures, loginRules, recordFailure } from './limits';

const refreshMillis = 7 * 86400_000;
const cookie = { httpOnly: true, secure: process.env.SECURE_COOKIES === 'true', sameSite: 'strict' as const, path: '/api/v1/auth' };
function secret() {
  const key = process.env.JWT_SECRET;
  if (!key || key.length < 32) throw new Error('JWT_SECRET must be at least 32 characters');
  return key;
}
export function passwordHash(password: string) {
  const salt = randomBytes(16).toString('hex');
  return salt + ':' + scryptSync(password, salt, 64).toString('hex');
}
const dummy = passwordHash('not-a-user-password');
function matches(password: string, stored: string) {
  const [salt, digest] = stored.split(':');
  return timingSafeEqual(scryptSync(password, salt, 64), Buffer.from(digest, 'hex'));
}
const loginSchema = z.object({ email: z.email().max(180), password: z.string().min(8).max(128) }).strict();
export { loginSchema };
function token() { return randomBytes(32).toString('base64url'); }
function present(user: { id: string; name: string; role: string; email: string }, family: string, refresh: string, res: Response) {
  const accessToken = jwt.sign({ sid: family }, secret(), { subject: user.id, expiresIn: '10m', issuer: 'supplysphere', audience: 'operations', algorithm: 'HS256' });
  res.cookie('ss_refresh', refresh, { ...cookie, maxAge: refreshMillis });
  return { accessToken, user: { id: user.id, name: user.name, role: user.role, email: user.email } };
}
export async function login(req: Request, res: Response) {
  const input = loginSchema.parse(req.body);
  const email = input.email.toLowerCase();
  const rules = loginRules(req.ip ?? 'unknown', email);
  await assertNotLocked(rules);
  const user = await db.user.findUnique({ where: { email } });
  const valid = matches(input.password, user?.passwordHash ?? dummy);
  if (!(valid && user)) await recordFailure(rules);
  requireThat(valid && user, 401, 'INVALID_LOGIN', 'Email or password is incorrect.');
  await clearFailures(rules.slice(1));
  const family = randomUUID();
  const refresh = token();
  await db.session.create({ data: { userId: user.id, family, tokenHash: hash(refresh), expires: new Date(Date.now() + refreshMillis) } });
  return present(user, family, refresh, res);
}
export async function refreshSession(req: Request, res: Response) {
  const previous = req.cookies.ss_refresh;
  requireThat(typeof previous === 'string' && previous.length === 43, 401, 'SESSION_REQUIRED', 'Sign in to continue.');
  const refresh = token();
  const result = await db.$transaction(async tx => {
    const digest = hash(previous);
    const rows = await tx.$queryRaw<{family:string}[]>`SELECT "family" FROM "Session" WHERE "tokenHash" = ${digest}`;
    if (!rows.length) return null;
    await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtextextended(${rows[0].family}, 0))::text`;
    const old = await tx.session.findUnique({ where: { tokenHash: digest }, include: { user: true } });
    if (!old || old.revoked || old.expires <= new Date()) return null;
    if (old.used) {
      await tx.session.updateMany({ where: { family: old.family }, data: { revoked: true } });
      return null;
    }
    await tx.session.update({ where: { id: old.id }, data: { used: true } });
    await tx.session.create({ data: { family: old.family, userId: old.userId, expires: old.expires, tokenHash: hash(refresh) } });
    return old;
  });
  requireThat(result, 401, 'SESSION_EXPIRED', 'Session expired. Sign in again.');
  return present(result.user, result.family, refresh, res);
}
export async function logout(req: Request, res: Response) {
  const refresh = req.cookies.ss_refresh;
  if (typeof refresh === 'string' && refresh.length === 43) {
    await db.$transaction(async tx => {
      const session = await tx.session.findUnique({ where: { tokenHash: hash(refresh) } });
      if (!session) return;
      await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtextextended(${session.family}, 0))::text`;
      await tx.session.updateMany({ where: { family: session.family }, data: { revoked: true } });
    });
  }
  res.clearCookie('ss_refresh', cookie);
  return { signedOut: true };
}
export async function authenticate(req: Request) {
  const header = req.get('authorization');
  requireThat(header?.startsWith('Bearer '), 401, 'AUTH_REQUIRED', 'Sign in to continue.');
  let claims: jwt.JwtPayload | string | undefined;
  try { claims = jwt.verify(header!.slice(7), secret(), { issuer: 'supplysphere', audience: 'operations', algorithms: ['HS256'] }); } catch {}
  requireThat(claims && typeof claims === 'object' && typeof claims.sub === 'string' && typeof claims.sid === 'string', 401, 'INVALID_TOKEN', 'Access token expired or invalid.');
  const session = await db.session.findFirst({ where: { family: claims.sid, userId: claims.sub, used: false, revoked: false, expires: { gt: new Date() } }, include: { user: true } });
  requireThat(session, 401, 'SESSION_REVOKED', 'Sign in to continue.');
  const { passwordHash: _passwordHash, ...actor } = session.user;
  return actor;
}
