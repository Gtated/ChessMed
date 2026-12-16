import { Link } from 'react-router-dom';
import { CheckCircle2, Clock, Monitor, Puzzle, Trophy, User, CalendarCheck, ArrowRight } from 'lucide-react';
import SEO from '../components/SEO';

const FAQS = [
  {
    q: 'What is the right age to start chess classes?',
    a: 'Children can start from around age 5. At that age they can learn how the pieces move and begin to think a move ahead. Our Foundation program is designed for ages 5 to 8, and older children start at the level that fits them after the free trial.',
  },
  {
    q: 'Does my child need to know chess already?',
    a: 'No. Many children join as complete beginners. The free trial includes a short basics check and puzzle assessment so the coach can start at the right level, whether your child is new to chess or already plays.',
  },
  {
    q: 'Are the classes one-on-one?',
    a: 'Yes. Our coaching plans are 1-on-1 sessions, so the coach adapts every lesson to your child’s pace, personality and level.',
  },
  {
    q: 'How long is each class, and how often?',
    a: 'Plans include 8 sessions a month, usually 2 per week. You can choose 25-minute Focus sessions or 50-minute Mastery sessions. Shorter sessions often suit younger beginners.',
  },
  {
    q: 'What do we need to join an online class?',
    a: 'A laptop or tablet with a stable internet connection. Classes use an interactive chess board with video, so your child and the coach can move pieces, draw arrows and solve puzzles together in real time.',
  },
  {
    q: 'How much do the classes cost?',
    a: 'Focus sessions (25 minutes) are ₹3,200 per month and Mastery sessions (50 minutes) are ₹6,400 per month, each with 8 sessions. The first 30-minute trial class is free.',
  },
  {
    q: 'Will chess help my child at school?',
    a: 'Chess builds habits such as concentration, patience, planning and handling losses. Research on direct improvements in school marks is mixed, so we focus on those everyday habits and on enjoying the game.',
  },
];

const faqSchema = {
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: FAQS.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
};

function TrialButton({ className = '' }: { className?: string }) {
  return (
    <Link to="/book-free-trial" className={`btn-primary inline-flex items-center gap-2 ${className}`}>
      Book a free trial class <ArrowRight className="w-5 h-5" />
    </Link>
  );
}

export default function KidsChessClasses() {
  return (
    <div className="pt-32 pb-24 text-white">
      <SEO
        title="Online Chess Classes for Kids | 1-on-1 Live Coaching | ChessMed Academy"
        description="Live 1-on-1 online chess classes for kids from age 5. Beginner to advanced, flexible timings around school, from ₹3,200/month. Book a free 30-minute trial class."
        keywords="online chess classes for kids, chess classes for kids, chess coaching for kids online, chess for beginners kids, 1-on-1 chess classes India"
        canonical="/online-chess-classes-for-kids"
        schema={faqSchema}
      />

      <div className="max-w-5xl mx-auto px-4 sm:px-6">
        {/* Hero */}
        <section className="text-center">
          <span className="text-brand-accent text-xs font-black uppercase tracking-widest">ChessMed Academy</span>
          <h1 className="mt-4 text-4xl md:text-6xl font-black leading-tight">Online Chess Classes for Kids</h1>
          <p className="mt-6 text-lg md:text-xl text-slate-300 max-w-3xl mx-auto leading-relaxed">
            Live 1-on-1 chess lessons for children from age 5, taught from home on an interactive board.
            Your child learns at their own pace with a dedicated coach, and you can start with a free 30-minute trial class.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-4">
            <TrialButton />
            <Link to="/pricing" className="px-6 py-3 rounded-xl border border-slate-600 font-bold hover:border-slate-400">See fees</Link>
          </div>
          <ul className="mt-8 flex flex-wrap justify-center gap-x-6 gap-y-2 text-sm text-slate-400">
            <li className="inline-flex items-center gap-1.5"><CheckCircle2 className="w-4 h-4 text-brand-accent" />Ages 5 and up</li>
            <li className="inline-flex items-center gap-1.5"><CheckCircle2 className="w-4 h-4 text-brand-accent" />Beginner to advanced</li>
            <li className="inline-flex items-center gap-1.5"><CheckCircle2 className="w-4 h-4 text-brand-accent" />Flexible timings around school</li>
            <li className="inline-flex items-center gap-1.5"><CheckCircle2 className="w-4 h-4 text-brand-accent" />Free 30-minute trial</li>
          </ul>
        </section>

        {/* Why 1-on-1 online */}
        <section className="mt-24">
          <h2 className="text-3xl md:text-4xl font-black">Why learn chess online, one-on-one?</h2>
          <p className="mt-4 text-slate-300 text-lg leading-relaxed">
            Young children learn best when the lesson fits them. In a 1-on-1 class the coach can slow down when a new idea is hard,
            speed up when your child is ready, and keep every minute focused on your child rather than a whole group.
          </p>
          <div className="mt-10 grid grid-cols-1 md:grid-cols-3 gap-6">
            {[
              { icon: User, t: 'Their own coach', d: 'Every session is just your child and their coach, so lessons follow your child’s pace and personality.' },
              { icon: CalendarCheck, t: 'Fits around school', d: 'Flexible scheduling, usually two classes a week, at times that suit your family.' },
              { icon: Monitor, t: 'Learn from home', d: 'An interactive board with video: move pieces, draw arrows and solve puzzles together in real time. No travel needed.' },
            ].map(({ icon: Icon, t, d }) => (
              <div key={t} className="glass-card p-6 bg-slate-900/60 border-slate-700">
                <Icon className="w-8 h-8 text-brand-accent" />
                <h3 className="mt-4 text-xl font-black">{t}</h3>
                <p className="mt-2 text-slate-400 leading-relaxed">{d}</p>
              </div>
            ))}
          </div>
        </section>

        {/* What they learn */}
        <section className="mt-24">
          <h2 className="text-3xl md:text-4xl font-black">What your child will learn</h2>
          <div className="mt-8 grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="glass-card p-8 bg-slate-900/60 border-slate-700">
              <h3 className="text-2xl font-black">Beginners (ages 5–8)</h3>
              <p className="mt-2 text-slate-400">Our <Link to="/foundation" className="text-brand-accent hover:underline font-bold">Foundation program</Link> follows a simple four-month path:</p>
              <ol className="mt-5 space-y-3 text-slate-300">
                <li><span className="font-black text-white">Month 1:</span> Board mechanics – how every piece moves, check and checkmate</li>
                <li><span className="font-black text-white">Month 2:</span> Basic tactics – forks, pins and simple combinations</li>
                <li><span className="font-black text-white">Month 3:</span> Endgame patterns – turning an advantage into a win</li>
                <li><span className="font-black text-white">Month 4:</span> Tournament prep – the clock, notation and good game habits</li>
              </ol>
            </div>
            <div className="glass-card p-8 bg-slate-900/60 border-slate-700">
              <h3 className="text-2xl font-black">Improving players</h3>
              <p className="mt-2 text-slate-400">For children who already play and want to get stronger:</p>
              <ul className="mt-5 space-y-3 text-slate-300">
                <li className="flex gap-2"><CheckCircle2 className="w-5 h-5 shrink-0 text-brand-accent" />Building an opening repertoire</li>
                <li className="flex gap-2"><CheckCircle2 className="w-5 h-5 shrink-0 text-brand-accent" />Tactical pattern recognition and calculation</li>
                <li className="flex gap-2"><CheckCircle2 className="w-5 h-5 shrink-0 text-brand-accent" />Endgame technique</li>
                <li className="flex gap-2"><CheckCircle2 className="w-5 h-5 shrink-0 text-brand-accent" />Deep analysis of their own games</li>
                <li className="flex gap-2"><CheckCircle2 className="w-5 h-5 shrink-0 text-brand-accent" />Preparing for tournaments</li>
              </ul>
            </div>
          </div>
        </section>

        {/* Practice between classes */}
        <section className="mt-24">
          <h2 className="text-3xl md:text-4xl font-black">Practice between classes</h2>
          <p className="mt-4 text-slate-300 text-lg leading-relaxed">
            Progress comes from little and often. Students can practise every day in the free ChessMed{' '}
            <Link to="/play-zone" className="text-brand-accent hover:underline font-bold">Play Zone</Link>:
            tactical puzzles, the 3-minute Puzzle Storm, games against friendly animal bots, and a daily quiz that builds a streak.
          </p>
          <div className="mt-8 grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Link to="/play-zone/puzzles" className="glass-card p-5 bg-slate-900/60 border-slate-700 hover:border-brand-accent/50 flex items-center gap-3"><Puzzle className="w-6 h-6 text-brand-accent" /><span className="font-bold">Tactical puzzles</span></Link>
            <Link to="/play-zone/storm" className="glass-card p-5 bg-slate-900/60 border-slate-700 hover:border-brand-accent/50 flex items-center gap-3"><Clock className="w-6 h-6 text-brand-accent" /><span className="font-bold">Puzzle Storm</span></Link>
            <Link to="/play-zone/leaderboard" className="glass-card p-5 bg-slate-900/60 border-slate-700 hover:border-brand-accent/50 flex items-center gap-3"><Trophy className="w-6 h-6 text-brand-accent" /><span className="font-bold">Leaderboard</span></Link>
          </div>
        </section>

        {/* Fees */}
        <section className="mt-24">
          <h2 className="text-3xl md:text-4xl font-black">Fees</h2>
          <p className="mt-4 text-slate-300 text-lg">Both plans include 8 one-on-one sessions a month (2 per week).</p>
          <div className="mt-8 grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="glass-card p-8 bg-slate-900/60 border-slate-700">
              <h3 className="text-xl font-black">Focus Session · 25 minutes</h3>
              <p className="mt-3 text-4xl font-black">₹3,200<span className="text-base font-bold text-slate-400"> / month</span></p>
              <p className="mt-3 text-slate-400">Tactics, pattern recognition and puzzle-solving technique. A good fit for younger beginners.</p>
            </div>
            <div className="glass-card p-8 bg-slate-900/60 border-brand-accent/40">
              <h3 className="text-xl font-black">Mastery Session · 50 minutes</h3>
              <p className="mt-3 text-4xl font-black">₹6,400<span className="text-base font-bold text-slate-400"> / month</span></p>
              <p className="mt-3 text-slate-400">Openings, endgames and deep analysis of your child’s games, with study material after each session.</p>
            </div>
          </div>
          <p className="mt-4 text-sm text-slate-500">Full details on the <Link to="/pricing" className="text-brand-accent hover:underline">pricing page</Link>.</p>
        </section>

        {/* Trial steps */}
        <section className="mt-24">
          <h2 className="text-3xl md:text-4xl font-black">How the free trial works</h2>
          <ol className="mt-8 grid grid-cols-1 md:grid-cols-3 gap-6">
            {[
              ['1', 'Book online', 'Fill in the short form. Our team contacts you to schedule a time that suits you.'],
              ['2', '30-minute session', 'A basics check, a small puzzle assessment and a chat with a coach about your child’s level.'],
              ['3', 'Your plan', 'The coach recommends where to start and which plan fits. No obligation to continue.'],
            ].map(([n, t, d]) => (
              <li key={n} className="glass-card p-6 bg-slate-900/60 border-slate-700">
                <span className="w-10 h-10 rounded-full bg-brand-accent text-white font-black flex items-center justify-center">{n}</span>
                <h3 className="mt-4 text-xl font-black">{t}</h3>
                <p className="mt-2 text-slate-400 leading-relaxed">{d}</p>
              </li>
            ))}
          </ol>
          <div className="mt-10 text-center"><TrialButton /></div>
        </section>

        {/* FAQ */}
        <section className="mt-24">
          <h2 className="text-3xl md:text-4xl font-black">Questions parents ask</h2>
          <div className="mt-8 space-y-4">
            {FAQS.map((f) => (
              <details key={f.q} className="glass-card p-6 bg-slate-900/60 border-slate-700 group">
                <summary className="cursor-pointer text-lg font-black list-none flex justify-between gap-4">
                  {f.q}<span className="text-brand-accent group-open:rotate-45 transition-transform">+</span>
                </summary>
                <p className="mt-4 text-slate-300 leading-relaxed">{f.a}</p>
              </details>
            ))}
          </div>
          <p className="mt-6 text-slate-400">
            More reading: <Link to="/blog/chess-cognitive-focus" className="text-brand-accent hover:underline">Does chess improve focus in children?</Link>{' '}
            · <Link to="/blog/effective-openings-2026" className="text-brand-accent hover:underline">Best openings for beginners</Link>{' '}
            · <Link to="/faq" className="text-brand-accent hover:underline">All FAQs</Link>
          </p>
        </section>

        {/* Final CTA */}
        <section className="mt-24 glass-card p-10 md:p-14 text-center border-brand-accent/30 bg-brand-accent/5">
          <h2 className="text-3xl md:text-4xl font-black">Give your child a free first lesson</h2>
          <p className="mt-4 text-slate-300 text-lg">30 minutes, one-on-one, with no obligation to continue.</p>
          <div className="mt-8"><TrialButton /></div>
        </section>
      </div>
    </div>
  );
}
