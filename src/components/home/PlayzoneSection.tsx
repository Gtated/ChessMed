import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { usePlayAuth } from '../../context/PlayAuthContext';

const GOOGLE_PLAY_URL =
  'https://play.google.com/store/apps/details?id=com.chessmed.twa';

interface PlayzoneGame {
  title: string;
  badge: string;
  line: string;
  href: string;
  external?: boolean;
  color: string;
  shadowColor: string;
  icon: React.ReactNode;
}

const PLAYZONE_GAMES: PlayzoneGame[] = [
  {
    title: 'Play the bots',
    badge: 'BOTS',
    line: 'Challenge friendly bots from beginner to master.',
    href: '/play',
    color: '#22c55e',
    shadowColor: '#15803d',
    icon: (
      <>
        <rect x="4" y="7" width="16" height="12" rx="3" />
        <path d="M12 3v4" />
        <circle cx="12" cy="3" r="1" />
        <circle cx="9.5" cy="12.5" r="1.1" />
        <circle cx="14.5" cy="12.5" r="1.1" />
        <path d="M9.5 16h5" />
      </>
    ),
  },
  {
    title: 'Puzzles',
    badge: 'XP',
    line: 'Find winning moves and sharpen your board vision.',
    href: '/play-zone/puzzles',
    color: '#fbbf24',
    shadowColor: '#b45309',
    icon: (
      <path d="M14 5a2 2 0 1 0-4 0H6v4a2 2 0 1 1 0 4v5h5a2 2 0 1 0 4 0h4v-4a2 2 0 1 0 0-4V5h-5z" />
    ),
  },
  {
    title: 'Puzzle Storm',
    badge: 'FAST',
    line: 'Race the clock and chain tactical streaks fast.',
    href: '/play-zone/storm',
    color: '#f97316',
    shadowColor: '#c2410c',
    icon: <path d="M13 2L4.5 13.5H12L11 22L19.5 10.5H12L13 2z" />,
  },
  {
    title: 'Coin Rush',
    badge: 'ARCADE',
    line: 'Move your pieces fast to collect coins before time runs out.',
    href: '/play-zone/coin-rush',
    color: '#eab308',
    shadowColor: '#a16207',
    icon: (
      <>
        <circle cx="12" cy="12" r="8.5" />
        <path d="M12 7.5v9" />
        <path d="M14.5 9.5c0-1-1.1-1.7-2.5-1.7s-2.5.7-2.5 1.7c0 2 5 1.5 5 3.6 0 1.1-1.1 1.9-2.5 1.9s-2.5-.8-2.5-1.9" />
      </>
    ),
  },
  {
    title: 'Square Sprint',
    badge: 'FAST',
    line: 'Tap board coordinates at top speed to master every square.',
    href: GOOGLE_PLAY_URL,
    external: true,
    color: '#38bdf8',
    shadowColor: '#0284c7',
    icon: (
      <>
        <rect x="4" y="4" width="16" height="16" rx="2" />
        <path d="M4 10h16M4 14h16M10 4v16M14 4v16" />
      </>
    ),
  },
  {
    title: 'Guess the Player',
    badge: 'DAILY',
    line: 'Identify famous chess champions from visual clues.',
    href: '/play-zone/guess-player',
    color: '#a78bfa',
    shadowColor: '#6d28d9',
    icon: (
      <>
        <circle cx="12" cy="8.5" r="3.5" />
        <path d="M5.5 19.5c.8-3.2 3.3-5 6.5-5s5.7 1.8 6.5 5" />
        <path d="M8.5 4.5l1.5-1.5 2 1.2 2-1.2 1.5 1.5" />
      </>
    ),
  },
  {
    title: 'Chess Trivia',
    badge: 'QUIZ',
    line: 'Test your knowledge of chess history, rules and champions.',
    href: '/play-zone/trivia',
    color: '#ec4899',
    shadowColor: '#9d174d',
    icon: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="M9.5 9.2a2.6 2.6 0 0 1 5 .8c0 1.8-2.5 2.1-2.5 3.8" />
        <circle cx="12" cy="17.2" r="0.6" />
      </>
    ),
  },
  {
    title: 'Daily Quiz',
    badge: 'DAILY',
    line: 'Solve a fresh chess question every day for bonus XP.',
    href: '/play-zone/quiz',
    color: '#14b8a6',
    shadowColor: '#0f766e',
    icon: (
      <>
        <rect x="4" y="5" width="16" height="15" rx="2.5" />
        <path d="M8 3v4M16 3v4M4 9.5h16" />
        <path d="M9.2 14.5l2 2 3.8-4" />
      </>
    ),
  },
];

// Drifting background chess-piece outlines scattered along the edges at 15% opacity
type PieceKind = 'knight' | 'queen' | 'rook' | 'bishop' | 'pawn';

const FLOATING_PIECES: Array<{
  kind: PieceKind;
  color: string;
  className: string;
  duration: string;
  delay: string;
  rot: string;
  size: number;
}> = [
  { kind: 'knight', color: '#22c55e', className: 'top-8 left-3 sm:left-6', duration: '7s', delay: '0s', rot: '-10deg', size: 46 },
  { kind: 'queen', color: '#fbbf24', className: 'top-16 right-4 sm:right-8', duration: '8.5s', delay: '1.2s', rot: '12deg', size: 48 },
  { kind: 'rook', color: '#f97316', className: 'top-[42%] left-2 sm:left-5', duration: '9.2s', delay: '2.4s', rot: '-8deg', size: 42 },
  { kind: 'bishop', color: '#38bdf8', className: 'top-[48%] right-3 sm:right-6', duration: '6.8s', delay: '0.7s', rot: '9deg', size: 44 },
  { kind: 'pawn', color: '#a78bfa', className: 'bottom-28 left-4 sm:left-10', duration: '7.8s', delay: '1.8s', rot: '-14deg', size: 40 },
  { kind: 'knight', color: '#ec4899', className: 'bottom-16 right-6 sm:right-12', duration: '9.6s', delay: '3.1s', rot: '11deg', size: 44 },
  { kind: 'rook', color: '#14b8a6', className: 'top-[76%] left-3 sm:left-8 hidden md:block', duration: '6.4s', delay: '2.1s', rot: '7deg', size: 40 },
];

function ChessPieceOutline({ kind, color, size }: { kind: PieceKind; color: string; size: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {kind === 'rook' && (
        <>
          <path d="M6 4h3v2h2V4h2v2h2V4h3v4l-2 2v7l2 2v1H6v-1l2-2v-7L6 8V4z" />
          <path d="M5 20h14" />
        </>
      )}
      {kind === 'queen' && (
        <>
          <path d="M4 9l3.5 5L12 6l4.5 8L20 9l-2 9H6L4 9z" />
          <circle cx="4" cy="7.5" r="1" />
          <circle cx="12" cy="4.5" r="1" />
          <circle cx="20" cy="7.5" r="1" />
          <path d="M5 20h14" />
        </>
      )}
      {kind === 'knight' && (
        <>
          <path d="M17 19H7l1-3c-1.5-1.5-2-3.5-1.2-5.8L9 6l2-2 1 2c2.8.5 5 2.8 5 6.2 0 1.8-.8 3.6-2 4.8l2 2z" />
          <circle cx="10.5" cy="9" r="0.6" />
          <path d="M5 20h14" />
        </>
      )}
      {kind === 'bishop' && (
        <>
          <circle cx="12" cy="4.5" r="1.2" />
          <path d="M12 6c-3 2-4.5 4.5-4.5 7 0 1.8 1 3 2.5 3.5L8 19h8l-2-2.5c1.5-.5 2.5-1.7 2.5-3.5 0-2.5-1.5-5-4.5-7z" />
          <path d="M10.5 11.5l3-3" />
          <path d="M6 20h12" />
        </>
      )}
      {kind === 'pawn' && (
        <>
          <circle cx="12" cy="7.5" r="3" />
          <path d="M9 11.5h6l-1.2 4.5 2.2 3H8l2.2-3L9 11.5z" />
          <path d="M6 20h12" />
        </>
      )}
    </svg>
  );
}

function SparkleStar({
  sx,
  sy,
  delay,
  size = 12,
  className,
}: {
  sx: string;
  sy: string;
  delay: string;
  size?: number;
  className: string;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      fill="#ffffff"
      className={`playzone-sparkle ${className}`}
      style={
        {
          '--sx': sx,
          '--sy': sy,
          animationDelay: delay,
        } as React.CSSProperties
      }
      aria-hidden="true"
    >
      <path d="M8 0l2.1 5.9L16 8l-5.9 2.1L8 16l-2.1-5.9L0 8l5.9-2.1L8 0z" />
    </svg>
  );
}

function getUtcDayOfYear(date: Date): number {
  const utcToday = Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
  const utcStart = Date.UTC(date.getUTCFullYear(), 0, 0);
  return Math.floor((utcToday - utcStart) / (1000 * 60 * 60 * 24));
}

export default function PlayzoneSection() {
  const { user, userProfile } = usePlayAuth();

  const { featuredGame, otherGames } = useMemo(() => {
    const idx = getUtcDayOfYear(new Date()) % PLAYZONE_GAMES.length;
    return {
      featuredGame: PLAYZONE_GAMES[idx],
      otherGames: PLAYZONE_GAMES.filter((_, i) => i !== idx),
    };
  }, []);

  const isSignedIn = Boolean(userProfile && user && !user.isAnonymous);
  const rawName = (userProfile?.fullName || userProfile?.username || user?.displayName || '').trim();
  const firstName = rawName ? rawName.split(/\s+/)[0] : '';
  const hasRealProgress =
    isSignedIn &&
    Boolean(firstName) &&
    (typeof userProfile?.points === 'number' || typeof userProfile?.streak === 'number');
  const displayStreak = typeof userProfile?.streak === 'number' ? userProfile.streak : 0;
  const displayXp = typeof userProfile?.points === 'number' ? userProfile.points : 0;

  const featuredCardBody = (
    <div className="relative h-full flex flex-col justify-between gap-6">
      {/* Top row: TODAY'S CHALLENGE sticker + category badge */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="inline-block -rotate-4 bg-white text-[#0b1220] border-2 border-[#0b1220] px-3.5 py-1 rounded-[10px] font-game text-xs sm:text-sm tracking-wide shadow-[0_3px_0_#0b1220]">
          TODAY&apos;S CHALLENGE
        </span>

        <span className="inline-block rotate-[6deg] bg-white text-[#0b1220] border-2 border-[#0b1220] px-3 py-0.5 rounded-[10px] font-game text-xs tracking-wider shadow-[0_2px_0_#0b1220]">
          {featuredGame.badge}
        </span>
      </div>

      {/* Main featured row: 96px bouncing icon in white circle + 40px title & description */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center gap-5 sm:gap-7">
        <div className="w-32 h-32 rounded-full bg-white border-[3px] border-[#0b1220] flex items-center justify-center shrink-0 shadow-[0_5px_0_rgba(11,18,32,0.28)]">
          <svg
            width="96"
            height="96"
            viewBox="0 0 24 24"
            fill="none"
            stroke="#0b1220"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="playzone-featured-icon"
            aria-hidden="true"
          >
            {featuredGame.icon}
          </svg>
        </div>

        <div className="min-w-0">
          <h3 className="font-game text-[34px] sm:text-[40px] leading-[1.02] text-[#0b1220] tracking-tight mb-2.5">
            {featuredGame.title}
          </h3>
          <p className="text-base sm:text-lg font-semibold text-[#0b1220] leading-snug max-w-md">
            {featuredGame.line}
          </p>
        </div>
      </div>

      {/* Big dark 3D game button */}
      <div className="pt-1">
        <span className="game-btn game-btn-dark px-7 py-3.5 text-sm sm:text-base text-white bg-[#0b1220] border-2 border-[#0b1220] shadow-[0_5px_0_#020617]">
          PLAY NOW →
        </span>
      </div>
    </div>
  );

  return (
    <section
      id="play"
      className="relative overflow-hidden bg-[#0f172a] border-y border-[#1e293b] py-16 sm:py-20"
    >
      {/* Faint chessboard inline SVG pattern (white at 3% opacity, no gradients) */}
      <svg
        className="pointer-events-none absolute inset-0 w-full h-full"
        aria-hidden="true"
      >
        <defs>
          <pattern
            id="playzone-chessboard-pattern"
            width="96"
            height="96"
            patternUnits="userSpaceOnUse"
          >
            <rect x="0" y="0" width="48" height="48" fill="#ffffff" fillOpacity="0.03" />
            <rect x="48" y="48" width="48" height="48" fill="#ffffff" fillOpacity="0.03" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#playzone-chessboard-pattern)" />
      </svg>

      {/* Scattered drifting chess-piece outlines at 15% opacity */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        {FLOATING_PIECES.map((piece, idx) => (
          <div
            key={`${piece.kind}-${idx}`}
            className={`playzone-drift-piece absolute opacity-15 ${piece.className}`}
            style={
              {
                animationDuration: piece.duration,
                animationDelay: piece.delay,
                '--drift-rot': piece.rot,
              } as React.CSSProperties
            }
          >
            <ChessPieceOutline kind={piece.kind} color={piece.color} size={piece.size} />
          </div>
        ))}
      </div>

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Heading + tilted gold lightning sticker */}
        <div className="mb-8">
          <span className="inline-block text-xs font-extrabold uppercase tracking-[0.18em] text-[#22c55e] mb-2">
            PLAYZONE
          </span>
          <div className="flex flex-wrap items-center gap-3 sm:gap-4">
            <h2 className="font-game text-3xl sm:text-4xl lg:text-5xl text-white tracking-tight">
              PICK A GAME. EARN XP.
            </h2>
            <span
              className="inline-flex items-center justify-center w-11 h-11 sm:w-12 sm:h-12 rounded-[14px] bg-[#fbbf24] border-2 border-[#0b1220] shadow-[0_4px_0_#b45309] rotate-[8deg] shrink-0"
              aria-hidden="true"
            >
              <svg
                width="24"
                height="24"
                viewBox="0 0 24 24"
                fill="#0b1220"
                stroke="#0b1220"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M13 2L4.5 13.5H12L11 22L19.5 10.5H12L13 2z" />
              </svg>
            </span>
          </div>
        </div>

        {/* Personal touch strip (signed-in users with real XP or streak data only) */}
        {hasRealProgress && (
          <div className="mb-8 bg-[#0b1220] border-2 border-[#1e293b] rounded-[16px] px-4 sm:px-5 py-3.5 text-sm sm:text-base font-bold text-[#e2e8f0] leading-snug">
            Hi {firstName}! 🔥 {displayStreak} day streak · ⭐ {displayXp.toLocaleString()} XP. Play one game today to keep it going.
          </div>
        )}

        {/* Cards grid: 1 col on phones, 2 on sm, 3 on lg (2-col featured + 7 cards = clean 3x3 layout) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 px-1 sm:px-2">
          {/* Today's Challenge Featured Card */}
          {featuredGame.external ? (
            <a
              href={featuredGame.href}
              target="_blank"
              rel="noopener noreferrer"
              className="playzone-featured-card sm:col-span-2 lg:col-span-2 p-6 sm:p-8 block"
              style={
                {
                  backgroundColor: featuredGame.color,
                  '--card-shadow': featuredGame.shadowColor,
                } as React.CSSProperties
              }
            >
              {featuredCardBody}
            </a>
          ) : (
            <Link
              to={featuredGame.href}
              className="playzone-featured-card sm:col-span-2 lg:col-span-2 p-6 sm:p-8 block"
              style={
                {
                  backgroundColor: featuredGame.color,
                  '--card-shadow': featuredGame.shadowColor,
                } as React.CSSProperties
              }
            >
              {featuredCardBody}
            </Link>
          )}

          {/* Other 7 Bright, Tilted Game Cards */}
          {otherGames.map((game, index) => {
            const sign = index % 2 === 0 ? -1 : 1;
            const cardStyle = {
              backgroundColor: game.color,
              '--card-shadow': game.shadowColor,
              '--card-tilt': `${sign * 1.5}deg`,
              '--card-tilt-mobile': `${sign * 1}deg`,
            } as React.CSSProperties;

            const buttonLabel = game.external ? 'OPEN IN APP →' : 'PLAY →';

            const cardBody = (
              <div className="relative flex flex-col justify-between h-full gap-5">
                {/* Corner sticker badge tilted 6° */}
                <span className="absolute -top-2 -right-1 rotate-[6deg] bg-white text-[#0b1220] border-2 border-[#0b1220] px-2.5 py-0.5 rounded-[10px] font-game text-[11px] tracking-wider shadow-[0_2px_0_#0b1220]">
                  {game.badge}
                </span>

                <div>
                  {/* 64px white circle with 3px dark border + CSS-only hover sparkles */}
                  <div className="relative w-16 h-16 mb-5">
                    <SparkleStar sx="-14px" sy="-14px" delay="0s" size={11} className="top-0 left-0" />
                    <SparkleStar sx="15px" sy="-15px" delay="0.06s" size={13} className="top-0 right-0" />
                    <SparkleStar sx="16px" sy="12px" delay="0.12s" size={10} className="bottom-0 right-0" />
                    <SparkleStar sx="-13px" sy="13px" delay="0.09s" size={10} className="bottom-1 left-0" />

                    <div className="w-16 h-16 rounded-full bg-white border-[3px] border-[#0b1220] flex items-center justify-center shadow-[0_3px_0_rgba(11,18,32,0.22)]">
                      <svg
                        width="34"
                        height="34"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="#0b1220"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        className="playzone-wiggle-icon"
                        aria-hidden="true"
                      >
                        {game.icon}
                      </svg>
                    </div>
                  </div>

                  <h3 className="font-game text-2xl text-[#0b1220] leading-tight mb-2 pr-10">
                    {game.title}
                  </h3>
                  <p className="text-sm font-semibold text-[#0b1220] leading-relaxed">
                    {game.line}
                  </p>
                </div>

                <div className="pt-1">
                  <span className="inline-flex items-center justify-center rounded-full bg-[#0b1220] text-white px-4 py-2 font-game text-xs tracking-wider">
                    {buttonLabel}
                  </span>
                </div>
              </div>
            );

            if (game.external) {
              return (
                <a
                  key={game.title}
                  href={game.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="playzone-fun-card p-6 block"
                  style={cardStyle}
                >
                  {cardBody}
                </a>
              );
            }

            return (
              <Link
                key={game.title}
                to={game.href}
                className="playzone-fun-card p-6 block"
                style={cardStyle}
              >
                {cardBody}
              </Link>
            );
          })}
        </div>
      </div>
    </section>
  );
}
