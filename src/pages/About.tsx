import { motion } from 'motion/react';
import { Globe, MessageSquare } from 'lucide-react';
import SEO from '../components/SEO';

export default function About() {
  return (
    <div className="pt-32 pb-24 text-white">
      <SEO
        title="About ChessMed Academy | FIDE Certified Online Chess Coaching"
        description="Learn about ChessMed Academy's 10+ years of chess excellence, global FIDE grandmasters & coaches, and proven methodology for developing junior champions."
        keywords="about ChessMed Academy, chess coaching history, FIDE certified chess academy, global chess instructors"
        canonical="/about"
      />
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-16 items-center mb-32">
          <motion.div
            initial={{ opacity: 0, x: -30 }}
            animate={{ opacity: 1, x: 0 }}
          >
            <span className="section-label mb-6 inline-block">Our Story</span>
            <h1 className="text-5xl lg:text-7xl font-black mb-8 italic uppercase leading-none">A Decade of <span className="text-brand-accent">Excellence</span></h1>
            <p className="text-xl text-slate-400 font-medium mb-8 leading-relaxed">
              For over 10 years, ChessMed Academy has been at the forefront of online chess education. We have cultivated a community of learners who don't just play the game—they master it.
            </p>
            <div className="space-y-6">
              <div className="flex gap-4">
                <div className="w-12 h-12 rounded-xl bg-brand-accent/20 flex items-center justify-center flex-shrink-0">
                  <Globe className="text-brand-accent w-6 h-6" />
                </div>
                <div>
                  <h4 className="text-lg font-bold">Global Coaching Team</h4>
                  <p className="text-slate-500">Learn from FIDE-certified trainers and Grandmasters from around the globe.</p>
                </div>
              </div>
              <div className="flex gap-4">
                <div className="w-12 h-12 rounded-xl bg-brand-accent/20 flex items-center justify-center flex-shrink-0">
                  <MessageSquare className="text-brand-accent w-6 h-6" />
                </div>
                <div>
                  <h4 className="text-lg font-bold">Interactive Learning</h4>
                  <p className="text-slate-500">Our state-of-the-art virtual classrooms provide the most interactive experience in the world.</p>
                </div>
              </div>
            </div>
          </motion.div>
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="relative"
          >
            <img 
              src="https://images.unsplash.com/photo-1528819622765-d6bcf132f793?auto=format&fit=crop&q=80&w=800" 
              alt="About ChessMed" 
              className="rounded-3xl shadow-2xl border border-white/5"
            />
            <div className="absolute -bottom-10 -left-10 glass-card p-8 bg-brand-accent border-brand-accent shadow-2xl">
              <div className="text-4xl font-black italic">10+</div>
              <div className="text-[10px] font-black uppercase tracking-widest text-white/70">Years of Experience</div>
            </div>
          </motion.div>
        </div>
      </div>
    </div>
  );
}
