import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { User, Mail, Tag, MessageSquare, CheckCircle2, MessageCircle, Loader2 } from 'lucide-react';
import { usePlayAuth } from '../../context/PlayAuthContext';
import { addLead } from '../../lib/firebase';
import { haptics } from '../../lib/haptics';
import { GameHeader } from '../gameUi';
import { Field, Checkbox, INPUT, WHATSAPP_URL, SUPPORT_EMAIL, isEmail, openExternal } from '../forms';

const SUBJECTS = ['General Inquiry', 'App or Game Help', 'Prizes & Orders', 'Program Recommendation', 'School Partnerships', 'Careers / Coaching'];

/**
 * Contact us, inside the app. Saves the same lead as the website's /contact form (addLead, source "contact_form"),
 * so it shows under Contact Msgs in the admin page. WhatsApp and email open those apps directly.
 */
export default function ContactScreen() {
  const navigate = useNavigate();
  const { user, userProfile: p } = usePlayAuth();

  const [name, setName] = useState(p?.fullName || p?.username || '');
  const [email, setEmail] = useState(p?.email || user?.email || '');
  const [subject, setSubject] = useState(SUBJECTS[0]);
  const [message, setMessage] = useState('');
  const [whatsapp, setWhatsapp] = useState(true);
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  const [done, setDone] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (sending) return;
    if (name.trim().length < 2) return setError('Please enter your name.');
    if (!isEmail(email)) return setError('Please enter a valid email.');
    if (message.trim().length < 5) return setError('Please write your message.');
    setError('');
    setSending(true);
    haptics.medium();
    try {
      await addLead({
        parentName: name.trim(),
        email: email.trim(),
        subject,
        message: message.trim().slice(0, 2000),
        whatsappConsent: whatsapp,
        source: 'contact_form',
        channel: 'android_app',
        ...(user && !user.isAnonymous ? { userId: user.uid } : {}),
      });
      setDone(true);
    } catch {
      setError('Couldn’t send your message. Check your connection and try again.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="pb-10">
      <GameHeader title="Contact us" subtitle="We usually reply within a day" />

      {/* Quick ways to reach us */}
      <div className="mx-4 grid grid-cols-2 gap-3">
        <button onClick={() => { haptics.light(); openExternal(WHATSAPP_URL); }} className="native-press rounded-2xl p-4 text-left bg-[#25D366]/10 border border-[#25D366]/30">
          <MessageCircle className="w-6 h-6 text-[#25D366]" />
          <span className="mt-2 block font-bold text-white">WhatsApp</span>
          <span className="block text-xs text-slate-400">Fastest reply</span>
        </button>
        <button onClick={() => { haptics.light(); openExternal(`mailto:${SUPPORT_EMAIL}`); }} className="native-press rounded-2xl p-4 text-left bg-slate-900/80 border border-slate-800">
          <Mail className="w-6 h-6 text-green-400" />
          <span className="mt-2 block font-bold text-white">Email</span>
          <span className="block text-xs text-slate-400 truncate">{SUPPORT_EMAIL}</span>
        </button>
      </div>

      {done ? (
        <div className="mx-4 mt-4 rounded-2xl bg-slate-900/80 border border-slate-800 p-6 text-center">
          <CheckCircle2 className="w-14 h-14 mx-auto text-green-400" />
          <p className="mt-3 text-xl font-extrabold text-white">Message sent!</p>
          <p className="mt-1 text-sm text-slate-400">Thanks for writing to ChessMed. We’ll get back to you at {email.trim()}.</p>
          <button onClick={() => { haptics.light(); navigate('/me', { replace: true }); }} className="native-press mt-5 w-full py-3 rounded-xl border border-slate-700 text-slate-200 font-semibold">
            Back to profile
          </button>
        </div>
      ) : (
        <form onSubmit={submit} className="mx-4 mt-4 rounded-2xl bg-slate-900/80 border border-slate-800 p-4 space-y-4" noValidate>
          <p className="text-sm font-semibold text-white">Or send us a message</p>
          <Field icon={<User className="w-4 h-4" />} label="Your name">
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Arjun Sharma" autoComplete="name" className={INPUT} />
          </Field>
          <Field icon={<Mail className="w-4 h-4" />} label="Email">
            <input value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" type="email" autoComplete="email" className={INPUT} />
          </Field>
          <Field icon={<Tag className="w-4 h-4" />} label="Topic">
            <select value={subject} onChange={(e) => setSubject(e.target.value)} className={INPUT}>
              {SUBJECTS.map((s) => <option key={s}>{s}</option>)}
            </select>
          </Field>
          <Field icon={<MessageSquare className="w-4 h-4" />} label="How can we help?">
            <textarea value={message} onChange={(e) => setMessage(e.target.value)} rows={5} maxLength={2000} placeholder="Tell us what you need…" className={`${INPUT} resize-none`} />
          </Field>
          <Checkbox checked={whatsapp} onChange={setWhatsapp}>You can reply to me on WhatsApp</Checkbox>

          {error && <p className="text-sm text-rose-400" role="alert">{error}</p>}

          <button type="submit" disabled={sending} className="native-press w-full py-3.5 rounded-xl bg-green-500 text-slate-950 font-extrabold flex items-center justify-center gap-2 disabled:opacity-60">
            {sending ? <><Loader2 className="w-5 h-5 animate-spin" /> Sending…</> : 'Send message'}
          </button>
        </form>
      )}
    </div>
  );
}
