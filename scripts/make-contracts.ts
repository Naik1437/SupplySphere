import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { openapi } from '../api/app';
import { db } from '../api/core';

const destination = 'docs/api';
const check = process.argv.includes('--check');
if (!check) mkdirSync(destination, { recursive: true });
function publish(file: string, value: unknown) {
  const serialized = JSON.stringify(value, null, 2) + '\n';
  if (!check) return writeFileSync(file, serialized);
  if (readFileSync(file, 'utf8').replace(/\r\n/g, '\n') !== serialized) throw new Error('Regenerate ' + file);
}
const variables = (owner: string) => ({ email: owner + '@demo.supplysphere.test', password: '{{demoPassword}}' });
const item = (name: string, method: string, path: string, body?: object, test: string[] = [], auth = true, mutation = false) => ({
  name,
  event: [
    ...(mutation ? [{ listen:'prerequest', script:{ type:'text/javascript', exec:['pm.variables.set("operationKey", pm.variables.replaceIn("{{$guid}}"));'] } }] : []),
    { listen:'test', script:{ type:'text/javascript', exec:[
      'pm.test("HTTP 200", () => pm.response.to.have.status(200));',
      'pm.test("correlation identifier", () => pm.expect(pm.response.headers.get("X-Request-Id")).to.be.a("string"));',
      ...test
    ] } }
  ],
  request:{ method, url:'{{baseUrl}}/api/v1'+path,
    header:[...(auth?[{key:'Authorization',value:'Bearer {{accessToken}}'}]:[]),
      ...(body?[{key:'Content-Type',value:'application/json'}]:[]),
      ...(mutation?[{key:'Idempotency-Key',value:'{{operationKey}}'}]:[])],
    ...(body?{body:{mode:'raw',raw:JSON.stringify(body,null,2),options:{raw:{language:'json'}}}}:{})
  }
});
const login = (role:string) => item('Login as '+role,'POST','/auth/login',variables(role),['pm.collectionVariables.set("accessToken", pm.response.json().data.accessToken);'],false);
const output = (key:string, expression:string) => 'pm.collectionVariables.set("'+key+'", '+expression+');';
const get = (name:string,path:string,test:string[]=[])=>item(name,'GET',path,undefined,test);
const post = (name:string,path:string,body:object,test:string[]=[])=>item(name,'POST',path,body,test,true,true);
const collection = {
  info:{ name:'SupplySphere manufacturing API',description:'Run in order against seeded synthetic data. Required environment value: demoPassword from the local environment file.',schema:'https://schema.getpostman.com/json/collection/v2.1.0/collection.json' },
  variable:[{key:'baseUrl',value:'http://127.0.0.1:8115'},{key:'demoPassword',value:''}],
  item:[
    login('procurement'),get('Supplier catalog','/suppliers'),
    post('Rotate supplier webhook key','/suppliers/NORTHSTAR/webhook-key/rotate',{},['pm.test("secret is shown once", () => pm.expect(pm.response.json().data.secret).to.match(/^[a-f0-9]{64}$/));']),
    { ...post('Create a purchase order','/purchase-orders',{supplierId:'NORTHSTAR',warehouseId:'PUN-RAW',dueAt:'{{arrival}}',lines:[{itemId:'BR-021',quantity:7,unitCostPaise:12300}]},[
      output('purchaseId','pm.response.json().data.id'),output('lineId','pm.response.json().data.lines[0].id')
    ]), event:[
      { listen:'prerequest',script:{type:'text/javascript',exec:['pm.variables.set("operationKey", pm.variables.replaceIn("{{$guid}}"));','pm.variables.set("arrival", new Date(Date.now() + 86400000).toISOString());']} },
      { listen:'test',script:{type:'text/javascript',exec:['pm.response.to.have.status(200);',output('purchaseId','pm.response.json().data.id'),output('lineId','pm.response.json().data.lines[0].id')]} }
    ] },
    login('finance'),post('Approve purchase order','/purchase-orders/{{purchaseId}}/approve',{}),
    login('supplier'),post('Acknowledge purchase order','/purchase-orders/{{purchaseId}}/acknowledge',{}),
    login('warehouse'),post('Receive purchase line','/receipts',{orderId:'{{purchaseId}}',lineId:'{{lineId}}',binId:'RAW-A1',quantity:7,deliveryReference:'POSTMAN-PACKING-NOTE'}),
    get('Inventory','/inventory'),get('Ledger','/ledger'),
    login('planner'),get('BOM revisions','/boms'),item('Run scoped MRP','POST','/planning',{bomId:'PUMP-BOM-2',warehouseId:'PUN-RAW',units:2,availableMinutes:480,needByDay:1},['pm.test("typed planning result", () => { const d = pm.response.json().data; pm.expect(d.materials).to.be.an("array"); pm.expect(d.forecast.method).to.equal("moving-average-3"); pm.expect(d.needByDay).to.equal(1); });']),
    post('Create work order','/work-orders',{bomId:'PUMP-BOM-2',warehouseId:'PUN-RAW',quantity:2},[output('workId','pm.response.json().data.id')]),
    post('Reserve raw material','/work-orders/{{workId}}/reserve',{}),
    post('Release work order','/work-orders/{{workId}}/release',{}),
    login('warehouse'),post('Issue raw material with actual quantities','/work-orders/{{workId}}/consume',{actuals:[{itemId:'AL-001',quantity:1590},{itemId:'BR-021',quantity:4}]},['pm.test("work order consumed", () => pm.expect(pm.response.json().data.status).to.equal("CONSUMED"));']),
    login('planner'),post('Log downtime with a reason','/work-orders/{{workId}}/downtime',{minutes:5,reason:'Postman changeover'},['pm.test("downtime recorded", () => pm.expect(pm.response.json().data.downtimeMin).to.be.at.least(5));']),
    post('Receive finished batch','/work-orders/{{workId}}/output',{binId:'FG-B1',quantity:1,scrap:1,scrapReason:'Synthetic variance'},[output('batchId','pm.response.json().data.id'),'pm.test("new output starts on hold", () => pm.expect(pm.response.json().data.status).to.equal("HOLD"));']),
    login('quality'),post('Inspect batch','/batches/{{batchId}}/inspections',{result:'PASS',notes:'Synthetic dimensional check'}),
    post('Release batch','/batches/{{batchId}}/release',{reason:'Final inspection passed'}),
    login('warehouse'),post('Dispatch batch','/batches/{{batchId}}/dispatch',{destination:'Synthetic customer'}),get('Trace finished batch','/batches/{{batchId}}/trace'),
    login('finance'),get('Operations analytics','/analytics',['pm.test("analytics scope", () => { const d = pm.response.json().data; pm.expect(d.scope.truncated).to.equal(false); pm.expect(d.downtime.byReason).to.be.an("array"); });']),
    get('Operations analytics for a window','/analytics?from=2020-01-01T00%3A00%3A00.000Z',['pm.test("window echoed", () => pm.expect(pm.response.json().data.scope.from).to.equal("2020-01-01T00:00:00.000Z"));'])
  ]
};
publish(destination+'/openapi.json',openapi);
publish(destination+'/SupplySphere.postman_collection.json',collection);
await db.$disconnect();
