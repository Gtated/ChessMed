import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Flame, Zap, Swords, Puzzle, Star, CheckCircle2, ChevronRight, Sparkles, TrendingUp } from 'lucide-react';
import { usePlayAuth } from '../../context/PlayAuthContext';
import PlayAuthModal from '../../components/PlayAuthModal';
import { getDailyQuizForDate, checkQuizAttemptToday, getUserActivities, getIstTodayStr } from '../../lib/chessFirebase';
import type { ActivityLog, QuizQuestion } from '../../types/chessPlay';
import { haptics } from '../../lib/haptics';
import { Skeleton } from '../ui';

function greeting(): string {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
}

function timeAgo(ts: any): string {
  const d: Date | null = ts?.toDate ? ts.toDate() : ts?.seconds ? new Date(ts.seconds * 1000) : null;
  if (!d) return '';
  const mins = Math.max(1, Math.round((Date.now() - d.getTime()) / 60000));
  if (mins < 60) return `${mins}m ago`;
  if (mins < 1440) return `${Math.round(mins / 60)}h ago`;
  return `${Math.round(mins / 1440)}d ago`;
}

export default function HomeScreen() {
  const navigate = useNavigate();
  const { user, userProfile, loading } = usePlayAuth();
  const [authOpen, setAuthOpen] = useState(false);
  const [quiz, setQuiz] = useState<QuizQuestion | null>(null);
  const [quizDone, setQuizDone] = useState(false);
  const [quizLoading, setQuizLoading] = useState(true);
  const [activity, setActivity] = useState<ActivityLog[] | null>(null);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const q = await getDailyQuizForDate(getIstTodayStr());
        if (!alive) return;
        setQuiz(q);
        if (q && user) {
          const attempt = await checkQuizAttemptToday(user.uid, q.id).catch(() => null);
          if (alive) setQuizDone(!!attempt);
        }
      } catch { /* offline: show the card without a status */ }
      finally { if (alive) setQuizLoading(false); }
    })();
    return () => { alive = false; };
  }, [user?.uid]);

  useEffect(() => {
    if (!user || user.isAnonymous) { setActivity([]); return; }
    let alive = true;
    getUserActivities(user.uid, 5).then((a) => alive && setActivity(a)).catch(() => alive && setActivity([]));
    return () => { alive = false; };
  }, [user?.uid]);

  const go = (path: string) => { haptics.light(); navigate(path); };
  const name = userProfile?.fullName?.split(' ')[0] || userProfile?.username || 'Player';
  const signedIn = !!user && !!userProfile;

  if (loading && !userProfile) {
    return (
      <div className="px-4 pt-6 space-y-4" aria-busy="true">
        <Skeleton className="h-10 w-2/3" />
        <Skeleton className="h-24" />
        <div className="grid grid-cols-3 gap-3"><Skeleton className="h-20" /><Skeleton className="h-20" /><Skeleton className="h-20" /></div>
        <Skeleton className="h-32" />
      </div>
    );
  }

  const p = userProfile;
  const total = (p?.wins ?? 0) + (p?.losses ?? 0) + (p?.draws ?? 0);
  const winPct = total ? Math.round(((p?.wins ?? 0) / total) * 100) : 0;

  return (
    <div className="px-4 pt-4 pb-6 space-y-5">
      {/* Header */}
      <div className="flex items-center gap-3">
        {p?.photoURL ? (
          <img src={p.photoURL} alt="" className="w-12 h-12 rounded-full border-2 border-amber-400/60 object-cover" />
        ) : (
          <div className="w-12 h-12 rounded-full bg-slate-800 flex items-center justify-center text-amber-400 font-bold">♞</div>
        )}
        <div className="min-w-0">
          <p className="text-xs text-slate-400">{greeting()}</p>
          <h1 className="text-xl font-bold text-white truncate">{signedIn ? name : 'Welcome to ChessMed'}</h1>
        </div>
      </div>

      {!signedIn && (
        <div className="rounded-2xl p-4 bg-gradient-to-br from-amber-500/15 to-slate-900 border border-amber-500/30">
          <p className="font-semibold text-white">Track your rating, XP and streak</p>
          <p className="text-sm text-slate-400 mt-1">Sign in to save progress, climb the ranks and earn rewards.</p>
          <button onClick={() => { haptics.light(); setAuthOpen(true); }} className="native-press mt-3 w-full py-3 rounded-xl bg-amber-400 text-slate-950 font-bold">
            Sign in / Play as guest
          </button>
        </div>
      )}

      {signedIn && p && (
        <>
          {/* Stat tiles */}
          <div className="grid grid-cols-3 gap-3">
            <Stat icon={<Star className="w-4 h-4" />} label="Rating" value={p.rating} tone="text-amber-400" />
            <Stat icon={<Zap className="w-4 h-4" />} label="XP" value={p.points.toLocaleString()} tone="text-sky-400" />
            <Stat icon={<Flame className="w-4 h-4" />} label="Streak" value={`${p.streak}d`} tone="text-orange-400" />
          </div>

          {/* Record */}
          <div className="rounded-2xl bg-slate-900/80 border border-slate-800 p-4">
            <div className="flex items-center justify-between text-sm">
              <span className="text-slate-400 flex items-center gap-1.5"><TrendingUp className="w-4 h-4" /> Your record</span>
              <span className="text-slate-300">{total} games · {winPct}% wins</span>
            </div>
            <div className="mt-3 flex h-2 rounded-full overflow-hidden bg-slate-800">
              <div className="bg-emerald-500" style={{ width: `${total ? (p.wins / total) * 100 : 0}%` }} />
              <div className="bg-slate-500" style={{ width: `${total ? (p.draws / total) * 100 : 0}%` }} />
              <div className="bg-rose-500" style={{ width: `${total ? (p.losses / total) * 100 : 0}%` }} />
            </div>
            <div className="mt-2 flex justify-between text-xs text-slate-400">
              <span>{p.wins} W</span><span>{p.draws} D</span><span>{p.losses} L</span>
            </div>
          </div>
        </>
      )}

      {/* Primary action */}
      <button onClick={() => go('/play-zone/arena')} className="native-press w-full rounded-2xl p-4 flex items-center gap-3 bg-gradient-to-r from-amber-400 to-amber-500 text-slate-950 text-left">
        <Swords className="w-8 h-8" />
        <span className="flex-1"><span className="block font-extrabold text-lg leading-tight">Play now</span><span className="text-sm font-medium opacity-80">Jump into the Arena</span></span>
        <ChevronRight className="w-5 h-5" />
      </button>

      {/* Quick actions */}
      <div className="grid grid-cols-2 gap-3">
        <Quick icon={<Puzzle className="w-5 h-5" />} title="Puzzles" sub="Sharpen tactics" onClick={() => go('/play-zone/tactics')} />
        <Quick icon={<Zap className="w-5 h-5" />} title="Storm" sub="Beat the clock" onClick={() => go('/play-zone/storm')} />
      </div>

      {/* Daily quiz */}
      <section>
        <h2 className="text-sm font-semibold text-slate-300 mb-2">Today</h2>
        {quizLoading ? (
          <Skeleton className="h-20" />
        ) : quiz ? (
          <button onClick={() => go('/play-zone/quiz')} className="native-press w-full rounded-2xl bg-slate-900/80 border border-slate-800 p-4 flex items-center gap-3 text-left">
            <span className={`w-11 h-11 rounded-xl flex items-center justify-center ${quizDone ? 'bg-emerald-500/15 text-emerald-400' : 'bg-amber-400/15 text-amber-400'}`}>
              {quizDone ? <CheckCircle2 className="w-6 h-6" /> : <Sparkles className="w-6 h-6" />}
            </span>
            <span className="flex-1 min-w-0">
              <span className="block font-semibold text-white">Daily quiz</span>
              <span className="block text-sm text-slate-400">{quizDone ? 'Completed — come back tomorrow' : 'One question. Earn XP and keep your streak.'}</span>
            </span>
            <ChevronRight className="w-5 h-5 text-slate-500" />
          </button>
        ) : (
          <div className="rounded-2xl border border-slate-800 p-4 text-sm text-slate-400">No daily quiz available right now.</div>
        )}
      </section>

      {/* Recent activity */}
      {signedIn && !user?.isAnonymous && (
        <section>
          <h2 className="text-sm font-semibold text-slate-300 mb-2">Recent activity</h2>
          {activity === null ? (
            <div className="space-y-2"><Skeleton className="h-12" /><Skeleton className="h-12" /></div>
          ) : activity.length === 0 ? (
            <p className="text-sm text-slate-500">Play a game or solve a puzzle to see your activity here.</p>
          ) : (
            <ul className="rounded-2xl bg-slate-900/80 border border-slate-800 divide-y divide-slate-800">
              {activity.map((a, i) => (
                <li key={a.id || i} className="flex items-center gap-3 px-4 py-3">
                  <div className="flex-1 min-w-0">
                    <p className="text-sm text-white truncate">{a.title}</p>
                    <p className="text-xs text-slate-500">{timeAgo(a.timestamp)}</p>
                  </div>
                  {!!a.points && <span className={`text-sm font-bold ${a.points > 0 ? 'text-emerald-400' : 'text-rose-400'}`}>{a.points > 0 ? '+' : ''}{a.points} XP</span>}
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      <PlayAuthModal isOpen={authOpen} onClose={() => setAuthOpen(false)} />
    </div>
  );
}

function Stat({ icon, label, value, tone }: { icon: React.ReactNode; label: string; value: React.ReactNode; tone: string }) {
  return (
    <div className="rounded-2xl bg-slate-900/80 border border-slate-800 p-3">
      <div className={`flex items-center gap-1 text-xs ${tone}`}>{icon}<span className="text-slate-400">{label}</span></div>
      <div className="mt-1 text-xl font-extrabold text-white">{value}</div>
    </div>
  );
}

function Quick({ icon, title, sub, onClick }: { icon: React.ReactNode; title: string; sub: string; onClick: () => void }) {
  return (
    <button onClick={onClick} className="native-press rounded-2xl bg-slate-900/80 border border-slate-800 p-4 text-left">
      <span className="w-10 h-10 rounded-xl bg-amber-400/15 text-amber-400 flex items-center justify-center">{icon}</span>
      <span className="block mt-3 font-semibold text-white">{title}</span>
      <span className="block text-xs text-slate-400">{sub}</span>
    </button>
  );
}
