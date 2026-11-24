# Server fix for AI Studio: title claim must not trigger the 3,000 starter XP top-up

Bug: an older account (no `starterXpGranted` field) earns CM with ~5,000 XP. The balance drops below 3,000,
then the next profile load (`getOrCreateUserProfile` in `src/lib/chessFirebase.ts`) sees
`points < 3000 && !starterXpGranted` and resets points to 3,000.

Fix in `POST /api/titles/claim`: in the same Firestore update that takes the XP and writes
`title` / `ownedTitles`, also write `starterXpGranted: true`.

(Optional, website code) In `getOrCreateUserProfile`, when a profile loads with `points >= 3000` and no
`starterXpGranted`, set `starterXpGranted: true`, so spending XP later can never re-trigger the starter grant.
The Android app already does this.
