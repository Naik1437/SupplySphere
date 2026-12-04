import { createShippingTestTracker, fetchShippingTestTracker } from '../api/integrations';
import { db, Problem } from '../api/core';

async function main() {
  if (process.argv.length !== 3 || process.argv[2] !== '--execute') {
    console.error('Usage: node --import tsx scripts/verify-shipping-sandbox.ts --execute');
    process.exitCode = 2;
    return;
  }
  const created = await createShippingTestTracker();
  const confirmed = await fetchShippingTestTracker(created.id);
  // No headers, API key, full provider payload or real shipping data is logged.
  console.log(JSON.stringify({ checkedAt: new Date().toISOString(), provider: 'EasyPost', ...confirmed }));
}
main().catch(error => {
  console.error(error instanceof Problem ? error.code + ': ' + error.message : 'Shipping sandbox verification failed.');
  process.exitCode = 1;
}).finally(() => db.$disconnect());
