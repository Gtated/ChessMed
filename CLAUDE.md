# ChessMed - project guide for Claude Code

ChessMed Academy: a chess coaching + play website (chessmed.com) and its Android app.
Stack: Vite + React 19 + Tailwind, Express `server.ts` (one Cloud Run service serves `/api` and the site),
Firebase (Auth: Google/email/guest; Firestore), Capacitor Android app (appId `com.chessmed.twa`).
The user works on Windows (cmd/PowerShell), Android Studio for running the app. Explain things simply.

## GOLDEN RULES
1. The WEBSITE MUST NOT CHANGE. App-only code lives in `src/native/**` or sits behind `isNativePlatform()`
   (`src/lib/devicePlatform.ts`). Before finishing any task, run `/check-website`.
2. Never run `git push`, deploy, `gcloud`, or `firebase deploy`. Local commits are fine (small, clear messages).
3. Do NOT edit `server.ts` or `firestore.rules` without asking first. Never read or print secrets (.env, keystores).
4. Do not add npm packages without asking. Do not change money/prize/XP-economy logic without asking (see Compliance).
5. Work in small steps. After changes: `npm run build` must pass. End each task with a short summary of changed files.
6. Earlier edits were made by several tools (Claude chat, Gemini). Read the current file and `git diff` before editing.

## How the app is wired
- Shared code (website-match Phase 1, 17 Dec 2026, branch `website-merge`): logic + data used by BOTH app and website
  live in `src/shared/**` (`learn/` course, lessons, practices, films; `voice/` voice lines, players, clip lists;
  `progress/` streaks, freezes, titles, badges, ranks, certificates art; `bot/` engine; `games/`; `ui/` AnimalFace,
  StoryFilm...). `src/shared` never imports `src/native` or a Capacitor plugin: per-platform things go through
  `src/shared/platform.ts` (app fills it in `src/native/appPlatform.ts`: voice packs, phone TTS, keep-awake) and
  `src/shared/shell.tsx` (header / sheet / sign-in card; app: `src/native/appShell.tsx`). Website shell: Phase 2.
- `src/main.tsx`: web renders `<App/>`; inside the Android app it lazy-loads `src/native/bootstrap.tsx` -> `NativeApp.tsx`.
- `src/native/NativeApp.tsx`: the app's router (same URLs as the website, so existing screens keep working).
- `src/native/tabs.ts` + `BottomNav.tsx` + `NativeShell.tsx`: bottom tabs, safe areas, back button (`backButton.ts`), push (`push.ts`).
- `src/native/runtime.ts`: patches `fetch('/api/...')` to call https://chessmed.com (the app origin is https://localhost).
- `src/components/ChessBoard.tsx`: Chessground board; Lichess-style skin in the app only (`src/native/board.css`).
- Screens used by app AND website (branch `website-merge`, Phase 2, 20 Dec 2026): `src/shared/screens/*` (Home, Learn,
  Lesson, Basics, Arena, games, Ranks, Rewards, Profile...). App-only screens stay in `src/native/screens/*` (More, Book,
  Contact, Legal). The website shows the shared screens inside `src/web/WebScreens.tsx` (website shell `webShell.tsx`,
  page tags `WebSeo.tsx`, layout `web.css`). The old website Playzone pages (with fees) were deleted.
  Arena: the animal bots use their own engine `src/shared/bot/engine.ts` (Web Worker, perft-tested)
  and a ladder (Bunny open; beating one unlocks the next + badge `bot_bunny`...`bot_lion`, `src/shared/progress/botProgress.ts`).
- Home-screen streak widget (4x2 + 2x2): native `android/app/src/main/java/com/chessmed/twa/StreakWidget*.java` + `res/layout/widget_streak_*.xml`;
  the app feeds it via `src/native/streakWidget.ts` (called from NativeShell). Same 36h / IST streak rules as HomeScreen.
- Native Google sign-in: `src/native/nativeAuth.ts` feeds `PlayAuthContext.loginWithGoogleCredential`.
- Design: dark navy `#090d16`, amber-400 accent, Tailwind, lucide icons, `haptics` from `src/lib/haptics`,
  safe-area CSS vars `--sat/--sab`, skeleton loaders (`src/native/ui.tsx`), `.native-press` for tap feedback.

## Commands
- Web build check: `npm run build`
- Sync to Android: `npm run android:sync`; debug APK: `npm run android:apk` (APK in `android/app/build/outputs/apk/debug/`)
- Install on a connected phone/emulator: `adb install -r <apk>`
- Slash commands: `/android-build`, `/check-website`

## Business rules (from the code - keep consistent)
- Users: Firestore `play_users/{uid}` (`points` = XP, `streak`, `dailyXpEarned`, `lastXpDate`, `badges`, `rating`...).
- Streak: kept by the daily quiz (more than ~36h gap resets). Bonus XP at 7/14/21/28 days = 500/1200/2000/3500
  (`calculateStreakMilestones` in `src/lib/chessFirebase.ts`; badges `streak_7` etc.).
- NO PHYSICAL PRIZES from 24 Nov 2026 (owner's decision): rewards are virtual only. XP Titles CM/FM/IM/GM/Super GM =
  5k/15k/25k/50k/100k XP. App (since 1.2.8): a title UNLOCKS when `points` reaches it - nothing is spent or claimed;
  titles claimed earlier (`title`/`ownedTitles`) are kept. One-time "You're now a CM!" popup: `src/native/TitleUnlock.tsx`.
  App: `src/shared/progress/titles.tsx` (`<PlayerName>` shows the red badge before names everywhere). Every new user starts with 3,000 XP.
  The server's `POST /api/titles/claim` (spends XP) is no longer called by the app; the owner will remove it later.
- On `website-merge` the website uses the app's free games and XP titles (no XP shop, no entry fees). The LIVE site
  (main / AI Studio) still has the old XP shop and fees until this branch goes live.
- APP (since 1.2.8, Google Play Families "simulated gambling" rejection): every game is FREE and XP is NEVER taken away
  (no fees, no minus XP for wrong moves/answers/timeouts/losses). Never add fees or XP losses back to the app.
- Daily Challenge: top XP earner of the IST day gets the `daily_champion` badge (awarded by the server; no medal/coupon); resets at midnight IST.
- Refer & Earn (app, `/api/referral/*` in server.ts) gives BADGES only, never XP (XP could be farmed into prizes).
  Referral badges (1/3/5/10/25 friends + "Invited Player") are worked out in `src/shared/progress/badges.tsx` from the
  server's counts. Badge artwork (medal / shield / trophy) also lives there.
- Core product idea: users return DAILY, build streaks, earn XP, and earn XP to unlock titles and badges.

## Compliance (Google Play / India) - flag, don't decide
- XP can NOT be bought anywhere (website or app) - it is only earned by playing. The XP top-up feature
  (`XpTopUpModal`, `recordPurchasedXp`) was removed on purpose. Never add a way to buy XP back.
- The paid Puzzle Tournament (INR entry, physical medal) is website-only: its app URLs redirect to the Play hub.
- Anything that lets money (directly or indirectly) turn into XP, entry fees or prizes may be treated as
  real-money gaming by Google Play policy / Indian law. If a task touches this, STOP and tell the user to get advice.
