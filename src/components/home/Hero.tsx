import { motion } from 'motion/react';
import { Link } from 'react-router-dom';
import { Trophy, Users, Globe, BarChart, ArrowRight, MessageSquare, Zap } from 'lucide-react';

export default function Hero() {
  return (
    <section className="relative pt-32 pb-20 lg:pt-48 lg:pb-32 overflow-hidden">
      {/* Background Orbs */}
      <div className="absolute top-0 right-0 -translate-y-1/4 translate-x-1/4 w-[600px] h-[600px] bg-brand-accent/10 rounded-full blur-[120px] pointer-events-none" />
      <div className="absolute bottom-0 left-0 translate-y-1/4 -translate-x-1/4 w-[500px] h-[500px] bg-brand-gold/5 rounded-full blur-[100px] pointer-events-none" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <motion.div
            initial={{ opacity: 0, x: -50 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.8, ease: "easeOut" }}
            className="lg:col-span-7"
          >
            <div className="flex flex-wrap items-center gap-x-4 gap-y-3 mb-8">
              <span className="section-label whitespace-nowrap text-[10px] sm:text-xs">10+ Years of Excellence</span>
              <div className="flex -space-x-1.5 shrink-0">
                {[1, 2, 3].map(i => (
                  <div key={i} className="w-6 h-6 sm:w-8 sm:h-8 rounded-full border-2 border-brand-primary bg-slate-705" />
                ))}
              </div>
              <span className="text-[10px] sm:text-xs font-bold text-slate-500 uppercase tracking-widest whitespace-nowrap">Global FIDE Coaches</span>
            </div>

            <motion.div 
               initial={{ opacity: 0, y: 10 }}
               animate={{ opacity: 1, y: 0 }}
               transition={{ delay: 0.5 }}
               className="mb-4"
            >
              <Link to="/tournament-registration" className="inline-flex items-center gap-2 bg-brand-accent/10 border border-brand-accent/30 px-4.5 py-1.5 rounded-full hover:bg-brand-accent/20 transition-all max-w-full overflow-hidden">
                <Trophy className="w-3.5 h-3.5 text-brand-accent shrink-0" />
                <span className="text-[9px] sm:text-[10px] font-black uppercase tracking-widest text-brand-accent truncate">Grand Arena • October 25th • 11:00 AM IST ♟️</span>
                <span className="text-[8px] bg-red-500/80 text-white px-2 py-0.5 rounded font-black uppercase tracking-normal">ENTRIES CLOSED</span>
              </Link>
            </motion.div>
            
            <h1 className="text-5xl xs:text-6xl sm:text-[100px] lg:text-[110px] xl:text-[120px] font-black leading-[0.85] mb-8 text-white tracking-tighter italic break-words">
              BUILD<br/><span className="text-brand-accent italic">STRATEGIC</span><br/>THINKERS
            </h1>
            
            <p className="text-xl text-slate-400 mb-10 leading-relaxed max-w-lg">
              Online elite chess coaching for ambitious children. Over a decade of excellence with the best coaches around the globe and best-in-class interactive classes.
            </p>

            <div className="flex flex-col sm:flex-row items-center gap-8">
              <Link to="/book-free-trial" className="group flex items-center gap-4 bg-brand-accent hover:bg-brand-accent-hover text-white p-1 pr-8 rounded-full transition-all shadow-2xl shadow-brand-accent/30">
                <div className="w-12 h-12 bg-white/20 rounded-full flex items-center justify-center">
                  <ArrowRight className="w-6 h-6" />
                </div>
                <span className="font-black uppercase tracking-widest text-sm">Get Started Today</span>
              </Link>

              <a href="https://wa.me/919425782019" className="flex items-center gap-3 text-white hover:text-brand-accent transition-colors group">
                <div className="w-12 h-12 border border-slate-700 rounded-full flex items-center justify-center group-hover:border-brand-accent transition-colors">
                  <MessageSquare className="w-5 h-5" />
                </div>
                <span className="text-xs font-black uppercase tracking-widest">WhatsApp Us</span>
              </a>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 1, ease: "easeOut", delay: 0.2 }}
            className="lg:col-span-5 flex flex-col gap-6"
          >
            {/* Top Achievement Card */}
            <div className="glass-card p-8 border-slate-700 bg-slate-800/60 relative overflow-hidden group">
               <div className="absolute right-0 top-0 w-32 h-32 opacity-40 group-hover:opacity-70 transition-opacity">
                  <img 
                    src="/aarav.jpeg" 
                    alt="Aarav S." 
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover rounded-bl-full"
                  />
               </div>
               <div className="absolute -right-4 -top-4 w-24 h-24 bg-brand-gold/20 rounded-full blur-2xl font-black" />
               <div className="flex justify-between items-start mb-6 relative z-10">
                  <div>
                    <p className="text-[10px] uppercase font-black tracking-[0.2em] text-brand-gold mb-1">Rising Star</p>
                     <h3 className="text-2xl font-black text-white italic">Aarav S. <span className="text-slate-500 font-normal">Age 9</span></h3>
                  </div>
                  <div className="bg-white/10 px-4 py-2 rounded-xl text-xl font-black tracking-tighter text-brand-accent">+412 ELO</div>
               </div>
               <div className="flex gap-2 mb-4">
                  <div className="h-2 flex-grow bg-slate-700 rounded-full overflow-hidden">
                     <motion.div 
                        initial={{ width: 0 }}
                        animate={{ width: "95%" }}
                        transition={{ duration: 2, delay: 1 }}
                        className="h-full bg-brand-accent" 
                     />
                  </div>
               </div>
               <p className="text-sm text-slate-400 italic font-medium leading-relaxed">
                 "Aarav moved from Beginner to National level in just 6 months with ChessMed's Grandmaster curriculum."
               </p>
            </div>

            {/* Program Grid Dashboard Style */}
            <div className="grid grid-cols-2 gap-4">
               <Link to="/foundation" className="glass-card p-6 bg-slate-900/50 hover:border-blue-400 transition-all cursor-pointer group">
                  <div className="w-12 h-12 rounded-xl bg-blue-500/20 text-blue-400 flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
                    <Zap className="w-6 h-6" />
                  </div>
                  <h4 className="text-sm font-black text-white mb-1 uppercase italic tracking-wider">Foundation</h4>
                  <p className="text-[10px] text-slate-500 font-bold uppercase tracking-tighter">Ages 5-8 • 1-on-1 Only</p>
               </Link>
               <Link to="/play-zone" className="glass-card p-6 bg-slate-900/50 hover:border-emerald-400 transition-all cursor-pointer group">
                  <div className="w-12 h-12 rounded-xl bg-emerald-500/10 text-emerald-400 flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
                    <Trophy className="w-6 h-6" />
                  </div>
                  <h4 className="text-sm font-black text-white mb-1 uppercase italic tracking-wider">Play Zone 🎮</h4>
                  <p className="text-[10px] text-slate-500 font-bold uppercase tracking-tighter">Free games · Earn XP &amp; titles</p>
               </Link>
               <Link to="/book-free-trial" className="glass-card p-6 bg-slate-900/50 hover:border-brand-gold transition-all cursor-pointer col-span-2 relative overflow-hidden group">
                  <div className="flex items-center gap-6">
                    <div className="w-12 h-12 rounded-xl bg-brand-gold/20 text-brand-gold flex items-center justify-center group-hover:scale-110 transition-transform">
                      <Users className="w-6 h-6" />
                    </div>
                    <div>
                      <h4 className="text-base font-black text-white uppercase italic tracking-wider">1-on-1 Grandmaster Coaching</h4>
                      <p className="text-[10px] text-slate-500 font-bold uppercase tracking-tighter">Personalized Roadmap with FIDE Trainers</p>
                    </div>
                  </div>
               </Link>
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
}

function ChevronRight({ className }: { className?: string }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}><path d="m9 18 6-6-6-6"/></svg>
  );
}
