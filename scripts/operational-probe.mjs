import assert from 'node:assert/strict';

process.loadEnvFile();
const base = process.env.BASE_URL ?? 'http://127.0.0.1:8115';
const test = process.argv[2] ?? 'ready';
const role = test === 'ready' ? 'warehouse' : 'planner';
const session = await fetch(base + '/api/v1/auth/login', {
  method:'POST', headers:{'content-type':'application/json'},
  body: JSON.stringify({email:role+'@demo.supplysphere.test',password:process.env.DEMO_PASSWORD})
});
assert.equal(session.status,200,'Synthetic login');
const login=await session.json();
const headers={authorization:'Bearer '+login.data.accessToken,'content-type':'application/json'};
async function probe(path, expected, input) {
  const response=await fetch(base+path,{headers,method:input?'POST':'GET',body:input?JSON.stringify(input):undefined,signal:AbortSignal.timeout(6000)});
  assert.equal(response.status,expected,path);
  console.log(path+' returned '+response.status+(response.headers.get('x-request-id')?' with request ID '+response.headers.get('x-request-id'):''));
  return response;
}
if (test==='ready') {
  await probe('/',200);
  await probe('/api/v1/ready',200);
  await probe('/api/v1/docs/',200);
  if(!process.env.EASYPOST_TEST_API_KEY) {
    const response=await probe('/api/v1/integrations/shipping-sandbox/trk_unconfigured_demo',503);
    assert.equal((await response.json()).error.code,'SANDBOX_NOT_CONFIGURED');
    console.log('No authorized test key configured. Shipping provider was not contacted.');
  }
} else {
  const response=await probe('/api/v1/planning',test==='outage'?503:200,{bomId:'PUMP-BOM-2',warehouseId:'PUN-RAW',units:2,availableMinutes:300});
  if(test==='outage') assert.equal((await response.json()).error.code,'UPSTREAM_UNAVAILABLE');
}
