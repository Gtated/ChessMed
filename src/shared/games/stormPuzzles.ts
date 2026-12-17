/**
 * App-only fixes for the Puzzle Storm / Puzzles puzzle library (the website keeps its own copy unchanged).
 *
 * Every puzzle in src/data/officialLichessPuzzles.ts was checked with the app engine (src/native/bot/engine.ts):
 * the answer must be legal, must really win (or mate, if the puzzle says mate), and no other non-mating move
 * may be about as good (otherwise a player finds a good move and still loses a strike).
 * BROKEN_PUZZLE_IDS failed that check (all were hand-made "ez_" puzzles). The app now drops every hand-made
 * "ez_" puzzle and uses real Lichess puzzles instead (lichessExtraPuzzles.ts, also engine-checked).
 */
import { OFFICIAL_LICHESS_STORM_PUZZLES } from "../../data/officialLichessPuzzles";
import { LICHESS_EXTRA_PUZZLES } from "./lichessExtraPuzzles";
import { getNextLichessPuzzle, getRecentStormSeenIds, type ParsedLichessPuzzle } from "../../services/lichessPuzzleService";

export const BROKEN_PUZZLE_IDS = new Set<string>([
  // no mate / the answer loses material
  "ez_04_backrank_rd1", "ez_13_kiss_of_death", "ez_17_queen_battery_g7", "ez_28_bishop_mate_c4f7",
  "ez_28c_backrank_rook_e8", "ez_29_caro_smothered_nd6", "ez_31_black_queen_smother", "ez_33_queen_d8_mate",
  "ez_38_mate_queen_f7_knight_e5", "ez_42_mate_queen_c7", "ez_43_mate_in_1_queen_e8",
  // "free piece" that is not actually free
  "ez_12_free_bishop", "ez_35_hanging_rook_b8", "ez_37_double_attack_queen", "ez_40_free_queen_capture_c6",
  // another move is just as good, so a correct-looking move was punished
  "ez_22_free_bishop_take", "ez_30_fork_knight_f7", "ez_34_queen_pin_knight",
]);

/** Hand-made puzzles (ids "ez_..."): the app uses real Lichess puzzles instead. */
const isHandMade = (id: string) => id.startsWith("ez_");

/** The app's puzzle library: the official list without broken or hand-made puzzles, plus real Lichess puzzles. */
export const APP_PUZZLES: ParsedLichessPuzzle[] = [
  ...OFFICIAL_LICHESS_STORM_PUZZLES.filter((p) => !BROKEN_PUZZLE_IDS.has(p.puzzleId) && !isHandMade(p.puzzleId)),
  ...LICHESS_EXTRA_PUZZLES,
].sort((a, b) => a.rating - b.rating);

const shuffle = <T,>(arr: T[]): T[] => {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
};

// Same rating ladder as the website's getInitialStormQueue (5 puzzles per band, easiest first).
const TIER_BANDS: [number, number][] = [
  [300, 450], [450, 600], [600, 750], [750, 900], [900, 1100], [1100, 1300],
  [1300, 1500], [1500, 1750], [1750, 2000], [2000, 2300], [2300, 3500],
];

/** App version of getInitialStormQueue: same behaviour, using the checked library. */
export function appInitialStormQueue(exclude?: Iterable<string>): ParsedLichessPuzzle[] {
  const seen = getRecentStormSeenIds();
  if (exclude) for (const id of exclude) seen.add(id);
  const queue: ParsedLichessPuzzle[] = [];
  for (const [min, max] of TIER_BANDS) {
    const band = APP_PUZZLES.filter((p) => p.rating >= min && p.rating < max);
    const picked = [...shuffle(band.filter((p) => !seen.has(p.puzzleId))), ...shuffle(band.filter((p) => seen.has(p.puzzleId)))].slice(0, 5);
    queue.push(...picked);
  }
  return queue.sort((a, b) => a.rating - b.rating);
}

/**
 * App version of getNextLichessPuzzle: a live Lichess puzzle when online (those are checked by Lichess),
 * otherwise a puzzle from the checked library - never a broken or hand-made one.
 */
export async function appNextPuzzle(minRating?: number): Promise<ParsedLichessPuzzle> {
  const p = await getNextLichessPuzzle(minRating);
  if (!BROKEN_PUZZLE_IDS.has(p.puzzleId) && !isHandMade(p.puzzleId)) return p;
  const seen = getRecentStormSeenIds();
  const pool = APP_PUZZLES.filter((x) => minRating === undefined || x.rating >= minRating);
  const base = pool.length ? pool : APP_PUZZLES;
  const unseen = base.filter((x) => !seen.has(x.puzzleId));
  const candidates = unseen.length ? unseen : base;
  return candidates[Math.floor(Math.random() * Math.min(5, candidates.length))];
}
