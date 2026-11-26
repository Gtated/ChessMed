import type { BotReply, BotRequest } from './engine';

/**
 * Asks the Animal Bot engine for a move. Uses a Web Worker (no UI freeze); if workers are unavailable it
 * falls back to running the engine on the main thread.
 */
let worker: Worker | null = null;
let workerFailed = false;
let nextId = 1;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const pending = new Map<number, (r: any) => void>();

function getWorker(): Worker | null {
  if (worker || workerFailed) return worker;
  try {
    worker = new Worker(new URL('./botWorker.ts', import.meta.url), { type: 'module' });
    worker.onmessage = (e: MessageEvent<{ id: number; reply: BotReply | null; error?: string }>) => {
      const cb = pending.get(e.data.id); // reply is a move, or a number for 'eval' requests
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

/**
 * Position score for the animals' reactions: centipawns from White's view (null if unavailable).
 * Runs on the same worker; it is quick (~120 ms) so it never delays the bot noticeably.
 */
export async function askEval(req: Pick<BotRequest, 'startFen' | 'moves'>): Promise<number | null> {
  const w = getWorker();
  if (!w) {
    const { evaluateForReactions } = await import('./engine');
    return evaluateForReactions(req);
  }
  const id = nextId++;
  return new Promise<number | null>((resolve) => {
    pending.set(id, (r) => resolve(typeof r === 'number' ? r : null));
    w.postMessage({ id, req: { ...req, level: 1 }, kind: 'eval' });
  });
}
