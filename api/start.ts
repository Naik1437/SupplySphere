import { app } from './app';
import { db } from './core';

const server = app.listen(Number(process.env.PORT ?? 4115), process.env.BIND_HOST ?? '127.0.0.1', () => {
  console.log(JSON.stringify({ event: 'api_listening', port: Number(process.env.PORT ?? 4115) }));
});
server.requestTimeout = 25000;
for (const signal of ['SIGTERM','SIGINT']) process.once(signal, () => {
  server.close(async () => { await db.$disconnect(); });
  server.closeIdleConnections();
});
