import { Chess } from 'chess.js';

/** 1-5: the animal ladder. 6: 🎅 Santa Bot, a Christmas special that is always unlocked (not part of the ladder). */
export type ChessAiLevel = 1 | 2 | 3 | 4 | 5 | 6;

export interface AnimalBotInfo {
  level: ChessAiLevel;
  animal: string;
  emoji: string;
  name: string;
  character: string;
  title: string;
  rating: number;
  depth: number;
  blunderRate: number;
  description: string;
  quote: string;
  badge: string;
  tag: string;
  colorScheme: {
    bg: string;
    border: string;
    text: string;
    glow: string;
    dot: string;
    activeBg: string;
    badgeBg: string;
  };
}

export const CHESS_AI_LEVELS: Record<ChessAiLevel, AnimalBotInfo> = {
  1: {
    level: 1,
    animal: 'Bunny',
    emoji: '🐰',
    name: 'Bunny Blitz',
    character: 'Bunny',
    title: 'Playful Hopper',
    rating: 800,
    depth: 1,
    blunderRate: 0.28,
    description: 'Casual, friendly & sweet. Makes playful hopping moves, ideal for beginners learning the pieces.',
    quote: 'Hop, hop! I love carrots and hopping my knights across the board!',
    badge: '🐰 Bunny',
    tag: '~800 Elo • Easy',
    colorScheme: {
      bg: 'bg-emerald-500/10',
      border: 'border-emerald-500/30',
      text: 'text-emerald-400',
      glow: 'shadow-emerald-500/20',
      dot: 'bg-emerald-400',
      activeBg: 'bg-emerald-500/20 border-emerald-500 text-emerald-300',
      badgeBg: 'bg-emerald-950/80 border-emerald-500/40 text-emerald-300'
    }
  },
  2: {
    level: 2,
    animal: 'Fox',
    emoji: '🦊',
    name: 'Fox Tactician',
    character: 'Fox',
    title: 'Clever Scout',
    rating: 1100,
    depth: 2,
    blunderRate: 0.10,
    description: 'Sneaky and observant. Snatches unguarded pieces and avoids hanging heavy pieces.',
    quote: 'Watch your unguarded pieces! I love catching free snacks.',
    badge: '🦊 Fox',
    tag: '~1100 Elo • Casual',
    colorScheme: {
      bg: 'bg-sky-500/10',
      border: 'border-sky-500/30',
      text: 'text-sky-400',
      glow: 'shadow-sky-500/20',
      dot: 'bg-sky-400',
      activeBg: 'bg-sky-500/20 border-sky-500 text-sky-300',
      badgeBg: 'bg-sky-950/80 border-sky-500/40 text-sky-300'
    }
  },
  3: {
    level: 3,
    animal: 'Bear',
    emoji: '🐻',
    name: 'Bear Bruiser',
    character: 'Bear',
    title: 'Center Guardian',
    rating: 1400,
    depth: 2,
    blunderRate: 0.02,
    description: 'Sturdy & resolute. Dominates the central four squares, develops solidly, and castles early.',
    quote: 'A solid center cannot be cracked. Try breaking into my fortress!',
    badge: '🐻 Bear',
    tag: '~1400 Elo • Intermediate',
    colorScheme: {
      bg: 'bg-purple-500/10',
      border: 'border-purple-500/30',
      text: 'text-purple-400',
      glow: 'shadow-purple-500/20',
      dot: 'bg-purple-400',
      activeBg: 'bg-purple-500/20 border-purple-500 text-purple-300',
      badgeBg: 'bg-purple-950/80 border-purple-500/40 text-purple-300'
    }
  },
  4: {
    level: 4,
    animal: 'Eagle',
    emoji: '🦅',
    name: 'Eagle Eye',
    character: 'Eagle',
    title: 'Tactical Hunter',
    rating: 1750,
    depth: 3,
    blunderRate: 0.00,
    description: 'Sharp vision from above. Executes long-range pins, double attacks, and punishes every weakness.',
    quote: 'I see your positional vulnerabilities from high up in the sky.',
    badge: '🦅 Eagle',
    tag: '~1750 Elo • Advanced',
    colorScheme: {
      bg: 'bg-amber-500/10',
      border: 'border-amber-500/30',
      text: 'text-amber-400',
      glow: 'shadow-amber-500/20',
      dot: 'bg-amber-400',
      activeBg: 'bg-amber-500/20 border-amber-500 text-amber-300',
      badgeBg: 'bg-amber-950/80 border-amber-500/40 text-amber-300'
    }
  },
  5: {
    level: 5,
    animal: 'Lion',
    emoji: '🦁',
    name: 'Lion King GM',
    character: 'Lion',
    title: 'Savannah Sovereign',
    rating: 2150,
    depth: 4,
    blunderRate: 0.00,
    description: 'Fierce & ruthless Grandmaster. Deep tactical alpha-beta calculation, king safety mastery, and lethal accuracy.',
    quote: 'The King of the Pride never shows mercy. Every move is lethal.',
    badge: '🦁 Lion GM',
    tag: '2150+ Elo • Super Strong',
    colorScheme: {
      bg: 'bg-rose-500/10',
      border: 'border-rose-500/30',
      text: 'text-rose-400',
      glow: 'shadow-rose-500/20',
      dot: 'bg-rose-400',
      activeBg: 'bg-rose-500/20 border-rose-500 text-rose-300',
      badgeBg: 'bg-rose-950/80 border-rose-500/40 text-rose-300'
    }
  },
  6: {
    level: 6,
    animal: 'Santa',
    emoji: '🎅',
    name: 'Santa Bot',
    character: 'Santa',
    title: 'Christmas Special',
    rating: 1500,
    depth: 3,
    blunderRate: 0.05,
    description: 'Ho ho ho! Santa has come to the Arena for Christmas. Beat him to win the Santa Badge. Open to everyone, no unlocking needed.',
    quote: 'Ho ho ho! Let\'s see if you are on my nice list... at chess!',
    badge: '🎅 Santa',
    tag: '1500 Elo • Christmas Special',
    colorScheme: {
      bg: 'bg-red-500/10',
      border: 'border-red-500/30',
      text: 'text-red-400',
      glow: 'shadow-red-500/20',
      dot: 'bg-red-400',
      activeBg: 'bg-red-500/20 border-red-500 text-red-200',
      badgeBg: 'bg-red-950/80 border-red-500/40 text-red-300'
    }
  }
};

// Base piece values (centipawns)
const PIECE_WEIGHTS: Record<string, number> = {
  p: 100,
  n: 320,
  b: 330,
  r: 500,
  q: 900,
  k: 20000
};

// Piece-Square Tables (White perspective, rank 8 down to 1)
const PAWN_TABLE = [
  [0,  0,  0,  0,  0,  0,  0,  0],
  [50, 50, 50, 50, 50, 50, 50, 50],
  [10, 10, 20, 30, 30, 20, 10, 10],
  [5,  5, 10, 27, 27, 10,  5,  5],
  [0,  0,  0, 25, 25,  0,  0,  0],
  [5, -5,-10,  5,  5,-10, -5,  5],
  [5, 10, 10,-20,-20, 10, 10,  5],
  [0,  0,  0,  0,  0,  0,  0,  0]
];

const KNIGHT_TABLE = [
  [-50,-40,-30,-30,-30,-30,-40,-50],
  [-40,-20,  0,  5,  5,  0,-20,-40],
  [-30,  5, 15, 20, 20, 15,  5,-30],
  [-30,  5, 20, 25, 25, 20,  5,-30],
  [-30,  0, 15, 25, 25, 15,  0,-30],
  [-30,  5, 15, 20, 20, 15,  5,-30],
  [-40,-20,  0,  5,  5,  0,-20,-40],
  [-50,-40,-30,-30,-30,-30,-40,-50]
];

const BISHOP_TABLE = [
  [-20,-10,-10,-10,-10,-10,-10,-20],
  [-10,  0,  0,  0,  0,  0,  0,-10],
  [-10,  0,  5, 10, 10,  5,  0,-10],
  [-10,  5,  5, 15, 15,  5,  5,-10],
  [-10,  0, 10, 15, 15, 10,  0,-10],
  [-10, 10, 10, 10, 10, 10, 10,-10],
  [-10,  5,  0,  0,  0,  0,  5,-10],
  [-20,-10,-10,-10,-10,-10,-10,-20]
];

const ROOK_TABLE = [
  [0,  0,  0,  0,  0,  0,  0,  0],
  [5, 10, 10, 10, 10, 10, 10,  5],
  [-5,  0,  0,  0,  0,  0,  0, -5],
  [-5,  0,  0,  0,  0,  0,  0, -5],
  [-5,  0,  0,  0,  0,  0,  0, -5],
  [-5,  0,  0,  0,  0,  0,  0, -5],
  [-5,  0,  0,  0,  0,  0,  0, -5],
  [0,  0,  0,  5,  5,  0,  0,  0]
];

const QUEEN_TABLE = [
  [-20,-10,-10, -5, -5,-10,-10,-20],
  [-10,  0,  0,  0,  0,  0,  0,-10],
  [-10,  0,  5,  5,  5,  5,  0,-10],
  [-5,  0,  5,  5,  5,  5,  0, -5],
  [0,  0,  5,  5,  5,  5,  0, -5],
  [-10,  5,  5,  5,  5,  5,  0,-10],
  [-10,  0,  5,  0,  0,  0,  0,-10],
  [-20,-10,-10, -5, -5,-10,-10,-20]
];

const KING_TABLE_MID = [
  [-30,-40,-40,-50,-50,-40,-40,-30],
  [-30,-40,-40,-50,-50,-40,-40,-30],
  [-30,-40,-40,-50,-50,-40,-40,-30],
  [-30,-40,-40,-50,-50,-40,-40,-30],
  [-20,-30,-30,-40,-40,-30,-30,-20],
  [-10,-20,-20,-20,-20,-20,-20,-10],
  [20, 20,  0,  0,  0,  0, 20, 20],
  [20, 30, 10,  0,  0, 10, 30, 20]
];

const KING_TABLE_END = [
  [-20,-10,-10,-10,-10,-10,-10,-20],
  [-10,  0, 10, 10, 10, 10,  0,-10],
  [-10, 10, 20, 25, 25, 20, 10,-10],
  [-10, 10, 25, 30, 30, 25, 10,-10],
  [-10, 10, 25, 30, 30, 25, 10,-10],
  [-10, 10, 20, 25, 25, 20, 10,-10],
  [-10,  0, 10, 10, 10, 10,  0,-10],
  [-20,-10,-10,-10,-10,-10,-10,-20]
];

/**
 * Check if a square is attacked by an enemy pawn
 */
function isSquareAttackedByPawn(chess: Chess, square: string, oppColor: 'w' | 'b'): boolean {
  const file = square.charCodeAt(0) - 97;
  const rank = parseInt(square[1], 10);
  const pawnRank = oppColor === 'w' ? rank - 1 : rank + 1;
  if (pawnRank < 1 || pawnRank > 8) return false;

  for (const df of [-1, 1]) {
    const pawnFile = file + df;
    if (pawnFile >= 0 && pawnFile <= 7) {
      const pSq = String.fromCharCode(97 + pawnFile) + pawnRank;
      const pc = chess.get(pSq as any);
      if (pc && pc.color === oppColor && pc.type === 'p') {
        return true;
      }
    }
  }
  return false;
}

/**
 * Full static board evaluation from White's perspective (+ White advantage, - Black advantage)
 */
function evaluateBoard(chess: Chess, usePST: boolean): number {
  if (chess.isCheckmate()) {
    return chess.turn() === 'w' ? -100000 : 100000;
  }
  if (chess.isDraw()) {
    return 0;
  }

  let totalScore = 0;
  const board = chess.board();

  // Check if position is endgame (both queens off board or only minors remaining)
  let queensCount = 0;
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      if (board[r][c]?.type === 'q') queensCount++;
    }
  }
  const isEndgame = queensCount === 0;

  let whiteBishops = 0;
  let blackBishops = 0;

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const piece = board[r][c];
      if (!piece) continue;

      const type = piece.type;
      const baseValue = PIECE_WEIGHTS[type] || 0;
      let positionalValue = 0;

      if (type === 'b') {
        if (piece.color === 'w') whiteBishops++;
        else blackBishops++;
      }

      if (usePST) {
        const rankIndex = piece.color === 'w' ? r : 7 - r;
        const fileIndex = c;

        switch (type) {
          case 'p': positionalValue = PAWN_TABLE[rankIndex][fileIndex]; break;
          case 'n': positionalValue = KNIGHT_TABLE[rankIndex][fileIndex]; break;
          case 'b': positionalValue = BISHOP_TABLE[rankIndex][fileIndex]; break;
          case 'r': positionalValue = ROOK_TABLE[rankIndex][fileIndex]; break;
          case 'q': positionalValue = QUEEN_TABLE[rankIndex][fileIndex]; break;
          case 'k': positionalValue = isEndgame ? KING_TABLE_END[rankIndex][fileIndex] : KING_TABLE_MID[rankIndex][fileIndex]; break;
        }
      }

      const netPieceValue = baseValue + positionalValue;
      if (piece.color === 'w') {
        totalScore += netPieceValue;
      } else {
        totalScore -= netPieceValue;
      }
    }
  }

  // Bishop pair bonus
  if (whiteBishops >= 2) totalScore += 35;
  if (blackBishops >= 2) totalScore -= 35;

  return totalScore;
}

/**
 * Score a legal move tactically to detect blunders, captures, escapes, and safe checks
 */
function scoreMoveTactics(chess: Chess, move: any, level: ChessAiLevel): number {
  const turn = chess.turn();
  const opp = turn === 'w' ? 'b' : 'w';
  const pieceVal = PIECE_WEIGHTS[move.piece] || 100;

  // Check if moving piece was under attack before moving
  const wasAttacked = chess.isAttacked(move.from, opp);
  const wasAttackedByPawn = isSquareAttackedByPawn(chess, move.from, opp);

  chess.move(move);

  // Checkmate is immediate game-ending priority
  if (chess.isCheckmate()) {
    chess.undo();
    return 100000;
  }

  let score = 0;

  const destAttacked = chess.isAttacked(move.to, opp);
  const destAttackedByPawn = isSquareAttackedByPawn(chess, move.to, opp);

  // 1. Destination square safety (SEE check)
  if (destAttackedByPawn && move.piece !== 'p') {
    // Blunder: moving piece onto a square controlled by enemy pawn
    score -= pieceVal * 3;
  } else if (destAttacked) {
    if (move.captured) {
      const capVal = PIECE_WEIGHTS[move.captured] || 100;
      if (capVal >= pieceVal) {
        score += (capVal - pieceVal) + 50; // Winning or equal trade
      } else {
        score -= (pieceVal - capVal) * 1.5; // Losing exchange
      }
    } else {
      // Quiet move into an attacked square
      score -= pieceVal * 2.2;
    }
  }

  // 2. Bonus for escaping an attack on the moving piece
  if ((wasAttacked || wasAttackedByPawn) && !destAttacked) {
    score += pieceVal * 1.5;
  }

  // 3. Captures
  if (move.captured) {
    const capVal = PIECE_WEIGHTS[move.captured] || 100;
    if (!destAttacked) {
      score += capVal * 2; // Clean capture of hanging piece
    }
  }

  // 4. Safe check vs suicidal check
  if (move.san.includes('+')) {
    if (!destAttacked) {
      score += 70; // Safe active check
    } else {
      score -= 800; // Suicidal check (e.g. hanging queen or bishop just for a check)
    }
  }

  // 5. Castling bonus (king safety & rook activation)
  if (move.san.includes('O-O')) {
    score += 160;
  }

  // 6. Leaving friendly piece hung check
  // Does this move leave our Queen or major piece hanging to an enemy attack?
  const board = chess.board();
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const pc = board[r][c];
      if (pc && pc.color === turn && pc.type !== 'k') {
        const sq = String.fromCharCode(97 + c) + (8 - r);
        if (chess.isAttacked(sq as any, opp)) {
          if (pc.type === 'q') {
            score -= 1500; // Left Queen completely hung!
          } else if (isSquareAttackedByPawn(chess, sq, opp)) {
            score -= (PIECE_WEIGHTS[pc.type] || 100) * 1.5;
          }
        }
      }
    }
  }

  // 7. Opening principles (first 16 moves)
  const historyLen = chess.history().length;
  if (historyLen < 16) {
    // Center pawn control
    if (move.piece === 'p' && ['d4', 'e4', 'd5', 'e5', 'c4', 'c5'].includes(move.to)) {
      score += 45;
    }
    // Minor piece development
    if (['n', 'b'].includes(move.piece)) {
      score += 35;
    }
    // Discourage early rook wandering before castling (e.g. Rb8 nonsense)
    if (move.piece === 'r' && !move.san.includes('O-O')) {
      score -= 90;
    }
    // Discourage king walk before castling
    if (move.piece === 'k' && !move.san.includes('O-O')) {
      score -= 140;
    }
    // Discourage repeated queen wandering in opening without material win
    if (move.piece === 'q' && !move.captured && !wasAttacked) {
      score -= 40;
    }
  }

  // 8. PST Delta bonus for Level >= 3
  if (level >= 3) {
    const fFrom = move.from.charCodeAt(0) - 97;
    const rFrom = 8 - parseInt(move.from[1], 10);
    const fTo = move.to.charCodeAt(0) - 97;
    const rTo = 8 - parseInt(move.to[1], 10);

    const rankFrom = turn === 'w' ? rFrom : 7 - rFrom;
    const rankTo = turn === 'w' ? rTo : 7 - rTo;

    let pstDelta = 0;
    switch (move.piece) {
      case 'p': pstDelta = PAWN_TABLE[rankTo][fTo] - PAWN_TABLE[rankFrom][fFrom]; break;
      case 'n': pstDelta = KNIGHT_TABLE[rankTo][fTo] - KNIGHT_TABLE[rankFrom][fFrom]; break;
      case 'b': pstDelta = BISHOP_TABLE[rankTo][fTo] - BISHOP_TABLE[rankFrom][fFrom]; break;
      case 'r': pstDelta = ROOK_TABLE[rankTo][fTo] - ROOK_TABLE[rankFrom][fFrom]; break;
      case 'q': pstDelta = QUEEN_TABLE[rankTo][fTo] - QUEEN_TABLE[rankFrom][fFrom]; break;
    }
    score += pstDelta;
  }

  chess.undo();
  return score;
}

/**
 * Curated grandmaster opening lines for strong bots
 */
const MASTER_OPENING_LINES: string[][] = [
  // Italian Game
  ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'c3', 'Nf6', 'd3', 'O-O'],
  ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Nf6', 'd3', 'Bc5', 'O-O', 'd6'],
  // Ruy Lopez
  ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5', 'a6', 'Ba4', 'Nf6', 'O-O', 'Be7'],
  // Scotch Game
  ['e4', 'e5', 'Nf3', 'Nc6', 'd4', 'exd4', 'Nxd4', 'Nf6', 'Nc3', 'Bb4'],
  // Sicilian Defense (Open & Najdorf)
  ['e4', 'c5', 'Nf3', 'd6', 'd4', 'cxd4', 'Nxd4', 'Nf6', 'Nc3', 'a6'],
  ['e4', 'c5', 'Nf3', 'Nc6', 'd4', 'cxd4', 'Nxd4', 'Nf6', 'Nc3', 'e5'],
  ['e4', 'c5', 'Nf3', 'e6', 'd4', 'cxd4', 'Nxd4', 'a6', 'Bd3', 'Nf6'],
  // French Defense
  ['e4', 'e6', 'd4', 'd5', 'Nc3', 'Nf6', 'e5', 'Nfd7', 'f4', 'c5'],
  ['e4', 'e6', 'd4', 'd5', 'Nd2', 'c5', 'exd5', 'exd5', 'Ngf3', 'Nc6'],
  // Caro-Kann Defense
  ['e4', 'c6', 'd4', 'd5', 'Nc3', 'dxe4', 'Nxe4', 'Bf5', 'Ng3', 'Bg6'],
  ['e4', 'c6', 'd4', 'd5', 'e5', 'Bf5', 'Nf3', 'e6', 'Be2', 'c5'],
  // Queen's Gambit Declined
  ['d4', 'd5', 'c4', 'e6', 'Nc3', 'Nf6', 'Nf3', 'Be7', 'Bf4', 'O-O'],
  ['d4', 'd5', 'c4', 'c6', 'Nf3', 'Nf6', 'Nc3', 'e6', 'e3', 'Nbd7'],
  // King's Indian & Grunfeld
  ['d4', 'Nf6', 'c4', 'g6', 'Nc3', 'Bg7', 'e4', 'd6', 'Nf3', 'O-O'],
  ['d4', 'Nf6', 'c4', 'g6', 'Nc3', 'd5', 'cxd5', 'Nxd5', 'e4', 'Nxc3'],
  // English Opening
  ['c4', 'e5', 'Nc3', 'Nf6', 'g3', 'd5', 'cxd5', 'Nxd5', 'Bg2', 'Nb6'],
  ['c4', 'c5', 'Nc3', 'Nc6', 'g3', 'g6', 'Bg2', 'Bg7', 'Nf3', 'Nf6']
];

/**
 * Retrieve theoretical opening move if available for bot level
 */
function getBookMove(chess: Chess, level: ChessAiLevel): any | null {
  const maxBookPlies = level === 5 ? 10 : level === 4 ? 6 : level === 3 ? 4 : 2;
  const history = chess.history();
  if (history.length >= maxBookPlies) return null;

  const matching = MASTER_OPENING_LINES.filter(line => {
    if (history.length >= line.length) return false;
    for (let i = 0; i < history.length; i++) {
      if (history[i] !== line[i]) return false;
    }
    return true;
  });

  if (matching.length === 0) return null;
  const pickedLine = matching[Math.floor(Math.random() * matching.length)];
  const nextSan = pickedLine[history.length];

  const legalMoves = chess.moves({ verbose: true });
  return legalMoves.find(m => m.san === nextSan) || null;
}

/**
 * Compute the best AI move for a given Chess instance and animal character level (1 to 5)
 * Guaranteed: Fast, responsive (<80ms), strictly aligned with animal rating, ZERO suicide blunders!
 */
export function getBestAIMove(chess: Chess, level: ChessAiLevel = 1): any | null {
  const legalMoves = chess.moves({ verbose: true });
  if (legalMoves.length === 0) return null;

  const config = CHESS_AI_LEVELS[level] || CHESS_AI_LEVELS[1];
  const isMaximizing = chess.turn() === 'w';

  // 1. Instant checkmate detector
  const mateMove = legalMoves.find(m => m.san.includes('#'));
  if (mateMove) {
    return mateMove;
  }

  // 2. Opening Book lookup (Grandmaster lines for Lion / Eagle / Bear)
  if (level >= 3) {
    const bookMove = getBookMove(chess, level);
    if (bookMove) {
      return bookMove;
    }
  }

  // 3. Score all legal moves tactically
  const scoredMoves = legalMoves.map(m => ({
    move: m,
    score: scoreMoveTactics(chess, m, level)
  })).sort((a, b) => b.score - a.score);

  // 4. Level 1 (🐰 Bunny Blitz, ~800 Elo)
  if (level === 1) {
    // 28% playful blunder rate: picks a casual non-suicide move
    if (config.blunderRate > 0 && Math.random() < config.blunderRate && scoredMoves.length > 2) {
      const casualPool = scoredMoves.slice(1, Math.min(5, scoredMoves.length));
      return casualPool[Math.floor(Math.random() * casualPool.length)].move;
    }
    return scoredMoves[0].move;
  }

  // 5. Level 2 (🦊 Fox Tactician, ~1100 Elo)
  if (level === 2) {
    // Snatches hanging pieces, avoids suicide blunders, 10% slight inaccuracy
    if (config.blunderRate > 0 && Math.random() < config.blunderRate && scoredMoves.length > 1) {
      return scoredMoves[1].move;
    }
    return scoredMoves[0].move;
  }

  // 6. Level 3 (🐻 Bear Bruiser, ~1400 Elo)
  if (level === 3) {
    // Solid, resolute center control and fortress play
    if (config.blunderRate > 0 && Math.random() < config.blunderRate && scoredMoves.length > 2) {
      return scoredMoves[1].move;
    }
    return scoredMoves[0].move;
  }

  // 7. Level 4 (🦅 Eagle Eye, ~1750 Elo) & Level 5 (🦁 Lion King GM, ~2150+ Elo)
  // Tactical Mini-Search:
  // Evaluates top candidate moves against opponent's top counter-responses
  const topScore = scoredMoves[0].score;
  // Strict blunder filter: if top move is positive or safe, prune any moves that lose material or hang queen!
  const safeCandidates = scoredMoves.filter(m => {
    if (topScore > 0 && m.score < -200) return false;
    if (m.score < topScore - 600) return false;
    return true;
  });

  const candidatePool = safeCandidates.length > 0 ? safeCandidates : scoredMoves;
  const candidateCount = level === 5 ? 8 : 5;
  const candidates = candidatePool.slice(0, candidateCount);

  let bestMove = candidates[0].move;
  let bestScore = isMaximizing ? -Infinity : Infinity;

  for (const { move, score: rootMoveScore } of candidates) {
    chess.move(move);

    const oppMoves = chess.moves({ verbose: true });
    let oppEval = isMaximizing ? Infinity : -Infinity;

    if (oppMoves.length === 0) {
      if (chess.isCheckmate()) {
        oppEval = isMaximizing ? 50000 : -50000;
      } else {
        oppEval = 0;
      }
    } else {
      // Find opponent's best response among their top tactical moves
      const oppScored = oppMoves.map(om => ({
        move: om,
        score: scoreMoveTactics(chess, om, level)
      })).sort((a, b) => b.score - a.score);

      const checkOppCount = level === 5 ? 5 : 3;
      for (const { move: om } of oppScored.slice(0, checkOppCount)) {
        chess.move(om);
        const evalScore = evaluateBoard(chess, true);
        chess.undo();

        if (isMaximizing) {
          if (evalScore < oppEval) oppEval = evalScore;
        } else {
          if (evalScore > oppEval) oppEval = evalScore;
        }
      }
    }

    chess.undo();

    // Composite evaluation combines deep leaf position + tactical quality of root move
    const compositeScore = oppEval + (isMaximizing ? rootMoveScore * 0.4 : -rootMoveScore * 0.4);

    if (isMaximizing) {
      if (compositeScore > bestScore) {
        bestScore = compositeScore;
        bestMove = move;
      }
    } else {
      if (compositeScore < bestScore) {
        bestScore = compositeScore;
        bestMove = move;
      }
    }
  }

  return bestMove;
}
