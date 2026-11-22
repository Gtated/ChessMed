import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { 
  Trophy, 
  MessageSquare, 
  CheckCircle2, 
  ShieldCheck, 
  Lock, 
  AlertCircle, 
  Calendar, 
  Clock, 
  Medal, 
  Sparkles,
  Globe2,
  RefreshCw,
  ExternalLink,
  ArrowRight
} from 'lucide-react';
import { Link } from 'react-router-dom';
import SEO from '../components/SEO';
import { usePlayAuth } from '../context/PlayAuthContext';
import { addTournamentRegistration } from '../lib/firebase';
import { formatDisplayPhone } from '../data/tournamentAdminData';
import { cleanPhone, phoneError, phoneMaxLen, storedPhone } from '../lib/phone';
import { trackCustomEvent } from '../components/AnalyticsTracker';

const LICHESS_TOURNAMENT_URL = 'https://lichess.org/tournament/HcugPUZ2';

// Sunday Grand Rapid Championship Target: October 25, 2026 at 11:00 AM IST
const RAPID_TOURNAMENT_TARGET = new Date('2026-10-25T11:00:00+05:30');

export default function TournamentRegistration() {
  const { user, userProfile } = usePlayAuth();

  // Flag: Stop taking entries for the tournament as requested
  const REGISTRATIONS_OPEN = false;

  // Automatic Country & Currency State (Default: Detecting, with fallback based on timezone)
  const [currency, setCurrency] = useState<{
    symbol: string;
    code: 'INR' | 'USD';
    amount: number;
    amountInUnits: number;
    countryName: string;
    countryCode: string;
    isIndia: boolean;
  }>({
    symbol: '₹',
    code: 'INR',
    amount: 199,
    amountInUnits: 19900,
    countryName: 'India',
    countryCode: 'IN',
    isIndia: true,
  });

  const [detectingCountry, setDetectingCountry] = useState(true);

  // Rapid Tournament (October 25, 2026 • 11:00 AM IST) Form States
  const [rapidStudentName, setRapidStudentName] = useState(userProfile?.fullName || '');
  const [rapidStudentAge, setRapidStudentAge] = useState(userProfile?.age ? String(userProfile.age) : '10');
  const [rapidEmail, setRapidEmail] = useState(user?.email || userProfile?.email || '');
  const [rapidPhone, setRapidPhone] = useState(userProfile?.phone || '');
  const [rapidCountryCode, setRapidCountryCode] = useState(userProfile?.countryCode || '+91');
  const [rapidLichessUsername, setRapidLichessUsername] = useState('');
  const [rapidSubmitting, setRapidSubmitting] = useState(false);
  const [rapidError, setRapidError] = useState<string | null>(null);
  const [rapidRegistration, setRapidRegistration] = useState<any | null>(null);

  // Sunday Tournament Countdown
  const [countdown, setCountdown] = useState<{ days: number; hours: number; minutes: number; seconds: number }>({
    days: 0,
    hours: 0,
    minutes: 0,
    seconds: 0,
  });

  // Country detection on mount
  useEffect(() => {
    let isMounted = true;

    const detectLocationAndCurrency = async () => {
      setDetectingCountry(true);
      let detectedAsIndia = true;
      let detectedCountryName = 'India';
      let detectedCountryCode = 'IN';

      // 1. Check local timezone first for zero-latency initial estimate
      try {
        const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
        const isIndianTz = tz.includes('Kolkata') || tz.includes('India') || tz === 'Asia/Calcutta';
        if (!isIndianTz && tz) {
          detectedAsIndia = false;
          detectedCountryName = 'International';
          detectedCountryCode = 'GLOBAL';
        }
      } catch (e) {
        console.warn('Timezone check bypassed:', e);
      }

      // 2. Query server /api/detect-country endpoint for authoritative IP headers
      try {
        const res = await fetch('/api/detect-country', { signal: AbortSignal.timeout(2500) });
        if (res.ok) {
          const data = await res.json();
          if (data.country && data.country !== 'LOCAL' && data.country !== 'FALLBACK' && data.country !== 'UNKNOWN') {
            detectedCountryCode = data.country;
            detectedAsIndia = data.country === 'IN';
            detectedCountryName = detectedAsIndia ? 'India' : data.country;
          }
        }
      } catch (serverErr) {
        // Fallback to client-side public IP lookup if server is unavailable
        try {
          const ipRes = await fetch('https://ipapi.co/json/', { signal: AbortSignal.timeout(2000) });
          if (ipRes.ok) {
            const ipData = await ipRes.json();
            if (ipData.country_code || ipData.country) {
              const code = (ipData.country_code || ipData.country).toUpperCase();
              detectedCountryCode = code;
              detectedAsIndia = code === 'IN';
              detectedCountryName = ipData.country_name || (detectedAsIndia ? 'India' : code);
            }
          }
        } catch {
          // Keep timezone estimation
        }
      }

      if (isMounted) {
        if (detectedAsIndia) {
          setCurrency({
            symbol: '₹',
            code: 'INR',
            amount: 199,
            amountInUnits: 19900,
            countryName: 'India',
            countryCode: 'IN',
            isIndia: true,
          });
          setRapidCountryCode('+91');
        } else {
          setCurrency({
            symbol: '$',
            code: 'USD',
            amount: 9.99,
            amountInUnits: 999,
            countryName: detectedCountryName,
            countryCode: detectedCountryCode,
            isIndia: false,
          });
          if (rapidCountryCode === '+91') {
            setRapidCountryCode('+1');
          }
        }
        setDetectingCountry(false);
      }
    };

    detectLocationAndCurrency();

    return () => {
      isMounted = false;
    };
  }, []);

  // Sync profile details if logged in
  useEffect(() => {
    if (userProfile) {
      if (!rapidStudentName && userProfile.fullName) setRapidStudentName(userProfile.fullName);
      if (!rapidEmail && userProfile.email) setRapidEmail(userProfile.email);
      if (!rapidPhone && userProfile.phone) setRapidPhone(storedPhone(userProfile.phone, userProfile.countryCode || rapidCountryCode));
      if (userProfile.countryCode) setRapidCountryCode(userProfile.countryCode);
    }
  }, [userProfile]);

  // Load existing user registration from cache
  useEffect(() => {
    try {
      const savedRapid = localStorage.getItem('chessmed_rapid_tournament_my_reg');
      if (savedRapid) {
        setRapidRegistration(JSON.parse(savedRapid));
      }
    } catch (e) {
      console.warn('Failed reading rapid registration cache:', e);
    }
  }, []);

  // Update countdown to Sunday 11:00 AM IST (October 25, 2026)
  useEffect(() => {
    const updateTimer = () => {
      const now = new Date();
      const diffMs = RAPID_TOURNAMENT_TARGET.getTime() - now.getTime();

      if (diffMs <= 0) {
        setCountdown({ days: 0, hours: 0, minutes: 0, seconds: 0 });
      } else {
        const totalSecs = Math.floor(diffMs / 1000);
        const days = Math.floor(totalSecs / (3600 * 24));
        const hours = Math.floor((totalSecs % (3600 * 24)) / 3600);
        const minutes = Math.floor((totalSecs % 3600) / 60);
        const seconds = totalSecs % 60;
        setCountdown({ days, hours, minutes, seconds });
      }
    };

    updateTimer();
    const interval = setInterval(updateTimer, 1000);
    return () => clearInterval(interval);
  }, []);

  // Dynamically load Razorpay checkout script
  const loadRazorpayScript = (): Promise<boolean> => {
    return new Promise((resolve) => {
      if ((window as any).Razorpay) {
        resolve(true);
        return;
      }
      const script = document.createElement('script');
      script.src = 'https://checkout.razorpay.com/v1/checkout.js';
      script.onload = () => resolve(true);
      script.onerror = () => resolve(false);
      document.body.appendChild(script);
    });
  };

  // Helper to complete registration and store in Server, Firestore & local storage
  const completeRegistrationRecord = async (params: {
    paymentId: string;
    orderId: string;
  }) => {
    const regData = {
      name: rapidStudentName.trim(),
      studentName: rapidStudentName.trim(),
      age: parseInt(rapidStudentAge, 10) || 10,
      email: rapidEmail.trim(),
      phone: formatDisplayPhone(rapidCountryCode, rapidPhone.trim()),
      countryCode: rapidCountryCode,
      country: currency.countryName,
      lichessUsername: rapidLichessUsername.trim().replace(/^@/, ''),
      tournamentDate: '2026-10-25',
      tournamentTime: '11:00 AM IST',
      tournamentName: 'ChessMed Sunday Grand Rapid Championship (October 25, 2026)',
      link: LICHESS_TOURNAMENT_URL,
      amount: currency.amount,
      currency: currency.code,
      paymentMethod: 'razorpay',
      paymentId: params.paymentId,
      orderId: params.orderId,
      razorpayPaymentId: params.paymentId,
      razorpayOrderId: params.orderId,
      paymentStatus: 'completed',
      status: 'confirmed',
      verified: true,
      whatsappConsent: true,
      whatsappSent: false,
      registeredAt: new Date().toISOString(),
      createdAt: new Date().toISOString(),
    };

    let docId = `reg_${Date.now()}`;

    // 1. Authoritative Server-side persistence & single deduplicated confirmation email
    try {
      const serverRes = await fetch('/api/tournament-registration', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(regData)
      });
      if (serverRes.ok) {
        const sData = await serverRes.json();
        if (sData?.registration?.id) {
          docId = sData.registration.id;
        }
      }
    } catch (sErr) {
      console.warn('Server registration save warning (using client fallback):', sErr);
    }

    // 2. Also save to Firestore client-side
    try {
      const id = await addTournamentRegistration(regData);
      if (id) docId = id;
    } catch (dbErr) {
      console.warn('Firestore registration save notice (caching locally):', dbErr);
    }

    const fullReg = { id: docId, ...regData };
    setRapidRegistration(fullReg);
    trackCustomEvent('tournament_registered', {
      studentName: fullReg.name,
      amount: fullReg.amount,
      currency: fullReg.currency,
      tournament: fullReg.tournamentName
    });
    try {
      localStorage.setItem('chessmed_rapid_tournament_my_reg', JSON.stringify(fullReg));
      
      // Also inject into admin local cache if on same machine
      const cachedAdmin = localStorage.getItem('chessmed_cached_admin_tournament-registrations');
      let adminList: any[] = [];
      if (cachedAdmin) {
        try { adminList = JSON.parse(cachedAdmin); } catch {}
      }
      if (Array.isArray(adminList)) {
        const deduped = [fullReg, ...adminList.filter(item => item.id !== docId && item.email !== fullReg.email)];
        localStorage.setItem('chessmed_cached_admin_tournament-registrations', JSON.stringify(deduped));
      }
    } catch {}
  };

  // Real Rapid Tournament Registration via Razorpay (₹199 for India / $9.99 USD for Outside India)
  const handleRapidRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setRapidError(null);

    if (!REGISTRATIONS_OPEN) {
      setRapidError('Tournament registrations are currently closed. No new entries are being accepted.');
      return;
    }

    if (!rapidStudentName.trim()) {
      setRapidError('Please enter the player / student full name.');
      return;
    }
    if (!rapidEmail.trim() || !rapidEmail.includes('@')) {
      setRapidError('Please enter a valid email address.');
      return;
    }
    const rapidPhoneMsg = phoneError(rapidPhone, rapidCountryCode);
    if (rapidPhoneMsg) {
      setRapidError(rapidPhoneMsg);
      return;
    }
    if (!rapidLichessUsername.trim()) {
      setRapidError('Please provide the player Lichess username (or register a free account on lichess.org).');
      return;
    }

    setRapidSubmitting(true);

    try {
      // 1. Create order on server with auto-fetched country currency
      let orderId = `order_trn_${Date.now()}`;
      let keyId = (import.meta as any).env?.VITE_RAZORPAY_KEY_ID || '';

      try {
        const orderRes = await fetch('/api/create-order', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            amount: currency.amount,
            currency: currency.code,
            receipt: `trn_${Date.now()}`.substring(0, 40),
            notes: {
              studentName: rapidStudentName.trim(),
              email: rapidEmail.trim(),
              phone: formatDisplayPhone(rapidCountryCode, rapidPhone.trim()),
              lichessUsername: rapidLichessUsername.trim().replace(/^@/, ''),
              country: currency.countryName,
              tournament: 'Grand Rapid Championship (Oct 25)'
            }
          })
        });

        if (orderRes.ok) {
          const orderData = await orderRes.json();
          if (orderData.orderId) orderId = orderData.orderId;
          if (orderData.keyId) keyId = orderData.keyId;
        }
      } catch (orderErr) {
        console.warn('Server order creation warning:', orderErr);
      }

      // 2. Load Razorpay script
      const scriptLoaded = await loadRazorpayScript();
      if (!scriptLoaded) {
        throw new Error('Unable to connect to Razorpay payment gateway. Please check your internet connection.');
      }

      // 3. Open Razorpay Checkout modal
      const options = {
        key: keyId || 'rzp_test_placeholder',
        amount: currency.amountInUnits,
        currency: currency.code,
        name: 'ChessMed Academy',
        description: `Sunday Rapid Championship Entry (${currency.symbol}${currency.amount})`,
        image: 'https://chessmed.com/favicon.svg',
        order_id: orderId.startsWith('order_') && !orderId.includes('fallback') ? orderId : undefined,
        prefill: {
          name: rapidStudentName.trim(),
          email: rapidEmail.trim(),
          contact: `${rapidCountryCode}${rapidPhone.trim()}`.replace(/\s+/g, '')
        },
        theme: {
          color: '#0f172a'
        },
        handler: async (response: any) => {
          const paymentId = response.razorpay_payment_id || `pay_${Date.now()}`;
          const rzpOrderId = response.razorpay_order_id || orderId;

          await completeRegistrationRecord({
            paymentId,
            orderId: rzpOrderId
          });

          setRapidSubmitting(false);
        },
        modal: {
          ondismiss: () => {
            setRapidSubmitting(false);
          }
        }
      };

      const rzp = new (window as any).Razorpay(options);
      rzp.on('payment.failed', (failResp: any) => {
        setRapidSubmitting(false);
        setRapidError(failResp?.error?.description || 'Payment was not completed. Please try again.');
      });
      rzp.open();
    } catch (err: any) {
      setRapidError(err.message || 'Payment initiation failed. Please try again.');
      setRapidSubmitting(false);
    }
  };

  const tournamentSchema = {
    '@context': 'https://schema.org',
    '@type': 'SportsEvent',
    'name': 'ChessMed Sunday Grand Rapid Championship (October 25, 2026)',
    'description': 'Grand online Sunday chess championship on October 25, 2026 at 11:00 AM IST with custom physical trophies for top 3, official medals for top 10, and verified e-certificates for all participants.',
    'startDate': '2026-10-25T11:00:00+05:30',
    'endDate': '2026-10-25T13:00:00+05:30',
    'eventAttendanceMode': 'https://schema.org/OnlineEventAttendanceMode',
    'eventStatus': 'https://schema.org/EventScheduled',
    'location': {
      '@type': 'VirtualLocation',
      'url': 'https://chessmed.com/tournament-registration'
    },
    'organizer': {
      '@type': 'Organization',
      'name': 'ChessMed Academy',
      'url': 'https://chessmed.com'
    },
    'offers': {
      '@type': 'Offer',
      'price': currency.amount.toString(),
      'priceCurrency': currency.code,
      'url': 'https://chessmed.com/tournament-registration',
      'availability': 'https://schema.org/InStock',
      'validFrom': '2026-10-08T00:00:00+05:30'
    }
  };

  return (
    <div className="pt-28 pb-20 px-4 min-h-screen bg-slate-950 text-white relative overflow-hidden">
      <SEO
        title={`ChessMed Sunday Grand Rapid Championship | October 25th (${currency.symbol}${currency.amount}) | ChessMed`}
        description="Entries are officially open for October 25th at 11:00 AM IST! Register below to claim your confirmed arena ticket and compete for official trophies & medals."
        keywords="sunday chess tournament, october 25 chess tournament, chessmed rapid championship, win chess trophy, lichess rapid arena"
        canonical="/tournament-registration"
        schema={tournamentSchema}
      />

      {/* Decorative ambient lights */}
      <div className="absolute top-[5%] left-[-10%] w-[550px] h-[550px] bg-amber-500/10 rounded-full blur-[140px] pointer-events-none" />
      <div className="absolute top-[40%] right-[-10%] w-[500px] h-[500px] bg-emerald-500/10 rounded-full blur-[140px] pointer-events-none" />

      <div className="max-w-6xl mx-auto relative z-10 space-y-10">
        
        {/* Grand Championship Hero Banner */}
        <div className="text-center space-y-4 max-w-4xl mx-auto">
          <motion.div 
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-emerald-500/15 border border-emerald-500/40 text-emerald-400 text-xs font-black uppercase tracking-widest shadow-lg shadow-emerald-500/10"
          >
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <span>REGISTRATION OPEN 🟢</span>
          </motion.div>

          <div className="text-xs sm:text-sm font-black uppercase tracking-widest text-amber-400 flex items-center justify-center gap-2">
            <Calendar className="w-4 h-4 text-amber-400 inline" />
            <span>SUNDAY • OCT 25 • 11:00 AM IST</span>
          </div>

          <h1 className="text-3xl sm:text-5xl lg:text-6xl font-display font-black tracking-tight italic uppercase text-white">
            ChessMed Sunday Grand <span className="text-brand-accent">Rapid Championship</span>
          </h1>

          <p className="text-sm sm:text-base text-slate-300 font-medium leading-relaxed max-w-2xl mx-auto">
            Entries are officially open for October 25th at 11:00 AM IST! Register below to claim your confirmed arena ticket and compete for official trophies & medals.
          </p>

          {/* Tournament Preparation Free Trial Class Callout */}
          <div className="pt-2 flex justify-center">
            <Link
              to="/book-free-trial?source=tournament_prep"
              className="inline-flex items-center gap-2.5 px-6 py-3 rounded-2xl bg-gradient-to-r from-amber-500/20 via-yellow-500/20 to-emerald-500/20 hover:from-amber-500/30 hover:to-yellow-500/30 border-2 border-amber-400/50 text-amber-300 hover:text-white text-xs sm:text-sm font-black uppercase tracking-wider transition-all shadow-xl shadow-amber-500/15 group cursor-pointer"
            >
              <Sparkles className="w-4 h-4 text-amber-400 group-hover:rotate-12 transition-transform" />
              <span>Preparing for the tournament? Book Free Trial Class</span>
              <ArrowRight className="w-4 h-4 group-hover:translate-x-1.5 transition-transform text-amber-400" />
            </Link>
          </div>
        </div>

        {/* Schedule & Live Countdown Card */}
        <motion.div 
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          className="p-6 sm:p-8 rounded-3xl bg-gradient-to-r from-emerald-500/15 via-teal-500/10 to-amber-500/15 border-2 border-emerald-500/40 shadow-2xl relative overflow-hidden backdrop-blur-md"
        >
          <div className="flex flex-col lg:flex-row items-center justify-between gap-6">
            
            {/* Schedule Details */}
            <div className="flex items-center gap-4 text-left">
              <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-emerald-400 to-teal-500 text-slate-950 flex flex-col items-center justify-center font-black shadow-lg shadow-emerald-500/30 shrink-0">
                <span className="text-[10px] uppercase font-black tracking-wider leading-none">OCT</span>
                <span className="text-2xl font-display font-black leading-tight">25</span>
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap mb-1">
                  <span className="text-[10px] font-black uppercase tracking-wider bg-red-500/20 text-red-400 border border-red-500/30 px-2.5 py-0.5 rounded-full flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-red-400" />
                    ENTRIES CLOSED
                  </span>
                  <span className="text-[10px] font-black uppercase tracking-wider bg-slate-800 text-slate-300 px-2.5 py-0.5 rounded-full border border-slate-700">
                    TIME CONTROL: 5 MIN + 5 SEC
                  </span>
                </div>
                <h3 className="text-lg sm:text-xl font-display font-black text-white uppercase italic">
                  Sunday, October 25, 2026 • 11:00 AM IST
                </h3>
                <p className="text-xs text-slate-300 mt-0.5">
                  Online Rapid Arena on Lichess.org • Fair-play monitored • Official trophies & medals!
                </p>
              </div>
            </div>

            {/* Countdown Timer */}
            <div className="flex items-center gap-2 sm:gap-3 shrink-0">
              <div className="text-center px-3 sm:px-4 py-2.5 rounded-2xl bg-slate-950/80 border border-slate-800 min-w-[62px]">
                <span className="text-xl sm:text-2xl font-mono font-black text-emerald-400 block leading-tight">
                  {String(countdown.days).padStart(2, '0')}
                </span>
                <span className="text-[9px] font-black uppercase tracking-wider text-slate-400">Days</span>
              </div>
              <span className="text-emerald-400 font-black text-xl">:</span>
              <div className="text-center px-3 sm:px-4 py-2.5 rounded-2xl bg-slate-950/80 border border-slate-800 min-w-[62px]">
                <span className="text-xl sm:text-2xl font-mono font-black text-emerald-400 block leading-tight">
                  {String(countdown.hours).padStart(2, '0')}
                </span>
                <span className="text-[9px] font-black uppercase tracking-wider text-slate-400">Hours</span>
              </div>
              <span className="text-emerald-400 font-black text-xl">:</span>
              <div className="text-center px-3 sm:px-4 py-2.5 rounded-2xl bg-slate-950/80 border border-slate-800 min-w-[62px]">
                <span className="text-xl sm:text-2xl font-mono font-black text-emerald-400 block leading-tight">
                  {String(countdown.minutes).padStart(2, '0')}
                </span>
                <span className="text-[9px] font-black uppercase tracking-wider text-slate-400">Mins</span>
              </div>
              <span className="text-emerald-400 font-black text-xl">:</span>
              <div className="text-center px-3 sm:px-4 py-2.5 rounded-2xl bg-slate-950/80 border border-slate-800 min-w-[62px]">
                <span className="text-xl sm:text-2xl font-mono font-black text-emerald-400 block leading-tight">
                  {String(countdown.seconds).padStart(2, '0')}
                </span>
                <span className="text-[9px] font-black uppercase tracking-wider text-slate-400">Secs</span>
              </div>
            </div>

          </div>
        </motion.div>

        {/* Feature Highlights */}
        <div className="grid sm:grid-cols-4 gap-4">
          <div className="p-5 rounded-2xl bg-slate-900/70 border border-slate-800 text-center space-y-1.5">
            <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400 mx-auto text-lg">
              🏆
            </div>
            <h4 className="font-display font-black text-white uppercase text-sm italic">Top 3 Trophies</h4>
            <p className="text-[11px] text-slate-400">Elite gold-finished physical trophies engraved and couriered to top 3 champions.</p>
          </div>

          <div className="p-5 rounded-2xl bg-slate-900/70 border border-slate-800 text-center space-y-1.5">
            <div className="w-10 h-10 rounded-xl bg-slate-400/10 border border-slate-400/30 flex items-center justify-center text-slate-300 mx-auto text-lg">
              🏅
            </div>
            <h4 className="font-display font-black text-white uppercase text-sm italic">Top 10 Medals</h4>
            <p className="text-[11px] text-slate-400">Prestige physical medals shipped to 4th through 10th position finishers.</p>
          </div>

          <div className="p-5 rounded-2xl bg-slate-900/70 border border-slate-800 text-center space-y-1.5">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400 mx-auto text-lg">
              📄
            </div>
            <h4 className="font-display font-black text-white uppercase text-sm italic">All Certificates</h4>
            <p className="text-[11px] text-slate-400">Official ChessMed verified E-Certificate awarded to every participating player.</p>
          </div>

          <div className="p-5 rounded-2xl bg-slate-900/70 border border-slate-800 text-center space-y-1.5">
            <div className="w-10 h-10 rounded-xl bg-indigo-500/10 border border-indigo-500/30 flex items-center justify-center text-indigo-400 mx-auto text-lg">
              ⚡
            </div>
            <h4 className="font-display font-black text-white uppercase text-sm italic">5+5 Rapid Arena</h4>
            <p className="text-[11px] text-slate-400">Continuous competitive pairings on Lichess with real-time tournament leaderboard.</p>
          </div>
        </div>

        {/* Interactive Grid: Active Registration Form vs Prize Showcase */}
        <div className="grid lg:grid-cols-12 gap-8 items-start">
          
          {/* Left Column: Registration Form OR Confirmed Pass */}
          <div className="lg:col-span-7">
            {rapidRegistration ? (
              /* Confirmed Entry Pass */
              <div className="glass-card p-6 sm:p-8 rounded-3xl border-2 border-emerald-500/50 bg-gradient-to-br from-slate-900 via-emerald-950/20 to-slate-900 shadow-2xl space-y-6">
                <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pb-6 border-b border-emerald-500/20">
                  <div className="flex items-center gap-4">
                    <div className="w-14 h-14 rounded-2xl bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400 text-3xl shrink-0">
                      🎟️
                    </div>
                    <div>
                      <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-[10px] font-black uppercase tracking-wider mb-1">
                        <CheckCircle2 className="w-3 h-3" /> Registration Confirmed
                      </div>
                      <h3 className="font-display font-black text-2xl text-white uppercase italic">
                        {rapidRegistration.studentName || rapidRegistration.name}
                      </h3>
                      <p className="text-xs text-slate-300 font-mono">
                        Lichess ID: <strong className="text-amber-400">@{rapidRegistration.lichessUsername || 'player'}</strong>
                      </p>
                      <p className="text-[11px] text-slate-400 font-mono mt-0.5">
                        Pass ID: {rapidRegistration.id} • Entry: {rapidRegistration.currency === 'USD' ? `$${rapidRegistration.amount}` : `₹${rapidRegistration.amount}`} • Paid via Razorpay
                      </p>
                    </div>
                  </div>

                  <div className="text-center sm:text-right">
                    <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 block">Tournament Time</span>
                    <span className="text-xs font-black uppercase px-3 py-1 rounded-lg inline-block mt-1 bg-emerald-400 text-slate-950 font-bold">
                      Sun, Oct 25 • 11:00 AM IST
                    </span>
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-slate-950/80 border border-slate-800 space-y-3 text-xs">
                  <div className="flex items-center gap-2 text-white font-bold">
                    <Trophy className="w-4 h-4 text-amber-400" />
                    <span>Your Arena Access Details</span>
                  </div>
                  <p className="text-slate-300 text-[11px] leading-relaxed">
                    Your player registration is confirmed in ChessMed database! Please join our official WhatsApp group for pairings & start alerts, and enter the Lichess arena link below.
                  </p>
                  
                  <div className="grid sm:grid-cols-2 gap-3 pt-2">
                    <a
                      href={LICHESS_TOURNAMENT_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="py-3 px-4 rounded-xl font-black text-xs uppercase tracking-wider bg-brand-accent hover:bg-brand-accent/90 text-slate-950 flex items-center justify-center gap-2 shadow-lg shadow-brand-accent/20 transition-all cursor-pointer"
                    >
                      <Trophy className="w-4 h-4" />
                      <span>Join Lichess Arena ♟️</span>
                    </a>

                    <a
                      href="https://chat.whatsapp.com/BIdBFtQ8rPVHIhNp0GkQ5W"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="py-3 px-4 rounded-xl font-black text-xs uppercase tracking-wider bg-[#25D366] hover:bg-[#20BA56] text-slate-950 flex items-center justify-center gap-2 shadow-md transition-all cursor-pointer"
                    >
                      <MessageSquare className="w-4 h-4" />
                      <span>WhatsApp Group 👥</span>
                    </a>
                  </div>
                </div>

                {/* Tournament Preparation Callout on Confirmed Pass to generate demo leads */}
                <div className="p-5 rounded-2xl bg-gradient-to-r from-amber-500/10 via-emerald-500/10 to-slate-950 border border-amber-500/30 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-black uppercase text-amber-300 flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                      Preparing for the Championship?
                    </span>
                    <span className="text-[10px] font-bold text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/20">
                      100% Free Demo Class
                    </span>
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    Now that your ticket is confirmed, get championship-ready! Book a complimentary 1-on-1 demo session with our FIDE masters to review your rapid opening repertoire and sharpen tactical calculations.
                  </p>
                  <Link
                    to="/book-free-trial?source=tournament_prep"
                    className="inline-flex items-center justify-center gap-2 w-full py-3 px-4 rounded-xl bg-gradient-to-r from-amber-400 via-yellow-400 to-amber-500 hover:from-amber-300 hover:to-yellow-300 text-slate-950 font-black uppercase text-xs tracking-wider transition-all shadow-md group cursor-pointer"
                  >
                    <span>Book Free Trial Class</span>
                    <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
                  </Link>
                </div>

                <div className="flex justify-between items-center text-xs pt-2">
                  <span className="text-slate-400">Registering another player or sibling?</span>
                  <button
                    type="button"
                    onClick={() => {
                      setRapidRegistration(null);
                      localStorage.removeItem('chessmed_rapid_tournament_my_reg');
                    }}
                    className="text-amber-400 hover:text-amber-300 underline font-bold cursor-pointer"
                  >
                    Register Another Player &rarr;
                  </button>
                </div>
              </div>
            ) : !REGISTRATIONS_OPEN ? (
              /* Entries Closed Notice */
              <div className="glass-card p-6 sm:p-8 rounded-3xl border-2 border-red-500/30 bg-slate-900/90 shadow-2xl space-y-6 text-center">
                <div className="w-16 h-16 rounded-2xl bg-red-500/10 border border-red-500/30 text-red-400 flex items-center justify-center mx-auto shadow-inner">
                  <Lock className="w-8 h-8" />
                </div>
                <div>
                  <span className="text-[10px] font-black uppercase tracking-widest text-red-400 block mb-1">
                    Registrations Concluded
                  </span>
                  <h3 className="font-display font-black text-2xl text-white uppercase italic">
                    Tournament Entries Are Closed
                  </h3>
                  <p className="text-xs text-slate-300 mt-2 max-w-md mx-auto leading-relaxed">
                    Registrations for the Sunday Grand Rapid Championship have officially concluded. No new player entries are being accepted.
                  </p>
                </div>

                <div className="p-4 rounded-2xl bg-slate-950/80 border border-slate-800 text-left space-y-2.5 text-xs">
                  <div className="flex items-center gap-2 text-amber-400 font-bold">
                    <Trophy className="w-4 h-4" />
                    <span>Already Registered Players</span>
                  </div>
                  <p className="text-slate-400 text-[11px] leading-relaxed">
                    If you have already confirmed your entry pass, your spot is secured. You can view tournament pairing guidelines on Lichess or message Tournament Support on WhatsApp.
                  </p>
                  <div className="pt-2 flex flex-col sm:flex-row gap-2.5">
                    <a
                      href="https://lichess.org/tournament/HcugPUZ2"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex-1 py-2.5 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-center text-xs flex items-center justify-center gap-1.5 transition-all"
                    >
                      <span>View Lichess Arena</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                    <a
                      href="https://wa.me/919425782019?text=Hello,%20I%20have%20a%20question%20about%20the%20tournament"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex-1 py-2.5 px-3 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border border-emerald-500/40 font-bold text-center text-xs flex items-center justify-center gap-1.5 transition-all"
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                      <span>WhatsApp Tournament Support</span>
                    </a>
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-gradient-to-r from-amber-500/10 via-yellow-500/5 to-slate-950 border border-amber-500/30 text-left flex flex-col sm:flex-row items-center justify-between gap-3">
                  <div>
                    <span className="text-xs font-black uppercase text-amber-300 block">Want coaching before the next event?</span>
                    <p className="text-[11px] text-slate-400">Book a free 1-on-1 demo session with FIDE certified masters.</p>
                  </div>
                  <Link
                    to="/book-free-trial"
                    className="w-full sm:w-auto px-4 py-2 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-400 text-slate-950 text-xs font-black uppercase tracking-wider transition-all shadow-md shrink-0 text-center"
                  >
                    Book Free Trial
                  </Link>
                </div>
              </div>
            ) : (
              /* Active Registration Form */
              <div className="glass-card p-6 sm:p-8 rounded-3xl border-2 border-emerald-500/30 bg-slate-900/90 shadow-2xl space-y-6">
                <div className="flex items-center justify-between pb-4 border-b border-slate-800 flex-wrap gap-2">
                  <div>
                    <span className="text-[10px] font-black uppercase tracking-wider text-emerald-400 block">
                      Official Entry Pass
                    </span>
                    <h3 className="font-display font-black text-xl text-white uppercase italic">
                      Player Registration Form
                    </h3>
                  </div>

                  {/* Auto-Fetched Country Badge (No manual switch, fetched automatically) */}
                  <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-950 border border-slate-800 text-xs">
                    <Globe2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    <span className="text-slate-300 font-medium">
                      {detectingCountry ? 'Detecting Country...' : `Region: ${currency.countryName}`}
                    </span>
                    <span className="px-2 py-0.5 rounded-md text-[10px] font-black bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 uppercase">
                      {currency.symbol}{currency.amount}
                    </span>
                  </div>
                </div>

                {rapidError && (
                  <div className="p-3.5 rounded-xl bg-red-500/10 border border-red-500/30 text-red-300 text-xs flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0 text-red-400" />
                    <span>{rapidError}</span>
                  </div>
                )}

                {/* Highlighted Demo Lead Booster above Form Inputs */}
                <div className="p-3.5 rounded-2xl bg-gradient-to-r from-amber-500/15 via-yellow-500/10 to-slate-950 border border-amber-500/40 flex flex-col sm:flex-row items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 text-left">
                    <span className="text-xl shrink-0">♟️</span>
                    <div>
                      <span className="text-xs font-black uppercase text-amber-300 block">
                        Preparing for the tournament?
                      </span>
                      <p className="text-[11px] text-slate-300">
                        Get personalized 1-on-1 Grandmaster tactics prep before match day.
                      </p>
                    </div>
                  </div>
                  <Link
                    to="/book-free-trial?source=tournament_prep"
                    className="w-full sm:w-auto px-4 py-2 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-400 hover:from-amber-300 hover:to-yellow-300 text-slate-950 text-xs font-black uppercase tracking-wider transition-all shadow-md shrink-0 flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <span>Book Free Trial Class</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>

                <form onSubmit={handleRapidRegisterSubmit} className="space-y-4">
                  <div className="grid sm:grid-cols-2 gap-4">
                    <div>
                      <label className="text-[10px] font-black uppercase text-slate-400 tracking-wider block mb-1">
                        Player / Student Full Name *
                      </label>
                      <input
                        type="text"
                        required
                        placeholder="e.g. Advait Sharma"
                        value={rapidStudentName}
                        onChange={e => setRapidStudentName(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white placeholder-slate-600 focus:outline-none focus:border-emerald-500"
                      />
                    </div>

                    <div>
                      <label className="text-[10px] font-black uppercase text-slate-400 tracking-wider block mb-1">
                        Player Age *
                      </label>
                      <input
                        type="number"
                        required
                        min={4}
                        max={90}
                        placeholder="e.g. 11"
                        value={rapidStudentAge}
                        onChange={e => setRapidStudentAge(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white placeholder-slate-600 focus:outline-none focus:border-emerald-500"
                      />
                    </div>
                  </div>

                  <div className="grid sm:grid-cols-2 gap-4">
                    <div>
                      <label className="text-[10px] font-black uppercase text-slate-400 tracking-wider block mb-1">
                        Email Address (For Entry Pass & Certificate) *
                      </label>
                      <input
                        type="email"
                        required
                        placeholder="player@gmail.com"
                        value={rapidEmail}
                        onChange={e => setRapidEmail(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white placeholder-slate-600 focus:outline-none focus:border-emerald-500"
                      />
                    </div>

                    <div>
                      <label className="text-[10px] font-black uppercase text-slate-400 tracking-wider block mb-1">
                        WhatsApp Contact Number *
                      </label>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={rapidCountryCode}
                          onChange={e => { setRapidCountryCode(e.target.value); setRapidPhone(p => cleanPhone(p, e.target.value)); }}
                          className="w-20 px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white text-center font-mono"
                        />
                        <input
                          type="tel"
                          required
                          placeholder="9876543210"
                          value={rapidPhone}
                          onChange={e => setRapidPhone(cleanPhone(e.target.value, rapidCountryCode))}
                          maxLength={phoneMaxLen(rapidCountryCode)}
                          inputMode="numeric"
                          className="flex-1 px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white placeholder-slate-600 focus:outline-none focus:border-emerald-500 font-mono"
                        />
                      </div>
                    </div>
                  </div>

                  <div>
                    <label className="text-[10px] font-black uppercase text-slate-400 tracking-wider block mb-1">
                      Lichess.org Username *
                    </label>
                    <div className="relative">
                      <input
                        type="text"
                        required
                        placeholder="e.g. MagnusCarlsen2026"
                        value={rapidLichessUsername}
                        onChange={e => setRapidLichessUsername(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white placeholder-slate-600 focus:outline-none focus:border-emerald-500 font-mono"
                      />
                    </div>
                    <div className="mt-1.5 flex items-center flex-wrap gap-1 text-[11px] text-slate-400">
                      <span>Don't have a Lichess account? Create a free account at</span>
                      <a 
                        href="https://lichess.org/signup" 
                        target="_blank" 
                        rel="noopener noreferrer" 
                        className="text-emerald-400 hover:text-emerald-300 font-semibold underline underline-offset-2 inline-flex items-center gap-1 transition-colors"
                      >
                        <span>https://lichess.org/signup</span>
                        <ExternalLink className="w-3 h-3 inline" />
                      </a>
                    </div>
                  </div>

                  {/* Auto-Fetched Entry Fee Box */}
                  <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-black uppercase text-white flex items-center gap-1.5">
                        <ShieldCheck className="w-4 h-4 text-emerald-400" />
                        Entry Fee: {currency.symbol}{currency.amount} ({currency.code})
                      </span>
                      <span className="text-[10px] font-black uppercase text-emerald-400 bg-emerald-500/10 px-2.5 py-0.5 rounded-full border border-emerald-500/30">
                        Razorpay 100% Secure
                      </span>
                    </div>
                    <p className="text-slate-400 text-[11px] leading-relaxed">
                      {currency.isIndia 
                        ? 'Country detected: India. Entry fee is ₹199/- via Razorpay (UPI, Google Pay, PhonePe, Paytm, Cards, Net Banking).' 
                        : `Country detected: ${currency.countryName}. Entry fee is $9.99 USD via Razorpay International Payment Gateway.`}
                    </p>
                  </div>

                  {/* Primary Pay & Register Button */}
                  <button
                    type="submit"
                    disabled={rapidSubmitting}
                    className="w-full py-4 rounded-2xl bg-gradient-to-r from-emerald-500 via-teal-400 to-emerald-400 hover:from-emerald-400 hover:to-teal-300 text-slate-950 font-black uppercase text-xs tracking-widest transition-all shadow-xl shadow-emerald-500/25 cursor-pointer disabled:opacity-50 flex items-center justify-center gap-2"
                  >
                    <Lock className="w-4 h-4" />
                    <span>
                      {rapidSubmitting 
                        ? 'Initiating Razorpay Checkout...' 
                        : `Pay ${currency.symbol}${currency.amount} via Razorpay & Confirm Entry`}
                    </span>
                  </button>

                  {/* Tournament Prep Free Trial Lead Generator */}
                  <div className="pt-2 p-4 rounded-2xl bg-slate-950 border border-amber-500/30 flex items-center justify-between gap-3 flex-wrap">
                    <div className="flex items-center gap-2.5">
                      <span className="text-xl">🎯</span>
                      <div>
                        <span className="text-xs font-black uppercase tracking-wider text-amber-400 block">Preparing for the Tournament?</span>
                        <p className="text-[11px] text-slate-300">Sharpen your 5+5 rapid tactics with a free 1-on-1 demo session.</p>
                      </div>
                    </div>
                    <Link
                      to="/book-free-trial?source=tournament_prep"
                      className="px-4 py-2 rounded-xl bg-gradient-to-r from-amber-400 via-yellow-400 to-amber-500 hover:from-amber-300 hover:to-yellow-300 text-slate-950 text-xs font-black uppercase tracking-wider transition-all shadow-md inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                    >
                      <span>Book Free Trial Class</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </form>
              </div>
            )}
          </div>

          {/* Right Column: Same Prizes Showcase & Schedule Details */}
          <div className="lg:col-span-5 space-y-6">
            
            {/* Prize Showcase Card */}
            <div className="p-6 rounded-3xl bg-gradient-to-br from-amber-500/20 via-yellow-500/10 to-slate-900 border-2 border-amber-500/40 shadow-xl space-y-5">
              <div className="flex items-center gap-4">
                <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-amber-400 to-yellow-300 text-slate-950 flex items-center justify-center text-3xl font-black shrink-0 shadow-lg shadow-amber-500/30">
                  🏆
                </div>
                <div>
                  <span className="text-[10px] font-black uppercase tracking-wider text-amber-400 block">Official Tournament Honors</span>
                  <h3 className="font-display font-black text-xl text-white uppercase italic">
                    Grand Arena Prizes
                  </h3>
                  <p className="text-xs text-slate-300">Custom engraved trophies, medals & certificates</p>
                </div>
              </div>

              <div className="space-y-3">
                {/* Top 3 Trophies */}
                <div className="p-4 rounded-2xl bg-slate-950/80 border border-amber-500/30 space-y-1.5">
                  <div className="flex items-center gap-2.5 text-amber-300 font-bold text-xs">
                    <Trophy className="w-4 h-4 text-amber-400 shrink-0" />
                    <span className="uppercase tracking-wider">Top 3 Winners (1st to 3rd)</span>
                  </div>
                  <p className="text-[11px] text-slate-300 leading-relaxed">
                    Elite Custom Engraved Gold-Finished ChessMed Trophies delivered to your address.
                  </p>
                </div>

                {/* 4th to 10th Medals */}
                <div className="p-4 rounded-2xl bg-slate-950/80 border border-slate-700 space-y-1.5">
                  <div className="flex items-center gap-2.5 text-slate-200 font-bold text-xs">
                    <Medal className="w-4 h-4 text-slate-300 shrink-0" />
                    <span className="uppercase tracking-wider">4th to 10th Position</span>
                  </div>
                  <p className="text-[11px] text-slate-300 leading-relaxed">
                    Prestige Double-Sided Heavyweight Physical Medals recognizing tournament podium standings.
                  </p>
                </div>

                {/* E-Certificate */}
                <div className="p-4 rounded-2xl bg-slate-950/80 border border-slate-800 space-y-1.5">
                  <div className="flex items-center gap-2.5 text-emerald-300 font-bold text-xs">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span className="uppercase tracking-wider">All Registered Players</span>
                  </div>
                  <p className="text-[11px] text-slate-300 leading-relaxed">
                    Official ChessMed Verified Digital Certificate of Participation with verifiable URL for student profiles.
                  </p>
                </div>
              </div>
            </div>

            {/* Dedicated Tournament Preparation Card to capture Demo Leads */}
            <div className="p-6 rounded-3xl bg-gradient-to-br from-amber-500/15 via-slate-900 to-slate-950 border-2 border-amber-500/40 shadow-xl space-y-4 relative overflow-hidden">
              <div className="absolute top-0 right-0 w-36 h-36 bg-amber-500/10 rounded-full blur-2xl pointer-events-none" />
              <div className="flex items-center gap-3.5">
                <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-amber-400 to-yellow-300 text-slate-950 flex items-center justify-center text-2xl font-black shrink-0 shadow-lg shadow-amber-500/30">
                  ♟️
                </div>
                <div>
                  <span className="text-[10px] font-black uppercase tracking-wider text-amber-400 block">Personalized 1-on-1 Coaching</span>
                  <h4 className="font-display font-black text-lg text-white uppercase italic">
                    Preparing for the Tournament?
                  </h4>
                  <p className="text-xs text-slate-300">Level up your game & tactics before Oct 25</p>
                </div>
              </div>

              <p className="text-xs text-slate-300 leading-relaxed">
                Compete with confidence! Book a complimentary 30-minute 1-on-1 session with our FIDE-rated coaches to review rapid openings, improve 5+5 time handling, and fix tactical blindspots.
              </p>

              <div className="space-y-2 py-1">
                <div className="flex items-center gap-2 text-xs text-slate-200">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>Free 30-minute live 1-on-1 session with master coach</span>
                </div>
                <div className="flex items-center gap-2 text-xs text-slate-200">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>Rapid opening repertoire & blunder checks</span>
                </div>
                <div className="flex items-center gap-2 text-xs text-slate-200">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>100% Free Demo • No credit card needed</span>
                </div>
              </div>

              <Link
                to="/book-free-trial?source=tournament_prep"
                className="w-full py-3.5 px-5 rounded-2xl bg-gradient-to-r from-amber-400 via-yellow-400 to-amber-500 hover:from-amber-300 hover:to-yellow-300 text-slate-950 font-black uppercase text-xs tracking-wider transition-all shadow-lg shadow-amber-500/25 flex items-center justify-center gap-2 group cursor-pointer"
              >
                <Sparkles className="w-4 h-4 text-slate-950" />
                <span>Book Free Trial Class</span>
                <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
              </Link>
            </div>

            {/* Tournament Day Schedule Guide */}
            <div className="glass-card p-6 rounded-3xl border border-slate-800 space-y-4">
              <h4 className="text-xs font-black uppercase text-slate-200 tracking-wider flex items-center gap-2">
                <Clock className="w-4 h-4 text-emerald-400" /> Steps on Tournament Day (Oct 25)
              </h4>

              <ol className="space-y-2.5 text-xs text-slate-300 list-decimal list-inside leading-relaxed">
                <li><strong className="text-white">Sign In:</strong> Log into your registered account at <a href="https://lichess.org" target="_blank" rel="noreferrer" className="text-amber-400 underline">lichess.org</a>.</li>
                <li><strong className="text-white">Enter Arena:</strong> Open the Lichess arena link 15 minutes before 11:00 AM IST.</li>
                <li><strong className="text-white">Click "Join":</strong> Tap the green Join button inside the arena page.</li>
                <li><strong className="text-white">Live Pairings:</strong> Keep the tab open. Lichess will automatically pair you with competitors when rounds begin!</li>
              </ol>
            </div>

            {/* Direct Tournament Help Contact */}
            <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800 flex items-center justify-between gap-4">
              <div>
                <h4 className="text-xs font-black uppercase text-white">Have questions?</h4>
                <p className="text-[11px] text-slate-400">Our tournament desk is online to assist you.</p>
              </div>
              <a
                href={`https://wa.me/919425782019?text=${encodeURIComponent('Hello, I have a question regarding the Sunday Rapid Tournament on October 25th at 11 AM IST.')}`}
                target="_blank"
                rel="noopener noreferrer"
                className="px-4 py-2 rounded-xl bg-[#25D366] hover:bg-[#20BA56] text-slate-950 text-xs font-black uppercase tracking-wider transition-all flex items-center gap-1.5 shrink-0"
              >
                <MessageSquare className="w-3.5 h-3.5" />
                <span>WhatsApp</span>
              </a>
            </div>

          </div>
        </div>

        {/* Floating Tournament Prep Free Trial Class CTA for high conversion */}
        <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-40 w-[94%] max-w-xl">
          <div className="p-3 sm:px-5 sm:py-3 rounded-2xl bg-slate-950/95 border-2 border-amber-400/50 shadow-2xl backdrop-blur-xl flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="text-lg shrink-0">♟️</span>
              <div className="min-w-0">
                <p className="text-xs font-black uppercase tracking-tight text-white truncate">Preparing for the tournament?</p>
                <p className="text-[10px] text-amber-300 truncate hidden sm:block">Sharpen tactics with a free 1-on-1 FIDE coach demo</p>
              </div>
            </div>
            <Link
              to="/book-free-trial?source=tournament_prep"
              className="px-4 py-2 rounded-xl bg-gradient-to-r from-amber-400 via-yellow-400 to-amber-500 hover:from-amber-300 hover:to-yellow-300 text-slate-950 text-xs font-black uppercase tracking-wider transition-all shadow-md shrink-0 flex items-center gap-1.5 cursor-pointer"
            >
              <span>Book Free Trial Class</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>

      </div>
    </div>
  );
}
