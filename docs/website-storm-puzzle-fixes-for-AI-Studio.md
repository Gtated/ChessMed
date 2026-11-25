# Puzzle Storm: use real Lichess puzzles only (for AI Studio / website)

The Android app already has this fix (`src/native/stormPuzzles.ts` + `src/native/lichessExtraPuzzles.ts`).
The website still serves the old list.

## Problem
`src/data/officialLichessPuzzles.ts` contains 46 hand-made beginner puzzles (ids starting `ez_`). 18 of them have
wrong answers (the "mate" is not mate, the "free piece" is not free, or another move is just as good), so players
lose a strike for nothing. Example: `ez_28c_backrank_rook_e8` (answer Re8 "mate", but Black simply plays Rxe8).

## Fix
1. Delete every entry whose `puzzleId` starts with `ez_` from `OFFICIAL_LICHESS_STORM_PUZZLES`.
2. Copy `src/native/lichessExtraPuzzles.ts` from the app code and append its `LICHESS_EXTRA_PUZZLES`
   (278 real Lichess puzzles, rated 300-900, CC0) to the array, keeping it sorted by rating.

No other code changes are needed; `getInitialStormQueue` / `getNextLichessPuzzle` read from that array.
