/**
 * App-only: Refer & Earn client. Rewards are badges only (no XP); the server (server.ts, /api/referral/*) decides
 * when a referral counts - this file only asks. If the server doesn't have these routes yet or the feature is switched off, everything stays hidden.
 */
import { auth } from '../../lib/firebase';

export interface ReferralState {
  enabled: boolean;
  code?: string;
  invited?: number;
  /** Friends who joined with this code AND played (unlocks the referral badges). */
  rewarded?: number;
  /** Set when THIS user joined with someone's code. */
  referral?: { status: 'pending' | 'rewarded' } | null;
  canEnterCode?: boolean;
}

async function call<T>(path: string, body: object = {}): Promise<T> {
  const u = auth.currentUser;
  if (!u) throw new Error('Please sign in.');
  const token = await u.getIdToken();
  const res = await fetch(`/api/referral/${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((data as any).error || 'Something went wrong. Please try again.');
  return data as T;
}

/** Returns { enabled: false } when the feature is off or the server is not updated yet. */
export async function getReferralState(): Promise<ReferralState> {
  const u = auth.currentUser;
  if (!u || u.isAnonymous) return { enabled: false };
  try { return await call<ReferralState>('me'); } catch { return { enabled: false }; }
}

export const claimReferralCode = (code: string) => call<{ ok: boolean; status: string }>('claim', { code });

/** Asks the server to count a pending referral (only works after the friend has played). */
export async function completeReferral(): Promise<{ rewarded: boolean; badge?: string }> {
  const u = auth.currentUser;
  if (!u || u.isAnonymous) return { rewarded: false };
  try { return await call<{ rewarded: boolean; badge?: string }>('complete'); } catch { return { rewarded: false }; }
}

/** Message sent when sharing a code. */
export const inviteMessage = (code: string) =>
  `Join me on ChessMed, play chess, earn XP and unlock chess titles! Enter my code ${code} in the app (Profile → Refer & Earn), play one game and you unlock the Invited Player badge.`;
