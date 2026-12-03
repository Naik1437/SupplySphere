import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { describe, expect, it, vi } from 'vitest';
import { createShutdown } from '../../api/lifecycle';

describe('graceful shutdown', () => {
  it('lets an in-flight request finish before closing dependencies and exiting 0', async () => {
    const order: string[] = [];
    const server = createServer((_req, res) => setTimeout(() => { order.push('response'); res.end('done'); }, 300));
    await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
    const url = 'http://127.0.0.1:' + (server.address() as AddressInfo).port;
    const inflight = fetch(url).then(r => r.text());
    await new Promise(resolve => setTimeout(resolve, 50));
    const exit = vi.fn((code: number) => { order.push('exit:' + code); });
    const shutdown = createShutdown({ server, closers: [async () => { order.push('closer'); }], exit, log: () => {}, timeoutMs: 5000 });
    const first = shutdown('SIGTERM');
    expect(shutdown('SIGTERM')).toBe(first);
    expect(await inflight).toBe('done');
    await first;
    expect(order).toEqual(['response', 'closer', 'exit:0']);
    expect(exit).toHaveBeenCalledTimes(1);
    await expect(fetch(url)).rejects.toThrow();
  });
  it('forces exit 1 when a closer hangs past the deadline', async () => {
    const exit = vi.fn();
    const events: string[] = [];
    const shutdown = createShutdown({ closers: [() => new Promise(() => {})], exit, timeoutMs: 40, log: e => events.push((e as { event: string }).event) });
    void shutdown('SIGTERM');
    await vi.waitFor(() => expect(exit).toHaveBeenCalledWith(1), { timeout: 1000 });
    expect(events).toContain('shutdown_forced');
  });
  it('exits 1 when a closer throws', async () => {
    const exit = vi.fn();
    await createShutdown({ closers: [async () => { throw new Error('boom'); }], exit, log: () => {} })('SIGINT');
    expect(exit).toHaveBeenCalledWith(1);
  });
});
