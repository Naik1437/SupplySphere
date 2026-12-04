import { Queue, Worker } from 'bullmq';
import Redis from 'ioredis';
import { writeFile } from 'node:fs/promises';
import { db } from './core';
import { createShutdown } from './lifecycle';
import { bullPrefix } from './redis-namespace';

const connection = new Redis(process.env.REDIS_URL ?? 'redis://127.0.0.1:6379', { maxRetriesPerRequest: null });
const name = 'operations';
const prefix = bullPrefix();
const queue = new Queue(name, { connection: connection.options, prefix });
const known = new Set(['receipt-recorded','work-released','shipment-recorded']);
const worker = new Worker(name, async job => {
  const event = await db.outbox.findUnique({ where: { id: job.id } });
  if (!event || event.status === 'DONE') return;
  if (!known.has(event.kind)) throw new Error('Unrecognized event kind');
  await db.$transaction(async tx => {
    if (event.kind === 'work-released') {
      const order = await tx.workOrder.findUnique({ where: { id: event.ref }, select: { status: true } });
      if (!order || order.status === 'DRAFT') throw new Error('Release event has no released work order');
    }
    const claimed = await tx.outbox.updateMany({ where: { id: event.id, status: { in: ['PENDING','RETRY'] } }, data: { status: 'DONE', processedAt: new Date() } });
    if (claimed.count) await tx.audit.create({ data: { actorId: 'worker', action: 'JOB_PROCESSED', target: event.ref, details: { eventId: event.id, kind: event.kind } } });
  });
}, { connection: connection.options, prefix, concurrency: 2 });
worker.on('error', error => console.error(JSON.stringify({ event: 'worker_error', type: error.name })));
worker.on('failed', (job, error) => console.error(JSON.stringify({ event: 'job_failed', jobId: job?.id, attempt: job?.attemptsMade, type: error.name })));
let polling = false;
async function publish() {
  if (polling) return;
  polling = true;
  try {
    await connection.ping();
    const events = await db.outbox.findMany({ where: { status: { in: ['PENDING','RETRY'] } }, take: 100, orderBy: { createdAt: 'asc' } });
    for (const event of events) {
      const existing = await queue.getJob(event.id);
      if (!existing) {
        await queue.add(event.kind, { eventId: event.id }, { jobId: event.id, attempts: 3, backoff: { type: 'exponential', delay: 1000 }, removeOnComplete: { age: 86400, count: 10000 }, removeOnFail: false });
      } else if (await existing.isFailed()) {
        if (event.status === 'RETRY') {
          const reset = await db.outbox.updateMany({ where: { id: event.id, status: 'RETRY' }, data: { status: 'PENDING' } });
          if (reset.count) { await existing.remove(); }
        } else {
          await db.outbox.updateMany({ where: { id: event.id, status: 'PENDING' }, data: { status: 'FAILED' } });
        }
      }
    }
    await writeFile('/tmp/supplysphere-worker.ready', String(Date.now()));
  } catch (error) {
    console.error(JSON.stringify({ event: 'outbox_poll_failed', type: (error as Error).name }));
  } finally { polling = false; }
}
await worker.waitUntilReady();
await publish();
const interval = setInterval(publish, process.env.REDIS_NAMESPACE ? 5000 : 800);
console.log(JSON.stringify({ event: 'worker_ready' }));
// worker.close() waits for jobs already running to finish before the connections are released.
const shutdown = createShutdown({
  closers: [async () => { clearInterval(interval); }, () => worker.close(), () => queue.close(), () => connection.quit(), () => db.$disconnect()],
  timeoutMs: Number(process.env.SHUTDOWN_TIMEOUT_MS ?? 20000)
});
for (const signal of ['SIGINT','SIGTERM']) process.once(signal, () => { void shutdown(signal); });
