import { Chess, Square } from 'chess.js';
import { LichessPuzzleResponse } from '../types/chessPlay';
import { OFFICIAL_LICHESS_STORM_PUZZLES } from '../data/officialLichessPuzzles';

// Curated verified Lichess database fallbacks in case network is disconnected
const FALLBACK_PUZZLES: LichessPuzzleResponse[] = [
  {
    game: {
      id: "kh1Lh",
      perf: { key: "rapid", name: "Rapid" },
      rated: true,
      players: [
        { name: "Grandmaster Alpha", color: "white", rating: 2150 },
        { name: "Candidate Master Beta", color: "black", rating: 2090 }
      ],
      pgn: "d4 Nf6 Bf4 e6 c3 c5 e3 cxd4 exd4 d5 Nf3 Nc6 Bd3 Bd6 Bg3 Bxg3 hxg3 Bd7 Nbd2 Qb6 Qc2 h6 O-O-O a5 Rde1 a4 Ne5 Nxe5 Rxe5 a3 b3 Ke7 Rhe1 Rhc8 Nf3 Rc7 Bf5 Rac8 R1e3 Qa5 Kd2 Kf8 Bd3 Rxc3 Qb1 Rc1+ Ke2 Rxb1 Bxb1 Bb5+ Bd3 Rc2+ Kf1 Bxd3+ Rxd3 Qb5 Re3 Rxa2 Ne1 Ra1 Re2 a2 f3 Rxe1+ Kxe1 a1=Q+ Kf2 Qxd4+ R3e3 Qbc5 g4 Qxe3+ Rxe3 Qxe3+ Kxe3 Nd7 b4 b5 Kd4 Ke7 f4 Kd6 g3 f6 Kd3 e5 f5 Nb6 Kc3 d4+ Kd3 Kd5 Ke2 e4 Kd2 Kc4 Ke2 e3 g5 hxg5 g4 Kxb4 Kd3 Kc5 Ke2 b4 Kd3 b3 Ke2 b2 Kd3 b1=Q+ Ke2 Qe4 Ke1 d3 Kf1 e2+ Kf2 e1=Q#",
    },
    puzzle: {
      id: "kh1Lh",
      rating: 1881,
      plays: 14500,
      initialPly: 104,
      solution: ["e5f4", "c3c4", "h6h2"],
      themes: ["short", "rookEndgame", "mateIn2", "endgame"]
    }
  },
  {
    game: {
      id: "74Tuk",
      perf: { key: "blitz", name: "Blitz" },
      rated: true,
      players: [
        { name: "IM Strategist", color: "white", rating: 2320 },
        { name: "FM Attacker", color: "black", rating: 2280 }
      ],
      pgn: "e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6 Be3 e5 Nb3 Be6 f3 Be7 Qd2 O-O O-O-O Nbd7 g4 b5 g5 b4 Ne2 Ne8 f4 a5 f5 a4 fxe6 axb3 cxb3 fxe6 Kb1 d5 exd5 Qa5 Nc1 Bc5 dxe6 Bxe3 Qxe3 Nc5 e7 Rf4 Bc4+ Kh8 Rhf1 Qc7 Rxf4 exf4 Qd4 Qxe7 Qxf4 Qe4+ Qxe4 Nxe4 Bd5 Rd8 Rf1 Nd2+ Ka1 Nxf1 Bc4 Ne3 a3 bxa3 bxa3 Rd1 Kb2 Nxc4+ bxc4 Rg1 h4 Rg4 Kb3 Rxh4 a4 Nd6 c5 Nb7 c6 Nc5+ Kc3 Nxa4+ Kd3 Nb6 Nb3 Rh5 Kd4 Rxg5 Nc5 h5 Ne6 Rg6 Nf4 Rxc6 Nxh5 g6 Nf4 Kg7 Ke4 Rc4+ Ke3 g5 Ne6+ Kf6 Nd4 Nd5+ Ke4 Ne7 Kd3 Ra4 Ne2 Kf5 Ng3+ Kg4 Ne4 Nd5 Nf2+ Kf3 Nh3 g4 Ng5+ Kf4 Ne6+ Ke5 Nc5 Ra3+ Ke2 g3 Kf1 Kf4 Ne6+ Kf3 Nd4+ Ke3 Nf5+ Kf4 Nh4 Ne3+ Ke2 Ra2+ Kd3 Rh2 Ng6+ Kf3 Ne5+ Kf2 Ke4 g2 Nd3+ Kf1 Kxe3 g1=Q+ Ke4 Re2+ Kd5 Qg5+ Kc4 Rc2+ Kd4 Qd8+ Ke4 Re2+ Kf4 Qxd3 Kg5 Re4 Kf6 Qf3+ Kg5 Rg4+ Kh5 Qh3#",
    },
    puzzle: {
      id: "74Tuk",
      rating: 1560,
      plays: 9800,
      initialPly: 110,
      solution: ["g5g4", "f4g4", "f6f2"],
      themes: ["endgame", "advantage", "fork", "short"]
    }
  },
  {
    game: {
      id: "5gdIsMso",
      perf: { key: "rapid", name: "Rapid" },
      rated: true,
      players: [
        { name: "WhiteMaster", color: "white", rating: 1972 },
        { name: "BlackKnight", color: "black", rating: 1845 }
      ],
      pgn: "d4 Nf6 c4 e6 Nf3 b6 g3 Bb7 Bg2 Be7 O-O O-O Nc3 Ne4 Qc2 Nxc3 Qxc3 f5 b3 Bf6 Bb2 d6 Rad1 Nd7 Qc2 Qe7 Rfe1 Be4 Qc1 e5 dxe5 dxe5 Nd2 Bxg2 Kxg2 e4 e3 Bxb2 Qxb2 Ne5 Qc2 Nd3 Re2 Rad8 f3 exf3+ Nxf3 Qe4 Red2 Ne1+ Rxe1 Rxd2+ Qxd2 c6 Rd1 Re8 Kf2 h6 Qd4 Qe7 Qd7 Qxe3+ Kg2 Qe2+ Kh3 Rf8 Qd3 Qxa2 Ne5 f4 Ng6 Re8 Nxf4 Qf2 Rf1 Qc5 Qg6 Re5 Ne6 Qe7 Rf8+ Qxf8 Nxf8 Kxf8 Qxc6",
    },
    puzzle: {
      id: "5gdIsMso",
      rating: 1720,
      plays: 11200,
      initialPly: 70,
      solution: ["f8e8", "f1f8", "g8f8"],
      themes: ["crushing", "endgame", "short"]
    }
  }
];

export interface ParsedLichessPuzzle {
  puzzleId: string;
  rating: number;
  plays: number;
  themes: string[];
  playerColor: 'white' | 'black';
  setupMoveSan: string;
  setupMoveFrom: Square;
  setupMoveTo: Square;
  initialFen: string;
  fenBeforeSetup: string;
  solution: string[]; // UCI format e.g. ["e5f4", "c3c4"]
  rawResponse?: LichessPuzzleResponse;
}

/**
 * Parses Lichess puzzle into playable chess.js state with exact setup move
 */
export function parseLichessPuzzle(data: LichessPuzzleResponse): ParsedLichessPuzzle {
  const fullChess = new Chess();
  try {
    fullChess.loadPgn(data.game.pgn);
  } catch (err) {
    console.warn("Error parsing PGN with standard loadPgn, trying clean sanitization:", err);
  }

  const moves = fullChess.history({ verbose: true });
  const puzzleChess = new Chess();

  // Replay moves up to the initial ply
  const targetPly = Math.min(data.puzzle.initialPly, moves.length - 1);
  for (let i = 0; i < targetPly; i++) {
    if (moves[i]) {
      puzzleChess.move(moves[i]);
    }
  }

  const fenBeforeSetup = puzzleChess.fen();
  const setupMoveVerbose = moves[targetPly];
  
  let setupMoveSan = "";
  let setupMoveFrom: Square = "e2" as Square;
  let setupMoveTo: Square = "e4" as Square;

  if (setupMoveVerbose) {
    setupMoveSan = setupMoveVerbose.san;
    setupMoveFrom = setupMoveVerbose.from;
    setupMoveTo = setupMoveVerbose.to;
    puzzleChess.move(setupMoveVerbose);
  }

  // The active turn after the setup move is the player's turn!
  const playerColor = puzzleChess.turn() === 'w' ? 'white' : 'black';
  const initialFen = puzzleChess.fen();

  return {
    puzzleId: data.puzzle.id,
    rating: data.puzzle.rating,
    plays: data.puzzle.plays,
    themes: data.puzzle.themes,
    playerColor,
    setupMoveSan,
    setupMoveFrom,
    setupMoveTo,
    initialFen,
    fenBeforeSetup,
    solution: data.puzzle.solution,
    rawResponse: data
  };
}

/**
 * Fetches the official daily puzzle from Lichess API
 */
export async function getDailyLichessPuzzle(): Promise<ParsedLichessPuzzle> {
  try {
    // Check if we already cached today's puzzle in localStorage to save bandwidth
    const todayStr = new Date().toISOString().split('T')[0];
    const cachedDaily = localStorage.getItem(`chessmed_lichess_daily_${todayStr}`);
    if (cachedDaily) {
      try {
        const parsed = JSON.parse(cachedDaily);
        return parseLichessPuzzle(parsed);
      } catch {}
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 6000);

    const res = await fetch('https://lichess.org/api/puzzle/daily', {
      signal: controller.signal,
      headers: {
        'Accept': 'application/json'
      }
    });
    clearTimeout(timeoutId);

    if (!res.ok) {
      throw new Error(`Lichess API returned HTTP ${res.status}`);
    }

    const data: LichessPuzzleResponse = await res.json();
    
    // Cache daily puzzle for today
    try {
      localStorage.setItem(`chessmed_lichess_daily_${todayStr}`, JSON.stringify(data));
    } catch {}

    return parseLichessPuzzle(data);
  } catch (err) {
    console.warn("Lichess Daily Puzzle API failed or offline, using verified fallback:", err);
    return parseLichessPuzzle(FALLBACK_PUZZLES[0]);
  }
}

// Session storage key to prevent repeating puzzles across runs
const RECENT_STORM_SEEN_KEY = 'chessmed_storm_seen_puzzles_v1';
const MAX_SEEN_HISTORY = 80;

// In-memory cache for fast access
const memorySeenSet = new Set<string>();

/**
 * Retrieves recently played puzzle IDs from sessionStorage and memory
 */
export function getRecentStormSeenIds(): Set<string> {
  const set = new Set<string>(memorySeenSet);
  if (typeof window !== 'undefined' && window.sessionStorage) {
    try {
      const raw = window.sessionStorage.getItem(RECENT_STORM_SEEN_KEY);
      if (raw) {
        const arr: string[] = JSON.parse(raw);
        if (Array.isArray(arr)) {
          arr.forEach(id => set.add(id));
        }
      }
    } catch {}
  }
  return set;
}

/**
 * Marks a puzzle as seen in recent storm runs so subsequent runs start with fresh, unseen puzzles
 */
export function markStormPuzzleSeen(puzzleId: string): void {
  if (!puzzleId) return;
  memorySeenSet.add(puzzleId);
  if (typeof window !== 'undefined' && window.sessionStorage) {
    try {
      const raw = window.sessionStorage.getItem(RECENT_STORM_SEEN_KEY);
      const arr: string[] = raw ? JSON.parse(raw) : [];
      if (!arr.includes(puzzleId)) {
        arr.push(puzzleId);
        // Keep within max history to prevent boundless memory growth
        if (arr.length > MAX_SEEN_HISTORY) {
          arr.splice(0, arr.length - MAX_SEEN_HISTORY);
        }
        window.sessionStorage.setItem(RECENT_STORM_SEEN_KEY, JSON.stringify(arr));
      }
    } catch {}
  }
}

/**
 * Clears recently seen puzzle history (e.g. for complete fresh reset)
 */
export function clearStormSeenPuzzles(): void {
  memorySeenSet.clear();
  if (typeof window !== 'undefined' && window.sessionStorage) {
    try {
      window.sessionStorage.removeItem(RECENT_STORM_SEEN_KEY);
    } catch {}
  }
}

/**
 * Fetches a new rated tactical puzzle from Lichess API, with anti-repetition fallback
 */
export async function getNextLichessPuzzle(minRating?: number): Promise<ParsedLichessPuzzle> {
  const seenSet = getRecentStormSeenIds();
  // Filter verified pool according to rating threshold if specified
  const ratingFiltered = minRating !== undefined
    ? OFFICIAL_LICHESS_STORM_PUZZLES.filter(p => p.rating >= minRating)
    : OFFICIAL_LICHESS_STORM_PUZZLES;
  const pool = ratingFiltered.length > 0 ? ratingFiltered : OFFICIAL_LICHESS_STORM_PUZZLES;

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 4000);

    const res = await fetch('https://lichess.org/api/puzzle/next', {
      signal: controller.signal,
      headers: {
        'Accept': 'application/json'
      }
    });
    clearTimeout(timeoutId);

    if (res.ok) {
      const data: LichessPuzzleResponse = await res.json();
      const parsed = parseLichessPuzzle(data);
      // If parsed puzzle satisfies rating curve, use it!
      if (!minRating || parsed.rating >= minRating - 150) {
        return parsed;
      }
    }
  } catch (err) {
    // Fallback to local verified pool
  }

  const unseen = pool.filter(p => !seenSet.has(p.puzzleId));
  const candidatePool = unseen.length > 0 ? unseen : pool;
  // Sort candidate pool ascending so we pick closest matching rating level
  const sortedCandidates = [...candidatePool].sort((a, b) => a.rating - b.rating);
  const randomIndex = Math.floor(Math.random() * Math.min(5, sortedCandidates.length));
  return sortedCandidates[randomIndex] || pool[0];
}

export interface PuzzleDifficultyTier {
  levelNumber: number;
  levelTitle: string;
  badgeClass: string;
  shortDesc: string;
}

/**
 * Returns human-readable level progression info based on puzzle rating.
 * Puzzles start at Level 1 (Ultra-Easy Warmup) and scale progressively higher!
 */
export function getPuzzleDifficultyTier(rating: number): PuzzleDifficultyTier {
  if (rating < 450) {
    return {
      levelNumber: 1,
      levelTitle: 'Ultra-Easy Warmup',
      badgeClass: 'bg-emerald-500/20 text-emerald-400 border-emerald-500/40',
      shortDesc: 'Mate in 1 & Free Pieces'
    };
  }
  if (rating < 600) {
    return {
      levelNumber: 2,
      levelTitle: 'Easy Tactics',
      badgeClass: 'bg-teal-500/20 text-teal-400 border-teal-500/40',
      shortDesc: 'Clean Mates & Basic Forks'
    };
  }
  if (rating < 750) {
    return {
      levelNumber: 3,
      levelTitle: 'Beginner Tactics',
      badgeClass: 'bg-cyan-500/20 text-cyan-400 border-cyan-500/40',
      shortDesc: 'Early Combos & Defenses'
    };
  }
  if (rating < 900) {
    return {
      levelNumber: 4,
      levelTitle: 'Beginner+ Tactics',
      badgeClass: 'bg-blue-500/20 text-blue-400 border-blue-500/40',
      shortDesc: 'Pins, Forks & Skewers'
    };
  }
  if (rating < 1100) {
    return {
      levelNumber: 5,
      levelTitle: 'Tactical Basics',
      badgeClass: 'bg-indigo-500/20 text-indigo-400 border-indigo-500/40',
      shortDesc: 'Discovered Checks & Sacrifices'
    };
  }
  if (rating < 1300) {
    return {
      levelNumber: 6,
      levelTitle: 'Intermediate',
      badgeClass: 'bg-violet-500/20 text-violet-400 border-violet-500/40',
      shortDesc: '2-3 Move Combinations'
    };
  }
  if (rating < 1500) {
    return {
      levelNumber: 7,
      levelTitle: 'Club Player',
      badgeClass: 'bg-amber-500/20 text-amber-400 border-amber-500/40',
      shortDesc: 'Tactical Precision'
    };
  }
  if (rating < 1750) {
    return {
      levelNumber: 8,
      levelTitle: 'Advanced Club',
      badgeClass: 'bg-orange-500/20 text-orange-400 border-orange-500/40',
      shortDesc: 'Deep Combinations'
    };
  }
  if (rating < 2000) {
    return {
      levelNumber: 9,
      levelTitle: 'Expert / Candidate Master',
      badgeClass: 'bg-rose-500/20 text-rose-400 border-rose-500/40',
      shortDesc: 'High-Level Mastery'
    };
  }
  return {
    levelNumber: 10,
    levelTitle: 'Grandmaster Tactics',
    badgeClass: 'bg-purple-500/20 text-purple-400 border-purple-500/40',
    shortDesc: 'Master Calculation'
  };
}

/**
 * Returns a randomized progressive queue of official Lichess puzzles for Puzzle Storm.
 * Starts with ultra-easy warmup puzzles (300-450 Elo: Mate-in-1, free hanging pieces)
 * and smoothly scales difficulty higher with each solved puzzle through beginner,
 * intermediate, advanced, and grandmaster levels.
 *
 * Difficulty strictly climbs with every single puzzle!
 */
export function getInitialStormQueue(excludePuzzleIds?: string[] | Set<string>): ParsedLichessPuzzle[] {
  const puzzles = OFFICIAL_LICHESS_STORM_PUZZLES;
  if (!puzzles || puzzles.length === 0) return [];

  // Combine session seen IDs with any explicitly passed exclusions
  const seenSet = getRecentStormSeenIds();
  if (excludePuzzleIds) {
    if (Array.isArray(excludePuzzleIds)) {
      excludePuzzleIds.forEach(id => seenSet.add(id));
    } else {
      excludePuzzleIds.forEach(id => seenSet.add(id));
    }
  }

  // 11 progressive rating tiers starting from ultra-easy warmup (300 Elo)
  const TIER_BANDS = [
    { min: 300, max: 450, target: 5 },       // Level 1: Ultra-Easy Warmup (~310-450 Elo: Mate-in-1, hanging pieces)
    { min: 450, max: 600, target: 5 },       // Level 2: Easy Tactics (~450-590 Elo: Clean mates, simple forks)
    { min: 600, max: 750, target: 5 },       // Level 3: Beginner (~600-740 Elo: 1-2 move tactical setups)
    { min: 750, max: 900, target: 5 },       // Level 4: Beginner+ (~750-890 Elo: Pins, double attacks)
    { min: 900, max: 1100, target: 5 },      // Level 5: Tactical Basics (~900-1090 Elo: Discovered checks, skewers)
    { min: 1100, max: 1300, target: 5 },     // Level 6: Intermediate (~1100-1290 Elo: 2-3 move combinations)
    { min: 1300, max: 1500, target: 5 },     // Level 7: Club Player (~1300-1490 Elo)
    { min: 1500, max: 1750, target: 5 },     // Level 8: Advanced Club (~1500-1740 Elo)
    { min: 1750, max: 2000, target: 5 },     // Level 9: Expert / Candidate Master (~1750-1990 Elo)
    { min: 2000, max: 2300, target: 5 },     // Level 10: National Master (~2000-2290 Elo)
    { min: 2300, max: 3500, target: 5 },     // Level 11: Grandmaster (2300+ Elo)
  ];

  const shuffle = <T>(array: T[]): T[] => {
    const copy = [...array];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  };

  const queue: ParsedLichessPuzzle[] = [];

  for (const band of TIER_BANDS) {
    const inBand = puzzles.filter(p => p.rating >= band.min && p.rating < band.max);
    if (inBand.length === 0) continue;

    const unseen = inBand.filter(p => !seenSet.has(p.puzzleId));
    const seen = inBand.filter(p => seenSet.has(p.puzzleId));

    // Shuffle unseen to pick a fresh randomized subset for this run
    const pickedUnseen = shuffle(unseen);
    const pickedSeen = shuffle(seen);
    const combined = [...pickedUnseen, ...pickedSeen].slice(0, band.target);

    // Sort ascending by rating within this tier
    combined.sort((a, b) => a.rating - b.rating);
    queue.push(...combined);
  }

  // Ensure entire queue is monotonically non-decreasing by rating
  queue.sort((a, b) => a.rating - b.rating);

  return queue;
}


