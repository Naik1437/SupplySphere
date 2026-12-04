import { randomUUID } from 'node:crypto';
import { Queue, Worker } from 'bullmq';
import Redis from 'ioredis';
import { bullPrefix, redisKey, redisNamespace } from './redis-namespace';

// Run explicitly during external Redis startup or against an isolated CI Redis ACL fixture.
// No production queue or other project's keys are modified. The temporary queue name is random.
let phase = 'configuration';
function safeFailure(error: unknown) {
  const message = error instanceof Error ? error.message : '';
  const reason = /NOPERM|permissions/i.test(message) ? 'permission-denied'
    : /WRONGPASS|NOAUTH|AUTH failed/i.test(message) ? 'authentication-failed'
    : /unknown command|not allowed|disabled/i.test(message) ? 'command-unavailable'
    : /OOM/i.test(message) ? 'capacity'
    : /timeout|timed out/i.test(message) ? 'timeout' : 'other';
  // Only command name (never arguments), from a strict safe allowlist.
  const name = (error as { command?: { name?: unknown } } | null)?.command?.name;
  const command = typeof name === 'string' && /^[a-z]{1,24}$/i.test(name) ? name : undefined;
  return { phase, reason, command, type: error instanceof Error ? error.name : 'Error' };
}
async function verify() {
  const url = process.env.REDIS_URL;
  const namespace = redisNamespace();
  if (!url || !namespace) throw new Error('Redis URL and namespace required');
  const prefix = bullPrefix(namespace);
  const connection = new Redis(url, { connectTimeout: 3000, commandTimeout: 5000, maxRetriesPerRequest: 1 });
  connection.on('error', () => {});
  let queue: Queue | undefined;
  let worker: Worker | undefined;
  const suffix = randomUUID();
  const probe = redisKey('probe:' + suffix, namespace);
  try {
    phase = 'ping';
    if (await connection.ping() !== 'PONG') throw new Error('Redis not ready');
    phase = 'memory-policy';
    const info = await connection.info('memory');
    if (!/^maxmemory_policy:noeviction\r?$/m.test(info)) throw new Error('Redis must use noeviction');
    phase = 'namespace-write';
    await connection.set(probe, 'available', 'EX', 90);
    phase = 'namespace-read';
    if (await connection.get(probe) !== 'available') throw new Error('Redis namespace readback failed');
    // Nonexistent synthetic outside-namespace key: even a read must be refused by the ACL.
    phase = 'namespace-isolation';
    let denied = false;
    try { await connection.get('outside-supplysphere-acl-probe:' + suffix); }
    catch (e) { denied = e instanceof Error && /NOPERM/i.test(e.message); }
    if (!denied) throw new Error('Redis ACL is not isolated');
    phase = 'queue-create';
    const options = { ...connection.options, maxRetriesPerRequest: null, commandTimeout: undefined };
    const name = 'probe-' + suffix;
    queue = new Queue(name, { connection: options, prefix });
    worker = new Worker(name, async job => {
      if (job.data.value !== suffix) throw new Error('Unexpected synthetic probe payload');
      return 'verified';
    }, { connection: options, prefix, concurrency: 1 });
    worker.on('error', error => console.error(JSON.stringify({ event: 'external_redis_worker_error', ...safeFailure(error) })));
    queue.on('error', error => console.error(JSON.stringify({ event: 'external_redis_queue_error', ...safeFailure(error) })));
    phase = 'worker-ready';
    await worker.waitUntilReady();
    phase = 'queue-add';
    const job = await queue.add('probe', { value: suffix });
    phase = 'job-completion';
    let completed = false;
    for (let i = 0; i < 40; i++) {
      if (await job.isCompleted()) { completed = true; break; }
      if (await job.isFailed()) throw new Error('Redis probe job failed');
      await new Promise(resolve => setTimeout(resolve, 500));
    }
    if (!completed) throw new Error('Redis probe job did not complete');
  } catch (error) {
    console.error(JSON.stringify({ event: 'external_redis_probe_failed', ...safeFailure(error) }));
    throw error;
  } finally {
    // Cleanup cannot mask the original failure. Refuse startup on cleanup failure.
    phase = 'probe-cleanup';
    try {
      await worker?.close();
      if (queue) { try { await queue.obliterate(); } finally { await queue.close(); } }
    } finally {
      await connection.del(probe).catch(() => {});
      connection.disconnect();
    }
  }
    console.log(JSON.stringify({ event: 'external_redis_probe_passed', tls: url.startsWith('rediss://'), namespace, acl: 'outside-key-denied', eviction: 'noeviction', queue: 'processed' }));
}
try { await verify(); } catch (e) {
  // Do not expose the URL, credential, response values or error details.
  console.error(JSON.stringify({ event: 'external_redis_probe_failed_final', ...safeFailure(e) }));
  process.exit(1);
}
