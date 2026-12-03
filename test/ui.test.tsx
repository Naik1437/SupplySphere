// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ActionForm, ErrorText, Pager, QueryView, State, Table, usePage } from '../app/components/shared';
import { ApiError, type Analytics, type Catalog, type Plan, type Session } from '../app/components/client';
import { Executive, PlanResult } from '../app/components/workspaces';
import { issuePayload } from '../app/components/forms';

afterEach(cleanup);
const wrap = (node: React.ReactNode) => <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}>{node}</QueryClientProvider>;

it('provides semantic table headers and a keyboard reachable scroll region',()=>{
  render(<Table rows={[{id:'lot-1',name:'Aluminium'}]} columns={[{title:'Material',cell:row=>row.name}]}/>);
  expect(screen.getByRole('columnheader',{name:'Material'}).getAttribute('scope')).toBe('col');
  expect(screen.getByRole('region').getAttribute('tabindex')).toBe('0');
  expect(screen.getByRole('cell',{name:'Aluminium'})).toBeTruthy();
});
it('renders errors, empty records, and a hold status with text',()=>{
  render(<><ErrorText error={new Error('Service unavailable')}/><Table rows={[]} columns={[]} /><State value="HOLD"/></>);
  expect(screen.getByRole('alert').textContent).toContain('Service unavailable');
  expect(screen.getByText('No matching records')).toBeTruthy();
  expect(screen.getByText('hold')).toBeTruthy();
});
describe('data states', () => {
  it('announces loading, shows an error with a working retry, then shows content', () => {
    const refetch = vi.fn();
    const { rerender } = render(<QueryView query={{ isPending: true, isError: false, error: null, refetch }}>content</QueryView>);
    expect(screen.getByRole('status').textContent).toContain('Loading');
    rerender(<QueryView query={{ isPending: false, isError: true, error: new ApiError(503, 'Planning is down', 'req-1'), refetch }}>content</QueryView>);
    expect(screen.getByRole('alert').textContent).toContain('Planning is down');
    expect(screen.getByText('Request req-1')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(refetch).toHaveBeenCalled();
    rerender(<QueryView query={{ isPending: false, isError: false, error: null, refetch }}>content</QueryView>);
    expect(screen.getByText('content')).toBeTruthy();
  });
  it('disables paging at the ends and uses accessible button names', () => {
    function Harness({ count }: { count: number }) { const page = usePage('/x'); return <Pager page={page} count={count} />; }
    render(<Harness count={12} />);
    expect((screen.getByRole('button', { name: 'Previous page' }) as HTMLButtonElement).disabled).toBe(true);
    const next = screen.getByRole('button', { name: 'Next page' }) as HTMLButtonElement;
    expect(next.disabled).toBe(false);
    fireEvent.click(next);
    expect((screen.getByRole('button', { name: 'Previous page' }) as HTMLButtonElement).disabled).toBe(false);
  });
});
describe('action forms', () => {
  const action = { title: 'Save', path: '/things', fields: [{ name: 'quantity', label: 'Quantity', type: 'number' as const }], payload: (v: Record<string, string>) => { if (Number(v.quantity) > 5) throw new Error('Quantity above the limit'); return { quantity: Number(v.quantity) }; } };
  it('shows a visible validation error and does not call the API', () => {
    const request = vi.fn();
    render(wrap(<ActionForm action={action} request={request as never}/>));
    fireEvent.change(screen.getByLabelText('Quantity'), { target: { value: '9' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(screen.getByRole('alert').textContent).toContain('Quantity above the limit');
    expect(request).not.toHaveBeenCalled();
  });
  it('sends the payload with an idempotency key and reuses the key when the same payload is retried', async () => {
    const request = vi.fn().mockRejectedValueOnce(new ApiError(503, 'Try again')).mockResolvedValue({});
    render(wrap(<ActionForm action={action} request={request as never}/>));
    fireEvent.change(screen.getByLabelText('Quantity'), { target: { value: '3' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(screen.getByRole('alert').textContent).toContain('Try again'));
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(request).toHaveBeenCalledTimes(2));
    const [first, second] = request.mock.calls.map(c => c[1]);
    expect(first).toMatchObject({ body: { quantity: 3 }, mutation: true });
    expect(second.operationId).toBe(first.operationId);
    fireEvent.change(screen.getByLabelText('Quantity'), { target: { value: '4' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(request).toHaveBeenCalledTimes(3));
    expect(request.mock.calls[2][1].operationId).not.toBe(first.operationId);
  });
  it('renders one number field per component for material issue', () => {
    const components = [{ itemId: 'AL-001', reserved: 800, name: 'Aluminium', unit: 'g' }];
    const issue = { title: 'Issue materials', path: '/x', fields: components.map(c => ({ name: 'actual:' + c.itemId, label: 'Actual ' + c.name + ' used', type: 'number' as const, initial: c.reserved, min: 0 })), payload: (v: Record<string, string>) => issuePayload(v, components) };
    const request = vi.fn().mockResolvedValue({});
    render(wrap(<ActionForm action={issue} request={request as never}/>));
    expect((screen.getByLabelText('Actual Aluminium used') as HTMLInputElement).value).toBe('800');
    fireEvent.change(screen.getByLabelText('Actual Aluminium used'), { target: { value: '900' } });
    fireEvent.click(screen.getByRole('button', { name: 'Issue materials' }));
    expect(screen.getByRole('alert').textContent).toContain('only 800 is reserved');
    expect(request).not.toHaveBeenCalled();
  });
});
describe('planning result', () => {
  const plan: Plan = {
    materials: [
      { itemId: 'AL-001', gross: 100, available: 20, incoming: 30, shortage: 50, needByShortage: 50, reorderPoint: 90, belowReorderPoint: true, coverDays: 4, firstCoveredDay: null, suggestedOrder: { quantity: 80, orderByDay: 0, lateByDays: 5 } },
      { itemId: 'BR-021', gross: 4, available: 40, incoming: 0, shortage: 0, needByShortage: 0, reorderPoint: 10, belowReorderPoint: false, coverDays: null, firstCoveredDay: 0, suggestedOrder: null }
    ],
    nextPeriodForecast: 30, forecast: { method: 'moving-average-3', value: 30, trendValue: 41.5, periodsUsed: 3, backtestMapePercent: 12.5 },
    requiredMinutes: 480, availableMinutes: 360, capacityShortfallMinutes: 120, capacityUtilizationPercent: 133.3, maxUnitsInCapacity: 18, needByDay: 0, assumptions: ['One line.']
  };
  it('lists suggested orders with late timing, trend and assumptions', () => {
    render(<PlanResult result={plan}/>);
    expect(screen.getByText('Suggested orders')).toBeTruthy();
    expect(screen.getByText('5 days late')).toBeTruthy();
    expect(screen.getByText('Not within 30 days')).toBeTruthy();
    expect(screen.getByText(/below/)).toBeTruthy();
    expect(screen.getByText(/backtest error 12.5%/)).toBeTruthy();
    expect(screen.getByText('One line.')).toBeTruthy();
  });
  it('says when nothing needs to be bought', () => {
    render(<PlanResult result={{ ...plan, materials: [plan.materials[1]] }}/>);
    expect(screen.getByText('No additional purchases are needed within the planning horizon.')).toBeTruthy();
  });
});
describe('executive dashboard', () => {
  const session: Session = { accessToken: 't', user: { id: 'u1', name: 'Finance', role: 'FINANCE', email: 'f@example.test' } };
  const catalog: Catalog = { plantId: 'PUNE', departmentId: 'OPS', items: [], warehouses: [] };
  const analytics = (truncated: boolean): Analytics => ({
    supplierPerformance: [{ supplierId: 'NORTHSTAR', receivedUnits: 10, onTimePercent: 60, acceptedPercent: 100, receipts: 2, averageDelayDays: 1.5 }],
    inventoryAging: [{ unit:'g', buckets:{ '0–30': 5, '31–60': 0, '61–90': 0, '91+': 2 } }],
    productionYield: { planned: 10, output: 8, yieldPercent: 80, scrap: 2, scrapPercent: 20 },
    fulfillment: { orders: 4, shipped: 1, open: 3, fulfillmentPercent: 25 },
    downtime: { downtimeMinutes: 45, affectedOrders: 2, byReason: [{ reason: 'tool change', minutes: 45, events: 2 }] },
    scope: { from: null, to: null, maxRecordsPerMetric: 10000, truncated }
  });
  it('shows metrics, downtime reasons and a truncation warning, and applies the reporting window', async () => {
    const request = vi.fn(async (path: string) => path.startsWith('/analytics') ? analytics(true) : []);
    render(wrap(<Executive session={session} request={request as never} catalog={catalog} open={() => {}}/>));
    await screen.findByText('tool change');
    expect(screen.getByText(/limited to the newest 10,000/)).toBeTruthy();
    expect(screen.getByText(/20 scrap|2 scrap/)).toBeTruthy();
    fireEvent.change(screen.getByLabelText('From'), { target: { value: '2026-11-01' } });
    await waitFor(() => expect(request).toHaveBeenCalledWith(expect.stringContaining('/analytics?from=2026-11-01T00%3A00%3A00.000Z'), expect.anything()));
  });
  it('shows an empty state when there is no itemised downtime', async () => {
    const empty = { ...analytics(false), downtime: { downtimeMinutes: 0, affectedOrders: 0, byReason: [] } };
    render(wrap(<Executive session={session} request={(async (path: string) => path.startsWith('/analytics') ? empty : []) as never} catalog={catalog} open={() => {}}/>));
    await screen.findByText('No itemised downtime in this window');
    expect(screen.queryByText(/limited to the newest/)).toBeNull();
  });
  it('surfaces an analytics failure with the request id and a retry', async () => {
    const request = vi.fn(async (path: string) => { if (path.startsWith('/analytics')) throw new ApiError(503, 'analytics service is temporarily unavailable.', 'req-9'); return []; });
    render(wrap(<Executive session={session} request={request as never} catalog={catalog} open={() => {}}/>));
    await screen.findByText(/temporarily unavailable/);
    expect(screen.getByText('Request req-9')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Retry' })).toBeTruthy();
  });
});
