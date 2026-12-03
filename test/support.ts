import { expect } from 'vitest';
import { responses } from '../api/contracts';

/** Asserts a 200 response whose `data` satisfies the documented response schema for `key` (for example "get /suppliers"). */
export function contract(key: string, res: { status: number; body: { data?: unknown } }) {
  expect(res.status, key + ' returned ' + JSON.stringify(res.body)).toBe(200);
  const schema = responses[key];
  expect(schema, 'no response contract for ' + key).toBeDefined();
  const parsed = schema.safeParse(res.body.data);
  expect(parsed.success, key + ' violates its contract: ' + (parsed.success ? '' : JSON.stringify(parsed.error.issues.slice(0, 3)))).toBe(true);
}
