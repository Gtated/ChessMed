/// <reference lib="webworker" />
/** Runs the Animal Bot engine off the main thread so the board and clocks stay smooth while a bot thinks. */
import { chooseBotMove, type BotRequest } from './engine';

self.onmessage = (e: MessageEvent<{ id: number; req: BotRequest }>) => {
  const { id, req } = e.data;
  try {
    (self as unknown as Worker).postMessage({ id, reply: chooseBotMove(req) });
  } catch (err) {
    (self as unknown as Worker).postMessage({ id, reply: null, error: String(err) });
  }
};
