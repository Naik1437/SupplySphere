import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, expect, test } from 'vitest';
import request from 'supertest';
import { app } from '../api/app';
import { db } from '../api/core';
import { fixtureClient } from './support';

const fixtures = fixtureClient();

const server=request(app);
const api='/api/v1';
const roles=['planner','finance','warehouse','procurement','supplier'] as const;
type Role=typeof roles[number];
const tokens:Partial<Record<Role,string>>={};
const suffix=randomUUID().slice(0,8);
let raw:string, finished:string, bom:string, po:string, lot:string, work:string;
const nextDay=()=>new Date(Date.now()+86400000).toISOString();
const get=(role:Role,url:string)=>server.get(api+url).set('Authorization','Bearer '+tokens[role]);
const post=(role:Role,url:string,body:object={},key:string=randomUUID())=>server.post(api+url).set('Authorization','Bearer '+tokens[role]).set('Idempotency-Key',key).send(body);
async function purchase(quantity:number) {
  const made=await post('procurement','/purchase-orders',{supplierId:'NORTHSTAR',warehouseId:'PUN-RAW',dueAt:nextDay(),lines:[{itemId:raw,quantity,unitCostPaise:12}]});
  expect(made.status,JSON.stringify(made.body)).toBe(200);
  const item=made.body.data;
  await post('finance','/purchase-orders/'+item.id+'/approve').expect(200);
  await post('supplier','/purchase-orders/'+item.id+'/acknowledge').expect(200);
  return item;
}
beforeAll(async()=>{
  for (const role of roles) {
    const auth=await server.post(api+'/auth/login').send({ email:role+'@demo.supplysphere.test', password:process.env.DEMO_PASSWORD }).expect(200);
    tokens[role]=auth.body.data.accessToken;
  }
  raw='INC-RAW-'+suffix;finished='INC-FG-'+suffix;
  await fixtures.item.create({data:{id:raw,name:'Incident material',kind:'RAW',baseUnit:'ea',safetyStock:2,conversions:{create:{unit:'ea',multiplier:1}}}});
  await fixtures.item.create({data:{id:finished,name:'Incident output',kind:'FINISHED',baseUnit:'ea',safetyStock:0,conversions:{create:{unit:'ea',multiplier:1}}}});
  const created=await purchase(20);
  po=created.id;
  const receipt=await post('warehouse','/receipts',{orderId:po,lineId:created.lines[0].id,binId:'RAW-A1',quantity:20,deliveryReference:'INCIDENT-OPEN'}).expect(200);
  lot=receipt.body.data.lot.id;
  const formula=await post('planner','/boms',{itemId:finished,version:1,minutesPerUnit:5,lines:[{itemId:raw,unit:'ea',quantity:2}]}).expect(200);
  bom=formula.body.data.id;
});
afterAll(async()=>{await Promise.all([db.$disconnect(),fixtures.$disconnect()]);});

test.sequential('stock mismatch: reject a balance-only write and reconcile a valid adjustment',async()=>{
  expect((await db.$queryRaw<{role:string}[]>`SELECT current_user AS role`)[0].role).toBe('supply_app');
  await expect(db.lot.update({where:{id:lot},data:{onHand:{increment:1}}})).rejects.toThrow(/denied|privilege/i);
  const raised = await post('warehouse','/inventory/adjustments',{lotId:lot,quantityDelta:1,reason:'Cycle count'});
  expect(raised.status).toBe(200);
  expect(raised.body.data.onHand).toBe(21);
  const reversed = await post('warehouse','/inventory/adjustments',{lotId:lot,quantityDelta:-1,reason:'Reverse synthetic cycle count'});
  expect(reversed.status).toBe(200);
  expect(reversed.body.data.onHand).toBe(20);
  expect((await get('warehouse','/inventory/reconciliation').expect(200)).body.data.some((row:{id:string})=>row.id===lot)).toBe(false);
  console.log('Runtime balance-only change rejected. Adjustments posted to the ledger and the lot reconciled.');
});
test.sequential('failed work order: inspect rolled-back shortage and recover after material receipt',async()=>{
  const created=await post('planner','/work-orders',{bomId:bom,warehouseId:'PUN-RAW',quantity:15}).expect(200);
  work=created.body.data.id;
  const path='/work-orders/'+work;
  const fail=await post('planner',path+'/reserve').expect(409);
  expect(fail.body.error.code).toBe('MATERIAL_SHORTAGE');
  expect(await db.reservation.count({where:{orderId:work}})).toBe(0);
  expect((await db.workOrder.findUniqueOrThrow({where:{id:work}})).status).toBe('DRAFT');
  const replenishment=await purchase(12);
  await post('warehouse','/receipts',{orderId:replenishment.id,lineId:replenishment.lines[0].id,binId:'RAW-A1',quantity:12,deliveryReference:'INCIDENT-RESTOCK'}).expect(200);
  await post('planner',path+'/reserve').expect(200);
  expect((await db.reservation.findMany({where:{orderId:work}})).reduce((n,r)=>n+r.quantity,0)).toBe(30);
  await post('planner',path+'/release').expect(200);
  await post('planner',path+'/cancel').expect(200);
  expect((await db.lot.findUniqueOrThrow({where:{id:lot}})).reserved).toBe(0);
});
test.sequential('incorrect BOM: reject a unit mismatch and preserve the previous revision',async()=>{
  const draft={itemId:finished,version:2,minutesPerUnit:5,lines:[{itemId:raw,unit:'kg',quantity:2}]};
  const rejected=await post('planner','/boms',draft).expect(422);
  expect(rejected.body.error.code).toBe('INVALID_UNIT');
  expect(await db.bomVersion.count({where:{itemId:finished,version:2}})).toBe(0);
  const corrected=await post('planner','/boms',{...draft,lines:[{itemId:raw,unit:'ea',quantity:3}]}).expect(200);
  expect((await db.workOrder.findUniqueOrThrow({where:{id:work}})).bomId).toBe(bom);
  expect(corrected.body.data.lines[0].basePerUnit).toBe(3);
});
test.sequential('supplier delay: exclude an overdue promise from available inbound and recompute after confirmed date',async()=>{
  const pending=await purchase(40);
  const parameters={bomId:bom,warehouseId:'PUN-RAW',units:25,availableMinutes:120,needByDay:0};
  const data=async()=> (await post('planner','/planning',parameters).expect(200)).body.data.materials[0];
  expect(await data()).toMatchObject({incoming:40,shortage:0,needByShortage:18,firstCoveredDay:1});
  await fixtures.purchaseOrder.update({where:{id:pending.id},data:{dueAt:new Date(Date.now()-86400000)}});
  expect(await data()).toMatchObject({incoming:0,shortage:18});
  expect((await get('procurement','/purchase-orders?status=ACKNOWLEDGED').expect(200)).body.data.find((r:{id:string})=>r.id===pending.id).dueAt).not.toBe(pending.dueAt);
  await fixtures.purchaseOrder.update({where:{id:pending.id},data:{dueAt:new Date(nextDay())}});
  expect(await data()).toMatchObject({incoming:40,shortage:0});
});
test.sequential('duplicate receipt: reject changed replay and preserve current lot and receipt totals',async()=>{
  const pending=await purchase(5);
  const payload={orderId:pending.id,lineId:pending.lines[0].id,binId:'RAW-A1',quantity:4,deliveryReference:'INCIDENT-DUPLICATE'};
  const key=randomUUID();
  const original=await post('warehouse','/receipts',payload,key).expect(200);
  const replay=await post('warehouse','/receipts',payload,key).expect(200);
  expect(replay.body.data).toEqual(original.body.data);
  expect((await post('warehouse','/receipts',{...payload,quantity:5},key).expect(409)).body.error.code).toBe('IDEMPOTENCY_MISMATCH');
  const freshKey = await post('warehouse','/receipts',{...payload,deliveryReference:'incident-duplicate'}).expect(200);
  expect(freshKey.body.data.id).toBe(original.body.data.id);
  expect((await post('warehouse','/receipts',{...payload,quantity:3}).expect(409)).body.error.code).toBe('DELIVERY_CONFLICT');
  expect(await db.receipt.count({where:{orderId:pending.id}})).toBe(1);
  expect((await db.lot.findUniqueOrThrow({where:{receiptId:original.body.data.id}})).onHand).toBe(4);
});
test.sequential('worker exhausts retries for an invalid draft release and recovers after correction',async()=>{
  const candidate=await post('planner','/work-orders',{bomId:bom,warehouseId:'PUN-RAW',quantity:1}).expect(200);
  const workId=candidate.body.data.id;
  const scheduled=await db.outbox.create({data:{kind:'work-released',ref:workId}});
  async function waitFor(status:string) {
    for(let attempt=0;attempt<36;attempt++) {
      const event=await db.outbox.findUniqueOrThrow({where:{id:scheduled.id}});
      if(event.status===status)return;
      await new Promise(resolve=>setTimeout(resolve,350));
    }
    throw new Error('Outbox did not reach '+status);
  }
  await waitFor('FAILED');
  expect((await get('finance','/jobs?status=FAILED').expect(200)).body.data.some((e:{id:string})=>e.id===scheduled.id)).toBe(true);
  await post('warehouse','/jobs/'+scheduled.id+'/retry').expect(403);
  await post('planner','/work-orders/'+workId+'/reserve').expect(200);
  await post('planner','/work-orders/'+workId+'/release').expect(200);
  await post('finance','/jobs/'+scheduled.id+'/retry').expect(200);
  await waitFor('DONE');
  expect(await db.audit.count({where:{action:'JOB_PROCESSED',details:{path:['eventId'],equals:scheduled.id}}})).toBe(1);
  await post('planner','/work-orders/'+workId+'/cancel').expect(200);
});
