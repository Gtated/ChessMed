import React, { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Lock, Star, Award, ChevronRight, Play, CheckCircle2 } from 'lucide-react';
import { haptics } from '../../lib/haptics';
import { Toast } from '../ui';
import AnimalFace from '../AnimalFace';
import { ANIMAL_NAME, COURSE, CourseLesson, currentLesson, lessonProgress, levelEarnedDate, noteBunnyBadge } from '../course';
import { usePlayAuth } from '../../context/PlayAuthContext';

/**
 * Learn tab: the course path (src/native/course.ts). Level 1 has 6 lessons; Chess Basics, Check, Checkmate and CPR are built,
 * the rest show "Coming soon". Level 2 is a dimmed preview. No purchase screen (premium comes later).
 */
export default function LearnScreen() {
  const navigate = useNavigate();
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<number | undefined>(undefined);
  const showToast = (msg: string) => {
    setToast(msg);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 2200);
  };

  const { userProfile } = usePlayAuth();
  noteBunnyBadge(userProfile?.badges); // Bunny beaten before -> "Play Bunny" step done (no-op after the first time)
  const level1 = COURSE.find((l) => !l.comingSoon)!;
  const later = COURSE.filter((l) => l.comingSoon);
  const doneCount = level1.lessons.filter((l) => lessonProgress(l)?.finished).length;
  const current = currentLesson();
  // Saves the date the first time the level shows as finished (used on the certificate).
  const levelDone = !!levelEarnedDate(level1);

  const openLesson = (l: CourseLesson) => {
    const p = lessonProgress(l);
    if (!p) {
      haptics.selection();
      showToast(`Coming soon! ${ANIMAL_NAME[l.teacher]} is getting this lesson ready.`);
      return;
    }
    haptics.light();
    navigate(p.continueTo);
  };

  return (
    <div className="pb-8">
      <header className="px-4 pt-4 pb-3 flex items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">Learn</h1>
          <p className="text-sm text-slate-400 mt-0.5">{level1.title} · {level1.lessons.length} lessons</p>
        </div>
        <span className="mt-1 shrink-0 px-2.5 py-1 rounded-full bg-emerald-500/15 border border-emerald-400/30 text-xs font-bold text-emerald-300">
          {doneCount} of {level1.lessons.length} done
        </span>
      </header>

      {/* Continue card */}
      {current && (
        <section className="mx-4 rounded-3xl p-4 bg-gradient-to-br from-emerald-500/20 to-slate-900 border border-emerald-400/30">
          <div className="flex items-center gap-3">
            <AnimalFace animal={current.lesson.teacher} size={76} className="shrink-0 -my-1" />
            <div className="flex-1 min-w-0">
              <p className="text-[11px] font-bold tracking-widest text-emerald-300">CONTINUE</p>
              <p className="text-lg font-extrabold text-white leading-tight truncate">{current.lesson.title}</p>
              <p className="text-xs text-slate-400 truncate">with {ANIMAL_NAME[current.lesson.teacher]} · {current.lesson.description}</p>
            </div>
          </div>
          <ProgressBar done={current.progress.done} total={current.progress.total} />
          <p className="mt-1 text-[11px] text-slate-400">Step {Math.min(current.progress.done + 1, current.progress.total)} of {current.progress.total}</p>
          <button onClick={() => openLesson(current.lesson)} className="native-press mt-3 w-full py-3 rounded-xl bg-green-500 text-slate-950 font-extrabold flex items-center justify-center gap-2">
            <Play className="w-4 h-4 fill-current" /> Continue lesson
          </button>
        </section>
      )}

      {/* Your path */}
      <section className="mt-6">
        <h2 className="px-4 mb-2 text-base font-bold text-white">Your path: “{level1.title}”</h2>
        <ol className="mx-4 relative">
          {level1.lessons.map((l, i) => {
            const p = lessonProgress(l);
            const locked = !p;
            return (
              <li key={l.id} className="relative">
                {/* the line joining the circles */}
                <span aria-hidden className="absolute left-[30px] top-[60px] -bottom-0 w-0.5 bg-slate-800" />
                <button onClick={() => openLesson(l)} className="native-press relative w-full flex items-center gap-3 py-2 text-left">
                  <span className={`relative shrink-0 w-[60px] h-[60px] rounded-full flex items-center justify-center overflow-hidden border-2 ${
                    p?.finished ? 'bg-emerald-500/20 border-emerald-400' : locked ? 'bg-slate-900 border-slate-800' : 'bg-slate-800 border-green-500/60'}`}>
                    <AnimalFace animal={l.teacher} size={44} style={{ opacity: locked ? 0.45 : 1 }} />
                  </span>
                  {locked && (
                    <span className="absolute left-[42px] top-[46px] rounded-full bg-slate-900 border border-slate-600 p-1">
                      <Lock className="w-3 h-3 text-slate-300" />
                    </span>
                  )}
                  <span className="flex-1 min-w-0">
                    <span className={`block font-bold leading-tight ${locked ? 'text-slate-400' : 'text-white'}`}>
                      <span className="text-slate-500 font-semibold mr-1">{i + 1}.</span>{l.title}
                    </span>
                    <span className={`block text-xs truncate ${locked ? 'text-slate-600' : 'text-slate-400'}`}>with {ANIMAL_NAME[l.teacher]} · {l.description}</span>
                    {p && p.maxStars > 0 && (
                      <span className="mt-0.5 flex items-center gap-1 text-[11px] font-semibold text-amber-300">
                        <Star className="w-3 h-3 fill-current" /> {p.stars} / {p.maxStars}
                        {p.finished && <CheckCircle2 className="ml-1 w-3.5 h-3.5 text-emerald-400" />}
                      </span>
                    )}
                    {p && p.maxStars === 0 && p.finished && (
                      <span className="mt-0.5 flex items-center gap-1 text-[11px] font-semibold text-emerald-300">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" /> Done
                      </span>
                    )}
                    {locked && <span className="mt-0.5 block text-[11px] font-semibold text-slate-500">Coming soon</span>}
                  </span>
                  {!locked && <ChevronRight className="w-4 h-4 text-slate-500" />}
                </button>
              </li>
            );
          })}
          {level1.certificate && (
            <li>
              <button
                type="button"
                disabled={!levelDone}
                onClick={() => { haptics.light(); navigate(`/me/certificates?level=${level1.id}`); }}
                className={`w-full flex items-center gap-3 py-2 text-left ${levelDone ? 'native-press' : ''}`}
              >
                <span className={`shrink-0 w-[60px] h-[60px] rounded-full flex items-center justify-center border-2 ${
                  levelDone ? 'bg-amber-400/20 border-amber-400 text-amber-300' : 'bg-slate-900 border-dashed border-slate-700 text-slate-500'}`}>
                  <Award className="w-7 h-7" />
                </span>
                <span className="flex-1 min-w-0">
                  <span className="block font-bold text-white leading-tight">{level1.certificate.title}</span>
                  <span className={`block text-xs ${levelDone ? 'text-amber-300 font-semibold' : 'text-slate-400'}`}>
                    {levelDone ? 'Earned! Tap to see your certificate' : level1.certificate.hint}
                  </span>
                </span>
                {levelDone && <ChevronRight className="w-4 h-4 shrink-0 text-amber-300" />}
              </button>
            </li>
          )}
        </ol>
      </section>

      {/* Later levels (not tappable yet) */}
      {later.map((lv) => (
        <section key={lv.id} className="mx-4 mt-5 rounded-2xl p-4 bg-slate-900/60 border border-slate-800 opacity-70" aria-disabled="true">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-200 flex items-center gap-2"><Lock className="w-4 h-4 text-slate-500" /> {lv.title}</h2>
            <span className="px-2 py-0.5 rounded-full bg-slate-800 text-[10px] font-bold tracking-wider text-slate-400">COMING SOON</span>
          </div>
          {lv.topics && <p className="mt-2 text-xs text-slate-500 leading-relaxed">{lv.topics.join(' · ')}</p>}
        </section>
      ))}

      <Toast message={toast} />
    </div>
  );
}

export function ProgressBar({ done, total }: { done: number; total: number }) {
  const pct = total ? Math.min(100, (done / total) * 100) : 0;
  return (
    <div className="mt-3 h-2 rounded-full bg-slate-800 overflow-hidden" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={done}>
      <div className="h-full rounded-full bg-gradient-to-r from-green-500 to-emerald-300 transition-all duration-500" style={{ width: `${pct}%` }} />
    </div>
  );
}
