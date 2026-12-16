import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';

interface LearnLevel {
  number: number;
  color: string;
  title: string;
  topics: string;
  teachers: string;
}

const LEARN_LEVELS: LearnLevel[] = [
  {
    number: 1,
    color: '#22c55e',
    title: 'Meet the pieces',
    topics: 'How each one moves, then a game with Bunny.',
    teachers: 'Teacher: Bear',
  },
  {
    number: 2,
    color: '#fbbf24',
    title: 'Attacks and checkmate',
    topics: 'Check · Checkmate · Hanging pieces.',
    teachers: 'Teachers: Lion and Fox',
  },
  {
    number: 3,
    color: '#f97316',
    title: 'Defense and piece value',
    topics: 'Defending check · Saving pieces · Value of pieces.',
    teachers: 'Teachers: Bear and Fox',
  },
  {
    number: 4,
    color: '#a78bfa',
    title: 'Special chess moves',
    topics: 'Castling · Castling rules · Pawn promotion.',
    teachers: 'Teacher: Lion',
  },
  {
    number: 5,
    color: '#38bdf8',
    title: 'Draws and mates',
    topics: 'Stalemate · Types of draws · Mate in one.',
    teachers: 'Teacher: Fox',
  },
];

export default function LearnPathSection() {
  return (
    <section id="learn" className="bg-[#0b1220] py-16 sm:py-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
          <div>
            <span className="inline-block text-xs font-extrabold uppercase tracking-[0.18em] text-[#22c55e] mb-2">
              LEARN PATH
            </span>
            <h2 className="font-game text-3xl sm:text-4xl lg:text-5xl text-white tracking-tight">
              FROM FIRST MOVE TO CHECKMATE
            </h2>
          </div>

          <Link
            to="/learn"
            className="game-btn game-btn-green px-6 py-3.5 text-sm sm:text-base shrink-0 w-full sm:w-auto"
          >
            START LEVEL 1
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {LEARN_LEVELS.map((level) => (
            <Link
              key={level.number}
              to="/learn"
              className="game-card p-5 flex flex-col justify-between gap-5 hover:border-[#334155]"
            >
              <div>
                <div
                  className="w-11 h-11 rounded-full flex items-center justify-center font-game text-xl text-[#0b1220] mb-4"
                  style={{ backgroundColor: level.color }}
                >
                  {level.number}
                </div>

                <h3 className="font-game text-lg text-white leading-snug mb-2">
                  Level {level.number}: {level.title}
                </h3>

                <p className="text-sm text-[#e2e8f0] leading-relaxed">
                  {level.topics}
                </p>
              </div>

              <div className="pt-3 border-t border-[#1e293b] flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-[#94a3b8]">
                  {level.teachers}
                </span>
                <ArrowRight className="w-4 h-4 text-[#94a3b8] shrink-0" aria-hidden="true" />
              </div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
