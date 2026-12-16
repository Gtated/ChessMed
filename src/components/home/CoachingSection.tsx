import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';

const COACHING_STEPS = [
  {
    number: '01',
    title: 'Free trial',
    description: 'Book a free 1-on-1 online session with a FIDE-certified coach.',
    color: '#22c55e',
  },
  {
    number: '02',
    title: 'Assessment',
    description: 'We evaluate your child’s current level, tactics and game thinking.',
    color: '#fbbf24',
  },
  {
    number: '03',
    title: 'Placement',
    description: 'Match with the right coach and a 25 or 50 minute personal class plan.',
    color: '#f97316',
  },
  {
    number: '04',
    title: 'Growth',
    description: 'Build steady rating gains with weekly lessons, puzzles and game reviews.',
    color: '#a78bfa',
  },
];

export default function CoachingSection() {
  return (
    <section
      id="coaching"
      className="bg-[#0f172a] border-y border-[#1e293b] py-16 sm:py-20"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-10">
          <div className="max-w-2xl">
            <span className="inline-block text-xs font-extrabold uppercase tracking-[0.18em] text-[#22c55e] mb-2">
              LIVE 1-ON-1 COACHING
            </span>
            <h2 className="font-game text-3xl sm:text-4xl lg:text-5xl text-white tracking-tight mb-4">
              WANT A REAL COACH?
            </h2>
            <p className="text-base text-[#94a3b8] leading-relaxed">
              Personal online chess classes (25 or 50 minutes), matched to your child&apos;s level, starting with a free trial class.
            </p>
          </div>

          <Link
            to="/book-free-trial"
            className="game-btn game-btn-green px-7 py-4 text-sm sm:text-base shrink-0 w-full sm:w-auto"
          >
            BOOK FREE TRIAL
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {COACHING_STEPS.map((step) => (
            <div key={step.number} className="game-card p-6">
              <div
                className="inline-flex items-center justify-center px-3 py-1 rounded-[10px] font-game text-sm text-[#0b1220] mb-4"
                style={{ backgroundColor: step.color }}
              >
                {step.number}
              </div>
              <h3 className="font-game text-xl text-white mb-2">
                {step.title}
              </h3>
              <p className="text-sm text-[#94a3b8] leading-relaxed">
                {step.description}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
