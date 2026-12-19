import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { User, Mail, Phone, Cake, Trophy, CalendarDays, Clock, CheckCircle2, MessageCircle, Loader2, Check, X } from 'lucide-react';
import { usePlayAuth } from '../../context/PlayAuthContext';
import { addLead } from '../../lib/firebase';
import { haptics } from '../../lib/haptics';
import { GameHeader } from '../gameUi';
import { Field, Checkbox, INPUT, PHONE_CODES, WHATSAPP_URL, isEmail, openExternal, cleanPhone, phoneError, phoneMaxLen, storedPhone } from '../../shared/ui/forms';

const LEVELS = ['Absolute Beginner', 'Knows Piece Moves', 'Played Casual Games', 'Intermediate (Rated)', 'Advanced Competitive'];

// Same slot labels as the website form (every 30 minutes), limited to sensible class hours.
const SLOTS: string[] = [];
for (let h = 7; h <= 22; h++) {
  const ampm = h < 12 ? 'AM' : 'PM';
  const hh = h % 12 === 0 ? 12 : h % 12;
  SLOTS.push(`${hh}:00 ${ampm}`, `${hh}:30 ${ampm}`);
}

const todayStr = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

type AutoField = 'name' | 'age' | 'email' | 'phone';

/**
 * Splits an account phone into a PHONE_CODES country code + digits for the form.
 * codeHint (the profile's countryCode) wins when it is one we offer; otherwise a "+<code>..." number is matched
 * against PHONE_CODES (longest first); otherwise +91.
 */
function splitPhone(raw: string | undefined | null, codeHint?: string | null): { code: string; phone: string } | null {
  const text = String(raw ?? '').trim();
  if (!text.replace(/\D/g, '')) return null;
  let code = codeHint && PHONE_CODES.includes(codeHint) ? codeHint : '';
  let rest = text;
  if (!code && text.startsWith('+')) {
    const digits = text.replace(/\D/g, '');
    const hit = [...PHONE_CODES].sort((a, b) => b.length - a.length).find((c) => digits.startsWith(c.slice(1)));
    if (hit) { code = hit; rest = digits.slice(hit.length - 1); }
  }
  if (!code) code = '+91';
  const phone = storedPhone(rest, code);
  return phone ? { code, phone } : null;
}

/**
 * Book a free trial class, inside the app (no website). Saves the same lead as the website's
 * /book-free-trial form (addLead, source "trial_form"), so it shows under Trial Demos in the admin page.
 */
export default function BookClassScreen() {
  const navigate = useNavigate();
  const { user, userProfile: p } = usePlayAuth();

  // Start empty; the effect below fills from the account when it arrives (the profile often loads a moment later).
  const [name, setName] = useState('');
  const [age, setAge] = useState('');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('+91');
  const [phone, setPhone] = useState('');
  // filled = came from the account; touched = the player edited it (never overwritten after that).
  const [filled, setFilled] = useState<Partial<Record<AutoField, boolean>>>({});
  const [touched, setTouched] = useState<Partial<Record<AutoField, boolean>>>({});
  const touch = (f: AutoField) => setTouched((t) => (t[f] ? t : { ...t, [f]: true }));

  // Fill each field from the account only if it is still empty and untouched. Only this booking (the lead)
  // uses these values; the saved profile is never changed here.
  useEffect(() => {
    if (!user) return;
    const got: Partial<Record<AutoField, boolean>> = {};
    const accName = (p?.fullName || user.displayName || '').trim();
    if (accName && !name && !touched.name) { setName(accName); got.name = true; }
    const accEmail = (p?.email || user.email || '').trim();
    if (accEmail && !email && !touched.email) { setEmail(accEmail); got.email = true; }
    const accPhone = splitPhone(p?.phone, p?.countryCode) || splitPhone(user.phoneNumber);
    if (accPhone && !phone && !touched.phone) { setCode(accPhone.code); setPhone(accPhone.phone); got.phone = true; }
    const accAge = p?.age ? String(p.age).replace(/\D/g, '').slice(0, 2) : '';
    if (accAge && !age && !touched.age) { setAge(accAge); got.age = true; }
    if (Object.keys(got).length) setFilled((x) => ({ ...x, ...got }));
  }, [user?.uid, user?.displayName, user?.email, user?.phoneNumber, p?.fullName, p?.email, p?.phone, p?.countryCode, p?.age]); // eslint-disable-line react-hooks/exhaustive-deps

  const showFilledNote = (Object.keys(filled) as AutoField[]).some((f) => filled[f] && !touched[f]);
  /** Small "×" on the right of a field that came from the account. */
  const clearBtn = (f: AutoField, value: string, clear: () => void) => (filled[f] && value ? (
    <button type="button" onClick={() => { haptics.selection(); clear(); touch(f); }} aria-label="Clear"
      className="native-press absolute right-1.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full flex items-center justify-center text-slate-500">
      <X className="w-4 h-4" />
    </button>
  ) : null);
  const [level, setLevel] = useState(LEVELS[0]);
  const [date, setDate] = useState('');
  const [slot, setSlot] = useState('6:00 PM');
  const [whatsapp, setWhatsapp] = useState(true);
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  const [done, setDone] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (sending) return;
    const ageNum = Number(age);
    if (name.trim().length < 2) return setError('Please enter the parent’s or player’s name.');
    if (!ageNum || ageNum < 4 || ageNum > 99) return setError('Please enter the student’s age.');
    if (!isEmail(email)) return setError('Please enter a valid email.');
    const phoneMsg = phoneError(phone, code);
    if (phoneMsg) return setError(phoneMsg);
    if (!date) return setError('Please pick a preferred date.');
    setError('');
    setSending(true);
    haptics.medium();
    try {
      await addLead({
        parentName: name.trim(),
        studentAge: String(ageNum),
        email: email.trim(),
        countryCode: code,
        phone,
        chessLevel: level,
        country: code === '+91' ? 'India' : '',
        preferredDate: date,
        preferredTimeSlot: slot,
        whatsappConsent: whatsapp,
        source: 'trial_form',
        channel: 'android_app',
      });
      haptics.success?.();
      setDone(true);
    } catch {
      setError('Couldn’t send your request. Check your connection and try again.');
    } finally {
      setSending(false);
    }
  };

  if (done) {
    return (
      <div className="pb-8">
        <GameHeader title="Book a free class" />
        <div className="mx-4 rounded-2xl bg-slate-900/80 border border-slate-800 p-6 text-center">
          <CheckCircle2 className="w-14 h-14 mx-auto text-green-400" />
          <p className="mt-3 text-xl font-extrabold text-white">Request sent!</p>
          <p className="mt-1 text-sm text-slate-400">
            Our team will contact you{whatsapp ? ' on WhatsApp' : ''} to confirm your free 30-minute class on {new Date(date + 'T00:00').toLocaleDateString(undefined, { day: 'numeric', month: 'short' })} at {slot}.
          </p>
          <button onClick={() => openExternal(WHATSAPP_URL)} className="native-press mt-5 w-full py-3 rounded-xl bg-[#25D366] text-slate-950 font-bold flex items-center justify-center gap-2">
            <MessageCircle className="w-5 h-5" /> Chat with us on WhatsApp
          </button>
          <button onClick={() => { haptics.light(); navigate('/me', { replace: true }); }} className="native-press mt-2 w-full py-3 rounded-xl border border-slate-700 text-slate-200 font-semibold">
            Back to profile
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="pb-10">
      <GameHeader title="Book a free class" subtitle="Free 30-minute 1-on-1 class with a ChessMed coach" />

      {showFilledNote && (
        <p className="mx-4 mb-2 flex items-center gap-1.5 text-xs text-slate-400">
          <Check className="w-3.5 h-3.5 text-green-500" /> Filled from your account. You can change anything.
        </p>
      )}

      <form onSubmit={submit} className="mx-4 rounded-2xl bg-slate-900/80 border border-slate-800 p-4 space-y-4" noValidate>
        <Field icon={<User className="w-4 h-4" />} label="Parent / player name">
          <div className="relative">
            <input value={name} onChange={(e) => { setName(e.target.value); touch('name'); }} placeholder="e.g. Arjun Sharma" autoComplete="name" className={`${INPUT} ${filled.name ? 'pr-10' : ''}`} />
            {clearBtn('name', name, () => setName(''))}
          </div>
        </Field>

        <div className="grid grid-cols-2 gap-3">
          <Field icon={<Cake className="w-4 h-4" />} label="Student age">
            <div className="relative">
              <input value={age} onChange={(e) => { setAge(e.target.value.replace(/\D/g, '').slice(0, 2)); touch('age'); }} placeholder="8" inputMode="numeric" className={`${INPUT} ${filled.age ? 'pr-10' : ''}`} />
              {clearBtn('age', age, () => setAge(''))}
            </div>
          </Field>
          <Field icon={<Trophy className="w-4 h-4" />} label="Chess level">
            <select value={level} onChange={(e) => setLevel(e.target.value)} className={INPUT}>
              {LEVELS.map((l) => <option key={l}>{l}</option>)}
            </select>
          </Field>
        </div>

        <Field icon={<Mail className="w-4 h-4" />} label="Email">
          <div className="relative">
            <input value={email} onChange={(e) => { setEmail(e.target.value); touch('email'); }} placeholder="you@example.com" type="email" autoComplete="email" className={`${INPUT} ${filled.email ? 'pr-10' : ''}`} />
            {clearBtn('email', email, () => setEmail(''))}
          </div>
        </Field>

        <Field icon={<Phone className="w-4 h-4" />} label="Phone (WhatsApp)">
          <div className="flex gap-2">
            <select value={code} onChange={(e) => { setCode(e.target.value); setPhone((p) => cleanPhone(p, e.target.value)); touch('phone'); }} aria-label="Country code" className="rounded-xl bg-slate-950 border border-slate-700 px-2.5 py-3 text-base text-white focus:outline-none focus:border-green-500">
              {PHONE_CODES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
            <div className="relative flex-1 min-w-0">
              <input value={phone} onChange={(e) => { setPhone(cleanPhone(e.target.value, code)); touch('phone'); }} maxLength={phoneMaxLen(code)} placeholder="9876543210" inputMode="numeric" autoComplete="tel-national" className={`${INPUT} w-full ${filled.phone ? 'pr-10' : ''}`} />
              {clearBtn('phone', phone, () => setPhone(''))}
            </div>
          </div>
        </Field>

        <div className="grid grid-cols-2 gap-3">
          <Field icon={<CalendarDays className="w-4 h-4" />} label="Preferred date">
            <input value={date} onChange={(e) => setDate(e.target.value)} type="date" min={todayStr()} className={INPUT} />
          </Field>
          <Field icon={<Clock className="w-4 h-4" />} label="Time (your time)">
            <select value={slot} onChange={(e) => setSlot(e.target.value)} className={INPUT}>
              {SLOTS.map((s) => <option key={s}>{s}</option>)}
            </select>
          </Field>
        </div>

        <Checkbox checked={whatsapp} onChange={setWhatsapp}>Send me class updates on WhatsApp</Checkbox>

        {error && <p className="text-sm text-rose-400" role="alert">{error}</p>}

        <button type="submit" disabled={sending} className="native-press w-full py-3.5 rounded-xl bg-green-500 text-slate-950 font-extrabold flex items-center justify-center gap-2 disabled:opacity-60">
          {sending ? <><Loader2 className="w-5 h-5 animate-spin" /> Sending…</> : 'Book my free class'}
        </button>
        <p className="text-center text-xs text-slate-500">Free, no payment needed.</p>
      </form>
    </div>
  );
}
