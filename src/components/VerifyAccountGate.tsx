import React, { useEffect, useRef, useState } from 'react';
import { initializeApp, getApps } from 'firebase/app';
import {
  getAuth,
  RecaptchaVerifier,
  signInWithPhoneNumber,
  signOut,
  ConfirmationResult,
} from 'firebase/auth';
import { ShieldCheck, Mail, Phone, Loader2, AlertCircle, CheckCircle2, LogOut } from 'lucide-react';
import { auth } from '../lib/firebase';
import { usePlayAuth } from '../context/PlayAuthContext';
import firebaseConfig from '../../firebase-applet-config.json';
import { isNativePlatform } from '../lib/devicePlatform';

// New accounts (email/password or Google) created from this date must verify a phone number.
const VERIFY_REQUIRED_FROM = Date.parse('2026-11-23T00:00:00Z');

// A separate Firebase app is used for the SMS check, so the main account is never
// replaced and siblings can verify with the same parent phone number.
const phoneApp = getApps().find((a) => a.name === 'phone-verify') || initializeApp(firebaseConfig, 'phone-verify');
const phoneAuth = getAuth(phoneApp);

const COUNTRY_CODES = [
  { code: '+91', label: 'India +91' },
  { code: '+971', label: 'UAE +971' },
  { code: '+966', label: 'Saudi +966' },
  { code: '+974', label: 'Qatar +974' },
  { code: '+968', label: 'Oman +968' },
  { code: '+965', label: 'Kuwait +965' },
  { code: '+973', label: 'Bahrain +973' },
  { code: '+1', label: 'USA/Canada +1' },
  { code: '+44', label: 'UK +44' },
  { code: '+61', label: 'Australia +61' },
  { code: '+65', label: 'Singapore +65' },
];

async function callVerifyApi(path: string, body: Record<string, unknown> = {}): Promise<any> {
  const current = auth.currentUser;
  if (!current) throw new Error('Please sign in again.');
  const idToken = await current.getIdToken();
  const res = await fetch(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + idToken },
    body: JSON.stringify(body),
  });
  const data: any = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Something went wrong. Please try again.');
  return data;
}

function phoneErrorMessage(err: any): string {
  const code = err?.code || '';
  if (code === 'auth/invalid-phone-number') return 'Please enter a valid mobile number.';
  if (code === 'auth/too-many-requests') return 'Too many attempts. Please try again later.';
  if (code === 'auth/invalid-verification-code') return 'That code is not correct. Please check and try again.';
  if (code === 'auth/code-expired') return 'This code has expired. Please request a new one.';
  if (code === 'auth/quota-exceeded') return 'SMS limit reached for now. Please try again later.';
  if (code === 'auth/operation-not-allowed' || code === 'auth/billing-not-enabled') {
    return 'Phone verification is not available right now. Please contact ChessMed support.';
  }
  return err?.message || 'Something went wrong. Please try again.';
}

type Needs = { email: boolean; phone: boolean };

export default function VerifyAccountGate() {
  const { user } = usePlayAuth();
  const [needs, setNeeds] = useState<Needs | null>(null);
  const [step, setStep] = useState<'email' | 'phone' | 'done'>('email');
  const [emailCode, setEmailCode] = useState('');
  const [emailSent, setEmailSent] = useState(false);
  const [countryCode, setCountryCode] = useState('+91');
  const [phone, setPhone] = useState('');
  const [smsCode, setSmsCode] = useState('');
  const [confirmation, setConfirmation] = useState<ConfirmationResult | null>(null);
  // Android app only: the native SMS flow (the website's reCAPTCHA does not work inside the app).
  const [nativeConfirm, setNativeConfirm] = useState<((code: string) => Promise<string>) | null>(null);
  const nativeNumber = useRef<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(0);
  const [recaptchaKey, setRecaptchaKey] = useState(0);
  const recaptchaRef = useRef<RecaptchaVerifier | null>(null);
  const autoSentFor = useRef<string | null>(null);

  // Decide whether the signed-in account still has to verify.
  useEffect(() => {
    let cancelled = false;
    const check = async () => {
      const current = auth.currentUser;
      if (!user || !current || current.isAnonymous) {
        setNeeds(null);
        return;
      }
      const isEligibleAccount = current.providerData.some(
        (p) => p.providerId === 'password' || p.providerId === 'google.com'
      );
      const createdAt = Date.parse(current.metadata.creationTime || '');
      if (!isEligibleAccount || !(createdAt >= VERIFY_REQUIRED_FROM)) {
        setNeeds(null);
        return;
      }
      try {
        const tokenResult = await current.getIdTokenResult(true);
        if (cancelled) return;
        const result: Needs = {
          email: false, // email verification is not required; phone only
          phone: !tokenResult.claims.phoneVerified,
        };
        if (!result.email && !result.phone) {
          setNeeds(null);
          return;
        }
        setNeeds(result);
        setStep(result.email ? 'email' : 'phone');
      } catch (err) {
        console.warn('Verification status check failed:', err);
      }
    };
    check();
    return () => {
      cancelled = true;
    };
  }, [user?.uid]);

  // App tournaments: an older account without a verified number is asked for one when it joins (TournamentScreen).
  const [asked, setAsked] = useState(false);
  useEffect(() => {
    const open = () => { setAsked(true); setError(null); setNeeds({ email: false, phone: true }); setStep('phone'); };
    window.addEventListener('chessmed:need-phone', open);
    return () => window.removeEventListener('chessmed:need-phone', open);
  }, []);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  const finish = () => {
    setStep('done');
    setError(null);
    setInfo(null);
    setTimeout(() => setNeeds(null), 1800);
    if (asked) { setAsked(false); window.dispatchEvent(new CustomEvent('chessmed:phone-ok')); }
  };

  const goToPhoneStep = () => {
    setEmailCode('');
    setError(null);
    setInfo(null);
    setCooldown(0);
    setStep('phone');
  };

  const afterEmailVerified = async () => {
    try {
      await auth.currentUser?.reload();
      await auth.currentUser?.getIdToken(true);
    } catch {
      /* ignore refresh errors */
    }
    if (needs?.phone) goToPhoneStep();
    else finish();
  };

  const sendEmailCode = async () => {
    setBusy(true);
    setError(null);
    setInfo(null);
    try {
      const result = await callVerifyApi('/api/verify/email/send');
      if (result.alreadyVerified) {
        await afterEmailVerified();
        return;
      }
      setEmailSent(true);
      setCooldown(60);
      setInfo('We sent a 6-digit code to ' + (auth.currentUser?.email || 'your email') + '. Check your inbox and spam folder.');
    } catch (err: any) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  // Send the first email code automatically when the email step opens.
  useEffect(() => {
    if (needs?.email && step === 'email' && user && autoSentFor.current !== user.uid) {
      autoSentFor.current = user.uid;
      sendEmailCode();
    }
  }, [needs, step, user?.uid]);

  const checkEmailCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (emailCode.trim().length !== 6) {
      setError('Please enter the 6-digit code.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await callVerifyApi('/api/verify/email/check', { code: emailCode.trim() });
      await afterEmailVerified();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const resetRecaptcha = () => {
    try {
      recaptchaRef.current?.clear();
    } catch {
      /* already cleared */
    }
    recaptchaRef.current = null;
    setRecaptchaKey((k) => k + 1);
  };

  const sendSms = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setBusy(true);
    setError(null);
    setInfo(null);
    try {
      const digits = phone.replace(/\D/g, '').replace(/^0+/, '');
      if (digits.length < 6 || digits.length > 14) throw new Error('Please enter a valid mobile number.');
      const fullNumber = countryCode + digits;
      if (isNativePlatform()) {
        const { nativeSendSmsCode } = await import('../native/nativePhone');
        const resend = !!nativeConfirm && nativeNumber.current === fullNumber;
        const start = await nativeSendSmsCode(fullNumber, {
          resend,
          onAutoVerified: (token) => {
            setBusy(true);
            completePhone(token).finally(() => setBusy(false));
          },
        });
        nativeNumber.current = fullNumber;
        if (!('confirm' in start)) {
          await completePhone(start.phoneIdToken);
          return;
        }
        const confirmCode = start.confirm;
        setNativeConfirm(() => confirmCode);
        setSmsCode('');
        setCooldown(60);
        setInfo('We sent a 6-digit code by SMS to ' + fullNumber + '.');
        return;
      }
      if (!recaptchaRef.current) {
        recaptchaRef.current = new RecaptchaVerifier(phoneAuth, 'verify-recaptcha-' + recaptchaKey, { size: 'invisible' });
      }
      const result = await signInWithPhoneNumber(phoneAuth, fullNumber, recaptchaRef.current);
      setConfirmation(result);
      setSmsCode('');
      setCooldown(60);
      setInfo('We sent a 6-digit code by SMS to ' + fullNumber + '.');
    } catch (err: any) {
      setError(phoneErrorMessage(err));
      if (!isNativePlatform()) resetRecaptcha();
    } finally {
      setBusy(false);
    }
  };

  // Android app: send the native phone token to the server, same endpoint as the website.
  const completePhone = async (phoneIdToken: string) => {
    try {
      await callVerifyApi('/api/verify/phone/confirm', { phoneIdToken });
      await auth.currentUser?.getIdToken(true);
      finish();
    } catch (err: any) {
      setError(phoneErrorMessage(err));
    }
  };

  const confirmSms = async (e: React.FormEvent) => {
    e.preventDefault();
    if (nativeConfirm) {
      if (smsCode.trim().length !== 6) {
        setError('Please enter the 6-digit code.');
        return;
      }
      setBusy(true);
      setError(null);
      try {
        await completePhone(await nativeConfirm(smsCode.trim()));
      } catch (err: any) {
        setError(phoneErrorMessage(err));
      } finally {
        setBusy(false);
      }
      return;
    }
    if (!confirmation) return;
    if (smsCode.trim().length !== 6) {
      setError('Please enter the 6-digit code.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const credential = await confirmation.confirm(smsCode.trim());
      const phoneIdToken = await credential.user.getIdToken();
      await callVerifyApi('/api/verify/phone/confirm', { phoneIdToken });
      try {
        await signOut(phoneAuth);
      } catch {
        /* ignore */
      }
      await auth.currentUser?.getIdToken(true);
      finish();
    } catch (err: any) {
      setError(phoneErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const changeNumber = () => {
    setConfirmation(null);
    setNativeConfirm(null);
    nativeNumber.current = null;
    setSmsCode('');
    setInfo(null);
    setError(null);
    setCooldown(0);
    resetRecaptcha();
  };

  const handleSignOut = async () => {
    try {
      await signOut(auth);
    } finally {
      setNeeds(null);
    }
  };

  if (!needs) return null;

  const inputClass =
    'w-full rounded-xl border border-slate-800 bg-slate-950 px-4 py-3 text-sm text-white placeholder-slate-600 focus:border-emerald-500/50 focus:outline-none transition-all font-semibold';
  const codeInputClass = inputClass + ' text-center text-2xl tracking-[0.5em] font-black';
  const primaryButton =
    'w-full h-12 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-sm uppercase tracking-wider flex items-center justify-center gap-2 transition-all active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed';
  const linkButton =
    'text-xs font-bold text-emerald-400 hover:text-emerald-300 disabled:text-slate-600 disabled:cursor-not-allowed transition-colors';
  const totalSteps = (needs.email ? 1 : 0) + (needs.phone ? 1 : 0);
  const currentStep = step === 'phone' && needs.email ? 2 : 1;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-4">
      <div className="absolute inset-0 bg-slate-950/90 backdrop-blur-md" />
      <div className="relative w-full max-w-md rounded-3xl border border-slate-800 bg-slate-900/95 p-6 sm:p-7 shadow-2xl shadow-emerald-500/10 max-h-[92vh] overflow-y-auto">
        <div className="flex items-center gap-3 mb-5">
          <div className="w-11 h-11 rounded-2xl bg-emerald-500/15 flex items-center justify-center">
            <ShieldCheck className="w-6 h-6 text-emerald-400" />
          </div>
          <div>
            <h2 className="text-lg font-black text-white leading-tight">Verify your phone number</h2>
            {step !== 'done' && totalSteps > 1 && (
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Step {currentStep} of {totalSteps}
              </p>
            )}
          </div>
        </div>

        {asked && step === 'phone' && (
          <button type="button" onClick={() => { setAsked(false); setNeeds(null); }} className="absolute top-4 right-5 min-h-11 px-2 text-sm font-bold text-slate-400">Not now</button>
        )}
        {error && (
          <div className="mb-4 flex items-start gap-2 rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs font-semibold text-red-300">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}
        {info && !error && (
          <div className="mb-4 flex items-start gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs font-semibold text-emerald-300">
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{info}</span>
          </div>
        )}

        {step === 'email' && (
          <form onSubmit={checkEmailCode} className="space-y-4">
            <div className="flex items-start gap-2 text-sm text-slate-300">
              <Mail className="w-4 h-4 mt-0.5 text-slate-500 shrink-0" />
              <p>
                Enter the code we emailed to <span className="font-bold text-white">{auth.currentUser?.email}</span>.
              </p>
            </div>
            <input
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              placeholder="------"
              value={emailCode}
              onChange={(e) => setEmailCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
              className={codeInputClass}
            />
            <button type="submit" disabled={busy || emailCode.length !== 6} className={primaryButton}>
              {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Verify email'}
            </button>
            <div className="flex items-center justify-between">
              <button type="button" onClick={sendEmailCode} disabled={busy || cooldown > 0} className={linkButton}>
                {cooldown > 0 ? 'Resend code in ' + cooldown + 's' : emailSent ? 'Resend code' : 'Send code'}
              </button>
            </div>
          </form>
        )}

        {step === 'phone' && !confirmation && !nativeConfirm && (
          <form onSubmit={sendSms} className="space-y-4">
            <div className="flex items-start gap-2 text-sm text-slate-300">
              <Phone className="w-4 h-4 mt-0.5 text-slate-500 shrink-0" />
              <p>{asked ? "To join, add a parent's mobile number. We'll send a code by SMS, and call it only if you win a prize." : "Add a mobile number (a parent's number is fine). We'll send a code by SMS."}</p>
            </div>
            <div className="flex gap-2">
              <select
                value={countryCode}
                onChange={(e) => setCountryCode(e.target.value)}
                className="rounded-xl border border-slate-800 bg-slate-950 px-2 py-3 text-sm text-white font-semibold focus:border-emerald-500/50 focus:outline-none"
              >
                {COUNTRY_CODES.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.label}
                  </option>
                ))}
              </select>
              <input
                type="tel"
                inputMode="tel"
                autoComplete="tel-national"
                placeholder="Mobile number"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className={inputClass}
              />
            </div>
            <button type="submit" disabled={busy || phone.replace(/\D/g, '').length < 6} className={primaryButton}>
              {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Send OTP'}
            </button>
          </form>
        )}

        {step === 'phone' && (confirmation || nativeConfirm) && (
          <form onSubmit={confirmSms} className="space-y-4">
            <input
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              placeholder="------"
              value={smsCode}
              onChange={(e) => setSmsCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
              className={codeInputClass}
            />
            <button type="submit" disabled={busy || smsCode.length !== 6} className={primaryButton}>
              {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Verify phone'}
            </button>
            <div className="flex items-center justify-between">
              <button type="button" onClick={() => sendSms()} disabled={busy || cooldown > 0} className={linkButton}>
                {cooldown > 0 ? 'Resend OTP in ' + cooldown + 's' : 'Resend OTP'}
              </button>
              <button type="button" onClick={changeNumber} disabled={busy} className={linkButton}>
                Change number
              </button>
            </div>
          </form>
        )}

        {step === 'done' && (
          <div className="py-6 text-center">
            <CheckCircle2 className="w-12 h-12 text-emerald-400 mx-auto mb-3" />
            <p className="text-white font-black text-lg">You're all set!</p>
            <p className="text-slate-400 text-sm mt-1">Your account is verified. Welcome to ChessMed.</p>
          </div>
        )}

        <div key={recaptchaKey} id={'verify-recaptcha-' + recaptchaKey} />

        {step !== 'done' && (
          <button
            type="button"
            onClick={handleSignOut}
            className="mt-6 w-full flex items-center justify-center gap-2 text-xs font-bold text-slate-500 hover:text-slate-300 transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" /> Sign out
          </button>
        )}
      </div>
    </div>
  );
}
