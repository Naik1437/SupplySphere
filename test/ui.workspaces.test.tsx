// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { Operations } from '../app/components/operations';

type Call = { method: string; path: string; body?: Record<string, unknown>; headers: Headers };
const calls: Call[] = [];
let role = 'WAREHOUSE';
let overrides: Record<string, (call: Call) => Response | undefined> = {};
const future = new Date(Date.now() + 5 * 86400000).toISOString();
const raw = { id: 'AL-001', name: 'Aluminium billet', kind: 'RAW', baseUnit: 'g', conversions: [] };
const pump = { id: 'PUMP-02', name: 'Flow pump', kind: 'FINISHED', baseUnit: 'ea', conversions: [] };
const bom = { id: 'bom-1', item: pump, version: 2, minutesPerUnit: 18, lines: [{ item: raw, quantity: '0.8', unit: 'kg', basePerUnit: 800 }] };
const data: Record<string, unknown> = {
  '/catalog': { plantId: 'PUNE', departmentId: 'OPS', items: [raw, pump], warehouses: [{ id: 'PUN-RAW', name: 'Pune warehouse', bins: [{ id: 'RAW-A1', name: 'Raw A1', warehouseId: 'PUN-RAW' }, { id: 'FG-B1', name: 'FG B1', warehouseId: 'PUN-RAW' }] }] },
  '/suppliers': [{ id: 'NORTHSTAR', name: 'Northstar Metals', leadDays: 5 }],
  '/purchase-orders': [{ id: 'po-1', supplier: { id: 'NORTHSTAR', name: 'Northstar Metals', leadDays: 5 }, warehouseId: 'PUN-RAW', dueAt: future, status: 'ACKNOWLEDGED', lines: [{ id: 'l1', itemId: 'AL-001', item: raw, quantity: 100, received: 0, unitCostPaise: 12 }] }],
  '/items': [],
  '/receipts': [], '/inventory': [], '/ledger': [], '/jobs': [], '/batches': [],
  '/boms': [bom],
  '/work-orders': [
    { id: 'wo-released', bom, quantity: 10, warehouseId: 'PUN-RAW', status: 'RELEASED', downtimeMin: 0 },
    { id: 'wo-consumed', bom, quantity: 10, warehouseId: 'PUN-RAW', status: 'CONSUMED', downtimeMin: 35 }
  ]
};
const session = () => ({ accessToken: 'token', user: { id: 'u-' + role, name: 'Test User', role, email: role.toLowerCase() + '@example.test' } });
const reply = (payload: unknown, status = 200) => Response.json(status === 200 ? { data: payload, meta: { requestId: 'r' } } : { error: payload }, { status });

beforeEach(() => {
  calls.length = 0; overrides = {}; role = 'WAREHOUSE';
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', ''); };
  HTMLDialogElement.prototype.close = function () { this.removeAttribute('open'); };
  vi.stubGlobal('fetch', vi.fn(async (input: string, init: RequestInit = {}) => {
    const url = new URL(input, 'http://localhost');
    const path = url.pathname.replace('/api/v1', '');
    const call: Call = { method: init.method ?? 'GET', path: path + url.search, body: init.body ? JSON.parse(String(init.body)) : undefined, headers: new Headers(init.headers) };
    calls.push(call);
    const custom = overrides[path]?.(call);
    if (custom) return custom;
    if (path === '/auth/refresh') return reply({ code: 'SESSION_REQUIRED', message: 'Sign in to continue.' }, 401);
    if (path === '/auth/login') return reply(session());
    if (path === '/auth/logout') return reply({ signedOut: true });
    if (call.method === 'POST') return reply({ ok: true, secret: 'a'.repeat(64), version: 3 });
    if (path === '/analytics') return reply({ supplierPerformance: [], inventoryAging: [], productionYield: { planned: 0, output: 0, yieldPercent: null, scrap: 0, scrapPercent: null }, fulfillment: { orders: 0, shipped: 0, open: 0, fulfillmentPercent: null }, downtime: { downtimeMinutes: 0, affectedOrders: 0, byReason: [] }, scope: { from: null, to: null, maxRecordsPerMetric: 10000, truncated: false } });
    return reply(data[path] ?? []);
  }));
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

async function signIn(as: string, password = 'a-long-password') {
  role = as;
  render(<Operations/>);
  await screen.findByRole('heading', { name: 'Sign in' });
  fireEvent.change(screen.getByLabelText('Email'), { target: { value: as.toLowerCase() + '@demo.supplysphere.test' } });
  fireEvent.change(screen.getByLabelText('Password'), { target: { value: password } });
  fireEvent.click(screen.getByRole('button', { name: /^Sign in/ }));
}
const posts = (path: string) => calls.filter(c => c.method === 'POST' && c.path === path);
const openWorkspace = async (name: RegExp) => fireEvent.click(within(await screen.findByRole('navigation', { name: 'Workspaces' })).getByRole('button', { name }));
const dialog = () => within(document.querySelector('dialog') as HTMLElement);

describe('sign-in', () => {
  it('validates before calling the API and shows server lockouts', async () => {
    render(<Operations/>);
    await screen.findByRole('heading', { name: 'Sign in' });
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'a@b.test' } });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'short' } });
    fireEvent.click(screen.getByRole('button', { name: /^Sign in/ }));
    expect((await screen.findByRole('alert')).textContent).toContain('at least eight');
    expect(posts('/auth/login')).toHaveLength(0);
    overrides['/auth/login'] = () => reply({ code: 'RATE_LIMITED', message: 'Too many failed attempts. Try again later.', requestId: 'req-lock' }, 429);
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'long-enough-password' } });
    fireEvent.click(screen.getByRole('button', { name: /^Sign in/ }));
    await waitFor(() => expect(screen.getByRole('alert').textContent).toContain('Too many failed attempts'));
    expect(screen.getByText('Request req-lock')).toBeTruthy();
  });
  it('opens only the workspaces for the role and signs out', async () => {
    await signIn('WAREHOUSE');
    const nav = await screen.findByRole('navigation', { name: 'Workspaces' });
    expect(within(nav).getAllByRole('button').map(b => b.textContent)).toEqual(['Warehouse', 'Work orders', 'Dispatch']);
    fireEvent.click(screen.getByRole('button', { name: 'Sign out' }));
    await screen.findByRole('heading', { name: 'Sign in' });
    expect(posts('/auth/logout')).toHaveLength(1);
  });
});
describe('warehouse', () => {
  it('receives a purchase line into a bin with an idempotency key', async () => {
    await signIn('WAREHOUSE');
    fireEvent.click(await screen.findByRole('button', { name: 'Receive AL-001' }));
    const d = dialog();
    fireEvent.change(d.getByLabelText('Storage bin'), { target: { value: 'RAW-A1' } });
    fireEvent.change(screen.getByLabelText('Delivery note reference'),{ target:{ value:'ASN-123' } });
    fireEvent.click(d.getByRole('button', { name: 'Receive AL-001' }));
    await waitFor(() => expect(posts('/receipts')).toHaveLength(1));
    expect(posts('/receipts')[0].body).toEqual({ orderId: 'po-1', lineId: 'l1', quantity: 100, binId: 'RAW-A1', deliveryReference:'ASN-123', accepted: true });
    expect(posts('/receipts')[0].headers.get('idempotency-key')).toMatch(/^[0-9a-f-]{36}$/);
    await screen.findByText('Receive AL-001 completed.');
  });
  it('issues materials with an editable actual quantity per component and blocks more than reserved', async () => {
    await signIn('WAREHOUSE');
    await screen.findByRole('button', { name: 'Receive AL-001' });
    await openWorkspace(/Work orders/);
    fireEvent.click(await screen.findByRole('button', { name: 'Issue materials' }));
    const field = dialog().getByLabelText(/Actual Aluminium billet used \(8,000 g reserved\)/) as HTMLInputElement;
    expect(field.value).toBe('8000');
    fireEvent.change(field, { target: { value: '9000' } });
    fireEvent.click(dialog().getByRole('button', { name: 'Issue materials' }));
    expect(dialog().getByRole('alert').textContent).toContain('only 8000 is reserved');
    expect(posts('/work-orders/wo-released/consume')).toHaveLength(0);
    fireEvent.change(field, { target: { value: '7900' } });
    fireEvent.click(dialog().getByRole('button', { name: 'Issue materials' }));
    await waitFor(() => expect(posts('/work-orders/wo-released/consume')).toHaveLength(1));
    expect(posts('/work-orders/wo-released/consume')[0].body).toEqual({ actuals: [{ itemId: 'AL-001', quantity: 7900 }] });
  });
  it('shows a server conflict with its request id and keeps the dialog open', async () => {
    overrides['/receipts'] = () => reply({ code: 'OVER_RECEIPT', message: 'Quantity exceeds the outstanding purchase line.', requestId: 'req-conflict' }, 409);
    await signIn('WAREHOUSE');
    fireEvent.click(await screen.findByRole('button', { name: 'Receive AL-001' }));
    fireEvent.change(dialog().getByLabelText('Storage bin'), { target: { value: 'RAW-A1' } });
    fireEvent.change(screen.getByLabelText('Delivery note reference'),{ target:{ value:'ASN-123' } });
    fireEvent.click(dialog().getByRole('button', { name: 'Receive AL-001' }));
    await waitFor(() => expect(dialog().getByRole('alert').textContent).toContain('exceeds the outstanding'));
    expect(dialog().getByText('Request req-conflict')).toBeTruthy();
  });
});
describe('planner', () => {
  it('plans with a need-by day and lists suggested orders from the result', async () => {
    overrides['/planning'] = () => reply({
      materials: [{ itemId: 'AL-001', gross: 480, available: 100, incoming: 0, shortage: 380, reorderPoint: 50, belowReorderPoint: true, coverDays: 2, firstCoveredDay: null, suggestedOrder: { quantity: 380, orderByDay: 0, lateByDays: 3 } }], shortages: [],
      nextPeriodForecast: 12, forecast: { method: 'moving-average-3', value: 12, trendValue: 14, periodsUsed: 3, backtestMapePercent: null },
      requiredMinutes: 432, availableMinutes: 480, capacityShortfallMinutes: 0, capacityUtilizationPercent: 90, maxUnitsInCapacity: 26, needByDay: 2, assumptions: ['One line.']
    });
    await signIn('PLANNER');
    await screen.findByRole('heading', { name: 'Production planning' });
    fireEvent.change(await screen.findByLabelText('BOM revision'), { target: { value: 'bom-1' } });
    fireEvent.change(screen.getByLabelText('Needed in how many days'), { target: { value: '2' } });
    fireEvent.click(screen.getByRole('button', { name: 'Calculate requirements' }));
    await screen.findByText('Suggested orders');
    expect(posts('/planning')[0].body).toEqual({ bomId: 'bom-1', warehouseId: 'PUN-RAW', units: 24, availableMinutes: 480, needByDay: 2 });
    expect(posts('/planning')[0].headers.get('idempotency-key')).toBeNull();
    expect(screen.getByText('3 days late')).toBeTruthy();
  });
  it('reserves material from the planning dashboard and returns it by canceling a reserved order', async () => {
    overrides['/work-orders'] = () => reply([
      { id: 'wo-draft', bom, quantity: 5, warehouseId: 'PUN-RAW', status: 'DRAFT', downtimeMin: 0, reservations: [] },
      { id: 'wo-held', bom, quantity: 10, warehouseId: 'PUN-RAW', status: 'RESERVED', downtimeMin: 0, reservations: [
        { lotId: 'lot-1', quantity: 5000, consumed: 0, status: 'HELD' }, { lotId: 'lot-2', quantity: 3000, consumed: 0, status: 'HELD' }] }
    ]);
    await signIn('PLANNER');
    await screen.findByRole('heading', { name: 'Production planning' });
    const panel = within((await screen.findByRole('heading', { name: 'Material reservations' })).closest('section') as HTMLElement);
    const draft = within((await panel.findByText('Not reserved')).closest('tr') as HTMLElement);
    expect(draft.getByText('Aluminium billet · 4,000 g')).toBeTruthy();
    const held = within(panel.getByText('Held on 2 lots').closest('tr') as HTMLElement);
    expect(held.getByText('Aluminium billet · 8,000 g')).toBeTruthy();
    expect(held.queryByRole('button', { name: 'Reserve material' })).toBeNull();
    expect(draft.queryByRole('button', { name: 'Cancel and return material' })).toBeNull();

    fireEvent.click(draft.getByRole('button', { name: 'Reserve material' }));
    fireEvent.click(dialog().getByRole('button', { name: 'Reserve material' }));
    await waitFor(() => expect(posts('/work-orders/wo-draft/reserve')).toHaveLength(1));
    expect(posts('/work-orders/wo-draft/reserve')[0].headers.get('idempotency-key')).toMatch(/^[0-9a-f-]{36}$/);
    await screen.findByText('Reserve material completed.');

    fireEvent.click(held.getByRole('button', { name: 'Cancel and return material' }));
    fireEvent.click(dialog().getByRole('button', { name: 'Cancel work order' }));
    await waitFor(() => expect(posts('/work-orders/wo-held/cancel')).toHaveLength(1));
  });
  it('rejects an out-of-range need-by day before calling the API', async () => {
    await signIn('PLANNER');
    fireEvent.change(await screen.findByLabelText('BOM revision'), { target: { value: 'bom-1' } });
    fireEvent.change(screen.getByLabelText('Needed in how many days'), { target: { value: '45' } });
    fireEvent.click(screen.getByRole('button', { name: 'Calculate requirements' }));
    expect((await screen.findByRole('alert')).textContent).toMatch(/needByDay/);
    expect(posts('/planning')).toHaveLength(0);
  });
  it('receives output with scrap, requiring a reason and the planned total', async () => {
    await signIn('PLANNER');
    await openWorkspace(/Work orders/);
    fireEvent.click(await screen.findByRole('button', { name: 'Receive output' }));
    const d = dialog();
    fireEvent.change(d.getByLabelText('Storage bin'), { target: { value: 'FG-B1' } });
    fireEvent.change(d.getByLabelText('Good output units'), { target: { value: '8' } });
    fireEvent.change(d.getByLabelText('Scrapped units'), { target: { value: '2' } });
    fireEvent.click(d.getByRole('button', { name: 'Receive output' }));
    expect(d.getByRole('alert').textContent).toContain('Explain why material was scrapped');
    fireEvent.change(d.getByLabelText(/Scrap reason/), { target: { value: 'Tool wear' } });
    fireEvent.change(d.getByLabelText('Good output units'), { target: { value: '9' } });
    fireEvent.click(d.getByRole('button', { name: 'Receive output' }));
    expect(d.getByRole('alert').textContent).toContain('cannot exceed the planned 10');
    fireEvent.change(d.getByLabelText('Good output units'), { target: { value: '8' } });
    fireEvent.click(d.getByRole('button', { name: 'Receive output' }));
    await waitFor(() => expect(posts('/work-orders/wo-consumed/output')).toHaveLength(1));
    expect(posts('/work-orders/wo-consumed/output')[0].body).toEqual({ binId: 'FG-B1', quantity: 8, scrap: 2, scrapReason: 'Tool wear' });
  });
  it('shows downtime already logged against a work order', async () => {
    await signIn('PLANNER');
    await openWorkspace(/Work orders/);
    expect(await screen.findByText('35 min')).toBeTruthy();
  });
});
describe('procurement', () => {
  it('rejects a past receipt date and malformed lines with specific messages, then submits a valid order', async () => {
    await signIn('PROCUREMENT');
    const open = await screen.findByRole('button', { name: 'New purchase order' });
    await waitFor(() => expect((open as HTMLButtonElement).disabled).toBe(false));
    fireEvent.click(open);
    const d = dialog();
    await d.findByRole('option', { name:/NORTHSTAR/i });
    fireEvent.change(d.getByLabelText('Supplier'), { target: { value: 'NORTHSTAR' } });
    fireEvent.change(d.getByLabelText('Expected receipt date'), { target: { value: '2020-01-01' } });
    fireEvent.change(d.getByLabelText(/^Lines/), { target: { value: 'AL-001,10,0.12' } });
    fireEvent.click(d.getByRole('button', { name: 'Create purchase order' }));
    expect(d.getByRole('alert').textContent).toContain('cannot be in the past');
    fireEvent.change(d.getByLabelText('Expected receipt date'), { target: { value: future.slice(0, 10) } });
    fireEvent.change(d.getByLabelText(/^Lines/), { target: { value: 'AL-001,10' } });
    fireEvent.click(d.getByRole('button', { name: 'Create purchase order' }));
    expect(d.getByRole('alert').textContent).toMatch(/Line 1/);
    fireEvent.change(d.getByLabelText(/^Lines/), { target: { value: 'AL-001,10,0.12' } });
    fireEvent.click(d.getByRole('button', { name: 'Create purchase order' }));
    await waitFor(() => expect(posts('/purchase-orders')).toHaveLength(1));
    expect(posts('/purchase-orders')[0].body).toMatchObject({ supplierId: 'NORTHSTAR', warehouseId: 'PUN-RAW', lines: [{ itemId: 'AL-001', quantity: 10, unitCostPaise: 12 }] });
  });
  it('rejects spreadsheet-formula supplier names', async () => {
    await signIn('PROCUREMENT');
    fireEvent.click(await screen.findByRole('button', { name: 'New supplier' }));
    const d = dialog();
    fireEvent.change(d.getByLabelText('Supplier code'), { target: { value: 'sup-1' } });
    fireEvent.change(d.getByLabelText('Supplier name'), { target: { value: '=HYPERLINK("x")' } });
    fireEvent.change(d.getByLabelText('Lead time in days'), { target: { value: '4' } });
    fireEvent.click(d.getByRole('button', { name: 'Create supplier' }));
    const message = d.getByRole('alert').textContent!;
    expect(message).toContain('capital letters');
    expect(message).toContain('leading');
    expect(posts('/suppliers')).toHaveLength(0);
  });
  it('shows a rotated webhook secret once, without an idempotency key', async () => {
    await signIn('PROCUREMENT');
    fireEvent.click(await screen.findByRole('button', { name: 'Rotate webhook key' }));
    fireEvent.click(dialog().getByRole('button', { name: 'Rotate webhook key' }));
    const secret = await screen.findByLabelText('New webhook secret');
    expect(secret.textContent).toBe('a'.repeat(64));
    const call = posts('/suppliers/NORTHSTAR/webhook-key/rotate')[0];
    expect(call.headers.get('idempotency-key')).toBeNull();
    expect(screen.getByText(/previous secret stops working immediately/)).toBeTruthy();
  });
});
describe('finance', () => {
  it('shows the reporting window and loads the executive overview', async () => {
    await signIn('FINANCE');
    await screen.findByRole('heading', { name: 'Operations overview' });
    expect(await screen.findByLabelText('From')).toBeTruthy();
    expect(await screen.findByText('No itemised downtime in this window')).toBeTruthy();
    fireEvent.change(screen.getByLabelText('To'), { target: { value: '2026-11-30' } });
    await waitFor(() => expect(calls.some(c => c.path.includes('/analytics?to=2026-11-30T23%3A59%3A59.000Z'))).toBe(true));
  });
});
