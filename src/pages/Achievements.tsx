import { motion } from 'motion/react';
import { Link } from 'react-router-dom';
import { Trophy, Star, TrendingUp, Medal, Target, Award } from 'lucide-react';
import SEO from '../components/SEO';

const achievements = [
  {
    name: "Aarav Sharma",
    age: 9,
    achievement: "National Under-11 Champion",
    eloGain: "+412",
    title: "Rising Phenom",
    image: "/aarav.jpeg",
    desc: "Aarav mastered tactical pattern recognition in our Mastery program, leading to a stunning victory in the Nationals."
  },
  {
    name: "Serafina Chen",
    age: 12,
    achievement: "Qualified for World Youth Championship",
    eloGain: "+325",
    title: "Grandmaster Track",
    image: "/serafina.jpeg",
    desc: "Serafina's opening repertoire was rebuilt from scratch by our FIDE coaches, yielding a 70% win rate this season."
  }
];

const highlights = [
  { icon: Trophy, label: "Tournament Wins", value: "450+" },
  { icon: TrendingUp, label: "Avg ELO Gain", value: "320" },
  { icon: Star, label: "FIDE Rated Students", value: "120+" },
  { icon: Medal, label: "Podium Finishes", value: "850+" }
];

export default function Achievements() {
  return (
    <div className="pt-32 pb-24 text-white">
      <SEO
        title="Student Achievements & FIDE Ratings | Hall of Fame | ChessMed"
        description="Discover the milestones and tournament victories of ChessMed Academy students. Over 450+ tournament wins, +320 avg ELO gain, and international podium finishes."
        keywords="chess student achievements, FIDE rated students, chess champions, youth chess tournament results, ChessMed hall of fame"
        canonical="/student-achievements"
      />
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-20">
          <span className="section-label mb-6 inline-block">The Results Speak</span>
          <h1 className="text-5xl lg:text-8xl font-black mb-8 italic uppercase leading-none">Hall of <span className="text-brand-accent">Fame</span></h1>
          <p className="text-xl text-slate-400 max-w-2xl mx-auto font-medium">Celebrate the incredible journeys of our students who are redefining excellence on the global chess stage.</p>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-8 mb-32">
          {highlights.map((item, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.1 }}
              className="glass-card p-10 text-center flex flex-col items-center gap-4 bg-slate-800/40 border-slate-700 hover:border-brand-accent transition-all group"
            >
              <div className="w-16 h-16 bg-brand-accent/10 rounded-2xl flex items-center justify-center group-hover:bg-brand-accent group-hover:text-white transition-all">
                <item.icon className="w-8 h-8 text-brand-accent group-hover:text-white transition-colors" />
              </div>
              <div>
                <div className="text-3xl font-black italic mb-1">{item.value}</div>
                <div className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-500">{item.label}</div>
              </div>
            </motion.div>
          ))}
        </div>

        {/* Main Achievement Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-12">
          {achievements.map((student, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, scale: 0.95 }}
              whileInView={{ opacity: 1, scale: 1 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.1 }}
              className="glass-card overflow-hidden group border-slate-700 bg-slate-900/60"
            >
              <div className="relative h-64 overflow-hidden">
                <img 
                  src={student.image} 
                  alt={student.name} 
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110" 
                />
                <div className="absolute inset-0 bg-gradient-to-t from-slate-900 via-transparent to-transparent" />
                <div className="absolute bottom-6 left-6 flex items-center gap-3">
                  <div className="bg-brand-accent text-white font-black text-[10px] px-3 py-1 rounded-full uppercase tracking-widest">{student.title}</div>
                </div>
              </div>
              <div className="p-8">
                <div className="flex justify-between items-start mb-6">
                  <div>
                    <h3 className="text-2xl font-black italic uppercase leading-none mb-1">{student.name}</h3>
                    <p className="text-slate-500 font-bold uppercase tracking-widest text-[10px]">Age {student.age}</p>
                  </div>
                  <div className="text-brand-accent font-black text-xl italic">{student.eloGain} ELO</div>
                </div>
                
                <div className="flex items-center gap-3 p-4 bg-white/5 rounded-xl mb-6 border border-white/5">
                  <Medal className="w-5 h-5 text-brand-gold" />
                  <p className="text-white font-bold text-sm tracking-tight">{student.achievement}</p>
                </div>

                <p className="text-slate-400 text-sm leading-relaxed mb-8">"{student.desc}"</p>
                
                <div className="h-1 w-full bg-slate-800 rounded-full overflow-hidden">
                  <motion.div 
                    initial={{ width: 0 }}
                    whileInView={{ width: "100%" }}
                    transition={{ duration: 1.5, delay: 0.5 }}
                    className="h-full bg-brand-accent" 
                  />
                </div>
              </div>
            </motion.div>
          ))}
        </div>

        {/* Closing CTA */}
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="mt-32 text-center relative z-10"
        >
          <h2 className="text-4xl font-black mb-8 italic uppercase tracking-tighter">Your Child Could Be <span className="text-brand-accent">Next</span></h2>
          <div className="flex justify-center">
            <Link to="/book-free-trial" className="btn-primary inline-flex items-center gap-3 py-6 px-12 text-lg shadow-2xl shadow-brand-accent/30 relative z-20">
              Start Your Success Story
            </Link>
          </div>
        </motion.div>
      </div>
    </div>
  );
}
