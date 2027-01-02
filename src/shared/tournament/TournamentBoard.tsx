// Same screens as in the app (src/native/tournament there). Change both.
/** The live board: same look as the Arena (board.css), plus the last move on both sides and pre-moves. */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Chess, type Square } from 'chess.js';
import { Chessground } from 'chessground';
import type { Api } from 'chessground/api';
import '../../native/board.css';

const PROMOTE = ['q', 'n', 'r', 'b'] as const;
const NAMES = { q: 'Queen', n: 'Knight', r: 'Rook', b: 'Bishop' };

export default function TournamentBoard({ chess, side, canMove, last, onMove }: {
  chess: Chess; side: 'w' | 'b'; canMove: boolean; last: string; onMove: (uci: string) => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const cg = useRef<Api | null>(null);
  const [promo, setPromo] = useState<{ from: string; to: string } | null>(null);
  const fen = chess.fen();
  const mine = side === 'w' ? 'white' : 'black';
  const myTurn = canMove && chess.turn() === side;

  const dests = useMemo(() => {
    const m = new Map<string, string[]>();
    if (myTurn) for (const v of chess.moves({ verbose: true })) m.set(v.from, [...(m.get(v.from) || []), v.to]);
    return m;
  }, [fen, myTurn]); // eslint-disable-line react-hooks/exhaustive-deps

  const after = useRef((_f: string, _t: string) => {});
  after.current = (from, to) => {
    const p = chess.get(from as Square);
    if (p?.type === 'p' && (to[1] === '8' || to[1] === '1')) setPromo({ from, to });
    else onMove(from + to);
  };

  useEffect(() => {
    if (!box.current) return;
    cg.current = Chessground(box.current, {
      orientation: mine, coordinates: true, animation: { enabled: true, duration: 180 },
      highlight: { lastMove: true, check: true }, drawable: { enabled: false },
      premovable: { enabled: true, showDests: true, castle: true },
      movable: { free: false, showDests: true, events: { after: (f, t) => after.current(f, t) } },
    });
    return () => { cg.current?.destroy(); cg.current = null; };
  }, [mine]);

  useEffect(() => {
    const api = cg.current;
    if (!api) return;
    api.set({
      fen, turnColor: chess.turn() === 'w' ? 'white' : 'black', check: chess.isCheck(),
      lastMove: last ? [last.slice(0, 2), last.slice(2, 4)] as any : undefined,
      movable: { color: canMove ? mine : undefined, dests: dests as any },
      premovable: { enabled: canMove },
    });
    if (myTurn) api.playPremove(); else if (!canMove) api.cancelPremove();
    setPromo(null);
  }, [fen, last, canMove, myTurn, dests, mine]); // eslint-disable-line react-hooks/exhaustive-deps

  // The board can move on the page without a scroll (a banner opens above it): measure again on every touch.
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const fix = () => { (cg.current as any)?.state?.dom?.bounds?.clear?.(); };
    el.addEventListener('touchstart', fix, { capture: true, passive: true });
    return () => el.removeEventListener('touchstart', fix, { capture: true } as any);
  }, []);

  const undoPromo = () => { setPromo(null); cg.current?.set({ fen, movable: { dests: dests as any } }); };
  return (
    <div className="native-board-fit relative w-full select-none">
      <div className="lichess-board-frame"><div ref={box} className="cg-wrap lichess-board [&_cg-container]:left-0 [&_cg-container]:right-0 [&_cg-container]:mx-auto" /></div>
      {promo && (
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 bg-black/60" onClick={undoPromo}>
          <p className="text-white font-bold">Choose your new piece</p>
          <div className="flex gap-2" onClick={(e) => e.stopPropagation()}>
            {PROMOTE.map((p) => (
              <button key={p} aria-label={NAMES[p]} onClick={() => { setPromo(null); onMove(promo.from + promo.to + p); }}
                className="native-press w-[72px] h-[72px] rounded-2xl bg-[#f0d9b5] flex items-center justify-center">
                <img src={`/pieces/${side}${p.toUpperCase()}.svg`} alt="" className="w-14 h-14" />
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
