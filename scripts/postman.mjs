import { existsSync } from 'node:fs';
import newman from 'newman';

if (existsSync('.env')) process.loadEnvFile();
if (!process.env.DEMO_PASSWORD) throw new Error('Configure the local demo password first.');
newman.run({
  collection: 'docs/api/SupplySphere.postman_collection.json',
  environment: { values: [{ key:'demoPassword',value:process.env.DEMO_PASSWORD }, { key:'baseUrl',value:process.env.BASE_URL??'http://127.0.0.1:8115' }] },
  reporters:['cli'], color:'off', bail:true
}, (error, result) => {
  if (error || result?.run?.failures.length) process.exitCode = 1;
  if (error) console.error(error.name);
});