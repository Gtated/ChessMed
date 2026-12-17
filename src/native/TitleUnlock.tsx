/**
 * App-only: the one-time "You're now a CM! 🎉" celebration.
 * Titles unlock by XP (titles.tsx, since 1.2.8): when a player's XP passes a title's threshold for the first time,
 * this shows once - title badge + confetti + a link to the certificate. Which titles were already shown is kept
 * on this phone in localStorage `cm_title_seen_<uid>` (JSON list of title ids).
 * The first time an account is seen on this phone, titles it CLAIMED before (old server claim: ownedTitles/title)
 * count as already shown; titles it reaches by XP alone are celebrated (highest one only).
 * Shown at calm moments only (a tab screen, or a result screen), and never on top of the streak celebration.
 */
import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Award } from 'lucide-react';
import { usePlayAuth } from '../context/PlayAuthContext';
import { haptics } from '../lib/haptics';
import { BottomSheet } from './gameUi';
import { TITLES, TitleDef, TitleId, PlayerName, ownedTitleIds } from '../shared/progress/titles';
import { rememberTitleEarned } from './titleCertificates';
import { isCalm, peekPending, streakShowing, subscribeStreakCelebration } from '../shared/progress/streakCelebrationQueue';

const seenKey = (uid: string) => `cm_title_seen_${uid}`;

function readSeen(uid: string): Set<string> | null {
  try {
    const v = localStorage.getItem(seenKey(uid));
    return v ? new Set(JSON.parse(v) as string[]) : null;
  } catch { return null; }
}
function writeSeen(uid: string, ids: Iterable<string>) {
  try { localStorage.setItem(seenKey(uid), JSON.stringify([...new Set(ids)])); } catch { /* storage blocked */ }
}

export function TitleUnlockHost({ pathname, calmRoute }: { pathname: string; calmRoute: boolean }) {
  const { user, userProfile } = usePlayAuth();
  const [won, setWon] = useState<TitleDef | null>(null);
  const uid = user?.uid && userProfile ? user.uid : null;
  const wonRef = useRef(won);
  wonRef.current = won;

  const tryShow = useRef<() => void>(() => {});
  tryShow.current = () => {
    if (!uid || !userProfile || wonRef.current) return;
    const owned = ownedTitleIds(userProfile);
    let seen = readSeen(uid);
    if (!seen) {
      // First look on this phone: titles claimed before 1.2.8 are not news.
      seen = new Set(ownedTitleIds({ title: userProfile.title, ownedTitles: userProfile.ownedTitles, points: 0 }));
      writeSeen(uid, seen);
    }
    const fresh = TITLES.filter((t) => owned.has(t.id) && !seen!.has(t.id));
    if (!fresh.length) return;
    // Calm moments only, and never over (or just before) the daily streak celebration.
    if (!(calmRoute || isCalm()) || streakShowing() || peekPending()) return;
    for (const t of fresh) rememberTitleEarned(uid, t.id as TitleId);
    writeSeen(uid, [...seen, ...fresh.map((t) => t.id)]);
    haptics.success();
    setWon(fresh[fresh.length - 1]);
  };

  useEffect(() => subscribeStreakCelebration(() => tryShow.current()), []);
  useEffect(() => { tryShow.current(); }, [pathname, calmRoute, uid, userProfile?.points, userProfile?.title, userProfile?.ownedTitles?.length]);

  const name = userProfile?.fullName || userProfile?.username || 'Player';
  return <TitleUnlockSheet won={won} name={name} onClose={() => setWon(null)} />;
}

/** The celebration sheet itself. */
export function TitleUnlockSheet({ won, name, onClose }: { won: TitleDef | null; name: string; onClose: () => void }) {
  const navigate = useNavigate();
  return (
    <BottomSheet open={!!won} onClose={onClose}>
      {won && (
        <div className="relative text-center overflow-hidden">
          <Confetti />
          <p className="text-5xl">🎉</p>
          <p className="mt-2 text-2xl font-extrabold text-white">You're now a{/^[aeiou]/i.test(won.short) ? 'n' : ''} {won.short}!</p>
          <p className="mt-1 text-sm text-slate-300">{won.name} · {won.xp.toLocaleString()} XP reached</p>
          <p className="mt-3 text-xl font-bold text-white flex justify-center"><PlayerName user={{ ownedTitles: [won.id] }} name={name} /></p>
          <p className="mt-2 text-sm text-slate-400">Your title now shows on the leaderboard and your profile, and your certificate is ready.</p>
          <button
            onClick={() => { haptics.light(); const id = won.id; onClose(); navigate(`/me/certificates?title=${id}`); }}
            className="native-press mt-5 w-full py-3.5 rounded-xl bg-green-500 text-slate-950 font-extrabold flex items-center justify-center gap-2"
          >
            <Award className="w-5 h-5" /> View my certificate
          </button>
          <button onClick={onClose} className="native-press mt-2 w-full py-3 rounded-xl text-slate-400 font-semibold">Awesome</button>
        </div>
      )}
    </BottomSheet>
  );
}

const CONFETTI_COLORS = ['#22c55e', '#facc15', '#f97316', '#38bdf8', '#f43f5e', '#ffffff'];

/** Small CSS confetti burst (no library). */
export function Confetti() {
  return (
    <div className="pointer-events-none absolute inset-0" aria-hidden="true">
      {Array.from({ length: 28 }, (_, i) => (
        <span
          key={i}
          className="native-confetti"
          style={{
            left: `${(i * 37) % 100}%`,
            backgroundColor: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
            animationDelay: `${(i % 7) * 0.08}s`,
            animationDuration: `${1.4 + (i % 5) * 0.25}s`,
            transform: `rotate(${i * 29}deg)`,
          }}
        />
      ))}
    </div>
  );
}
