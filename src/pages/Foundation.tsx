import React from 'react';
import { motion } from 'motion/react';
import { Zap, Target, BookOpen, Brain, Users, ChevronRight, CheckCircle2, Star } from 'lucide-react';
import { Link } from 'react-router-dom';
import SEO from '../components/SEO';

export default function Foundation() {
  const highlights = [
    {
      title: "1-on-1 Attention",
      desc: "Every session is strictly personal. No groups, no distractions, just your child and their coach.",
      icon: Users
    },
    {
      title: "Interactive Learning",
      desc: "Gamified lessons designed for short attention spans and maximum engagement.",
      icon: Target
    },
    {
      title: "Strategic Foundation",
      desc: "Moving beyond rules to teach pattern recognition and logical reasoning.",
      icon: Brain
    }
  ];

  return (
    <div className="pt-32 pb-20 px-4">
      <SEO
        title="Beginner Chess Classes for Kids Ages 5-8 | Foundation Program | ChessMed"
        description="Introduce your young child to chess with ChessMed's Foundation program. 1-on-1 gamified chess lessons fostering focus, cognitive reasoning, and pattern recognition."
        keywords="beginner chess classes for kids, chess for 5 year olds, junior chess foundation, chess coaching for children, early childhood chess academy"
        canonical="/foundation"
      />
      <div className="max-w-6xl mx-auto">
        <div className="text-center mb-16">
          <motion.div 
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-500/10 border border-blue-500/20 mb-6"
          >
            <Star className="w-4 h-4 text-blue-400" />
            <span className="text-[10px] font-black uppercase tracking-[0.2em] text-blue-400">Foundation Program</span>
          </motion.div>
          <h1 className="text-5xl md:text-7xl font-display font-black text-white italic tracking-tighter mb-6 uppercase">
            CHESS FOR <span className="text-blue-400">BEGINNERS</span>
          </h1>
          <p className="text-lg text-slate-400 max-w-2xl mx-auto">
            Specifically designed for ages 5-8. We don't just teach the moves; we build the cognitive framework for lifelong strategic thinking.
          </p>
        </div>

        <div className="grid lg:grid-cols-2 gap-12 mb-20 items-center">
          <motion.div 
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            className="space-y-8"
          >
            <div className="glass-card p-10 relative overflow-hidden border-blue-500/10">
              <div className="absolute top-0 right-0 w-32 h-32 bg-blue-400/5 rounded-bl-full -z-1" />
              <h2 className="text-3xl font-display font-black text-white italic mb-6">WHY 1-ON-1 COACHING?</h2>
              <p className="text-slate-400 mb-8 leading-relaxed">
                At the delicate age of 5-8, group environments often lead to frustration or lack of focus. Our Foundation program is built ONLY on 1-on-1 interactions, ensuring the coach adapts to your child's pace, personality, and potential.
              </p>
              
              <div className="space-y-4">
                {[
                  "Personalized curriculum matching their learning speed",
                  "Direct interaction with Elite FIDE Trainers",
                  "Flexible scheduling to fit school routines",
                  "Weekly progress reports for parents"
                ].map((item, i) => (
                  <div key={i} className="flex gap-4 items-center">
                    <CheckCircle2 className="w-5 h-5 text-blue-400 shrink-0" />
                    <span className="text-slate-200 text-sm font-medium">{item}</span>
                  </div>
                ))}
              </div>
            </div>

            <Link to="/book-free-trial" className="btn-primary w-full py-5 text-lg flex items-center justify-center gap-3 group bg-blue-500 hover:bg-blue-600 border-none">
              Start with a Free Trial
              <ChevronRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
            </Link>
          </motion.div>

          <motion.div 
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            className="grid gap-6"
          >
            {highlights.map((h, i) => (
              <div key={i} className="glass-card p-8 bg-slate-900/50 hover:border-blue-400/30 transition-all">
                <div className="w-12 h-12 rounded-xl bg-blue-500/20 text-blue-400 flex items-center justify-center mb-4">
                  <h.icon className="w-6 h-6" />
                </div>
                <h3 className="text-lg font-black text-white italic mb-2 uppercase tracking-wide">{h.title}</h3>
                <p className="text-slate-500 text-sm leading-relaxed">{h.desc}</p>
              </div>
            ))}
          </motion.div>
        </div>

        <div className="glass-card p-12 text-center bg-blue-500/5 border-blue-500/20">
          <h2 className="text-3xl font-display font-black text-white italic mb-4 uppercase">The Curriculum</h2>
          <div className="grid md:grid-cols-4 gap-8 mt-12">
            {[
              { level: "Month 1", focus: "Board Mechanics" },
              { level: "Month 2", focus: "Basic Tactics" },
              { level: "Month 3", focus: "Endgame Patterns" },
              { level: "Month 4", focus: "Tournament Prep" }
            ].map((m, i) => (
              <div key={i} className="relative">
                <div className="text-xs font-black text-blue-400 uppercase tracking-widest mb-2">{m.level}</div>
                <div className="text-white font-bold">{m.focus}</div>
                {i < 3 && <div className="hidden md:block absolute top-1/2 -right-4 w-8 h-[1px] bg-slate-700" />}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
