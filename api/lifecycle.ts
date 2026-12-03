import type { Server } from 'node:http';

export type ShutdownOptions = {
  server?: Server;
  /** Async cleanups run after in-flight HTTP work drains (database, Redis, queues). */
  closers?: (() => Promise<unknown>)[];
  /** Hard stop so a stuck request can never block a rolling restart forever. */
  timeoutMs?: number;
  exit?: (code: number) => void;
  log?: (entry: object) => void;
};

/** Stops accepting connections, lets in-flight requests finish, closes dependencies, then exits 0 (or 1 on timeout). */
export function createShutdown({ server, closers = [], timeoutMs = 20000, exit = code => process.exit(code), log = e => console.log(JSON.stringify(e)) }: ShutdownOptions) {
  let running: Promise<void> | undefined;
  return (signal: string) => running ??= (async () => {
    const started = Date.now();
    log({ event: 'shutdown_started', signal });
    const timer = setTimeout(() => { log({ event: 'shutdown_forced', afterMs: Date.now() - started }); exit(1); }, timeoutMs);
    timer.unref();
    try {
      if (server) {
        await new Promise<void>(resolve => { server.close(() => resolve()); server.closeIdleConnections(); });
      }
      for (const close of closers) await close();
      clearTimeout(timer);
      log({ event: 'shutdown_complete', afterMs: Date.now() - started });
      exit(0);
    } catch {
      clearTimeout(timer);
      log({ event: 'shutdown_failed' });
      exit(1);
    }
  })();
}
