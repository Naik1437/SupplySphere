import { describe, expect, it } from 'vitest';
import { contracts, openapi } from '../../api/app';
import { responses } from '../../api/contracts';

const key = (method: string, route: string) => method + ' ' + route;
describe('OpenAPI contract completeness', () => {
  it('has a typed response schema for every documented route and no orphan schemas', () => {
    const documented = contracts.map(c => key(c.method, c.route));
    expect(documented.filter(k => !responses[k])).toEqual([]);
    expect(Object.keys(responses).filter(k => !documented.includes(k))).toEqual([]);
  });
  it('publishes the response schema, not an empty object, for every operation', () => {
    for (const [path, operations] of Object.entries(openapi.paths)) {
      for (const [method, operation] of Object.entries(operations as Record<string, { responses: Record<string, { content: Record<string, { schema: { properties: { data: Record<string, unknown> } } }> }> }>)) {
        const data = operation.responses['200'].content['application/json'].schema.properties.data;
        expect(Object.keys(data).length, method + ' ' + path).toBeGreaterThan(0);
      }
    }
  });
  it('requires an Idempotency-Key on every business mutation and documents safe errors', () => {
    const exempt = ['/auth/login', '/auth/refresh', '/auth/logout', '/planning', '/webhooks/supplier', '/suppliers/{id}/webhook-key/rotate'];
    for (const [path, operations] of Object.entries(openapi.paths)) {
      const post = (operations as Record<string, { parameters: { name: string; required?: boolean }[]; responses: Record<string, unknown> }>).post;
      if (!post) continue;
      const has = post.parameters.some(p => p.name === 'Idempotency-Key' && p.required);
      expect(has, path).toBe(!exempt.includes(path));
      for (const code of ['401', '403', '409', '422', '429']) expect(post.responses[code], path + ' ' + code).toBeDefined();
    }
  });
  it('documents the webhook signature headers and the analytics window', () => {
    const webhook = (openapi.paths['/webhooks/supplier'].post as { parameters: { name: string }[] }).parameters.map(p => p.name);
    expect(webhook).toEqual(expect.arrayContaining(['X-Supplier-Id', 'X-Supplier-Timestamp', 'X-Supplier-Signature']));
    const analytics = (openapi.paths['/analytics'].get as { parameters: { name: string }[] }).parameters.map(p => p.name);
    expect(analytics).toEqual(expect.arrayContaining(['from', 'to']));
  });
  it('documents emitted payload-limit and provider-timeout responses', () => {
    const receipt = openapi.paths['/receipts'].post as {responses:Record<string,unknown>};
    const shipping = openapi.paths['/integrations/shipping-sandbox/{id}'].get as {responses:Record<string,unknown>};
    expect(receipt.responses['413']).toBeDefined();
    expect(shipping.responses['504']).toBeDefined();
  });
  it('rejects malformed shapes in the contract schemas themselves', () => {
    expect(responses['post /receipts'].safeParse({ id: 'x' }).success).toBe(false);
    expect(responses['get /suppliers'].safeParse([{ id: 'S', plantId: 'P', name: 'N', leadDays: 'five', active: true, webhookKeyVersion: 1 }]).success).toBe(false);
    expect(responses['post /suppliers/:id/webhook-key/rotate'].safeParse({ supplierId: 'S', version: 2, secret: 'short' }).success).toBe(false);
  });
});
