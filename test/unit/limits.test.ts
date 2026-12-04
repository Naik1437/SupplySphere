import { describe, expect, it, vi } from 'vitest';
import type Redis from 'ioredis';
import { bullPrefix, redisKey, redisNamespace } from '../../api/redis-namespace';
import { assertNotLocked, clearFailures, consume, loginRules, MemoryStore, recordFailure, RedisStore, ResilientStore, type CounterStore } from '../../api/limits';

describe('fixed-window counters', () => {
  it('counts within a window and starts a new one after it expires', async () => {
    let now = 1_000_000;
    const store = new MemoryStore(() => now);
    expect(await store.increment('k', 60)).toBe(1);
    expect(await store.increment('k', 60)).toBe(2);
    now += 59_000;
    expect(await store.read('k')).toBe(2);
    now += 2_000;
    expect(await store.read('k')).toBe(0);
    expect(await store.increment('k', 60)).toBe(1);
  });
  it('rejects the call that exceeds the budget with 429 and Retry-After', async () => {
    const store = new MemoryStore();
    const rule = { name: 't', key: 'a', max: 2, windowSeconds: 30 };
    await consume(rule, store);
    await consume(rule, store);
    await expect(consume(rule, store)).rejects.toMatchObject({ status: 429, code: 'RATE_LIMITED', retryAfter: 30 });
    await expect(consume({ ...rule, key: 'b' }, store)).resolves.toBeUndefined();
  });
});
describe('login lockout rules', () => {
  it('locks one account from one address without locking the same account elsewhere', async () => {
    const store = new MemoryStore();
    const here = loginRules('203.0.113.1', 'user@example.test');
    for (let i = 0; i < 5; i++) { await assertNotLocked(here, store); await recordFailure(here, store); }
    await expect(assertNotLocked(here, store)).rejects.toMatchObject({ status: 429 });
    await expect(assertNotLocked(loginRules('203.0.113.2', 'user@example.test'), store)).resolves.toBeUndefined();
    await expect(assertNotLocked(loginRules('203.0.113.1', 'other@example.test'), store)).resolves.toBeUndefined();
  });
  it('locks an account that is attacked from many addresses', async () => {
    const store = new MemoryStore();
    for (let i = 0; i < 20; i++) await recordFailure(loginRules('198.51.100.' + i, 'victim@example.test'), store);
    await expect(assertNotLocked(loginRules('192.0.2.1', 'victim@example.test'), store)).rejects.toMatchObject({ status: 429 });
  });
  it('locks a source address that sprays many accounts', async () => {
    const store = new MemoryStore();
    for (let i = 0; i < 30; i++) await recordFailure(loginRules('203.0.113.9', 'u' + i + '@example.test'), store);
    await expect(assertNotLocked(loginRules('203.0.113.9', 'fresh@example.test'), store)).rejects.toMatchObject({ status: 429 });
  });
  it('a successful sign-in clears account counters', async () => {
    const store = new MemoryStore();
    const rules = loginRules('203.0.113.1', 'user@example.test');
    for (let i = 0; i < 4; i++) await recordFailure(rules, store);
    await clearFailures(rules.slice(1), store);
    await expect(assertNotLocked(rules, store)).resolves.toBeUndefined();
    expect(await store.read('fail:login-account-ip:user@example.test|203.0.113.1')).toBe(0);
  });
});
describe('resilient store', () => {
  it('falls back to memory when the primary store fails and logs once', async () => {
    const broken: CounterStore = { increment: vi.fn().mockRejectedValue(new Error('down')), read: vi.fn().mockRejectedValue(new Error('down')), clear: vi.fn().mockRejectedValue(new Error('down')) };
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const store = new ResilientStore(broken);
    expect(await store.increment('k', 60)).toBe(1);
    expect(await store.increment('k', 60)).toBe(2);
    expect(log).toHaveBeenCalledTimes(1);
    log.mockRestore();
  });
});

describe('shared Redis namespace', () => {
  it('isolates the rate-limit keys and both BullMQ endpoints', async () => {
    const client = { incr: vi.fn().mockResolvedValue(1), expire: vi.fn().mockResolvedValue(1), get: vi.fn().mockResolvedValue('1'), del: vi.fn().mockResolvedValue(1) };
    const store = new RedisStore(client as unknown as Redis, 'supplysphere-demo');
    await store.increment('rl:login:x', 30);
    await store.read('fail:login:y');
    await store.clear('fail:login:y');
    expect(client.incr).toHaveBeenCalledWith('supplysphere-demo:rl:login:x');
    expect(client.expire).toHaveBeenCalledWith('supplysphere-demo:rl:login:x', 30);
    expect(client.get).toHaveBeenCalledWith('supplysphere-demo:fail:login:y');
    expect(client.del).toHaveBeenCalledWith('supplysphere-demo:fail:login:y');
    expect(bullPrefix('supplysphere-demo')).toBe('supplysphere-demo:bull');
  });
  it('rejects glob injection, delimiter injection, whitespace and unsafe names', () => {
    for (const bad of ['*', 'foo:*', 'foo bar', 'Foo', 'a', 'a'.repeat(49)]) expect(() => redisNamespace(bad)).toThrow('Invalid REDIS_NAMESPACE');
    expect(redisNamespace('')).toBeUndefined();
    expect(redisNamespace('supplysphere-demo')).toBe('supplysphere-demo');
    expect(redisKey('rl:example', '')).toBe('rl:example');
    expect(bullPrefix('')).toBe('bull');
  });
});
