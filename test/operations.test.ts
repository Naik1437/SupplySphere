import { createHmac, randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { app } from '../api/app';
import { db } from '../api/core';
import { fixtureClient } from './support';

const fixtures = fixtureClient();

const api = '/api/v1';
const root = request(app);
type Account = 'procurement'|'supplier'|'supplier-alt'|'warehouse'|'warehouse-alt'|'planner'|'quality'|'finance'|'finance-alt';
const names: Account[] = ['procurement','supplier','supplier-alt','warehouse','warehouse-alt','planner','quality','finance','finance-alt'];
const tokens: Partial<Record<Account,string>> = {};
const password = process.env.DEMO_PASSWORD ?? '';
const suffix = randomUUID().slice(0,8).toUpperCase();
const metal = 'TEST-AL-' + suffix;
const product = 'TEST-FG-' + suffix;
let orderId: string, rawLot: string, receiptId: string, bomId: string, winner: string, batchId: string, shipmentId: string;
const dueAt = () => new Date(Date.now()+86400000).toISOString();
const signIn = (name:Account,pw=password) => root.post(api+'/auth/login').send({email:name+'@demo.supplysphere.test',password:pw});
const from = (name:Account, path:string) => root.get(api+path).set('authorization','Bearer '+tokens[name]);
const post = (name:Account,path:string,body:object={},key:string=randomUUID()) => root.post(api+path).set('authorization','Bearer '+tokens[name]).set('idempotency-key',key).send(body);
beforeAll(async () => {
  if (!password) throw new Error('Pass the configured DEMO_PASSWORD and seed the dedicated SupplySphere database before running integration tests.');
  for (const name of names) {
    const res = await signIn(name);
    expect(res.status, JSON.stringify(res.body)).toBe(200);
    tokens[name] = res.body.data.accessToken;
  }
  await fixtures.item.create({ data: { id:metal,name:'Concurrency test raw material',baseUnit:'g',kind:'RAW',safetyStock:500,conversions:{create:[{unit:'g',multiplier:1},{unit:'kg',multiplier:1000}]}} });
  await fixtures.item.create({ data: { id:product,name:'Concurrency test output',baseUnit:'ea',kind:'FINISHED',safetyStock:0,conversions:{create:{unit:'ea',multiplier:1}}} });
});
afterAll(async () => { await Promise.all([db.$disconnect(),fixtures.$disconnect()]); });

describe.sequential('Project 15 PostgreSQL acceptance', () => {
  it('validates authentication and all six roles, with plant, warehouse and department scope', async () => {
    expect((await root.get(api+'/purchase-orders')).status).toBe(401);
    expect((await signIn('finance','not-the-password')).status).toBe(401);
    expect((await from('warehouse-alt','/inventory')).body.data.every((x:{bin:{warehouseId:string}}) => x.bin.warehouseId==='SUR-RAW')).toBe(true);
    // Look lots up by id: the newest-first list no longer reaches an old seeded lot once test stock accumulates.
    expect((await from('warehouse','/integrations/scan?format=barcode&code=LOT-AL-001-PUN-RAW')).status).toBe(200);
    expect((await from('warehouse','/integrations/scan?format=barcode&code=LOT-AL-001-PUN-AUX')).status).toBe(404);
    expect((await from('warehouse','/inventory')).body.data.some((x:{bin:{warehouseId:string}}) => x.bin.warehouseId!=='PUN-RAW')).toBe(false);
    expect((await from('finance-alt','/purchase-orders')).body.data).toEqual([]);
    expect((await post('quality','/suppliers',{id:'INVALID',name:'Unauthorized',leadDays:4})).status).toBe(403);
    expect((await post('procurement','/purchase-orders',{supplierId:'SOUTHSTEEL',warehouseId:'SUR-RAW',dueAt:dueAt(),lines:[{itemId:metal,quantity:6,unitCostPaise:1}]})).status).toBe(404);
  });
  it('rotates refresh and revokes the family on replay, and revokes on logout', async () => {
    const original = await signIn('planner');
    const first = original.get('Set-Cookie')![0].split(';')[0];
    const rotated = await root.post(api+'/auth/refresh').set('Cookie',first);
    expect(rotated.status,JSON.stringify(rotated.body)).toBe(200);
    expect(rotated.get('Set-Cookie')![0]).not.toContain(first + ';');
    expect((await root.post(api+'/auth/refresh').set('Cookie',first)).status).toBe(401);
    expect((await root.get(api+'/catalog').set('Authorization','Bearer '+rotated.body.data.accessToken)).status).toBe(401);
    const next = await signIn('quality');
    const cookie = next.get('Set-Cookie')![0].split(';')[0];
    expect((await root.post(api+'/auth/logout').set('Cookie',cookie)).status).toBe(200);
    expect((await root.post(api+'/auth/refresh').set('Cookie',cookie)).status).toBe(401);
  });
  it('creates, approves and acknowledges a scoped purchase order with limits and pagination', async () => {
    const payload = { supplierId:'NORTHSTAR',warehouseId:'PUN-RAW',dueAt:dueAt(),lines:[{itemId:metal,quantity:10000,unitCostPaise:2}] };
    const expensive = await post('procurement','/purchase-orders',{...payload,lines:[{itemId:metal,quantity:10000,unitCostPaise:1000}]});
    expect(expensive.status).toBe(200);
    expect((await post('finance','/purchase-orders/'+expensive.body.data.id+'/approve')).body.error.code).toBe('APPROVAL_LIMIT');
    const created = await post('procurement','/purchase-orders',payload);
    expect(created.status,JSON.stringify(created.body)).toBe(200);
    orderId = created.body.data.id;
    expect((await post('supplier','/purchase-orders/'+orderId+'/acknowledge')).status).toBe(409);
    expect((await post('finance-alt','/purchase-orders/'+orderId+'/approve')).status).toBe(404);
    expect((await post('finance','/purchase-orders/'+orderId+'/approve')).body.data.status).toBe('APPROVED');
    expect((await post('supplier-alt','/purchase-orders/'+orderId+'/acknowledge')).status).toBe(404);
    expect((await from('supplier-alt','/purchase-orders')).body.data.every((row:{id:string})=>row.id!==orderId)).toBe(true);
    expect((await post('supplier','/purchase-orders/'+orderId+'/acknowledge')).body.data.status).toBe('ACKNOWLEDGED');
    const page = await from('supplier','/purchase-orders?limit=1&status=ACKNOWLEDGED');
    expect(page.body.data).toHaveLength(1);
    expect(page.body.meta).toMatchObject({limit:1,offset:0,returned:1,requestId:page.get('X-Request-Id')});
    expect((await from('supplier','/purchase-orders?limit=101')).status).toBe(422);
  });
  it('replays concurrent receipt once with one lot, ledger and queue event', async () => {
    const order = await db.purchaseOrder.findUniqueOrThrow({where:{id:orderId},include:{lines:true}});
    const input = { orderId,lineId:order.lines[0].id,binId:'RAW-A1',quantity:10000,deliveryReference:'ASN-OPERATIONS' };
    expect((await post('warehouse','/receipts',{...input,quantity:10001})).body.error.code).toBe('OVER_RECEIPT');
    expect((await post('warehouse','/receipts',{...input,binId:'AUX-A1'})).status).toBe(404);
    const key=randomUUID();
    const [one,two]=await Promise.all([post('warehouse','/receipts',input,key),post('warehouse','/receipts',{...input,deliveryReference:'asn-operations'})]);
    expect([one.status,two.status], JSON.stringify([one.body,two.body])).toEqual([200,200]);
    expect(one.body.data).toEqual(two.body.data);
    receiptId=one.body.data.id; rawLot=one.body.data.lot.id;
    expect((await post('warehouse','/receipts',{...input,quantity:5000},key)).body.error.code).toBe('IDEMPOTENCY_MISMATCH');
    expect(await db.receipt.count({where:{orderId}})).toBe(1);
    expect(await db.ledger.count({where:{lotId:rawLot}})).toBe(1);
    expect(await db.outbox.count({where:{ref:receiptId}})).toBe(1);
    expect(await db.purchaseLine.findUniqueOrThrow({where:{id:input.lineId}})).toMatchObject({received:10000});
  });
  it('converts BOM units, rejects invalid revisions, and calculates scoped MRP against actual stock', async () => {
    const draft = { itemId:product,version:1,minutesPerUnit:10,lines:[{itemId:metal,quantity:1.25,unit:'kg'}] };
    expect((await post('planner','/boms',{...draft,lines:[{itemId:metal,quantity:1,unit:'lb'}]})).body.error.code).toBe('INVALID_UNIT');
    const result=await post('planner','/boms',draft);
    expect(result.status,JSON.stringify(result.body)).toBe(200);
    expect(result.body.data.lines[0].basePerUnit).toBe(1250);
    bomId=result.body.data.id;
    expect((await post('planner','/boms',draft)).status).toBe(409);
    const plan={bomId,warehouseId:'PUN-RAW',units:9,availableMinutes:80};
    const response=await post('planner','/planning',plan);
    expect(response.status,JSON.stringify(response.body)).toBe(200);
    expect(response.body.data.materials[0]).toMatchObject({gross:11250,available:10000,shortage:1250,reorderPoint:500});
    expect(response.body.data.capacityShortfallMinutes).toBe(10);
    expect((await post('planner','/planning',{...plan,units:0})).status).toBe(422);
    expect((await post('warehouse','/planning',plan)).status).toBe(403);
  });
  it('reserves all-or-none under simultaneous competing orders and reconciles the immutable ledger', async () => {
    const candidate=async (quantity:number) => {
      const res=await post('planner','/work-orders',{bomId,warehouseId:'PUN-RAW',quantity});
      expect(res.status,JSON.stringify(res.body)).toBe(200);
      return res.body.data.id as string;
    };
    const [one,two]=await Promise.all([candidate(5),candidate(5)]);
    expect((await post('planner','/work-orders/'+one+'/release')).body.error.code).toBe('INVALID_STATE');
    const outcomes=await Promise.all([post('planner','/work-orders/'+one+'/reserve'),post('planner','/work-orders/'+two+'/reserve')]);
    expect(outcomes.map(r=>r.status).sort(),JSON.stringify(outcomes.map(r=>r.body))).toEqual([200,409]);
    const index=outcomes.findIndex(r=>r.status===200);
    winner=[one,two][index];
    const loser=[one,two][1-index];
    expect(outcomes[1-index].body.error.code).toBe('MATERIAL_SHORTAGE');
    expect(await db.reservation.count({where:{orderId:loser}})).toBe(0);
    expect(await db.lot.findUniqueOrThrow({where:{id:rawLot}})).toMatchObject({onHand:10000,reserved:6250});
    const ledger=await db.ledger.findMany({where:{lotId:rawLot}});
    expect(ledger.reduce((n,l)=>n+l.quantityDelta,0)).toBe(10000);
    expect(ledger.reduce((n,l)=>n+l.reservedDelta,0)).toBe(6250);
    await expect(db.ledger.update({where:{id:ledger[0].id},data:{quantityDelta:9}})).rejects.toThrow();
    expect((await from('warehouse','/inventory/reconciliation')).body.data).toEqual([]);
  });
  it('rolls back a multi-component shortage and reverses a canceled reservation', async () => {
    const spare='TEST-EMPTY-'+suffix;
    await fixtures.item.create({data:{id:spare,name:'Unavailable component',kind:'RAW',baseUnit:'ea',safetyStock:0,conversions:{create:{unit:'ea',multiplier:1}}}});
    const bom=await post('planner','/boms',{itemId:product,version:2,minutesPerUnit:10,lines:[{itemId:metal,quantity:100,unit:'g'},{itemId:spare,quantity:1,unit:'ea'}]});
    expect(bom.status).toBe(200);
    const work=await post('planner','/work-orders',{bomId:bom.body.data.id,warehouseId:'PUN-RAW',quantity:5});
    expect((await post('planner','/work-orders/'+work.body.data.id+'/reserve')).status).toBe(409);
    expect(await db.reservation.count({where:{orderId:work.body.data.id}})).toBe(0);
    expect((await db.lot.findUniqueOrThrow({where:{id:rawLot}})).reserved).toBe(6250);
    const cancel=await post('planner','/work-orders',{bomId,warehouseId:'PUN-RAW',quantity:2});
    const path='/work-orders/'+cancel.body.data.id;
    expect((await post('planner',path+'/reserve')).status).toBe(200);
    expect((await post('planner',path+'/cancel')).status).toBe(200);
    expect((await db.lot.findUniqueOrThrow({where:{id:rawLot}})).reserved).toBe(6250);
  });
  it('enforces release, issue, output, inspection, hold, dispatch and raw-to-finished lineage', async () => {
    const work='/work-orders/'+winner;
    expect((await post('warehouse',work+'/consume')).status).toBe(409);
    expect((await post('planner',work+'/release')).body.data.status).toBe('RELEASED');
    expect((await post('planner',work+'/downtime',{minutes:12,reason:'Synthetic line changeover'})).status).toBe(200);
    expect((await post('warehouse',work+'/consume')).body.data.status).toBe('CONSUMED');
    expect((await post('planner',work+'/output',{binId:'FG-B1',quantity:6})).status).toBe(409);
    const output=await post('planner',work+'/output',{binId:'FG-B1',quantity:4});
    expect(output.status,JSON.stringify(output.body)).toBe(200);
    batchId=output.body.data.id;
    const path='/batches/'+batchId;
    expect(output.body.data.status).toBe('HOLD');
    expect((await post('warehouse',path+'/dispatch',{destination:'DEMO CUSTOMER'})).body.error.code).toBe('DISPATCH_NOT_READY');
    expect((await post('quality',path+'/release',{reason:'test precheck'})).body.error.code).toBe('QUALITY_HOLD');
    expect((await post('quality',path+'/inspections',{result:'FAIL',notes:'Synthetic pressure test'})).status).toBe(200);
    expect((await post('quality',path+'/release',{reason:'test precheck'})).status).toBe(409);
    expect((await post('quality',path+'/inspections',{result:'PASS',notes:'Repeat within tolerance'})).status).toBe(200);
    expect((await post('quality',path+'/release',{reason:'Verified correction'})).status).toBe(200);
    expect((await post('quality',path+'/hold',{reason:'Packaging issue'})).status).toBe(200);
    expect((await post('warehouse',path+'/dispatch',{destination:'DEMO CUSTOMER'})).status).toBe(409);
    expect((await post('quality',path+'/inspections',{result:'PASS',notes:'Reinspected after hold'})).status).toBe(200);
    expect((await post('quality',path+'/release',{reason:'Verified packaging'})).status).toBe(200);
    const shipped=await post('warehouse',path+'/dispatch',{destination:'DEMO CUSTOMER'});
    expect(shipped.status,JSON.stringify(shipped.body)).toBe(200);
    shipmentId=shipped.body.data.id;
    expect((await post('warehouse',path+'/dispatch',{destination:'DEMO CUSTOMER'})).status).toBe(409);
    const trace=(await from('quality',path+'/trace')).body.data;
    expect(trace.order.reservations[0]).toMatchObject({lotId:rawLot,quantity:6250,status:'CONSUMED',lot:{receipt:{id:receiptId,order:{id:orderId,supplierId:'NORTHSTAR'}}}});
    expect(trace).toMatchObject({status:'DISPATCHED',shipment:{id:shipmentId},lot:{onHand:0}});
    expect(trace.inspections).toHaveLength(4);
    expect((await from('warehouse-alt',path+'/trace')).status).toBe(404);
    expect(await db.lot.findUniqueOrThrow({where:{id:rawLot}})).toMatchObject({onHand:3750,reserved:0});
  });
  it('checks adjustments, reconciliation, barcode and QR resolution, and live analytics', async () => {
    expect((await post('warehouse','/inventory/adjustments',{lotId:rawLot,quantityDelta:-3751,reason:'Invalid count'})).status).toBe(409);
    expect((await post('warehouse','/inventory/adjustments',{lotId:rawLot,quantityDelta:25,reason:'Synthetic cycle count'})).status).toBe(200);
    expect(await db.audit.count({where:{target:rawLot,action:'STOCK_ADJUSTED'}})).toBe(1);
    expect((await from('warehouse','/inventory/reconciliation')).body.data).toEqual([]);
    expect((await from('warehouse','/integrations/scan?format=barcode&code='+rawLot)).body.data.id).toBe(rawLot);
    expect((await from('warehouse','/integrations/scan?format=qr&code=SS%3A'+rawLot)).body.data.id).toBe(rawLot);
    expect((await from('warehouse-alt','/integrations/scan?format=qr&code=SS%3A'+rawLot)).status).toBe(404);
    const response=await from('finance','/analytics');
    expect(response.status,JSON.stringify(response.body)).toBe(200);
    expect(response.body.data.productionYield.output).toBeGreaterThanOrEqual(4);
    expect(response.body.data.downtime.downtimeMinutes).toBeGreaterThanOrEqual(12);
    expect(response.body.data.fulfillment.shipped).toBeGreaterThanOrEqual(1);
    expect(response.body.data.supplierPerformance.some((s:{supplierId:string})=>s.supplierId==='NORTHSTAR')).toBe(true);
  });
  it('validates CSV/EDI exchange and signs, scopes, and deduplicates supplier events', async () => {
    const supplier='TEST-'+suffix;
    const invalid=await post('procurement','/integrations/suppliers/import',{format:'csv',content:'id,name,leadDays\n'+supplier+',Good,4\nWRONG,No,-2'});
    expect(invalid.status).toBe(422);
    expect(await db.supplier.count({where:{id:supplier}})).toBe(0);
    expect((await post('procurement','/integrations/suppliers/import',{format:'csv',content:'id,name,leadDays\n'+supplier+',Example,4'})).status).toBe(200);
    expect((await post('procurement','/integrations/suppliers/import',{format:'edi',content:'SUP|'+supplier+'|Updated Example|7'})).status).toBe(200);
    expect((await from('procurement','/integrations/suppliers/export?format=edi')).body.data.content).toContain('SUP|'+supplier+'|Updated Example|7');
    expect((await from('procurement','/integrations/suppliers/export?format=csv')).body.data.content).toContain('"'+supplier+'","Updated Example",7');
    const rotated=await post('procurement','/suppliers/'+supplier+'/webhook-key/rotate',{},undefined);
    expect(rotated.status,JSON.stringify(rotated.body)).toBe(200);
    expect(rotated.body.data).toMatchObject({supplierId:supplier,version:2});
    const key=rotated.body.data.secret as string;
    const ts=String(Math.floor(Date.now()/1000));
    const event={id:randomUUID(),supplierId:supplier,leadDays:10};
    function webhook(value:object,options:{signature?:string;supplier?:string|null;key?:string;timestamp?:string}={}) {
      const body=JSON.stringify(value);
      const stamp=options.timestamp??ts;
      const request_=root.post(api+'/webhooks/supplier').type('json').set('x-supplier-timestamp',stamp)
        .set('x-supplier-signature',options.signature??createHmac('sha256',options.key??key).update(stamp+'.'+body).digest('hex'));
      return (options.supplier===null?request_:request_.set('x-supplier-id',options.supplier??supplier)).send(body);
    }
    expect((await webhook(event,{signature:'0'.repeat(64)})).status).toBe(401);
    expect((await webhook(event,{supplier:null})).status).toBe(401);
    expect((await webhook(event,{supplier:'NO-SUCH-SUPPLIER'})).status).toBe(401);
    expect((await webhook(event,{key:'f'.repeat(64)})).status).toBe(401);
    expect((await webhook(event,{timestamp:String(Math.floor(Date.now()/1000)-3600)})).status).toBe(401);
    expect((await webhook({...event,supplierId:'MERIDIAN'})).status).toBe(403);
    expect((await webhook(event)).body.data.duplicate).toBe(false);
    expect((await webhook(event)).body.data.duplicate).toBe(true);
    expect((await webhook({...event,leadDays:11})).status).toBe(409);
    await webhook({...event,id:randomUUID(),leadDays:5}).expect(200);
    expect(await db.supplier.findUniqueOrThrow({where:{id:supplier}})).toMatchObject({leadDays:5,webhookKeyVersion:2});
    expect(await db.audit.count({where:{target:supplier,action:'SUPPLIER_EVENT_APPLIED'}})).toBe(2);
    expect(await db.audit.count({where:{target:supplier,action:'WEBHOOK_KEY_ROTATED'}})).toBe(1);
    const again=await post('procurement','/suppliers/'+supplier+'/webhook-key/rotate',{},undefined);
    expect(again.body.data.version).toBe(3);
    expect((await webhook({...event,id:randomUUID()})).status).toBe(401);
    expect((await post('quality','/suppliers/'+supplier+'/webhook-key/rotate')).status).toBe(403);
    expect((await post('procurement','/suppliers/SOUTHSTEEL/webhook-key/rotate')).status).toBe(404);
  });
  it('processes persisted jobs exactly once and serves documentation', async () => {
    for(let i=0;i<30;i++) {
      const remaining=await db.outbox.count({where:{ref:{in:[receiptId,winner,shipmentId]},status:{not:'DONE'}}});
      if(!remaining)break;
      await new Promise(resolve=>setTimeout(resolve,400));
    }
    expect(await db.outbox.count({where:{ref:{in:[receiptId,winner,shipmentId]},status:'DONE'}})).toBe(3);
    expect(await db.audit.count({where:{target:{in:[receiptId,winner,shipmentId]},action:'JOB_PROCESSED'}})).toBe(3);
    const contract=await root.get(api+'/openapi.json').expect(200);
    expect(contract.body.paths['/batches/{id}/dispatch'].post.parameters).toContainEqual(expect.objectContaining({ name:'Idempotency-Key', required:true }));
    expect((await root.get(api+'/docs/')).status).toBe(200);
  });
});
