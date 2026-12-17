/**
 * App-only: a full-body animal teacher standing beside the Learn path (LearnScreen.tsx), like Duolingo's characters.
 * SVG only (no image files). The head is the real AnimalFace; this adds the body, legs, arms, tail, an outfit
 * (`attire`) and a pose with a prop (`pose`). Drawing ported from Claude outputs/learn-path/learn-path-mockup.html.
 *
 * The outfit is drawn in layers: behind the body (capes), on the body (ties, armour, belts) and on the head
 * (hats, glasses), so the same animal can wear a different outfit in another lesson.
 * Idle animation is CSS (native.css: .buddy-*): breathing bob, the raised arm/prop sways, the face blinks.
 * All of it stops with prefers-reduced-motion. Tapping tickles the character: it hops and wiggles, laughs
 * (AnimalFace giggle face) and says "hee hee!" for about a second (light haptic, no sound).
 */
import React, { useEffect, useId, useRef, useState } from 'react';
import AnimalFace from './AnimalFace';
import type { BotAnimal } from '../voice/animalVoices';
import { haptics } from '../../lib/haptics';

export type BuddyAttire = 'professor' | 'king' | 'guard' | 'detective' | 'knight' | 'none';
export type BuddyPose = 'book' | 'scepter' | 'shield' | 'magnify' | 'flag' | 'wave';

/** Body colour, belly colour, darker shade (feet, outlines): matched to AnimalFace's artwork. */
const COL: Record<BotAnimal, [string, string, string]> = {
  bear: ['#9C6B45', '#EAD2B2', '#7D5233'],
  lion: ['#F4BC5E', '#FDEBC8', '#D9963E'],
  fox: ['#EE8A3A', '#FFF4E6', '#C9652A'],
  bunny: ['#FBF7F2', '#FDE7EF', '#EADFD3'],
  eagle: ['#6B4226', '#FFFFFF', '#4A2C18'],
};

/** Where the eyes land in this drawing's coordinates (AnimalFace at 0.45 scale, moved by HEAD_X/HEAD_Y). */
const EYES: Record<BotAnimal, [[number, number], [number, number]]> = {
  bear: [[47.4, 52.3], [72.6, 52.3]],
  lion: [[49.2, 55], [70.8, 55]],
  fox: [[48.3, 53.2], [71.7, 53.2]],
  bunny: [[48.3, 55], [71.7, 55]],
  eagle: [[47.4, 52.3], [72.6, 52.3]],
};
const HEAD_X = 15;
const HEAD_Y = -8;
const HEAD_SIZE = 90; // AnimalFace width; its 200-unit viewBox -> 0.45 scale

/** Moves the head-layer pieces (hats) so they sit on each animal's real head. */
const GIGGLE_MS = 1100;
const GIGGLE_WORDS = ['hee hee!', 'hehe!', 'haha!', 'tickles!'];

const HAT_DY: Partial<Record<BuddyAttire, number>> = { professor: 6, king: 6, detective: 2, knight: -4 };

function Arm({ x1, y1, x2, y2, sleeve, fur, dark }: { x1: number; y1: number; x2: number; y2: number; sleeve: string; fur: string; dark: string }) {
  return (
    <>
      <path d={`M${x1} ${y1} L${x2} ${y2}`} stroke={sleeve} strokeWidth="15" strokeLinecap="round" />
      <circle cx={x2} cy={y2} r="8.5" fill={fur} />
      <circle cx={x2} cy={y2} r="8.5" fill="none" stroke={dark} strokeWidth="1.5" opacity=".5" />
    </>
  );
}

export default function AnimalBuddy({ animal, attire = 'none', pose = 'wave', width = 105, className, style }: {
  animal: BotAnimal;
  attire?: BuddyAttire;
  pose?: BuddyPose;
  /** Drawn width in px (height is about 1.4x). */
  width?: number;
  className?: string;
  style?: React.CSSProperties;
  key?: React.Key;
}) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const checkId = `bd-check-${uid}`;
  const [hop, setHop] = useState(0);
  const [giggling, setGiggling] = useState(false);
  const giggleTimer = useRef<ReturnType<typeof setTimeout>>();
  useEffect(() => () => clearTimeout(giggleTimer.current), []);
  const [fur, belly, dark] = COL[animal];
  const sleeve = attire === 'guard' ? '#111827' : attire === 'detective' ? '#a16207' : fur;
  const feet = attire === 'guard' ? '#111827' : attire === 'knight' ? '#94a3b8' : dark;
  const [eL, eR] = EYES[animal];
  const arm = (x1: number, y1: number, x2: number, y2: number) => <Arm x1={x1} y1={y1} x2={x2} y2={y2} sleeve={sleeve} fur={fur} dark={dark} />;
  // Hats/glasses sit on the face, so the head only blinks (no head bob that would slide under them).
  // With reduced motion the face is a still picture (no blinking either).
  const reduce = typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const faceMotion = reduce ? 'none' : attire === 'none' ? 'full' : 'blink';

  // ---- behind the body: tails, capes ----
  const back = (
    <>
      {animal === 'fox' && (<>
        <path d="M84 140 Q122 128 112 92 Q104 112 84 120 Z" fill={fur} />
        <path d="M112 92 Q118 104 110 114 Q104 104 112 92Z" fill="#FFF4E6" />
      </>)}
      {animal === 'lion' && (<>
        <path d="M86 142 Q116 146 112 118" stroke={fur} strokeWidth="5" fill="none" strokeLinecap="round" />
        <circle cx="112" cy="114" r="7" fill="#B85A1C" />
      </>)}
      {animal === 'bunny' && <circle cx="86" cy="140" r="9" fill="#fff" />}
      {attire === 'king' && (<>
        <path d="M34 92 Q14 140 22 166 L98 166 Q106 140 86 92 Z" fill="#b91c1c" />
        <path d="M34 92 Q14 140 22 166 L30 166 Q24 138 40 94 Z" fill="#7f1d1d" />
      </>)}
    </>
  );

  // ---- on the body ----
  const onBody = (
    <>
      {attire === 'king' && (<>
        <rect x="31" y="124" width="58" height="7" rx="3" fill="#fbbf24" />
        <circle cx="60" cy="127.5" r="5" fill="#ef4444" stroke="#fbbf24" strokeWidth="2" />
      </>)}
      {attire === 'professor' && (<>
        <path d="M60 94 L48 88 L48 100 Z M60 94 L72 88 L72 100 Z" fill="#dc2626" />
        <circle cx="60" cy="94" r="3.5" fill="#991b1b" />
      </>)}
      {attire === 'guard' && (<>
        <path d="M31 106 Q32 90 50 87 L57 150 L38 148 Q28 128 31 106Z" fill="#111827" stroke="#475569" strokeWidth="1.5" />
        <path d="M89 106 Q88 90 70 87 L63 150 L82 148 Q92 128 89 106Z" fill="#111827" stroke="#475569" strokeWidth="1.5" />
        <path d="M50 87 L60 104 L70 87 Z" fill="#f8fafc" />
        <path d="M60 100 L56 108 L60 132 L64 108 Z" fill="#0f172a" />
      </>)}
      {attire === 'detective' && (<>
        <path d="M26 104 Q60 82 94 104 L98 126 Q60 112 22 126 Z" fill="#a16207" />
        <path d="M26 104 Q60 82 94 104" stroke="#854d0e" strokeWidth="3" fill="none" />
        {[30, 44, 58, 72, 86].map((x) => <path key={x} d={`M${x} 104 v14`} stroke="#854d0e" strokeWidth="2" opacity=".5" />)}
      </>)}
      {attire === 'knight' && (<>
        <path d="M38 100 Q60 90 82 100 L80 132 Q60 144 40 132 Z" fill="#e2e8f0" stroke="#94a3b8" strokeWidth="2" />
        <path d="M60 98 V138" stroke="#94a3b8" strokeWidth="2" />
        <path d="M52 110 h16 M60 104 v14" stroke="#ef4444" strokeWidth="3" strokeLinecap="round" />
      </>)}
    </>
  );

  // ---- on the face (glasses) and the head (hats, collar) ----
  const onFace = (
    <>
      {attire === 'professor' && (<>
        {[eL, eR].map(([x, y]) => <circle key={x} cx={x} cy={y} r="8" fill="rgba(255,255,255,.15)" stroke="#111827" strokeWidth="2.6" />)}
        <path d={`M${eL[0] + 8} ${eL[1]} H${eR[0] - 8}`} stroke="#111827" strokeWidth="2.6" />
      </>)}
      {attire === 'guard' && (<>
        {[eL, eR].map(([x, y]) => <rect key={x} x={x - 10} y={y - 6} width="20" height="12" rx="5" fill="#0b0f19" />)}
        <path d={`M${eL[0] + 10} ${eL[1] - 2} H${eR[0] - 10}`} stroke="#0b0f19" strokeWidth="3" />
        {[eL, eR].map(([x, y]) => <path key={x} d={`M${x - 6} ${y - 3} l4 0`} stroke="#64748b" strokeWidth="1.6" strokeLinecap="round" />)}
        {/* earpiece with a curly wire */}
        <path d="M93 52 q4 4 0 8 q-4 4 0 8 q4 4 0 8 q-4 4 0 10" stroke="#cbd5e1" strokeWidth="2" fill="none" />
        <circle cx="92" cy="50" r="3" fill="#cbd5e1" />
      </>)}
      {attire === 'king' && (<>
        {/* white fur collar with black spots */}
        <ellipse cx="60" cy="96" rx="31" ry="9" fill="#f8fafc" />
        {[36, 46, 56, 66, 76, 84].map((x, k) => <path key={x} d={`M${x} ${95 + (k % 2) * 3} v4`} stroke="#111827" strokeWidth="2.4" strokeLinecap="round" />)}
      </>)}
      <g transform={`translate(0 ${HAT_DY[attire] ?? 0})`}>
        {attire === 'king' && (<>
          <path d="M36 4 L45 18 L60 -2 L75 18 L84 4 L82 26 L38 26 Z" fill="#fbbf24" stroke="#b45309" strokeWidth="2" strokeLinejoin="round" />
          <rect x="38" y="22" width="44" height="6" rx="2" fill="#f59e0b" stroke="#b45309" strokeWidth="1.5" />
          <circle cx="60" cy="13" r="3.4" fill="#ef4444" /><circle cx="46" cy="25" r="2" fill="#22c55e" /><circle cx="74" cy="25" r="2" fill="#3b82f6" />
        </>)}
        {attire === 'professor' && (<>
          <rect x="44" y="12" width="32" height="12" rx="3" fill="#111827" />
          <path d="M26 14 L60 2 L94 14 L60 26 Z" fill="#1f2937" stroke="#111827" strokeWidth="1.5" />
          <circle cx="60" cy="14" r="2.5" fill="#fbbf24" />
          <path d="M60 14 Q82 16 86 20 L86 36" stroke="#fbbf24" strokeWidth="2.4" fill="none" />
          <path d="M83 34 h6 l-1 8 h-4z" fill="#fbbf24" />
        </>)}
        {attire === 'detective' && (<>
          <path d="M30 34 Q30 6 60 6 Q90 6 90 34 Z" fill="#a16207" />
          <path d="M30 34 Q30 6 60 6 Q90 6 90 34" fill={`url(#${checkId})`} />
          <path d="M24 34 Q60 42 96 34 L92 30 Q60 36 28 30 Z" fill="#854d0e" />
          <path d="M52 8 Q60 0 68 8" stroke="#854d0e" strokeWidth="3" fill="none" />
          <circle cx="60" cy="6" r="3" fill="#854d0e" />
        </>)}
        {attire === 'knight' && (<>
          <path d="M32 49 Q32 26 60 26 Q88 26 88 49 L88 51 L32 51 Z" fill="#cbd5e1" stroke="#64748b" strokeWidth="2" />
          <path d="M33 48 H87" stroke="#94a3b8" strokeWidth="4" />
          <path d="M60 26 V47" stroke="#94a3b8" strokeWidth="2.5" />
          <path d="M60 26 Q50 4 66 -2 Q62 10 74 10 Q64 18 60 26Z" fill="#ef4444" />
        </>)}
      </g>
    </>
  );

  // ---- pose: `still` arm(s) + the `raised` arm with its prop (that part sways) ----
  let still: React.ReactNode = null;
  let raised: React.ReactNode = null;
  let shoulder = '84px 108px';
  if (pose === 'book') {
    shoulder = '60px 110px';
    raised = (<>
      {arm(36, 108, 44, 124)}{arm(84, 108, 76, 124)}
      <g transform="translate(60 128) rotate(-4)">
        <rect x="-26" y="-16" width="52" height="32" rx="3" fill="#2563eb" />
        <rect x="-23" y="-13" width="22" height="26" rx="2" fill="#f8fafc" />
        <rect x="1" y="-13" width="22" height="26" rx="2" fill="#f8fafc" />
        <path d="M-19 -6h14M-19 0h14M-19 6h10M5 -6h14M5 0h14M5 6h10" stroke="#94a3b8" strokeWidth="2" />
      </g>
      <circle cx="36" cy="130" r="8.5" fill={fur} /><circle cx="84" cy="130" r="8.5" fill={fur} />
    </>);
  } else if (pose === 'scepter') {
    shoulder = '84px 106px';
    still = arm(36, 110, 34, 136);
    raised = (<>
      <path d="M98 112 L114 40" stroke="#fbbf24" strokeWidth="5" strokeLinecap="round" />
      <circle cx="115" cy="36" r="7" fill="#fbbf24" stroke="#b45309" strokeWidth="2" />
      <path d="M115 22 v8 M111 26 h8" stroke="#b45309" strokeWidth="2.4" strokeLinecap="round" />
      {arm(84, 106, 102, 88)}
    </>);
  } else if (pose === 'shield') {
    shoulder = '36px 110px';
    still = arm(84, 110, 92, 134);
    raised = (<>
      {arm(36, 110, 40, 128)}
      <g transform="translate(40 128)">
        <path d="M0 -24 L22 -16 L20 6 Q14 20 0 26 Q-14 20 -20 6 L-22 -16 Z" fill="#0ea5e9" stroke="#e0f2fe" strokeWidth="3" />
        <path d="M0 -12 V12 M-10 0 H10" stroke="#fff" strokeWidth="5" strokeLinecap="round" />
      </g>
    </>);
  } else if (pose === 'magnify') {
    shoulder = '84px 108px';
    still = arm(36, 110, 36, 134);
    raised = (<>
      {arm(84, 108, 100, 86)}
      <g transform="translate(104 74)">
        <path d="M-6 12 L-14 26" stroke="#78350f" strokeWidth="6" strokeLinecap="round" />
        <circle cx="0" cy="0" r="14" fill="rgba(186,230,253,.45)" stroke="#475569" strokeWidth="5" />
      </g>
    </>);
  } else if (pose === 'flag') {
    shoulder = '84px 108px';
    still = arm(36, 110, 34, 134);
    raised = (<>
      {arm(84, 108, 96, 92)}
      <path d="M98 104 V36" stroke="#78350f" strokeWidth="4" strokeLinecap="round" />
      <path d="M98 38 Q112 32 124 40 Q112 46 124 56 Q110 50 98 56 Z" fill="#22c55e" />
    </>);
  } else {
    still = arm(36, 110, 34, 134);
    raised = arm(84, 108, 100, 88);
  }

  const onTap = () => {
    haptics.light();
    setHop((h) => h + 1);
    setGiggling(true);
    clearTimeout(giggleTimer.current);
    giggleTimer.current = setTimeout(() => setGiggling(false), GIGGLE_MS);
  };

  return (
    <div
      className={`buddy ${className || ''}`}
      style={{ width, height: width * (182 / 130), ...style }}
      onClick={onTap}
      aria-hidden="true"
    >
      {/* Keys differ from the bubble's: two siblings sharing a key made React leave old copies on screen. */}
      <div key={`body-${hop}`} className={hop ? 'buddy-hop' : undefined} style={{ width: '100%', height: '100%' }}>
        <svg viewBox="0 -8 130 182" width="100%" height="100%" style={{ overflow: 'visible', display: 'block' }} focusable="false">
          <defs>
            <pattern id={checkId} width="6" height="6" patternUnits="userSpaceOnUse">
              <path d="M0 0h3v3H0zM3 3h3v3H3z" fill="#854d0e" opacity=".55" />
            </pattern>
          </defs>
          <ellipse cx="60" cy="168" rx="34" ry="6" fill="rgba(0,0,0,.35)" />
          <g className="buddy-breathe" style={{ transformOrigin: '60px 168px' }}>
            {back}
            <rect x="40" y="140" width="16" height="26" rx="8" fill={fur} />
            <rect x="64" y="140" width="16" height="26" rx="8" fill={fur} />
            <ellipse cx="48" cy="165" rx="11" ry="5" fill={feet} />
            <ellipse cx="72" cy="165" rx="11" ry="5" fill={feet} />
            <ellipse cx="60" cy="118" rx="30" ry="32" fill={fur} />
            <ellipse cx="60" cy="124" rx="18" ry="21" fill={belly} />
            {onBody}
            <g transform={`translate(${HEAD_X} ${HEAD_Y})`}>
              <AnimalFace animal={animal} size={HEAD_SIZE} motion={faceMotion} giggle={giggling} />
            </g>
            {onFace}
            {still}
            <g className="buddy-sway" style={{ transformOrigin: shoulder }}>{raised}</g>
          </g>
        </svg>
      </div>
      {giggling && (
        <span key={`word-${hop}`} className="buddy-giggle-word">{GIGGLE_WORDS[hop % GIGGLE_WORDS.length]}</span>
      )}
    </div>
  );
}
