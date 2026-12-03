import { app } from './app';
import { db } from './core';
import { createShutdown } from './lifecycle';
import { closeLimiter } from './limits';

const server = app.listen(Number(process.env.PORT ?? 4115), process.env.BIND_HOST ?? '127.0.0.1', () => {
  console.log(JSON.stringify({ event: 'api_listening', port: Number(process.env.PORT ?? 4115) }));
});
server.requestTimeout = 25000;
const shutdown = createShutdown({ server, closers: [closeLimiter, () => db.$disconnect()], timeoutMs: Number(process.env.SHUTDOWN_TIMEOUT_MS ?? 20000) });
for (const signal of ['SIGTERM', 'SIGINT']) process.once(signal, () => { void shutdown(signal); });
