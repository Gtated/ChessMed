import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Calendar, Clock, Trophy, Zap, ArrowRight } from 'lucide-react';
import { getPuzzleTournamentConfig } from '../../services/puzzleTournamentService';
import {
  DEFAULT_PUZZLE_TOURNAMENT_CONFIG,
  PuzzleTournamentConfig,
} from '../../types/puzzleTournament';

// Matches existing data in src/pages/TournamentRegistration.tsx
const GRAND_ARENA_NAME = 'ChessMed Sunday Grand Rapid Championship';
const GRAND_ARENA_DATE_TEXT = 'October 25, 2026';
const GRAND_ARENA_TIME_TEXT = '11:00 AM IST';
const GRAND_ARENA_TARGET_MS = new Date('2026-10-25T11:00:00+05:30').getTime();
const GRAND_ARENA_REGISTRATIONS_OPEN = false;
const GRAND_ARENA_PRIZE_LINE =
  'Custom physical trophies for top 3, official medals for top 10, and verified e-certificates for all participants.';

interface CountdownParts {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
}

function getRemaining(targetMs: number): CountdownParts | null {
  const diff = targetMs - Date.now();
  if (diff <= 0) return null;
  return {
    days: Math.floor(diff / (1000 * 60 * 60 * 24)),
    hours: Math.floor((diff / (1000 * 60 * 60)) % 24),
    minutes: Math.floor((diff / (1000 * 60)) % 60),
    seconds: Math.floor((diff / 1000) % 60),
  };
}

export default function TournamentsSection() {
  const [countdown, setCountdown] = useState<CountdownParts | null>(() =>
    GRAND_ARENA_REGISTRATIONS_OPEN ? getRemaining(GRAND_ARENA_TARGET_MS) : null
  );
  const [puzzleConfig, setPuzzleConfig] = useState<PuzzleTournamentConfig>(
    DEFAULT_PUZZLE_TOURNAMENT_CONFIG
  );

  useEffect(() => {
    if (!GRAND_ARENA_REGISTRATIONS_OPEN) return;
    const interval = setInterval(() => {
      setCountdown(getRemaining(GRAND_ARENA_TARGET_MS));
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    let active = true;
    getPuzzleTournamentConfig()
      .then((cfg) => {
        if (active && cfg) setPuzzleConfig(cfg);
      })
      .catch(() => {
        // Keep default puzzle tournament config
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <section
      id="tournaments"
      className="bg-[#0f172a] border-y border-[#1e293b] py-16 sm:py-20"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="mb-10">
          <span className="inline-block text-xs font-extrabold uppercase tracking-[0.18em] text-[#fbbf24] mb-2">
            LIVE EVENTS
          </span>
          <h2 className="font-game text-3xl sm:text-4xl lg:text-5xl text-white tracking-tight">
            PLAY IN WEEKLY TOURNAMENTS
          </h2>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Grand Arena Card (Green) */}
          <div className="game-card border-2 border-[#22c55e] bg-[#111a2e] p-6 sm:p-8 flex flex-col justify-between gap-6">
            <div>
              <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#22c55e] text-[#0b1220] text-xs font-extrabold uppercase tracking-wider">
                  <Trophy className="w-3.5 h-3.5" aria-hidden="true" />
                  Grand Arena
                </span>
                <span className="text-xs font-bold text-[#94a3b8] uppercase tracking-wider">
                  Played online on Lichess
                </span>
              </div>

              <h3 className="font-game text-2xl sm:text-3xl text-white leading-tight mb-4">
                {GRAND_ARENA_NAME}
              </h3>

              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-[#e2e8f0] font-semibold mb-4">
                <span className="inline-flex items-center gap-1.5">
                  <Calendar className="w-4 h-4 text-[#22c55e]" aria-hidden="true" />
                  {GRAND_ARENA_DATE_TEXT}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="w-4 h-4 text-[#22c55e]" aria-hidden="true" />
                  {GRAND_ARENA_TIME_TEXT}
                </span>
              </div>

              <p className="text-sm text-[#94a3b8] leading-relaxed mb-6">
                {GRAND_ARENA_PRIZE_LINE}
              </p>

              {/* Countdown or Coming Soon */}
              {countdown ? (
                <div className="grid grid-cols-4 gap-2 sm:gap-3 mb-2">
                  {[
                    { label: 'Days', value: countdown.days },
                    { label: 'Hours', value: countdown.hours },
                    { label: 'Mins', value: countdown.minutes },
                    { label: 'Secs', value: countdown.seconds },
                  ].map((unit) => (
                    <div
                      key={unit.label}
                      className="bg-[#0b1220] border border-[#1e293b] rounded-[14px] py-3 px-2 text-center"
                    >
                      <div className="font-game text-2xl sm:text-3xl text-[#22c55e] tabular-nums leading-none">
                        {String(unit.value).padStart(2, '0')}
                      </div>
                      <div className="text-[11px] font-bold uppercase tracking-wider text-[#94a3b8] mt-1">
                        {unit.label}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="bg-[#0b1220] border border-[#1e293b] rounded-[16px] px-4 py-4 flex items-center gap-3">
                  <Clock className="w-5 h-5 text-[#22c55e] shrink-0" aria-hidden="true" />
                  <span className="font-game text-base sm:text-lg text-[#e2e8f0]">
                    Next tournament coming soon
                  </span>
                </div>
              )}
            </div>

            <div className="pt-2">
              <Link
                to="/tournament-registration"
                className="game-btn game-btn-gold w-full sm:w-auto px-7 py-3.5 text-sm sm:text-base"
              >
                REGISTER NOW
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
            </div>
          </div>

          {/* Puzzle Tournament Card (Purple) */}
          <div className="game-card border-2 border-[#a78bfa] bg-[#111a2e] p-6 sm:p-8 flex flex-col justify-between gap-6">
            <div>
              <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#a78bfa] text-[#0b1220] text-xs font-extrabold uppercase tracking-wider">
                  <Zap className="w-3.5 h-3.5" aria-hidden="true" />
                  Puzzle Tournament
                </span>
                <span className="text-xs font-extrabold text-[#fbbf24] uppercase tracking-wider">
                  Entry fee: ₹{puzzleConfig.entryFee}
                </span>
              </div>

              <h3 className="font-game text-2xl sm:text-3xl text-white leading-tight mb-4">
                SOLVE FAST. WIN PRIZES.
              </h3>

              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-[#e2e8f0] font-semibold mb-5">
                <span className="inline-flex items-center gap-1.5">
                  <Calendar className="w-4 h-4 text-[#a78bfa]" aria-hidden="true" />
                  {puzzleConfig.scheduledDateTime}
                </span>
              </div>

              <p className="text-sm text-[#94a3b8] leading-relaxed mb-6">
                Race the clock in a 15-minute tactical sprint against young chess players across the country.
              </p>

              <div className="flex flex-wrap gap-2">
                {['Ages 6–16', 'Online', 'Certificates for all'].map((pill) => (
                  <span
                    key={pill}
                    className="px-3.5 py-1.5 rounded-full bg-[#0b1220] border border-[#1e293b] text-xs font-bold text-[#e2e8f0]"
                  >
                    {pill}
                  </span>
                ))}
              </div>
            </div>

            <div className="pt-2">
              <Link
                to="/puzzle-tournament"
                className="game-btn game-btn-purple w-full sm:w-auto px-7 py-3.5 text-sm sm:text-base"
              >
                JOIN THE PUZZLE TOURNAMENT
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
