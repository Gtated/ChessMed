import { motion } from 'motion/react';
import { Mail, Phone, MessageSquare, MapPin, Globe, ArrowRight, Instagram, Send, Check } from 'lucide-react';
import React, { useState } from 'react';
import { addLead } from '../lib/firebase';
import SEO from '../components/SEO';

export default function Contact() {
  const [submitted, setSubmitted] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [whatsappConsent, setWhatsappConsent] = useState(true);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setIsSubmitting(true);

    const formData = new FormData(e.currentTarget);
    const data = {
      parentName: formData.get('name'),
      email: formData.get('email'),
      message: formData.get('message'),
      subject: formData.get('subject'),
      whatsappConsent: whatsappConsent,
      source: 'contact_form'
    };

    try {
      await addLead(data);
      setSubmitted(true);
    } catch (error) {
      console.error("Contact submission failed:", error);
      alert("Something went wrong. Please try again or contact us via WhatsApp.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="pt-32 pb-24 text-white">
      <SEO
        title="Contact ChessMed Academy | Support & Coach Inquiries"
        description="Contact ChessMed Academy support for enrollment inquiries, tournament assistance, and curriculum advice. Available via WhatsApp, Email, and Phone."
        keywords="contact ChessMed Academy, chess coach inquiries, chess academy WhatsApp support, chess coaching phone number"
        canonical="/contact"
      />
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-20">
          <h1 className="text-5xl lg:text-7xl font-bold mb-6 italic text-brand-gold">Get in Touch</h1>
          <p className="text-xl text-gray-400 max-w-2xl mx-auto">Have questions about our curriculum or coach pairings? Our team is available 24/7 across global time zones.</p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-16">
          {/* Contact Details */}
          <div className="lg:col-span-5 space-y-12">
            <div className="space-y-8">
              {[
                { icon: MessageSquare, title: "Quick Chat", text: "Reach us on WhatsApp for instant replies.", detail: "+91 9425782019", link: "https://wa.me/919425782019", color: "text-[#25D366]" },
                { icon: Mail, title: "Email Support", text: "Best for school partnerships & inquiries.", detail: "support@chessmed.com", link: "mailto:support@chessmed.com", color: "text-brand-accent" },
                { icon: Globe, title: "Working Hours", text: "Global support team active 24/7.", detail: "Monday - Sunday", color: "text-brand-gold" },
              ].map((item, i) => (
                <motion.a
                  key={i}
                  href={item.link}
                  initial={{ opacity: 0, x: -20 }}
                  whileInView={{ opacity: 1, x: 0 }}
                  transition={{ delay: i * 0.1 }}
                  className="flex gap-6 p-6 glass-card border-white/5 hover:border-brand-accent/20 transition-all group"
                >
                  <div className={`w-14 h-14 rounded-2xl bg-white/5 flex items-center justify-center flex-shrink-0 group-hover:scale-110 transition-transform ${item.color}`}>
                    <item.icon className="w-7 h-7" />
                  </div>
                  <div>
                    <h4 className="text-xl font-bold text-white mb-1">{item.title}</h4>
                    <p className="text-gray-500 text-sm mb-2">{item.text}</p>
                    <p className="text-brand-accent font-bold tracking-wide">{item.detail}</p>
                  </div>
                </motion.a>
              ))}
            </div>

            <div className="p-8 glass-card bg-brand-accent/5 border-brand-accent/20">
              <h4 className="text-lg font-bold mb-6 flex items-center gap-2">
                <MapPin className="text-brand-accent w-5 h-5" /> Global Headquarters
              </h4>
              <p className="text-gray-400 leading-relaxed mb-8">
                123 Mastery Plaza, Chess District,<br/>
                Suite 404, Delaware, DE 19801<br/>
                United States
              </p>
              <div className="flex gap-6">
                {[Instagram].map((Icon, i) => (
                  <a key={i} href="https://www.instagram.com/chess_medicine/" target="_blank" rel="noreferrer" className="text-gray-500 hover:text-white transition-colors">
                    <Icon className="w-5 h-5" />
                  </a>
                ))}
              </div>
            </div>
          </div>

          {/* Contact Form */}
          <div className="lg:col-span-7">
            {submitted ? (
              <motion.div 
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                className="glass-card p-12 text-center h-full flex flex-col justify-center items-center gap-6 border-brand-accent"
              >
                <div className="w-20 h-20 bg-brand-accent/20 rounded-full flex items-center justify-center text-brand-accent">
                  <Send className="w-10 h-10" />
                </div>
                <h2 className="text-3xl font-bold">Message Sent!</h2>
                <p className="text-gray-400">Thank you for reaching out. A ChessMed strategist will respond within 2-4 hours.</p>
                <button onClick={() => setSubmitted(false)} className="btn-secondary">Send another</button>
              </motion.div>
            ) : (
              <motion.form 
                onSubmit={handleSubmit}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="glass-card p-8 md:p-12 space-y-8"
              >
                <h3 className="text-2xl font-bold mb-4 underline underline-offset-8 decoration-brand-accent decoration-2">Send an Inquiry</h3>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                  <div className="space-y-3">
                    <label className="text-xs font-bold text-gray-500 uppercase tracking-widest px-1">Full Name</label>
                    <input name="name" required type="text" className="w-full bg-white/5 border border-white/10 rounded-xl px-5 py-4 focus:outline-none focus:border-brand-accent transition-colors" placeholder="Alex Rivera" />
                  </div>
                  <div className="space-y-3">
                    <label className="text-xs font-bold text-gray-500 uppercase tracking-widest px-1">Email Address</label>
                    <input name="email" required type="email" className="w-full bg-white/5 border border-white/10 rounded-xl px-5 py-4 focus:outline-none focus:border-brand-accent transition-colors" placeholder="alex@email.com" />
                  </div>
                </div>

                <div className="space-y-3">
                  <label className="text-xs font-bold text-gray-500 uppercase tracking-widest px-1">Subject</label>
                  <select name="subject" className="w-full bg-brand-secondary border border-white/10 rounded-xl px-5 py-4 focus:outline-none focus:border-brand-accent transition-colors appearance-none cursor-pointer">
                    <option>General Inquiry</option>
                    <option>Program Recommendation</option>
                    <option>School Partnerships</option>
                    <option>Technical Support</option>
                    <option>Careers / Coaching</option>
                  </select>
                </div>

                <div className="space-y-3">
                  <label className="text-xs font-bold text-gray-500 uppercase tracking-widest px-1">How can we help?</label>
                  <textarea name="message" required rows={5} className="w-full bg-white/5 border border-white/10 rounded-xl px-5 py-4 focus:outline-none focus:border-brand-accent transition-colors resize-none" placeholder="Tell us about your chess goals..."></textarea>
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
                      <MessageSquare className="w-3.5 h-3.5 text-[#25D366]" /> Contact me on WhatsApp
                    </span>
                    <p className="text-slate-400 mt-0.5 text-[11px]">
                      I consent to receive timely answers and updates from ChessMed consultants on WhatsApp.
                    </p>
                  </div>
                </div>

                <button disabled={isSubmitting} type="submit" className="w-full btn-primary py-5 text-xl flex items-center justify-center gap-3 disabled:opacity-50">
                  {isSubmitting ? "Sending..." : "Send Message"} <Send className={`w-6 h-6 ${isSubmitting ? "animate-pulse" : ""}`} />
                </button>

                <p className="text-center text-xs text-gray-500 font-medium">
                  We typically respond to inquiries within 4 working hours.
                </p>
              </motion.form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
