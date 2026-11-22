import { motion } from 'motion/react';
import { ShieldCheck, MessageSquare, Clock, Globe, ArrowRight, Loader2, Check } from 'lucide-react';
import React, { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { addLead } from '../lib/firebase';
import { cleanPhone, phoneError, phoneMaxLen } from '../lib/phone';
import SEO from '../components/SEO';

const countries = [
  { name: "India", code: "+91" },
  { name: "United States", code: "+1" },
  { name: "United Kingdom", code: "+44" },
  { name: "United Arab Emirates", code: "+971" },
  { name: "Australia", code: "+61" },
  { name: "Canada", code: "+1" },
  { name: "Singapore", code: "+65" },
  { name: "Qatar", code: "+974" },
  { name: "Saudi Arabia", code: "+966" },
  { name: "Germany", code: "+49" },
  { name: "France", code: "+33" },
  { name: "Malaysia", code: "+60" },
  { name: "New Zealand", code: "+64" },
  { name: "Ireland", code: "+353" },
  { name: "South Africa", code: "+27" },
].sort((a, b) => a.name.localeCompare(b.name));

const timeSlots: string[] = [];
for (let h = 0; h < 24; h++) {
  const ampm = h < 12 ? 'AM' : 'PM';
  const displayHour = h % 12 === 0 ? 12 : h % 12;
  timeSlots.push(`${displayHour}:00 ${ampm}`);
  timeSlots.push(`${displayHour}:30 ${ampm}`);
}

const getTodayDateString = () => {
  const today = new Date();
  const yyyy = today.getFullYear();
  const mm = String(today.getMonth() + 1).padStart(2, '0');
  const dd = String(today.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
};

export default function BookFreeTrial() {
  const [searchParams] = useSearchParams();
  const isTournamentPrep = searchParams.get('source') === 'tournament_prep';

  const [submitted, setSubmitted] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submittedData, setSubmittedData] = useState<any>(null);
  const [whatsappConsent, setWhatsappConsent] = useState(true);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isSubmitting) return;
    setIsSubmitting(true);

    const formData = new FormData(e.currentTarget);
    const phoneMsg = phoneError(String(formData.get('phone') || ''), String(formData.get('countryCode') || ''));
    if (phoneMsg) {
      alert(phoneMsg);
      setIsSubmitting(false);
      return;
    }
    const data = {
      parentName: formData.get('parentName'),
      studentAge: formData.get('studentAge'),
      email: formData.get('email'),
      countryCode: formData.get('countryCode'),
      phone: formData.get('phone'),
      chessLevel: formData.get('chessLevel'),
      country: formData.get('country'),
      preferredDate: formData.get('preferredDate'),
      preferredTimeSlot: formData.get('preferredTimeSlot'),
      whatsappConsent: whatsappConsent,
      source: isTournamentPrep ? 'tournament_prep_demo' : 'trial_form'
    };

    try {
      await addLead(data);
      setSubmittedData(data);
      setSubmitted(true);
    } catch (error) {
      console.error("Trial submission failed:", error);
      alert("Submission failed. Please try again or contact us via WhatsApp.");
    } finally {
      setIsSubmitting(false);
    }
  };

  if (submitted) {
    const waMessage = `Hello ChessMed Academy! ♟️\n\nI just booked a Free ${isTournamentPrep ? 'Tournament Prep ' : ''}Trial Class on your website! 🎉\n\n*My Details:*\n• *Name:* ${submittedData?.parentName || 'N/A'}\n• *Student Age:* ${submittedData?.studentAge || 'N/A'}\n• *Chess Level:* ${submittedData?.chessLevel || 'Beginner'}\n• *Country:* ${submittedData?.country || 'N/A'}\n• *Preferred Date:* ${submittedData?.preferredDate || 'N/A'}\n• *Preferred Time Slot:* ${submittedData?.preferredTimeSlot || 'N/A'}\n\nPlease help me schedule my 1-on-1 trial session. Thank you!`;
    const waUrl = `https://wa.me/919425782019?text=${encodeURIComponent(waMessage)}`;

    return (
      <div className="pt-40 pb-20 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
        <motion.div 
          initial={{ scale: 0.9, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          className="glass-card p-12 max-w-2xl mx-auto border-brand-accent shadow-2xl shadow-brand-accent/20"
        >
          <div className="w-20 h-20 bg-brand-accent/20 rounded-full flex items-center justify-center mx-auto mb-8">
            <ShieldCheck className="text-brand-accent w-10 h-10" />
          </div>
          <h1 className="text-4xl font-bold mb-4">You're on the list!</h1>
          <p className="text-xl text-gray-400 mb-8">Our education consultant will contact you within the next 4 working hours to schedule your session.</p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <a href="/" className="btn-secondary">Return Home</a>
            <a href={waUrl} target="_blank" rel="noopener noreferrer" className="btn-gold flex items-center justify-center gap-2">
              <MessageSquare className="w-5 h-5" /> Chat on WhatsApp Now
            </a>
          </div>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="pt-32 pb-20">
      <SEO
        title="Book a Free 1-on-1 Chess Demo Class | ChessMed Academy"
        description="Book a free 30-minute 1-on-1 chess trial session for your child with our FIDE-rated coaches. Professional skill level assessment and customized learning roadmap."
        keywords="free chess demo class, book free chess trial, online chess coaching trial, chess demo for kids, FIDE chess coach trial, learn chess for beginners"
        canonical="/book-free-trial"
      />
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-16 items-start">
          
          {/* Left Column - Info */}
          <motion.div
            initial={{ opacity: 0, x: -30 }}
            animate={{ opacity: 1, x: 0 }}
          >
            <h1 className="text-5xl lg:text-6xl font-bold mb-8 leading-tight italic text-brand-accent">
              Start Your Child's <br/>Chess Journey Today.
            </h1>
            <p className="text-xl text-gray-400 mb-12 leading-relaxed">
              Experience the ChessMed difference with a 30-minute 1-on-1 trial session. No credit card required, just a passion for mastery.
            </p>

            <div className="space-y-8 mb-12">
              {[
                { icon: ShieldCheck, title: "Skill Assessment", text: "Get an professional evaluation of your current skill level." },
                { icon: Globe, title: "Global Training", text: "Learn from FIDE certified coaches from across the globe." },
                { icon: Clock, title: "Flexible Timings", text: "We adjust to your time zone and schedule." },
              ].map((item, i) => (
                <div key={i} className="flex gap-4">
                  <div className="w-12 h-12 bg-brand-accent/10 rounded-xl flex items-center justify-center flex-shrink-0">
                    <item.icon className="text-brand-accent w-6 h-6" />
                  </div>
                  <div>
                    <h4 className="text-lg font-bold text-white mb-1">{item.title}</h4>
                    <p className="text-gray-500">{item.text}</p>
                  </div>
                </div>
              ))}
            </div>

            <div className="glass-card p-6 border-brand-gold/30">
              <p className="text-gray-400 text-sm mb-4 leading-relaxed italic">
                "Finding a structured academy was tough until we found ChessMed. The level assessment was spot-on and my son is now competing in state matches."
              </p>
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-brand-gold/20 flex items-center justify-center text-brand-gold font-bold">M</div>
                <div>
                  <p className="text-white font-bold text-sm">Melissa Wright</p>
                  <p className="text-gray-500 text-xs">Parent, United Kingdom</p>
                </div>
              </div>
            </div>
          </motion.div>

          {/* Right Column - Form */}
          <motion.div
            initial={{ opacity: 0, x: 30 }}
            animate={{ opacity: 1, x: 0 }}
            className="glass-card p-8 md:p-12 border-white/10"
          >
            <h3 className="text-2xl font-bold mb-6 text-center underline decoration-brand-accent underline-offset-8">
              {isTournamentPrep ? 'Tournament Prep Demo Class' : 'Trial Registration'}
            </h3>

            {isTournamentPrep && (
              <div className="mb-6 p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-center gap-3 text-left">
                <span className="text-2xl shrink-0">🏆</span>
                <div>
                  <span className="text-[10px] font-black uppercase tracking-wider text-amber-400 block">Sunday Rapid Championship Prep</span>
                  <p className="text-xs text-slate-200 mt-0.5 leading-relaxed">
                    Book your free 30-min 1-on-1 demo session with our master coach to sharpen your rapid openings, tactics & time management before the tournament!
                  </p>
                </div>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <label className="text-xs font-bold text-gray-500 uppercase tracking-widest px-1">Parent Name</label>
                  <input name="parentName" required type="text" className="w-full bg-white/5 border border-white/10 rounded-xl px-5 py-3 focus:outline-none focus:border-brand-accent text-white" placeholder="John Doe" />
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-bold text-gray-500 uppercase tracking-widest px-1">Student Age</label>
                  <input name="studentAge" required type="number" min="4" max="20" className="w-full bg-white/5 border border-white/10 rounded-xl px-5 py-3 focus:outline-none focus:border-brand-accent text-white" placeholder="8" />
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-xs font-bold text-gray-500 uppercase tracking-widest px-1">Email Address</label>
                <input name="email" required type="email" className="w-full bg-white/5 border border-white/10 rounded-xl px-5 py-3 focus:outline-none focus:border-brand-accent text-white" placeholder="john@example.com" />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
                <div className="sm:col-span-1 space-y-2">
                  <label className="text-xs font-bold text-gray-500 uppercase tracking-widest px-1">Code</label>
                  <select name="countryCode" defaultValue="+91" onChange={(e) => {
                    const phoneEl = e.currentTarget.form?.elements.namedItem('phone') as HTMLInputElement | null;
                    if (phoneEl) { phoneEl.value = cleanPhone(phoneEl.value, e.currentTarget.value); phoneEl.maxLength = phoneMaxLen(e.currentTarget.value); }
                  }} className="w-full bg-slate-900 border border-white/10 rounded-xl px-4 py-3 focus:outline-none focus:border-brand-accent text-white appearance-none cursor-pointer">
                    {countries.map(c => (
                      <option key={c.name} value={c.code} className="bg-slate-900">{c.code} ({c.name})</option>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-2 space-y-2">
                  <label className="text-xs font-bold text-gray-500 uppercase tracking-widest px-1">Contact Number</label>
                  <input 
                    name="phone"
                    required 
                    type="text" 
                    inputMode="numeric"
                    pattern="[0-9]*" 
                    onInput={(e) => {
                      const codeEl = e.currentTarget.form?.elements.namedItem('countryCode') as HTMLSelectElement | null;
                      e.currentTarget.value = cleanPhone(e.currentTarget.value, codeEl?.value ?? '+91');
                    }}
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-5 py-3 focus:outline-none focus:border-brand-accent text-white" 
                    placeholder="9425782019" 
                  />
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-xs font-bold text-gray-500 uppercase tracking-widest px-1">Current Skill Level</label>
                <select name="chessLevel" className="w-full bg-slate-900 border border-white/10 rounded-xl px-5 py-3 focus:outline-none focus:border-brand-accent text-white appearance-none cursor-pointer">
                  <option className="bg-slate-900">Absolute Beginner</option>
                  <option className="bg-slate-900">Knows Piece Moves</option>
                  <option className="bg-slate-900">Played Casual Games</option>
                  <option className="bg-slate-900">Intermediate (Rated)</option>
                  <option className="bg-slate-900">Advanced Competitive</option>
                </select>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <label className="text-xs font-bold text-gray-500 uppercase tracking-widest px-1">Preferred Date</label>
                  <input
                    name="preferredDate"
                    required
                    type="date"
                    min={getTodayDateString()}
                    className="w-full bg-slate-900 border border-white/10 rounded-xl px-5 py-3 focus:outline-none focus:border-brand-accent text-white appearance-none cursor-pointer scheme-dark"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-bold text-gray-500 uppercase tracking-widest px-1">Preferred Time Slot</label>
                  <select name="preferredTimeSlot" required defaultValue="6:00 PM" className="w-full bg-slate-900 border border-white/10 rounded-xl px-5 py-3 focus:outline-none focus:border-brand-accent text-white appearance-none cursor-pointer">
                    <option value="" disabled>Select preferred slot</option>
                    {timeSlots.map(slot => (
                      <option key={slot} value={slot} className="bg-slate-900">{slot}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-xs font-bold text-gray-500 uppercase tracking-widest px-1">Country</label>
                <select name="country" defaultValue="India" className="w-full bg-slate-900 border border-white/10 rounded-xl px-5 py-3 focus:outline-none focus:border-brand-accent text-white appearance-none cursor-pointer">
                  {countries.map(c => (
                    <option key={c.name} value={c.name} className="bg-slate-900">{c.name}</option>
                  ))}
                </select>
              </div>

              {/* WhatsApp Consent Checkbox */}
              <div 
                onClick={() => setWhatsappConsent(!whatsappConsent)}
                className="flex items-start gap-3 p-3.5 bg-emerald-500/10 border border-emerald-500/30 rounded-xl cursor-pointer hover:bg-emerald-500/15 transition-all select-none group"
              >
                <div className={`mt-0.5 w-5 h-5 rounded-md flex items-center justify-center border transition-all flex-shrink-0 ${whatsappConsent ? 'bg-[#25D366] border-[#25D366] text-slate-950 shadow-sm shadow-[#25D366]/40' : 'bg-slate-900/80 border-slate-600'}`}>
                  {whatsappConsent && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                </div>
                <div className="text-xs leading-snug">
                  <span className="font-bold text-white flex items-center gap-1.5">
                    <MessageSquare className="w-3.5 h-3.5 text-[#25D366]" /> Get instant confirmation & updates on WhatsApp
                  </span>
                  <p className="text-slate-400 mt-0.5 text-[11px]">
                    I consent to receive trial class schedule details, coach pairings, and reminders via WhatsApp.
                  </p>
                </div>
              </div>

              <button disabled={isSubmitting} type="submit" className="w-full btn-primary py-5 text-xl flex items-center justify-center gap-3 disabled:opacity-50">
                {isSubmitting ? <Loader2 className="w-6 h-6 animate-spin" /> : "Book Free Trial Session"}
                {!isSubmitting && <ArrowRight className="w-6 h-6" />}
              </button>

              <div className="flex items-center justify-center gap-4 text-xs text-gray-500 font-medium">
                <span className="flex items-center gap-1"><ShieldCheck className="w-4 h-4 text-brand-accent" /> Secure Data</span>
                <span className="w-1 h-1 bg-gray-700 rounded-full" />
                <span className="flex items-center gap-1"><Clock className="w-4 h-4 text-brand-accent" /> Confirm in 4h</span>
              </div>
            </form>
          </motion.div>

        </div>
      </div>
    </div>
  );
}
