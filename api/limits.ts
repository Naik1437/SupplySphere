import Redis from 'ioredis';
import { Problem } from './core';
import { redisKey, redisNamespace } from './redis-namespace';

/** Fixed-window counter store. Redis is shared by all API replicas; memory is the degraded fallback. */
export interface CounterStore {
  increment(key: string, windowSeconds: number): Promise<number>;
  read(key: string): Promise<number>;
  clear(key: string): Promise<void>;
}

export class MemoryStore implements CounterStore {
  private entries = new Map<string, { count: number; until: number }>();
  constructor(private now: () => number = Date.now) {}
  private sweep() {
    if (this.entries.size < 5000) return;
    const t = this.now();
    for (const [key, entry] of this.entries) if (entry.until <= t) this.entries.delete(key);
  }
  async increment(key: string, windowSeconds: number) {
    this.sweep();
    const t = this.now();
    const current = this.entries.get(key);
    if (!current || current.until <= t) { this.entries.set(key, { count: 1, until: t + windowSeconds * 1000 }); return 1; }
    return ++current.count;
  }
  async read(key: string) {
    const entry = this.entries.get(key);
    return entry && entry.until > this.now() ? entry.count : 0;
  }
  async clear(key: string) { this.entries.delete(key); }
}

export class RedisStore implements CounterStore {
  constructor(private redis: Redis, private namespace = redisNamespace()) {}
  async increment(key: string, windowSeconds: number) {
    key = redisKey(key, this.namespace);
    const count = await this.redis.incr(key);
    if (count === 1) await this.redis.expire(key, windowSeconds);
    return count;
  }
  async read(key: string) { return Number(await this.redis.get(redisKey(key, this.namespace))) || 0; }
  async clear(key: string) { await this.redis.del(redisKey(key, this.namespace)); }
}

/** Uses the primary store and degrades to memory (logging once per outage) when it fails. */
export class ResilientStore implements CounterStore {
  private degraded = false;
  constructor(private primary: CounterStore, private fallback: CounterStore = new MemoryStore()) {}
  private async run<T>(action: (store: CounterStore) => Promise<T>) {
    try {
      const value = await action(this.primary);
      this.degraded = false;
      return value;
    } catch {
      if (!this.degraded) console.error(JSON.stringify({ event: 'limiter_degraded', store: 'memory' }));
      this.degraded = true;
      return action(this.fallback);
    }
  }
  increment(key: string, windowSeconds: number) { return this.run(s => s.increment(key, windowSeconds)); }
  read(key: string) { return this.run(s => s.read(key)); }
  clear(key: string) { return this.run(s => s.clear(key)); }
}

let connection: Redis | undefined;
let store: CounterStore | undefined;
/** Connects on first use, so importing this module (seed script, unit tests, tooling) never opens a socket. */
function activeStore(): CounterStore {
  if (store) return store;
  if (!process.env.REDIS_URL || process.env.LIMITER_STORE === 'memory') return (store = new MemoryStore());
  connection = new Redis(process.env.REDIS_URL, { maxRetriesPerRequest: 1, enableOfflineQueue: false, connectTimeout: 1000, commandTimeout: 1000 });
  connection.on('error', () => {});
  return (store = new ResilientStore(new RedisStore(connection)));
}
export const limiterStore: CounterStore = {
  increment: (key, windowSeconds) => activeStore().increment(key, windowSeconds),
  read: key => activeStore().read(key),
  clear: key => activeStore().clear(key)
};
export async function redisReady() {
  activeStore();
  if (!connection) return process.env.REDIS_URL === undefined || process.env.LIMITER_STORE === 'memory';
  return await connection.ping().then(value => value === 'PONG', () => false);
}
export async function closeLimiter() { await connection?.quit().catch(() => connection?.disconnect()); }

export type Rule = { name: string; key: string; max: number; windowSeconds: number };
const tooMany = (windowSeconds: number, message: string) => {
  const problem = new Problem(429, 'RATE_LIMITED', message);
  problem.retryAfter = windowSeconds;
  return problem;
};

/** Counts every call and rejects once the window's budget is spent. */
export async function consume(rule: Rule, store: CounterStore = limiterStore) {
  const used = await store.increment('rl:' + rule.name + ':' + rule.key, rule.windowSeconds);
  if (used > rule.max) throw tooMany(rule.windowSeconds, 'Too many requests. Try again later.');
}

/** Rejects early when failures already reached the budget, without counting the check itself. */
export async function assertNotLocked(rules: Rule[], store: CounterStore = limiterStore) {
  for (const rule of rules) {
    if (await store.read('fail:' + rule.name + ':' + rule.key) >= rule.max) throw tooMany(rule.windowSeconds, 'Too many failed attempts. Try again later.');
  }
}
export async function recordFailure(rules: Rule[], store: CounterStore = limiterStore) {
  for (const rule of rules) await store.increment('fail:' + rule.name + ':' + rule.key, rule.windowSeconds);
}
export async function clearFailures(rules: Rule[], store: CounterStore = limiterStore) {
  for (const rule of rules) await store.clear('fail:' + rule.name + ':' + rule.key);
}

/** Failure budgets: per source address, per account from one address, and per account overall. */
export function loginRules(ip: string, email: string): Rule[] {
  return [
    { name: 'login-ip', key: ip, max: 30, windowSeconds: 900 },
    { name: 'login-account-ip', key: email + '|' + ip, max: 5, windowSeconds: 900 },
    { name: 'login-account', key: email, max: 20, windowSeconds: 900 }
  ];
}
