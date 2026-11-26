/// <reference lib="webworker" />
/** Runs the Animal Bot engine off the main thread so the board and clocks stay smooth while a bot thinks. */
import { chooseBotMove, evaluateForReactions, type BotRequest } from './engine';

type Msg = { id: number; req: BotRequest; kind?: 'move' | 'eval' };

self.onmessage = (e: MessageEvent<Msg>) => {
  const { id, req, kind } = e.data;
  try {
    const reply = kind === 'eval' ? evaluateForReactions(req) : chooseBotMove(req);
    (self as unknown as Worker).postMessage({ id, reply });
  } catch (err) {
    (self as unknown as Worker).postMessage({ id, reply: null, error: String(err) });
  }
};
