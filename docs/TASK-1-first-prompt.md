Read CLAUDE.md first. Then do this task in small steps, building after each step.

TASK: restructure the Android app around the daily-habit idea (streaks, XP, real prizes).

0. Setup fix: in package.json change the scripts `android:apk` and `android:aab` so they use
   `node scripts/gradle.mjs assembleDebug` / `bundleRelease` instead of `cd android && ./gradlew ...` (Windows).
1. Remove the Learn tab. Tabs become: Home, Play, Rewards, Ranks, Profile (update src/native/tabs.ts, BottomNav.tsx,
   NativeApp.tsx; make /learn redirect to /play-zone). Delete src/native/screens/LearnScreen.tsx.
2. Play tab = ONE hub with EVERY game: Arena (rated vs animal bots), Puzzles, Storm, Daily Quiz, Chess Trivia,
   Guess the Player, Chess Basics, Knight Coin Rush. Show each game's XP entry fee (GAME_XP_FEES in
   src/components/GameEntryConfirmationModal.tsx) and reward summary. Large tappable cards, grouped
   ("Daily", "Train", "Fun"). Leave the paid Puzzle Tournament out of the app.
3. Rewards tab (new src/native/screens/RewardsScreen.tsx): XP balance, progress to the next 25,000 XP physical prize
   milestone, the physical prizes from src/data/xpShopData.ts (cost vs your XP, locked/unlocked), a link into the
   existing claim flow (XPShopPage / ClaimPrizeModal), and the user's past orders. No "buy XP" anywhere.
4. Home = daily habit dashboard, signed-in and signed-out versions:
   - Streak card: current streak, a 7-day row, next milestone (7/14/21/28 days with bonus XP), "play today to keep it".
   - Today's tasks checklist: Daily quiz, 1 puzzle, 1 game, each with its XP, done/not done.
   - XP + prize progress bar (to next 25,000 milestone), rank, rating, Daily Challenge countdown to midnight IST
     (src/native/time.ts has istCountdown()).
   - One clear "Continue" / "Play now" button. Only one strong yellow button per screen.
5. Fix styling leaks: headings inside the app must not be italic/uppercase (website global style), including
   "Welcome to ChessMed" and "TODAY".
6. Every change app-only. When finished run /check-website, then /android-build, and give me a checklist of what
   to look at on the phone.

Do not touch server.ts, firestore.rules, or XP/prize logic. Ask me if something is unclear.
