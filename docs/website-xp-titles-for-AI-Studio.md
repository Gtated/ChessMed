# ChessMed website: replace physical prizes with XP Titles (for Claude in AI Studio)

Paste this into Claude in AI Studio. The Android app already made this change; the website must now match it,
so players see the same titles on both. **Read the current files before editing.** File names below come from an
older local copy, so the live code may differ a little.

## The titles (same as the app; must match the server's `/api/titles/claim`)

| id  | Badge text | Full name            | XP cost |
|-----|------------|----------------------|---------|
| cm  | CM         | Cookie Master        | 5,000   |
| fm  | FM         | Fun Master           | 15,000  |
| im  | IM         | International Master | 25,000  |
| gm  | GM         | Grandmaster          | 50,000  |
| sgm | Super GM   | Super Grandmaster    | 100,000 |

Rules: getting a title uses up its XP. Titles are permanent, a player can own several, and the **highest** one is shown.
Leaderboards keep ranking by current XP balance. Guests (anonymous accounts) cannot get titles. XP can never be bought.
The server writes `title` and `ownedTitles` on `play_users/{uid}`. The website only reads them and never writes them.

## 1. Shared code

- Add `title?: string; ownedTitles?: string[];` to `UserProfile` in `src/types/chessPlay.ts`.
- Make one component, e.g. `src/components/PlayerName.tsx`, that shows the badge followed by the name.
  - Badge style (the same for every title, like Chess.com): only the short text ("GM", "Super GM"), white bold text
    on `#B71C1C`, corners rounded about 3px, small padding, about the height of the name text, a small gap before
    the name. Example: [GM] Claude. No tooltip and no extra text.
  - Highest title = the highest-ranked id in `ownedTitles` (plus `title`), ignoring unknown ids. No title = just the name.
- Claim helper: `POST /api/titles/claim`, header `Authorization: Bearer <Firebase ID token>`, body `{ "title": "gm" }`.
  Success: `{ ok: true, title, xp, ownedTitles }`. On error, show `error` exactly as sent.

## 2. Rewards page (`XPShopPage.tsx`; routes `/shop`, `/rewards`, `/play/shop`, `/play-zone/shop`)

- Remove the physical prizes completely: prize cards, "Claim" buttons, `ClaimPrizeModal`, the delivery/address form,
  and any new calls to `createShopOrder`.
- Show instead: the player's name with their badge, their XP balance, a progress bar to the next title not owned yet
  ("Unlocks at 50,000 XP"), and the 5 titles, each marked Earned, locked with progress, or with a **"Get title"** button.
- Confirm dialog: "Use 50,000 XP to earn the Grandmaster title?" with an **"Earn GM"** button and "Not now".
- After success: confetti and "You're now a Grandmaster! [GM] <name>". Refresh the profile.
- Wording must feel earned, never like shopping: never use "buy", "purchase", "price" or "shop" on screen.
- Signed out: ask the player to sign in. Guests: "Guest accounts can't earn titles."
- Past orders: either remove the list or show it read-only, with no way to create new orders.

## 3. Show the title before the name everywhere

Use `<PlayerName>` wherever the website shows a player name: `LeaderboardSection.tsx` (all tabs, podium, list,
your own row), `PlayZoneHome.tsx` (greeting / profile), the game pages' player bars, and any share images.
On the leaderboard, show your own row with your live profile, so a title you just earned appears even if the list is cached.
Certificates (tournament certificates) keep the registered name and get no badge.

## 4. Remove the other physical-prize leftovers

- `PlayZoneHome.tsx`: the "physical prize milestone every 25,000 XP" progress, the prize texts, and the
  "Reward Dispatch Address" form. Keep the name and phone fields; stop asking for `shippingAddress`, but don't delete saved ones.
  Replace the milestone bar with "N XP to <next title>".
- Remove marketing text such as "win real prizes", "redeem XP for medals, wristbands and chess sets".
- Email/notification copy that promises prizes at 25k/50k XP (`notified25k` / `notified50k`, `EmailBroadcastCenter`):
  update the text to mention titles, or switch it off.
- Keep the admin `ShopOrdersAdminSection` so past orders can still be dispatched.

## 5. Coin Rush (`CoinRushGame.tsx`)

Make it free, the same as the app: no 100 XP entry (`GAME_XP_FEES['coin-rush']`) and no XP lost when all hearts are gone.
Keep the XP rewards for clearing levels (min(level reward + score/500, 40)).

## 6. Rules and policy pages

- `/rewards-rules`: replace it with the titles rules. Copy the text from the app's `RewardsRulesScreen`:
  free to take part (XP can never be bought); how to earn XP; the 5 titles and their XP; earning a title uses up
  that XP; leaderboards rank by current balance; titles are permanent and the highest one is shown; guests can't earn
  them; fair play (one account, cheating XP can be removed); titles and XP have no cash value and can't be exchanged
  for money or goods; they are not official FIDE titles; Google is not a sponsor.
- `/privacy-policy`: change "Reward deliveries" to past orders only: "If you claimed a physical reward before, the
  name, postal address and phone number you gave us." Keep the line that order records are kept for legal reasons.

## 7. Daily Challenge: Daily Champion badge (owner's decision, 24 Nov 2026)

No more medal for #1 and no more 30% coupon for #2–5. Instead, the #1 XP earner of each IST day gets the virtual
**Daily Champion** badge (badge id `daily_champion`).

- **Server job (needed for the app too):** shortly after midnight IST, find the player with the highest
  `dailyXpEarned` for the day that just ended (`lastXpDate` = that day; real players only, not mock legends or
  guests; on a tie, the one who reached it first, or skip if unknown). Add `daily_champion` to their
  `play_users/{uid}.badges` (`arrayUnion`). Optional: also increment `dailyChampionCount` and store
  `daily_champions/{YYYY-MM-DD} = { uid, xp }` so each day runs only once (safe to re-run).
  Only the server writes this, never the client. Do it with Cloud Scheduler or a run guarded by that per-day doc.
- **Website:** change the Daily Challenge text to "Earn the most XP today. #1 earns the Daily Champion badge." and
  remove "Medal" / "30% off" labels from the daily leaderboard (`LeaderboardSection.tsx`); show "Champion badge" next
  to #1. Add the badge to the website's badge list (title "Daily Champion", gold trophy) and add it to `CHESS_BADGES`
  if the website draws badges from there.
- The app already shows the badge on Profile when `badges` contains `daily_champion`.

## 8. Server (only if not done already)

- Turn off creating new shop orders on the server (the shop order / `createShopOrder` path), so old app versions and
  old browser tabs can't keep claiming physical prizes. Existing orders stay as they are.

## Policy (owner's decision, 24 Nov 2026)

From 24 November 2026, ChessMed gives **no physical prizes or coupons** for XP, streaks or leaderboard places: only
virtual titles and badges. Copy the app's wording to the website's `/rewards-rules` and `/privacy-policy`
(see the app's `src/native/screens/LegalScreens.tsx`): the "No physical prizes" paragraph, the Daily Champion
section, and the privacy line "Past reward deliveries: if you claimed a physical reward before 24 November 2026…".
Set "Last updated" to 24 November 2026.

## Still to decide (don't decide these yourself)

1. **Paid Puzzle Tournament** (INR entry fee, physical medal): this is a money tournament, not XP, and is website-only.
   Should it stay as it is? Get advice before changing it (real-money gaming rules).
2. **Players with orders still pending:** dispatch them as normal (recommended).

## Check before deploying

- Search the website code for "prize", "medal", "wristband", "chess set", "redeem", "delivery", "shipping",
  "address", "shop" (ignore admin pages, past orders and the Puzzle Tournament). No new physical-prize claims should be possible.
- Getting a title with too little XP shows the server's error and changes nothing.
- After getting GM, the website leaderboard and profile show the red [GM] badge, the same as the app.
