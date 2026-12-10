import { useGuideIntro } from '../botVoice';
import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckCircle2, XCircle, Flame, Zap, HelpCircle, Clock, ChevronRight } from 'lucide-react';
import { usePlayAuth } from '../../context/PlayAuthContext';
import { getDailyQuizForDate, checkQuizAttemptToday, submitQuizAnswer } from '../../lib/chessFirebase';
import type { QuizQuestion, QuizAttempt, UserProfile } from '../../types/chessPlay';
import { SEED_QUIZZES } from '../../data/seedData';
import { haptics } from '../../lib/haptics';
import { withStreakCounted } from '../streakActivity';
import { markQuizDone } from '../dailyQuiz';
import { maybeShowWidgetInvite } from '../WidgetInvite';
import { Skeleton } from '../ui';
import { gameDayStr, istCountdown } from '../time';
import { GameHeader, SignInCard, BottomSheet, FeeRules } from '../gameUi';
import { useStreakCalm } from '../streakCelebrationQueue';

/**
 * App version of the Daily Quiz. Data + XP come from the SAME functions as the website's QuizSection
 * (getDailyQuizForDate / checkQuizAttemptToday / submitQuizAnswer). The fee is applied inside
 * submitQuizAnswer (correct +150 XP, wrong -100 XP), so this screen never deducts anything itself.
 * If the quiz flow is fixed in one file, mirror it in the other.
 */
const ENTRY_FEE = 100; // = submitQuizAnswer's entryFee
const WIN_XP = 150;

const CATEGORY: Record<string, string> = {
  trivia: 'Chess trivia', opening: 'Openings', player: 'Famous players', history: 'Chess history', champion: 'World champions',
};

type Result = { correct: boolean; xpDelta: number; streak: number; newBadges: string[] };

export default function QuizScreen() {
  useGuideIntro('quiz-01'); // first visit: the animal guide explains this screen
  const navigate = useNavigate();
  const { user, userProfile, loading: authLoading, refreshProfile } = usePlayAuth();
  const [quiz, setQuiz] = useState<QuizQuestion | null>(null);
  const [loading, setLoading] = useState(true);
  const [attempt, setAttempt] = useState<QuizAttempt | null>(null);
  const [started, setStarted] = useState(false);
  const [selected, setSelected] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  // Daily streak celebration: may show after the result.
  useStreakCalm(!!result, 1500);
  const [sheetOpen, setSheetOpen] = useState(false);

  // Home-screen widget invitation: once the result sheet is closed after today's quiz (never over the result).
  // WidgetInvite checks the rules (streak 2+, no widget yet, 4-day gap, max 3 times) and waits for voices/popups.
  const invited = React.useRef(false);
  useEffect(() => {
    if (!result || sheetOpen || invited.current) return;
    invited.current = true;
    maybeShowWidgetInvite(result.streak);
  }, [result, sheetOpen]);
  // "More games" closes the sheet and leaves at once, so this screen may be gone before the effect above runs.
  const resultRef = React.useRef<Result | null>(null);
  resultRef.current = result;
  useEffect(() => () => {
    if (resultRef.current && !invited.current) { invited.current = true; maybeShowWidgetInvite(resultRef.current.streak); }
  }, []);

  // Same loading steps as QuizSection (same date key + seed fallback).
  useEffect(() => {
    if (!user) { setLoading(false); return; }
    let alive = true;
    setLoading(true);
    (async () => {
      try {
        const today = gameDayStr();
        let q = await getDailyQuizForDate(today);
        if (!q) {
          const idx = new Date().getDate() % SEED_QUIZZES.length;
          q = { id: `seed_quiz_${idx}`, ...SEED_QUIZZES[idx], date: today };
        }
        if (!alive) return;
        setQuiz(q);
        const a = await checkQuizAttemptToday(user.uid, q.id);
        if (alive && a) setAttempt(a);
      } catch (e) {
        console.warn('Daily quiz load failed:', e);
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => { alive = false; };
  }, [user?.uid]);

  const submit = async () => {
    if (selected === null || !quiz || !user || !userProfile || submitting || result) return;
    haptics.medium();
    setSubmitting(true);
    const correct = selected === quiz.correctAnswerIndex;
    // Count today for the streak first (and apply a Streak Freeze if one is due). Any activity keeps the streak,
    // so a wrong answer no longer breaks it.
    const before: UserProfile = await withStreakCounted(user.uid, userProfile);
    let res: Result;
    try {
      const r = await submitQuizAnswer(user.uid, before, quiz, correct);
      res = {
        correct,
        // Includes any streak-milestone bonus that submitQuizAnswer added.
        xpDelta: (r.updatedProfile.points ?? 0) - (userProfile.points ?? 0),
        streak: r.updatedProfile.streak ?? 0,
        newBadges: [...new Set([...(before.badges || []).filter((b) => !(userProfile.badges || []).includes(b)), ...(r.newBadges || [])])],
      };
      refreshProfile().catch(() => {});
    } catch (e) {
      // Same offline handling as QuizSection: remember the attempt locally.
      console.warn('Quiz submission caught locally:', e);
      try {
        localStorage.setItem(`offline_quiz_solved_${user.uid}_${quiz.id}`, 'true');
        localStorage.setItem(`chessmed_quiz_attempt_${user.uid}_${quiz.id}`, 'true');
      } catch { /* ignore */ }
      res = { correct, xpDelta: correct ? WIN_XP : -ENTRY_FEE, streak: before.streak ?? 0, newBadges: [] };
    }
    markQuizDone(user.uid);
    correct ? haptics.success() : haptics.error();
    setResult(res);
    setSubmitting(false);
    setSheetOpen(true);
  };

  const header = <GameHeader title="Daily Quiz" subtitle="One question a day keeps your streak alive" guide={['quiz-01']} />;

  if (authLoading || (user && loading)) {
    return (
      <div className="pb-6">
        {header}
        <div className="px-4 space-y-3" aria-busy="true">
          <Skeleton className="h-6 w-1/3" /><Skeleton className="h-24" />
          {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-16" />)}
        </div>
      </div>
    );
  }

  if (!user) {
    return <div className="pb-6">{header}<SignInCard game="the Daily Quiz" blurb="Answer one question a day to build your streak and earn XP." /></div>;
  }

  if (!quiz) {
    return (
      <div className="pb-6">
        {header}
        <p className="mx-4 rounded-2xl border border-slate-800 p-4 text-sm text-slate-400">Couldn’t load today’s quiz. Check your connection and try again.</p>
      </div>
    );
  }

  const points = userProfile?.points ?? 0;
  const answered = !!attempt || !!result;
  const wasCorrect = result ? result.correct : !!attempt?.isCorrect;

  // ---- Already answered today (before this visit) ----
  if (attempt && !result) {
    return (
      <div className="pb-6">
        {header}
        <div className="mx-4 rounded-2xl p-5 bg-slate-900/80 border border-slate-800 text-center">
          {wasCorrect ? <CheckCircle2 className="w-12 h-12 mx-auto text-emerald-400" /> : <XCircle className="w-12 h-12 mx-auto text-rose-400" />}
          <p className="mt-3 text-lg font-bold text-white">{wasCorrect ? 'You solved today’s quiz' : 'Today’s quiz is done'}</p>
          <p className="mt-1 text-sm text-slate-400">A new question arrives in <b className="text-white">{istCountdown()}</b>.</p>
          <p className="mt-3 inline-flex items-center gap-1.5 text-sm text-orange-300"><Flame className="w-4 h-4" /> {userProfile?.streak ?? 0}-day streak</p>
        </div>
        <QuestionCard quiz={quiz} />
        <Answers quiz={quiz} selected={null} reveal onPick={() => {}} />
        {quiz.explanation && <Explanation text={quiz.explanation} />}
        <button onClick={() => { haptics.light(); navigate('/play-zone'); }} className="native-press mx-4 mt-4 w-[calc(100%-2rem)] py-3.5 rounded-xl border border-slate-700 text-slate-200 font-semibold">
          More games
        </button>
      </div>
    );
  }

  // ---- Entry: fee confirmation (no deduction here - see header comment) ----
  if (!started && !answered) {
    // Low XP only warns (same as the website) so everyone can still keep their daily streak.
    const lowXp = !!userProfile && points < ENTRY_FEE;
    return (
      <div className="pb-6">
        {header}
        <div className="mx-4 rounded-2xl p-5 bg-slate-900/80 border border-slate-800">
          <span className="w-12 h-12 rounded-xl bg-green-500/10 text-green-400 flex items-center justify-center"><HelpCircle className="w-6 h-6" /></span>
          <p className="mt-3 text-lg font-bold text-white">Today’s question</p>
          <p className="mt-1 text-sm text-slate-400">{CATEGORY[quiz.type] || 'Daily quiz'} · one try only</p>
          <div className="mt-4">
            <FeeRules rows={[
              { label: 'Entry fee', value: `${ENTRY_FEE} XP`, tone: 'text-slate-100' },
              { label: 'Correct answer', value: `+${WIN_XP} XP`, tone: 'text-emerald-300' },
              { label: 'Wrong answer', value: `-${ENTRY_FEE} XP`, tone: 'text-rose-300' },
            ]} />
          </div>
          {lowXp ? (
            <div className="mt-3 rounded-xl p-3 bg-rose-500/10 border border-rose-500/25">
              <p className="text-sm font-semibold text-rose-200">Low XP: you have {points.toLocaleString()} XP</p>
              <p className="mt-1 text-xs text-slate-300">
                You can still play. A wrong answer takes up to {ENTRY_FEE} XP (your XP never goes below 0). Free games like Chess Basics and the Arena earn XP back.
              </p>
              <button onClick={() => { haptics.light(); navigate('/play-zone'); }} className="native-press mt-2 w-full py-2.5 rounded-lg border border-slate-600 text-slate-200 text-sm font-semibold">
                Earn XP in free games
              </button>
            </div>
          ) : (
            <p className="mt-3 text-xs text-slate-500">You have {points.toLocaleString()} XP. A correct answer also grows your streak.</p>
          )}
          <button onClick={() => { haptics.medium(); setStarted(true); }} className="native-press mt-4 w-full py-3.5 rounded-xl bg-green-500 text-slate-950 font-bold">
            Start · {ENTRY_FEE} XP entry
          </button>
        </div>
      </div>
    );
  }

  // ---- Playing / just answered ----
  return (
    <div className="pb-28">
      {header}
      <QuestionCard quiz={quiz} />
      <Answers quiz={quiz} selected={selected} reveal={!!result} disabled={!!result || submitting} onPick={(i) => { haptics.selection(); setSelected(i); }} />
      {result && quiz.explanation && <Explanation text={quiz.explanation} />}

      <div className="native-dock fixed left-0 right-0 z-50 px-4 pt-3" style={{ bottom: 'calc(64px + var(--sab, 0px))', background: 'linear-gradient(to top, #0F172A 70%, rgba(15, 23, 42,0))' }}>
        {result ? (
          <button onClick={() => { haptics.light(); setSheetOpen(true); }} className="native-press w-full py-4 rounded-2xl border border-slate-700 bg-slate-900 text-white font-bold">
            See result
          </button>
        ) : (
          <button onClick={submit} disabled={selected === null || submitting} className="native-press w-full py-4 rounded-2xl bg-green-500 text-slate-950 font-extrabold disabled:opacity-40">
            {submitting ? 'Checking…' : selected === null ? 'Pick an answer' : 'Submit answer'}
          </button>
        )}
      </div>

      <BottomSheet open={sheetOpen && !!result} onClose={() => setSheetOpen(false)}>
        {result && (
          <div className="text-center">
            {result.correct ? <CheckCircle2 className="w-14 h-14 mx-auto text-emerald-400" /> : <XCircle className="w-14 h-14 mx-auto text-rose-400" />}
            <p className="mt-2 text-2xl font-extrabold text-white">{result.correct ? 'Correct!' : 'Not this time'}</p>
            <div className="mt-4 grid grid-cols-2 gap-3">
              <div className="rounded-2xl bg-slate-900 border border-slate-800 p-3">
                <p className="flex items-center justify-center gap-1 text-xs text-slate-400"><Zap className="w-3.5 h-3.5 text-green-500" /> XP</p>
                <p className={`text-2xl font-extrabold ${result.xpDelta >= 0 ? 'text-emerald-300' : 'text-rose-300'}`}>{result.xpDelta >= 0 ? '+' : ''}{result.xpDelta}</p>
              </div>
              <div className="rounded-2xl bg-slate-900 border border-slate-800 p-3">
                <p className="flex items-center justify-center gap-1 text-xs text-slate-400"><Flame className="w-3.5 h-3.5 text-orange-400" /> Streak</p>
                <p className="text-2xl font-extrabold text-white">{result.streak} day{result.streak === 1 ? '' : 's'}</p>
              </div>
            </div>
            {result.xpDelta > WIN_XP && <p className="mt-3 text-sm font-semibold text-green-400">Includes a streak milestone bonus!</p>}
            {result.newBadges.length > 0 && <p className="mt-2 text-sm text-green-400">New badge unlocked — see your Profile.</p>}
            <p className="mt-3 text-sm text-slate-400 flex items-center justify-center gap-1"><Clock className="w-3.5 h-3.5" /> Next question in {istCountdown()}</p>
            <button onClick={() => { haptics.light(); setSheetOpen(false); navigate('/play-zone'); }} className="native-press mt-5 w-full py-3.5 rounded-xl bg-green-500 text-slate-950 font-bold flex items-center justify-center gap-1">
              More games <ChevronRight className="w-4 h-4" />
            </button>
            <button onClick={() => setSheetOpen(false)} className="native-press mt-2 w-full py-3 rounded-xl text-slate-300 font-semibold">
              Review the answer
            </button>
          </div>
        )}
      </BottomSheet>
    </div>
  );
}

function QuestionCard({ quiz }: { quiz: QuizQuestion }) {
  return (
    <div className="mx-4 mt-3 rounded-2xl p-5 bg-slate-900/80 border border-slate-800">
      <p className="text-xs font-semibold text-green-400">{CATEGORY[quiz.type] || 'Daily quiz'}</p>
      <p className="mt-2 text-lg font-bold text-white leading-snug">{quiz.question}</p>
    </div>
  );
}

function Answers({ quiz, selected, reveal, disabled, onPick }: { quiz: QuizQuestion; selected: number | null; reveal: boolean; disabled?: boolean; onPick: (i: number) => void }) {
  return (
    <ul className="px-4 mt-3 space-y-2.5">
      {quiz.options.map((opt, i) => {
        const isAnswer = i === quiz.correctAnswerIndex;
        const isPicked = i === selected;
        const tone = reveal
          ? isAnswer ? 'border-emerald-500 bg-emerald-500/15 text-white'
            : isPicked ? 'border-rose-500 bg-rose-500/15 text-white' : 'border-slate-800 bg-slate-900/60 text-slate-500'
          : isPicked ? 'border-green-500 bg-green-500/10 text-white' : 'border-slate-800 bg-slate-900/80 text-slate-100';
        return (
          <li key={i}>
            <button disabled={disabled || reveal} onClick={() => onPick(i)} className={`native-press w-full min-h-[60px] flex items-center gap-3 px-4 py-3 rounded-2xl border-2 text-left text-base font-semibold ${tone}`}>
              <span className={`w-8 h-8 shrink-0 rounded-full flex items-center justify-center text-sm font-bold ${isPicked && !reveal ? 'bg-green-500 text-slate-950' : 'bg-slate-800 text-slate-300'}`}>{String.fromCharCode(65 + i)}</span>
              <span className="flex-1">{opt}</span>
              {reveal && isAnswer && <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />}
              {reveal && isPicked && !isAnswer && <XCircle className="w-5 h-5 text-rose-400 shrink-0" />}
            </button>
          </li>
        );
      })}
    </ul>
  );
}

function Explanation({ text }: { text: string }) {
  return (
    <div className="mx-4 mt-4 rounded-2xl p-4 bg-sky-500/10 border border-sky-500/20">
      <p className="text-xs font-semibold text-sky-300">Why</p>
      <p className="mt-1 text-sm text-slate-200 leading-relaxed">{text}</p>
    </div>
  );
}
