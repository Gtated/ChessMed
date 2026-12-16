import { motion } from 'motion/react';
import { Calendar, User, ArrowRight, Search, Tag } from 'lucide-react';
import { Link } from 'react-router-dom';
import SEO from '../components/SEO';
import { BLOG_ARTICLES } from '../data/blogArticles';

const categories = ["All", "Strategy", "Parenting", "Tournaments", "Beginners", "Psychology"];

// Articles live in src/data/blogArticles.ts (also used by the article pages)
const posts = BLOG_ARTICLES;

export default function Blog() {
  return (
    <div className="pt-32 pb-24 text-white">
      <SEO
        title="Chess Strategy, Openings & Training Blog | ChessMed Academy"
        description="Read expert articles on chess opening preparation, tournament psychology, tactical calculation, and cognitive benefits of chess for children."
        keywords="chess blog, chess tips for beginners, best chess openings 2026, tournament preparation guide, chess psychology, cognitive benefits of chess"
        canonical="/blog"
      />
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Header Section */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-12 mb-20">
          <div className="max-w-2xl">
            <span className="section-label mb-6 inline-block">Insights & Mastery</span>
            <h1 className="text-5xl lg:text-8xl font-black mb-8 italic uppercase leading-none">The <span className="text-brand-accent">Master's</span> <br/>Notes</h1>
            <p className="text-xl text-slate-400 font-medium leading-relaxed">Deep dives into chess theory, youth psychology, and tournament strategy from the world's most experienced coaches.</p>
          </div>
          
          {/* Search Bar */}
          <div className="relative group w-full lg:w-96">
            <Search className="absolute left-5 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-500 group-focus-within:text-brand-accent transition-colors" />
            <input 
              type="text" 
              placeholder="Search articles..." 
              className="w-full bg-slate-800/40 border border-slate-700 rounded-2xl pl-14 pr-6 py-4 focus:outline-none focus:border-brand-accent transition-all text-white font-bold"
            />
          </div>
        </div>

        {/* Categories Bar */}
        <div className="flex flex-wrap gap-4 mb-16">
          {categories.map((cat, i) => (
            <button key={i} className={`px-6 py-2 rounded-full text-xs font-black uppercase tracking-widest transition-all ${i === 0 ? 'bg-brand-accent text-white' : 'bg-slate-800 text-slate-400 hover:bg-slate-700'}`}>
              {cat}
            </button>
          ))}
        </div>

        {/* Blog Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-2 gap-12 mb-24">
          {posts.map((post, i) => (
            <motion.article
              key={i}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.1 }}
              className="glass-card group flex flex-col md:flex-row overflow-hidden border-slate-700 hover:border-brand-accent/50 transition-all bg-slate-900/60"
            >
              <div className="w-full md:w-2/5 h-64 md:h-auto overflow-hidden">
                <img src={post.image} alt={post.title} className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110" />
              </div>
              <div className="p-8 md:p-10 w-full md:w-3/5 flex flex-col">
                <div className="flex items-center gap-3 mb-4">
                  <span className="text-brand-accent text-[10px] font-black uppercase tracking-widest">{post.category}</span>
                  <span className="w-1 h-1 bg-slate-700 rounded-full" />
                  <span className="text-slate-500 text-[10px] font-black uppercase tracking-widest">{post.date}</span>
                </div>
                <h2 className="text-2xl font-black mb-4 uppercase italic leading-tight group-hover:text-brand-accent transition-colors">{post.title}</h2>
                <p className="text-slate-400 text-sm font-medium leading-relaxed mb-8 flex-grow">{post.excerpt}</p>
                
                <div className="flex items-center justify-between mt-auto pt-6 border-t border-white/5">
                  <div className="flex items-center gap-2">
                    <User className="w-4 h-4 text-slate-500" />
                    <span className="text-xs font-bold text-white">{post.author}</span>
                  </div>
                  <Link to={`/blog/${post.slug}`} className="text-brand-accent hover:scale-110 transition-transform">
                    <ArrowRight className="w-6 h-6" />
                  </Link>
                </div>
              </div>
            </motion.article>
          ))}
        </div>

        {/* Newsletter Inset */}
        <motion.div 
          initial={{ opacity: 0, scale: 0.98 }}
          whileInView={{ opacity: 1, scale: 1 }}
          viewport={{ once: true }}
          className="glass-card p-12 md:p-16 border-brand-accent/20 bg-brand-accent/5 relative overflow-hidden text-center"
        >
          <div className="absolute -right-20 -top-20 w-64 h-64 bg-brand-accent/10 rounded-full blur-3xl" />
          <div className="relative z-10 max-w-2xl mx-auto">
            <h2 className="text-4xl font-black mb-6 italic uppercase tracking-tighter">Get Weekly Strategy Deeps</h2>
            <p className="text-slate-400 font-medium mb-10 leading-relaxed">Join 15,000+ parents and students receiving our weekly opening masterclasses and tactical puzzles.</p>
            <div className="flex flex-col sm:flex-row gap-4">
              <input type="email" placeholder="Your best email" className="flex-grow bg-slate-900/80 border border-slate-700 rounded-xl px-6 py-4 focus:outline-none focus:border-brand-accent text-white font-bold" />
              <button className="btn-primary">Join Newsletter</button>
            </div>
          </div>
        </motion.div>

      </div>
    </div>
  );
}
