# Puzzle Storm: remove broken puzzles (for AI Studio / website)

The Android app already has this fix (`src/native/stormPuzzles.ts`). The website still serves these puzzles.

## Problem
18 hand-made beginner puzzles in `src/data/officialLichessPuzzles.ts` have wrong answers: the "mate" is not
mate, the "free piece" is not free, or another move is just as good. Players lose a strike for nothing.
Example: `ez_28c_backrank_rook_e8` (answer Re8 "mate", but Black simply plays Rxe8).

## Fix
Delete these entries from `OFFICIAL_LICHESS_STORM_PUZZLES` in `src/data/officialLichessPuzzles.ts`:

```
ez_04_backrank_rd1, ez_13_kiss_of_death, ez_17_queen_battery_g7, ez_28_bishop_mate_c4f7,
ez_28c_backrank_rook_e8, ez_29_caro_smothered_nd6, ez_31_black_queen_smother, ez_33_queen_d8_mate,
ez_38_mate_queen_f7_knight_e5, ez_42_mate_queen_c7, ez_43_mate_in_1_queen_e8,
ez_12_free_bishop, ez_35_hanging_rook_b8, ez_37_double_attack_queen, ez_40_free_queen_capture_c6,
ez_22_free_bishop_take, ez_30_fork_knight_f7, ez_34_queen_pin_knight
```

Optional: append the 20 checked replacement puzzles from `APP_EXTRA_PUZZLES` in
`src/native/stormPuzzles.ts` (ids starting `app_`), keeping the array sorted by rating.

No other code changes are needed; `getInitialStormQueue` / `getNextLichessPuzzle` read from that array.
