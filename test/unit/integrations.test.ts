import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { callProvider, createShippingTestTracker, fetchShippingTestTracker, fetchShippoTestTracker, parseSuppliers, shippingSandbox, signatureMatches, signSupplierEvent, supplierWebhookKey, verifyCredential } from '../../api/integrations';

const master = 'm'.repeat(40);
const json = (body: unknown, status = 200, headers: Record<string, string> = {}) => new Response(JSON.stringify(body), { status, headers });
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllEnvs(); });

describe('supplier webhook signing', () => {
  it('derives a distinct secret per supplier and per key version', () => {
    const a = supplierWebhookKey('NORTHSTAR', 1, master);
    expect(a).toMatch(/^[a-f0-9]{64}$/);
    expect(a).toBe(supplierWebhookKey('NORTHSTAR', 1, master));
    expect(a).not.toBe(supplierWebhookKey('MERIDIAN', 1, master));
    expect(a).not.toBe(supplierWebhookKey('NORTHSTAR', 2, master));
    expect(a).not.toBe(supplierWebhookKey('NORTHSTAR', 1, 'n'.repeat(40)));
  });
  it('refuses to derive keys without a strong platform secret', () => {
    expect(() => supplierWebhookKey('NORTHSTAR', 1, 'short')).toThrowError(expect.objectContaining({ status: 503 }));
  });
  it('accepts only the exact signature over timestamp and raw body', () => {
    const key = supplierWebhookKey('NORTHSTAR', 1, master);
    const body = Buffer.from('{"id":"x"}');
    const signature = signSupplierEvent(key, '1700000000', body);
    expect(signatureMatches(key, '1700000000', body, signature)).toBe(true);
    expect(signatureMatches(key, '1700000001', body, signature)).toBe(false);
    expect(signatureMatches(key, '1700000000', Buffer.from('{"id":"y"}'), signature)).toBe(false);
    expect(signatureMatches(supplierWebhookKey('MERIDIAN', 1, master), '1700000000', body, signature)).toBe(false);
    for (const bad of ['', 'zz', signature.slice(1), signature.toUpperCase(), signature + '0']) expect(signatureMatches(key, '1700000000', body, bad)).toBe(false);
  });
});
describe('service credentials', () => {
  it('compares in constant time and requires long secrets', () => {
    const secret = 's'.repeat(32);
    expect(verifyCredential(secret, secret)).toBe(true);
    expect(verifyCredential(secret, 'x'.repeat(32))).toBe(false);
    expect(verifyCredential(secret, undefined)).toBe(false);
    expect(verifyCredential('short', 'short')).toBe(false);
    expect(verifyCredential(undefined, 'anything')).toBe(false);
  });
});
describe('supplier exchange parsing', () => {
  it('parses CSV and EDI segments to the same records', () => {
    const csv = parseSuppliers({ format: 'csv', content: 'id,name,leadDays\nS-1,"Acme, Inc",5' });
    const edi = parseSuppliers({ format: 'edi', content: 'SUP|S-1|Acme, Inc|5' });
    expect(csv).toEqual(edi);
    expect(csv).toEqual([{ id: 'S-1', name: 'Acme, Inc', leadDays: 5 }]);
  });
  it.each([
    ['wrong header', 'csv', 'id,name\nS-1,A'],
    ['spreadsheet formula name', 'csv', 'id,name,leadDays\nS-1,=cmd|x,5'],
    ['negative lead time', 'csv', 'id,name,leadDays\nS-1,Acme,-2'],
    ['duplicate ids', 'csv', 'id,name,leadDays\nS-1,A,1\nS-1,B,2'],
    ['bad segment', 'edi', 'XXX|S-1|Acme|5'],
    ['lowercase id', 'edi', 'SUP|s-1|Acme|5']
  ] as const)('rejects %s with a validation error', (_name, format, content) => {
    expect(() => parseSuppliers({ format, content })).toThrow();
  });
});
describe('provider calls', () => {
  const fast = { baseDelayMs: 1, timeoutMs: 200 };
  beforeEach(() => { vi.spyOn(console, 'error').mockImplementation(() => {}); });
  it('returns parsed JSON on success without retrying', async () => {
    const spy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(json({ ok: 1 }));
    expect(await callProvider('P', 'http://x.test/a', {}, fast)).toEqual({ ok: 1 });
    expect(spy).toHaveBeenCalledTimes(1);
  });
  it('retries a transient 5xx once and then succeeds', async () => {
    const spy = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(json({}, 503)).mockResolvedValueOnce(json({ ok: 2 }));
    expect(await callProvider('P', 'http://x.test/a', {}, fast)).toEqual({ ok: 2 });
    expect(spy).toHaveBeenCalledTimes(2);
  });
  it('maps persistent 5xx to 502 after the bounded attempts', async () => {
    const spy = vi.spyOn(globalThis, 'fetch').mockImplementation(async () => json({}, 500));
    await expect(callProvider('P', 'http://x.test/a', {}, { ...fast, attempts: 3 })).rejects.toMatchObject({ status: 502, code: 'INTEGRATION_UNAVAILABLE' });
    expect(spy).toHaveBeenCalledTimes(3);
  });
  it('does not retry client errors', async () => {
    const spy = vi.spyOn(globalThis, 'fetch').mockImplementation(async () => json({}, 422));
    await expect(callProvider('P', 'http://x.test/a', {}, fast)).rejects.toMatchObject({ status: 502, code: 'INTEGRATION_REJECTED' });
    expect(spy).toHaveBeenCalledTimes(1);
  });
  it.each([[404, 404, 'INTEGRATION_NOT_FOUND'], [401, 502, 'INTEGRATION_AUTH_FAILED'], [403, 502, 'INTEGRATION_AUTH_FAILED']])('maps provider %i to %i %s without retry', async (upstream, status, code) => {
    const spy = vi.spyOn(globalThis, 'fetch').mockImplementation(async () => json({}, upstream));
    await expect(callProvider('P', 'http://x.test/a', {}, fast)).rejects.toMatchObject({ status, code });
    expect(spy).toHaveBeenCalledTimes(1);
  });
  it('honours Retry-After on 429 and reports rate limiting when it persists', async () => {
    const spy = vi.spyOn(globalThis, 'fetch').mockImplementation(async () => json({}, 429, { 'retry-after': '0' }));
    await expect(callProvider('P', 'http://x.test/a', {}, fast)).rejects.toMatchObject({ status: 503, code: 'INTEGRATION_RATE_LIMITED' });
    expect(spy).toHaveBeenCalledTimes(2);
  });
  it('reports a timeout distinctly from an unreachable provider', async () => {
    const slow = Object.assign(new Error('timed out'), { name: 'TimeoutError' });
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(slow);
    await expect(callProvider('P', 'http://x.test/a', {}, fast)).rejects.toMatchObject({ status: 504, code: 'INTEGRATION_TIMEOUT' });
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('fetch failed'));
    await expect(callProvider('P', 'http://x.test/a', {}, fast)).rejects.toMatchObject({ status: 502, code: 'INTEGRATION_UNAVAILABLE' });
  });
  it('really aborts a hung request at the timeout', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation((_url, init) => new Promise((_resolve, reject) => init?.signal?.addEventListener('abort', () => reject(init.signal!.reason))));
    const started = Date.now();
    await expect(callProvider('P', 'http://x.test/a', {}, { baseDelayMs: 1, timeoutMs: 40, attempts: 2 })).rejects.toMatchObject({ code: 'INTEGRATION_TIMEOUT' });
    expect(Date.now() - started).toBeLessThan(1500);
  });
  it('keeps the total wait inside the overall budget even when every attempt hangs', async () => {
    const spy = vi.spyOn(globalThis, 'fetch').mockImplementation((_url, init) => new Promise((_resolve, reject) => init?.signal?.addEventListener('abort', () => reject(init.signal!.reason))));
    const started = Date.now();
    await expect(callProvider('P', 'http://x.test/a', {}, { baseDelayMs: 1, timeoutMs: 120, attempts: 3, budgetMs: 200 })).rejects.toMatchObject({ code: 'INTEGRATION_TIMEOUT' });
    expect(Date.now() - started).toBeLessThan(450);
    expect(spy.mock.calls.length).toBeLessThanOrEqual(2);
  });
  it('still retries a fast failure inside the budget', async () => {
    const spy = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(json({}, 503)).mockResolvedValueOnce(json({ ok: 3 }));
    expect(await callProvider('P', 'http://x.test/a', {}, { baseDelayMs: 1, timeoutMs: 120, attempts: 3, budgetMs: 400 })).toEqual({ ok: 3 });
    expect(spy).toHaveBeenCalledTimes(2);
  });
  it('rejects unreadable and oversized bodies without leaking them', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementationOnce(async () => new Response('<html>secret</html>'));
    await expect(callProvider('P', 'http://x.test/a', {}, fast)).rejects.toMatchObject({ code: 'INTEGRATION_BAD_RESPONSE', message: expect.not.stringContaining('secret') });
    vi.spyOn(globalThis, 'fetch').mockImplementationOnce(async () => json({ pad: 'x'.repeat(200) }));
    await expect(callProvider('P', 'http://x.test/a', {}, { ...fast, maxBytes: 50 })).rejects.toMatchObject({ code: 'INTEGRATION_BAD_RESPONSE' });
  });
  it('cancels an oversized response before consuming the remaining stream', async () => {
    let sent = 0;
    const cancel = vi.fn();
    const body = new ReadableStream<Uint8Array>({
      pull(controller) {
        if (++sent > 20) controller.close();
        else controller.enqueue(new Uint8Array(16));
      },
      cancel
    });
    vi.spyOn(globalThis,'fetch').mockResolvedValue(new Response(body));
    await expect(callProvider('P','http://x.test/a',{}, { ...fast, maxBytes:20 })).rejects.toMatchObject({code:'INTEGRATION_BAD_RESPONSE'});
    expect(cancel).toHaveBeenCalledOnce();
    expect(sent).toBeLessThan(20);
  });
  it('never puts credentials or URLs in the error text', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('fetch failed https://api.example.test/?key=SECRET'));
    const error = (await callProvider('P', 'http://x.test/a', { authorization: 'Bearer SECRET' }, fast).catch(e => e)) as Error;
    expect(error.message).not.toMatch(/SECRET|example\.test|x\.test/);
  });
});
describe('shipping sandbox adapter', () => {
  const warehouse = { role: 'WAREHOUSE' } as never;
  it('refuses to call the provider without a test key', async () => {
    vi.stubEnv('EASYPOST_TEST_API_KEY', '');
    const spy = vi.spyOn(globalThis, 'fetch');
    await expect(shippingSandbox(warehouse, 'trk_abc')).rejects.toMatchObject({ code: 'SANDBOX_NOT_CONFIGURED' });
    expect(spy).not.toHaveBeenCalled();
  });
  it('validates the tracker id before any network call', async () => {
    vi.stubEnv('EASYPOST_TEST_API_KEY', 'EZTKfake');
    const spy = vi.spyOn(globalThis, 'fetch');
    await expect(shippingSandbox(warehouse, '../v2/shipments')).rejects.toMatchObject({ status: 422 });
    expect(spy).not.toHaveBeenCalled();
  });
  it('accepts only test-mode trackers and sends basic auth to the provider host', async () => {
    vi.stubEnv('EASYPOST_TEST_API_KEY', 'EZTKfake');
    const spy = vi.spyOn(globalThis, 'fetch').mockImplementation(async () => json({ id: 'trk_abc', status: 'in_transit', mode: 'test' }));
    expect(await shippingSandbox(warehouse, 'trk_abc')).toEqual({ id: 'trk_abc', status: 'in_transit', mode: 'test' });
    expect(String(spy.mock.calls[0][0])).toBe('https://api.easypost.com/v2/trackers/trk_abc');
    spy.mockImplementation(async () => json({ id: 'trk_abc', status: 'in_transit', mode: 'production' }));
    await expect(shippingSandbox(warehouse, 'trk_abc')).rejects.toMatchObject({ code: 'INVALID_PROVIDER_MODE' });
    spy.mockImplementation(async () => json({ unexpected: true }));
    await expect(shippingSandbox(warehouse, 'trk_abc')).rejects.toMatchObject({ code: 'INTEGRATION_BAD_RESPONSE' });
  });
  it('only warehouse users may query the provider', async () => {
    await expect(shippingSandbox({ role: 'SUPPLIER' } as never, 'trk_abc')).rejects.toMatchObject({ status: 403 });
  });
});

describe('operator sandbox fixture', () => {
  it('creates a documented synthetic tracker and retrieves the same test record', async () => {
    vi.stubEnv('EASYPOST_TEST_API_KEY', 'EZTKfake');
    const tracker = { id: 'trk_fixture', mode: 'test', status: 'pre_transit' };
    const spy = vi.spyOn(globalThis, 'fetch').mockImplementation(async () => json(tracker));
    const created = await createShippingTestTracker();
    expect(created).toEqual(tracker);
    expect(spy.mock.calls[0][0]).toBe('https://api.easypost.com/v2/trackers');
    expect(spy.mock.calls[0][1]).toMatchObject({ method: 'POST', body: JSON.stringify({ tracker: { tracking_code: 'EZ1000000001', carrier: 'USPS' } }), redirect: 'error' });
    expect(await fetchShippingTestTracker(created.id)).toEqual(tracker);
    expect(spy.mock.calls[1][0]).toBe('https://api.easypost.com/v2/trackers/trk_fixture');
    expect(spy.mock.calls[1][1]).toMatchObject({ method: 'GET' });
  });
  it('makes no provider request when a production or missing key is supplied', async () => {
    const spy = vi.spyOn(globalThis, 'fetch');
    for (const key of ['', 'EZAK_not_a_test_key']) {
      vi.stubEnv('EASYPOST_TEST_API_KEY', key);
      await expect(createShippingTestTracker()).rejects.toMatchObject({ code: 'SANDBOX_NOT_CONFIGURED' });
    }
    expect(spy).not.toHaveBeenCalled();
  });
  it('does not retry tracker creation on a transient provider failure', async () => {
    vi.stubEnv('EASYPOST_TEST_API_KEY', 'EZTKfake');
    const spy = vi.spyOn(globalThis, 'fetch').mockImplementation(async () => json({}, 503));
    await expect(createShippingTestTracker()).rejects.toMatchObject({ code: 'INTEGRATION_UNAVAILABLE' });
    expect(spy).toHaveBeenCalledOnce();
  });
  it('rejects malformed, production and mismatched tracker responses', async () => {
    vi.stubEnv('EASYPOST_TEST_API_KEY', 'EZTKfake');
    const spy = vi.spyOn(globalThis, 'fetch').mockImplementation(async () => json({ id: 'trk_other', mode: 'test', status: 'pre_transit' }));
    await expect(fetchShippingTestTracker('trk_fixture')).rejects.toMatchObject({ code: 'INTEGRATION_BAD_RESPONSE' });
    spy.mockImplementation(async () => json({ id: 'trk_fixture', mode: 'production', status: 'pre_transit' }));
    await expect(createShippingTestTracker()).rejects.toMatchObject({ code: 'INVALID_PROVIDER_MODE' });
    spy.mockImplementation(async () => json({ id: '../shipments', mode: 'test', status: 'pre_transit' }));
    await expect(createShippingTestTracker()).rejects.toMatchObject({ code: 'INTEGRATION_BAD_RESPONSE' });
  });
});

describe('Shippo free test tracking adapter', () => {
  const warehouse = { role: 'WAREHOUSE' } as never;
  const response = (id = 'SHIPPO_TRANSIT', status = 'TRANSIT', test = true, carrier = 'shippo') =>
    ({ carrier, tracking_number: id, test, tracking_status: { status } });
  it('does authenticated read-only requests for documented fixtures, normalizing the response', async () => {
    vi.stubEnv('SHIPPO_TEST_API_KEY', 'shippo_test_fixture');
    const spy = vi.spyOn(globalThis, 'fetch').mockImplementation(async () => json(response()));
    expect(await shippingSandbox(warehouse, 'SHIPPO_TRANSIT')).toEqual({ id: 'SHIPPO_TRANSIT', status: 'in_transit', mode: 'test' });
    expect(spy.mock.calls[0][0]).toBe('https://api.goshippo.com/tracks/shippo/SHIPPO_TRANSIT');
    expect(spy.mock.calls[0][1]).toMatchObject({ method: 'GET', headers: { authorization: 'ShippoToken shippo_test_fixture' }, redirect: 'error' });
    spy.mockImplementation(async () => json(response('SHIPPO_DELIVERED', 'DELIVERED')));
    expect(await fetchShippoTestTracker('SHIPPO_DELIVERED')).toEqual({ id: 'SHIPPO_DELIVERED', status: 'delivered', mode: 'test' });
  });
  it('rejects missing, empty test and live keys before any request', async () => {
    const spy = vi.spyOn(globalThis, 'fetch');
    for (const key of ['', 'shippo_test_', 'shippo_live_fixture']) {
      vi.stubEnv('SHIPPO_TEST_API_KEY', key);
      await expect(fetchShippoTestTracker('SHIPPO_TRANSIT')).rejects.toMatchObject({ code: 'SANDBOX_NOT_CONFIGURED' });
    }
    expect(spy).not.toHaveBeenCalled();
  });
  it('rejects non-fixture tracking numbers and non-warehouse access', async () => {
    vi.stubEnv('SHIPPO_TEST_API_KEY', 'shippo_test_fixture');
    const spy = vi.spyOn(globalThis, 'fetch');
    for (const id of ['SHIPPO_REAL', 'SHIPPO_../x', '9205590164917312751089']) {
      await expect(fetchShippoTestTracker(id)).rejects.toMatchObject({ code: 'INVALID_TRACKER' });
    }
    await expect(shippingSandbox({ role: 'SUPPLIER' } as never, 'SHIPPO_TRANSIT')).rejects.toMatchObject({ status: 403 });
    expect(spy).not.toHaveBeenCalled();
  });
  it('rejects live, malformed, wrong fixture, wrong carrier and wrong status responses', async () => {
    vi.stubEnv('SHIPPO_TEST_API_KEY', 'shippo_test_fixture');
    const spy = vi.spyOn(globalThis, 'fetch').mockImplementation(async () => json(response('SHIPPO_TRANSIT', 'TRANSIT', false)));
    await expect(fetchShippoTestTracker('SHIPPO_TRANSIT')).rejects.toMatchObject({ code: 'INVALID_PROVIDER_MODE' });
    for (const bad of [{}, response('SHIPPO_DELIVERED'), response('SHIPPO_TRANSIT', 'DELIVERED'), response('SHIPPO_TRANSIT', 'TRANSIT', true, 'usps')]) {
      spy.mockImplementation(async () => json(bad));
      await expect(fetchShippoTestTracker('SHIPPO_TRANSIT')).rejects.toMatchObject({ code: 'INTEGRATION_BAD_RESPONSE' });
    }
  });
});

describe('Shippo adapter outage and recovery', () => {
  it('returns a bounded, redacted error when the upstream fails, then recovers on a fresh lookup', async () => {
    vi.stubEnv('SHIPPO_TEST_API_KEY', 'shippo_test_fixture');
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const request = vi.spyOn(globalThis, 'fetch').mockResolvedValue(json({ error: 'fictional confidential upstream detail' }, 503));
    await expect(fetchShippoTestTracker('SHIPPO_TRANSIT')).rejects.toMatchObject({ status: 502, code: 'INTEGRATION_UNAVAILABLE', message: 'Shippo test provider is temporarily failing.' });
    expect(request.mock.calls.length).toBeGreaterThan(1);
    expect(request.mock.calls.length).toBeLessThanOrEqual(3);
    request.mockClear();
    request.mockResolvedValue(json({ carrier: 'shippo', tracking_number: 'SHIPPO_TRANSIT', test: true, tracking_status: { status: 'TRANSIT' } }));
    await expect(fetchShippoTestTracker('SHIPPO_TRANSIT')).resolves.toEqual({ id: 'SHIPPO_TRANSIT', status: 'in_transit', mode: 'test' });
    expect(request).toHaveBeenCalledTimes(1);
  });
});
