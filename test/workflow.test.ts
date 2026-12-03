import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { app } from '../api/app';
import { db, queryStats } from '../api/core';
import { passwordHash } from '../api/auth';
import { contract, fixtureClient } from './support';

const fixtures = fixtureClient();

const root = request(app);
const api = '/api/v1';
const suffix = randomUUID().slice(0, 8).toUpperCase();
const raw = 'WF-RAW-' + suffix;
const finished = 'WF-FG-' + suffix;
const roles = ['procurement', 'supplier', 'warehouse', 'planner', 'quality', 'finance'] as const;
type Role = typeof roles[number];
const tokens: Partial<Record<Role, string>> = {};
const get = (role: Role, path: string) => root.get(api + path).set('authorization', 'Bearer ' + tokens[role]);
const post = (role: Role, path: string, body: object = {}) => root.post(api + path).set('authorization', 'Bearer ' + tokens[role]).set('idempotency-key', randomUUID()).send(body);
const tomorrow = () => new Date(Date.now() + 86400000).toISOString();
let bomId = '', lotId = '', work = '', batch = '';

async function newOrder(quantity: number) {
  const res = await post('planner', '/work-orders', { bomId, warehouseId: 'PUN-RAW', quantity });
  contract('post /work-orders', res);
  return res.body.data.id as string;
}
async function toReleased(quantity: number) {
  const id = await newOrder(quantity);
  contract('post /work-orders/:id/reserve', await post('planner', '/work-orders/' + id + '/reserve'));
  contract('post /work-orders/:id/release', await post('planner', '/work-orders/' + id + '/release'));
  return id;
}
const lot = () => db.lot.findUniqueOrThrow({ where: { id: lotId } });

beforeAll(async () => {
  for (const role of roles) {
    const res = await root.post(api + '/auth/login').set('X-Forwarded-For', '198.51.100.' + (1 + Math.floor(Math.random() * 250))).send({ email: role + '@demo.supplysphere.test', password: process.env.DEMO_PASSWORD });
    expect(res.status, JSON.stringify(res.body)).toBe(200);
    tokens[role] = res.body.data.accessToken;
  }
  await fixtures.item.create({ data: { id: raw, name: 'Workflow raw material', baseUnit: 'ea', kind: 'RAW', safetyStock: 0, conversions: { create: { unit: 'ea', multiplier: 1 } } } });
  await fixtures.item.create({ data: { id: finished, name: 'Workflow product', baseUnit: 'ea', kind: 'FINISHED', safetyStock: 0, conversions: { create: { unit: 'ea', multiplier: 1 } } } });
});
afterAll(async () => { await Promise.all([db.$disconnect(),fixtures.$disconnect()]); });

describe.sequential('typed contracts across the production chain', () => {
  it('procures and receives raw material', async () => {
    const created = await post('procurement', '/purchase-orders', { supplierId: 'NORTHSTAR', warehouseId: 'PUN-RAW', dueAt: tomorrow(), lines: [{ itemId: raw, quantity: 1000, unitCostPaise: 1 }] });
    contract('post /purchase-orders', created);
    const id = created.body.data.id as string;
    contract('post /purchase-orders/:id/approve', await post('finance', '/purchase-orders/' + id + '/approve'));
    contract('post /purchase-orders/:id/acknowledge', await post('supplier', '/purchase-orders/' + id + '/acknowledge'));
    const receipt = await post('warehouse', '/receipts', { orderId: id, lineId: created.body.data.lines[0].id, binId: 'RAW-A1', quantity: 1000, deliveryReference: 'WF-INITIAL' });
    contract('post /receipts', receipt);
    lotId = receipt.body.data.lot.id;
  });
  it('creates a BOM and plans a shortfall with a dated, late suggested order', async () => {
    const created = await post('planner', '/boms', { itemId: finished, version: 1, minutesPerUnit: 10, lines: [{ itemId: raw, quantity: 5, unit: 'ea' }] });
    contract('post /boms', created);
    bomId = created.body.data.id;
    const plan = await post('planner', '/planning', { bomId, warehouseId: 'PUN-RAW', units: 300, availableMinutes: 2000, needByDay: 1 });
    contract('post /planning', plan);
    const row = plan.body.data.materials[0];
    expect(row).toMatchObject({ itemId: raw, gross: 1500, available: 1000, shortage: 500, firstCoveredDay: null });
    const leadDays = (await db.supplier.aggregate({ where:{plantId:'PUNE',active:true}, _max:{leadDays:true} }))._max.leadDays ?? 7;
    expect(row.suggestedOrder).toEqual({ quantity: 500, orderByDay: Math.max(0,1-leadDays), lateByDays: Math.max(0,leadDays-1) });
    expect(plan.body.data).toMatchObject({ requiredMinutes: 3000, capacityShortfallMinutes: 1000, maxUnitsInCapacity: 200 });
    expect(plan.body.data.forecast.method).toBe('moving-average-3');
    expect((await post('planner', '/planning', { bomId, warehouseId: 'PUN-RAW', units: 1, availableMinutes: 1, needByDay: 31 })).status).toBe(422);
  });
  it('aggregates 201 inbound lines by due day and uses a lead-time fallback without open orders', async () => {
    const plan = {bomId,warehouseId:'PUN-RAW',units:250,availableMinutes:300,needByDay:0};
    const before = await post('planner','/planning',plan).expect(200);
    expect(before.body.data.materials[0].incoming).toBe(0);
    expect(before.body.data.materials[0].suggestedOrder.lateByDays).toBeGreaterThan(0);
    const orderIds = Array.from({length:201}, (_, i) => 'WF-INBOUND-'+suffix+'-'+i);
    await db.purchaseOrder.createMany({data:orderIds.map(id=>({id,warehouseId:'PUN-RAW',departmentId:'OPS',supplierId:'NORTHSTAR',dueAt:new Date(tomorrow()),status:'APPROVED'}))});
    await db.purchaseLine.createMany({data:orderIds.map(orderId=>({orderId,itemId:raw,quantity:3,unitCostPaise:1}))});
    const response = await post('planner','/planning',plan).expect(200);
    expect(response.body.data.materials[0]).toMatchObject({incoming:603,needByShortage:250,shortage:0,firstCoveredDay:1});
  });
  it('pages through more than 100 scoped supplier and item choices and rejects a past due date', async () => {
    const prefix = 'ZZ-CAT-' + suffix + '-';
    const ids = Array.from({length:101}, (_, index) => prefix + String(index).padStart(3,'0'));
    const plantId = 'CAT-PLANT-'+suffix;
    const departmentId = 'CAT-DEPT-'+suffix;
    const email = 'catalog-'+suffix.toLowerCase()+'@demo.supplysphere.test';
    const password = process.env.DEMO_PASSWORD!;
    await fixtures.plant.create({data:{id:plantId,name:'Synthetic catalog plant',departments:{ create:{id:departmentId,name:'Synthetic procurement'} }}});
    await fixtures.user.create({data:{email,name:'Synthetic purchaser',role:'PROCUREMENT',plantId,departmentId,
      warehouseIds:[],passwordHash:passwordHash(password)}});
    await db.supplier.createMany({data:ids.map(id=>({id,name:id,leadDays:7,plantId}))});
    await fixtures.item.createMany({data:ids.map(id=>({id,name:id,kind:'FINISHED',baseUnit:'ea',safetyStock:0}))});
    const auth = await root.post(api+'/auth/login').send({email,password}).expect(200);
    const read = (path:string) => root.get(api+path).set('authorization','Bearer '+auth.body.data.accessToken);
    for (const path of ['/suppliers','/items']) {
      const first = await read(path+'?limit=100').expect(200);
      const second = await read(path+'?limit=100&offset=100').expect(200);
      expect(first.body.data).toHaveLength(100);
      expect(second.body.data.some((row:{id:string})=>row.id===ids[100])).toBe(true);
      expect(second.body.meta.offset).toBe(100);
    }
    await get('supplier','/items').expect(403);
    const past = await post('procurement','/purchase-orders',{supplierId:ids[100],warehouseId:'PUN-RAW',
      dueAt:'2020-01-01T00:00:00.000Z',lines:[{itemId:raw,quantity:1,unitCostPaise:1}]});
    expect(past.status).toBe(422);
    expect(past.body.error.code).toBe('PAST_DUE_DATE');
  });
  it('issues less than reserved and returns the difference to free stock with a variance audit', async () => {
    work = await toReleased(10);
    expect(await lot()).toMatchObject({ onHand: 1000, reserved: 50 });
    const issued = await post('warehouse', '/work-orders/' + work + '/consume', { actuals: [{ itemId: raw, quantity: 45 }] });
    contract('post /work-orders/:id/consume', issued);
    expect(await lot()).toMatchObject({ onHand: 955, reserved: 0 });
    expect(await db.reservation.findUniqueOrThrow({ where: { orderId_lotId: { orderId: work, lotId } } })).toMatchObject({ quantity: 50, consumed: 45, status: 'CONSUMED' });
    const moves = await db.ledger.findMany({ where: { ref: work, type: { in: ['CONSUME', 'UNRESERVE'] } }, orderBy: { type: 'asc' } });
    expect(moves.map(m => [m.type, m.quantityDelta, m.reservedDelta])).toEqual([['CONSUME', -45, -45], ['UNRESERVE', 0, -5]]);
    const audit = await db.audit.findFirstOrThrow({ where: { target: work, action: 'CONSUMED' } });
    expect(audit.details).toEqual({ variance: [{ itemId: raw, reserved: 50, consumed: 45 }] });
    contract('get /inventory/reconciliation', await get('warehouse', '/inventory/reconciliation'));
    expect((await get('warehouse', '/inventory/reconciliation')).body.data).toEqual([]);
  });
  it('rejects over-issue, unknown components and duplicate lines without touching stock', async () => {
    const id = await toReleased(4);
    const before = await lot();
    for (const [body, code] of [
      [{ actuals: [{ itemId: raw, quantity: 21 }] }, 'OVER_ISSUE'],
      [{ actuals: [{ itemId: 'NOT-A-COMPONENT', quantity: 1 }] }, 'INVALID_COMPONENT']
    ] as const) {
      const res = await post('warehouse', '/work-orders/' + id + '/consume', body);
      expect(res.status, JSON.stringify(res.body)).toBe(422);
      expect(res.body.error.code).toBe(code);
    }
    expect((await post('warehouse', '/work-orders/' + id + '/consume', { actuals: [{ itemId: raw, quantity: 1 }, { itemId: raw, quantity: 2 }] })).status).toBe(422);
    expect((await post('warehouse', '/work-orders/' + id + '/consume', { actuals: [{ itemId: raw, quantity: -1 }] })).status).toBe(422);
    expect((await post('warehouse', '/work-orders/' + id + '/consume', { unexpected: true })).status).toBe(422);
    expect((await post('planner', '/work-orders/' + id + '/consume')).status).toBe(403);
    expect(await lot()).toMatchObject({ onHand: before.onHand, reserved: before.reserved });
    const full = await post('warehouse', '/work-orders/' + id + '/consume');
    contract('post /work-orders/:id/consume', full);
    expect(await lot()).toMatchObject({ onHand: before.onHand - 20, reserved: before.reserved - 20 });
    expect(await db.reservation.findUniqueOrThrow({ where: { orderId_lotId: { orderId: id, lotId } } })).toMatchObject({ consumed: 20, status: 'CONSUMED' });
  });
  it('issuing zero returns the whole reservation, and cancel releases a reservation', async () => {
    const id = await toReleased(2);
    contract('post /work-orders/:id/consume', await post('warehouse', '/work-orders/' + id + '/consume', { actuals: [{ itemId: raw, quantity: 0 }] }));
    expect(await db.reservation.findUniqueOrThrow({ where: { orderId_lotId: { orderId: id, lotId } } })).toMatchObject({ consumed: 0, status: 'CANCELED' });
    const zeroIssue = await post('planner', '/work-orders/' + id + '/output', { binId:'FG-B1', quantity:1 });
    expect(zeroIssue.status).toBe(409);
    expect(zeroIssue.body.error.code).toBe('INSUFFICIENT_ISSUE');
    expect(await db.batch.count({ where:{orderId:id} })).toBe(0);
    const other = await newOrder(3);
    await post('planner', '/work-orders/' + other + '/reserve').expect(200);
    const held = (await lot()).reserved;
    contract('post /work-orders/:id/cancel', await post('planner', '/work-orders/' + other + '/cancel'));
    expect((await lot()).reserved).toBe(held - 15);
    expect((await post('planner', '/work-orders/' + other + '/cancel')).status).toBe(409);
    expect((await db.ledger.findMany({ where: { lotId } })).reduce((s, m) => s + m.reservedDelta, 0)).toBe((await lot()).reserved);
  });
  it('cancels a zero-issue order with a timestamp and rejects cancellation after physical issue', async () => {
    const empty = await toReleased(1);
    await post('warehouse','/work-orders/'+empty+'/consume',{actuals:[{itemId:raw,quantity:0}]}).expect(200);
    const canceled = await post('planner','/work-orders/'+empty+'/cancel').expect(200);
    expect(canceled.body.data).toMatchObject({status:'CANCELED',canceledAt:expect.any(String)});
    expect(await db.reservation.count({where:{orderId:empty,status:'HELD'}})).toBe(0);
    await post('planner','/work-orders/'+work+'/cancel').expect(409);
  });
  it('gates legacy batch release and dispatch on recorded issue and preserves the finished lot', async () => {
    const historical = await fixtures.$transaction(async tx => {
      const order = await tx.workOrder.create({data:{bomId,warehouseId:'PUN-RAW',departmentId:'OPS',
        quantity:1,status:'COMPLETE'}});
      const batch = await tx.batch.create({data:{orderId:order.id,quantity:1}});
      const stock = await tx.lot.create({data:{itemId:finished,binId:'FG-B1',onHand:0,batchId:batch.id}});
      await tx.ledger.create({data:{lotId:stock.id,type:'OUTPUT',quantityDelta:1,reservedDelta:0,ref:batch.id,actorId:'fixture'}});
      return {batch,stock};
    });
    const route = '/batches/'+historical.batch.id;
    await post('quality',route+'/inspections',{result:'PASS',notes:'Synthetic legacy inspection'}).expect(200);
    const release = await post('quality',route+'/release',{reason:'Synthetic review'}).expect(409);
    expect(release.body.error.code).toBe('INSUFFICIENT_ISSUE');
    await fixtures.batch.update({where:{id:historical.batch.id},data:{status:'RELEASED'}});
    const dispatch = await post('warehouse',route+'/dispatch',{destination:'Synthetic destination'}).expect(409);
    expect(dispatch.body.error.code).toBe('INSUFFICIENT_ISSUE');
    expect(await db.shipment.count({where:{batchId:historical.batch.id}})).toBe(0);
    expect((await db.lot.findUniqueOrThrow({where:{id:historical.stock.id}})).onHand).toBe(1);
  });
  it('uses bounded SQL statements for a 43-lot issue and pages full receipt lineage', async () => {
    const material = 'MULTI-'+suffix;
    const lotIds = Array.from({length:43},(_,i)=>'MULTI-LOT-'+suffix+'-'+String(i).padStart(2,'0'));
    await fixtures.$transaction(async tx=>{
      await tx.item.create({data:{id:material,name:'Multi-lot fixture',kind:'RAW',baseUnit:'ea',safetyStock:0,
        conversions:{create:{unit:'ea',multiplier:1}}}});
      const po = await tx.purchaseOrder.create({data:{supplierId:'NORTHSTAR',warehouseId:'PUN-RAW',departmentId:'OPS',
        status:'RECEIVED',dueAt:new Date(tomorrow()),lines:{create:{itemId:material,quantity:43,received:43,unitCostPaise:1}}},include:{lines:true}});
      await tx.receipt.createMany({data:lotIds.map(id=>({id:'REC-'+id,orderId:po.id,lineId:po.lines[0].id,quantity:1,
        deliveryReference:id,receivedBinId:'RAW-A1'}))});
      await tx.lot.createMany({data:lotIds.map(id=>({id,itemId:material,binId:'RAW-A1',onHand:0,receiptId:'REC-'+id}))});
      await tx.ledger.createMany({data:lotIds.map(id=>({lotId:id,type:'RECEIPT',quantityDelta:1,reservedDelta:0,actorId:'fixture',ref:'REC-'+id}))});
    });
    const bom = await post('planner','/boms',{itemId:finished,version:9,minutesPerUnit:1,lines:[{itemId:material,unit:'ea',quantity:1}]}).expect(200);
    const made = await post('planner','/work-orders',{bomId:bom.body.data.id,warehouseId:'PUN-RAW',quantity:43}).expect(200);
    const route = '/work-orders/'+made.body.data.id;
    let before = queryStats.count;
    await post('planner',route+'/reserve').expect(200);
    const reserveQueries = queryStats.count-before;
    expect(reserveQueries).toBeLessThan(25);
    await post('planner',route+'/release').expect(200);
    before = queryStats.count;
    await post('warehouse',route+'/consume').expect(200);
    const issueQueries = queryStats.count-before;
    expect(issueQueries).toBeLessThan(25);
    const output = await post('planner',route+'/output',{binId:'FG-B1',quantity:43}).expect(200);
    const trace = '/batches/'+output.body.data.id+'/trace';
    const pageOne = await get('quality',trace).expect(200);
    const pageTwo = await get('quality',trace+'?offset=40').expect(200);
    expect(pageOne.body.data.tracePage).toEqual({offset:0,limit:40,hasMore:true});
    expect(pageTwo.body.data.tracePage).toEqual({offset:40,limit:40,hasMore:false});
    const lineage = [...pageOne.body.data.order.reservations,...pageTwo.body.data.order.reservations];
    expect(lineage.map(row=>row.lot.receipt.id)).toEqual(lotIds.map(id=>'REC-'+id));
    console.log('43-lot regression:',reserveQueries,'reserve SQL statements,',issueQueries,'issue SQL statements, and 40 + 3 trace rows.');
  });
  it('records itemised downtime and scrap with reasons', async () => {
    contract('post /work-orders/:id/downtime', await post('planner', '/work-orders/' + work + '/downtime', { minutes: 20, reason: 'Tool change' }));
    await post('planner', '/work-orders/' + work + '/downtime', { minutes: 15, reason: 'tool change' }).expect(200);
    expect(await db.downtime.count({ where: { orderId: work } })).toBe(2);
    expect((await post('planner', '/work-orders/' + work + '/downtime', { minutes: 0, reason: 'x' })).status).toBe(422);
    const bin = { binId: 'FG-B1' };
    expect((await post('planner', '/work-orders/' + work + '/output', { ...bin, quantity: 8, scrap: 2 })).status).toBe(422);
    const over = await post('planner', '/work-orders/' + work + '/output', { ...bin, quantity: 9, scrap: 2, scrapReason: 'Tool wear' });
    expect(over.status).toBe(409);
    expect(over.body.error.code).toBe('OVER_OUTPUT');
    const insufficient = await post('planner', '/work-orders/' + work + '/output', { ...bin, quantity:10 });
    expect(insufficient.status).toBe(409);
    expect(insufficient.body.error.code).toBe('INSUFFICIENT_ISSUE');
    const output = await post('planner', '/work-orders/' + work + '/output', { ...bin, quantity: 8, scrap: 2, scrapReason: 'Tool wear' });
    contract('post /work-orders/:id/output', output);
    expect(output.body.data).toMatchObject({ quantity: 8, scrap: 2, scrapReason: 'Tool wear', status: 'HOLD' });
    batch = output.body.data.id;
    await expect(fixtures.$executeRaw`UPDATE "Downtime" SET "minutes" = 1 WHERE "orderId" = ${work}`).rejects.toThrow(/append only/);
  });
  it('calculates historical stock from ledger entries as of the cutoff, grouped by base unit', async () => {
    const itemId = 'WF-HISTORY-'+suffix;
    const lotId = 'WF-LOT-'+suffix;
    const unit = 'unit-'+suffix;
    await fixtures.item.create({data:{id:itemId,name:'Synthetic historical lot',kind:'RAW',baseUnit:unit,safetyStock:0}});
    await fixtures.$transaction(async tx => {
      const createdAt = new Date('2000-01-01T00:00:00Z');
      const order = await tx.purchaseOrder.create({ data:{supplierId:'NORTHSTAR',warehouseId:'PUN-RAW',departmentId:'OPS',
        status:'RECEIVED',dueAt:createdAt,createdAt,lines:{create:{itemId,quantity:10,received:10,unitCostPaise:1}}},include:{lines:true}});
      const receipt = await tx.receipt.create({data:{orderId:order.id,lineId:order.lines[0].id,quantity:10,receivedAt:createdAt,
        deliveryReference:'HISTORICAL-FIXTURE',receivedBinId:'RAW-A1'}});
      await tx.lot.create({data:{id:lotId,itemId,binId:'RAW-A1',receiptId:receipt.id,onHand:0,createdAt}});
      await tx.ledger.createMany({data:[
        {lotId,actorId:'test',ref:lotId,type:'RECEIPT',quantityDelta:10,reservedDelta:0,createdAt:new Date('2000-01-01T00:00:00Z')},
        {lotId,actorId:'test',ref:lotId,type:'ADJUSTMENT',quantityDelta:-4,reservedDelta:0,createdAt:new Date('2000-01-03T00:00:00Z')}
      ]});
    });
    const historical = await get('finance','/analytics?to=2000-01-02T00:00:00.000Z').expect(200);
    expect(historical.body.data.inventoryAging).toContainEqual({unit,buckets:{'0–30':10,'31–60':0,'61–90':0,'91+':0}});
    const later = await get('finance','/analytics?to=2000-01-04T00:00:00.000Z').expect(200);
    expect(later.body.data.inventoryAging).toContainEqual({unit,buckets:{'0–30':6,'31–60':0,'61–90':0,'91+':0}});
  });
  it('uses cancellation cutoff and event dates for historical fulfillment and downtime', async () => {
    const history = await fixtures.workOrder.create({data:{bomId,warehouseId:'PUN-RAW',departmentId:'OPS',
      quantity:1,status:'CANCELED',createdAt:new Date('2003-01-01T00:00:00Z'),canceledAt:new Date('2003-04-01T00:00:00Z'),downtimeMin:23}});
    await fixtures.downtime.createMany({data:[
      {orderId:history.id,actorId:'fixture',createdAt:new Date('2003-02-01T00:00:00Z'),minutes:7,reason:'Historical stop'},
      {orderId:history.id,actorId:'fixture',createdAt:new Date('2003-03-01T00:00:00Z'),minutes:11,reason:'Historical stop'}
    ]});
    const before = await get('finance','/analytics?from=2003-01-01T00:00:00Z&to=2003-03-31T00:00:00Z').expect(200);
    expect(before.body.data.fulfillment).toMatchObject({orders:1,shipped:0,open:1});
    const after = await get('finance','/analytics?from=2003-01-01T00:00:00Z&to=2003-04-01T00:00:00Z').expect(200);
    expect(after.body.data.fulfillment.orders).toBe(0);
    const window = await get('finance','/analytics?from=2003-02-01T00:00:00Z&to=2003-02-28T00:00:00Z').expect(200);
    expect(window.body.data.downtime).toEqual({downtimeMinutes:7,affectedOrders:1,byReason:[{reason:'historical stop',minutes:7,events:1}]});
    const all = await get('finance','/analytics').expect(200);
    expect(all.body.data.downtime.byReason).toContainEqual({reason:'recorded before itemised downtime',minutes:5,events:1});
  });
  it('windows analytics, reports scrap and downtime reasons, and flags nothing as truncated', async () => {
    const all = await get('finance', '/analytics');
    contract('get /analytics', all);
    expect(all.body.data.productionYield.scrap).toBeGreaterThanOrEqual(2);
    expect(all.body.data.downtime.byReason).toEqual(expect.arrayContaining([expect.objectContaining({ reason: 'tool change', minutes: expect.any(Number) })]));
    expect(all.body.data.scope).toMatchObject({ truncated: false, from: null, to: null });
    const future = await get('finance', '/analytics?from=' + encodeURIComponent(new Date(Date.now() + 86400000 * 30).toISOString()));
    contract('get /analytics', future);
    expect(future.body.data.fulfillment.orders).toBe(0);
    expect(future.body.data.downtime.byReason).toEqual([]);
    const past = await get('finance', '/analytics?to=1999-01-01T00:00:00.000Z');
    expect(past.body.data.supplierPerformance).toEqual([]);
    expect(past.body.data.productionYield).toMatchObject({ planned: 0, output: 0, yieldPercent: null });
    expect((await get('finance', '/analytics?from=2026-12-02T00:00:00.000Z&to=2026-12-01T00:00:00.000Z')).status).toBe(422);
    expect((await get('finance', '/analytics?from=yesterday')).status).toBe(422);
    expect((await get('finance', '/analytics?unknown=1')).status).toBe(422);
    expect((await get('warehouse', '/analytics')).status).toBe(403);
  });
  it('holds, inspects, releases and dispatches, keeping inspection history append-only', async () => {
    const fail = await post('quality', '/batches/' + batch + '/inspections', { result: 'FAIL', notes: 'Burr on flange' });
    contract('post /batches/:id/inspections', fail);
    await post('quality', '/batches/' + batch + '/inspections', { result: 'PASS', notes: 'Reworked' }).expect(200);
    contract('post /batches/:id/hold', await post('quality', '/batches/' + batch + '/hold', { reason: 'Customer audit' }));
    expect((await post('quality', '/batches/' + batch + '/release', { reason: 'Too early' })).status).toBe(409);
    await post('quality', '/batches/' + batch + '/inspections', { result: 'PASS', notes: 'Audit complete' }).expect(200);
    contract('post /batches/:id/release', await post('quality', '/batches/' + batch + '/release', { reason: 'Final inspection passed' }));
    await expect(fixtures.$executeRaw`UPDATE "Inspection" SET "result" = 'PASS' WHERE "batchId" = ${batch}`).rejects.toThrow(/append only/);
    contract('post /batches/:id/dispatch', await post('warehouse', '/batches/' + batch + '/dispatch', { destination: 'Synthetic customer' }));
    const trace = await get('quality', '/batches/' + batch + '/trace');
    contract('get /batches/:id/trace', trace);
    expect(trace.body.data.order.reservations).toEqual([expect.objectContaining({ lotId, quantity: 50, consumed: 45 })]);
    expect(trace.body.data.inspections.length).toBeGreaterThanOrEqual(4);
  });
  it('serves every list, lookup and exchange endpoint in its documented shape', async () => {
    const supplier = 'WF-' + suffix;
    contract('post /suppliers', await post('procurement', '/suppliers', { id: supplier, name: 'Workflow supplier', leadDays: 6 }));
    const rotated = await post('procurement', '/suppliers/' + supplier + '/webhook-key/rotate');
    contract('post /suppliers/:id/webhook-key/rotate', rotated);
    contract('post /integrations/suppliers/import', await post('procurement', '/integrations/suppliers/import', { format: 'csv', content: 'id,name,leadDays\n' + supplier + ',Workflow supplier,6' }));
    contract('get /integrations/suppliers/export', await get('procurement', '/integrations/suppliers/export?format=csv'));
    contract('post /inventory/adjustments', await post('warehouse', '/inventory/adjustments', { lotId, quantityDelta: 1, reason: 'Cycle count' }));
    contract('get /integrations/scan', await get('warehouse', '/integrations/scan?format=barcode&code=' + lotId));
    const reads: [Role, string, string][] = [
      ['warehouse', '/catalog', 'get /catalog'], ['planner', '/items','get /items'], ['procurement', '/suppliers', 'get /suppliers'], ['finance', '/purchase-orders', 'get /purchase-orders'],
      ['warehouse', '/receipts', 'get /receipts'], ['warehouse', '/inventory', 'get /inventory'], ['warehouse', '/ledger', 'get /ledger'],
      ['planner', '/boms', 'get /boms'], ['planner', '/work-orders', 'get /work-orders'], ['quality', '/batches', 'get /batches'], ['finance', '/jobs', 'get /jobs']
    ];
    for (const [role, path, key] of reads) contract(key, await get(role, path + (path === '/catalog' ? '' : '?limit=100')));
    for (const [path, key] of [['/health', 'get /health'], ['/ready', 'get /ready']] as const) contract(key, await root.get(api + path));
  });
  it('rejects every session-bound read without credentials', async () => {
    for (const path of ['/catalog', '/suppliers', '/inventory', '/analytics', '/work-orders']) expect((await root.get(api + path)).status, path).toBe(401);
  });
});
