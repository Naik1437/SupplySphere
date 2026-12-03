import { randomBytes } from 'node:crypto';
import { writeFileSync } from 'node:fs';

const keys = ['POSTGRES_PASSWORD','APP_DB_PASSWORD','JWT_SECRET','SERVICE_TOKEN','SUPPLIER_WEBHOOK_SECRET','DEMO_PASSWORD'];
const values = keys.map(key => key + '=' + randomBytes(24).toString('hex'));
try {
  writeFileSync('.env', values.join('\n') + '\nGATEWAY_PORT=8115\n', { flag: 'wx', mode: 0o600 });
  console.log('Created local .env. DEMO_PASSWORD is used by the synthetic accounts.');
} catch (error) {
  if (error.code !== 'EEXIST') throw error;
  console.log('Existing .env preserved.');
}
