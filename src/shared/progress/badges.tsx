/**
 * App-only badge artwork and the full badge list (game badges from CHESS_BADGES + referral badges).
 * Badges are drawn as real emblems: medals, shields and trophies in bronze / silver / gold / emerald / diamond.
 */
import React, { useId } from 'react';
import {
  Compass, Flame, Zap, Award, Crown, BookOpen, Brain, Star, Swords, Handshake, UserPlus, Users, Megaphone, Gem, Lock, PawPrint, Gift,
} from 'lucide-react';
import { CHESS_BADGES } from '../../types/chessPlay';
import type { UserProfile } from '../../types/chessPlay';

export type BadgeShape = 'medal' | 'shield' | 'trophy';
export type BadgeTier = 'bronze' | 'silver' | 'gold' | 'emerald' | 'diamond' | 'christmas';

export interface AppBadge {
  id: string;
  title: string;
  /** What it is for / how to earn it. */
  description: string;
  shape: BadgeShape;
  tier: BadgeTier;
  icon: typeof Star;
  /** Optional emoji drawn in the middle instead of the icon (e.g. 🎅 on the Santa Badge). */
  emoji?: string;
  /** Referral badges: number of friends needed (0 = the friend's own "Invited Player" badge). */
  referrals?: number;
}

const TIERS: Record<BadgeTier, { light: string; dark: string; ribbon: string; ribbon2: string; icon: string }> = {
  bronze: { light: '#F6C99A', dark: '#A8592A', ribbon: '#B91C1C', ribbon2: '#7F1D1D', icon: '#3B1A08' },
  silver: { light: '#F8FAFC', dark: '#8A9BB0', ribbon: '#2563EB', ribbon2: '#1E3A8A', icon: '#1E293B' },
  gold: { light: '#FDE68A', dark: '#C77A0A', ribbon: '#16A34A', ribbon2: '#14532D', icon: '#422006' },
  emerald: { light: '#86EFAC', dark: '#15803D', ribbon: '#FACC15', ribbon2: '#A16207', icon: '#052E16' },
  diamond: { light: '#CFFAFE', dark: '#6366F1', ribbon: '#7C3AED', ribbon2: '#4C1D95', icon: '#1E1B4B' },
  christmas: { light: '#F87171', dark: '#991B1B', ribbon: '#22C55E', ribbon2: '#14532D', icon: '#FFFFFF' },
};

// Look for the badges that already exist in the game (CHESS_BADGES ids).
const GAME_ART: Record<string, Pick<AppBadge, 'shape' | 'tier' | 'icon'>> = {
  first_win: { shape: 'medal', tier: 'bronze', icon: Compass },
  streak_7: { shape: 'medal', tier: 'silver', icon: Flame },
  streak_14: { shape: 'medal', tier: 'gold', icon: Zap },
  streak_21: { shape: 'medal', tier: 'emerald', icon: Award },
  streak_28: { shape: 'medal', tier: 'diamond', icon: Crown },
  chess_historian: { shape: 'shield', tier: 'silver', icon: BookOpen },
  grandmaster_brain: { shape: 'shield', tier: 'gold', icon: Brain },
  tactical_genius: { shape: 'shield', tier: 'emerald', icon: Swords },
  quiz_master: { shape: 'trophy', tier: 'diamond', icon: Star },
};

export const REFERRAL_BADGES: AppBadge[] = [
  { id: 'ref_joined', title: 'Invited Player', description: 'Joined ChessMed with a friend’s code and played your first game.', shape: 'medal', tier: 'emerald', icon: Handshake, referrals: 0 },
  { id: 'ref_1', title: 'First Invite', description: 'Invite 1 friend who joins and plays a game.', shape: 'shield', tier: 'bronze', icon: UserPlus, referrals: 1 },
  { id: 'ref_3', title: 'Recruiter', description: 'Invite 3 friends who join and play a game.', shape: 'shield', tier: 'silver', icon: Users, referrals: 3 },
  { id: 'ref_5', title: 'Ambassador', description: 'Invite 5 friends who join and play a game.', shape: 'shield', tier: 'gold', icon: Megaphone, referrals: 5 },
  { id: 'ref_10', title: 'Club Captain', description: 'Invite 10 friends who join and play a game.', shape: 'trophy', tier: 'gold', icon: Users, referrals: 10 },
  { id: 'ref_25', title: 'ChessMed Legend', description: 'Invite 25 friends who join and play a game.', shape: 'trophy', tier: 'diamond', icon: Gem, referrals: 25 },
];

/**
 * Daily Challenge winner (#1 XP earner of the IST day). Virtual only - no physical prize.
 * The SERVER adds 'daily_champion' to play_users/{uid}.badges at IST midnight; the app only reads it.
 */
export const DAILY_CHAMPION_BADGE: AppBadge = {
  id: 'daily_champion', title: 'Daily Champion',
  description: 'Finish #1 on the Daily Challenge: earn the most XP of anyone in one day (India time).',
  shape: 'trophy', tier: 'gold', icon: Crown,
};

/**
 * Animal Bot ladder badges (app). Earned by beating each bot in the Arena for the first time; beating one
 * also unlocks the next animal. Ids must match BOT_BADGE_IDS in ./botProgress.
 */
export const BOT_BADGES: AppBadge[] = [
  { id: 'bot_bunny', title: 'Bunny Beater', description: 'Beat 🐰 Bunny Blitz (800) in the Arena. Unlocks 🦊 Fox.', shape: 'shield', tier: 'bronze', icon: PawPrint },
  { id: 'bot_fox', title: 'Fox Outfoxed', description: 'Beat 🦊 Fox Tactician (1100) in the Arena. Unlocks 🐻 Bear.', shape: 'shield', tier: 'silver', icon: PawPrint },
  { id: 'bot_bear', title: 'Bear Tamer', description: 'Beat 🐻 Bear Bruiser (1400) in the Arena. Unlocks 🦅 Eagle.', shape: 'shield', tier: 'gold', icon: PawPrint },
  { id: 'bot_eagle', title: 'Eagle Grounded', description: 'Beat 🦅 Eagle Eye (1750) in the Arena. Unlocks 🦁 Lion.', shape: 'shield', tier: 'emerald', icon: PawPrint },
  { id: 'bot_lion', title: 'Lion Slayer', description: 'Beat 🦁 Lion King GM (2150) in the Arena - the top of the animal ladder.', shape: 'trophy', tier: 'diamond', icon: Crown },
  { id: 'bot_santa', title: 'Santa Badge', description: 'Beat 🎅 Santa Bot (1500) in the Arena. Christmas special.', shape: 'medal', tier: 'christmas', icon: Gift, emoji: '🎅' },
];

export const ALL_BADGES: AppBadge[] = [
  ...CHESS_BADGES.map((b) => ({
    id: b.id,
    title: b.title,
    description: b.description,
    ...(GAME_ART[b.id] || { shape: 'medal' as const, tier: 'bronze' as const, icon: Star }),
  })),
  DAILY_CHAMPION_BADGE,
  ...BOT_BADGES,
  ...REFERRAL_BADGES,
];

/** Which badges this player has: game badges from their profile + referral badges from the referral counts. */
export function earnedBadgeIds(profile: UserProfile | null | undefined, referral?: { rewarded?: number; referral?: { status: string } | null } | null): Set<string> {
  const ids = new Set<string>(profile?.badges || []);
  const friends = referral?.rewarded || 0;
  for (const b of REFERRAL_BADGES) {
    if (b.referrals === 0 ? referral?.referral?.status === 'rewarded' : friends >= (b.referrals || 0)) ids.add(b.id);
  }
  return ids;
}

/** The next referral badge to aim for, if any. */
export function nextReferralBadge(friends: number): AppBadge | undefined {
  return REFERRAL_BADGES.find((b) => (b.referrals || 0) > 0 && friends < (b.referrals || 0));
}

export const badgeEmoji = (b: AppBadge) => b.emoji || (b.shape === 'trophy' ? '🏆' : b.shape === 'shield' ? '🛡️' : '🏅');

/** The emblem itself. `locked` draws it grey with a padlock. */
export function BadgeEmblem({ badge, size = 64, locked = false }: { badge: AppBadge; size?: number; locked?: boolean }) {
  const uid = useId().replace(/:/g, '');
  const t = TIERS[badge.tier];
  const Icon = badge.icon;
  const g = `bg${uid}`, r = `rb${uid}`;
  // Where the icon sits (as % of the box) for each shape.
  const iconPos = badge.shape === 'medal' ? { top: 64, s: 0.3 } : badge.shape === 'shield' ? { top: 49, s: 0.34 } : { top: 36, s: 0.24 };

  return (
    <span className="relative inline-block shrink-0" style={{ width: size, height: size }} aria-hidden>
      <span className="absolute inset-0" style={{ filter: locked ? 'grayscale(1)' : undefined, opacity: locked ? 0.35 : 1 }}>
      <svg viewBox="0 0 100 100" width={size} height={size} className="absolute inset-0 drop-shadow-[0_3px_6px_rgba(0,0,0,0.45)]">
        <defs>
          <linearGradient id={g} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor={t.light} />
            <stop offset="1" stopColor={t.dark} />
          </linearGradient>
          <linearGradient id={r} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={t.ribbon} />
            <stop offset="1" stopColor={t.ribbon2} />
          </linearGradient>
        </defs>

        {badge.shape === 'medal' && (
          <>
            <polygon points="28,0 47,0 57,40 38,45" fill={`url(#${r})`} />
            <polygon points="53,0 72,0 62,45 43,40" fill={`url(#${r})`} opacity="0.85" />
            <circle cx="50" cy="64" r="32" fill={`url(#${g})`} />
            <circle cx="50" cy="64" r="25" fill="none" stroke="rgba(255,255,255,0.55)" strokeWidth="2.5" />
            <circle cx="50" cy="64" r="32" fill="none" stroke="rgba(0,0,0,0.18)" strokeWidth="2" />
            {badge.tier === 'christmas' && (
              <>
                {/* candy-cane stripes on the ribbon + snowy dotted trim + a little star on top */}
                <polygon points="33,0 38,0 46,32 41,33" fill="#fff" opacity="0.85" />
                <polygon points="62,0 67,0 59,33 54,32" fill="#fff" opacity="0.75" />
                <circle cx="50" cy="64" r="28.5" fill="none" stroke="#fff" strokeWidth="4" strokeDasharray="0.1 6.2" strokeLinecap="round" />
                <path d="M50 26 l2.6 5.3 5.8 .8 -4.2 4.1 1 5.8 -5.2 -2.7 -5.2 2.7 1 -5.8 -4.2 -4.1 5.8 -.8z" fill="#FDE047" stroke="#A16207" strokeWidth="0.8" />
              </>
            )}
          </>
        )}

        {badge.shape === 'shield' && (
          <>
            <path d="M50 4 L88 17 V45 C88 70 71 87 50 96 C29 87 12 70 12 45 V17 Z" fill={`url(#${g})`} />
            <path d="M50 13 L79 23 V45 C79 64 66 78 50 86 C34 78 21 64 21 45 V23 Z" fill="none" stroke="rgba(255,255,255,0.55)" strokeWidth="2.5" />
            <path d="M50 4 L88 17 V45 C88 70 71 87 50 96 C29 87 12 70 12 45 V17 Z" fill="none" stroke="rgba(0,0,0,0.18)" strokeWidth="2" />
          </>
        )}

        {badge.shape === 'trophy' && (
          <>
            <path d="M27 18 H13 C13 36 21 44 31 45" fill="none" stroke={t.dark} strokeWidth="5" strokeLinecap="round" />
            <path d="M73 18 H87 C87 36 79 44 69 45" fill="none" stroke={t.dark} strokeWidth="5" strokeLinecap="round" />
            <path d="M25 8 H75 V30 C75 49 64 60 50 62 C36 60 25 49 25 30 Z" fill={`url(#${g})`} />
            <path d="M32 14 H40 V30 C40 42 44 50 48 54" fill="none" stroke="rgba(255,255,255,0.5)" strokeWidth="3" strokeLinecap="round" />
            <rect x="44" y="61" width="12" height="13" fill={t.dark} />
            <rect x="31" y="73" width="38" height="8" rx="2" fill={`url(#${g})`} />
            <rect x="24" y="81" width="52" height="12" rx="3" fill={`url(#${r})`} />
          </>
        )}
      </svg>

      {badge.emoji ? (
        <span
          className="absolute -translate-x-1/2 -translate-y-1/2 leading-none select-none"
          style={{ left: '50%', top: `${iconPos.top + 1}%`, fontSize: size * 0.36 }}
        >
          {badge.emoji}
        </span>
      ) : (
        <Icon
          className="absolute -translate-x-1/2 -translate-y-1/2"
          style={{ left: '50%', top: `${iconPos.top}%`, width: size * iconPos.s, height: size * iconPos.s, color: t.icon }}
          strokeWidth={2.4}
        />
      )}
      </span>

      {locked && (
        <span className="absolute -bottom-0.5 -right-0.5 rounded-full bg-slate-900 border border-slate-600 p-1">
          <Lock className="text-slate-300" style={{ width: size * 0.16, height: size * 0.16 }} />
        </span>
      )}
    </span>
  );
}
