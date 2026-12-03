import { describe, expect, it } from 'vitest';
import { analyticsQuery, dueDate, issuePayload, outputPayload, parseBomLines, parsePurchaseLines, validationMessage } from '../../app/components/forms';
import { z } from 'zod';

const raw = ['AL-001', 'BR-021'];
describe('purchase line parsing', () => {
  it('converts rupees to paise and trims input', () => {
    expect(parsePurchaseLines('AL-001, 10000, 0.12\nBR-021,20,120.50\n', raw)).toEqual([
      { itemId: 'AL-001', quantity: 10000, unitCostPaise: 12 }, { itemId: 'BR-021', quantity: 20, unitCostPaise: 12050 }
    ]);
  });
  it.each([
    ['', 'Add at least one'], ['AL-001,5', 'Line 1: use item code'], ['PUMP-02,5,1', 'not a raw material'],
    ['AL-001,5,1\nAL-001,6,1', 'Line 2: AL-001 appears more than once'], ['AL-001,0,1', 'quantity must be'],
    ['AL-001,1.5,1', 'quantity must be'], ['AL-001,5,0', 'at least ₹0.01'], ['AL-001,5,abc', 'at least ₹0.01'], ['AL-001,2000000,1', 'quantity must be']
  ])('rejects %j with a line-specific message', (input, message) => {
    expect(() => parsePurchaseLines(input, raw)).toThrow(message);
  });
  it('limits lines to thirty', () => {
    const many = Array.from({ length: 31 }, (_, i) => 'AL-001,' + (i + 1) + ',1').join('\n');
    expect(() => parsePurchaseLines(many, raw)).toThrow('at most 30');
  });
});
describe('BOM line parsing', () => {
  it('accepts decimal quantities with units', () => {
    expect(parseBomLines('AL-001,0.8,kg\nBR-021,2,ea')).toEqual([{ itemId: 'AL-001', quantity: 0.8, unit: 'kg' }, { itemId: 'BR-021', quantity: 2, unit: 'ea' }]);
  });
  it.each([['', 'at least one'], ['AL-001,0.8', 'use item code'], ['AL-001,-1,kg', 'positive quantity'], ['AL-001,1,kg\nAL-001,2,kg', 'more than once']])('rejects %j', (input, message) => {
    expect(() => parseBomLines(input)).toThrow(message);
  });
});
describe('receipt date', () => {
  const now = new Date('2026-12-03T10:00:00Z');
  it('accepts today and later', () => {
    expect(dueDate('2026-12-03', now)).toBe('2026-12-03T23:59:59.000Z');
    expect(dueDate('2027-01-15', now)).toBe('2027-01-15T23:59:59.000Z');
  });
  it('rejects the past and non-dates', () => {
    expect(() => dueDate('2026-12-02', now)).toThrow('past');
    expect(() => dueDate('tomorrow', now)).toThrow();
    expect(() => dueDate('2026-13-40', now)).toThrow();
  });
});
describe('material issue payload', () => {
  const parts = [{ itemId: 'AL-001', reserved: 800 }, { itemId: 'BR-021', reserved: 2 }];
  it('sends every component, including unchanged quantities', () => {
    expect(issuePayload({ 'actual:AL-001': '780', 'actual:BR-021': '2' }, parts)).toEqual({ actuals: [{ itemId: 'AL-001', quantity: 780 }, { itemId: 'BR-021', quantity: 2 }] });
  });
  it.each([[{ 'actual:AL-001': '801', 'actual:BR-021': '2' }, 'only 800 is reserved'], [{ 'actual:AL-001': '-1', 'actual:BR-021': '2' }, 'cannot be negative'],
    [{ 'actual:AL-001': '1.5', 'actual:BR-021': '2' }, 'whole base units'], [{ 'actual:AL-001': '5' }, 'BR-021']])('rejects %j', (form, message) => {
    expect(() => issuePayload(form, parts)).toThrow(message);
  });
  it('allows issuing zero of a component', () => {
    expect(issuePayload({ 'actual:AL-001': '0', 'actual:BR-021': '0' }, parts).actuals.every(a => a.quantity === 0)).toBe(true);
  });
});
describe('output payload', () => {
  it('requires a reason only when material is scrapped', () => {
    expect(outputPayload({ binId: 'FG-B1', quantity: '8', scrap: '0' }, 10)).toEqual({ binId: 'FG-B1', quantity: 8, scrap: 0 });
    expect(outputPayload({ binId: 'FG-B1', quantity: '8', scrap: '2', scrapReason: ' tool wear ' }, 10)).toEqual({ binId: 'FG-B1', quantity: 8, scrap: 2, scrapReason: 'tool wear' });
    expect(() => outputPayload({ binId: 'FG-B1', quantity: '8', scrap: '2' }, 10)).toThrow('Explain');
  });
  it('rejects totals above the plan and bad numbers', () => {
    expect(() => outputPayload({ binId: 'FG-B1', quantity: '9', scrap: '2' }, 10)).toThrow('cannot exceed');
    expect(() => outputPayload({ binId: 'FG-B1', quantity: '0', scrap: '0' }, 10)).toThrow();
    expect(() => outputPayload({ binId: 'FG-B1', quantity: '5', scrap: '-1' }, 10)).toThrow('negative');
    expect(() => outputPayload({ binId: '', quantity: '5', scrap: '0' }, 10)).toThrow();
  });
});
describe('analytics window', () => {
  it('builds inclusive UTC bounds', () => {
    expect(analyticsQuery('', '')).toBe('');
    expect(analyticsQuery('2026-11-01', '2026-11-30')).toBe('?from=2026-11-01T00%3A00%3A00.000Z&to=2026-11-30T23%3A59%3A59.000Z');
    expect(analyticsQuery('2026-11-01', '')).toBe('?from=2026-11-01T00%3A00%3A00.000Z');
  });
  it('rejects an inverted window', () => {
    expect(() => analyticsQuery('2026-12-01', '2026-11-01')).toThrow('cannot be after');
  });
});
describe('validation messages', () => {
  it('formats zod issues with their field and plain errors with their text', () => {
    const issue = z.object({ qty: z.number() }).safeParse({ qty: 'x' }).error!;
    expect(validationMessage(issue)).toContain('qty');
    expect(validationMessage(new Error('Line 2: bad'))).toBe('Line 2: bad');
    expect(validationMessage('weird')).toBe('Check the values and try again.');
  });
});
