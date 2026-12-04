import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Lock, Star, Award, ChevronRight, CheckCircle2, Check, Swords, Trophy, BookOpen } from 'lucide-react';
import { haptics } from '../../lib/haptics';
import { Toast } from '../ui';
import AnimalFace from '../AnimalFace';
import AnimalBuddy, { type BuddyAttire, type BuddyPose } from '../AnimalBuddy';
import { BottomSheet } from '../gameUi';
import { registerBackInterceptor } from '../backButton';
import {
  ANIMAL_NAME, BUNNY_GAME_ID, COURSE, CourseLesson, CourseLevel, LessonProgress,
  currentLesson, lessonProgress, levelEarnedDate, noteBunnyBadge,
} from '../course';
import { usePlayAuth } from '../../context/PlayAuthContext';

/**
 * Learn tab: a Duolingo-style path (app only). A winding road with round 3D buttons, one per lesson of
 * src/native/course.ts, then the level certificate; full-body teachers (AnimalBuddy) stand beside the road.
 * Same data and rules as before: progress comes from lessonProgress()/currentLesson(), nothing is locked that
 * wasn't, and this screen awards nothing. Later levels show as locked "Coming soon" nodes.
 * Tapping a node opens a small card under it; its button opens the lesson (p.continueTo).
 */

/** Zigzag: horizontal offsets from the centre line, repeating. */
const OFF = [0, -44, -72, -44, 0, 44, 72, 44];
const GAP = 165; // vertical distance between nodes
const PAD_TOP = 104; // room above the first node for the START/CONTINUE bubble
const SIDE = 16; // side padding
const BUDDY_W = 105;
const BUDDY_RATIO = 182 / 130; // AnimalBuddy height / width
const BANNER_H = 84;

/** Which teacher stands beside which lesson, and in what outfit. Lessons not listed get the plain animal,
 *  but only beside the first lesson that animal teaches. */
const BUDDIES: Record<string, { attire: BuddyAttire; pose: BuddyPose }> = {
  basics: { attire: 'professor', pose: 'book' },
  check: { attire: 'king', pose: 'scepter' },
  cpr: { attire: 'guard', pose: 'shield' },
  hanging: { attire: 'detective', pose: 'magnify' },
  [BUNNY_GAME_ID]: { attire: 'knight', pose: 'flag' },
};

/** Last progress the path showed (kept on the phone), so a lesson finished since then is celebrated once:
 *  wherever it was started from (Learn, Home's card, the Arena for Bunny) and even after the app was closed. */
const SEEN_KEY = 'cm_learn_path_seen';
/** More lessons "newly finished" at once than this = progress restored from the account, not just played: no pop. */
const MAX_FRESH = 2;
const POP_MS = 1000; // node pop + stars, then the gold road grows...
const GROW_MS = 900; // ...for this long, then the bubble moves to the next lesson

type NodeState = 'done' | 'current' | 'todo' | 'soon';
interface PathNode {
  lesson: CourseLesson; index: number; p: LessonProgress | null; state: NodeState;
  cx: number; cy: number; size: number;
}
interface LockedNode { key: string; label: string; cx: number; cy: number; }
interface LaterSection { level: CourseLevel; top: number; nodes: LockedNode[]; }
interface Buddy { id: string; animal: CourseLesson['teacher']; attire: BuddyAttire; pose: BuddyPose; x: number; y: number; w: number; }
type Rect = [number, number, number, number]; // left, top, right, bottom

const overlaps = (a: Rect, b: Rect) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];

/** Smooth road through the points: cubic curves with control points straight below / above each node. */
function roadPath(pts: [number, number][]): string {
  return pts.map((p, i) => {
    if (i === 0) return `M${p[0]} ${p[1]}`;
    const q = pts[i - 1];
    const k = (p[1] - q[1]) * 0.55;
    return `C${q[0]} ${q[1] + k} ${p[0]} ${p[1] - k} ${p[0]} ${p[1]}`;
  }).join(' ');
}

function Road({ d, base, edge, dash, opacity = 1 }: { d: string; base: string; edge: string; dash: string; opacity?: number; key?: React.Key }) {
  return (
    <g opacity={opacity}>
      <path d={d} stroke={edge} strokeWidth="40" fill="none" strokeLinecap="round" />
      <path d={d} stroke={base} strokeWidth="32" fill="none" strokeLinecap="round" />
      <path d={d} stroke={dash} strokeWidth="3.5" fill="none" strokeDasharray="12 14" strokeLinecap="round" />
    </g>
  );
}

const stepLine = (p: LessonProgress) => `Step ${Math.min(p.done + 1, p.total)} of ${p.total}`;

function ariaFor(n: PathNode): string {
  const base = `${n.lesson.title}, lesson ${n.index + 1}`;
  const p = n.p;
  if (!p) return `${base}, coming soon`;
  if (p.finished) return `${base}, finished${p.maxStars ? `, ${p.stars} of ${p.maxStars} stars` : ''}`;
  if (p.done > 0) return `${base}, in progress, ${stepLine(p).toLowerCase()}`;
  return `${base}, not started`;
}

const prefersReducedMotion = () => !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

export default function LearnScreen() {
  const navigate = useNavigate();
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<number | undefined>(undefined);
  const showToast = (msg: string, ms = 2200) => {
    setToast(msg);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), ms);
  };

  const { userProfile } = usePlayAuth();
  noteBunnyBadge(userProfile?.badges); // Bunny beaten before -> "Play Bunny" step done (no-op after the first time)
  const level1 = COURSE.find((l) => !l.comingSoon)!;
  const later = COURSE.filter((l) => l.comingSoon);
  const doneCount = level1.lessons.filter((l) => lessonProgress(l)?.finished).length;
  const current = currentLesson();
  const currentId = current?.lesson.id ?? null;
  // Saves the date the first time the level shows as finished (used on the certificate).
  const levelDone = !!levelEarnedDate(level1);

  // A lesson finished since the path was last shown -> it pops (stars too), the gold road grows on to the next
  // lesson (or the certificate), then the START bubble moves there. Once per finish.
  const [intro] = useState(() => {
    const finishedNow = level1.lessons.filter((l) => lessonProgress(l)?.finished).map((l) => l.id);
    let prev: { finished: string[]; current: string | null } | null = null;
    try { prev = JSON.parse(localStorage.getItem(SEEN_KEY) || 'null'); } catch { prev = null; }
    try { localStorage.setItem(SEEN_KEY, JSON.stringify({ finished: finishedNow, current: currentId })); } catch { /* ignore */ }
    const fresh = prev && Array.isArray(prev.finished) ? finishedNow.filter((id) => !prev!.finished.includes(id)) : [];
    const popId = fresh.length && fresh.length <= MAX_FRESH ? fresh[fresh.length - 1] : null;
    return { popId, bubbleFrom: popId ? (prev?.current ?? popId) : null };
  });
  const [bubbleId, setBubbleId] = useState<string | null>(intro.bubbleFrom ?? currentId);
  const [phase, setPhase] = useState<'pop' | 'grow' | 'done'>(intro.popId ? 'pop' : 'done');
  const [openId, setOpenId] = useState<string | null>(null);
  const [guideOpen, setGuideOpen] = useState(false);
  const closeGuide = useCallback(() => setGuideOpen(false), []);

  // ---- measure ----
  const pathRef = useRef<HTMLDivElement>(null);
  const headerRef = useRef<HTMLDivElement>(null);
  const [W, setW] = useState(0);
  const [headerH, setHeaderH] = useState(150);
  useLayoutEffect(() => {
    const measure = () => {
      if (pathRef.current) setW(Math.round(pathRef.current.getBoundingClientRect().width));
      if (headerRef.current) setHeaderH(Math.round(headerRef.current.getBoundingClientRect().height));
    };
    measure();
    const ro = new ResizeObserver(measure);
    if (pathRef.current) ro.observe(pathRef.current);
    if (headerRef.current) ro.observe(headerRef.current);
    return () => ro.disconnect();
  }, []);

  // ---- layout (pixels inside the path box) ----
  const cxAt = (i: number) => W / 2 + OFF[i % OFF.length];
  const nodes: PathNode[] = level1.lessons.map((lesson, i) => {
    const p = lessonProgress(lesson);
    const state: NodeState = !p ? 'soon' : p.finished ? 'done' : lesson.id === currentId ? 'current' : 'todo';
    return { lesson, index: i, p, state, cx: cxAt(i), cy: PAD_TOP + i * GAP, size: state === 'current' ? 84 : 72 };
  });
  const certI = nodes.length;
  const cert = { cx: cxAt(certI), cy: PAD_TOP + certI * GAP, size: 88 };
  let y = cert.cy + 44 + 64;
  const sections: LaterSection[] = later.map((level) => {
    const top = y;
    const items = level.topics?.length ? level.topics : [level.title];
    const ln = items.map((label, k) => ({ key: `${level.id}-${k}`, label, cx: cxAt(k), cy: top + BANNER_H + 64 + k * GAP }));
    y = (ln.length ? ln[ln.length - 1].cy : top + BANNER_H) + 44 + 64;
    return { level, top, nodes: ln };
  });
  const H = y + 16;

  // Teachers: beside the first node they teach, on the side with room; never over a node or another teacher.
  const buddies: Buddy[] = [];
  if (W > 0) {
    const blocked: Rect[] = nodes.map((n) => {
      const half = n.size / 2 + (n.state === 'current' ? 12 : 0);
      const wide = n.lesson.id === BUNNY_GAME_ID ? Math.max(half, 44) : half;
      return [n.cx - wide - 6, n.cy - half - (n.state === 'current' || n.lesson.id === bubbleId ? 52 : 8), n.cx + wide + 6, n.cy + half + 34] as Rect;
    });
    blocked.push([cert.cx - 70, cert.cy - 50, cert.cx + 70, cert.cy + 80]);
    const seen = new Set<string>();
    for (const n of nodes) {
      let cfg = BUDDIES[n.lesson.id];
      if (!cfg) {
        if (seen.has(n.lesson.teacher)) continue;
        cfg = { attire: 'none', pose: 'wave' };
      }
      seen.add(n.lesson.teacher);
      const reach = n.size / 2 + (n.state === 'current' ? 12 : 0) + 8;
      const free = { r: W - SIDE - (n.cx + reach), l: n.cx - reach - SIDE };
      const order: ('l' | 'r')[] = free.r >= free.l ? ['r', 'l'] : ['l', 'r'];
      for (const side of order) {
        const w = Math.min(BUDDY_W, free[side]);
        if (w < 72) continue;
        const h = w * BUDDY_RATIO;
        const x = side === 'r' ? W - SIDE - w : SIDE;
        const top = n.cy - h * 0.55;
        const rect: Rect = [x, top, x + w, top + h];
        if (blocked.some((b) => overlaps(rect, b))) continue;
        blocked.push(rect);
        buddies.push({ id: n.lesson.id, animal: n.lesson.teacher, attire: cfg.attire, pose: cfg.pose, x, y: top, w });
        break;
      }
    }
  }

  // Road: whole level dark; gold from the first node up to the current one (all of it once everything is done).
  const l1Pts: [number, number][] = [...nodes.map((n) => [n.cx, n.cy] as [number, number]), [cert.cx, cert.cy]];
  const curIdx = currentId ? nodes.findIndex((n) => n.lesson.id === currentId) : (levelDone ? certI : nodes.length - 1);
  // During the celebration the gold stops at the just-finished lesson, then a gold piece grows to curIdx.
  const popIdx = intro.popId ? nodes.findIndex((n) => n.lesson.id === intro.popId) : -1;
  const grows = popIdx >= 0 && popIdx < curIdx;
  const goldEnd = grows && phase !== 'done' ? popIdx : curIdx;
  const goldPts = l1Pts.slice(0, goldEnd + 1);
  const growPts = grows && phase === 'grow' ? l1Pts.slice(popIdx, curIdx + 1) : null;

  // ---- scrolling ----
  const scrollToY = useCallback((cy: number, behavior: ScrollBehavior) => {
    const box = pathRef.current;
    if (!box) return;
    const docY = box.getBoundingClientRect().top + window.scrollY + cy;
    const visible = window.innerHeight - headerH - 80; // minus the sticky header and the tab bar
    window.scrollTo({ top: Math.max(0, docY - headerH - visible / 2), behavior });
  }, [headerH]);
  const nodeY = (id: string | null) => {
    if (!id) return cert.cy;
    return nodes.find((n) => n.lesson.id === id)?.cy ?? cert.cy;
  };

  // Open on the current node (or the just-finished one), without animation.
  const didScroll = useRef(false);
  useEffect(() => {
    if (!W || didScroll.current) return;
    didScroll.current = true;
    const target = nodeY(intro.popId ?? currentId);
    const raf = requestAnimationFrame(() => scrollToY(target, 'auto')); // after the shell's scroll-to-top
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [W]);

  // After the pop: the gold road grows to the next lesson while it scrolls into view, then the bubble moves there
  // with a short "cleared" message.
  useEffect(() => {
    if (!intro.popId) return;
    const reduce = prefersReducedMotion();
    const finished = nodes.find((n) => n.lesson.id === intro.popId)?.lesson;
    const next = current?.lesson;
    const timers: number[] = [];
    const finish = () => {
      setPhase('done');
      setBubbleId(currentId);
      if (finished) {
        showToast(next
          ? `${finished.title} cleared! Next: ${next.title}`
          : levelDone ? `${level1.title} cleared! Your certificate is ready` : `${finished.title} cleared!`, 3500);
      }
    };
    timers.push(window.setTimeout(() => {
      scrollToY(nodeY(currentId), reduce ? 'auto' : 'smooth');
      if (reduce || !grows) { finish(); return; }
      setPhase('grow');
      timers.push(window.setTimeout(finish, GROW_MS));
    }, reduce ? 200 : POP_MS));
    return () => timers.forEach((t) => window.clearTimeout(t));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sticky banner follows the scroll: shows the level whose section has reached the header.
  const sectionRefs = useRef<(HTMLDivElement | null)[]>([]);
  const [stickyLevel, setStickyLevel] = useState(-1); // -1 = Level 1, else index into `later`
  useEffect(() => {
    if (!W || !sections.length) return;
    const update = () => {
      let active = -1;
      sectionRefs.current.forEach((el, i) => { if (el && el.getBoundingClientRect().top <= headerH - BANNER_H * 0.5) active = i; });
      setStickyLevel(active);
    };
    const band = Math.max(1, window.innerHeight - headerH);
    const io = new IntersectionObserver(update, { rootMargin: `-${Math.round(headerH - BANNER_H * 0.5)}px 0px -${Math.round(band)}px 0px`, threshold: [0, 1] });
    sectionRefs.current.forEach((el) => el && io.observe(el));
    update();
    return () => io.disconnect();
  }, [W, headerH, sections.length]);

  // ---- popover ----
  useEffect(() => {
    if (!openId) return;
    const off = registerBackInterceptor(() => { setOpenId(null); return true; });
    const raf = requestAnimationFrame(() => {
      const el = document.querySelector('[data-learn-pop]');
      if (!el) return;
      const r = el.getBoundingClientRect();
      const limit = window.innerHeight - 84; // above the tab bar
      if (r.bottom > limit) window.scrollBy({ top: r.bottom - limit + 8, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
    });
    return () => { off(); cancelAnimationFrame(raf); };
  }, [openId]);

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

  const tapNode = (n: PathNode) => {
    if (!n.p) { openLesson(n.lesson); return; }
    haptics.light();
    setOpenId((id) => (id === n.lesson.id ? null : n.lesson.id));
  };

  const tapCertificate = () => {
    setOpenId(null);
    if (levelDone) { haptics.light(); navigate(`/me/certificates?level=${level1.id}`); return; }
    haptics.selection();
    showToast(level1.certificate?.hint || 'Finish every lesson to earn the certificate');
  };

  const onRootClick = (e: React.MouseEvent) => {
    if (!openId) return;
    if ((e.target as HTMLElement).closest('[data-learn-pop],[data-learn-node]')) return;
    setOpenId(null);
  };

  const openNode = openId ? nodes.find((n) => n.lesson.id === openId) : undefined;
  const bubbleNode = bubbleId ? nodes.find((n) => n.lesson.id === bubbleId) : undefined;
  const stickyLv = stickyLevel >= 0 ? later[stickyLevel] : null;

  return (
    <div className="pb-8" onClick={onRootClick}>
      {/* Top row + level banner stay at the top while scrolling (covering the status-bar area too). */}
      <div
        ref={headerRef}
        className="sticky top-0 z-20 bg-[#0F172A]"
        style={{ marginTop: 'calc(-1 * var(--sat, 0px))', paddingTop: 'var(--sat, 0px)' }}
      >
        <header className="px-4 pt-4 pb-3 flex items-center justify-between gap-3">
          <h1 className="text-2xl font-bold tracking-tight text-white">Learn</h1>
          <span className="shrink-0 px-2.5 py-1 rounded-full bg-emerald-500/15 border border-emerald-400/30 text-xs font-bold text-emerald-300">
            {doneCount} of {level1.lessons.length} done
          </span>
        </header>
        <div className="px-4 pb-3">
          {stickyLv
            ? <LevelBanner level={stickyLv} />
            : <LevelBanner level={level1} onGuide={() => { haptics.light(); setOpenId(null); setGuideOpen(true); }} />}
        </div>
        <div aria-hidden className="absolute left-0 right-0 -bottom-3 h-3 bg-gradient-to-b from-[#0F172A] to-transparent pointer-events-none" />
      </div>

      {/* The path */}
      <div ref={pathRef} className="relative mx-auto w-full max-w-[480px] overflow-hidden" style={{ height: W ? H : '100dvh' }}>
        {W > 0 && (<>
          <svg className="absolute left-0 top-0 pointer-events-none" width={W} height={H} aria-hidden="true">
            <Road d={roadPath(l1Pts)} base="#1c2638" edge="#05080f" dash="#3b4a63" />
            {goldPts.length > 1 && <Road d={roadPath(goldPts)} base="#a16207" edge="#05080f" dash="#fde68a" />}
            {growPts && (
              <path d={roadPath(growPts)} pathLength={1} className="learn-road-grow"
                stroke="#a16207" strokeWidth="32" fill="none" strokeLinecap="round" style={{ animationDuration: `${GROW_MS}ms` }} />
            )}
            {sections.map((s) => s.nodes.length > 1 && (
              <Road key={s.level.id} d={roadPath(s.nodes.map((n) => [n.cx, n.cy]))} base="#141b28" edge="#05080f" dash="#2b3647" opacity={0.75} />
            ))}
          </svg>

          {buddies.map((b) => (
            <AnimalBuddy
              key={b.id} animal={b.animal} attire={b.attire} pose={b.pose} width={b.w}
              className="absolute z-[1]" style={{ left: b.x, top: b.y }}
            />
          ))}

          {nodes.map((n) => (
            <LessonNode key={n.lesson.id} n={n} pop={n.lesson.id === intro.popId} onTap={() => tapNode(n)} />
          ))}

          {/* Certificate (end of the level) */}
          <button
            type="button" data-learn-node
            onClick={tapCertificate}
            aria-label={`${level1.certificate?.title || 'Certificate'}, ${levelDone ? 'earned' : 'not earned yet'}`}
            className={`learn-node z-[2] ${levelDone ? 'learn-node-shine' : 'learn-node-flat'} ${grows && curIdx === certI && phase === 'done' ? 'learn-node-pop' : ''}`}
            style={{
              left: cert.cx - cert.size / 2, top: cert.cy - cert.size / 2, width: cert.size, height: cert.size,
              background: levelDone ? '#fbbf24' : '#1f2937', border: levelDone ? undefined : '3px dashed #475569',
              ['--lip' as string]: levelDone ? '#d97706' : 'transparent',
            } as React.CSSProperties}
          >
            <Trophy className={`w-10 h-10 ${levelDone ? 'text-white' : 'text-slate-500'}`} strokeWidth={2.2} />
          </button>
          <NodeLabel cx={cert.cx} top={cert.cy + cert.size / 2 + 10} text={level1.certificate?.title || 'Certificate'} gold={levelDone} />

          {/* START / CONTINUE bubble above the current node */}
          {bubbleNode && bubbleNode.p && (
            <div
              className="learn-bubble absolute z-[3] pointer-events-none"
              style={{ left: bubbleNode.cx, top: bubbleNode.cy - bubbleNode.size / 2 - 52 }}
            >
              {bubbleNode.p.done === 0 ? 'START' : 'CONTINUE'}
            </div>
          )}

          {/* Later levels: banner + one locked node per topic */}
          {sections.map((s, si) => (
            <div key={s.level.id} ref={(el) => { sectionRefs.current[si] = el; }} className="absolute left-0 right-0" style={{ top: s.top, height: H - s.top }}>
              <div className="px-4"><LevelBanner level={s.level} /></div>
              {s.nodes.map((ln) => (
                <React.Fragment key={ln.key}>
                  <button
                    type="button" data-learn-node
                    onClick={() => { haptics.selection(); setOpenId(null); showToast(`Coming soon! ${ln.label} is in ${s.level.title}.`); }}
                    aria-label={`${ln.label}, ${s.level.title}, coming soon`}
                    className="learn-node z-[2]"
                    style={{ left: ln.cx - 36, top: ln.cy - s.top - 36, width: 72, height: 72, background: '#1f2937', ['--lip' as string]: '#111827' } as React.CSSProperties}
                  >
                    <Lock className="w-7 h-7 text-slate-500" strokeWidth={2.4} />
                  </button>
                  <NodeLabel cx={ln.cx} top={ln.cy - s.top + 46} text={ln.label} />
                </React.Fragment>
              ))}
            </div>
          ))}

          {/* Tap a node -> card under it */}
          {openNode && openNode.p && (
            <NodePopover
              n={openNode} p={openNode.p} W={W}
              current={openNode.state === 'current'}
              onGo={() => { setOpenId(null); openLesson(openNode.lesson); }}
            />
          )}
        </>)}
      </div>

      {/* Guide: every lesson of Level 1 as a list (the old Learn list) */}
      <BottomSheet open={guideOpen} onClose={closeGuide}>
        <h2 className="text-lg font-extrabold text-white">{level1.title}: {level1.name || 'Lessons'}</h2>
        <p className="text-xs text-slate-400 mb-2">{level1.lessons.length} steps · Certificate at the end</p>
        <GuideList level={level1} levelDone={levelDone} onOpen={(l) => { setGuideOpen(false); openLesson(l); }}
          onCertificate={() => { setGuideOpen(false); navigate(`/me/certificates?level=${level1.id}`); }} />
      </BottomSheet>

      <Toast message={toast} />
    </div>
  );
}

function LevelBanner({ level, onGuide }: { level: CourseLevel; onGuide?: () => void }) {
  if (level.comingSoon) {
    return (
      <div className="rounded-2xl px-4 py-3 flex items-center justify-between gap-3" style={{ background: '#3d3a55', boxShadow: '0 5px 0 #29263d', minHeight: BANNER_H - 8 }}>
        <div className="min-w-0">
          <p className="text-[11px] font-extrabold tracking-[0.12em] text-slate-300">{level.title.toUpperCase()} · COMING SOON</p>
          <p className="text-lg font-extrabold text-slate-100 leading-tight">{level.name || 'Coming soon'}</p>
          {level.topics?.length ? <p className="text-xs font-semibold text-slate-400 truncate">{level.topics.length} topics · {level.topics.slice(0, 3).join(' · ')}…</p> : null}
        </div>
        <span className="shrink-0 w-11 h-11 rounded-xl border-2 border-slate-500/60 flex items-center justify-center">
          <Lock className="w-5 h-5 text-slate-300" />
        </span>
      </div>
    );
  }
  return (
    <div className="rounded-2xl px-4 py-3 flex items-center justify-between gap-3" style={{ background: '#22c55e', boxShadow: '0 5px 0 #15803d', minHeight: BANNER_H - 8 }}>
      <div className="min-w-0">
        <p className="text-[11px] font-extrabold tracking-[0.12em] text-green-950/80">{level.title.toUpperCase()}</p>
        <p className="text-lg font-extrabold text-green-950 leading-tight truncate">{level.name || level.title}</p>
        <p className="text-xs font-semibold text-green-900">{level.lessons.length} steps · Certificate at the end</p>
      </div>
      {onGuide && (
        <button type="button" onClick={onGuide} aria-label="Guide: all lessons" className="native-press shrink-0 w-11 h-11 rounded-xl border-2 border-green-950/35 flex items-center justify-center">
          <BookOpen className="w-5 h-5 text-green-950" strokeWidth={2.4} />
        </button>
      )}
    </div>
  );
}

const NODE_LOOK: Record<NodeState, { bg: string; lip: string }> = {
  done: { bg: '#fbbf24', lip: '#d97706' }, // amber-400 / amber-600
  current: { bg: '#22c55e', lip: '#15803d' }, // green-500 / green-700
  todo: { bg: '#334155', lip: '#0f172a' }, // slate-700 / slate-900
  soon: { bg: '#1f2937', lip: '#111827' },
};

function LessonNode({ n, pop, onTap }: { n: PathNode; pop: boolean; onTap: () => void; key?: React.Key }) {
  const { bg, lip } = NODE_LOOK[n.state];
  const isBunny = n.lesson.id === BUNNY_GAME_ID;
  const p = n.p;
  const ringBox = n.size + 24;
  const R = ringBox / 2 - 5;
  const C = 2 * Math.PI * R;
  const frac = p && p.total ? Math.min(1, p.done / p.total) : 0;
  let inner: React.ReactNode;
  if (n.state === 'done') inner = <Check className="w-10 h-10 text-white" strokeWidth={4} />;
  else if (isBunny) inner = <Swords className={`w-9 h-9 ${n.state === 'current' ? 'text-white' : 'text-slate-300'}`} strokeWidth={2.2} />;
  else inner = (
    <AnimalFace animal={n.lesson.teacher} size={n.state === 'current' ? 56 : 48} motion="none"
      style={{ opacity: n.state === 'current' ? 1 : n.state === 'todo' ? 0.6 : 0.35, marginTop: -2 }} />
  );
  const below = n.cy + n.size / 2;
  return (
    <>
      {n.state === 'current' && (
        <svg className="absolute z-[2] pointer-events-none" width={ringBox} height={ringBox} aria-hidden="true"
          style={{ left: n.cx - ringBox / 2, top: n.cy - ringBox / 2 + 2 }}>
          <circle cx={ringBox / 2} cy={ringBox / 2} r={R} stroke="#1e293b" strokeWidth="7" fill="none" />
          {frac > 0 && (
            <circle cx={ringBox / 2} cy={ringBox / 2} r={R} stroke="#fde68a" strokeWidth="7" fill="none" strokeLinecap="round"
              strokeDasharray={`${C * frac} ${C}`} transform={`rotate(-90 ${ringBox / 2} ${ringBox / 2})`} />
          )}
        </svg>
      )}
      <button
        type="button" data-learn-node onClick={onTap} aria-label={ariaFor(n)}
        className={`learn-node z-[2] ${pop ? 'learn-node-pop' : ''}`}
        style={{ left: n.cx - n.size / 2, top: n.cy - n.size / 2, width: n.size, height: n.size, background: bg, ['--lip' as string]: lip } as React.CSSProperties}
      >
        {inner}
        {n.state === 'soon' && (
          <span className="absolute -right-1 -bottom-1 rounded-full bg-slate-900 border border-slate-600 p-1"><Lock className="w-3.5 h-3.5 text-slate-300" /></span>
        )}
      </button>
      {/* Stars under a finished node (Chess Basics: x / max) */}
      {p?.finished && p.maxStars === 3 && (
        <div className="absolute z-[3] flex gap-0.5 pointer-events-none" style={{ left: n.cx, top: below + 2, transform: 'translateX(-50%)' }}>
          {[0, 1, 2].map((i) => (
            <Star key={i} className={`w-4 h-4 ${pop ? 'learn-star-pop' : ''} ${i < p.stars ? 'text-amber-400 fill-amber-400' : 'text-slate-600 fill-slate-700'}`}
              style={{ ['--d' as string]: `${350 + i * 180}ms` } as React.CSSProperties} />
          ))}
        </div>
      )}
      {p && p.maxStars > 3 && p.done > 0 && (
        <div className={`absolute z-[3] pointer-events-none px-2 py-0.5 rounded-full bg-slate-900 border border-slate-700 text-[11px] font-bold text-amber-300 flex items-center gap-1 ${pop ? 'learn-star-pop' : ''}`}
          style={{ left: n.cx, top: below + 6, transform: 'translateX(-50%)', ['--d' as string]: '350ms' } as React.CSSProperties}>
          <Star className="w-3 h-3 fill-current" /> {p.stars} / {p.maxStars}
        </div>
      )}
      {isBunny && <NodeLabel cx={n.cx} top={below + 10} text="Final test" />}
    </>
  );
}

function NodeLabel({ cx, top, text, gold }: { cx: number; top: number; text: string; gold?: boolean }) {
  return (
    <div
      className={`absolute z-[3] pointer-events-none whitespace-nowrap px-2 py-0.5 rounded-full text-[11px] font-extrabold border ${
        gold ? 'bg-amber-400/15 border-amber-400/50 text-amber-300' : 'bg-slate-900 border-slate-700 text-slate-300'}`}
      style={{ left: cx, top, transform: 'translateX(-50%)' }}
    >
      {text}
    </div>
  );
}

function NodePopover({ n, p, W, current, onGo }: { n: PathNode; p: LessonProgress; W: number; current: boolean; onGo: () => void }) {
  const hasBelow = (p.finished && p.maxStars > 0) || (p.maxStars > 3 && p.done > 0) || n.lesson.id === BUNNY_GAME_ID;
  const top = n.cy + n.size / 2 + (hasBelow ? 36 : 18);
  const arrowX = Math.max(20, Math.min(W - 2 * SIDE - 40, n.cx - SIDE - 10));
  const label = p.finished ? 'PRACTISE AGAIN' : p.done > 0 ? 'CONTINUE' : 'START';
  const bg = current ? '#16a34a' : '#1e293b';
  return (
    <div data-learn-pop className="learn-pop absolute z-[4] rounded-2xl px-4 pt-3.5 pb-4 shadow-2xl"
      style={{ left: SIDE, right: SIDE, top, background: bg, border: current ? undefined : '1px solid #334155' }}
      role="dialog" aria-label={n.lesson.title}>
      <span aria-hidden className="absolute -top-[9px] w-0 h-0"
        style={{ left: arrowX, borderLeft: '10px solid transparent', borderRight: '10px solid transparent', borderBottom: `10px solid ${current ? bg : '#334155'}` }} />
      <h3 className="text-lg font-extrabold text-white leading-tight">{n.lesson.title}</h3>
      <p className={`text-[13px] mt-0.5 ${current ? 'text-green-100' : 'text-slate-400'}`}>with {ANIMAL_NAME[n.lesson.teacher]} · {n.lesson.description}</p>
      {p.finished ? (
        p.maxStars > 0 ? (
          <p className="mt-2 flex items-center gap-1 text-sm font-bold text-amber-300">
            {p.maxStars === 3
              ? [0, 1, 2].map((i) => <Star key={i} className={`w-4 h-4 ${i < p.stars ? 'fill-amber-400 text-amber-400' : 'fill-slate-700 text-slate-600'}`} />)
              : <><Star className="w-4 h-4 fill-current" /> {p.stars} / {p.maxStars}</>}
          </p>
        ) : <p className="mt-2 flex items-center gap-1 text-sm font-bold text-emerald-300"><CheckCircle2 className="w-4 h-4" /> Done</p>
      ) : p.done > 0 ? (
        <>
          <div className={`mt-2.5 h-2 rounded-full overflow-hidden ${current ? 'bg-black/25' : 'bg-slate-700'}`}>
            <div className="h-full rounded-full bg-amber-200" style={{ width: `${Math.min(100, (p.done / p.total) * 100)}%` }} />
          </div>
          <p className={`mt-1.5 text-[13px] ${current ? 'text-green-100' : 'text-slate-400'}`}>{stepLine(p)}</p>
        </>
      ) : (
        <p className={`mt-1.5 text-[13px] ${current ? 'text-green-100' : 'text-slate-400'}`}>{p.total > 1 ? `${p.total} steps` : 'One game'}</p>
      )}
      <button type="button" onClick={onGo}
        className={`learn-pop-btn mt-3 w-full py-3 rounded-xl font-black tracking-wide text-[15px] ${current ? 'bg-white text-green-600' : 'bg-green-500 text-slate-950'}`}
        style={{ ['--lip' as string]: current ? '#bbf7d0' : '#15803d' } as React.CSSProperties}>
        {label}
      </button>
    </div>
  );
}

/** The old Learn list, now inside the Guide sheet. */
function GuideList({ level, levelDone, onOpen, onCertificate }: {
  level: CourseLevel; levelDone: boolean; onOpen: (l: CourseLesson) => void; onCertificate: () => void;
}) {
  return (
    <ol className="relative">
      {level.lessons.map((l, i) => {
        const p = lessonProgress(l);
        const locked = !p;
        return (
          <li key={l.id}>
            <button onClick={() => onOpen(l)} className="native-press w-full flex items-center gap-3 py-2 text-left">
              <span className={`relative shrink-0 w-[52px] h-[52px] rounded-full flex items-center justify-center overflow-hidden border-2 ${
                p?.finished ? 'bg-emerald-500/20 border-emerald-400' : locked ? 'bg-slate-900 border-slate-800' : 'bg-slate-800 border-green-500/60'}`}>
                <AnimalFace animal={l.teacher} size={38} motion="none" style={{ opacity: locked ? 0.45 : 1 }} />
              </span>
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
      {level.certificate && (
        <li>
          <button type="button" disabled={!levelDone} onClick={onCertificate}
            className={`w-full flex items-center gap-3 py-2 text-left ${levelDone ? 'native-press' : ''}`}>
            <span className={`shrink-0 w-[52px] h-[52px] rounded-full flex items-center justify-center border-2 ${
              levelDone ? 'bg-amber-400/20 border-amber-400 text-amber-300' : 'bg-slate-900 border-dashed border-slate-700 text-slate-500'}`}>
              <Award className="w-6 h-6" />
            </span>
            <span className="flex-1 min-w-0">
              <span className="block font-bold text-white leading-tight">{level.certificate.title}</span>
              <span className={`block text-xs ${levelDone ? 'text-amber-300 font-semibold' : 'text-slate-400'}`}>
                {levelDone ? 'Earned! Tap to see your certificate' : level.certificate.hint}
              </span>
            </span>
            {levelDone && <ChevronRight className="w-4 h-4 shrink-0 text-amber-300" />}
          </button>
        </li>
      )}
    </ol>
  );
}
