/**
 * Website-only (desktop, 1024px+): the panel on the right of Learn, Playzone, Ranks, My home and Rewards, so these
 * phone-first screens use a computer screen like a website does. Hidden on phones and tablets (web.css), and never
 * used in the Android app (the app does not render WebScreens).
 */
import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Flame, Zap, Trophy, Puzzle, GraduationCap, Smartphone, ChevronRight, HelpCircle, Check } from 'lucide-react';
import { usePlayAuth } from '../context/PlayAuthContext';
import PlayAuthModal from '../components/PlayAuthModal';
import { useQuizDoneToday } from '../shared/progress/dailyQuiz';
import { PlayerName, nextTitle, topTitle } from '../shared/progress/titles';

const GOOGLE_PLAY_URL = 'https://play.google.com/store/apps/details?id=com.chessmed.twa';

function Card({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return <div className={`rounded-[20px] bg-[#111a2e] border border-[#1e293b] p-5 ${className}`}>{children}</div>;
}

function RowLink({ to, icon, title, sub, color }: { to: string; icon: React.ReactNode; title: string; sub: string; color: string }) {
  return (
    <Link to={to} className="group flex items-center gap-3 rounded-2xl px-2 py-2.5 -mx-2 hover:bg-white/5 transition-colors">
      <span className={`shrink-0 w-11 h-11 rounded-xl flex items-center justify-center ${color}`}>{icon}</span>
      <span className="flex-1 min-w-0">
        <span className="block font-bold text-white leading-tight">{title}</span>
        <span className="block text-xs text-slate-400 truncate">{sub}</span>
      </span>
      <ChevronRight className="w-4 h-4 text-slate-500 group-hover:text-white transition-colors" />
    </Link>
  );
}

function PlayerCard() {
  const { user, userProfile } = usePlayAuth();
  const [open, setOpen] = useState(false);
  const signedIn = !!user && !user.isAnonymous && !!userProfile;

  if (!signedIn) {
    return (
      <Card>
        <p className="font-game text-xl text-white">Save your progress</p>
        <p className="mt-1 text-sm text-slate-400">Sign in to keep your lessons, XP, streak and titles on every device.</p>
        <button onClick={() => setOpen(true)}
          className="game-btn mt-4 w-full py-3 bg-[#22c55e] text-[#0b1220] shadow-[0_4px_0_#15803d] cursor-pointer">
          Sign in / Create account
        </button>
        <PlayAuthModal isOpen={open} onClose={() => setOpen(false)} />
      </Card>
    );
  }

  const p = userProfile!;
  const xp = Number(p.points) || 0;
  const next = nextTitle(p);
  const prevXp = topTitle(p)?.xp ?? 0;
  const pct = next ? Math.max(4, Math.min(100, ((xp - prevXp) / Math.max(1, next.xp - prevXp)) * 100)) : 100;
  const initial = ((p as { fullName?: string }).fullName || p.username || 'P').trim().charAt(0).toUpperCase();

  return (
    <Card>
      <div className="flex items-center gap-3">
        <span className="shrink-0 w-12 h-12 rounded-full bg-[#22c55e]/15 border border-[#22c55e]/40 flex items-center justify-center font-game text-xl text-[#22c55e] overflow-hidden">
          {p.photoURL ? <img src={p.photoURL} alt="" className="w-full h-full object-cover" referrerPolicy="no-referrer" /> : initial}
        </span>
        <div className="min-w-0">
          <PlayerName user={p} className="font-bold text-white text-lg" />
          <Link to="/me" className="block text-xs text-slate-400 hover:text-white">My profile</Link>
        </div>
      </div>
      <div className="mt-4 grid grid-cols-2 gap-3">
        <div className="rounded-2xl bg-[#0b1220] border border-[#1e293b] px-3 py-2.5">
          <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-400"><Flame className="w-4 h-4 text-orange-400" /> Streak</span>
          <span className="block font-game text-2xl text-white">{Number(p.streak) || 0}</span>
        </div>
        <div className="rounded-2xl bg-[#0b1220] border border-[#1e293b] px-3 py-2.5">
          <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-400"><Zap className="w-4 h-4 text-[#22c55e]" /> XP</span>
          <span className="block font-game text-2xl text-white">{xp.toLocaleString()}</span>
        </div>
      </div>
      <div className="mt-4">
        <div className="flex items-center justify-between text-xs font-semibold">
          <span className="text-slate-300">{next ? `Next title: ${next.short} · ${next.name}` : 'Every title earned!'}</span>
          {next && <span className="text-slate-400">{xp.toLocaleString()} / {next.xp.toLocaleString()}</span>}
        </div>
        <div className="mt-1.5 h-2.5 rounded-full bg-[#0b1220] overflow-hidden">
          <div className="h-full rounded-full bg-gradient-to-r from-amber-400 to-[#22c55e]" style={{ width: `${pct}%` }} />
        </div>
      </div>
    </Card>
  );
}

function TodayCard() {
  const { user } = usePlayAuth();
  const done = useQuizDoneToday(user?.uid);
  return (
    <Card>
      <p className="text-xs font-extrabold tracking-[0.14em] text-amber-400">TODAY</p>
      <Link to="/play-zone/quiz" className="mt-2 flex items-center gap-3 group">
        <span className={`shrink-0 w-11 h-11 rounded-xl flex items-center justify-center ${done ? 'bg-emerald-500/15 text-emerald-300' : 'bg-green-500/15 text-green-400'}`}>
          {done ? <Check className="w-6 h-6" /> : <HelpCircle className="w-6 h-6" />}
        </span>
        <span className="flex-1 min-w-0">
          <span className="block font-bold text-white leading-tight">{done ? 'Daily Quiz done ✓' : 'Daily Quiz'}</span>
          <span className="block text-xs text-slate-400">{done ? 'Come back tomorrow for a new one' : 'One question keeps your streak alive · +150 XP'}</span>
        </span>
        <ChevronRight className="w-4 h-4 text-slate-500 group-hover:text-white" />
      </Link>
    </Card>
  );
}

export default function WebSidePanel() {
  return (
    <aside className="web-side" aria-label="Your progress and more">
      <PlayerCard />
      <TodayCard />
      <Card>
        <p className="font-game text-lg text-white">Win prizes</p>
        <div className="mt-2">
          <RowLink to="/tournament-registration" title="Weekly tournaments" sub="Play online, win prizes and certificates"
            icon={<Trophy className="w-5 h-5" />} color="bg-amber-400/15 text-amber-300" />
          <RowLink to="/puzzle-tournament" title="Puzzle Tournament" sub="Solve fastest, top the table"
            icon={<Puzzle className="w-5 h-5" />} color="bg-sky-400/15 text-sky-300" />
          <RowLink to="/play-zone/leaderboard" title="Ranks" sub="See where you stand this week"
            icon={<Zap className="w-5 h-5" />} color="bg-purple-400/15 text-purple-300" />
        </div>
      </Card>
      <Card className="bg-gradient-to-br from-[#22c55e]/20 to-[#111a2e]">
        <span className="w-11 h-11 rounded-xl bg-[#22c55e]/20 text-[#22c55e] flex items-center justify-center"><GraduationCap className="w-6 h-6" /></span>
        <p className="mt-3 font-game text-lg text-white">Learn with a coach</p>
        <p className="mt-1 text-sm text-slate-400">1-on-1 online classes with FIDE rated trainers.</p>
        <Link to="/book-free-trial" className="game-btn mt-4 block w-full py-3 text-center bg-white text-[#0b1220] shadow-[0_4px_0_#94a3b8]">
          Book a free trial
        </Link>
      </Card>
      <a href={GOOGLE_PLAY_URL} target="_blank" rel="noopener noreferrer"
        className="flex items-center gap-3 rounded-[20px] bg-[#111a2e] border border-[#1e293b] p-4 hover:border-[#334155] transition-colors">
        <span className="shrink-0 w-11 h-11 rounded-xl bg-white/5 text-white flex items-center justify-center"><Smartphone className="w-6 h-6" /></span>
        <span className="flex-1 min-w-0">
          <span className="block font-bold text-white leading-tight">Get the ChessMed app</span>
          <span className="block text-xs text-slate-400">Free on Google Play · same account</span>
        </span>
        <ChevronRight className="w-4 h-4 text-slate-500" />
      </a>
    </aside>
  );
}
