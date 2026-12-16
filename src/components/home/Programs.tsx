import { motion } from 'motion/react';
import { Link } from 'react-router-dom';
import { ChevronRight, Target, Users, Zap, BookOpen, ArrowRight } from 'lucide-react';

const programs = [
  {
    title: 'Beginner Foundations',
    age: '5-12 Years',
    outcome: 'Learn basic strategy, notation, and tactics.',
    icon: Target,
    color: 'bg-blue-500',
  },
  {
    title: 'Intermediate Tactics',
    age: '7-14 Years',
    outcome: 'Master complex openings and middle-game concepts.',
    icon: Zap,
    color: 'bg-brand-accent',
  },
  {
    title: 'Advanced Competitive',
    age: '10+ Years',
    outcome: 'FIDE rating preparation and theoretical mastery.',
    icon: BookOpen,
    color: 'bg-brand-gold',
  },
  {
    title: 'Personal Coaching',
    age: 'All Ages',
    outcome: '1-on-1 intensive training with International Masters.',
    icon: Users,
    color: 'bg-purple-500',
  },
];

export function ProgramsPreview() {
  return (
    <section className="py-32 bg-slate-900/50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col md:flex-row justify-between items-end gap-8 mb-20">
          <div>
            <span className="section-label mb-6 inline-block">Curriculum Mastery</span>
            <h2 className="text-5xl lg:text-7xl font-black mb-6 leading-none italic uppercase">Structured <br/><span className="text-brand-accent italic">Pathways</span></h2>
            <p className="text-slate-400 max-w-xl text-lg font-medium">Whether you are making your first move or preparing for a Grand Prix, we have a path for you.</p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {programs.map((prog, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, scale: 0.95 }}
              whileInView={{ opacity: 1, scale: 1 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.1 }}
              className="glass-card p-1 group overflow-hidden bg-slate-800/40"
            >
              <div className="p-10 h-full flex flex-col items-start text-left">
                <div className={`w-14 h-14 ${prog.color} rounded-2xl flex items-center justify-center mb-8 shadow-2xl`}>
                  <prog.icon className="text-white w-7 h-7" />
                </div>
                <div className="text-brand-accent text-[10px] font-black uppercase tracking-[0.2em] mb-3">{prog.age}</div>
                <h3 className="text-2xl font-black mb-4 uppercase italic tracking-tight">{prog.title}</h3>
                <p className="text-slate-500 font-medium text-sm mb-10 flex-grow leading-relaxed">{prog.outcome}</p>
                <Link to="/book-free-trial" className="flex items-center gap-2 text-white font-black uppercase tracking-widest text-xs hover:text-brand-accent transition-colors group/link">
                  Join Program <ArrowRight className="w-4 h-4 group-hover/link:translate-x-1 transition-transform" />
                </Link>
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}

const steps = [
  { title: 'Free Trial', desc: 'Book a complimentary 1-on-1 session with a senior coach.' },
  { title: 'Assessment', desc: 'Our experts evaluate your current skill level and potential.' },
  { title: 'Placement', desc: 'Get matched with the right coach and a plan for your skill and age.' },
  { title: 'Growth', desc: 'Weekly classes with periodic assessments and performance tracking.' },
];

export function HowItWorks() {
  return (
    <section className="py-32">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-24">
          <span className="section-label mb-6 inline-block">The Onboarding Flow</span>
          <h2 className="text-5xl lg:text-6xl font-black mb-4 italic uppercase">Your Journey in <span className="text-brand-accent italic">4 Steps</span></h2>
        </div>

        <div className="relative">
          {/* Connecting Line */}
          <div className="hidden lg:block absolute top-[60px] left-0 right-0 h-px bg-gradient-to-r from-transparent via-slate-700 to-transparent" />
          
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-16">
            {steps.map((step, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.2 }}
                className="relative text-center group"
              >
                <div className="w-[120px] h-[120px] bg-brand-primary border border-slate-800 rounded-3xl flex items-center justify-center mx-auto mb-8 relative z-10 group-hover:border-brand-accent transition-all duration-500 shadow-2xl">
                  <span className="text-5xl font-black text-white italic opacity-20 group-hover:opacity-100 transition-opacity leading-none">{i + 1}</span>
                </div>
                <h4 className="text-2xl font-black mb-4 uppercase italic tracking-tight">{step.title}</h4>
                <p className="text-slate-500 font-medium text-sm leading-relaxed max-w-[200px] mx-auto">{step.desc}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
