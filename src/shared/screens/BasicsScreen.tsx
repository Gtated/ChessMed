import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Star, Lightbulb, RotateCcw, ChevronRight, Volume2, VolumeX, XCircle } from 'lucide-react';
import { CHESS_BASICS_TOPICS, ChessBasicsStage, ChessBasicsTopic, UserBasicsProgress } from '../../data/chessBasicsData';
import { usePlayAuth } from '../../context/PlayAuthContext';
import { updateUserProfile, addActivityLog } from '../../lib/chessFirebase';
import { haptics } from '../../lib/haptics';
import { GameHeader, BottomSheet } from '../shell';
import { useLiveProfile } from '../ui/gameBits';
import { getVoiceLevel, guideHeard, guideText, speakGuide, stopBotVoice, useGuideSubtitle } from '../voice/botVoice';
import { GUIDE_LINE_BY_ID } from '../voice/guideVoices';
import { useVoicesOn } from '../voice/voiceSettings';
import AnimalFace from '../ui/AnimalFace';
import { Chess } from 'chess.js';
import './arena.css';
import { learnProgressChanged } from '../learn/learnSync';
import { useStreakCalm } from '../progress/streakCelebrationQueue';

const reduceMotion = () => !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

// Bear's first-time intro for each topic (src/native/guideVoices.ts). Lesson lines use the stage id (rook-1...).
const TOPIC_INTRO: Record<string, string> = {
  rook: 'basics-rook', bishop: 'basics-bishop', queen: 'basics-queen', king: 'basics-king',
  knight: 'basics-knight', pawn: 'basics-pawn', capture: 'basics-capture', checkmate: 'basics-mate',
};

/**
 * App version of Chess Basics. Lessons (CHESS_BASICS_TOPICS), move rules, star rating, fail rules, saved
 * progress (localStorage 'chessmed_basics_progress') and XP (+10 XP per star on a first or better completion)
 * are the SAME as the website's ChessBasicsArena - only the screen is rebuilt. Mirror logic fixes in both.
 */
const PROGRESS_KEY = 'chessmed_basics_progress';
/** Every Basics lesson in order (all topics). Used for the Play tab's "Chess Basics complete!" (each topic is its own Learn lesson). */
const ALL_STAGES = CHESS_BASICS_TOPICS.flatMap((t) => t.stages.map((s) => ({ topic: t.id, id: s.id })));
const allCompleted = (p: UserBasicsProgress) => ALL_STAGES.every((s) => p[s.id]?.completed);
const PIECE_NAME: Record<string, string> = { r: 'Rook', b: 'Bishop', q: 'Queen', k: 'King', n: 'Knight', p: 'Pawn' };
const PIECE_TYPES: string[] = ['r', 'b', 'q', 'k', 'n', 'p'];
const TOPIC_ICON: Record<string, string> ={ r: '♜', b: '♝', q: '♛', k: '♚', n: '♞', p: '♟', target: '🎯', swords: '⚔️' };

const toCoord = (sq: string) => ({ r: 8 - parseInt(sq[1], 10), c: sq.charCodeAt(0) - 97 });
const toSquare = (r: number, c: number) => `${String.fromCharCode(97 + c)}${8 - r}`;
const pieceImg = (type: string, color: string) => `https://lichess1.org/assets/piece/cburnett/${color}${type.toUpperCase()}.svg`;

/** Small tone player (same idea as the website's LearnAudioSynth). */
let audioCtx: AudioContext | null = null;
function tone(freq: number, dur = 0.12, vol = 0.08) {
  try {
    if (!audioCtx) audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
    if (audioCtx.state === 'suspended') audioCtx.resume();
    const o = audioCtx.createOscillator(); const g = audioCtx.createGain();
    o.connect(g); g.connect(audioCtx.destination);
    o.frequency.setValueAtTime(freq, audioCtx.currentTime);
    g.gain.setValueAtTime(vol, audioCtx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + dur);
    o.start(); o.stop(audioCtx.currentTime + dur);
  } catch { /* audio blocked */ }
}

/**
 * App fix (website unchanged): Chess Basics stages whose data "best" can't be reached.
 * bishop-4: with boulders on d4/e3 the fewest moves is 5, not 4 (search-proven), so 3 stars were impossible.
 */
const APP_BEST_MOVES: Record<string, number> = { 'bishop-4': 5 };
const bestMoves = (stage: ChessBasicsStage) => APP_BEST_MOVES[stage.id] ?? stage.optimalMoves;

/**
 * Same legal-move rules as ChessBasicsArena.legalDestinations, except (app fix) a piece that was already
 * captured (in `captured`) no longer blocks the way - the website still treats its square as occupied
 * (that made capture-4's best of 3 impossible). Also (app fix) a star still on the board stops a rook,
 * bishop or queen on it: they can't jump over a star.
 */
function legalDestinations(stage: ChessBasicsStage, from: string, captured: string[] = []): string[] {
  const f = toCoord(from);
  const dests: string[] = [];
  const blocked = new Set(stage.obstacles || []);
  const enemies = new Map((stage.enemyPieces || []).filter((e) => !captured.includes(e.square)).map((e) => [e.square, e.piece]));
  const stars = new Set(stage.targets.filter((t) => !captured.includes(t)));
  const inside = (r: number, c: number) => r >= 0 && r < 8 && c >= 0 && c < 8;
  const rays = (dirs: number[][]) => {
    for (const [dr, dc] of dirs) {
      let r = f.r + dr, c = f.c + dc;
      while (inside(r, c)) {
        const sq = toSquare(r, c);
        if (blocked.has(sq)) break;
        dests.push(sq);
        if (enemies.has(sq) || stars.has(sq)) break;
        r += dr; c += dc;
      }
    }
  };
  const steps = (offs: number[][]) => {
    for (const [dr, dc] of offs) {
      const r = f.r + dr, c = f.c + dc;
      if (inside(r, c) && !blocked.has(toSquare(r, c))) dests.push(toSquare(r, c));
    }
  };
  switch (stage.pieceType) {
    case 'r': rays([[-1, 0], [1, 0], [0, -1], [0, 1]]); break;
    case 'b': rays([[-1, -1], [-1, 1], [1, -1], [1, 1]]); break;
    case 'q': rays([[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [-1, 1], [1, -1], [1, 1]]); break;
    case 'k': steps([[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]]); break;
    case 'n': steps([[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]]); break;
    case 'p': {
      const dir = stage.pieceColor === 'w' ? -1 : 1;
      const startRow = stage.pieceColor === 'w' ? 6 : 1;
      const r1 = f.r + dir;
      if (r1 >= 0 && r1 < 8) {
        const s1 = toSquare(r1, f.c);
        if (!blocked.has(s1) && !enemies.has(s1)) {
          dests.push(s1);
          if (f.r === startRow) {
            const s2 = toSquare(f.r + dir * 2, f.c);
            if (!blocked.has(s2) && !enemies.has(s2)) dests.push(s2);
          }
        }
      }
      for (const dc of [-1, 1]) {
        const r = f.r + dir, c = f.c + dc;
        if (inside(r, c)) {
          const sq = toSquare(r, c);
          if (enemies.has(sq) || stage.targets.includes(sq)) dests.push(sq);
        }
      }
      break;
    }
  }
  return dests;
}

/** The Hint: the piece to move (from) and where it should go (to). from = null only for the "nearest star" fallback. */
type HintMove = { from: string | null; to: string };

/**
 * Works out the next good move for the Hint (app only).
 * - Stages with a `fen` (checkmate) at their start: chess.js picks a move by the player's piece that the stage's
 *   checker accepts (lands on a target), preferring one that gives mate.
 * - Otherwise: breadth-first search over (piece square, stars collected) with the screen's own move rules
 *   (legalDestinations), so the first move of the shortest route that collects every star left.
 * - Nothing found: light up the nearest star that's left.
 */
function findHint(stage: ChessBasicsStage, pos: string, collected: string[]): HintMove | null {
  const left = stage.targets.filter((t) => !collected.includes(t));
  if (left.length === 0) return null;

  if (stage.fen && pos === stage.startSquare && collected.length === 0) {
    try {
      const chess = new Chess(stage.fen);
      const ok = chess.moves({ square: pos as any, verbose: true }).filter((m) => stage.targets.includes(m.to));
      const pick = ok.find((m) => m.san.includes('#')) || ok[0];
      if (pick) return { from: pos, to: pick.to };
    } catch { /* bad FEN: use the search below */ }
  }

  const idx = new Map(left.map((t, i) => [t, i]));
  const full = (1 << left.length) - 1;
  const key = (sq: string, mask: number) => `${sq}|${mask}`;
  const seen = new Set<string>([key(pos, 0)]);
  let queue: { sq: string; mask: number; first: string | null }[] = [{ sq: pos, mask: 0, first: null }];
  for (let depth = 0; depth < 64 && queue.length; depth++) {
    const next: typeof queue = [];
    for (const s of queue) {
      const taken = collected.concat(left.filter((_, i) => s.mask & (1 << i)));
      for (const d of legalDestinations(stage, s.sq, taken)) {
        const i = idx.get(d);
        const mask = i === undefined ? s.mask : s.mask | (1 << i);
        const first = s.first || d;
        if (mask === full) return { from: pos, to: first };
        const k = key(d, mask);
        if (seen.has(k)) continue;
        seen.add(k);
        next.push({ sq: d, mask, first });
      }
    }
    queue = next;
  }

  const p = toCoord(pos);
  const dist = (sq: string) => { const c = toCoord(sq); return Math.max(Math.abs(c.r - p.r), Math.abs(c.c - p.c)); };
  const nearest = [...left].sort((a, b) => dist(a) - dist(b))[0];
  return { from: null, to: nearest };
}

const HINT_GOLD = '#f5b301';

export default function BasicsScreen() {
  const navigate = useNavigate();
  const { user } = usePlayAuth();
  const { profileRef, remember } = useLiveProfile();
  const [params, setParams] = useSearchParams();

  const [progress, setProgress] = useState<UserBasicsProgress>(() => {
    try { return JSON.parse(localStorage.getItem(PROGRESS_KEY) || '{}'); } catch { return {}; }
  });
  useEffect(() => {
    try { localStorage.setItem(PROGRESS_KEY, JSON.stringify(progress)); } catch { /* ignore */ }
    learnProgressChanged(); // also saved to the account (learnSync.ts; skipped when nothing changed)
  }, [progress]);

  const topic = useMemo<ChessBasicsTopic>(
    () => CHESS_BASICS_TOPICS.find((t) => t.id === params.get('topic')) || CHESS_BASICS_TOPICS[0],
    [params],
  );
  // Opened from the Learn path (?from=learn): one topic = one lesson. No topic chips, and the last stage ends
  // the lesson (Bear's "basics-<topic>-done" line + Back to Learn). Without it (Play tab) nothing changes.
  const [fromLearn] = useState(() => params.get('from') === 'learn');
  const topicAllDone = (p: UserBasicsProgress) => topic.stages.every((s) => p[s.id]?.completed);
  // Learn tab / Home "Continue lesson" open /play-zone/basics?topic=rook&stage=rook-3 (the next unfinished lesson).
  const [stageIdx, setStageIdx] = useState(() => Math.max(0, topic.stages.findIndex((s) => s.id === params.get('stage'))));
  const stage = topic.stages[stageIdx] || topic.stages[0];

  const [pos, setPos] = useState(stage.startSquare);
  const [collected, setCollected] = useState<string[]>([]);
  const [moves, setMoves] = useState(0);
  const [selected, setSelected] = useState(false);
  const [hint, setHint] = useState<HintMove | null>(null);
  const [done, setDone] = useState<{ stars: number; xp: number | null; chapterDone?: boolean; lessonDone?: boolean } | null>(null);
  // Daily streak celebration: may show after the lesson-end card.
  useStreakCalm(!!done, 1500);
  const [failed, setFailed] = useState<string | null>(null);
  const [soundOn, setSoundOn] = useState(true);
  const [shakeSq, setShakeSq] = useState<string | null>(null);
  const topicsRef = useRef<HTMLDivElement>(null);

  // Fit the board in the screen: never taller than the space between Bear's bubble and the action bar,
  // so the whole board shows without scrolling (on tall phones it stays full width).
  const boardRef = useRef<HTMLDivElement>(null);
  const dockRef = useRef<HTMLDivElement>(null);
  const [boardMax, setBoardMax] = useState<number | null>(null);
  const [dockH, setDockH] = useState(84);
  const [showTip, setShowTip] = useState(true);
  useLayoutEffect(() => {
    const fit = () => {
      const board = boardRef.current, dock = dockRef.current;
      if (!board || !dock) return;
      const top = board.getBoundingClientRect().top + window.scrollY; // where the board starts on the page
      const dockTop = dock.getBoundingClientRect().top; // the action bar is fixed: its top on the screen
      const full = board.parentElement?.clientWidth || window.innerWidth; // board size when nothing limits it
      const room = dockTop - top - 12;
      // The "Tap the rook..." line (+ gap) only stays when the board still gets its full width; Bear's bubble says the same.
      const tip = 32;
      const withTip = room - tip >= full;
      setShowTip(withTip);
      setBoardMax(Math.max(180, Math.floor(withTip ? room - tip : room)));
      setDockH(Math.ceil(dock.offsetHeight));
    };
    fit();
    const ro = new ResizeObserver(fit);
    if (dockRef.current) ro.observe(dockRef.current);
    if (topicsRef.current) ro.observe(topicsRef.current);
    window.addEventListener('resize', fit);
    // Opened from a scrolled page (e.g. Learn): measure again once the page is back at the top.
    window.addEventListener('scroll', fit, { passive: true });
    const t1 = window.setTimeout(fit, 150), t2 = window.setTimeout(fit, 700);
    return () => { ro.disconnect(); window.removeEventListener('resize', fit); window.removeEventListener('scroll', fit); clearTimeout(t1); clearTimeout(t2); };
  }, []);

  const resetStage = () => {
    setPos(stage.startSquare); setCollected([]); setMoves(0); setSelected(false); setHint(null); setDone(null); setFailed(null);
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(resetStage, [stage]);

  // Bear's voice: the topic intro the first time, then this lesson's instruction. Leaving the screen stops it.
  useEffect(() => {
    let off = false;
    const t = window.setTimeout(async () => {
      const intro = TOPIC_INTRO[topic.id];
      if (intro && !guideHeard(intro)) {
        if (!(await speakGuide(intro, { once: true }))) return;
        await new Promise((r) => setTimeout(r, 350));
      }
      if (!off) speakGuide(stage.id);
    }, 500);
    return () => { off = true; window.clearTimeout(t); };
  }, [stage]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => stopBotVoice(), []);

  // Keep the active topic chip in view.
  useEffect(() => {
    topicsRef.current?.querySelector<HTMLElement>(`[data-topic="${topic.id}"]`)?.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' });
  }, [topic.id]);

  const dests = useMemo(() => legalDestinations(stage, pos, collected), [stage, pos, collected]);
  const totalStars = Object.values(progress).reduce((a: number, p: any) => a + (p?.stars || 0), 0);
  const maxStars = CHESS_BASICS_TOPICS.reduce((a, t) => a + t.stages.length * 3, 0);
  const topicCleared = (t: ChessBasicsTopic) => t.stages.filter((s) => progress[s.id]?.completed).length;
  const sound = (f: number, d?: number) => { if (soundOn) tone(f, d); };

  const selectTopic = (t: ChessBasicsTopic) => { haptics.selection(); setParams({ topic: t.id }, { replace: true }); setStageIdx(0); };

  // Bear's bubble above the board: the Chess Basics line playing now, otherwise this lesson's own line
  // (also when Animal voices is Off - it's where the child reads the instructions), else stage.instructions.
  useVoicesOn(); // re-render when the voice language changes (guideText follows it)
  const live = useGuideSubtitle();
  const liveLine = live && GUIDE_LINE_BY_ID[live.id]?.section === 'Chess Basics' ? live : null;
  const stageLine = GUIDE_LINE_BY_ID[stage.id];
  const bubbleText = liveLine?.text || (stageLine ? guideText(stage.id) : '') || stage.instructions;
  const bubbleAnimal = liveLine?.animal || stageLine?.animal || 'bear';
  const faceSize = typeof window !== 'undefined' && window.innerHeight < 700 ? 52 : 64;
  const replayLine = () => { haptics.selection(); if (stageLine) speakGuide(stage.id); };

  // Change lesson (dot tap or swipe): stops Bear's old line; the stage effect above plays the new one.
  const goToStage = (i: number) => {
    if (i === stageIdx || i < 0 || i >= topic.stages.length) return;
    stopBotVoice();
    setStageIdx(i);
  };

  // Swipe on the lesson block: left = next lesson, right = previous. Not on the board (pieces move there).
  const [dragX, setDragX] = useState(0);
  const [animate, setAnimate] = useState(false);
  const swipe = useRef<{ x: number; y: number; t: number; axis: 'x' | 'y' | null } | null>(null);
  const onTouchStart = (e: React.TouchEvent) => {
    const p = e.touches[0];
    swipe.current = { x: p.clientX, y: p.clientY, t: Date.now(), axis: null };
    setAnimate(false);
  };
  const onTouchMove = (e: React.TouchEvent) => {
    const s = swipe.current; if (!s) return;
    const p = e.touches[0];
    const dx = p.clientX - s.x, dy = p.clientY - s.y;
    if (!s.axis && Math.max(Math.abs(dx), Math.abs(dy)) > 8) s.axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
    if (s.axis !== 'x') return;
    const atEnd = (dx < 0 && stageIdx >= topic.stages.length - 1) || (dx > 0 && stageIdx <= 0);
    setDragX(dx * (atEnd ? 0.15 : 0.35)); // follows the finger a little; only a small rubber band at the ends
  };
  const onTouchEnd = (e: React.TouchEvent) => {
    const s = swipe.current; swipe.current = null;
    if (!s || s.axis !== 'x') { setDragX(0); return; }
    const dx = e.changedTouches[0].clientX - s.x;
    const fast = Math.abs(dx) > 20 && Math.abs(dx) / Math.max(1, Date.now() - s.t) > 0.5; // a quick flick
    const dir = Math.abs(dx) >= 50 || fast ? (dx < 0 ? 1 : -1) : 0;
    const to = stageIdx + dir;
    if (dir === 0 || to < 0 || to >= topic.stages.length) { setAnimate(true); setDragX(0); return; } // bounce back
    haptics.selection();
    goToStage(to);
    if (reduceMotion()) { setDragX(0); return; }
    // The new lesson slides in from the side it came from (about 200 ms).
    setAnimate(false);
    setDragX(dir * 60);
    requestAnimationFrame(() => requestAnimationFrame(() => { setAnimate(true); setDragX(0); }));
  };

  const nextStage = () => {
    haptics.light();
    setDone(null); setFailed(null);
    if (stageIdx < topic.stages.length - 1) { setStageIdx((i) => i + 1); return; }
    if (fromLearn) {
      // Learn: stay in this topic. A stage still to do opens; otherwise the lesson is over.
      const todo = topic.stages.findIndex((s) => !progress[s.id]?.completed);
      if (todo >= 0) { setStageIdx(todo); return; }
      navigate('/learn');
      return;
    }
    const ti = CHESS_BASICS_TOPICS.findIndex((t) => t.id === topic.id);
    if (ti < CHESS_BASICS_TOPICS.length - 1) { setParams({ topic: CHESS_BASICS_TOPICS[ti + 1].id }, { replace: true }); setStageIdx(0); return; }
    // Last lesson of the last topic (Checkmate): don't loop back to its first puzzle. Open a lesson still to do,
    // or, when every lesson is done, go back to the Learn path (which shows Chess Basics cleared).
    const todo = ALL_STAGES.find((s) => !progress[s.id]?.completed);
    if (todo) {
      const t = CHESS_BASICS_TOPICS.find((x) => x.id === todo.topic)!;
      setParams({ topic: t.id }, { replace: true });
      setStageIdx(Math.max(0, t.stages.findIndex((s) => s.id === todo.id)));
      return;
    }
    navigate('/learn');
  };

  const complete = async (moveCount: number) => {
    // Same star rule as the website: optimal = 3, one extra move = 2, more = 1.
    const best = bestMoves(stage);
    const stars = moveCount <= best ? 3 : moveCount === best + 1 ? 2 : 1;
    sound(880, 0.25); haptics.success();
    const prev = progress[stage.id];
    const after: UserBasicsProgress = {
      ...progress,
      [stage.id]: { completed: true, stars: Math.max(prev?.stars || 0, stars), movesTaken: moveCount, bestMoves: prev ? Math.min(prev.bestMoves, moveCount) : moveCount },
    };
    setProgress(after);
    // From Learn: this stage finished the topic's lesson (first time), or the last stage was replayed with all done.
    const lessonDone = fromLearn && topicAllDone(after) && (!topicAllDone(progress) || stageIdx === topic.stages.length - 1);
    speakGuide(lessonDone ? `basics-${topic.id}-done` : 'basics-done');
    // This lesson finished the whole chapter (display only: XP below is unchanged). Not shown in Learn mode.
    const chapterDone = !fromLearn && !allCompleted(progress) && allCompleted(after);
    const earns = !!user && (!prev || stars > prev.stars);
    setDone({ stars, xp: earns ? null : 0, chapterDone, lessonDone });
    const profile = profileRef.current;
    if (!earns || !user || !profile) return;
    try {
      const bonus = stars * 10;
      await addActivityLog({
        userId: user.uid, type: 'quiz_daily', title: `Mastered ${stage.title}! ♟️`,
        description: `Earned ${stars} ⭐ in Chess Basics (${topic.title}) with ${moveCount} moves!`, points: bonus, timestamp: new Date(),
      });
      const points = (profile.points || 0) + bonus;
      await updateUserProfile(user.uid, { points });
      remember({ ...profile, points });
      setDone({ stars, xp: bonus, chapterDone, lessonDone });
    } catch (e) {
      console.error('Basics XP not saved:', e);
      setDone({ stars, xp: 0, chapterDone, lessonDone });
    }
  };

  const tap = (sq: string) => {
    if (done || failed) return;
    if (sq === pos) { setSelected((s) => { if (!s) { sound(520, 0.06); haptics.selection(); } return !s; }); return; }
    if (!selected) {
      // The piece must be tapped first. Tapping a star (or any square) on its own only nudges the piece.
      haptics.error();
      setShakeSq(pos); setTimeout(() => setShakeSq(null), 350);
      return;
    }
    if (!dests.includes(sq)) {
      sound(160, 0.15); haptics.error();
      setShakeSq(sq); setTimeout(() => setShakeSq(null), 350);
      return;
    }
    sound(330, 0.08); haptics.light();
    const n = moves + 1;
    setMoves(n); setPos(sq); setSelected(false); setHint(null); // the hint highlight goes away after any move
    let got = collected;
    if (stage.targets.includes(sq) && !collected.includes(sq)) { got = [...collected, sq]; setCollected(got); sound(660, 0.12); }
    if (stage.targets.every((t) => got.includes(t))) { complete(n); return; }

    // Same fail rules as the website.
    const left = stage.targets.filter((t) => !got.includes(t));
    const at = toCoord(sq);
    let reason: string | null = null;
    if (stage.pieceType === 'p' && left.length > 0) {
      const dir = stage.pieceColor === 'w' ? -1 : 1;
      const reachable = left.some((t) => { const tc = toCoord(t); const rd = (tc.r - at.r) * dir; return rd > 0 && Math.abs(tc.c - at.c) <= rd; });
      if (!reachable) reason = 'Pawns only move forward, so the last star can’t be reached any more.';
    }
    if (!reason && topic.id === 'checkmate') reason = 'That move isn’t checkmate. Try another attacking move.';
    if (reason) { setFailed(reason); sound(140, 0.3); haptics.error(); speakGuide(topic.id === 'checkmate' ? 'basics-notmate' : 'basics-pawnstuck'); }
  };

  return (
    <div style={{ paddingBottom: dockH + 8 }}>
      <GameHeader
        title={fromLearn ? topic.title : 'Chess Basics'}
        guide={[TOPIC_INTRO[topic.id], stage.id].filter(Boolean)}
        subtitle={fromLearn
          ? `${topic.stages.reduce((a, s) => a + (progress[s.id]?.stars || 0), 0)} / ${topic.stages.length * 3} stars · free`
          : `${totalStars} / ${maxStars} stars · free`}
        right={
          <button aria-label={soundOn ? 'Mute' : 'Sound on'} onClick={() => { haptics.selection(); setSoundOn((s) => !s); }} className="native-press w-11 h-11 mr-1 rounded-full flex items-center justify-center text-slate-300">
            {soundOn ? <Volume2 className="w-5 h-5" /> : <VolumeX className="w-5 h-5" />}
          </button>
        }
      />

      {/* Topics (hidden when opened from Learn: one topic = one lesson there) */}
      {!fromLearn && <div ref={topicsRef} className="arena-scroll flex gap-2 overflow-x-auto px-4 pb-3" style={{ scrollbarWidth: 'none' }}>
        {CHESS_BASICS_TOPICS.map((t) => {
          const active = t.id === topic.id;
          const cleared = topicCleared(t);
          const done = cleared === t.stages.length;
          const isPiece = PIECE_TYPES.includes(t.iconPiece);
          const pct = Math.round((cleared / Math.max(1, t.stages.length)) * 100);
          return (
            <button key={t.id} data-topic={t.id} onClick={() => selectTopic(t)} aria-pressed={active}
              className={`native-press relative shrink-0 w-[124px] flex flex-col gap-2 p-2.5 rounded-2xl border text-left transition-all ${active ? 'bg-emerald-500/10 border-emerald-400/70 ring-2 ring-emerald-400/25' : 'bg-slate-900/70 border-slate-800'}`}>
              <span className="flex items-center gap-2">
                <span className="relative shrink-0 w-11 h-11 rounded-xl flex items-center justify-center"
                  style={{ background: active ? 'linear-gradient(145deg, #34d399 0%, #047857 100%)' : 'linear-gradient(145deg, #334155 0%, #1e293b 100%)', boxShadow: active ? '0 4px 14px rgba(16,185,129,.35)' : 'inset 0 0 0 1px rgba(255,255,255,.06)' }}>
                  {isPiece
                    ? <img src={pieceImg(t.iconPiece, 'w')} alt="" className="w-[84%] h-[84%] drop-shadow-md" />
                    : <span className="text-xl leading-none">{TOPIC_ICON[t.iconPiece] || '♟'}</span>}
                  {done && (
                    <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-amber-400 flex items-center justify-center shadow">
                      <Star className="w-2.5 h-2.5 fill-slate-950 text-slate-950" />
                    </span>
                  )}
                </span>
                <span className={`min-w-0 text-sm font-bold leading-tight line-clamp-2 ${active ? 'text-white' : 'text-slate-300'}`}>{t.title.replace(/^The /, '')}</span>
              </span>
              <span className="flex items-center gap-1.5">
                <span className="flex-1 h-1.5 rounded-full bg-slate-800 overflow-hidden">
                  <span className={`block h-full rounded-full ${done ? 'bg-amber-400' : 'bg-emerald-400'}`} style={{ width: `${pct}%` }} />
                </span>
                <span className={`text-[10px] font-semibold tabular-nums ${done ? 'text-amber-300' : 'text-slate-500'}`}>{done ? 'Done' : `${cleared}/${t.stages.length}`}</span>
              </span>
            </button>
          );
        })}
      </div>}

      {/* Lesson */}
      {/* Lesson: swipe left / right to change lesson (the board below is not part of the swipe) */}
      <div
        className="mx-4 mb-3"
        style={{ touchAction: 'pan-y', transform: dragX ? `translateX(${dragX}px)` : undefined, transition: animate ? 'transform 200ms ease-out' : 'none' }}
        onTouchStart={onTouchStart} onTouchMove={onTouchMove} onTouchEnd={onTouchEnd} onTouchCancel={onTouchEnd}
      >
        <div className="flex items-center justify-between">
          <p className="text-sm text-slate-400">Lesson {stageIdx + 1} of {topic.stages.length}</p>
          <div className="flex gap-1.5">
            {topic.stages.map((s, i) => (
              <button key={s.id} aria-label={`Lesson ${i + 1}`} onClick={() => { haptics.selection(); goToStage(i); }}
                className={`h-2 rounded-full transition-all duration-200 ${i === stageIdx ? 'w-6 bg-emerald-400' : progress[s.id]?.completed ? 'w-2 bg-emerald-700' : 'w-2 bg-slate-700'}`} />
            ))}
          </div>
        </div>
        {/* Bear + speech bubble (like Lion's in LessonScreen) */}
        <div className="mt-1.5 flex items-start gap-2">
          <button onClick={replayLine} aria-label="Hear it again" className="native-press shrink-0 -ml-1">
            <AnimalFace animal={bubbleAnimal} getLevel={getVoiceLevel} size={faceSize} />
          </button>
          <div className="relative flex-1 min-w-0 rounded-2xl rounded-tl-md bg-slate-900/90 border border-amber-400/30 px-3 py-2">
            {/* Fixed height (3 lines): a hint, a wrong move or a new message never moves the board. */}
            <p className={`text-sm leading-snug line-clamp-3 ${liveLine ? 'text-white' : 'text-slate-300'}`}
              style={{ height: 'calc(3 * 1.375 * 0.875rem)' }} aria-label={bubbleText}>{bubbleText}</p>
          </div>
        </div>
      </div>

      {/* Board */}
      <div ref={boardRef} className="native-board-fit relative grid grid-cols-8 aspect-square w-full select-none"
        style={{ touchAction: 'manipulation', ...(boardMax ? { ['--board-max' as string]: `${boardMax}px` } : {}) } as React.CSSProperties}>
        {Array.from({ length: 64 }).map((_, i) => {
          const r = Math.floor(i / 8), c = i % 8;
          const sq = toSquare(r, c);
          const dark = (r + c) % 2 === 1;
          const here = pos === sq;
          const legal = selected && dests.includes(sq);
          const target = stage.targets.includes(sq) && !collected.includes(sq);
          const obstacle = (stage.obstacles || []).includes(sq);
          const enemy = (stage.enemyPieces || []).find((e) => e.square === sq && !collected.includes(sq));
          const friend = (stage.extraFriendlyPieces || []).find((f) => f.square === sq && f.square !== pos);
          return (
            <button key={sq} onClick={() => tap(sq)} aria-label={sq}
              className={`relative flex items-center justify-center ${dark ? 'bg-[#b58863]' : 'bg-[#f0d9b5]'} ${shakeSq === sq ? 'native-shake' : ''}`}>
              {here && selected && <span className="absolute inset-0 bg-[rgba(20,85,30,0.5)]" />}
              {legal && !target && !enemy && <span className="w-[28%] h-[28%] rounded-full bg-[rgba(20,85,30,0.5)]" />}
              {legal && (target || enemy) && <span className="absolute inset-[6%] rounded-full border-[5px] border-[rgba(20,85,30,0.55)]" />}
              {target && <span className="absolute w-[62%] h-[62%] rounded-full bg-green-500 flex items-center justify-center shadow-md shadow-green-700/50"><Star className="w-1/2 h-1/2 fill-slate-950 text-slate-950" /></span>}
              {obstacle && <span className="w-[70%] h-[70%] rounded-lg bg-slate-700 border-2 border-slate-600 flex items-center justify-center text-sm">🪨</span>}
              {enemy && <img src={pieceImg(enemy.piece[1].toLowerCase(), enemy.piece[0])} alt={enemy.piece} className="absolute w-[88%] h-[88%] pointer-events-none" />}
              {friend && <img src={pieceImg(friend.piece[1].toLowerCase(), friend.piece[0])} alt={friend.piece} className="absolute w-[88%] h-[88%] pointer-events-none" />}
              {hint?.to === sq && <span className="basics-hint-pulse absolute inset-[7%] rounded-full pointer-events-none" style={{ border: `4px solid ${HINT_GOLD}`, background: 'rgba(245,179,1,.28)', boxShadow: '0 0 12px rgba(245,179,1,.7)' }} />}
              {hint?.from === sq && <span className="absolute inset-[3%] rounded-full pointer-events-none" style={{ border: `3px solid ${HINT_GOLD}`, boxShadow: '0 0 10px rgba(245,179,1,.6)' }} />}
              {here && <img src={pieceImg(stage.pieceType, stage.pieceColor)} alt={PIECE_NAME[stage.pieceType]} className={`absolute w-[90%] h-[90%] pointer-events-none transition-transform ${selected ? 'scale-110 -translate-y-[4%]' : ''}`} />}
              {r === 7 && <span className={`absolute bottom-0 right-0.5 text-[10px] font-bold pointer-events-none ${dark ? 'text-[#f0d9b5]' : 'text-[#b58863]'}`}>{String.fromCharCode(97 + c)}</span>}
              {c === 0 && <span className={`absolute top-0 left-0.5 text-[10px] font-bold pointer-events-none ${dark ? 'text-[#f0d9b5]' : 'text-[#b58863]'}`}>{8 - r}</span>}
            </button>
          );
        })}
        {/* Hint arrow: a thin gold arrow from the piece to the square it should go to */}
        {hint?.from && hint.from !== hint.to && (() => {
          const a = toCoord(hint.from), b = toCoord(hint.to);
          const x1 = a.c + 0.5, y1 = a.r + 0.5, x2 = b.c + 0.5, y2 = b.r + 0.5;
          const len = Math.hypot(x2 - x1, y2 - y1);
          const ux = (x2 - x1) / len, uy = (y2 - y1) / len;
          const sx = x1 + ux * 0.38, sy = y1 + uy * 0.38, ex = x2 - ux * 0.36, ey = y2 - uy * 0.36;
          return (
            <svg viewBox="0 0 8 8" className="absolute inset-0 w-full h-full pointer-events-none" aria-hidden="true">
              <defs>
                <marker id="basics-hint-head" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="4" markerHeight="4" orient="auto">
                  <path d="M0 0 L10 5 L0 10 Z" fill={HINT_GOLD} />
                </marker>
              </defs>
              <line x1={sx} y1={sy} x2={ex} y2={ey} stroke={HINT_GOLD} strokeWidth="0.1" strokeLinecap="round" opacity="0.9" markerEnd="url(#basics-hint-head)" />
            </svg>
          );
        })()}
      </div>

      {showTip && <p className="mx-4 mt-3 text-sm text-slate-400 text-center">
        {selected ? 'Tap a highlighted square to move.' : `Tap the ${PIECE_NAME[stage.pieceType].toLowerCase()} to see where it can go.`}
      </p>}

      {/* Actions above the tab bar */}
      <div ref={dockRef} className="native-dock fixed left-0 right-0 z-50 px-4 pt-3" style={{ bottom: 'calc(64px + var(--sab, 0px))', background: 'linear-gradient(to top, #0F172A 75%, rgba(15, 23, 42,0))' }}>
        <div className="flex items-center gap-2 pb-2">
          <div className="flex-1 px-4 py-2.5 rounded-2xl bg-slate-900 border border-slate-800">
            <p className="text-[11px] text-slate-500 leading-tight">Moves</p>
            <p className="font-bold text-white leading-tight">{moves} <span className="text-slate-500 font-normal">/ best {bestMoves(stage)}</span></p>
          </div>
          <button onClick={() => { haptics.selection(); setHint(findHint(stage, pos, collected)); }} disabled={!!done || !!failed} className="native-press px-4 py-3.5 rounded-2xl bg-slate-900 border border-slate-700 text-slate-100 font-semibold flex items-center gap-1.5 disabled:opacity-40">
            <Lightbulb className="w-4 h-4" style={{ color: HINT_GOLD }} /> Hint
          </button>
          <button onClick={() => { haptics.light(); resetStage(); }} className="native-press px-4 py-3.5 rounded-2xl bg-slate-900 border border-slate-700 text-slate-100 font-semibold flex items-center gap-1.5">
            <RotateCcw className="w-4 h-4" /> Reset
          </button>
        </div>
      </div>

      {/* Lesson complete */}
      <BottomSheet open={!!done} onClose={() => setDone(null)}>
        {done && (
          <div className="text-center">
            <div className="flex justify-center gap-1">
              {[1, 2, 3].map((n) => <Star key={n} className={`w-11 h-11 ${n <= done.stars ? 'fill-green-500 text-green-500' : 'text-slate-700'}`} />)}
            </div>
            <p className="mt-2 text-2xl font-extrabold text-white">{done.chapterDone ? 'Chess Basics complete!' : done.lessonDone ? `${topic.title}: lesson complete!` : 'Lesson complete!'}</p>
            {done.chapterDone && (
              <p className="mt-1 text-sm font-semibold text-amber-300">You finished every lesson in this chapter. Your next chapter is waiting on the Learn path.</p>
            )}
            {done.lessonDone && (
              // Bear's "lesson done" line (also shown as text: the clip may not be recorded yet, or voices are off).
              <div className="mt-3 flex items-start gap-2 text-left">
                <AnimalFace animal="bear" getLevel={getVoiceLevel} size={52} className="shrink-0" />
                <p className="flex-1 rounded-2xl rounded-tl-md bg-slate-800/80 border border-amber-400/30 px-3 py-2 text-sm text-slate-200 leading-snug">
                  {guideText(`basics-${topic.id}-done`)}
                </p>
              </div>
            )}
            <p className="mt-1 text-sm text-slate-400">
              {done.stars === 3 ? `Perfect: ${moves} move${moves === 1 ? '' : 's'}.` : `${moves} moves. The best is ${bestMoves(stage)}. Replay for 3 stars.`}
            </p>
            {user ? (
              <p className="mt-3 text-sm font-semibold text-emerald-300">
                {done.xp === null ? 'Saving XP…' : done.xp > 0 ? `+${done.xp} XP` : 'No new XP (you already had these stars).'}
              </p>
            ) : (
              <p className="mt-3 text-sm text-slate-500">Sign in to earn XP for your stars.</p>
            )}
            {done.lessonDone || (fromLearn && stageIdx === topic.stages.length - 1 && topicAllDone(progress)) ? (
              <button onClick={() => { haptics.light(); setDone(null); navigate('/learn'); }} className="native-press mt-5 w-full py-3.5 rounded-xl bg-green-500 text-slate-950 font-bold flex items-center justify-center gap-1">
                Back to Learn <ChevronRight className="w-4 h-4" />
              </button>
            ) : done.chapterDone ? (
              <button onClick={() => { haptics.light(); setDone(null); navigate('/learn'); }} className="native-press mt-5 w-full py-3.5 rounded-xl bg-green-500 text-slate-950 font-bold flex items-center justify-center gap-1">
                Continue <ChevronRight className="w-4 h-4" />
              </button>
            ) : (
              <button onClick={nextStage} className="native-press mt-5 w-full py-3.5 rounded-xl bg-green-500 text-slate-950 font-bold flex items-center justify-center gap-1">
                Next lesson <ChevronRight className="w-4 h-4" />
              </button>
            )}
            <button onClick={() => { haptics.light(); resetStage(); }} className="native-press mt-2 w-full py-3 rounded-xl text-slate-300 font-semibold">Replay</button>
          </div>
        )}
      </BottomSheet>

      {/* Lesson failed */}
      <BottomSheet open={!!failed} onClose={() => resetStage()}>
        <div className="text-center">
          <XCircle className="w-14 h-14 mx-auto text-rose-400" />
          <p className="mt-2 text-2xl font-extrabold text-white">Not this time</p>
          <p className="mt-1 text-sm text-slate-300">{failed}</p>
          <button onClick={() => { haptics.light(); resetStage(); }} className="native-press mt-5 w-full py-3.5 rounded-xl bg-green-500 text-slate-950 font-bold">Try again</button>
          <button onClick={() => { haptics.light(); navigate(fromLearn ? '/learn' : '/play-zone'); }} className="native-press mt-2 w-full py-3 rounded-xl text-slate-300 font-semibold">{fromLearn ? 'Back to Learn' : 'Back to games'}</button>
        </div>
      </BottomSheet>
    </div>
  );
}
