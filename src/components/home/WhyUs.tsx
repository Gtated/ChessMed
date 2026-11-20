import { motion } from 'motion/react';
import { ShieldCheck, Zap, Watch, BookOpen, Star } from 'lucide-react';

const stats = [
  { label: 'Years of Excellence', value: '10+', icon: ShieldCheck },
  { label: 'Classes Conducted', value: '100K+', icon: Zap },
  { label: 'Global Students', value: '5000+', icon: Star },
  { label: 'FIDE Rated Trainers', value: '50+', icon: ShieldCheck },
];

export function TrustBar() {
  return (
    <div className="bg-white/5 border-y border-slate-800 py-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-8 divide-x-0 lg:divide-x lg:divide-slate-800">
          {stats.map((stat, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.1 }}
              className="text-center px-4"
            >
              <div className="text-xs font-black text-slate-500 uppercase tracking-[0.2em] mb-2">{stat.label}</div>
              <div className="text-3xl lg:text-4xl font-black text-white italic">{stat.value}</div>
            </motion.div>
          ))}
        </div>
      </div>
    </div>
  );
}

const reasons = [
  {
    title: 'Global Coaching Elite',
    desc: "Train with FIDE-certified masters and Grandmasters selected from around the globe for their pedagogical excellence.",
    icon: Star,
  },
  {
    title: '10+ Years of Mastery',
    desc: 'A decade of experience in structured chess education, helping thousands of students reach their peak potential.',
    icon: ShieldCheck,
  },
  {
    title: 'Interactive Learning',
    desc: 'Experience the most interactive online chess classes globally, featuring advanced board tools and real-time analysis.',
    icon: Zap,
  },
  {
    title: 'Tournament Support',
    desc: 'Strategic preparation and game analysis for competitions.',
    icon: Zap,
  },
  {
    title: 'Interactive Learning',
    desc: 'Gamified classes using digital boards and puzzle solvers.',
    icon: Watch,
  },
  {
    title: 'Mindset Training',
    desc: 'Focus on discipline, patience, and psychological resilience.',
    icon: ShieldCheck,
  },
];

export function WhyUs() {
  return (
    <section className="py-32 relative overflow-hidden">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-left mb-20 flex flex-col lg:flex-row lg:items-end justify-between gap-8">
          <div>
            <span className="section-label mb-6 inline-block">The ChessMed Advantage</span>
            <h2 className="text-5xl lg:text-7xl font-black mb-6 italic leading-none uppercase">Why Hundreds <br/><span className="text-brand-accent">Trust Us</span></h2>
          </div>
          <p className="text-slate-400 max-w-md text-lg font-medium leading-relaxed">We don't just teach moves; we cultivate masters. Our methodology combines professional coaching with modern ed-tech tools.</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {reasons.map((reason, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.1 }}
              whileHover={{ y: -5 }}
              className="glass-card p-10 group hover:border-brand-accent transition-all bg-slate-900/50"
            >
              <div className="w-16 h-16 bg-slate-800 rounded-2xl flex items-center justify-center mb-8 border border-white/5 group-hover:bg-brand-accent group-hover:text-white transition-all">
                <reason.icon className="text-brand-accent w-8 h-8 group-hover:text-white transition-colors" />
              </div>
              <h3 className="text-2xl font-black mb-4 uppercase italic tracking-tight">{reason.title}</h3>
              <p className="text-slate-500 font-medium leading-relaxed">{reason.desc}</p>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}
