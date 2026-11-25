import type { BotReply, BotRequest } from './engine';

/**
 * Asks the Animal Bot engine for a move. Uses a Web Worker (no UI freeze); if workers are unavailable it
 * falls back to running the engine on the main thread.
 */
let worker: Worker | null = null;
let workerFailed = false;
let nextId = 1;
const pending = new Map<number, (r: BotReply | null) => void>();

function getWorker(): Worker | null {
  if (worker || workerFailed) return worker;
  try {
    worker = new Worker(new URL('./botWorker.ts', import.meta.url), { type: 'module' });
    worker.onmessage = (e: MessageEvent<{ id: number; reply: BotReply | null; error?: string }>) => {
      const cb = pending.get(e.data.id);
      if (e.data.error) console.warn('[bot] engine error:', e.data.error);
      if (cb) { pending.delete(e.data.id); cb(e.data.reply); }
    };
    worker.onerror = (e) => {
      console.warn('[bot] worker failed, using main thread:', e.message);
      workerFailed = true;
      worker?.terminate();
      worker = null;
      // Answer anything still waiting so the game doesn't hang.
      const waiting = [...pending.values()];
      pending.clear();
      waiting.forEach((cb) => cb(null));
    };
  } catch {
    workerFailed = true;
    worker = null;
  }
  return worker;
}

async function runOnMainThread(req: BotRequest): Promise<BotReply | null> {
  const { chooseBotMove } = await import('./engine');
  return chooseBotMove(req);
}

export async function askBot(req: BotRequest): Promise<BotReply | null> {
  const w = getWorker();
  if (!w) return runOnMainThread(req);
  const id = nextId++;
  const reply = await new Promise<BotReply | null>((resolve) => {
    pending.set(id, resolve);
    w.postMessage({ id, req });
  });
  // A null here can mean the worker crashed - try once on the main thread.
  return reply ?? (workerFailed ? runOnMainThread(req) : null);
}
