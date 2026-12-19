import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckCircle2, ChevronRight, Gift, Loader2, Phone, User } from 'lucide-react';
import { usePlayAuth } from '../../context/PlayAuthContext';
import { updateUserProfile } from '../../lib/chessFirebase';
import { haptics } from '../../lib/haptics';
import { GameHeader, SignInCard } from '../shell';
import { BackButton } from '../shell';
import { Skeleton } from '../ui/basics';
import { cleanPhone, phoneError, phoneMaxLen, storedPhone } from '../ui/forms';

const CODES = ['+91', '+1', '+44', '+971', '+61', '+7', '+86'];

/**
 * App version of the website hub's profile form (PlayZoneHome > Profile tab): name and phone only.
 * The app has no physical prizes, so it never asks for (or changes) a postal address.
 */
export default function DetailsScreen() {
  const navigate = useNavigate();
  const { user, userProfile, loading, refreshProfile } = usePlayAuth();
  const [name, setName] = useState('');
  const [code, setCode] = useState('+91');
  const [phone, setPhone] = useState('');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [filled, setFilled] = useState(false);

  // Fill the form once from the profile (do not overwrite what the player is typing on later refreshes).
  useEffect(() => {
    if (!userProfile || filled) return;
    setName(userProfile.fullName || userProfile.username || '');
    setCode(userProfile.countryCode || '+91');
    setPhone(storedPhone(userProfile.phone, userProfile.countryCode || '+91'));
    setFilled(true);
  }, [userProfile, filled]);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setError(null);
    setSaved(false);
    if (!name.trim()) return setError('Please enter your full name.');
    const phoneMsg = phoneError(phone, code);
    if (phoneMsg) return setError(phoneMsg);
    haptics.light();
    setSaving(true);
    try {
      await updateUserProfile(user.uid, {
        fullName: name.trim(),
        phone: phone.trim(),
        countryCode: code,
      });
      await refreshProfile().catch(() => {});
      haptics.success();
      setSaved(true);
    } catch (err: any) {
      console.error('Failed to update profile details:', err);
      setError('Could not save. Check your internet and try again.');
    } finally {
      setSaving(false);
    }
  };

  if (loading && !userProfile) {
    return <div className="px-4 pt-2 space-y-3"><div className="-ml-2"><BackButton /></div><Skeleton className="h-10 w-2/3" /><Skeleton className="h-64" /></div>;
  }

  return (
    <div className="pb-10">
      <GameHeader title="Your details" subtitle="Your name and phone number" />

      {!user || !userProfile ? (
        <SignInCard game="ChessMed" blurb="Sign in to save your name and phone number." />
      ) : (
        <>
          <form onSubmit={save} className="mx-4 rounded-2xl bg-slate-900/80 border border-slate-800 p-4 space-y-4">
            <Field icon={<User className="w-4 h-4" />} label="Full name (printed on certificates)">
              <input
                value={name}
                onChange={(e) => { setName(e.target.value); setSaved(false); }}
                placeholder="e.g. Arjun Sharma"
                autoComplete="name"
                className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3.5 py-3 text-base text-white placeholder:text-slate-600 focus:outline-none focus:border-green-500"
              />
            </Field>

            <Field icon={<Phone className="w-4 h-4" />} label="Phone number">
              <div className="flex gap-2">
                <select
                  value={code}
                  onChange={(e) => { setCode(e.target.value); setPhone((p) => cleanPhone(p, e.target.value)); setSaved(false); }}
                  aria-label="Country code"
                  className="rounded-xl bg-slate-950 border border-slate-700 px-2.5 py-3 text-base text-white focus:outline-none focus:border-green-500"
                >
                  {CODES.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
                <input
                  value={phone}
                  onChange={(e) => { setPhone(cleanPhone(e.target.value, code)); setSaved(false); }}
                  maxLength={phoneMaxLen(code)}
                  placeholder="9876543210"
                  inputMode="numeric"
                  autoComplete="tel-national"
                  className="flex-1 min-w-0 rounded-xl bg-slate-950 border border-slate-700 px-3.5 py-3 text-base text-white placeholder:text-slate-600 focus:outline-none focus:border-green-500"
                />
              </div>
            </Field>

            {error && <p className="text-sm text-rose-300" role="alert">{error}</p>}

            <button
              type="submit"
              disabled={saving}
              className={`native-press w-full py-3.5 rounded-xl font-bold flex items-center justify-center gap-2 disabled:opacity-60 ${saved ? 'bg-emerald-500 text-slate-950' : 'bg-green-500 text-slate-950'}`}
            >
              {saving ? <><Loader2 className="w-4 h-4 animate-spin" /> Saving…</> : saved ? <><CheckCircle2 className="w-5 h-5" /> Saved</> : 'Save details'}
            </button>
            <p className="text-xs text-slate-500 text-center">Only the ChessMed team sees these details.</p>
          </form>

          <button
            onClick={() => { haptics.light(); navigate('/rewards'); }}
            className="native-press mx-4 mt-4 w-[calc(100%-2rem)] flex items-center gap-3 px-4 py-3.5 rounded-2xl bg-slate-900/80 border border-slate-800 text-left"
          >
            <Gift className="w-5 h-5 text-green-500" />
            <span className="flex-1 min-w-0">
              <span className="block text-white">Rewards & titles</span>
              <span className="block text-xs text-slate-500">{userProfile.points.toLocaleString()} XP available</span>
            </span>
            <ChevronRight className="w-4 h-4 text-slate-500" />
          </button>
        </>
      )}
    </div>
  );
}

function Field({ icon, label, children }: { icon: React.ReactNode; label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="flex items-center gap-1.5 mb-1.5 text-sm font-medium text-slate-300"><span className="text-green-500">{icon}</span>{label}</span>
      {children}
    </label>
  );
}
