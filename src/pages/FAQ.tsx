import { motion, AnimatePresence } from 'motion/react';
import { Plus, Minus, Search, HelpCircle, MessageSquare } from 'lucide-react';
import { useState } from 'react';
import SEO from '../components/SEO';

const faqs = [
  {
    question: "Do you offer a trial class?",
    answer: "Yes, we offer a free 30-minute introductory session. This session includes a basics check, a small puzzle assessment, and a discussion with a coach to determine the child's level.",
    category: "General"
  },
  {
    question: "What is the recommended age to start?",
    answer: "We recommend starting as early as age 5. At this age, children have the cognitive ability to understand the rules and start developing logical thinking patterns.",
    category: "General"
  },
  {
    question: "Are classes one-on-one or in groups?",
    answer: "We offer both. Our Elite program is strictly 1-on-1 for rapid growth, while our Group Path features batches of 4-6 students for a collaborative and social learning environment.",
    category: "Programs"
  },
  {
    question: "How long is each session?",
    answer: "Standard sessions are 60 minutes long. For younger beginners (ages 5-6), we sometimes recommend 45-minute sessions to maintain peak focus.",
    category: "Programs"
  },
  {
    question: "Which platform do you use for classes?",
    answer: "We use our own custom interactive chess board integrated with high-quality video conferencing. This allows students and coaches to move pieces, draw arrows, and solve puzzles in real-time.",
    category: "Technical"
  },
  {
    question: "How do I track my child's progress?",
    answer: "Parents receive a monthly progress report detailing the student's rating growth, puzzle accuracy, and areas for improvement. You also have access to a dashboard to see their match history.",
    category: "Parenting"
  }
];

function FAQItem({ faq, isOpen, toggle }: any) {
  return (
    <div className="border-b border-slate-800 last:border-0">
      <button 
        onClick={toggle}
        className="w-full py-8 flex items-center justify-between text-left group"
      >
        <span className={`text-xl font-black italic uppercase tracking-tight transition-colors ${isOpen ? 'text-brand-accent' : 'text-white'}`}>
          {faq.question}
        </span>
        <div className={`w-10 h-10 rounded-xl flex items-center justify-center transition-all ${isOpen ? 'bg-brand-accent text-white rotate-180' : 'bg-slate-800 text-slate-500'}`}>
          {isOpen ? <Minus className="w-5 h-5" /> : <Plus className="w-5 h-5" />}
        </div>
      </button>
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.3, ease: "easeOut" }}
            className="overflow-hidden"
          >
            <div className="pb-8 text-slate-400 font-medium leading-relaxed max-w-3xl">
              {faq.answer}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default function FAQ() {
  const [openIndex, setOpenIndex] = useState<number | null>(0);
  const [searchQuery, setSearchQuery] = useState("");

  const filteredFaqs = faqs.filter(faq => 
    faq.question.toLowerCase().includes(searchQuery.toLowerCase()) ||
    faq.answer.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const faqSchema = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    "mainEntity": faqs.map(item => ({
      "@type": "Question",
      "name": item.question,
      "acceptedAnswer": {
        "@type": "Answer",
        "text": item.answer
      }
    }))
  };

  return (
    <div className="pt-32 pb-24 text-white">
      <SEO
        title="Frequently Asked Questions (FAQ) | ChessMed Academy"
        description="Find answers to common questions about online chess classes for kids, 1-on-1 coaching, free trial sessions, age recommendations, and platform tools."
        keywords="chess classes FAQ, online chess coaching questions, age for chess classes, chess academy support"
        canonical="/faq"
        schema={faqSchema}
      />
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-20">
          <span className="section-label mb-6 inline-block">Support Center</span>
          <h1 className="text-5xl lg:text-8xl font-black mb-8 italic uppercase leading-none">Got <span className="text-brand-accent">Questions?</span></h1>
          <p className="text-xl text-slate-400 font-medium">Everything you need to know about starting your child's chess journey with ChessMed.</p>
        </div>

        {/* Search */}
        <div className="relative mb-16 group">
          <Search className="absolute left-6 top-1/2 -translate-y-1/2 w-6 h-6 text-slate-500 group-focus-within:text-brand-accent transition-colors" />
          <input 
            type="text" 
            placeholder="Search for answers..." 
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-slate-800/40 border-2 border-slate-700 rounded-2xl pl-16 pr-8 py-5 focus:outline-none focus:border-brand-accent transition-all text-white font-bold text-lg"
          />
        </div>

        {/* FAQ List */}
        <div className="glass-card p-10 bg-slate-900/40 border-slate-800">
          {filteredFaqs.length > 0 ? (
            filteredFaqs.map((faq, i) => (
              <FAQItem 
                key={i} 
                faq={faq} 
                isOpen={openIndex === i} 
                toggle={() => setOpenIndex(openIndex === i ? null : i)} 
              />
            ))
          ) : (
            <div className="text-center py-20">
              <HelpCircle className="w-16 h-16 text-slate-700 mx-auto mb-6" />
              <p className="text-slate-400 font-bold">No questions found matching your search.</p>
            </div>
          )}
        </div>

        {/* Contact CTA */}
        <div className="mt-20 text-center glass-card p-12 border-slate-800 bg-slate-900/50">
          <h3 className="text-2xl font-black italic uppercase mb-4">Still need help?</h3>
          <p className="text-slate-500 mb-8 font-medium">Our support team is available via WhatsApp for instant assistance.</p>
          <a href="https://wa.me/919425782019" className="btn-primary inline-flex items-center gap-3">
             <MessageSquare className="w-5 h-5" /> Chat with Us
          </a>
        </div>
      </div>
    </div>
  );
}
