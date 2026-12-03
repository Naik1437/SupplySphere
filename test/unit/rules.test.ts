import { describe, expect, it } from 'vitest';
import { allocateInOrder, canWork, convertToBase, orderTotalPaise, splitConsumption, workTransitions } from '../../api/rules';

describe('unit conversion', () => {
  it('converts exact decimal quantities to whole base units', () => {
    expect(convertToBase(1.25, 1000)).toBe(1250);
    expect(convertToBase(0.75, '1000')).toBe(750);
    expect(convertToBase(2, 1)).toBe(2);
  });
  it('rejects fractions, zero and oversize quantities with a 422', () => {
    for (const [q, m] of [[0.0005, 1000], [0.5, 1], [1_000_001, 1], [0.0001, 1]] as const) {
      expect(() => convertToBase(q, m), q + 'x' + m).toThrowError(expect.objectContaining({ status: 422, code: 'INVALID_QUANTITY' }));
    }
  });
  it('uses decimal arithmetic, so 0.3 kg is exactly 300 g, but floating point noise is rejected', () => {
    expect(convertToBase(0.3, 1000)).toBe(300);
    expect(convertToBase(1.1, 10)).toBe(11);
    expect(() => convertToBase(0.1 + 0.2, 10)).toThrowError(expect.objectContaining({ status: 422 }));
  });
});
describe('purchase totals', () => {
  it('sums line totals in integer paise', () => {
    expect(orderTotalPaise([{ quantity: 10000, unitCostPaise: 12 }, { quantity: 20, unitCostPaise: 12000 }])).toBe(360000);
    expect(orderTotalPaise([])).toBe(0);
  });
});
describe('reservation allocation', () => {
  const lots = [{ id: 'A', available: 30 }, { id: 'B', available: 0 }, { id: 'C', available: 50 }];
  it('takes from lots in order and skips empty lots', () => {
    expect(allocateInOrder(60, lots)).toEqual({ allocations: [{ id: 'A', quantity: 30 }, { id: 'C', quantity: 30 }], shortfall: 0 });
  });
  it('reports the shortfall without over-allocating', () => {
    const result = allocateInOrder(100, lots);
    expect(result.shortfall).toBe(20);
    expect(result.allocations.reduce((sum, a) => sum + a.quantity, 0)).toBe(80);
  });
  it('handles no stock and exact fits', () => {
    expect(allocateInOrder(5, [])).toEqual({ allocations: [], shortfall: 5 });
    expect(allocateInOrder(30, lots).allocations).toEqual([{ id: 'A', quantity: 30 }]);
  });
});
describe('issue splitting', () => {
  const held = [{ id: 'A', reserved: 30 }, { id: 'C', reserved: 20 }];
  it('consumes in order and releases the unused remainder', () => {
    expect(splitConsumption(40, held)).toEqual([{ id: 'A', used: 30, released: 0 }, { id: 'C', used: 10, released: 10 }]);
  });
  it('issuing nothing releases everything, issuing everything releases nothing', () => {
    expect(splitConsumption(0, held).map(r => r.released)).toEqual([30, 20]);
    expect(splitConsumption(50, held).map(r => r.released)).toEqual([0, 0]);
  });
  it('conserves quantity for every actual', () => {
    for (let actual = 0; actual <= 50; actual++) {
      const split = splitConsumption(actual, held);
      expect(split.reduce((s, r) => s + r.used, 0)).toBe(actual);
      expect(split.reduce((s, r) => s + r.used + r.released, 0)).toBe(50);
    }
  });
});
describe('work order state machine', () => {
  it('allows the documented path and nothing else', () => {
    expect(canWork('reserve', 'DRAFT')).toBe(true);
    expect(canWork('release', 'RESERVED')).toBe(true);
    expect(canWork('consume', 'RELEASED')).toBe(true);
    expect(canWork('output', 'CONSUMED')).toBe(true);
  });
  it('blocks skipped or repeated steps', () => {
    expect(canWork('release', 'DRAFT')).toBe(false);
    expect(canWork('consume', 'RESERVED')).toBe(false);
    expect(canWork('reserve', 'RESERVED')).toBe(false);
    expect(canWork('output', 'RELEASED')).toBe(false);
  });
  it('cannot cancel once material is consumed or work is complete', () => {
    for (const status of ['CONSUMED', 'COMPLETE', 'CANCELED']) expect(canWork('cancel', status)).toBe(false);
    expect(Object.keys(workTransitions)).toHaveLength(5);
  });
});
