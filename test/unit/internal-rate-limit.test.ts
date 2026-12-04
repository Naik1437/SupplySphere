import { randomUUID } from 'node:crypto';
import { afterEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { app } from '../../api/app';
import { db } from '../../api/core';

// Exercise the real Express middleware without a database: only the database reads are mocked.
const priorTrustProxy = app.get('trust proxy');
afterEach(() => { app.set('trust proxy', priorTrustProxy); vi.restoreAllMocks(); vi.unstubAllEnvs(); });
describe('private internal endpoint protection', () => {
  it('preserves service authentication, counts requests across both routes, and rejects excess work despite spoofed forwarding headers', async () => {
    const serviceToken = randomUUID() + randomUUID();
    vi.stubEnv('SERVICE_TOKEN', serviceToken);
    app.set('trust proxy', 1);
    vi.spyOn(console, 'log').mockImplementation(() => {});
    const metrics = vi.spyOn(db.outbox, 'groupBy').mockResolvedValue([]);
    const supplier = vi.spyOn(db.supplier, 'findUnique').mockResolvedValue(null);
    const client = request(app);
    const valid = await client.get('/internal/metrics').set('x-service-token', serviceToken);
    expect(valid.status).toBe(200);
    expect(valid.text).toContain('supplysphere_outbox_jobs');
    expect(metrics).toHaveBeenCalledTimes(1);
    const unauthorized = await client.get('/internal/supplier-mock/test');
    expect(unauthorized.status).toBe(401);
    expect(supplier).not.toHaveBeenCalled();
    // A valid service token reaches the supplier query (the requested row is absent).
    expect((await client.get('/internal/supplier-mock/test').set('x-service-token', serviceToken)).status).toBe(404);
    expect(supplier).toHaveBeenCalledTimes(1);
    // Different spoofed addresses and both endpoints must consume the same peer's budget.
    for (let i = 0; i < 117; i++) {
      const path = i % 2 ? '/internal/metrics' : '/internal/supplier-mock/test';
      const result = await client.get(path).set('X-Forwarded-For', '198.51.100.' + (i + 1));
      expect(result.status).toBe(401);
    }
    for (const path of ['/internal/metrics', '/internal/supplier-mock/test']) {
      const blocked = await client.get(path).set('x-service-token', serviceToken).set('X-Forwarded-For', '203.0.113.250');
      expect(blocked.status).toBe(429);
      expect(blocked.body.error).toMatchObject({ code: 'RATE_LIMITED', requestId: expect.any(String) });
      expect(blocked.get('Retry-After')).toBe('60');
    }
    expect(metrics).toHaveBeenCalledTimes(1);
    expect(supplier).toHaveBeenCalledTimes(1);
    expect((await client.get('/api/v1/health')).status).toBe(200);
  });
});
