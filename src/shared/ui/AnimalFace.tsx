/**
 * Talking animal faces for the ChessMed app (Bunny, Fox, Bear, Eagle, Lion).
 * Drawn in SVG, no image files. Approved by the owner on 28 Nov 2026 (the "Talking Bunny" preview).
 *
 * <AnimalFace animal="bunny" getLevel={getVoiceLevel} size={120} />
 *  - getLevel(): 0..1, how loud the voice is right now (0 = silent). The mouth (Eagle: lower beak) opens with it.
 *  - The face also blinks, bobs its head and wiggles its ears (Lion: mane) on its own.
 *  - Animation runs in requestAnimationFrame and changes the SVG directly (no React re-render per frame).
 *  - Respects prefers-reduced-motion (no bobbing / wiggling; the mouth still moves).
 *  - motion: 'full' (default, as above), 'blink' (blinks only: used when a hat or glasses sit on the face) or
 *    'none' (a still picture, no animation loop: used for many small faces at once, e.g. the Learn path).
 *  - giggle: a ticklish laughing face (eyes squeezed shut ^ ^, big open laugh, pink cheeks). Used when a
 *    Learn-path buddy is tapped (AnimalBuddy.tsx).
 */
import React, { useEffect, useId, useRef } from 'react';
import type { BotAnimal } from '../voice/animalVoices';

type MouthCfg = { y0: number; w: number; wg: number; hg: number; teeth?: boolean };
/** Eye centres, laugh-mouth top and outline colour of each face (for the giggle face). */
const GIGGLE: Record<BotAnimal, { eyes: [number, number, number]; mouthY: number; ink: string }> = {
  bunny: { eyes: [74, 126, 140], mouthY: 171, ink: '#1B1530' },
  fox: { eyes: [74, 126, 136], mouthY: 178, ink: '#2A1E1A' },
  bear: { eyes: [72, 128, 134], mouthY: 183, ink: '#3A2618' },
  lion: { eyes: [76, 124, 140], mouthY: 183, ink: '#7A3F1E' },
  eagle: { eyes: [72, 128, 134], mouthY: 0, ink: '#1B1530' },
};

function GiggleFace({ animal }: { animal: BotAnimal }) {
  const { eyes: [xl, xr, y], mouthY: m, ink } = GIGGLE[animal];
  return (
    <g className="giggle">
      {[xl, xr].map((x) => (
        <ellipse key={`c${x}`} cx={x < 100 ? x - 16 : x + 16} cy={y + 24} rx="13" ry="8" fill="#F472B6" opacity=".5" />
      ))}
      {[xl, xr].map((x) => (
        <path key={x} d={`M${x - 11} ${y + 4} Q${x} ${y - 12} ${x + 11} ${y + 4}`} stroke={ink} strokeWidth="5.5" fill="none" strokeLinecap="round" />
      ))}
      {animal !== 'eagle' && (<>
        <path d={`M84 ${m} Q100 ${m + 3} 116 ${m} Q114 ${m + 22} 100 ${m + 24} Q86 ${m + 22} 84 ${m} Z`} fill="#5B1F33" stroke={ink} strokeWidth="3" strokeLinejoin="round" />
        <ellipse cx="100" cy={m + 17} rx="8" ry="5" fill="#F27A98" />
        {animal === 'bunny' && (<>
          <rect x="93.5" y={m + 1} width="6" height="6" rx="1.5" fill="#fff" />
          <rect x="100.5" y={m + 1} width="6" height="6" rx="1.5" fill="#fff" />
        </>)}
      </>)}
    </g>
  );
}

const MOUTH: Record<Exclude<BotAnimal, 'eagle'>, MouthCfg> = {
  bunny: { y0: 171, w: 12, wg: 7, hg: 22, teeth: true },
  fox: { y0: 178, w: 10, wg: 7, hg: 18 },
  bear: { y0: 183, w: 12, wg: 8, hg: 17 },
  lion: { y0: 183, w: 13, wg: 8, hg: 19 },
};

export default function AnimalFace({ animal, getLevel, size = 120, className, style, motion = 'full', giggle = false }: {
  animal: BotAnimal;
  getLevel?: () => number;
  size?: number;
  className?: string;
  style?: React.CSSProperties;
  motion?: 'full' | 'blink' | 'none';
  /** Show the ticklish laughing face. */
  giggle?: boolean;
}) {
  const ref = useRef<SVGSVGElement>(null);
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const clipId = `mc-${animal}-${uid}`;
  const gradId = `ck-${uid}`;
  const levelRef = useRef(getLevel);
  levelRef.current = getLevel;
  const giggleRef = useRef(giggle);
  giggleRef.current = giggle;
  // While giggling, the normal eyes and mouth are hidden and GiggleFace is drawn on top.
  const hideIfGiggle: React.CSSProperties | undefined = giggle ? { visibility: 'hidden' } : undefined;

  useEffect(() => {
    const svg = ref.current;
    if (!svg || motion === 'none') return;
    const q = <T extends Element = SVGElement>(sel: string) => svg.querySelector(sel) as T | null;
    const reduce = motion === 'blink' || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    let level = 0;
    let nextBlink = performance.now() + 1500 + Math.random() * 1500;
    let blinkUntil = 0;
    let raf = 0;

    const drawMouth = (m: MouthCfg, o: number) => {
      const y0 = m.y0, w = m.w + m.wg * o, h = 3 + m.hg * o;
      const d = `M${100 - w} ${y0} Q100 ${y0 - 4} ${100 + w} ${y0} Q${100 + w * 0.85} ${y0 + h} 100 ${y0 + h * 1.12} Q${100 - w * 0.85} ${y0 + h} ${100 - w} ${y0} Z`;
      q('.mouthPath')?.setAttribute('d', d);
      q('.clipP')?.setAttribute('d', d);
      q('.lip')?.setAttribute('d', `M${100 - w - 2} ${y0 + 1} Q${100 - w / 2} ${y0 + 5} 100 ${y0} Q${100 + w / 2} ${y0 + 5} ${100 + w + 2} ${y0 + 1}`);
      const t = q('.tongue');
      if (t) { t.setAttribute('cy', String(y0 + h * 0.95)); t.setAttribute('rx', String(w * 0.6)); t.setAttribute('ry', String(3 + h * 0.3)); }
      if (m.teeth) {
        const th = Math.min(7, 2 + h * 0.35);
        [q('.t1'), q('.t2')].forEach((r) => { r?.setAttribute('y', String(y0 - 1)); r?.setAttribute('height', String(th)); });
      }
    };

    const frame = (t: number) => {
      // The eagle laughs with an open beak.
      const target = giggleRef.current && animal === 'eagle' ? 0.7 : Math.max(0, Math.min(1, levelRef.current?.() ?? 0));
      level += (target - level) * (target > level ? 0.55 : 0.25); // open fast, close a bit slower
      const talking = level > 0.06;
      if (animal === 'eagle') {
        const lb = q<SVGElement>('.lowerBeak');
        if (lb) lb.style.transform = `translateY(${level * 13}px)`;
        q('.inner')?.setAttribute('ry', String(level * 11));
      } else {
        q('.mouthOpen')?.setAttribute('opacity', talking ? '1' : '0');
        q('.smile')?.setAttribute('opacity', talking ? '0' : '1');
        if (talking) drawMouth(MOUTH[animal], level);
      }
      if (!reduce) {
        const bob = talking ? Math.sin(t / 180) * 2.2 * level + Math.sin(t / 700) * 1.5 : Math.sin(t / 900) * 1.2;
        const head = q<SVGElement>('.head');
        if (head) head.style.transform = `rotate(${bob}deg) translateY(${-level * 3}px)`;
        const eL = q<SVGElement>('.earL'), eR = q<SVGElement>('.earR'), mane = q<SVGElement>('.mane');
        if (eL) eL.style.transform = `rotate(${-3 + Math.sin(t / 650) * 3 - level * 5}deg)`;
        if (eR) eR.style.transform = `rotate(${3 + Math.sin(t / 650 + 1) * 3 + level * 5}deg)`;
        if (mane) mane.style.transform = `scale(${1 + level * 0.04 + Math.sin(t / 800) * 0.01})`;
      }
      if (t > nextBlink) { blinkUntil = t + 130; nextBlink = t + 2200 + Math.random() * 3000; }
      const eyes = q<SVGElement>('.eyes');
      if (eyes) eyes.style.transform = t < blinkUntil ? 'scaleY(0.12)' : 'scaleY(1)';
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [animal, motion]);

  return (
    <svg ref={ref} viewBox="0 0 200 230" width={size} height={size * 1.15} className={className}
      style={{ overflow: 'visible', display: 'block', ...style }} aria-hidden="true" focusable="false">
      {animal === 'bunny' && (<>
      <defs><clipPath id={clipId}><path className="clipP" /></clipPath>
      <radialGradient id={gradId} cx="50%" cy="50%" r="50%"><stop offset="0" stopColor="#F7A1B8" stopOpacity=".75"/><stop offset="1" stopColor="#F7A1B8" stopOpacity="0"/></radialGradient></defs>
      <g className="head" style={{ transformOrigin: '100px 205px' }}>
      <g className="earL" style={{ transformOrigin: '78px 92px' }}><path d="M78 96 C58 70 52 22 66 8 C80 -4 94 30 92 88 Z" fill="#FBF7F2" stroke="#EADFD3" strokeWidth="2"/><path d="M79 86 C66 64 63 30 70 20 C78 12 86 38 85 82 Z" fill="#F7A1B8"/></g>
      <g className="earR" style={{ transformOrigin: '122px 92px' }}><path d="M122 96 C142 70 148 22 134 8 C120 -4 106 30 108 88 Z" fill="#FBF7F2" stroke="#EADFD3" strokeWidth="2"/><path d="M121 86 C134 64 137 30 130 20 C122 12 114 38 115 82 Z" fill="#F7A1B8"/></g>
      <ellipse cx="100" cy="148" rx="74" ry="66" fill="#FBF7F2" stroke="#EADFD3" strokeWidth="2"/>
      <ellipse cx="58" cy="166" rx="17" ry="11" fill={`url(#${gradId})`}/><ellipse cx="142" cy="166" rx="17" ry="11" fill={`url(#${gradId})`}/>
      <g className="eyes" style={{ transformOrigin: '100px 140px', ...hideIfGiggle }}><ellipse cx="74" cy="140" rx="12" ry="15" fill="#1B1530"/><ellipse cx="126" cy="140" rx="12" ry="15" fill="#1B1530"/><circle cx="78" cy="134" r="4.5" fill="#fff"/><circle cx="130" cy="134" r="4.5" fill="#fff"/><circle cx="71" cy="146" r="2" fill="#fff" opacity=".8"/><circle cx="123" cy="146" r="2" fill="#fff" opacity=".8"/></g>
      <path d="M93 156 Q100 152 107 156 Q104 163 100 164 Q96 163 93 156 Z" fill="#F7A1B8"/>
      <path className="smile" style={hideIfGiggle} d="M86 172 Q93 179 100 172 Q107 179 114 172" stroke="#1B1530" strokeWidth="3" fill="none" strokeLinecap="round"/>
      <g className="mouthOpen" opacity="0" style={hideIfGiggle}><path className="mouthPath" fill="#5B1F33"/><g clipPath={`url(#${clipId})`}><ellipse className="tongue" cx="100" cy="190" rx="10" ry="6" fill="#F27A98"/><rect className="t1" x="93.5" y="170" width="6" height="7" rx="1.5" fill="#fff"/><rect className="t2" x="100.5" y="170" width="6" height="7" rx="1.5" fill="#fff"/></g><path className="lip" stroke="#1B1530" strokeWidth="3" fill="none" strokeLinecap="round"/></g>
      {giggle && <GiggleFace animal={animal} />}
      </g>
      </>)}
      {animal === 'fox' && (<>
      <defs><clipPath id={clipId}><path className="clipP" /></clipPath></defs>
      <g className="head" style={{ transformOrigin: '100px 210px' }}>
      <g className="earL" style={{ transformOrigin: '66px 104px' }}><path d="M44 112 L50 34 L90 96 Z" fill="#EE8A3A" stroke="#C9652A" strokeWidth="2" strokeLinejoin="round"/><path d="M55 102 L56 56 L80 94 Z" fill="#FFF1E2"/><path d="M50 34 L48.2 57.4 Q55 59 62 52.6 Z" fill="#3B2A22"/></g>
      <g className="earR" style={{ transformOrigin: '134px 104px' }}><path d="M156 112 L150 34 L110 96 Z" fill="#EE8A3A" stroke="#C9652A" strokeWidth="2" strokeLinejoin="round"/><path d="M145 102 L144 56 L120 94 Z" fill="#FFF1E2"/><path d="M150 34 L151.8 57.4 Q145 59 138 52.6 Z" fill="#3B2A22"/></g>
      <path d="M28 128 Q30 96 66 94 Q100 86 134 94 Q170 96 172 128 Q176 168 138 196 Q118 210 100 212 Q82 210 62 196 Q24 168 28 128 Z" fill="#EE8A3A" stroke="#C9652A" strokeWidth="2"/>
      <path d="M34 146 Q56 150 74 164 Q88 174 100 166 Q112 174 126 164 Q144 150 166 146 Q160 182 132 200 Q116 210 100 211 Q84 210 68 200 Q40 182 34 146 Z" fill="#FFF4E6"/>
      <path d="M60 116 Q72 110 86 118" stroke="#8A4318" strokeWidth="3.5" fill="none" strokeLinecap="round"/><path d="M140 116 Q128 110 114 118" stroke="#8A4318" strokeWidth="3.5" fill="none" strokeLinecap="round"/>
      <g className="eyes" style={{ transformOrigin: '100px 136px', ...hideIfGiggle }}><ellipse cx="74" cy="136" rx="10" ry="13" fill="#1B1530"/><ellipse cx="126" cy="136" rx="10" ry="13" fill="#1B1530"/><circle cx="77.5" cy="131" r="3.8" fill="#fff"/><circle cx="129.5" cy="131" r="3.8" fill="#fff"/></g>
      <ellipse cx="100" cy="164" rx="9" ry="6.5" fill="#2A1E1A"/><ellipse cx="97" cy="162" rx="3" ry="1.6" fill="#fff" opacity=".5"/>
      <path className="smile" style={hideIfGiggle} d="M87 178 Q93.5 185 100 178 Q106.5 185 113 178" stroke="#2A1E1A" strokeWidth="3" fill="none" strokeLinecap="round"/>
      <g className="mouthOpen" opacity="0" style={hideIfGiggle}><path className="mouthPath" fill="#5B1F33"/><g clipPath={`url(#${clipId})`}><ellipse className="tongue" cx="100" cy="195" rx="9" ry="6" fill="#F27A98"/><path d="M90 177 L93.5 186 L97 177 Z" fill="#fff"/><path d="M103 177 L106.5 186 L110 177 Z" fill="#fff"/></g><path className="lip" stroke="#2A1E1A" strokeWidth="3" fill="none" strokeLinecap="round"/></g>
      {giggle && <GiggleFace animal={animal} />}
      </g>
      </>)}
      {animal === 'bear' && (<>
      <defs><clipPath id={clipId}><path className="clipP" /></clipPath></defs>
      <g className="head" style={{ transformOrigin: '100px 212px' }}>
      <g className="earL" style={{ transformOrigin: '50px 96px' }}><circle cx="50" cy="88" r="25" fill="#9C6B45" stroke="#7D5233" strokeWidth="2"/><circle cx="50" cy="88" r="13" fill="#D9A77C"/></g>
      <g className="earR" style={{ transformOrigin: '150px 96px' }}><circle cx="150" cy="88" r="25" fill="#9C6B45" stroke="#7D5233" strokeWidth="2"/><circle cx="150" cy="88" r="13" fill="#D9A77C"/></g>
      <ellipse cx="100" cy="146" rx="77" ry="68" fill="#9C6B45" stroke="#7D5233" strokeWidth="2"/>
      <ellipse cx="56" cy="160" rx="14" ry="9" fill="#C77B67" opacity=".45"/><ellipse cx="144" cy="160" rx="14" ry="9" fill="#C77B67" opacity=".45"/>
      <path d="M62 118 Q72 113 82 118" stroke="#5E3C24" strokeWidth="3.5" fill="none" strokeLinecap="round"/><path d="M138 118 Q128 113 118 118" stroke="#5E3C24" strokeWidth="3.5" fill="none" strokeLinecap="round"/>
      <g className="eyes" style={{ transformOrigin: '100px 134px', ...hideIfGiggle }}><circle cx="72" cy="134" r="9" fill="#1B1530"/><circle cx="128" cy="134" r="9" fill="#1B1530"/><circle cx="75" cy="130.5" r="3.2" fill="#fff"/><circle cx="131" cy="130.5" r="3.2" fill="#fff"/></g>
      <ellipse cx="100" cy="174" rx="39" ry="29" fill="#EAD2B2"/>
      <path d="M87 158 Q100 151 113 158 Q109 169 100 171 Q91 169 87 158 Z" fill="#3A2618"/><ellipse cx="96" cy="157" rx="4" ry="1.8" fill="#fff" opacity=".45"/>
      <path className="smile" style={hideIfGiggle} d="M87 183 Q93.5 190 100 183 Q106.5 190 113 183" stroke="#3A2618" strokeWidth="3" fill="none" strokeLinecap="round"/>
      <g className="mouthOpen" opacity="0" style={hideIfGiggle}><path className="mouthPath" fill="#5B1F33"/><g clipPath={`url(#${clipId})`}><ellipse className="tongue" cx="100" cy="198" rx="10" ry="6" fill="#F27A98"/></g><path className="lip" stroke="#3A2618" strokeWidth="3" fill="none" strokeLinecap="round"/></g>
      {giggle && <GiggleFace animal={animal} />}
      </g>
      </>)}
      {animal === 'eagle' && (<>
      <g className="head" style={{ transformOrigin: '100px 212px' }}>
      <path d="M30 200 Q66 174 100 180 Q134 174 170 200 L178 236 L22 236 Z" fill="#6B4226"/>
      <path d="M40 148 Q36 96 100 86 Q164 96 160 148 Q158 186 100 198 Q42 186 40 148 Z" fill="#FFFFFF" stroke="#DADDE3" strokeWidth="2"/>
      <g className="eyes" style={{ transformOrigin: '100px 134px', ...hideIfGiggle }}><circle cx="72" cy="134" r="11" fill="#F5C400"/><circle cx="128" cy="134" r="11" fill="#F5C400"/><circle cx="73" cy="135" r="6.5" fill="#1B1530"/><circle cx="127" cy="135" r="6.5" fill="#1B1530"/><circle cx="75.5" cy="132" r="2.4" fill="#fff"/><circle cx="129.5" cy="132" r="2.4" fill="#fff"/></g>
      <path d="M56 120 Q72 112 90 124" stroke="#8C96A3" strokeWidth="5" fill="none" strokeLinecap="round"/><path d="M144 120 Q128 112 110 124" stroke="#8C96A3" strokeWidth="5" fill="none" strokeLinecap="round"/>
      <ellipse className="inner" cx="100" cy="172" rx="15" ry={giggle && motion === 'none' ? 8 : 0} fill="#5B1F33"/>
      <path className="lowerBeak" style={{ transformOrigin: '100px 160px', transform: giggle && motion === 'none' ? 'translateY(9px)' : undefined }} d="M84 164 Q100 174 116 164 Q115 180 100 188 Q85 180 84 164 Z" fill="#E39A0C" stroke="#C07D00" strokeWidth="1.5"/>
      <path d="M77 148 Q100 135 123 148 Q125 161 111 168 Q104 172 100 181 Q96 172 89 168 Q75 161 77 148 Z" fill="#F5B21B" stroke="#C07D00" strokeWidth="1.5" strokeLinejoin="round"/>
      <ellipse cx="93" cy="149" rx="5" ry="2" fill="#fff" opacity=".45"/>
      {giggle && <GiggleFace animal={animal} />}
      </g>
      </>)}
      {animal === 'lion' && (<>
      <defs><clipPath id={clipId}><path className="clipP" /></clipPath></defs>
      <g className="head" style={{ transformOrigin: '100px 215px' }}>
      <g className="mane" style={{ transformOrigin: '100px 146px' }}><circle cx="100" cy="146" r="84" fill="#B85A1C"/><circle cx="170.0" cy="146.0" r="27" fill="#BE621F"/><circle cx="164.7" cy="171.3" r="27" fill="#D4772A"/><circle cx="149.5" cy="192.7" r="27" fill="#BE621F"/><circle cx="126.8" cy="207.0" r="27" fill="#D4772A"/><circle cx="100.0" cy="212.0" r="27" fill="#BE621F"/><circle cx="73.2" cy="207.0" r="27" fill="#D4772A"/><circle cx="50.5" cy="192.7" r="27" fill="#BE621F"/><circle cx="35.3" cy="171.3" r="27" fill="#D4772A"/><circle cx="30.0" cy="146.0" r="27" fill="#BE621F"/><circle cx="35.3" cy="120.7" r="27" fill="#D4772A"/><circle cx="50.5" cy="99.3" r="27" fill="#BE621F"/><circle cx="73.2" cy="85.0" r="27" fill="#D4772A"/><circle cx="100.0" cy="80.0" r="27" fill="#BE621F"/><circle cx="126.8" cy="85.0" r="27" fill="#D4772A"/><circle cx="149.5" cy="99.3" r="27" fill="#BE621F"/><circle cx="164.7" cy="120.7" r="27" fill="#D4772A"/></g>
      <g className="earL" style={{ transformOrigin: '58px 100px' }}><circle cx="58" cy="98" r="16" fill="#F4BC5E" stroke="#D9963E" strokeWidth="2"/><circle cx="58" cy="98" r="8" fill="#D9963E"/></g>
      <g className="earR" style={{ transformOrigin: '142px 100px' }}><circle cx="142" cy="98" r="16" fill="#F4BC5E" stroke="#D9963E" strokeWidth="2"/><circle cx="142" cy="98" r="8" fill="#D9963E"/></g>
      <ellipse cx="100" cy="150" rx="62" ry="58" fill="#F4BC5E" stroke="#D9963E" strokeWidth="2"/>
      <path d="M62 122 Q74 113 88 121" stroke="#8A4A1E" strokeWidth="4.5" fill="none" strokeLinecap="round"/><path d="M138 122 Q126 113 112 121" stroke="#8A4A1E" strokeWidth="4.5" fill="none" strokeLinecap="round"/>
      <g className="eyes" style={{ transformOrigin: '100px 140px', ...hideIfGiggle }}><ellipse cx="76" cy="140" rx="9" ry="11" fill="#1B1530"/><ellipse cx="124" cy="140" rx="9" ry="11" fill="#1B1530"/><circle cx="79" cy="136" r="3.4" fill="#fff"/><circle cx="127" cy="136" r="3.4" fill="#fff"/></g>
      <ellipse cx="88" cy="176" rx="18" ry="14" fill="#FDEBC8"/><ellipse cx="112" cy="176" rx="18" ry="14" fill="#FDEBC8"/><ellipse cx="100" cy="192" rx="13" ry="8" fill="#FDEBC8"/>
      <path d="M89 160 Q100 155 111 160 L100 172 Z" fill="#7A3F1E" stroke="#7A3F1E" strokeWidth="3" strokeLinejoin="round"/>
      <path className="smile" style={hideIfGiggle} d="M86 184 Q93 190 100 184 Q107 190 114 184" stroke="#7A3F1E" strokeWidth="3" fill="none" strokeLinecap="round"/>
      <g className="mouthOpen" opacity="0" style={hideIfGiggle}><path className="mouthPath" fill="#5B1F33"/><g clipPath={`url(#${clipId})`}><ellipse className="tongue" cx="100" cy="200" rx="11" ry="6" fill="#F27A98"/><path d="M88 183 L92 193 L96 183 Z" fill="#fff"/><path d="M104 183 L108 193 L112 183 Z" fill="#fff"/></g><path className="lip" stroke="#7A3F1E" strokeWidth="3" fill="none" strokeLinecap="round"/></g>
      {giggle && <GiggleFace animal={animal} />}
      </g>
      </>)}
    </svg>
  );
}
