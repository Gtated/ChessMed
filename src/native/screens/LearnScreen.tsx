import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Lock, Star, Award, ChevronRight, CheckCircle2, Check, Swords, Trophy, BookOpen, Dumbbell } from 'lucide-react';
import { haptics } from '../../lib/haptics';
import { Toast } from '../ui';
import { VoicePackBanner } from '../VoicePackUI';
import AnimalFace from '../../shared/ui/AnimalFace';
import ChessDoodles from '../../shared/ui/ChessDoodles';
import AnimalBuddy, { type BuddyAttire, type BuddyPose } from '../../shared/ui/AnimalBuddy';
import { BottomSheet } from '../gameUi';
import { registerBackInterceptor } from '../backButton';
import {
  ANIMAL_NAME, BUNNY_GAME_ID, COURSE, CourseLesson, CourseLevel, LessonProgress,
  currentLesson, itemLockedMessage, itemUnlocked, lessonProgress, levelEarnedDate, levelOfLesson, levelUnlocked, lockedMessage,
  noteBunnyBadge, previousLevel,
} from '../../shared/learn/course';
import { usePlayAuth } from '../../context/PlayAuthContext';

/**
 * Learn tab: a Duolingo-style path (app only). A winding road with round 3D buttons, one per lesson of
 * src/native/course.ts, level after level, each ending in its certificate; full-body teachers (AnimalBuddy)
 * stand beside the road. Progress comes from lessonProgress()/currentLesson(); this screen awards nothing.
 * Levels unlock in order (course.ts levelUnlocked): a locked level's banner and nodes are grey with a lock, and
 * tapping them only shows "Finish Level 1 first!". Coming-soon levels show their topics as locked nodes.
 * Tapping an open node opens a small card under it; its button opens the lesson (p.continueTo).
 * Everything shown uses level.title / certificate.title, never the level id (ids are storage keys).
 * Level 2 opens item by item (course.ts itemUnlocked): a locked item is grey with a lock and says what to finish first.
 * Practices (half the puzzles to pass) are smaller nodes with a dumbbell, the teacher's small face and "Practice 6/8".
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
 *  but only beside the first lesson that animal teaches in its level. */
const BUDDIES: Record<string, { attire: BuddyAttire; pose: BuddyPose }> = {
  'basics-rook': { attire: 'professor', pose: 'book' },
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

type NodeState = 'done' | 'current' | 'todo' | 'soon' | 'locked';
interface PathNode {
  lesson: CourseLesson; index: number; p: LessonProgress | null; state: NodeState;
  cx: number; cy: number; size: number;
}
interface LockedNode { key: string; label: string; cx: number; cy: number; }
interface Cert { cx: number; cy: number; size: number; }
/** One level on the path. The first level's banner lives in the sticky header (top = 0, no inline banner). */
interface Section {
  level: CourseLevel; li: number; top: number;
  unlocked: boolean; done: boolean;
  nodes: PathNode[]; cert: Cert | null; topicNodes: LockedNode[];
}
interface Buddy { id: string; animal: CourseLesson['teacher']; attire: BuddyAttire; pose: BuddyPose; x: number; y: number; w: number; dim: boolean; }
type Rect = [number, number, number, number]; // left, top, right, bottom

const overlaps = (a: Rect, b: Rect) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];
const isBunnyStep = (l: CourseLesson) => l.progress === 'bunny';
const isPractice = (l: CourseLesson) => !!l.practice;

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

/** The name under a node: lesson title; practices add the best score ("Check practice 6/8"). */
function nodeLabelText(n: PathNode): string {
  const p = n.state === 'locked' ? null : n.p;
  return isPractice(n.lesson) && p && typeof p.bestScore === 'number' ? `${n.lesson.title} ${p.bestScore}/${p.total}` : n.lesson.title;
}
/** Where the name label sits under a node (below the stars / star pill when they show), and its rough width. */
function nodeLabelBox(n: PathNode): { top: number; bottom: number; half: number } {
  const p = n.state === 'locked' ? null : n.p;
  const below = n.cy + n.size / 2;
  const stars = !isPractice(n.lesson) && !!p?.finished && p.maxStars === 3;
  const pill = !!p && p.maxStars > 3 && p.done > 0;
  const top = below + (pill ? 30 : stars ? 22 : 8);
  return { top, bottom: top + 22, half: nodeLabelText(n).length * 3.6 + 12 };
}

const stepLine = (p: LessonProgress, practice = false) => `${practice ? 'Puzzle' : 'Step'} ${Math.min(p.done + 1, p.total)} of ${p.total}`;

function ariaFor(n: PathNode): string {
  const base = isPractice(n.lesson) ? `${n.lesson.title}, practice` : `${n.lesson.title}, lesson ${n.index + 1}`;
  const p = n.p;
  if (n.state === 'locked') return `${base}, locked`;
  if (!p) return `${base}, coming soon`;
  if (p.finished) return `${base}, finished${p.maxStars ? `, ${p.stars} of ${p.maxStars} stars` : ''}`;
  if (p.done > 0) return `${base}, in progress, ${stepLine(p, isPractice(n.lesson)).toLowerCase()}`;
  return `${base}, not started`;
}

const prefersReducedMotion = () => !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

export default function LearnScreen() {
  const navigate = useNavigate();
  const location = useLocation();
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<number | undefined>(undefined);
  const showToast = (msg: string, ms = 2200) => {
    setToast(msg);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), ms);
  };

  // Sent here by the lock guard (a locked lesson's link): say why.
  useEffect(() => {
    const msg = (location.state as { learnToast?: string } | null)?.learnToast;
    if (!msg) return;
    haptics.selection();
    showToast(msg);
    navigate(location.pathname, { replace: true, state: null });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const { userProfile } = usePlayAuth();
  noteBunnyBadge(userProfile?.badges); // Bunny beaten before -> both Bunny steps done (no-op after the first time)
  const builtLevels = COURSE.filter((l) => !l.comingSoon);
  const current = currentLesson();
  const currentId = current?.lesson.id ?? null;
  const currentLevel = current ? levelOfLesson(current.lesson.id) : undefined;
  // Saves the date the first time a level shows as finished (used on the certificate).
  const levelDoneIds = new Set(builtLevels.filter((l) => !!levelEarnedDate(l)).map((l) => l.id));

  // A lesson finished since the path was last shown -> it pops (stars too), the gold road grows on to the next
  // lesson (or the certificate), then the START bubble moves there. Once per finish.
  const [intro] = useState(() => {
    const finishedNow = builtLevels.flatMap((lv) => lv.lessons).filter((l) => lessonProgress(l)?.finished).map((l) => l.id);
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
  const [guideLevel, setGuideLevel] = useState<CourseLevel | null>(null);
  const closeGuide = useCallback(() => setGuideLevel(null), []);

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
  let y = 0;
  const sections: Section[] = COURSE.map((level, li) => {
    const top = li === 0 ? 0 : y;
    const head = li === 0 ? 0 : top + BANNER_H;
    if (level.comingSoon) {
      const items = level.topics?.length ? level.topics : [level.title];
      const topicNodes = items.map((label, k) => ({ key: `${level.id}-${k}`, label, cx: cxAt(k), cy: head + 64 + k * GAP }));
      y = (topicNodes.length ? topicNodes[topicNodes.length - 1].cy : head) + 44 + 64;
      return { level, li, top, unlocked: false, done: false, nodes: [], cert: null, topicNodes };
    }
    const unlocked = levelUnlocked(level);
    const nodes: PathNode[] = level.lessons.map((lesson, i) => {
      const p = lessonProgress(lesson);
      // Coming-soon items (course.ts comingSoon, no route) are 'soon' once their level is open, whatever comes before them.
      const state: NodeState = !unlocked ? 'locked' : !p ? 'soon' : !itemUnlocked(lesson) ? 'locked' : p.finished ? 'done' : lesson.id === currentId ? 'current' : 'todo';
      const size = lesson.practice ? (state === 'current' ? 68 : 58) : state === 'current' ? 84 : 72; // practices: smaller
      return { lesson, index: i, p, state, cx: cxAt(i), cy: head + PAD_TOP + i * GAP, size };
    });
    const certI = nodes.length;
    const cert = { cx: cxAt(certI), cy: head + PAD_TOP + certI * GAP, size: 88 };
    y = cert.cy + 44 + 64;
    return { level, li, top, unlocked, done: levelDoneIds.has(level.id), nodes, cert, topicNodes: [] };
  });
  const H = y + 16;
  const allNodes = sections.flatMap((s) => s.nodes);
  const lastCert = [...sections].reverse().find((s) => s.cert)?.cert;

  // Teachers: beside the first node they teach (per level), on the side with room; never over a node or another teacher.
  const buddies: Buddy[] = [];
  if (W > 0) {
    const blocked: Rect[] = allNodes.map((n) => {
      const half = n.size / 2 + (n.state === 'current' ? 12 : 0);
      const wide = isBunnyStep(n.lesson) ? Math.max(half, 44) : half;
      return [n.cx - wide - 6, n.cy - half - (n.state === 'current' || n.lesson.id === bubbleId ? 52 : 8), n.cx + wide + 6, n.cy + half + 34] as Rect;
    });
    for (const n of allNodes) { const lb = nodeLabelBox(n); blocked.push([n.cx - lb.half, lb.top, n.cx + lb.half, lb.bottom]); }
    for (const s of sections) if (s.cert) blocked.push([s.cert.cx - 70, s.cert.cy - 50, s.cert.cx + 70, s.cert.cy + 80]);
    for (const s of sections) {
      const seen = new Set<string>();
      for (const n of s.nodes) {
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
          buddies.push({ id: n.lesson.id, animal: n.lesson.teacher, attire: cfg.attire, pose: cfg.pose, x, y: top, w, dim: !s.unlocked });
          break;
        }
      }
    }
  }

  // Road per level: dark; gold through the finished lessons up to the first unfinished one (the current one),
  // all of it to the certificate once the level is done. During the celebration the gold stops at the
  // just-finished lesson, then a gold piece grows on.
  const popLevelId = intro.popId ? levelOfLesson(intro.popId)?.id : undefined;
  const roads = sections.filter((s) => s.cert).map((s) => {
    const pts: [number, number][] = [...s.nodes.map((n) => [n.cx, n.cy] as [number, number]), [s.cert!.cx, s.cert!.cy]];
    const certI = s.nodes.length;
    const firstTodo = s.nodes.findIndex((n) => !n.p?.finished);
    const target = !s.unlocked ? -1 : s.done ? certI : firstTodo < 0 ? certI - 1 : firstTodo;
    const popIdx = s.level.id === popLevelId ? s.nodes.findIndex((n) => n.lesson.id === intro.popId) : -1;
    const grows = popIdx >= 0 && popIdx < target;
    const goldEnd = grows && phase !== 'done' ? popIdx : target;
    return {
      s, pts, certI, target, grows,
      gold: goldEnd >= 1 ? pts.slice(0, goldEnd + 1) : null,
      grow: grows && phase === 'grow' ? pts.slice(popIdx, target + 1) : null,
    };
  });
  const popRoad = roads.find((r) => r.s.level.id === popLevelId);
  const grows = !!popRoad?.grows;

  // ---- scrolling ----
  const scrollToY = useCallback((cy: number, behavior: ScrollBehavior) => {
    const box = pathRef.current;
    if (!box) return;
    const docY = box.getBoundingClientRect().top + window.scrollY + cy;
    const visible = window.innerHeight - headerH - 80; // minus the sticky header and the tab bar
    window.scrollTo({ top: Math.max(0, docY - headerH - visible / 2), behavior });
  }, [headerH]);
  const nodeY = (id: string | null) => {
    const n = id ? allNodes.find((x) => x.lesson.id === id) : undefined;
    return n?.cy ?? lastCert?.cy ?? 0;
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

  // After the pop: the gold road grows to the next lesson (or the level's certificate) while it scrolls into
  // view, then the bubble moves to the current lesson (the next level's first one when a level was cleared).
  useEffect(() => {
    if (!intro.popId) return;
    const reduce = prefersReducedMotion();
    const finished = allNodes.find((n) => n.lesson.id === intro.popId)?.lesson;
    const popSection = popRoad?.s;
    const levelCleared = !!popSection?.done;
    const next = current?.lesson;
    const growTo = popRoad && popRoad.target >= 0 ? popRoad.pts[popRoad.target][1] : nodeY(currentId);
    const timers: number[] = [];
    const finish = () => {
      setPhase('done');
      setBubbleId(currentId);
      if (finished) {
        showToast(levelCleared && popSection
          ? `${popSection.level.title} cleared! Your ${popSection.level.certificate?.title || 'certificate'} is ready`
          : next ? `${finished.title} cleared! Next: ${next.title}` : `${finished.title} cleared!`, 3500);
      }
      // A cleared level: the next level's first lesson is now current, further down the path.
      if (levelCleared && currentId && levelOfLesson(currentId)?.id !== popSection?.level.id) {
        timers.push(window.setTimeout(() => scrollToY(nodeY(currentId), reduce ? 'auto' : 'smooth'), reduce ? 0 : 1200));
      }
    };
    timers.push(window.setTimeout(() => {
      scrollToY(growTo, reduce ? 'auto' : 'smooth');
      if (reduce || !grows) { finish(); return; }
      setPhase('grow');
      timers.push(window.setTimeout(finish, GROW_MS));
    }, reduce ? 200 : POP_MS));
    return () => timers.forEach((t) => window.clearTimeout(t));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sticky banner follows the scroll: shows the level whose section has reached the header (0 = first level).
  const sectionRefs = useRef<(HTMLDivElement | null)[]>([]);
  const [stickyLevel, setStickyLevel] = useState(0);
  useEffect(() => {
    if (!W || sections.length < 2) return;
    const update = () => {
      let active = 0;
      sectionRefs.current.forEach((el, i) => { if (i > 0 && el && el.getBoundingClientRect().top <= headerH - BANNER_H * 0.5) active = i; });
      setStickyLevel(active);
    };
    const band = Math.max(1, window.innerHeight - headerH);
    const io = new IntersectionObserver(update, { rootMargin: `-${Math.round(headerH - BANNER_H * 0.5)}px 0px -${Math.round(band)}px 0px`, threshold: [0, 1] });
    sectionRefs.current.forEach((el, i) => i > 0 && el && io.observe(el));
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

  const sayLocked = (level: CourseLevel) => {
    haptics.selection();
    setOpenId(null);
    showToast(lockedMessage(level));
  };

  /** A locked item (its level, or in Level 2 the item before it): say what to finish first. */
  const sayItemLocked = (l: CourseLesson) => {
    haptics.selection();
    setOpenId(null);
    showToast(itemLockedMessage(l) || 'Finish the step before first!');
  };

  const openLesson = (l: CourseLesson) => {
    const lv = levelOfLesson(l.id);
    if (lv && !levelUnlocked(lv)) { sayLocked(lv); return; }
    const p = lessonProgress(l);
    if (p && !itemUnlocked(l)) { sayItemLocked(l); return; }
    if (!p) {
      haptics.selection();
      showToast(`Coming soon! ${ANIMAL_NAME[l.teacher]} is getting this lesson ready.`);
      return;
    }
    haptics.light();
    navigate(p.continueTo);
  };

  const tapNode = (n: PathNode, s: Section) => {
    if (n.state === 'locked') { if (s.unlocked) sayItemLocked(n.lesson); else sayLocked(s.level); return; }
    if (!n.p) { openLesson(n.lesson); return; }
    haptics.light();
    setOpenId((id) => (id === n.lesson.id ? null : n.lesson.id));
  };

  const tapCertificate = (s: Section) => {
    setOpenId(null);
    if (!s.unlocked) { sayLocked(s.level); return; }
    if (s.done) { haptics.light(); navigate(`/me/certificates?level=${s.level.id}`); return; }
    haptics.selection();
    showToast(s.level.certificate?.hint || 'Finish every lesson to earn the certificate');
  };

  const openGuide = (level: CourseLevel) => { haptics.light(); setOpenId(null); setGuideLevel(level); };

  const onRootClick = (e: React.MouseEvent) => {
    if (!openId) return;
    if ((e.target as HTMLElement).closest('[data-learn-pop],[data-learn-node]')) return;
    setOpenId(null);
  };

  const openNode = openId ? allNodes.find((n) => n.lesson.id === openId) : undefined;
  const bubbleNode = bubbleId ? allNodes.find((n) => n.lesson.id === bubbleId && n.state !== 'locked') : undefined;
  const stickySection = sections[stickyLevel] || sections[0];
  // Header count: the level in view if it has lessons, else the level being played.
  const countLevel = !stickySection.level.comingSoon ? stickySection.level : (currentLevel || builtLevels[builtLevels.length - 1]);
  const countDone = countLevel.lessons.filter((l) => lessonProgress(l)?.finished).length;
  const bannerFor = (s: Section) => (
    <LevelBanner level={s.level} unlocked={s.unlocked} onGuide={!s.level.comingSoon && s.unlocked ? () => openGuide(s.level) : undefined} />
  );

  return (
    <div className="relative pb-8" onClick={onRootClick}>
      {/* Faint chess doodles behind the whole path (first child: every later child is positioned, so it paints above). */}
      <ChessDoodles />
      {/* Top row + level banner stay at the top while scrolling (covering the status-bar area too). */}
      <div
        ref={headerRef}
        className="sticky top-0 z-20 bg-[#0F172A]"
        style={{ marginTop: 'calc(-1 * var(--sat, 0px))', paddingTop: 'var(--sat, 0px)' }}
      >
        <header className="px-4 pt-4 pb-3 flex items-center justify-between gap-3">
          <h1 className="text-2xl font-bold tracking-tight text-white">Learn</h1>
          <span className="shrink-0 px-2.5 py-1 rounded-full bg-emerald-500/15 border border-emerald-400/30 text-xs font-bold text-emerald-300">
            {countLevel.title}: {countDone} of {countLevel.lessons.length} done
          </span>
        </header>
        {/* Once a day: the chosen voice language isn't downloaded yet (or has an update) */}
        <VoicePackBanner className="mx-4 mb-3" />
        <div className="px-4 pb-3">{bannerFor(stickySection)}</div>
        <div aria-hidden className="absolute left-0 right-0 -bottom-3 h-3 bg-gradient-to-b from-[#0F172A] to-transparent pointer-events-none" />
      </div>

      {/* The path */}
      <div ref={pathRef} className="relative mx-auto w-full max-w-[480px] overflow-hidden" style={{ height: W ? H : '100dvh' }}>
        {W > 0 && (<>
          <svg className="absolute left-0 top-0 pointer-events-none" width={W} height={H} aria-hidden="true">
            {roads.map((r) => (
              <React.Fragment key={r.s.level.id}>
                {r.s.unlocked
                  ? <Road d={roadPath(r.pts)} base="#1c2638" edge="#05080f" dash="#3b4a63" />
                  : <Road d={roadPath(r.pts)} base="#141b28" edge="#05080f" dash="#2b3647" opacity={0.75} />}
                {r.gold && r.gold.length > 1 && <Road d={roadPath(r.gold)} base="#a16207" edge="#05080f" dash="#fde68a" />}
                {r.grow && (
                  <path d={roadPath(r.grow)} pathLength={1} className="learn-road-grow"
                    stroke="#a16207" strokeWidth="32" fill="none" strokeLinecap="round" style={{ animationDuration: `${GROW_MS}ms` }} />
                )}
              </React.Fragment>
            ))}
            {sections.map((s) => s.topicNodes.length > 1 && (
              <Road key={s.level.id} d={roadPath(s.topicNodes.map((n) => [n.cx, n.cy]))} base="#141b28" edge="#05080f" dash="#2b3647" opacity={0.75} />
            ))}
          </svg>

          {buddies.map((b) => (
            <AnimalBuddy
              key={b.id} animal={b.animal} attire={b.attire} pose={b.pose} width={b.w}
              className="absolute z-[1]" style={{ left: b.x, top: b.y, opacity: b.dim ? 0.45 : 1 }}
            />
          ))}

          {/* Level banners (the first level's is in the sticky header) */}
          {sections.map((s) => s.li > 0 && (
            <div key={s.level.id} ref={(el) => { sectionRefs.current[s.li] = el; }} className="absolute left-0 right-0 pointer-events-none" style={{ top: s.top, height: H - s.top }}>
              <div className="px-4 pointer-events-auto">{bannerFor(s)}</div>
            </div>
          ))}

          {sections.map((s) => (
            <React.Fragment key={s.level.id}>
              {s.nodes.map((n) => (
                <LessonNode key={n.lesson.id} n={n} pop={n.lesson.id === intro.popId} onTap={() => tapNode(n, s)} />
              ))}

              {/* Certificate (end of the level) */}
              {s.cert && (() => {
                const c = s.cert;
                const earned = s.done;
                const popCert = grows && popRoad?.s === s && popRoad.target === popRoad.certI && phase === 'done';
                const title = s.level.certificate?.title || 'Certificate';
                return (<>
                  <button
                    type="button" data-learn-node
                    onClick={() => tapCertificate(s)}
                    aria-label={`${title}, ${earned ? 'earned' : s.unlocked ? 'not earned yet' : 'locked'}`}
                    className={`learn-node z-[2] ${earned ? 'learn-node-shine' : 'learn-node-flat'} ${popCert ? 'learn-node-pop' : ''}`}
                    style={{
                      left: c.cx - c.size / 2, top: c.cy - c.size / 2, width: c.size, height: c.size,
                      background: earned ? '#fbbf24' : '#1f2937', border: earned ? undefined : '3px dashed #475569',
                      opacity: s.unlocked ? 1 : 0.7,
                      ['--lip' as string]: earned ? '#d97706' : 'transparent',
                    } as React.CSSProperties}
                  >
                    {s.unlocked
                      ? <Trophy className={`w-10 h-10 ${earned ? 'text-white' : 'text-slate-500'}`} strokeWidth={2.2} />
                      : <Lock className="w-8 h-8 text-slate-500" strokeWidth={2.4} />}
                  </button>
                  <NodeLabel cx={c.cx} top={c.cy + c.size / 2 + 10} text={title} gold={earned} />
                </>);
              })()}

              {/* Coming-soon level: one locked node per topic */}
              {s.topicNodes.map((ln) => (
                <React.Fragment key={ln.key}>
                  <button
                    type="button" data-learn-node
                    onClick={() => { haptics.selection(); setOpenId(null); showToast(`Coming soon! ${ln.label} is in ${s.level.title}.`); }}
                    aria-label={`${ln.label}, ${s.level.title}, coming soon`}
                    className="learn-node z-[2]"
                    style={{ left: ln.cx - 36, top: ln.cy - 36, width: 72, height: 72, background: '#1f2937', ['--lip' as string]: '#111827' } as React.CSSProperties}
                  >
                    <Lock className="w-7 h-7 text-slate-500" strokeWidth={2.4} />
                  </button>
                  <NodeLabel cx={ln.cx} top={ln.cy + 46} text={ln.label} />
                </React.Fragment>
              ))}
            </React.Fragment>
          ))}

          {/* START / CONTINUE bubble above the current node */}
          {bubbleNode && bubbleNode.p && (
            <div
              className="learn-bubble absolute z-[3] pointer-events-none"
              style={{ left: bubbleNode.cx, top: bubbleNode.cy - bubbleNode.size / 2 - 52 }}
            >
              {bubbleNode.p.done === 0 ? 'START' : 'CONTINUE'}
            </div>
          )}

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

      {/* Guide: every lesson of a level as a list (the old Learn list) */}
      <BottomSheet open={!!guideLevel} onClose={closeGuide}>
        {guideLevel && (<>
          <h2 className="text-lg font-extrabold text-white">{guideLevel.title}: {guideLevel.name || 'Lessons'}</h2>
          <p className="text-xs text-slate-400 mb-2">{guideLevel.lessons.length} steps · Certificate at the end</p>
          <GuideList level={guideLevel} levelDone={levelDoneIds.has(guideLevel.id)} onOpen={(l) => { setGuideLevel(null); openLesson(l); }}
            onCertificate={() => { const id = guideLevel.id; setGuideLevel(null); navigate(`/me/certificates?level=${id}`); }} />
        </>)}
      </BottomSheet>

      <Toast message={toast} />
    </div>
  );
}

function LevelBanner({ level, unlocked, onGuide }: { level: CourseLevel; unlocked: boolean; onGuide?: () => void }) {
  if (level.comingSoon || !unlocked) {
    const prev = previousLevel(level);
    return (
      <div className="rounded-2xl px-4 py-3 flex items-center justify-between gap-3" style={{ background: '#3d3a55', boxShadow: '0 5px 0 #29263d', minHeight: BANNER_H - 8 }}>
        <div className="min-w-0">
          <p className="text-[11px] font-extrabold tracking-[0.12em] text-slate-300">{level.title.toUpperCase()} · {level.comingSoon ? 'COMING SOON' : 'LOCKED'}</p>
          <p className="text-lg font-extrabold text-slate-100 leading-tight truncate">{level.name || (level.comingSoon ? 'Coming soon' : level.title)}</p>
          {level.comingSoon
            ? (level.topics?.length ? <p className="text-xs font-semibold text-slate-400 truncate">{level.topics.length} topics · {level.topics.slice(0, 3).join(' · ')}…</p> : null)
            : <p className="text-xs font-semibold text-slate-400 truncate">Finish {prev?.title || 'the level before'} to unlock</p>}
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
  locked: { bg: '#1f2937', lip: '#111827' }, // a level not unlocked yet: grey with a lock
};

function LessonNode({ n, pop, onTap }: { n: PathNode; pop: boolean; onTap: () => void; key?: React.Key }) {
  const { bg, lip } = NODE_LOOK[n.state];
  const isBunny = isBunnyStep(n.lesson);
  const practice = isPractice(n.lesson);
  const locked = n.state === 'locked';
  const p = locked ? null : n.p; // a locked level shows no progress marks
  const ringBox = n.size + 24;
  const R = ringBox / 2 - 5;
  const C = 2 * Math.PI * R;
  const frac = p && p.total ? Math.min(1, p.done / p.total) : 0;
  let inner: React.ReactNode;
  if (locked) inner = <Lock className={practice ? 'w-6 h-6 text-slate-500' : 'w-7 h-7 text-slate-500'} strokeWidth={2.4} />;
  else if (practice) inner = <Dumbbell className={`w-7 h-7 ${n.state === 'done' || n.state === 'current' ? 'text-white' : 'text-slate-300'}`} strokeWidth={2.4} />;
  else if (n.state === 'done') inner = <Check className="w-10 h-10 text-white" strokeWidth={4} />;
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
        {/* Not built yet (course.ts comingSoon): a small "Soon" tag */}
        {n.lesson.comingSoon && (
          <span className="absolute -left-2 -top-2 px-1.5 py-0.5 rounded-full bg-slate-800 border border-slate-600 text-[10px] font-extrabold tracking-wide text-slate-300">SOON</span>
        )}
        {/* Practice: the teacher's small face on the corner */}
        {practice && !locked && (
          <span className="absolute -right-2 -top-2 w-7 h-7 rounded-full bg-slate-900 border-2 border-slate-700 flex items-center justify-center overflow-hidden">
            <AnimalFace animal={n.lesson.teacher} size={22} motion="none" />
          </span>
        )}
      </button>

      {/* Stars under a finished node (Chess Basics: x / max) */}
      {!practice && p?.finished && p.maxStars === 3 && (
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
      {/* Every node shows its name (practices add the best score, e.g. "Check practice 6/8") */}
      <NodeLabel cx={n.cx} top={nodeLabelBox(n).top} gold={!!p?.finished} dim={locked || n.state === 'soon'} text={nodeLabelText(n)} />
    </>
  );
}

/** A solid dark pill (never see-through), so it stays readable on top of the gold road. */
function NodeLabel({ cx, top, text, gold, dim }: { cx: number; top: number; text: string; gold?: boolean; dim?: boolean }) {
  return (
    <div
      className={`absolute z-[3] pointer-events-none whitespace-nowrap px-2 py-0.5 rounded-full text-[11px] font-extrabold border shadow-[0_2px_6px_rgba(0,0,0,0.6)] ${
        gold ? 'bg-slate-950 border-amber-400/70 text-amber-300' : dim ? 'bg-slate-950 border-slate-700 text-slate-500' : 'bg-slate-950 border-slate-600 text-slate-200'}`}
      style={{ left: cx, top, transform: 'translateX(-50%)' }}
    >
      {text}
    </div>
  );
}

function NodePopover({ n, p, W, current, onGo }: { n: PathNode; p: LessonProgress; W: number; current: boolean; onGo: () => void }) {
  const practice = isPractice(n.lesson);
  const top = nodeLabelBox(n).bottom + 12; // under the node's name label
  const arrowX = Math.max(20, Math.min(W - 2 * SIDE - 40, n.cx - SIDE - 10));
  const label = p.finished ? (practice ? 'PLAY AGAIN' : 'PRACTICE AGAIN') : p.done > 0 ? 'CONTINUE' : 'START';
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
            {practice && typeof p.bestScore === 'number' && <span className="ml-1.5">Best {p.bestScore} / {p.total}</span>}
          </p>
        ) : <p className="mt-2 flex items-center gap-1 text-sm font-bold text-emerald-300"><CheckCircle2 className="w-4 h-4" /> Done</p>
      ) : p.done > 0 ? (
        <>
          <div className={`mt-2.5 h-2 rounded-full overflow-hidden ${current ? 'bg-black/25' : 'bg-slate-700'}`}>
            <div className="h-full rounded-full bg-amber-200" style={{ width: `${Math.min(100, (p.done / p.total) * 100)}%` }} />
          </div>
          <p className={`mt-1.5 text-[13px] ${current ? 'text-green-100' : 'text-slate-400'}`}>{stepLine(p, practice)}</p>
        </>
      ) : (
        <p className={`mt-1.5 text-[13px] ${current ? 'text-green-100' : 'text-slate-400'}`}>{practice ? `${p.total} puzzles · get 4 right to go on` : p.total > 1 ? `${p.total} steps` : 'One game'}</p>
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
