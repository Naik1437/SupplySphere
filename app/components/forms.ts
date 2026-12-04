import { z } from 'zod';

export const positive = z.coerce.number().int().positive('Enter a whole number above zero.');
export const value = z.string().trim().min(1, 'Enter a value');

/** Purchase order due date: today or later, sent as end of that UTC day. */
export function dueDate(input: string, now = new Date()) {
  const parsed = z.iso.date('Choose a valid date.').parse(input);
  if (parsed < now.toISOString().slice(0, 10)) throw new Error('The expected receipt date cannot be in the past.');
  return new Date(parsed + 'T23:59:59Z').toISOString();
}

/** Parses "item,quantity,price in rupees" lines with the line number in every error. */
export function parsePurchaseLines(raw: string, rawItems?: string[]) {
  const rows = raw.trim().split(/\r?\n/).filter(line => line.trim());
  if (!rows.length) throw new Error('Add at least one purchase line.');
  if (rows.length > 30) throw new Error('A purchase order can have at most 30 lines.');
  const seen = new Set<string>();
  return rows.map((line, index) => {
    const label = 'Line ' + (index + 1) + ': ';
    const parts = line.split(',').map(s => s.trim());
    if (parts.length !== 3) throw new Error(label + 'use item code, quantity, unit price in ₹.');
    const [itemId, quantity, price] = parts;
    if (rawItems && !rawItems.includes(itemId)) throw new Error(label + itemId + ' is not a raw material code.');
    if (seen.has(itemId)) throw new Error(label + itemId + ' appears more than once.');
    seen.add(itemId);
    const qty = z.coerce.number().int().positive().max(1_000_000).safeParse(quantity);
    if (!qty.success) throw new Error(label + 'quantity must be a whole number between 1 and 1,000,000.');
    const rupees = Number(price);
    const paise = Math.round(rupees * 100);
    if (!Number.isFinite(rupees) || paise < 1) throw new Error(label + 'unit price must be at least ₹0.01.');
    return { itemId, quantity: qty.data, unitCostPaise: paise };
  });
}

export function parseBomLines(raw: string) {
  const rows = raw.trim().split(/\r?\n/).filter(line => line.trim());
  if (!rows.length) throw new Error('Add at least one component.');
  const seen = new Set<string>();
  return rows.map((line, index) => {
    const label = 'Line ' + (index + 1) + ': ';
    const parts = line.split(',').map(s => s.trim());
    if (parts.length !== 3) throw new Error(label + 'use item code, quantity, unit.');
    const [itemId, quantity, unit] = parts;
    if (seen.has(itemId)) throw new Error(label + itemId + ' appears more than once.');
    seen.add(itemId);
    const qty = z.coerce.number().positive().max(1_000_000).safeParse(quantity);
    if (!itemId || !unit || !qty.success) throw new Error(label + 'enter an item, a positive quantity and a unit.');
    return { itemId, quantity: qty.data, unit };
  });
}

/** One field per BOM component, named `actual:<item>`; unchanged quantities are still sent so the audit shows them. */
export function issuePayload(form: Record<string, string>, components: { itemId: string; reserved: number }[]) {
  const actuals = components.map(({ itemId, reserved }) => {
    const raw = form['actual:' + itemId];
    const quantity = z.coerce.number().int('Quantities are whole base units.').min(0, 'Quantities cannot be negative.').safeParse(raw);
    if (!quantity.success) throw new Error(itemId + ': ' + quantity.error.issues[0].message);
    if (quantity.data > reserved) throw new Error(itemId + ': only ' + reserved + ' is reserved. Reserve more before issuing extra.');
    return { itemId, quantity: quantity.data };
  });
  return { actuals };
}

export function outputPayload(form: Record<string, string>, planned: number) {
  const good = positive.parse(form.quantity);
  const scrap = z.coerce.number().int().min(0, 'Scrap cannot be negative.').parse(form.scrap || 0);
  if (good + scrap > planned) throw new Error('Good output plus scrap cannot exceed the planned ' + planned + ' units.');
  const reason = (form.scrapReason ?? '').trim();
  if (scrap > 0 && !reason) throw new Error('Explain why material was scrapped.');
  return { binId: value.parse(form.binId), quantity: good, scrap, ...(scrap > 0 ? { scrapReason: reason } : {}) };
}

export function analyticsQuery(from: string, to: string) {
  const parts: string[] = [];
  if (from) parts.push('from=' + encodeURIComponent(new Date(from + 'T00:00:00Z').toISOString()));
  if (to) parts.push('to=' + encodeURIComponent(new Date(to + 'T23:59:59Z').toISOString()));
  if (from && to && from > to) throw new Error('The start date cannot be after the end date.');
  return parts.length ? '?' + parts.join('&') : '';
}

export function validationMessage(error: unknown) {
  if (error instanceof z.ZodError) return error.issues.map(i => [i.path.join('.'), i.message].filter(Boolean).join(': ')).join(' ');
  return error instanceof Error ? error.message : 'Check the values and try again.';
}
