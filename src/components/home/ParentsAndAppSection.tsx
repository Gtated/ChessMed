import { Star, ArrowUpRight } from 'lucide-react';

const GOOGLE_PLAY_URL =
  'https://play.google.com/store/apps/details?id=com.chessmed.twa';

// Exact existing stats from src/components/home/WhyUs.tsx
const STATS = [
  { label: 'Years of Excellence', value: '10+' },
  { label: 'Classes Conducted', value: '100K+' },
  { label: 'Global Students', value: '5000+' },
  { label: 'FIDE Rated Trainers', value: '50+' },
];

// Exact existing testimonials from src/components/home/SocialCTA.tsx and src/components/home/Hero.tsx
const TESTIMONIALS = [
  {
    name: 'Sarah Jenkins',
    initial: 'S',
    role: 'Parent of 8yr old Student · USA',
    quote:
      "ChessMed has transformed my son's concentration. The coaches are incredibly patient and the structured curriculum is world-class.",
  },
  {
    name: 'David Chen',
    initial: 'D',
    role: 'Intermediate Student · Canada',
    quote:
      "I gained 300 ELO points in just 4 months. The tactical sessions and game analysis are the best I've ever experienced.",
  },
  {
    name: 'Anita Sharma',
    initial: 'A',
    role: 'Parent of Competitive Player · India',
    quote:
      'Excellent tournament support. My daughter qualified for the state championship thanks to the prep sessions here.',
  },
  {
    name: 'Aarav S.',
    initial: 'A',
    role: 'Age 9',
    badge: '+412 ELO',
    quote:
      "Aarav moved from Beginner to National level in just 6 months with ChessMed's Grandmaster curriculum.",
  },
];

export default function ParentsAndAppSection() {
  return (
    <>
      {/* Section 6b: Parents and Numbers */}
      <section className="bg-[#0b1220] py-16 sm:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          {/* Stats Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-14">
            {STATS.map((stat) => (
              <div
                key={stat.label}
                className="bg-[#111a2e] border border-[#1e293b] rounded-[20px] p-5 sm:p-6 text-center"
              >
                <div className="font-game text-3xl sm:text-4xl lg:text-5xl text-[#fbbf24] leading-none mb-2">
                  {stat.value}
                </div>
                <div className="text-xs sm:text-sm font-semibold text-[#94a3b8]">
                  {stat.label}
                </div>
              </div>
            ))}
          </div>

          <div className="mb-8">
            <span className="inline-block text-xs font-extrabold uppercase tracking-[0.18em] text-[#fbbf24] mb-2">
              PARENTS &amp; STUDENTS
            </span>
            <h2 className="font-game text-3xl sm:text-4xl text-white tracking-tight">
              LOVED BY FAMILIES AROUND THE WORLD
            </h2>
          </div>

          {/* Testimonials Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
            {TESTIMONIALS.map((item) => (
              <div
                key={item.name}
                className="game-card bg-[#111a2e] border border-[#1e293b] rounded-[20px] p-6 flex flex-col justify-between gap-5"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-4">
                    <div className="flex items-center gap-1" aria-label="5 out of 5 stars">
                      {Array.from({ length: 5 }).map((_, i) => (
                        <Star
                          key={i}
                          className="w-4 h-4 text-[#fbbf24] fill-[#fbbf24]"
                          aria-hidden="true"
                        />
                      ))}
                    </div>
                    {item.badge && (
                      <span className="px-2.5 py-0.5 rounded-full bg-[#22c55e] text-[#0b1220] text-[11px] font-extrabold tracking-wide">
                        {item.badge}
                      </span>
                    )}
                  </div>

                  <p className="text-sm text-[#e2e8f0] leading-relaxed">
                    &ldquo;{item.quote}&rdquo;
                  </p>
                </div>

                <div className="flex items-center gap-3 pt-4 border-t border-[#1e293b]">
                  <div className="w-10 h-10 rounded-full bg-[#1e293b] border border-[#334155] flex items-center justify-center font-game text-base text-[#fbbf24] shrink-0">
                    {item.initial}
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-white truncate">
                      {item.name}
                    </div>
                    <div className="text-xs text-[#94a3b8] truncate">
                      {item.role}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Section 7: Solid Green App Band */}
      <section className="bg-[#22c55e] text-[#0b1220] py-14 sm:py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
            <div>
              <h2 className="font-game text-3xl sm:text-4xl lg:text-5xl text-[#0b1220] leading-tight mb-2">
                TAKE CHESSMED IN YOUR POCKET
              </h2>
              <p className="text-base sm:text-lg font-semibold text-[#0b1220]/90">
                The app has every lesson, game and streak.
              </p>
            </div>

            <a
              href={GOOGLE_PLAY_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="game-btn game-btn-dark px-7 py-4 text-sm sm:text-base shrink-0 w-full md:w-auto"
            >
              GET IT ON GOOGLE PLAY
              <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
            </a>
          </div>
        </div>
      </section>
    </>
  );
}
