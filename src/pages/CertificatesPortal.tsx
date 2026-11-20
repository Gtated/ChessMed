import React, { useState, useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';
import { usePlayAuth } from '../context/PlayAuthContext';
import { getCertificateConfig, downloadCertificatePDF, E_Certificate, CertificateConfig } from '../lib/certificateService';
import { collection, query, where, getDocs } from 'firebase/firestore';
import { db } from '../lib/firebase';
import SEO from '../components/SEO';
import { 
  Award, 
  Download, 
  User, 
  Mail, 
  Lock, 
  CheckCircle2, 
  AlertTriangle, 
  ShieldCheck, 
  Sparkles, 
  Loader2, 
  ArrowRight,
  Phone,
  Search,
  ExternalLink,
  MessageSquare,
  FileCheck2,
  Calendar,
  Trophy
} from 'lucide-react';

const DEFAULT_CONFIG: CertificateConfig = {
  header: 'CHESSMED GRAND ARENA',
  subtitle: 'CERTIFICATE OF ACHIEVEMENT & CHAMPIONSHIP STANDING',
  body1: 'This credential is officially conferred to certify that ChessMed Arena competitor',
  body2: 'has successfully completed and participated with high competitive standing in the tournament event',
  signatureName: 'Nilesh',
  signatureTitle: 'CEO & Founder, ChessMed Academy',
  enabled: true,
};

export default function CertificatesPortal() {
  const { user, userProfile, loading: authLoading, loginWithEmail, registerWithEmail, sendPasswordReset, logout } = usePlayAuth();
  const [searchParams] = useSearchParams();

  // Certificate template configuration
  const [certConfig, setCertConfig] = useState<CertificateConfig>(DEFAULT_CONFIG);

  // Search input & results states
  const [searchQueryStr, setSearchQueryStr] = useState<string>(() => searchParams.get('q') || searchParams.get('email') || '');
  const [searching, setSearching] = useState(false);
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [hasSearched, setHasSearched] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);

  // Custom print names map: { [regId: string]: string }
  const [customPrintNames, setCustomPrintNames] = useState<Record<string, string>>({});

  // Optional Auth Drawer / Modal toggle for members who wish to log in
  const [showAuthSection, setShowAuthSection] = useState(false);
  const [isRegisterMode, setIsRegisterMode] = useState(false);
  const [isResetPasswordMode, setIsResetPasswordMode] = useState(false);
  const [resetSuccessMessage, setResetSuccessMessage] = useState<string | null>(null);
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authUsername, setAuthUsername] = useState('');
  const [authPhone, setAuthPhone] = useState('');
  const [authCountryCode, setAuthCountryCode] = useState('+91');
  const [formError, setFormError] = useState<string | null>(null);
  const [formLoading, setFormLoading] = useState(false);

  // Fetch certificate template configuration
  useEffect(() => {
    getCertificateConfig()
      .then(config => {
        if (config) setCertConfig(config);
      })
      .catch(err => {
        console.warn("Using default certificate config:", err?.message || err);
      });
  }, []);

  // Multi-source Search: Checks Server Store (/api/certificates/search) & Firestore
  const performSearch = async (searchTerm: string) => {
    const term = searchTerm.trim();
    if (!term) return;

    setSearching(true);
    setSearchError(null);
    setHasSearched(true);

    const mergedList: any[] = [];
    const seenIds = new Set<string>();

    const addUnique = (item: any) => {
      const key = item.id || item.paymentId || `${item.email}_${item.name}`;
      if (!seenIds.has(key)) {
        seenIds.add(key);
        mergedList.push(item);
      }
    };

    // 1. Search Server-Side Store (/api/certificates/search)
    try {
      const res = await fetch('/api/certificates/search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: term })
      });
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.certificates)) {
          data.certificates.forEach(addUnique);
        }
      }
    } catch (err) {
      console.warn("Server certificate search warning:", err);
    }

    // 2. Direct Firestore Search with multiple query variations
    try {
      const variations = Array.from(new Set([
        term,
        term.toLowerCase(),
        term.charAt(0).toUpperCase() + term.slice(1),
        term.replace(/^@/, '')
      ]));

      // Query by email
      for (const v of variations) {
        try {
          const qEmail = query(collection(db, 'tournament-registrations'), where('email', '==', v));
          const snap = await getDocs(qEmail);
          snap.forEach(d => addUnique({ id: d.id, ...d.data() }));
        } catch {}
      }

      // Query by Lichess username
      for (const v of variations) {
        try {
          const qLichess = query(collection(db, 'tournament-registrations'), where('lichessUsername', '==', v));
          const snap = await getDocs(qLichess);
          snap.forEach(d => addUnique({ id: d.id, ...d.data() }));
        } catch {}
      }

      // Also check Firestore play_certificates collection if already issued
      for (const v of variations) {
        try {
          const qCert = query(collection(db, 'play_certificates'), where('recipientName', '==', v));
          const snap = await getDocs(qCert);
          snap.forEach(d => {
            const cData = d.data();
            addUnique({
              id: d.id,
              name: cData.recipientName,
              tournamentName: cData.tournamentTitle,
              tournamentDate: cData.tournamentDate,
              paymentStatus: 'completed',
              certificateCode: cData.certificateId || d.id,
              ...cData
            });
          });
        } catch {}
      }
    } catch (fsErr) {
      console.warn("Firestore search warning:", fsErr);
    }

    // Check cached admin list if available
    try {
      const cached = localStorage.getItem('chessmed_cached_admin_tournament-registrations');
      if (cached) {
        const list = JSON.parse(cached);
        if (Array.isArray(list)) {
          const lowerTerm = term.toLowerCase();
          const cleanPhone = term.replace(/\D/g, '');
          list.forEach((item: any) => {
            const email = String(item.email || '').toLowerCase();
            const lichess = String(item.lichessUsername || '').toLowerCase();
            const name = String(item.name || item.studentName || '').toLowerCase();
            const phone = String(item.phone || '').replace(/\D/g, '');
            if (
              email === lowerTerm ||
              lichess === lowerTerm ||
              lichess === lowerTerm.replace(/^@/, '') ||
              name.includes(lowerTerm) ||
              (cleanPhone && phone.includes(cleanPhone))
            ) {
              addUnique(item);
            }
          });
        }
      }
    } catch {}

    setSearchResults(mergedList);

    // Initialize custom print names
    const printMap: Record<string, string> = {};
    mergedList.forEach(item => {
      printMap[item.id] = item.name || item.studentName || 'ChessMed Competitor';
    });
    setCustomPrintNames(prev => ({ ...prev, ...printMap }));

    if (mergedList.length === 0) {
      setSearchError(`No verified records found for "${term}". Please ensure you entered the exact Email, Phone, or Lichess username used during the October 25th tournament registration.`);
    }

    setSearching(false);
  };

  // Auto-search on page load if user is logged in OR query param is present
  useEffect(() => {
    const qParam = searchParams.get('q') || searchParams.get('email');
    if (qParam && qParam.trim()) {
      setSearchQueryStr(qParam.trim());
      performSearch(qParam.trim());
    } else if (user?.email) {
      setSearchQueryStr(user.email);
      performSearch(user.email);
    }
  }, [user]);

  // Handle Search Form Submission
  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQueryStr.trim()) return;
    performSearch(searchQueryStr.trim());
  };

  // Trigger PDF Certificate Download
  const handleDownloadPDF = (reg: any) => {
    const config = certConfig || DEFAULT_CONFIG;
    const certCode = reg.certificateCode || `CM-OCT25-${String(reg.id || Date.now()).replace(/[^a-zA-Z0-9]/g, '').slice(-6).toUpperCase()}`;
    const printName = (customPrintNames[reg.id] || reg.name || reg.studentName || 'Accredited Competitor').trim();

    const cert: E_Certificate = {
      certificateId: certCode,
      userId: user?.uid || reg.id || 'participant',
      tournamentId: reg.id || 'tmt_oct_25',
      tournamentTitle: reg.tournamentName || 'ChessMed Sunday Grand Rapid Championship',
      tournamentDate: 'Sunday, October 25, 2026',
      recipientName: printName,
      position: reg.position || 'Confirmed Grand Contender',
      score: reg.score || 0,
      issuedAt: reg.createdAt || null
    };

    downloadCertificatePDF(cert, config);
  };

  // Handle Optional Member Login
  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authEmail.trim() || !authPassword.trim()) return;
    setFormLoading(true);
    setFormError(null);
    try {
      await loginWithEmail(authEmail.trim().toLowerCase(), authPassword.trim());
      setShowAuthSection(false);
    } catch (err: any) {
      console.error(err);
      setFormError(err.message || 'Invalid email or password combination.');
    } finally {
      setFormLoading(false);
    }
  };

  // Handle Optional Member Registration
  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authEmail.trim() || !authPassword.trim() || !authUsername.trim()) return;
    setFormLoading(true);
    setFormError(null);
    try {
      await registerWithEmail(
        authEmail.trim().toLowerCase(), 
        authPassword.trim(), 
        authUsername.trim(),
        undefined,
        undefined,
        authPhone.trim(),
        authCountryCode.trim()
      );
      setShowAuthSection(false);
    } catch (err: any) {
      console.error(err);
      setFormError(err.message || 'Registration failed.');
    } finally {
      setFormLoading(false);
    }
  };

  // Handle Password Reset
  const handlePasswordResetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authEmail.trim()) {
      setFormError('Please enter your email address to receive the password reset link.');
      return;
    }
    setFormLoading(true);
    setFormError(null);
    try {
      await sendPasswordReset(authEmail.trim().toLowerCase());
      setResetSuccessMessage(`Password reset link sent to ${authEmail.trim()}! Please check your inbox.`);
    } catch (err: any) {
      setFormError(err.message || 'Failed to send password reset email.');
    } finally {
      setFormLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-white pt-36 pb-24 relative overflow-hidden">
      <SEO
        title="25th October Tournament Certificates | ChessMed Academy"
        description="Download your official commemorative completion certificates from the ChessMed Sunday Grand Rapid Championship held on October 25, 2026."
        keywords="chess tournament certificate, download chess certificate, 25th oct chess tournament, ChessMed certificate portal"
        canonical="/certificates"
      />

      {/* Decorative background glows */}
      <div className="absolute top-[12%] left-[-10%] w-[500px] h-[500px] bg-brand-accent/5 rounded-full blur-[140px] pointer-events-none" />
      <div className="absolute bottom-[10%] right-[-10%] w-[500px] h-[500px] bg-emerald-500/5 rounded-full blur-[140px] pointer-events-none" />

      <div className="max-w-4xl mx-auto px-4 relative z-10">
        
        {/* Portal Title Header */}
        <div className="text-center mb-10">
          <div className="inline-flex items-center gap-2 text-[10px] font-black uppercase text-brand-accent tracking-widest bg-brand-accent/10 border border-brand-accent/25 px-4.5 py-1.5 rounded-full mb-4">
            <Trophy className="w-4 h-4 text-brand-accent" /> October 25th Tournament Certificates
          </div>
          <h1 className="text-3xl sm:text-4xl md:text-5xl font-display font-black tracking-tight uppercase italic text-white">
            OFFICIAL <span className="text-brand-accent">TOURNAMENT CERTIFICATES</span>
          </h1>
          <p className="text-slate-400 text-xs sm:text-sm font-medium mt-2 max-w-xl mx-auto leading-relaxed">
            All players who registered and competed in the Sunday Grand Rapid Championship on October 25, 2026 can instantly download their verified completion certificate.
          </p>
        </div>

        {/* PRIMARY CERTIFICATE SEARCH & RETRIEVAL CARD (NO LOGIN REQUIRED) */}
        <motion.div 
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          className="glass-card p-6 sm:p-8 rounded-3xl border-2 border-emerald-500/30 bg-slate-900/90 shadow-2xl relative mb-10"
        >
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-6 border-b border-slate-800">
            <div>
              <span className="text-[10px] font-black uppercase tracking-wider text-emerald-400 block">
                Instant Certificate Finder
              </span>
              <h2 className="text-lg sm:text-xl font-display font-black text-white uppercase italic mt-0.5">
                Retrieve Your E-Certificate
              </h2>
              <p className="text-slate-400 text-xs mt-1">
                Enter your registered Email address, Phone number, or Lichess username below.
              </p>
            </div>
            
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-950 border border-slate-800 text-xs shrink-0">
              <Calendar className="w-3.5 h-3.5 text-amber-400" />
              <span className="text-slate-300 font-bold">Event Date: Oct 25, 2026</span>
            </div>
          </div>

          {/* Search Form */}
          <form onSubmit={handleSearchSubmit} className="mt-6 space-y-3">
            <div className="flex flex-col sm:flex-row gap-3">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-500 absolute left-4 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  required
                  placeholder="Enter Email, Phone (e.g. 9425782019) or Lichess ID"
                  value={searchQueryStr}
                  onChange={(e) => setSearchQueryStr(e.target.value)}
                  className="w-full pl-11 pr-4 py-3.5 rounded-xl border border-slate-800 bg-slate-950 text-white placeholder-slate-500 text-sm focus:outline-none focus:border-brand-accent font-medium shadow-inner"
                />
              </div>
              <button
                type="submit"
                disabled={searching}
                className="bg-brand-accent hover:bg-green-500 text-slate-950 font-black uppercase text-xs tracking-widest px-8 py-3.5 rounded-xl transition-all shadow-lg shadow-brand-accent/20 cursor-pointer flex items-center justify-center gap-2 shrink-0 disabled:opacity-50"
              >
                {searching ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Searching...</span>
                  </>
                ) : (
                  <>
                    <FileCheck2 className="w-4 h-4" />
                    <span>Find Certificate</span>
                  </>
                )}
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between text-[11px] text-slate-400 pt-1">
              <span>Example search: player email, parent email, WhatsApp phone, or Lichess handle.</span>
              {user && (
                <span className="text-emerald-400 font-semibold">
                  Logged in as: {user.email}
                </span>
              )}
            </div>
          </form>

          {/* Search Error Notice with Helpful Resolution */}
          {searchError && (
            <motion.div 
              initial={{ opacity: 0, y: -5 }}
              animate={{ opacity: 1, y: 0 }}
              className="mt-6 p-5 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs space-y-3"
            >
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold text-white text-xs">{searchError}</p>
                  <p className="text-slate-300 text-[11px] mt-1">
                    Try searching with the alternate phone number or parent email used on the payment screen.
                  </p>
                </div>
              </div>

              <div className="pt-2 border-t border-amber-500/20 flex flex-col sm:flex-row items-center justify-between gap-3">
                <span className="text-[11px] text-slate-300">Need help from our tournament coordinator?</span>
                <a
                  href={`https://wa.me/919425782019?text=${encodeURIComponent(`Hello, I participated in the 25th October tournament and need assistance finding my certificate for query: ${searchQueryStr}`)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-4 py-2 rounded-xl bg-[#25D366] hover:bg-[#20BA56] text-slate-950 font-bold text-xs uppercase tracking-wider transition-all inline-flex items-center gap-1.5 shrink-0"
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  <span>WhatsApp Tournament Desk</span>
                </a>
              </div>
            </motion.div>
          )}
        </motion.div>

        {/* SEARCH RESULTS: VERIFIED CERTIFICATES */}
        {searchResults.length > 0 && (
          <div className="space-y-6 mb-12">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-display font-black uppercase text-white tracking-wide flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-emerald-400" />
                Verified Certificates ({searchResults.length})
              </h3>
              <span className="text-xs text-slate-400">Ready for instant high-res PDF download</span>
            </div>

            {searchResults.map((reg, idx) => {
              const currentName = customPrintNames[reg.id] ?? (reg.name || reg.studentName || 'ChessMed Competitor');
              const certId = reg.certificateCode || `CM-OCT25-${String(reg.id).replace(/[^a-zA-Z0-9]/g, '').slice(-6).toUpperCase()}`;

              return (
                <motion.div
                  key={reg.id || idx}
                  initial={{ opacity: 0, y: 15 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="glass-card p-6 sm:p-8 rounded-3xl border-2 border-emerald-500/40 bg-gradient-to-b from-slate-900/95 via-slate-900/90 to-emerald-950/20 shadow-2xl relative overflow-hidden"
                >
                  <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6 pb-6 border-b border-slate-800">
                    <div className="flex items-center gap-4">
                      <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-emerald-400 to-teal-400 text-slate-950 flex items-center justify-center text-3xl font-black shrink-0 shadow-lg shadow-emerald-500/20">
                        🎓
                      </div>
                      <div>
                        <div className="flex items-center gap-2 flex-wrap mb-1">
                          <span className="text-[10px] font-black uppercase tracking-wider bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 px-2.5 py-0.5 rounded-full flex items-center gap-1 font-mono">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                            {certId}
                          </span>
                          <span className="text-[10px] font-black uppercase tracking-wider bg-amber-400 text-slate-950 px-2 py-0.5 rounded-full font-bold">
                            VERIFIED PARTICIPANT
                          </span>
                        </div>
                        <h4 className="text-xl sm:text-2xl font-display font-black text-white uppercase italic tracking-tight">
                          {currentName}
                        </h4>
                        <p className="text-slate-400 text-xs mt-0.5">
                          {reg.tournamentName || 'ChessMed Sunday Grand Rapid Championship'} • October 25, 2026
                        </p>
                      </div>
                    </div>

                    <button
                      onClick={() => handleDownloadPDF(reg)}
                      className="w-full md:w-auto bg-gradient-to-r from-emerald-400 via-teal-400 to-emerald-500 hover:brightness-110 text-slate-950 font-black uppercase text-xs tracking-widest px-8 py-4 rounded-2xl shadow-xl shadow-emerald-500/25 transition-all hover:scale-105 active:scale-95 cursor-pointer flex items-center justify-center gap-2.5 shrink-0"
                    >
                      <Download className="w-4 h-4 stroke-[2.5]" />
                      <span>Download Certificate (PDF)</span>
                    </button>
                  </div>

                  {/* Player Name Customizer */}
                  <div className="mt-5 p-4 rounded-2xl bg-slate-950/80 border border-slate-800 space-y-2">
                    <label className="text-xs font-bold text-slate-300 block">
                      Edit Name on Certificate (if you want formal / student full name):
                    </label>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={currentName}
                        onChange={(e) => setCustomPrintNames(prev => ({ ...prev, [reg.id]: e.target.value }))}
                        className="flex-1 rounded-xl border border-slate-800 bg-slate-900 px-3.5 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-brand-accent font-semibold"
                        placeholder="Type student name exactly as it should appear on the printed certificate"
                      />
                      <button
                        onClick={() => handleDownloadPDF(reg)}
                        className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-emerald-400 text-xs font-bold transition-colors cursor-pointer flex items-center gap-1.5 shrink-0"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Re-Download</span>
                      </button>
                    </div>
                  </div>

                  {/* Verification Record Info */}
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-[11px] text-slate-400 pt-2">
                    <div className="flex items-center gap-3">
                      {reg.email && <span>Email: <strong className="text-slate-300">{reg.email}</strong></span>}
                      {reg.lichessUsername && <span>• Lichess: <strong className="text-amber-400">@{reg.lichessUsername}</strong></span>}
                    </div>
                    <Link
                      to={`/play-zone/verify?id=${certId}`}
                      className="text-amber-400 hover:text-amber-300 underline font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <span>Public Authenticity Verification Link</span>
                      <ExternalLink className="w-3 h-3" />
                    </Link>
                  </div>
                </motion.div>
              );
            })}
          </div>
        )}

        {/* DEMO CLASS BENEFIT FOR TOURNAMENT COMPETITORS */}
        <div className="p-6 rounded-3xl bg-gradient-to-r from-amber-500/10 via-yellow-500/5 to-slate-950 border border-amber-500/30 flex flex-col sm:flex-row items-center justify-between gap-5 mb-10">
          <div className="flex items-center gap-4 text-left">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-amber-400 to-yellow-300 text-slate-950 flex items-center justify-center text-2xl font-black shrink-0 shadow-md">
              ♟️
            </div>
            <div>
              <span className="text-xs font-black uppercase text-amber-300 block">
                Want to review your tournament games?
              </span>
              <p className="text-xs text-slate-300 mt-0.5">
                Book a complimentary 1-on-1 analysis session with our FIDE certified master coaches.
              </p>
            </div>
          </div>
          <Link
            to="/book-free-trial?source=tournament_review"
            className="w-full sm:w-auto px-6 py-3 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-400 hover:from-amber-300 hover:to-yellow-300 text-slate-950 font-black uppercase text-xs tracking-wider transition-all shadow-md shrink-0 text-center"
          >
            Book Free Demo Class
          </Link>
        </div>

        {/* OPTIONAL ACCOUNT ACCESS TOGGLE FOR REGISTERED MEMBERS */}
        <div className="text-center pt-4 border-t border-slate-900">
          <button
            type="button"
            onClick={() => setShowAuthSection(!showAuthSection)}
            className="text-xs font-bold text-slate-400 hover:text-white underline cursor-pointer transition-colors inline-flex items-center gap-1.5"
          >
            <User className="w-3.5 h-3.5" />
            <span>{showAuthSection ? 'Hide ChessMed Member Login' : 'Are you a ChessMed Academy Member? Click here to sign in'}</span>
          </button>
        </div>

        {/* Collapsible Member Auth Form */}
        <AnimatePresence>
          {showAuthSection && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="mt-6 max-w-md mx-auto overflow-hidden"
            >
              <div className="glass-card p-6 rounded-3xl border border-slate-800 bg-slate-900/90 shadow-xl space-y-4 text-left">
                <div className="flex items-center justify-between pb-3 border-b border-slate-800">
                  <h4 className="text-sm font-black uppercase text-white">
                    {isResetPasswordMode ? 'Reset Password' : isRegisterMode ? 'Create Member Account' : 'Member Sign In'}
                  </h4>
                  <button
                    onClick={() => setShowAuthSection(false)}
                    className="text-xs text-slate-500 hover:text-slate-300"
                  >
                    Close
                  </button>
                </div>

                {formError && (
                  <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-300 text-xs">
                    {formError}
                  </div>
                )}

                {resetSuccessMessage && (
                  <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs">
                    {resetSuccessMessage}
                  </div>
                )}

                {isResetPasswordMode ? (
                  <form onSubmit={handlePasswordResetSubmit} className="space-y-3">
                    <input
                      type="email"
                      required
                      placeholder="Account email"
                      value={authEmail}
                      onChange={(e) => setAuthEmail(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-800 bg-slate-950 text-white text-xs focus:outline-none focus:border-brand-accent"
                    />
                    <button
                      type="submit"
                      disabled={formLoading}
                      className="w-full py-2.5 rounded-xl bg-brand-accent text-slate-950 text-xs font-black uppercase tracking-wider"
                    >
                      {formLoading ? 'Sending...' : 'Send Reset Link'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsResetPasswordMode(false)}
                      className="text-[11px] text-slate-400 hover:text-white underline block mx-auto text-center mt-2"
                    >
                      Back to Sign In
                    </button>
                  </form>
                ) : (
                  <form onSubmit={isRegisterMode ? handleRegisterSubmit : handleLoginSubmit} className="space-y-3">
                    {isRegisterMode && (
                      <input
                        type="text"
                        required
                        placeholder="Full Name"
                        value={authUsername}
                        onChange={(e) => setAuthUsername(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-800 bg-slate-950 text-white text-xs focus:outline-none focus:border-brand-accent"
                      />
                    )}
                    <input
                      type="email"
                      required
                      placeholder="Account Email"
                      value={authEmail}
                      onChange={(e) => setAuthEmail(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-800 bg-slate-950 text-white text-xs focus:outline-none focus:border-brand-accent"
                    />
                    <input
                      type="password"
                      required
                      placeholder="Password"
                      value={authPassword}
                      onChange={(e) => setAuthPassword(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-800 bg-slate-950 text-white text-xs focus:outline-none focus:border-brand-accent"
                    />

                    <button
                      type="submit"
                      disabled={formLoading}
                      className="w-full py-2.5 rounded-xl bg-brand-accent text-slate-950 text-xs font-black uppercase tracking-wider"
                    >
                      {formLoading ? 'Processing...' : isRegisterMode ? 'Register Member' : 'Sign In'}
                    </button>

                    <div className="flex justify-between items-center text-[11px] text-slate-400 pt-2">
                      <button
                        type="button"
                        onClick={() => {
                          setIsRegisterMode(!isRegisterMode);
                          setFormError(null);
                        }}
                        className="hover:text-white underline"
                      >
                        {isRegisterMode ? 'Already have an account? Sign In' : 'Create new account'}
                      </button>
                      {!isRegisterMode && (
                        <button
                          type="button"
                          onClick={() => {
                            setIsResetPasswordMode(true);
                            setFormError(null);
                          }}
                          className="hover:text-white underline"
                        >
                          Forgot Password?
                        </button>
                      )}
                    </div>
                  </form>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

      </div>
    </div>
  );
}
