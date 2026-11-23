import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { usePlayAuth } from '../context/PlayAuthContext';
import { isMobileOrAppEnvironment, isNativePlatform } from '../lib/devicePlatform';
import { 
  LogIn, 
  UserPlus, 
  Trophy, 
  Loader2, 
  X, 
  AlertCircle, 
  CheckCircle2,
  Mail,
  Lock,
  User,
  Copy,
  Check,
  KeyRound
} from 'lucide-react';

interface PlayAuthModalProps {
  isOpen: boolean;
  onClose?: () => void;
}

// Android app only: its own full-screen sign-in (lazy, so the website never downloads it).
const NativeAuthSheet = React.lazy(() => import('../native/NativeAuthSheet'));

export default function PlayAuthModal(props: PlayAuthModalProps) {
  if (isNativePlatform()) {
    if (!props.isOpen) return null;
    return (
      <React.Suspense fallback={null}>
        <NativeAuthSheet isOpen={props.isOpen} onClose={props.onClose} />
      </React.Suspense>
    );
  }
  return <WebPlayAuthModal {...props} />;
}

function WebPlayAuthModal({ isOpen, onClose }: PlayAuthModalProps) {
  const { 
    loginWithGoogle, 
    registerWithEmail, 
    loginWithEmail,
    sendPasswordReset
  } = usePlayAuth();
  
  const [isSignUp, setIsSignUp] = useState(false);
  const [isForgotPassword, setIsForgotPassword] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [username, setUsername] = useState('');
  const [fullName, setFullName] = useState('');
  
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [domainMismatchWarning, setDomainMismatchWarning] = useState<string | null>(null);
  const [copiedDomain, setCopiedDomain] = useState(false);

  if (!isOpen) return null;

  const currentHostname = typeof window !== 'undefined' ? window.location.hostname : '';

  const getFriendlyErrorMessage = (err: any, isGoogle = false): string => {
    const code = err?.code || '';
    const message = err?.message || String(err || '');

    if (isGoogle) {
      if (code === 'auth/unauthorized-domain' || message.includes('unauthorized-domain')) {
        setDomainMismatchWarning(currentHostname);
        return "This preview domain is not in Firebase's Authorized Domains. Use Email & Password below to sign in instantly, or add this domain in Firebase Console.";
      }
      if (code === 'auth/popup-blocked' || message.includes('popup-blocked')) {
        return "Pop-up was blocked by browser. Please allow pop-ups for this site, or sign in using Email & Password below.";
      }
      if (code === 'auth/operation-not-supported-in-this-environment' || message.includes('operation-not-supported-in-this-environment') || message.includes('disallowed_useragent')) {
        return "Embedded WebViews cannot open Google popups. Please sign in using Email & Password below or launch in Chrome.";
      }
      if (code === 'auth/popup-closed-by-user') {
        return "Google sign-in was cancelled. Click Continue with Google to try again.";
      }
      if (code === 'auth/account-exists-with-different-credential' || message.includes('account-exists-with-different-credential')) {
        return "An account already exists with this email. Please sign in with your email and password.";
      }
      if (code === 'auth/invalid-credential' || message.includes('invalid-credential')) {
        return "Google sign-in could not be completed. Please try again or use Email & Password below.";
      }
      return message || "Google sign-in could not be completed. Please use Email & Password.";
    }

    if (code === 'auth/invalid-credential' || message.includes('invalid-credential')) {
      return isSignUp 
        ? "Could not complete registration. Please check your details."
        : "Invalid email or password. If you don't have an account yet, click 'Create Account'!";
    }
    if (code === 'auth/email-already-in-use' || message.includes('email-already-in-use')) {
      return "This email is already registered! Please switch to 'Sign In' tab.";
    }
    if (code === 'auth/weak-password' || message.includes('weak-password')) {
      return "Password must be at least 6 characters long.";
    }
    if (code === 'auth/invalid-email' || message.includes('invalid-email')) {
      return "Please enter a valid email address.";
    }
    if (code === 'auth/user-not-found' || message.includes('user-not-found')) {
      return "No account found with this email. Switch to 'Create Account' to register.";
    }
    if (code === 'auth/wrong-password' || message.includes('wrong-password')) {
      return "Incorrect password. Please try again or reset your password.";
    }
    if (code === 'auth/too-many-requests' || message.includes('too-many-requests')) {
      return "Too many attempts. Please wait a minute before trying again.";
    }

    return message || "An authentication error occurred. Please try again.";
  };

  const handleCopyDomain = () => {
    if (currentHostname) {
      navigator.clipboard.writeText(currentHostname);
      setCopiedDomain(true);
      setTimeout(() => setCopiedDomain(false), 2000);
    }
  };

  const isAppOrMobile = isMobileOrAppEnvironment();

  const handleGoogleLogin = async () => {
    setLoading(true);
    setError(null);
    setDomainMismatchWarning(null);
    try {
      const loggedInUser = await loginWithGoogle();
      if (loggedInUser) {
        setSuccessMsg("Signed in with Google!");
        setTimeout(() => {
          if (onClose) onClose();
        }, 500);
      }
    } catch (err: any) {
      if (err?.code === 'auth/popup-closed-by-user') {
        return;
      }
      console.error("Google auth error:", err);
      setError(getFriendlyErrorMessage(err, true));
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setDomainMismatchWarning(null);

    try {
      if (isForgotPassword) {
        if (!email.trim()) throw new Error("Please enter your email address");
        await sendPasswordReset(email.trim().toLowerCase());
        setSuccessMsg(`Password reset link sent to ${email.trim()}! Please check your inbox (and spam/junk folder).`);
        setIsForgotPassword(false);
        setPassword('');
        return;
      }

      if (isSignUp) {
        if (!username.trim()) throw new Error("Username is required");
        if (!email.trim()) throw new Error("Email is required");
        if (!password.trim() || password.length < 6) {
          throw new Error("Password must be at least 6 characters");
        }
        await registerWithEmail(
          email.trim(), 
          password, 
          username.trim(), 
          fullName.trim() || username.trim(), 
          18, 
          '', 
          '+91'
        );
        setSuccessMsg("Account created! Next, let's verify your phone number.");
      } else {
        if (!email.trim()) throw new Error("Please enter your email");
        if (!password.trim()) throw new Error("Please enter your password");
        await loginWithEmail(email.trim(), password);
        setSuccessMsg("Welcome back! Signed in successfully.");
      }
      setTimeout(() => {
        if (onClose) onClose();
      }, 500);
    } catch (err: any) {
      console.error("Auth error:", err);
      setError(getFriendlyErrorMessage(err, false));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 select-none">
      {/* Dark Overlay Background with Click-Away Handler */}
      <div 
        className="absolute inset-0 bg-slate-950/85 backdrop-blur-md cursor-pointer" 
        onClick={onClose}
      />

      {/* Auth Card */}
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 15 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 15 }}
        className="relative w-full max-w-md overflow-hidden rounded-3xl border border-slate-800 bg-slate-900/95 p-6 sm:p-7 shadow-2xl shadow-emerald-500/10 z-10 max-h-[92vh] flex flex-col"
      >
        {/* Close Button */}
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="absolute top-4 right-4 p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition-all z-30 cursor-pointer"
            aria-label="Close authentication modal"
          >
            <X className="h-5 w-5" />
          </button>
        )}

        {/* Ambient Glows */}
        <div className="absolute -right-20 -top-20 h-40 w-40 rounded-full bg-emerald-500/10 blur-3xl pointer-events-none" />
        <div className="absolute -left-20 -bottom-20 h-40 w-40 rounded-full bg-amber-500/10 blur-3xl pointer-events-none" />

        {/* Header */}
        <div className="text-center mb-5 shrink-0">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-tr from-amber-500/20 to-yellow-400/30 border border-amber-500/30 text-amber-400 shadow-lg shadow-amber-500/10">
            <Trophy className="h-6 w-6" />
          </div>
          <h2 className="text-2xl font-display font-black tracking-tight uppercase text-white italic">
            CHESSMED <span className="text-amber-400 not-italic">PLAY ZONE</span>
          </h2>
          <p className="text-xs font-medium text-slate-400 mt-1">
            Sign in to track ratings, participate in tournaments & win medals!
          </p>
        </div>

        {/* Google Sign In Button */}
        <div className="mb-4 shrink-0">
          <button
            onClick={handleGoogleLogin}
            disabled={loading}
            type="button"
            className="w-full border border-slate-700 bg-slate-950 hover:bg-slate-800 text-white h-12 rounded-xl flex items-center justify-center gap-3 active:scale-[0.98] transition-all cursor-pointer font-bold text-xs shadow-md disabled:opacity-50"
          >
            {loading ? (
              <Loader2 className="h-4 w-4 animate-spin text-amber-400" />
            ) : (
              <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24">
                <path
                  fill="#4285F4"
                  d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                />
                <path
                  fill="#34A853"
                  d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                />
                <path
                  fill="#EA4335"
                  d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                />
              </svg>
            )}
            <span>
              {loading ? "Connecting to Google..." : "Continue with Google"}
            </span>
          </button>
        </div>

        {/* Domain Warning Guidance Card if Google Auth needs domain whitelisting */}
        {domainMismatchWarning && (
          <div className="mb-4 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-200 shrink-0">
            <div className="flex items-start gap-2">
              <AlertCircle className="h-4 w-4 text-amber-400 shrink-0 mt-0.5" />
              <div className="flex-1 space-y-1.5">
                <p className="font-bold text-white">Google Sign-In Preview Notice:</p>
                <p className="text-[11px] text-amber-200/90 leading-relaxed">
                  To use Google Sign-In on this preview, add this domain to Firebase Console &rarr; Authentication &rarr; Settings &rarr; Authorized domains:
                </p>
                <div className="flex items-center gap-2 bg-slate-950/80 px-2.5 py-1.5 rounded-lg border border-amber-500/30 font-mono text-[10px] text-amber-300">
                  <span className="truncate flex-1">{domainMismatchWarning}</span>
                  <button
                    type="button"
                    onClick={handleCopyDomain}
                    className="p-1 hover:text-white transition-colors cursor-pointer"
                    title="Copy domain"
                  >
                    {copiedDomain ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                  </button>
                </div>
                <p className="text-[11px] font-semibold text-emerald-400 pt-1">
                  💡 Or simply sign in or register with Email & Password below instantly!
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Divider */}
        <div className="mb-4 flex items-center justify-between text-[10px] text-slate-500 font-bold uppercase tracking-wider shrink-0">
          <span className="h-px bg-slate-800 w-full" />
          <span className="px-3 shrink-0">OR WITH EMAIL</span>
          <span className="h-px bg-slate-800 w-full" />
        </div>

        {/* Tab Switcher: Sign In vs Create Account */}
        {!isForgotPassword && (
          <div className="flex bg-slate-950/80 border border-slate-800 p-1 rounded-xl mb-4 shrink-0">
            <button
              type="button"
              onClick={() => {
                setIsSignUp(false);
                setError(null);
                setDomainMismatchWarning(null);
              }}
              className={`flex-1 py-2 rounded-lg text-xs font-black uppercase tracking-wider transition-all cursor-pointer ${
                !isSignUp 
                  ? 'bg-emerald-500 text-white shadow-md' 
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setIsSignUp(true);
                setError(null);
                setDomainMismatchWarning(null);
              }}
              className={`flex-1 py-2 rounded-lg text-xs font-black uppercase tracking-wider transition-all cursor-pointer ${
                isSignUp 
                  ? 'bg-emerald-500 text-white shadow-md' 
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Create Account
            </button>
          </div>
        )}

        {/* Alerts */}
        {error && (
          <div className="mb-4 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs font-bold text-rose-300 flex items-start gap-2 shrink-0 animate-fade-in">
            <AlertCircle className="h-4 w-4 text-rose-400 shrink-0 mt-0.5" />
            <div className="flex-1">
              <span>{error}</span>
              {error.includes("Create Account") && !isSignUp && (
                <button
                  type="button"
                  onClick={() => {
                    setIsSignUp(true);
                    setError(null);
                  }}
                  className="block mt-1 text-amber-300 hover:text-amber-200 underline font-black"
                >
                  Switch to Create Account &rarr;
                </button>
              )}
            </div>
          </div>
        )}

        {successMsg && (
          <div className="mb-4 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs font-bold text-emerald-300 flex items-center gap-2 shrink-0 animate-fade-in">
            <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}

        {/* Scrollable Form Area */}
        <div className="overflow-y-auto pr-1 -mr-1 flex-1 space-y-3.5">
          <form onSubmit={handleSubmit} className="space-y-3">
            {isForgotPassword ? (
              <div>
                <p className="text-xs text-slate-300 mb-3">
                  Enter your account email to receive a password reset link:
                </p>
                <label className="block text-[10px] font-black uppercase text-slate-400 tracking-wider mb-1">
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                  <input
                    type="email"
                    required
                    placeholder="you@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full rounded-xl border border-slate-800 bg-slate-950 pl-10 pr-4 py-2.5 text-xs text-white placeholder-slate-600 focus:border-emerald-500/50 focus:outline-none transition-all font-semibold"
                  />
                </div>
              </div>
            ) : (
              <>
                {isSignUp && (
                  <>
                    <div>
                      <label className="block text-[10px] font-black uppercase text-slate-400 tracking-wider mb-1">
                        Username / Handle
                      </label>
                      <div className="relative">
                        <User className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                        <input
                          type="text"
                          required
                          placeholder="e.g. KnightRider"
                          value={username}
                          onChange={(e) => setUsername(e.target.value)}
                          className="w-full rounded-xl border border-slate-800 bg-slate-950 pl-10 pr-4 py-2.5 text-xs text-white placeholder-slate-600 focus:border-emerald-500/50 focus:outline-none transition-all font-semibold"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-[10px] font-black uppercase text-slate-400 tracking-wider mb-1">
                        Full Name (Optional)
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. Magnus Carlsen"
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        className="w-full rounded-xl border border-slate-800 bg-slate-950 px-4 py-2.5 text-xs text-white placeholder-slate-600 focus:border-emerald-500/50 focus:outline-none transition-all font-semibold"
                      />
                    </div>
                  </>
                )}

                <div>
                  <label className="block text-[10px] font-black uppercase text-slate-400 tracking-wider mb-1">
                    Email Address
                  </label>
                  <div className="relative">
                    <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                    <input
                      type="email"
                      required
                      placeholder="you@example.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full rounded-xl border border-slate-800 bg-slate-950 pl-10 pr-4 py-2.5 text-xs text-white placeholder-slate-600 focus:border-emerald-500/50 focus:outline-none transition-all font-semibold"
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-[10px] font-black uppercase text-slate-400 tracking-wider">
                      Password
                    </label>
                    {!isSignUp && (
                      <button
                        type="button"
                        onClick={() => {
                          setIsForgotPassword(true);
                          setError(null);
                        }}
                        className="text-[10px] font-semibold text-slate-400 hover:text-amber-400 transition-colors"
                      >
                        Forgot password?
                      </button>
                    )}
                  </div>
                  <div className="relative">
                    <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                    <input
                      type="password"
                      required
                      minLength={6}
                      placeholder="At least 6 characters"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full rounded-xl border border-slate-800 bg-slate-950 pl-10 pr-4 py-2.5 text-xs text-white placeholder-slate-600 focus:border-emerald-500/50 focus:outline-none transition-all font-semibold"
                    />
                  </div>
                </div>
              </>
            )}

            {/* Submit Button */}
            <button
              type="submit"
              disabled={loading}
              className="w-full bg-gradient-to-r from-emerald-600 to-green-500 hover:from-emerald-500 hover:to-green-400 active:scale-[0.98] text-white font-black uppercase text-xs tracking-wider py-3 rounded-xl shadow-lg shadow-emerald-500/20 transition-all flex items-center justify-center gap-2 cursor-pointer mt-2"
            >
              {loading ? (
                <Loader2 className="h-4 w-4 animate-spin text-white" />
              ) : isForgotPassword ? (
                <>
                  <KeyRound className="h-4 w-4" /> Send Reset Link
                </>
              ) : isSignUp ? (
                <>
                  <UserPlus className="h-4 w-4" /> Create Free Account
                </>
              ) : (
                <>
                  <LogIn className="h-4 w-4" /> Sign In
                </>
              )}
            </button>

            {isForgotPassword && (
              <button
                type="button"
                onClick={() => {
                  setIsForgotPassword(false);
                  setError(null);
                }}
                className="w-full text-center text-xs text-slate-400 hover:text-white pt-1"
              >
                &larr; Back to Sign In
              </button>
            )}
          </form>
        </div>
      </motion.div>
    </div>
  );
}
