import React, { useEffect, useState } from 'react';
import { X, Mail, Lock, User, Eye, EyeOff, Loader2, AlertCircle, CheckCircle2, Flame, Zap, Gift, WifiOff } from 'lucide-react';
import { usePlayAuth } from '../context/PlayAuthContext';
import { haptics } from '../lib/haptics';
import { registerBackInterceptor } from './backButton';
import { GOOGLE_NOT_CONFIGURED, GOOGLE_UNAVAILABLE } from './nativeAuth';

/**
 * The Android app's sign-in screen. PlayAuthModal renders this instead of the website modal when
 * isNativePlatform() is true. It calls the SAME PlayAuthContext functions as the website
 * (loginWithGoogle -> native account picker, loginWithEmail, registerWithEmail, sendPasswordReset, loginAsGuest).
 */
type Mode = 'signin' | 'signup' | 'reset';

function friendlyError(err: any, mode: Mode): string {
  const code = String(err?.code || '');
  const msg = String(err?.message || err || '');
  const has = (s: string) => code.includes(s) || msg.includes(s);
  if (code === GOOGLE_NOT_CONFIGURED) return 'Google sign-in isn’t available in this version of the app yet. Please use your email and password.';
  // Never show the raw Android "credential manager" error text to users.
  if (code === GOOGLE_UNAVAILABLE || /credential ?manager|doesn.?t support|nocredential/i.test(msg)) {
    return 'Google sign-in isn’t available on this phone. Please use email instead.';
  }
  if (has('network-request-failed') || /failed to fetch|network/i.test(msg)) return 'No internet connection. Check your Wi-Fi or mobile data and try again.';
  if (has('invalid-credential') || has('wrong-password') || has('user-not-found')) {
    return mode === 'signup' ? 'Could not create the account. Please check your details.' : 'Wrong email or password. New here? Tap “Create account”.';
  }
  if (has('email-already-in-use')) return 'This email already has an account. Tap “Sign in” instead.';
  if (has('weak-password')) return 'Password must be at least 6 characters.';
  if (has('invalid-email')) return 'Please enter a valid email address.';
  if (has('too-many-requests')) return 'Too many attempts. Please wait a minute and try again.';
  if (has('account-exists-with-different-credential')) return 'This email is registered with a password. Sign in with email instead.';
  if (has('operation-not-allowed') || has('admin-restricted-operation')) return 'This sign-in method is turned off right now. Please try another one.';
  if (msg && msg.length < 140 && !/firebase|plugin|implemented/i.test(msg)) return msg;
  return 'Something went wrong. Please try again.';
}

export default function NativeAuthSheet({ isOpen, onClose }: { isOpen: boolean; onClose?: () => void }) {
  const { loginWithGoogle, loginWithEmail, registerWithEmail, sendPasswordReset, loginAsGuest } = usePlayAuth();
  const [mode, setMode] = useState<Mode>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [username, setUsername] = useState('');
  const [fullName, setFullName] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [busy, setBusy] = useState<null | 'google' | 'email' | 'guest'>(null);
  const [error, setError] = useState<string | null>(null);
  // Guest errors show under the guest button (it sits below the form, so the form's error box is easy to miss).
  const [guestError, setGuestError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [online, setOnline] = useState(typeof navigator === 'undefined' ? true : navigator.onLine);

  useEffect(() => {
    const up = () => { setOnline(true); setGuestError(null); }, down = () => setOnline(false);
    window.addEventListener('online', up); window.addEventListener('offline', down);
    return () => { window.removeEventListener('online', up); window.removeEventListener('offline', down); };
  }, []);

  // Android back closes the sheet.
  useEffect(() => {
    if (!isOpen) return;
    return registerBackInterceptor(() => { onClose?.(); return true; });
  }, [isOpen, onClose]);

  // Reset messages each time it opens.
  useEffect(() => { if (isOpen) { setError(null); setGuestError(null); setSuccess(null); setBusy(null); } }, [isOpen]);

  if (!isOpen) return null;

  const done = (message: string) => {
    haptics.success();
    setSuccess(message);
    setTimeout(() => onClose?.(), 600);
  };
  const fail = (err: any) => {
    console.warn('Sign-in error:', err);
    haptics.error();
    setError(friendlyError(err, mode));
  };

  const google = async () => {
    haptics.light();
    setError(null); setSuccess(null); setBusy('google');
    try {
      const u = await loginWithGoogle();
      if (u) done('Signed in with Google');
    } catch (e) { fail(e); } finally { setBusy(null); }
  };

  const GUEST_OFFLINE = 'You’re offline. Connect to Wi-Fi or mobile data once to start playing as a guest.';
  const guest = async () => {
    haptics.light();
    setError(null); setGuestError(null); setSuccess(null);
    // A guest account is created on Firebase's servers, so the very first guest start needs internet.
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      haptics.error();
      setGuestError(GUEST_OFFLINE);
      return;
    }
    setBusy('guest');
    try {
      const u = await loginAsGuest();
      if (u) done('You’re playing as a guest');
      else { haptics.error(); setGuestError('Could not start a guest session. Check your internet connection and try again.'); }
    } catch (e) {
      haptics.error();
      setGuestError(friendlyError(e, mode));
    } finally { setBusy(null); }
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setError(null); setSuccess(null);
    const em = email.trim();
    if (!em) { setError('Please enter your email address.'); return; }
    if (mode !== 'reset' && !password) { setError('Please enter your password.'); return; }
    if (mode === 'signup' && !username.trim()) { setError('Please choose a username.'); return; }
    if (mode === 'signup' && password.length < 6) { setError('Password must be at least 6 characters.'); return; }
    haptics.medium();
    setBusy('email');
    try {
      if (mode === 'reset') {
        await sendPasswordReset(em.toLowerCase());
        haptics.success();
        setSuccess(`Reset link sent to ${em}. Check your inbox and spam folder.`);
        setMode('signin'); setPassword('');
      } else if (mode === 'signup') {
        // Same arguments as the website's PlayAuthModal.
        await registerWithEmail(em, password, username.trim(), fullName.trim() || username.trim(), 18, '', '+91');
        done("Account created! Next, let's verify your phone number.");
      } else {
        await loginWithEmail(em, password);
        done('Welcome back!');
      }
    } catch (err) { fail(err); } finally { setBusy(null); }
  };

  const switchMode = (m: Mode) => { haptics.selection(); setMode(m); setError(null); setGuestError(null); setSuccess(null); };
  const disabled = !!busy;

  return (
    <div className="fixed inset-0 z-[90] bg-[#0F172A] overflow-y-auto overscroll-contain" role="dialog" aria-modal="true" aria-label="Sign in">
      <div className="min-h-full flex flex-col max-w-md mx-auto px-5" style={{ paddingTop: 'calc(12px + var(--sat, 0px))', paddingBottom: 'calc(24px + var(--sab, 0px))' }}>
        {/* Close */}
        <div className="flex justify-end">
          <button onClick={() => { haptics.light(); onClose?.(); }} aria-label="Close" className="native-press w-11 h-11 -mr-2 rounded-full flex items-center justify-center text-slate-300">
            <X className="w-6 h-6" />
          </button>
        </div>

        {/* Brand */}
        <div className="text-center">
          <div className="mx-auto w-16 h-16 rounded-2xl bg-green-500/15 border border-green-500/30 flex items-center justify-center text-4xl text-green-500">♞</div>
          <h2 className="mt-4 text-2xl font-bold text-white">
            {mode === 'signup' ? 'Create your account' : mode === 'reset' ? 'Reset your password' : 'Sign in to ChessMed'}
          </h2>
          <p className="mt-1 text-sm text-slate-400">
            {mode === 'reset' ? 'We’ll email you a link to set a new password.' : 'Save your streak, XP and titles on every device.'}
          </p>
          {mode !== 'reset' && (
            <div className="mt-4 flex justify-center gap-4 text-xs text-slate-400">
              <span className="flex items-center gap-1"><Flame className="w-3.5 h-3.5 text-orange-400" /> Streaks</span>
              <span className="flex items-center gap-1"><Zap className="w-3.5 h-3.5 text-green-500" /> XP</span>
              <span className="flex items-center gap-1"><Gift className="w-3.5 h-3.5 text-emerald-400" /> Titles</span>
            </div>
          )}
        </div>

        {!online && (
          <div className="mt-5 rounded-xl p-3 bg-slate-800/80 border border-slate-700 flex items-center gap-2 text-sm text-slate-200">
            <WifiOff className="w-4 h-4 shrink-0 text-slate-400" /> You’re offline. Connect to the internet to sign in.
          </div>
        )}

        {/* Google */}
        {mode !== 'reset' && (
          <>
            <button onClick={google} disabled={disabled} className="native-press mt-6 w-full h-[52px] rounded-xl bg-white text-slate-900 font-semibold flex items-center justify-center gap-3 disabled:opacity-60">
              {busy === 'google' ? <Loader2 className="w-5 h-5 animate-spin" /> : <GoogleLogo />}
              Continue with Google
            </button>
            <div className="my-5 flex items-center gap-3 text-xs text-slate-500">
              <span className="h-px flex-1 bg-slate-800" /> or use email <span className="h-px flex-1 bg-slate-800" />
            </div>
          </>
        )}

        {/* Sign in / Create account */}
        {mode !== 'reset' && (
          <div className="p-1 rounded-xl bg-slate-900 border border-slate-800 grid grid-cols-2 gap-1" role="tablist">
            {(['signin', 'signup'] as Mode[]).map((m) => (
              <button key={m} type="button" role="tab" aria-selected={mode === m} onClick={() => switchMode(m)}
                className={`native-press py-2.5 rounded-lg text-sm font-semibold ${mode === m ? 'bg-slate-700 text-white' : 'text-slate-400'}`}>
                {m === 'signin' ? 'Sign in' : 'Create account'}
              </button>
            ))}
          </div>
        )}

        <form onSubmit={submit} className={`${mode === 'reset' ? 'mt-6' : 'mt-4'} space-y-3`} noValidate>
          {mode === 'signup' && (
            <>
              <Field icon={<User className="w-5 h-5" />} label="Username">
                <input value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username" autoCapitalize="none" placeholder="e.g. knightrider" className="native-input" />
              </Field>
              <Field icon={<User className="w-5 h-5" />} label="Full name (optional)">
                <input value={fullName} onChange={(e) => setFullName(e.target.value)} autoComplete="name" autoCapitalize="words" placeholder="Your name" className="native-input" />
              </Field>
            </>
          )}
          <Field icon={<Mail className="w-5 h-5" />} label="Email">
            <input type="email" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" autoCapitalize="none" autoCorrect="off" placeholder="you@example.com" className="native-input" />
          </Field>
          {mode !== 'reset' && (
            <Field icon={<Lock className="w-5 h-5" />} label="Password"
              right={<button type="button" onClick={() => setShowPw((s) => !s)} aria-label={showPw ? 'Hide password' : 'Show password'} className="w-11 h-11 -mr-2 flex items-center justify-center text-slate-400">{showPw ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}</button>}>
              <input type={showPw ? 'text' : 'password'} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} placeholder={mode === 'signup' ? 'At least 6 characters' : 'Your password'} className="native-input" />
            </Field>
          )}

          {mode === 'signin' && (
            <div className="flex justify-end">
              <button type="button" onClick={() => switchMode('reset')} className="py-1 text-sm font-semibold text-green-400">Forgot password?</button>
            </div>
          )}

          {error && (
            <div className="rounded-xl p-3 bg-rose-500/10 border border-rose-500/25 flex items-start gap-2 text-sm text-rose-200" role="alert">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" /> <span>{error}</span>
            </div>
          )}
          {success && (
            <div className="rounded-xl p-3 bg-emerald-500/10 border border-emerald-500/25 flex items-start gap-2 text-sm text-emerald-200" role="status">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" /> <span>{success}</span>
            </div>
          )}

          {/* The one strong green button */}
          <button type="submit" disabled={disabled} className="native-press w-full h-[52px] rounded-xl bg-green-500 text-slate-950 font-bold flex items-center justify-center gap-2 disabled:opacity-60">
            {busy === 'email' && <Loader2 className="w-5 h-5 animate-spin" />}
            {mode === 'signup' ? 'Create account' : mode === 'reset' ? 'Send reset link' : 'Sign in'}
          </button>
        </form>

        {mode === 'reset' ? (
          <button onClick={() => switchMode('signin')} className="native-press mt-4 py-2 text-sm font-semibold text-slate-300">Back to sign in</button>
        ) : (
          <button onClick={guest} disabled={disabled} className="native-press mt-4 w-full h-12 rounded-xl border border-slate-700 text-slate-200 font-semibold flex items-center justify-center gap-2 disabled:opacity-60">
            {busy === 'guest' && <Loader2 className="w-4 h-4 animate-spin" />}
            Play as guest
          </button>
        )}
        {mode !== 'reset' && guestError && (
          <div className="mt-3 rounded-xl p-3 bg-rose-500/10 border border-rose-500/25 flex items-start gap-2 text-sm text-rose-200" role="alert">
            {online ? <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" /> : <WifiOff className="w-4 h-4 shrink-0 mt-0.5" />} <span>{guestError}</span>
          </div>
        )}

        <p className="mt-auto pt-6 text-center text-xs text-slate-500">
          Guest progress stays on this phone only. Sign in to keep it safe.
        </p>
      </div>
    </div>
  );
}

function Field({ icon, label, right, children }: { icon: React.ReactNode; label: string; right?: React.ReactNode; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="block mb-1.5 text-xs font-semibold text-slate-400">{label}</span>
      <span className="flex items-center gap-2 px-3.5 h-[52px] rounded-xl bg-slate-900 border border-slate-700 focus-within:border-green-500/70">
        <span className="text-slate-500 shrink-0">{icon}</span>
        {children}
        {right}
      </span>
    </label>
  );
}

function GoogleLogo() {
  return (
    <svg viewBox="0 0 48 48" className="w-5 h-5" aria-hidden="true">
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}
