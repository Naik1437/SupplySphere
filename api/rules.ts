import { Prisma } from '@prisma/client';
import { Problem } from './core';

/** Converts a BOM quantity to whole base units. Rejects fractions so stock never holds partial units. */
export function convertToBase(quantity: number, multiplier: Prisma.Decimal.Value): number {
  const converted = new Prisma.Decimal(quantity).mul(multiplier);
  if (!(converted.isInteger() && converted.gte(1) && converted.lte(1_000_000))) {
    throw new Problem(422, 'INVALID_QUANTITY', 'BOM quantity must convert to 1–1,000,000 whole base units.');
  }
  return converted.toNumber();
}

export const orderTotalPaise = (lines: { quantity: number; unitCostPaise: number }[]) => lines.reduce((sum, line) => sum + line.quantity * line.unitCostPaise, 0);

export type Allocation = { id: string; quantity: number };
/** First-come allocation across lots in the given (stable) order. `shortfall` is what could not be covered. */
export function allocateInOrder(required: number, lots: { id: string; available: number }[]) {
  let remaining = required;
  const allocations: Allocation[] = [];
  for (const lot of lots) {
    const take = Math.min(remaining, lot.available);
    if (take <= 0) continue;
    allocations.push({ id: lot.id, quantity: take });
    remaining -= take;
  }
  return { allocations, shortfall: remaining };
}

/** Splits an actual issued quantity over held reservations: what is consumed and what returns to free stock. */
export function splitConsumption(actual: number, reservations: { id: string; reserved: number }[]) {
  let remaining = actual;
  return reservations.map(row => {
    const used = Math.min(remaining, row.reserved);
    remaining -= used;
    return { id: row.id, used, released: row.reserved - used };
  });
}

/** Work order state machine. Keys are current states, values the states reachable by an action. */
export const workTransitions = {
  reserve: { from: ['DRAFT'], to: 'RESERVED' },
  release: { from: ['RESERVED'], to: 'RELEASED' },
  consume: { from: ['RELEASED'], to: 'CONSUMED' },
  output: { from: ['CONSUMED'], to: 'COMPLETE' },
  cancel: { from: ['DRAFT', 'RESERVED', 'RELEASED'], to: 'CANCELED' }
} as const;
export const canWork = (action: keyof typeof workTransitions, status: string) => (workTransitions[action].from as readonly string[]).includes(status);
