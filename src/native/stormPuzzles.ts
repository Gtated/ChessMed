/**
 * App-only fixes for the Puzzle Storm / Puzzles puzzle library (the website keeps its own copy unchanged).
 *
 * Every puzzle in src/data/officialLichessPuzzles.ts was checked with the app engine (src/native/bot/engine.ts):
 * the answer must be legal, must really win (or mate, if the puzzle says mate), and no other non-mating move
 * may be about as good (otherwise a player finds a good move and still loses a strike).
 * BROKEN_PUZZLE_IDS failed that check (all were hand-made "ez_" puzzles); APP_EXTRA_PUZZLES are new
 * beginner puzzles that pass it. Run the checker again whenever puzzles are added.
 */
import { OFFICIAL_LICHESS_STORM_PUZZLES } from "../data/officialLichessPuzzles";
import { getNextLichessPuzzle, getRecentStormSeenIds, type ParsedLichessPuzzle } from "../services/lichessPuzzleService";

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

/** New beginner puzzles (300-800), each verified as above. */
export const APP_EXTRA_PUZZLES: ParsedLichessPuzzle[] = ([
  {"puzzleId":"app_m1_backrank_rd8","rating":320,"plays":4000,"themes":["mate","mateIn1","backRankMate","oneMove"],"playerColor":"white","setupMoveSan":"Rd8#","setupMoveFrom":"d1","setupMoveTo":"d8","initialFen":"6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1","fenBeforeSetup":"6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1","solution":["d1d8"]},
  {"puzzleId":"app_m1_backrank_black_rd1","rating":340,"plays":4000,"themes":["mate","mateIn1","backRankMate","oneMove"],"playerColor":"black","setupMoveSan":"Rd1#","setupMoveFrom":"d8","setupMoveTo":"d1","initialFen":"3r2k1/5ppp/8/8/8/8/5PPP/6K1 b - - 0 1","fenBeforeSetup":"3r2k1/5ppp/8/8/8/8/5PPP/6K1 b - - 0 1","solution":["d8d1"]},
  {"puzzleId":"app_m1_queen_b8","rating":360,"plays":4000,"themes":["mate","mateIn1","backRankMate","oneMove"],"playerColor":"white","setupMoveSan":"Qb8#","setupMoveFrom":"b2","setupMoveTo":"b8","initialFen":"6k1/5ppp/8/8/8/8/1Q3PPP/6K1 w - - 0 1","fenBeforeSetup":"6k1/5ppp/8/8/8/8/1Q3PPP/6K1 w - - 0 1","solution":["b2b8"]},
  {"puzzleId":"app_m1_queen_king_h8","rating":380,"plays":4000,"themes":["mate","mateIn1","endgame","oneMove"],"playerColor":"white","setupMoveSan":"Qh8#","setupMoveFrom":"h1","setupMoveTo":"h8","initialFen":"k7/8/1K6/8/8/8/8/7Q w - - 0 1","fenBeforeSetup":"k7/8/1K6/8/8/8/8/7Q w - - 0 1","solution":["h1h8"]},
  {"puzzleId":"app_hang_queen_rook","rating":380,"plays":4000,"themes":["hangingPiece","oneMove","tactics"],"playerColor":"white","setupMoveSan":"Rxd5","setupMoveFrom":"d2","setupMoveTo":"d5","initialFen":"4k3/8/8/3q4/8/8/3R4/4K3 w - - 0 1","fenBeforeSetup":"4k3/8/8/3q4/8/8/3R4/4K3 w - - 0 1","solution":["d2d5"]},
  {"puzzleId":"app_m1_two_rooks_g8","rating":400,"plays":4000,"themes":["mate","mateIn1","endgame","oneMove"],"playerColor":"white","setupMoveSan":"Rg8#","setupMoveFrom":"g1","setupMoveTo":"g8","initialFen":"k7/7R/8/8/8/8/8/6RK w - - 0 1","fenBeforeSetup":"k7/7R/8/8/8/8/8/6RK w - - 0 1","solution":["g1g8"]},
  {"puzzleId":"app_m1_scholars_f7","rating":420,"plays":4000,"themes":["mate","mateIn1","opening","oneMove"],"playerColor":"white","setupMoveSan":"Qxf7#","setupMoveFrom":"f3","setupMoveTo":"f7","initialFen":"r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5Q2/PPPP1PPP/RNB1K1NR w KQkq - 4 4","fenBeforeSetup":"r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5Q2/PPPP1PPP/RNB1K1NR w KQkq - 4 4","solution":["f3f7"]},
  {"puzzleId":"app_m1_smothered_nf7","rating":440,"plays":4000,"themes":["mate","mateIn1","smotheredMate","oneMove"],"playerColor":"white","setupMoveSan":"Nf7#","setupMoveFrom":"g5","setupMoveTo":"f7","initialFen":"6rk/6pp/8/6N1/8/8/6PP/6K1 w - - 0 1","fenBeforeSetup":"6rk/6pp/8/6N1/8/8/6PP/6K1 w - - 0 1","solution":["g5f7"]},
  {"puzzleId":"app_hang_rook_bishop","rating":450,"plays":4000,"themes":["hangingPiece","oneMove","tactics"],"playerColor":"white","setupMoveSan":"Bxc3","setupMoveFrom":"e1","setupMoveTo":"c3","initialFen":"4k3/8/8/8/8/2r5/8/4B1K1 w - - 0 1","fenBeforeSetup":"4k3/8/8/8/8/2r5/8/4B1K1 w - - 0 1","solution":["e1c3"]},
  {"puzzleId":"app_m1_black_queen_f1","rating":460,"plays":4000,"themes":["mate","mateIn1","backRankMate","oneMove"],"playerColor":"black","setupMoveSan":"Qf1#","setupMoveFrom":"f3","setupMoveTo":"f1","initialFen":"7k/6pp/8/8/8/5q2/6PP/7K b - - 0 1","fenBeforeSetup":"7k/6pp/8/8/8/5q2/6PP/7K b - - 0 1","solution":["f3f1"]},
  {"puzzleId":"app_m1_take_rook_mate","rating":480,"plays":4000,"themes":["mate","mateIn1","backRankMate","oneMove"],"playerColor":"white","setupMoveSan":"Rxe8#","setupMoveFrom":"e1","setupMoveTo":"e8","initialFen":"4r1k1/5ppp/8/8/8/8/5PPP/3RR1K1 w - - 0 1","fenBeforeSetup":"4r1k1/5ppp/8/8/8/8/5PPP/3RR1K1 w - - 0 1","solution":["e1e8"]},
  {"puzzleId":"app_hang_queen_knight","rating":500,"plays":4000,"themes":["hangingPiece","oneMove","tactics"],"playerColor":"white","setupMoveSan":"Nxc5","setupMoveFrom":"d3","setupMoveTo":"c5","initialFen":"4k3/8/8/2q5/8/3N4/8/4K3 w - - 0 1","fenBeforeSetup":"4k3/8/8/2q5/8/3N4/8/4K3 w - - 0 1","solution":["d3c5"]},
  {"puzzleId":"app_m1_queen_h7_bishop","rating":520,"plays":4000,"themes":["mate","mateIn1","middlegame","oneMove"],"playerColor":"white","setupMoveSan":"Qxh7#","setupMoveFrom":"h3","setupMoveTo":"h7","initialFen":"r4rk1/ppp2ppp/8/8/8/3B3Q/PPP2PPP/R5K1 w - - 0 1","fenBeforeSetup":"r4rk1/ppp2ppp/8/8/8/3B3Q/PPP2PPP/R5K1 w - - 0 1","solution":["h3h7"]},
  {"puzzleId":"app_m1_queen_g7_bishop","rating":540,"plays":4000,"themes":["mate","mateIn1","middlegame","oneMove"],"playerColor":"white","setupMoveSan":"Qxg7#","setupMoveFrom":"g4","setupMoveTo":"g7","initialFen":"r4rk1/ppp2ppp/8/8/6Q1/2B5/PPP2PPP/6K1 w - - 0 1","fenBeforeSetup":"r4rk1/ppp2ppp/8/8/6Q1/2B5/PPP2PPP/6K1 w - - 0 1","solution":["g4g7"]},
  {"puzzleId":"app_m1_rook_a8","rating":560,"plays":4000,"themes":["mate","mateIn1","endgame","oneMove"],"playerColor":"white","setupMoveSan":"Ra8#","setupMoveFrom":"a1","setupMoveTo":"a8","initialFen":"6k1/6p1/6K1/8/8/8/8/R7 w - - 0 1","fenBeforeSetup":"6k1/6p1/6K1/8/8/8/8/R7 w - - 0 1","solution":["a1a8"]},
  {"puzzleId":"app_m1_black_knight_smother","rating":580,"plays":4000,"themes":["mate","mateIn1","smotheredMate","oneMove"],"playerColor":"black","setupMoveSan":"Nf2#","setupMoveFrom":"e4","setupMoveTo":"f2","initialFen":"6k1/5ppp/8/8/4n3/8/6PP/6RK b - - 0 1","fenBeforeSetup":"6k1/5ppp/8/8/4n3/8/6PP/6RK b - - 0 1","solution":["e4f2"]},
  {"puzzleId":"app_m1_queen_e7_king","rating":600,"plays":4000,"themes":["mate","mateIn1","endgame","oneMove"],"playerColor":"white","setupMoveSan":"Qe7#","setupMoveFrom":"f6","setupMoveTo":"e7","initialFen":"4k3/8/4KQ2/8/8/8/8/8 w - - 0 1","fenBeforeSetup":"4k3/8/4KQ2/8/8/8/8/8 w - - 0 1","solution":["f6e7"]},
  {"puzzleId":"app_fork_knight_c7","rating":620,"plays":4000,"themes":["fork","short","tactics"],"playerColor":"white","setupMoveSan":"Ne7+","setupMoveFrom":"d5","setupMoveTo":"e7","initialFen":"6k1/5ppp/2q5/3N4/8/8/5PPP/6K1 w - - 0 1","fenBeforeSetup":"6k1/5ppp/2q5/3N4/8/8/5PPP/6K1 w - - 0 1","solution":["d5e7","g8h8","e7c6"]},
  {"puzzleId":"app_skewer_rook","rating":720,"plays":4000,"themes":["skewer","short","tactics"],"playerColor":"white","setupMoveSan":"Rd1+","setupMoveFrom":"a1","setupMoveTo":"d1","initialFen":"3q4/8/8/3k4/8/8/8/R3K3 w - - 0 1","fenBeforeSetup":"3q4/8/8/3k4/8/8/8/R3K3 w - - 0 1","solution":["a1d1","d5e5","d1d8"]},
  {"puzzleId":"app_m2_double_rooks","rating":760,"plays":4000,"themes":["mate","mateIn2","backRankMate","short"],"playerColor":"white","setupMoveSan":"Re8+","setupMoveFrom":"e2","setupMoveTo":"e8","initialFen":"3r2k1/5ppp/8/8/8/8/4RPPP/4R1K1 w - - 0 1","fenBeforeSetup":"3r2k1/5ppp/8/8/8/8/4RPPP/4R1K1 w - - 0 1","solution":["e2e8","d8e8","e1e8"]},
] as unknown) as ParsedLichessPuzzle[];

/** The app's puzzle library: the official list without the broken ones, plus the new puzzles, by rating. */
export const APP_PUZZLES: ParsedLichessPuzzle[] = [
  ...OFFICIAL_LICHESS_STORM_PUZZLES.filter((p) => !BROKEN_PUZZLE_IDS.has(p.puzzleId)),
  ...APP_EXTRA_PUZZLES,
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
 * otherwise a puzzle from the checked library - never one of the broken ones.
 */
export async function appNextPuzzle(minRating?: number): Promise<ParsedLichessPuzzle> {
  const p = await getNextLichessPuzzle(minRating);
  if (!BROKEN_PUZZLE_IDS.has(p.puzzleId)) return p;
  const seen = getRecentStormSeenIds();
  const pool = APP_PUZZLES.filter((x) => minRating === undefined || x.rating >= minRating);
  const base = pool.length ? pool : APP_PUZZLES;
  const unseen = base.filter((x) => !seen.has(x.puzzleId));
  const candidates = unseen.length ? unseen : base;
  return candidates[Math.floor(Math.random() * Math.min(5, candidates.length))];
}
