import React, { useEffect, useRef, useMemo } from 'react';
import { Chess, Square } from 'chess.js';
import { Chessground } from 'chessground';
import { Api } from 'chessground/api';
import { isNativePlatform } from '../lib/devicePlatform';

// Lichess-style board skin: loaded ONLY inside the Android app. Every rule is scoped to .lichess-board,
// so the website never uses it.
if (isNativePlatform()) {
  import('../native/board.css');
}

/**
 * Maps chess.js legal moves to Chessground movable destinations structure
 */
function getDests(chess: Chess): Map<string, string[]> {
  const dests = new Map<string, string[]>();
  const legalMoves = chess.moves({ verbose: true });
  
  legalMoves.forEach(m => {
    const from = m.from;
    const to = m.to;
    if (dests.has(from)) {
      dests.get(from)!.push(to);
    } else {
      dests.set(from, [to]);
    }
  });
  return dests;
}

/**
 * App lessons only (castleOnRook): the King on his home square may also be dropped two squares sideways or onto his own
 * corner Rook, even when castling is not allowed there, so the lesson can treat it as a move (castling, or a wrong try).
 */
function addCastleTries(chess: Chess, dests: Map<string, string[]>): Map<string, string[]> {
  const color = chess.turn();
  const rank = color === 'w' ? '1' : '8';
  const king = chess.get(`e${rank}` as Square);
  if (!king || king.type !== 'k' || king.color !== color) return dests;
  const list = [...(dests.get(`e${rank}`) || [])];
  for (const [rookFile, kingFile] of [['h', 'g'], ['a', 'c']]) {
    const rook = chess.get(`${rookFile}${rank}` as Square);
    if (!rook || rook.type !== 'r' || rook.color !== color) continue;
    for (const sq of [`${kingFile}${rank}`, `${rookFile}${rank}`]) if (!list.includes(sq)) list.push(sq);
  }
  if (list.length) dests.set(`e${rank}`, list);
  return dests;
}

interface ChessBoardProps {
  key?: React.Key;
  chess: Chess;
  orientation: 'white' | 'black';
  onMove: (from: Square, to: Square, promotion?: string) => void;
  interactive: boolean;
  theme?: 'green' | 'gold' | 'wood';
  movableColor?: 'white' | 'black' | 'both' | 'none';
  /** Optional (app lessons): arrows (with dest) / circles (without) drawn on the board. Players can't draw their own then. */
  shapes?: BoardShape[];
  /** Optional (app lessons): fires when a square is tapped, even when the board isn't interactive. */
  onSquareTap?: (square: string) => void;
  /** Optional (app lessons): the King can be dropped on his Rook / two squares sideways to castle (see addCastleTries). */
  castleOnRook?: boolean;
}

export interface BoardShape { orig: string; dest?: string; brush: 'green' | 'blue' | 'yellow' }

const toDrawShapes = (shapes: BoardShape[]) =>
  shapes.map((s) => (s.dest ? { orig: s.orig, dest: s.dest, brush: s.brush } : { orig: s.orig, brush: s.brush })) as any;

export default function ChessBoard({
  chess,
  orientation,
  onMove,
  interactive,
  theme = 'green',
  movableColor,
  shapes,
  onSquareTap,
  castleOnRook
}: ChessBoardProps) {
  // The website never passes castleOnRook, so its boards keep the plain legal-move destinations.
  const destsFor = (c: Chess) => (castleOnRook ? addCastleTries(c, getDests(c)) : getDests(c));
  const containerRef = useRef<HTMLDivElement>(null);
  const cgRef = useRef<Api | null>(null);
  const lichess = isNativePlatform(); // app: Lichess-style board; website: unchanged

  // Track onMove callback in a Ref to prevent Chessground stale closures
  const onMoveRef = useRef(onMove);
  useEffect(() => {
    onMoveRef.current = onMove;
  }, [onMove]);
  const onSquareTapRef = useRef(onSquareTap);
  onSquareTapRef.current = onSquareTap;

  // Track checking king's square name
  const checkSquare = useMemo(() => {
    if (!chess.isCheck()) return undefined;
    
    const activeColor = chess.turn(); // 'w' or 'b'
    let kingSquare: string | undefined = undefined;
    
    // Search the 8x8 matrix board
    const boardState = chess.board();
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const piece = boardState[r][c];
        if (piece && piece.type === 'k' && piece.color === activeColor) {
          kingSquare = piece.square;
          break;
        }
      }
      if (kingSquare) break;
    }
    return kingSquare;
  }, [chess, chess.fen(), chess.isCheck()]);

  // Determine active turn matching client authorization values
  const currentTurnColor = chess.turn() === 'w' ? 'white' : 'black';

  // Determine who can move based on interactive and movableColor settings
  const finalMovableColor = useMemo(() => {
    if (!interactive) return undefined;
    if (movableColor === 'none') return undefined;
    if (movableColor === 'white') return 'white';
    if (movableColor === 'black') return 'black';
    if (movableColor === 'both') return 'both';
    return currentTurnColor;
  }, [interactive, movableColor, currentTurnColor]);

  // Instantiate or update Chessground options
  useEffect(() => {
    if (!containerRef.current) return;

    // Create a new Chessground instance on first mount or reset
    if (!cgRef.current) {
      cgRef.current = Chessground(containerRef.current, {
        fen: chess.fen(),
        orientation: orientation,
        turnColor: currentTurnColor,
        check: checkSquare,
        coordinates: lichess,
        animation: {
          enabled: true,
          duration: 220
        },
        movable: {
          color: finalMovableColor,
          free: false,
          dests: interactive ? destsFor(chess) as any : undefined,
          events: {
            after: (orig, dest) => {
              // Fire move callback to outer game manager state via Ref
              onMoveRef.current(orig as Square, dest as Square);
            }
          }
        },
        highlight: {
          lastMove: true,
          check: true
        },
        // Only when the optional lesson props are given (the website never passes them).
        ...(shapes ? { drawable: { enabled: false, visible: true, autoShapes: toDrawShapes(shapes) } } : {}),
        ...(onSquareTap ? { events: { select: (key: string) => onSquareTapRef.current?.(key) } } : {})
      });
    } else {
      // Direct state update patch to avoid resetting whole instance container elements
      cgRef.current.set({
        fen: chess.fen(),
        orientation: orientation,
        turnColor: currentTurnColor,
        check: checkSquare,
        movable: {
          color: finalMovableColor,
          dests: interactive ? destsFor(chess) as any : undefined
        }
      });
    }
  }, [chess, chess.fen(), orientation, interactive, currentTurnColor, finalMovableColor, checkSquare]);

  // Lesson shapes (arrows / circles): redrawn when they or the position change.
  const shapesKey = shapes ? JSON.stringify(shapes) : '';
  useEffect(() => {
    if (shapes && cgRef.current) cgRef.current.setAutoShapes(toDrawShapes(shapes));
  }, [shapesKey, chess.fen()]); // eslint-disable-line react-hooks/exhaustive-deps

  // Lesson boards: text above the board (hints, Lion's bubble) can push it down without a scroll or resize,
  // and Chessground would keep the old position, so taps land on the wrong squares. Re-measure the board on
  // every touch (capture phase = before Chessground handles it). Only with the lesson props: the website never passes them.
  const lessonBoard = !!shapes || !!onSquareTap;
  useEffect(() => {
    const el = containerRef.current;
    if (!lessonBoard || !el) return;
    const remeasure = () => { (cgRef.current as any)?.state?.dom?.bounds?.clear?.(); };
    el.addEventListener('touchstart', remeasure, { capture: true, passive: true });
    el.addEventListener('mousedown', remeasure, { capture: true });
    return () => {
      el.removeEventListener('touchstart', remeasure, { capture: true } as any);
      el.removeEventListener('mousedown', remeasure, { capture: true } as any);
    };
  }, [lessonBoard]);

  // Handle unmounting cleanups safely
  useEffect(() => {
    return () => {
      if (cgRef.current) {
        cgRef.current.destroy();
        cgRef.current = null;
      }
    };
  }, []);

  // Standard chess coordinates arranged correctly according to player orientation
  // When White: Ranks top-to-bottom 8..1, Files left-to-right a..h
  // When Black: Ranks top-to-bottom 1..8, Files left-to-right h..a
  const ranks = useMemo(() => {
    return orientation === 'black'
      ? ['1', '2', '3', '4', '5', '6', '7', '8']
      : ['8', '7', '6', '5', '4', '3', '2', '1'];
  }, [orientation]);

  const files = useMemo(() => {
    return orientation === 'black'
      ? ['h', 'g', 'f', 'e', 'd', 'c', 'b', 'a']
      : ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
  }, [orientation]);

  if (lichess) {
    return (
      <div className="w-full mx-auto select-none">
        <div className="lichess-board-frame">
          <div ref={containerRef} id="chessground-board-arena" className="cg-wrap lichess-board" />
        </div>
      </div>
    );
  }

  return (
    <div className="w-full max-w-[460px] sm:max-w-[500px] lg:max-w-[540px] mx-auto select-none">
      {/* Outer frame bezel: Houses coordinates cleanly outside the playing squares */}
      <div className="bg-slate-900/90 border border-slate-750/90 rounded-2xl p-1 sm:p-2 shadow-2xl">
        
        {/* Main board row: Left rank numbers outside squares + 8x8 Chessground grid */}
        <div className="flex items-stretch">
          {/* Numbers 8 down to 1 (or 1 to 8) vertically outside the squares */}
          <div 
            className="w-4 sm:w-5 flex flex-col justify-between items-center select-none shrink-0 pr-0.5"
            aria-hidden="true"
          >
            {ranks.map((r) => (
              <div 
                key={r} 
                className="flex-1 flex items-center justify-center text-[10px] sm:text-xs font-mono font-bold text-slate-400 select-none"
              >
                {r}
              </div>
            ))}
          </div>

          {/* 8x8 Chessboard */}
          <div className="flex-1 aspect-square relative rounded-xl overflow-hidden border border-slate-700/80 shadow-inner">
            <div 
              ref={containerRef} 
              id="chessground-board-arena"
              className={`cg-wrap w-full h-full ${
                theme === 'wood' ? 'wood-board' : theme === 'gold' ? 'gold-board' : 'green-board'
              }`} 
            />
          </div>
        </div>

        {/* Bottom row: Spacer on left + Letters a to h horizontally outside the squares */}
        <div className="flex items-center pt-1" aria-hidden="true">
          <div className="w-4 sm:w-5 shrink-0 pr-0.5" />
          <div className="flex-1 flex items-center justify-between select-none">
            {files.map((f) => (
              <div 
                key={f} 
                className="flex-1 text-center text-[10px] sm:text-xs font-mono font-bold text-slate-400 select-none lowercase"
              >
                {f}
              </div>
            ))}
          </div>
        </div>

      </div>
    </div>
  );
}
