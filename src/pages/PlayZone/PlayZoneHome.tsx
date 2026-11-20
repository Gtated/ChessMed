import React, { useState, useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';
import { usePlayAuth } from '../../context/PlayAuthContext';
import PlayAuthModal from '../../components/PlayAuthModal';
import SEO from '../../components/SEO';
import { 
  Trophy, 
  Flame, 
  Sparkles, 
  Play, 
  Calendar, 
  User, 
  ShieldAlert, 
  LogOut, 
  Lock, 
  Award, 
  CheckCircle,
  Clock, 
  History, 
  TrendingUp,
  X,
  Zap,
  Swords,
  Crown,
  ChevronRight,
  Medal,
  Gift
} from 'lucide-react';
import { 
  getGlobalLeaderboard, 
  getUserActivities, 
  checkQuizAttemptToday, 
  checkPlayerGuessLogToday, 
  getDailyQuizForDate, 
  getDailyPlayerChallenge,
  updateUserProfile,
  checkXpMilestones,
  getAllCompletedSuperstars,
  getSuperstarKey
} from '../../lib/chessFirebase';
import { SEED_CHALLENGES } from '../../data/seedData';
import { UserProfile, CHESS_BADGES, ActivityLog } from '../../types/chessPlay';
import { 
  getUserCertificates, 
  downloadCertificatePDF, 
  getCertificateConfig, 
  E_Certificate, 
  CertificateConfig 
} from '../../lib/certificateService';
import { Download, Edit3, ShieldCheck, Phone, MapPin, Save, Loader2 } from 'lucide-react';
import { PWAInstallButton } from '../../components/PWAInstallButton';
import { publicOrigin } from '../../lib/devicePlatform';
import XpTopUpModal from '../../components/XpTopUpModal';
import GameEntryConfirmationModal, { GAME_XP_FEES, GameEntryFeeConfig } from '../../components/GameEntryConfirmationModal';

export default function PlayZoneHome() {
  const navigate = useNavigate();
  const { user, userProfile, loading, logout, refreshProfile } = usePlayAuth();
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [prizesModalOpen, setPrizesModalOpen] = useState(false);
  const [xpTopUpModalOpen, setXpTopUpModalOpen] = useState(false);
  const [confirmFeeConfig, setConfirmFeeConfig] = useState<GameEntryFeeConfig | null>(null);
  const [targetNavigationPath, setTargetNavigationPath] = useState<string | null>(null);

  const handleLaunchGameWithFeeCheck = (gameKey: keyof typeof GAME_XP_FEES, targetPath: string) => {
    if (!user) {
      setAuthModalOpen(true);
      return;
    }
    const config = GAME_XP_FEES[gameKey];
    if (config) {
      setConfirmFeeConfig(config);
      setTargetNavigationPath(targetPath);
    } else {
      navigate(targetPath);
    }
  };
  
  // Mandatory phone modal states
  const [modalPhone, setModalPhone] = useState('');
  const [modalCountryCode, setModalCountryCode] = useState('+91');
  const [submittingPhone, setSubmittingPhone] = useState(false);
  const [phoneError, setPhoneError] = useState<string | null>(null);

  // Flags to keep Shop and 15-Min Puzzle tournament hidden for now as requested
  const showShopButton = false;
  const showHiddenPuzzleTournament = false;

  const handleModalPhoneSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setPhoneError(null);
    const cleanedPhone = modalPhone.trim().replace(/\D/g, '');
    if (!cleanedPhone) {
      setPhoneError('Phone number is required.');
      return;
    }
    if (modalCountryCode === '+91' && cleanedPhone.length !== 10) {
      setPhoneError('Indian phone number must be exactly 10 digits.');
      return;
    }

    setSubmittingPhone(true);
    try {
      await updateUserProfile(user.uid, {
        phone: cleanedPhone,
        countryCode: modalCountryCode,
        phoneVerified: true
      });
      if (refreshProfile) {
        await refreshProfile();
      }
    } catch (err: any) {
      console.error(err);
      setPhoneError(err.message || 'Failed to update phone details.');
    } finally {
      setSubmittingPhone(false);
    }
  };

  const [recentActivities, setRecentActivities] = useState<ActivityLog[]>([]);
  const [leaderboardPreview, setLeaderboardPreview] = useState<UserProfile[]>([]);
  
  const [quizStatus, setQuizStatus] = useState<'todo' | 'done'>('todo');
  const [guessStatus, setGuessStatus] = useState<'todo' | 'done' | 'mastered'>('todo');
  const [completedSuperstarsCount, setCompletedSuperstarsCount] = useState<number>(0);
  const [lichessStatus, setLichessStatus] = useState<'todo' | 'done'>('todo');
  
  // Hub section tabs: 'games' (default) | 'badges' | 'activity' | 'profile'
  const [hubTab, setHubTab] = useState<'games' | 'badges' | 'activity' | 'profile'>('games');
  const [badgeFilter, setBadgeFilter] = useState<'all' | 'unlocked' | 'locked'>('all');

  // Certificate states
  const [certificates, setCertificates] = useState<E_Certificate[]>([]);
  const [certConfig, setCertConfig] = useState<CertificateConfig | null>(null);
  const [fullNameInput, setFullNameInput] = useState('');
  const [savingName, setSavingName] = useState(false);
  const [updatingSuccess, setUpdatingSuccess] = useState(false);
  const [loadingCerts, setLoadingCerts] = useState(false);
  const [phoneInput, setPhoneInput] = useState('');
  const [countryCodeInput, setCountryCodeInput] = useState('+91');
  const [shippingAddressInput, setShippingAddressInput] = useState('');

  // Highlight prizes modal on first enter
  useEffect(() => {
    const hasSeen = localStorage.getItem('chessmed_seen_prizes');
    if (!hasSeen) {
      setPrizesModalOpen(true);
      localStorage.setItem('chessmed_seen_prizes', 'true');
    }
  }, []);

  // Automatically check/trigger milestone emails when points change or load
  const checkedMilestonesRef = useRef<boolean>(false);
  useEffect(() => {
    if (user && userProfile && userProfile.points >= 25000 && !checkedMilestonesRef.current) {
      if ((userProfile.points >= 50000 && !userProfile.notified50k) || (userProfile.points >= 25000 && userProfile.points < 50000 && !userProfile.notified25k)) {
        checkedMilestonesRef.current = true;
        checkXpMilestones(user.uid);
      }
    }
  }, [user, userProfile?.points, userProfile?.notified25k, userProfile?.notified50k]);

  // Load activities, leaderboard, and statuses for logged in user
  useEffect(() => {
    const fetchHomeData = async () => {
      if (user) {
        try {
          // Fetch activities
          const logs = await getUserActivities(user.uid, 5);
          setRecentActivities(logs || []);

          // Load Certificates
          setLoadingCerts(true);
          try {
            const certs = await getUserCertificates(user.uid);
            setCertificates(certs || []);
            const config = await getCertificateConfig();
            setCertConfig(config);
            if (userProfile?.fullName) {
              setFullNameInput(userProfile.fullName);
            } else if (userProfile?.username) {
              setFullNameInput(userProfile.username);
            }
            if (userProfile?.phone) {
              setPhoneInput(userProfile.phone);
            }
            if (userProfile?.countryCode) {
              setCountryCodeInput(userProfile.countryCode);
            }
            if (userProfile?.shippingAddress) {
              setShippingAddressInput(userProfile.shippingAddress);
            }
          } catch (certError: any) {
            const isOffline = certError?.message?.includes('offline') || !navigator.onLine;
            if (isOffline) {
              console.warn("[Offline] Gracefully using local empty certificates cache:", certError?.message || certError);
            } else {
              console.warn("Unable to load user certificates, loaded fallback empty state:", certError?.message || certError);
            }
          } finally {
            setLoadingCerts(false);
          }

          // Format today's date string NY style to check daily logs
          const todayStr = new Date().toISOString().split('T')[0];

          // Check Quiz Status
          const quizDoc = await getDailyQuizForDate(todayStr);
          if (quizDoc) {
            const attempt = await checkQuizAttemptToday(user.uid, quizDoc.id);
            setQuizStatus(attempt ? 'done' : 'todo');
          }

          // Check Guess Star Status & Mastery Count
          const solvedKeys = getAllCompletedSuperstars(user.uid, userProfile);
          setCompletedSuperstarsCount(solvedKeys.length);

          const allMastered = SEED_CHALLENGES.length > 0 && SEED_CHALLENGES.every(
            ch => solvedKeys.includes(getSuperstarKey(ch.name))
          );

          if (allMastered) {
            setGuessStatus('mastered');
          } else {
            const guessDoc = await getDailyPlayerChallenge(todayStr);
            if (guessDoc) {
              const starKey = getSuperstarKey(guessDoc.name);
              const isTodaySolved = solvedKeys.includes(starKey) ||
                (await checkPlayerGuessLogToday(user.uid, guessDoc.id, guessDoc.name))?.isCorrect;
              setGuessStatus(isTodaySolved ? 'done' : 'todo');
            }
          }

          // Check Lichess Daily Tactical Puzzle Status
          const lichessSolved = localStorage.getItem(`chessmed_daily_lichess_${todayStr}`);
          if (lichessSolved) {
            setLichessStatus('done');
          }
        } catch (e) {
          console.error("Error fetching homepage statuses:", e);
        }
      }

      // Load general leaderboard preview
      try {
        const topUsers = await getGlobalLeaderboard(5);
        setLeaderboardPreview(topUsers || []);
      } catch (e) {
        console.error("Leaderboard preview load error:", e);
      }
    };
    fetchHomeData();
  }, [user?.uid]);

  const handleUpdateProfileDetails = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setSavingName(true);
    setUpdatingSuccess(false);
    try {
      await updateUserProfile(user.uid, { 
        fullName: fullNameInput.trim(),
        phone: phoneInput.trim(),
        countryCode: countryCodeInput.trim(),
        shippingAddress: shippingAddressInput.trim()
      });
      setUpdatingSuccess(true);
      setTimeout(() => setUpdatingSuccess(false), 3000);
    } catch (err) {
      console.error("Failed to update profile details:", err);
    } finally {
      setSavingName(false);
    }
  };

  const isAdmin = (user?.email?.toLowerCase() === 'ganeshtated431@gmail.com') || (userProfile?.email?.toLowerCase() === 'ganeshtated431@gmail.com');

  const userRank = leaderboardPreview.findIndex(p => p.uid === user?.uid) !== -1 
    ? leaderboardPreview.findIndex(p => p.uid === user?.uid) + 1 
    : '-';

  // 25K Physical Prize Milestone Progress
  const currentPoints = userProfile?.points || 0;
  const nextMilestone = Math.max(25000, Math.ceil((currentPoints + 1) / 25000) * 25000);
  const prevMilestone = nextMilestone - 25000;
  const prizeProgressPct = Math.min(100, Math.max(8, Math.round(((currentPoints - prevMilestone) / 25000) * 100)));

  return (
    <div className="min-h-screen bg-slate-950 text-white pt-3 md:pt-10 pb-28 relative overflow-hidden">
      <SEO
        title="Chess Play Zone | Daily Tactical Quiz, Trivia & Global Leaderboard"
        description="Test your chess tactics with daily puzzles, chess player guessing games, interactive trivia, and climb the international ChessMed global leaderboard."
        keywords="daily chess puzzle, online chess quiz, guess the chess player, chess trivia game, chess leaderboard, free chess tactics trainer"
        canonical="/play-zone"
      />
      {/* Visual background enhancements */}
      <div className="absolute top-[20%] left-[-10%] w-[500px] h-[500px] bg-green-500/5 rounded-full blur-[140px] pointer-events-none" />
      <div className="absolute bottom-[10%] right-[-10%] w-[600px] h-[600px] bg-blue-500/5 rounded-full blur-[140px] pointer-events-none" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        
        {/* ======================================================== */}
        {/* MOBILE APP HEADER (App UI like Chess.com/Duolingo)       */}
        {/* ======================================================== */}
        <div className="md:hidden pb-3 mb-3 border-b border-slate-800/80 sticky -top-3 bg-slate-950/95 backdrop-blur-xl z-30 pt-1 -mx-4 px-4 shadow-lg shadow-black/40">
          <div className="flex items-center justify-between gap-2">
            {/* Left: User Avatar & Name & Streak */}
            {user ? (
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="relative shrink-0">
                  <img 
                    src={userProfile?.photoURL || `https://api.dicebear.com/7.x/pixel-art/svg?seed=${encodeURIComponent(userProfile?.username || userProfile?.uid || 'player')}`} 
                    alt={userProfile?.username || 'Player Avatar'} 
                    className="w-10 h-10 rounded-full border-2 border-amber-400/60 bg-slate-900 object-cover shadow-sm"
                    onError={(e) => {
                      (e.target as HTMLImageElement).src = `https://api.dicebear.com/7.x/pixel-art/svg?seed=${encodeURIComponent(userProfile?.username || userProfile?.uid || 'player')}`;
                    }}
                  />
                  <span className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-emerald-500 border border-slate-950" />
                </div>
                <div className="min-w-0">
                  <h4 className="text-sm font-black text-white truncate leading-tight">
                    {userProfile?.fullName?.split(' ')[0] || userProfile?.username || 'Player'}
                  </h4>
                  <div className="flex items-center gap-1.5 mt-0.5">
                    <span className="inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded-md bg-orange-500/15 border border-orange-500/30 text-[9px] font-black text-orange-400">
                      <Flame className="w-2.5 h-2.5 fill-orange-400" />
                      {userProfile?.streak || 0}d
                    </span>
                    <span className="text-[9px] font-bold text-slate-500">
                      Rank #{userRank}
                    </span>
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-amber-400 text-slate-950 flex items-center justify-center font-black text-xs">
                  ♟️
                </div>
                <div>
                  <div className="text-xs font-black text-white">ChessMed Arena</div>
                  <div className="text-[9px] text-slate-400 font-bold">Sign in to earn XP</div>
                </div>
              </div>
            )}

            {/* Right: XP Pill, Top-Up Button, and Quick Actions */}
            <div className="flex items-center gap-1.5 shrink-0">
              {user ? (
                <>
                  <button
                    type="button"
                    onClick={() => setPrizesModalOpen(true)}
                    className="flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-gradient-to-r from-amber-500/15 via-yellow-500/10 to-amber-500/15 border border-amber-500/40 text-amber-300 shadow-sm active:scale-95 transition-all"
                    title="View 25K Prize Tiers"
                  >
                    <Zap className="w-3.5 h-3.5 text-amber-400 fill-amber-400 shrink-0" />
                    <span className="text-xs font-black tracking-tight">{currentPoints.toLocaleString()}</span>
                    <span className="text-[9px] font-extrabold text-amber-400/90 uppercase">XP</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setXpTopUpModalOpen(true)}
                    className="w-7 h-7 rounded-full bg-gradient-to-r from-amber-400 to-yellow-400 text-slate-950 flex items-center justify-center font-black text-base active:scale-90 shadow-md shadow-amber-500/20"
                    title="Add XP Points"
                  >
                    +
                  </button>

                  {isAdmin && (
                    <Link
                      to="/play-zone/admin"
                      className="p-1.5 rounded-xl bg-purple-900/30 border border-purple-800 text-purple-400 active:scale-95"
                      title="Admin Console"
                    >
                      <ShieldAlert className="w-4 h-4" />
                    </Link>
                  )}
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => setAuthModalOpen(true)}
                  className="px-4 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-400 text-slate-950 font-black text-xs uppercase tracking-wider shadow-md shadow-amber-500/20 active:scale-95"
                >
                  Sign In
                </button>
              )}
            </div>
          </div>
        </div>

        {/* ======================================================== */}
        {/* MOBILE COMPACT PRIZE PROGRESS CARD (Mobile Only)         */}
        {/* ======================================================== */}
        <div 
          onClick={() => setPrizesModalOpen(true)}
          className="md:hidden mb-4 p-3 rounded-2xl bg-gradient-to-r from-slate-900/95 via-amber-950/20 to-slate-900/95 border border-amber-500/30 flex items-center justify-between gap-3 shadow-lg shadow-black/30 active:scale-[0.99] transition-transform cursor-pointer"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-lg shrink-0 shadow-sm">
              🏆
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-[10px] font-black uppercase text-amber-400">
                <span>Physical Prize Goal</span>
                <span className="text-[9px] text-slate-400 font-mono font-bold">({currentPoints.toLocaleString()} / {nextMilestone.toLocaleString()} XP)</span>
              </div>
              <div className="w-40 sm:w-52 bg-slate-950 h-2 rounded-full overflow-hidden border border-slate-800 mt-1">
                <div 
                  className="h-full bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-500 rounded-full transition-all duration-500 shadow-sm shadow-amber-500/50"
                  style={{ width: `${prizeProgressPct}%` }}
                />
              </div>
            </div>
          </div>
          <span className="text-[10px] font-black uppercase tracking-wider text-amber-400 bg-amber-500/10 px-2 py-1 rounded-lg border border-amber-500/20 shrink-0">
            Prizes &rarr;
          </span>
        </div>

        {/* ======================================================== */}
        {/* DESKTOP WEBSITE HEADER (Keeps desktop website 100% same)  */}
        {/* ======================================================== */}
        <div className="hidden md:block">
          {/* Quick Top Bar Navigation */}
          <div className="flex items-center justify-between pb-6 mb-4 border-b border-slate-800/60">
            <Link 
              to="/" 
              className="flex items-center gap-2 text-xs font-bold text-slate-400 hover:text-white transition-colors py-1 px-3 rounded-lg hover:bg-slate-900 border border-slate-800/80"
            >
              <span>← Academy Website</span>
            </Link>
            <div className="flex items-center gap-2 text-[11px] font-black uppercase tracking-wider text-slate-400">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              <span>ChessMed Arena Mobile</span>
            </div>
          </div>

          {/* Banner Headers */}
          <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6 mb-12">
            <div>
              <div className="flex items-center gap-2 mb-3">
                <span className="h-2 w-2 rounded-full bg-green-500 animate-pulse" />
                <span className="text-[10px] font-black uppercase tracking-widest text-green-400">Play, Learn & Rise</span>
              </div>
              <h1 className="text-5xl md:text-6xl font-display font-black tracking-tight italic uppercase">
                REWARDS & <span className="text-brand-accent italic">ARENA</span>
              </h1>
              <p className="text-slate-400 mt-2 max-w-xl text-sm font-medium">
                Put your chess intellect to the test, unlock prestigious accolades, and benchmark yourself against global chess prodigies!
              </p>
            </div>

            {!user ? (
              <div className="flex items-center gap-3">
                {showShopButton && (
                  <Link 
                    to="/play/shop"
                    className="bg-gradient-to-r from-amber-400 to-yellow-400 hover:from-amber-300 hover:to-yellow-300 text-slate-950 font-black uppercase text-xs tracking-widest px-6 py-4 rounded-xl shadow-lg shadow-amber-500/20 transition-all flex items-center gap-2 cursor-pointer active:scale-95"
                  >
                    <Gift className="w-4 h-4 fill-current" />
                    <span>XP Shop 🎁</span>
                  </Link>
                )}
                <button 
                  onClick={() => setAuthModalOpen(true)}
                  className="bg-brand-accent hover:bg-green-500 text-brand-primary font-black uppercase text-xs tracking-widest px-8 py-4 rounded-xl shadow-lg shadow-brand-accent/20 transition-all cursor-pointer"
                >
                  Sign In to Play
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-3">
                {showShopButton && (
                  <Link 
                    to="/play/shop"
                    className="bg-gradient-to-r from-amber-400 to-yellow-400 hover:from-amber-300 hover:to-yellow-300 text-slate-950 font-black uppercase text-xs tracking-widest px-6 py-3 rounded-xl shadow-lg shadow-amber-500/20 transition-all flex items-center gap-2 cursor-pointer active:scale-95"
                  >
                    <Gift className="w-4 h-4 fill-current" />
                    <span>XP Shop 🎁</span>
                  </Link>
                )}
                {isAdmin && (
                  <Link 
                    to="/play-zone/admin" 
                    className="bg-purple-900/30 text-purple-400 border border-purple-800 hover:bg-purple-900/50 font-black uppercase text-xs tracking-widest px-6 py-3 rounded-xl transition-all"
                  >
                    Admin Console
                  </Link>
                )}
                <button 
                  onClick={logout}
                  className="bg-slate-900 border border-slate-800 text-slate-400 hover:text-white font-black uppercase text-xs tracking-widest px-6 py-3 rounded-xl transition-all flex items-center gap-2"
                >
                  <LogOut className="w-4 h-4" /> Sign Out
                </button>
              </div>
            )}
          </div>

          {/* Physical Prizes Promo Banner */}
          <div className="mb-8 p-5 rounded-3xl border border-amber-500/30 bg-gradient-to-r from-slate-900 via-amber-950/10 to-slate-900 flex flex-col sm:flex-row items-center justify-between gap-4 relative overflow-hidden group">
            <div className="absolute right-0 top-0 translate-x-12 -translate-y-12 w-64 h-64 bg-amber-500/5 rounded-full blur-3xl pointer-events-none" />
            <div className="flex items-center gap-4">
              <div className="p-3 bg-amber-500/10 border border-amber-500/20 rounded-2xl text-amber-400 animate-pulse shrink-0">
                <Trophy className="w-8 h-8 font-black text-amber-400" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-black uppercase text-amber-400 bg-amber-500/15 px-2.5 py-0.5 rounded-full border border-amber-500/30">
                    🎁 3,000 Starter XP
                  </span>
                  <span className="text-[10px] font-black uppercase text-green-400 bg-green-500/15 px-2.5 py-0.5 rounded-full border border-green-500/30">
                    🏆 Prizes Every 25,000 XP
                  </span>
                </div>
                <h4 className="text-lg font-display font-black text-white uppercase italic tracking-tight flex items-center gap-2 mt-1">
                  Win Exclusive Physical Trophies & Medals!
                </h4>
                <p className="text-slate-400 text-xs font-semibold leading-relaxed max-w-lg mt-0.5">
                  Every user starts with 3,000 XP. Pay entry fees to play arena games, win more XP for victories, and unlock continuous physical prize tiers after each 25,000 XP! (Prizes decided by Admin).
                </p>
              </div>
            </div>
            <button 
              type="button"
              onClick={() => setPrizesModalOpen(true)}
              className="w-full sm:w-auto bg-amber-500 hover:bg-amber-405 text-slate-950 font-black text-xs uppercase tracking-widest px-6 py-3 rounded-xl shadow-lg shadow-amber-500/20 transition-all hover:scale-105 active:scale-95 cursor-pointer flex items-center justify-center gap-2 whitespace-nowrap"
            >
              🏆 View 25K Prize Tiers
            </button>
          </div>
        </div>

        {/* 15-Minute Live Puzzle Tournament Promo Banner - Hidden from public until launched */}
        {showHiddenPuzzleTournament && (
          <div className="mb-8 p-6 rounded-3xl border-2 border-dashed border-amber-500/60 bg-gradient-to-r from-slate-900 via-amber-950/30 to-slate-900 flex flex-col md:flex-row items-center justify-between gap-6 relative overflow-hidden group shadow-2xl">
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-amber-500 to-yellow-400 text-slate-950 flex items-center justify-center text-3xl font-black shrink-0 shadow-lg shadow-amber-500/20">
                🥇
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-[10px] font-black uppercase text-slate-950 bg-amber-400 px-2.5 py-0.5 rounded-full font-bold">
                    🔒 ORGANIZER PREVIEW ONLY
                  </span>
                  <span className="text-[10px] font-black uppercase text-amber-300 bg-amber-500/20 border border-amber-500/40 px-2.5 py-0.5 rounded-full">
                    Hidden from public visitors
                  </span>
                  <span className="text-[10px] font-mono font-bold text-amber-300">
                    ₹99 Entry
                  </span>
                </div>
                <h4 className="text-xl font-display font-black text-white uppercase italic tracking-tight mt-1.5">
                  15-Minute Tactical Puzzle Championship
                </h4>
                <p className="text-slate-350 text-xs font-medium leading-relaxed max-w-xl mt-0.5">
                  Solve a minimum of 15 tactical puzzles in 15 minutes. Everyone who hits the goal gets an official engraved physical medal couriered to their home address!
                </p>
              </div>
            </div>
            <Link
              to="/puzzle-tournament?mode=test"
              className="w-full md:w-auto bg-gradient-to-r from-amber-500 to-yellow-400 hover:from-amber-400 hover:to-yellow-300 text-slate-950 font-black text-xs uppercase tracking-widest px-8 py-4 rounded-2xl shadow-xl shadow-amber-500/25 transition-all hover:scale-105 active:scale-95 cursor-pointer flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
            >
              <span>Test Sandbox Mode</span>
              <ChevronRight className="w-4 h-4" />
            </Link>
          </div>
        )}

        {/* Low XP / 0 XP Free Recovery Banner & Top-Up Option */}
        {user && userProfile && userProfile.points < 50 && (
          <div className="mb-8 p-5 rounded-3xl border-2 border-green-500/40 bg-gradient-to-r from-emerald-950/30 via-slate-900 to-slate-900 flex flex-col sm:flex-row items-center justify-between gap-4 shadow-xl shadow-green-500/10">
            <div className="flex items-center gap-4">
              <div className="h-12 w-12 rounded-2xl bg-green-500/20 border border-green-500/30 flex items-center justify-center text-green-400 text-2xl font-black shrink-0">
                🆓
              </div>
              <div>
                <h4 className="text-base font-display font-black text-white uppercase italic tracking-wide flex items-center gap-2">
                  Running Low on XP? ({userProfile.points} XP Available)
                </h4>
                <p className="text-slate-350 text-xs font-medium mt-0.5 max-w-xl">
                  Hit zero or low on points? Play our <strong>100% Free Chess Basics Academy</strong> with <strong>0 XP Entry Fee</strong> to earn +40 XP per stage, or instantly top up 2,000 XP for ₹99!
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <button
                onClick={() => setXpTopUpModalOpen(true)}
                className="px-5 py-3 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-400 text-slate-950 font-black uppercase text-xs tracking-wider hover:brightness-110 transition-all shadow-lg shadow-amber-500/20 flex items-center gap-1.5 cursor-pointer"
              >
                <Zap className="w-4 h-4 fill-current" />
                Buy 2K XP (₹99)
              </button>
              <Link
                to="/play-zone/basics"
                className="px-5 py-3 rounded-xl bg-slate-800 border border-green-500/40 text-green-400 font-black uppercase text-xs tracking-wider hover:bg-slate-700 transition-all whitespace-nowrap"
              >
                Play Free (+40 XP)
              </Link>
            </div>
          </div>
        )}

        {/* 1. Guest visual teaser screen or dashboard */}
        {!user ? (
          <div className="grid lg:grid-cols-12 gap-12 mt-8">
            <div className="lg:col-span-8 space-y-8">
              {/* Promo glass card */}
              <div className="glass-card p-10 border-slate-800 relative overflow-hidden rounded-3xl group bg-gradient-to-tr from-slate-900 via-slate-900 to-green-950/20">
                <div className="absolute right-0 top-0 translate-x-10 -translate-y-10 w-96 h-96 bg-brand-accent/5 rounded-full blur-[100px]" />
                <div className="max-w-xl relative">
                  <div className="h-10 w-10 bg-green-500/10 border border-green-500/30 rounded-xl flex items-center justify-center text-green-400 mb-6">
                    <Flame className="w-5 h-5 fill-green-500" />
                  </div>
                  <h3 className="text-3xl font-display font-black text-white italic uppercase mb-4">
                    Unlock Daily Challenges & Streaks
                  </h3>
                  <p className="text-slate-400 font-medium mb-8 leading-relaxed">
                    By registering your free ChessMed account, you get daily access to our Chess Trivia, Grandmaster Spotlights, and dynamic quizzes designed to train your pattern recognition.
                  </p>
                  <button 
                    onClick={() => setAuthModalOpen(true)}
                    className="btn-primary py-4 px-8 inline-flex items-center gap-3"
                  >
                    Start Accumulating Points <Play className="w-4 h-4 fill-brand-primary" />
                  </button>
                </div>
              </div>

              {/* Teaser Grids */}
              <div className="grid md:grid-cols-2 gap-6">
                <div className="glass-card p-6 border-slate-800/80 rounded-2xl opacity-80">
                  <div className="flex justify-between items-start mb-6">
                    <span className="text-[10px] font-black uppercase text-slate-500 tracking-wider">CHALLENGE 01</span>
                    <Lock className="w-4 h-4 text-slate-600" />
                  </div>
                  <h4 className="text-lg font-display font-black italic uppercase text-white mb-2">Daily Guess the Player</h4>
                  <p className="text-xs text-slate-500 font-semibold leading-relaxed">Spot world champions behind blurred filters with progressive clues. Win up to 150 points!</p>
                </div>
                <div className="glass-card p-6 border-slate-800/80 rounded-2xl opacity-80">
                  <div className="flex justify-between items-start mb-6">
                    <span className="text-[10px] font-black uppercase text-slate-500 tracking-wider">CHALLENGE 02</span>
                    <Lock className="w-4 h-4 text-slate-600" />
                  </div>
                  <h4 className="text-lg font-display font-black italic uppercase text-white mb-2">Chess Quiz Core</h4>
                  <p className="text-xs text-slate-500 font-semibold leading-relaxed">Daily tactical and historical quizzes. Prove your knowledge and increase learning streaks.</p>
                </div>
              </div>
            </div>

            {/* Sidebar Leaderboard Preview - Hidden on mobile app screens */}
            <div className="hidden lg:block lg:col-span-4 space-y-8">
              <div className="glass-card p-6 border-slate-800 rounded-3xl bg-slate-900/40">
                <div className="flex justify-between items-center mb-6 border-b border-slate-800 pb-4">
                  <h4 className="font-display font-black uppercase italic text-lg flex items-center gap-2">
                    <Trophy className="w-5 h-5 text-amber-500" /> Global Leaderboard
                  </h4>
                  <Link to="/play-zone/leaderboard" className="text-xs font-black text-green-400 hover:underline uppercase tracking-wider">View All</Link>
                </div>

                <div className="space-y-4">
                  {leaderboardPreview.length === 0 ? (
                    <div className="text-center py-8 text-xs text-slate-600 font-bold uppercase">No records found. Play to claim lead!</div>
                  ) : (
                    leaderboardPreview.slice(0, 5).map((player, idx) => (
                      <div key={player.uid} className="flex items-center justify-between p-3 rounded-xl border border-slate-800/40 bg-slate-950/50">
                        <div className="flex items-center gap-3">
                          <span className={`w-6 text-center text-xs font-black ${
                            idx === 0 ? 'text-amber-400' : idx === 1 ? 'text-slate-400' : idx === 2 ? 'text-amber-600' : 'text-slate-500'
                          }`}>
                            #{idx + 1}
                          </span>
                          <img src={player.photoURL} alt={player.username} className="w-8 h-8 rounded-lg bg-slate-800 object-cover" />
                          <span className="text-sm font-black text-slate-200">{player.username}</span>
                        </div>
                        <div className="flex items-center gap-1">
                          <span className="text-xs font-black text-green-400">{player.points}</span>
                          <span className="text-[9px] font-extrabold text-slate-600">XP</span>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>
        ) : (
          
          // 2. Playable Authenticated User Dashboard
          <div className="space-y-8">
            
            {/* Player Info Banner Card */}
            <div className="glass-card p-5 sm:p-6 border-slate-800 rounded-3xl bg-gradient-to-r from-slate-900 via-slate-900 to-green-950/10 flex flex-col md:flex-row items-center justify-between gap-5">
              <div className="flex flex-col sm:flex-row items-center gap-4 text-center sm:text-left w-full">
                <img 
                  src={userProfile?.photoURL || `https://api.dicebear.com/7.x/pixel-art/svg?seed=${encodeURIComponent(userProfile?.username || userProfile?.uid || 'player')}`} 
                  alt={userProfile?.username || 'Player Avatar'} 
                  className="w-16 h-16 rounded-2xl border-2 border-slate-700 bg-slate-950 object-cover shadow-lg" 
                  onError={(e) => {
                    (e.target as HTMLImageElement).src = `https://api.dicebear.com/7.x/pixel-art/svg?seed=${encodeURIComponent(userProfile?.username || userProfile?.uid || 'player')}`;
                  }}
                />
                <div>
                  <h3 className="text-2xl font-display font-black uppercase text-white tracking-tight">
                    {userProfile?.fullName || userProfile?.username || 'Chess Competitor'}
                  </h3>
                  <div className="flex flex-wrap justify-center sm:justify-start items-center gap-2 mt-1">
                    <span className="text-[10px] bg-slate-950 px-2.5 py-1 rounded-full font-black text-slate-400 uppercase tracking-widest border border-slate-900">
                      @{userProfile?.username || 'username'}
                    </span>
                    {userProfile?.age && (
                      <span className="text-[10px] bg-green-500/10 border border-green-500/20 px-2.5 py-1 rounded-full font-black text-green-400 uppercase tracking-widest">
                        Age: {userProfile?.age}
                      </span>
                    )}
                    <span className="text-[10px] bg-blue-500/10 border border-blue-500/20 px-2.5 py-1 rounded-full font-black text-blue-400 uppercase tracking-widest">
                      Joined: {userProfile?.joinedAt ? new Date(userProfile.joinedAt.seconds ? userProfile.joinedAt.seconds * 1000 : Date.now()).toLocaleDateString() : 'Active Session'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Account Quick Actions */}
              <div className="flex flex-wrap items-center justify-center sm:justify-end gap-2 w-full md:w-auto pt-3 sm:pt-0 border-t sm:border-t-0 border-slate-800/80 shrink-0">
                {showShopButton && (
                  <Link 
                    to="/play/shop" 
                    className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-amber-500/20 to-yellow-500/20 text-amber-300 border border-amber-500/40 hover:from-amber-500 hover:to-yellow-500 hover:text-slate-950 font-black uppercase text-[10px] tracking-wider transition-all flex items-center gap-1.5 shadow-sm active:scale-95"
                  >
                    <Gift className="w-3.5 h-3.5" /> Rewards Shop 🎁
                  </Link>
                )}
                {isAdmin && (
                  <Link 
                    to="/play-zone/admin" 
                    className="px-3.5 py-2 rounded-xl bg-purple-900/40 text-purple-300 border border-purple-700/60 hover:bg-purple-900/60 font-black uppercase text-[10px] tracking-wider transition-all flex items-center gap-1.5 shadow-sm active:scale-95"
                  >
                    <ShieldAlert className="w-3.5 h-3.5" /> Admin
                  </Link>
                )}
                <Link
                  to="/"
                  className="px-3 py-2 rounded-xl bg-slate-900/90 border border-slate-800 text-slate-400 hover:text-white font-bold text-[10px] uppercase tracking-wider transition-all active:scale-95"
                >
                  Academy Web
                </Link>
                <button 
                  onClick={logout}
                  className="px-3 py-2 rounded-xl bg-slate-900/90 border border-slate-800 text-rose-400/90 hover:text-rose-300 font-bold text-[10px] uppercase tracking-wider transition-all flex items-center gap-1.5 cursor-pointer active:scale-95"
                >
                  <LogOut className="w-3.5 h-3.5" /> Sign Out
                </button>
              </div>
            </div>

            {/* Quick stats board */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
              
              {/* Stat 01: Streak */}
              <div className="glass-card p-6 border-slate-800 rounded-2xl bg-gradient-to-tr from-slate-900 via-slate-900 to-orange-950/10 flex flex-col justify-between">
                <div className="flex items-center justify-between w-full">
                  <div>
                    <div className="text-xs font-black text-slate-500 uppercase tracking-widest">Active Streak</div>
                    <div className="text-4xl font-display font-black text-white italic mt-1 flex items-baseline gap-1">
                      {userProfile?.streak || 0}
                      <span className="text-xs font-medium text-slate-500">Days</span>
                    </div>
                  </div>
                  <div className="h-12 w-12 rounded-xl bg-orange-500/10 border border-orange-500/20 flex items-center justify-center text-orange-400 animate-pulse">
                    <Flame className="w-6 h-6 fill-orange-500" />
                  </div>
                </div>
                <div className="mt-4">
                  <div className="text-slate-400 text-[10px] font-semibold">
                    Streak XP on Day 7, 14, 21 & 28!
                  </div>
                  <div className="w-full bg-slate-950 h-1 rounded-full mt-1.5 overflow-hidden border border-slate-900">
                    <div className="h-full bg-orange-500 w-full animate-pulse" />
                  </div>
                </div>
              </div>

              {/* Stat 02: XP Points */}
              <div 
                onClick={() => setPrizesModalOpen(true)}
                className="glass-card p-6 border-slate-800 rounded-2xl bg-gradient-to-tr from-slate-900 via-slate-900 to-green-950/10 flex flex-col justify-between cursor-pointer hover:border-amber-500/30 hover:scale-[1.02] transition-all group"
              >
                <div className="flex items-center justify-between w-full">
                  <div>
                    <div className="text-xs font-black text-slate-500 uppercase tracking-widest flex items-center gap-1">
                      Total XP <span className="text-[10px] text-amber-400 font-bold group-hover:underline">(25K Prizes)</span>
                    </div>
                    <div className="text-4xl font-display font-black text-white italic mt-1 flex items-baseline gap-1">
                      {userProfile?.points || 0}
                      <span className="text-xs font-black text-green-400">XP</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setXpTopUpModalOpen(true);
                      }}
                      className="px-2.5 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500 text-amber-300 hover:text-slate-950 border border-amber-500/40 text-[10px] font-black uppercase tracking-wider transition-all flex items-center gap-1 shadow-sm"
                      title="Buy 3,000 XP for ₹199 or 10,000 XP for ₹499"
                    >
                      <Zap className="w-3 h-3 fill-current" />
                      + Top Up
                    </button>
                    <div className="h-12 w-12 rounded-xl bg-green-500/10 border border-green-500/20 flex items-center justify-center text-green-400 group-hover:text-amber-400 group-hover:border-amber-500/30 transition-colors">
                      <Trophy className="w-6 h-6" />
                    </div>
                  </div>
                </div>
                <div className="mt-4">
                  {(() => {
                    const currentPts = userProfile?.points || 0;
                    const nextTarget = Math.max(25000, Math.ceil((currentPts + 1) / 25000) * 25000);
                    const prevMilestone = nextTarget - 25000;
                    const progressPct = Math.min(100, Math.max(0, ((currentPts - prevMilestone) / 25000) * 100));

                    return (
                      <>
                        <div className="text-slate-400 text-[10px] font-semibold flex justify-between">
                          <span>Next Prize Goal ({nextTarget / 1000}k)</span>
                          <span className="text-amber-400 font-bold">{currentPts} / {nextTarget} XP</span>
                        </div>
                        <div className="w-full bg-slate-950 h-1.5 rounded-full mt-1.5 overflow-hidden border border-slate-900">
                          <div 
                            className="h-full bg-gradient-to-r from-amber-500 to-yellow-400 transition-all duration-500"
                            style={{ width: `${progressPct}%` }}
                          />
                        </div>
                      </>
                    );
                  })()}
                </div>
              </div>

              {/* Stat 03: Leaderboard Rank */}
              <div className="glass-card p-6 border-slate-800 rounded-2xl bg-gradient-to-tr from-slate-900 via-slate-900 to-yellow-950/10 flex flex-col justify-between">
                <div className="flex items-center justify-between w-full">
                  <div>
                    <div className="text-xs font-black text-slate-500 uppercase tracking-widest">Global Rank</div>
                    <div className="text-4xl font-display font-black text-white italic mt-1 flex items-baseline gap-1">
                      #{userRank}
                    </div>
                  </div>
                  <div className="h-12 w-12 rounded-xl bg-yellow-500/10 border border-yellow-500/20 flex items-center justify-center text-yellow-400">
                    <TrendingUp className="w-6 h-6" />
                  </div>
                </div>
                <div className="mt-4">
                  <div className="text-slate-400 text-[10px] font-semibold">
                    Overall standing in academy
                  </div>
                  <div className="w-full bg-slate-950 h-1 rounded-full mt-1.5 overflow-hidden border border-slate-900">
                    <div className="h-full bg-yellow-500/40 w-full" />
                  </div>
                </div>
              </div>

              {/* Stat 04: Solves and Accuracy */}
              <div className="glass-card p-6 border-slate-800 rounded-2xl bg-gradient-to-tr from-slate-900 via-slate-900 to-blue-950/10 flex flex-col justify-between">
                <div className="flex items-center justify-between w-full">
                  <div>
                    <div className="text-xs font-black text-slate-500 uppercase tracking-widest">Accuracy Ratio</div>
                    <div className="text-4xl font-display font-black text-white italic mt-1 flex items-baseline gap-1">
                      {userProfile?.quizzesPlayed && userProfile?.quizzesPlayed > 0 
                        ? `${Math.round(((userProfile.correctAnswers || 0) / userProfile.quizzesPlayed) * 100)}%`
                        : '0%'
                      }
                    </div>
                  </div>
                  <div className="h-12 w-12 rounded-xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center text-blue-400">
                    <CheckCircle className="w-6 h-6" />
                  </div>
                </div>
                <div className="mt-4">
                  <div className="text-slate-400 text-[10px] font-semibold">
                    Correct solves vs overall attempts
                  </div>
                  <div className="w-full bg-slate-950 h-1 rounded-full mt-1.5 overflow-hidden border border-slate-900">
                    <div 
                      className="h-full bg-blue-500" 
                      style={{ width: `${userProfile?.quizzesPlayed && userProfile?.quizzesPlayed > 0 ? Math.round(((userProfile.correctAnswers || 0) / userProfile.quizzesPlayed) * 100) : 0}%` }}
                    />
                  </div>
                </div>
              </div>

            </div>

            {/* Hub Section Navigation Segmented Tabs */}
            <div className="flex items-center gap-1.5 p-1 rounded-2xl bg-slate-900/90 border border-slate-800 shadow-xl overflow-x-auto no-scrollbar max-w-2xl mx-auto mb-6">
              <button
                type="button"
                onClick={() => setHubTab('games')}
                className={`flex-1 py-2.5 px-3 sm:px-4 rounded-xl text-xs font-black uppercase tracking-wider transition-all flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap ${
                  hubTab === 'games'
                    ? 'bg-gradient-to-r from-amber-500 to-yellow-400 text-slate-950 shadow-md shadow-amber-500/20'
                    : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
                }`}
              >
                <Swords className="w-3.5 h-3.5" />
                <span>Arena Games</span>
              </button>

              <button
                type="button"
                onClick={() => setHubTab('badges')}
                className={`flex-1 py-2.5 px-3 sm:px-4 rounded-xl text-xs font-black uppercase tracking-wider transition-all flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap ${
                  hubTab === 'badges'
                    ? 'bg-gradient-to-r from-amber-500 to-yellow-400 text-slate-950 shadow-md shadow-amber-500/20'
                    : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
                }`}
              >
                <Award className="w-3.5 h-3.5" />
                <span>Badges ({userProfile?.badges?.length || 0})</span>
              </button>

              <button
                type="button"
                onClick={() => setHubTab('activity')}
                className={`flex-1 py-2.5 px-3 sm:px-4 rounded-xl text-xs font-black uppercase tracking-wider transition-all flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap ${
                  hubTab === 'activity'
                    ? 'bg-gradient-to-r from-amber-500 to-yellow-400 text-slate-950 shadow-md shadow-amber-500/20'
                    : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
                }`}
              >
                <History className="w-3.5 h-3.5" />
                <span>Activity Logs</span>
              </button>

              <button
                type="button"
                onClick={() => setHubTab('profile')}
                className={`flex-1 py-2.5 px-3 sm:px-4 rounded-xl text-xs font-black uppercase tracking-wider transition-all flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap ${
                  hubTab === 'profile'
                    ? 'bg-gradient-to-r from-amber-500 to-yellow-400 text-slate-950 shadow-md shadow-amber-500/20'
                    : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
                }`}
              >
                <MapPin className="w-3.5 h-3.5" />
                <span>Dispatch Info</span>
              </button>
            </div>

            {/* TAB 1: ARENA GAMES */}
            {hubTab === 'games' && (
              <div>
                {/* Playable zone action grids */}
                <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">

              {/* XP Rewards Shop Card - REAL PHYSICAL PRIZES (Hidden for now as requested) */}
              {showShopButton && (
                <div className="glass-card p-6 border-amber-500/50 rounded-3xl bg-gradient-to-b from-slate-900/90 via-slate-900/90 to-amber-950/30 flex flex-col justify-between relative overflow-hidden group shadow-xl shadow-amber-500/10 hover:border-amber-400 transition-all">
                  <div className="absolute top-0 right-0 p-4">
                    <span className="px-2.5 py-1 bg-amber-500/20 border border-amber-500/40 rounded-full text-[9px] font-black text-amber-300 uppercase tracking-widest flex items-center gap-1">
                      🎁 REAL PRIZES
                    </span>
                  </div>
                  <div>
                    <div className="h-11 w-11 rounded-2xl bg-gradient-to-tr from-amber-500/20 to-yellow-500/30 border border-amber-500/40 flex items-center justify-center text-amber-400 mb-5 font-display font-black text-xl italic uppercase shadow-lg shadow-amber-500/10">
                      🎁
                    </div>
                    <h3 className="text-xl font-display font-black text-white italic uppercase mb-2">XP Rewards Shop</h3>
                    <p className="text-slate-400 text-xs font-medium leading-relaxed max-w-md">
                      Redeem your earned PlayZone XP for physical chess rewards! Official silicone wristbands, engraved silver & gold medals, and tournament chess sets delivered to your door.
                    </p>
                    <div className="flex items-center gap-3 mt-5 text-[9px] font-black text-slate-500 uppercase tracking-widest">
                      <span className="text-amber-400 font-bold">From 1,200 XP</span>
                      <span>•</span>
                      <span className="text-yellow-400 font-bold">Physical Delivery</span>
                      <span>•</span>
                      <span className="text-emerald-400 font-bold">Live Tracking</span>
                    </div>
                  </div>
                  <div className="pt-6">
                    <Link 
                      to="/play/shop"
                      className="w-full text-center block font-black uppercase text-xs tracking-widest py-3 rounded-xl transition-all bg-gradient-to-r from-amber-400 to-yellow-400 hover:brightness-110 cursor-pointer text-slate-950 shadow-lg shadow-amber-500/20 font-display"
                    >
                      Enter Rewards Shop 🎁
                    </Link>
                  </div>
                </div>
              )}

              {/* Chess Basics Arena Card - 100% FREE RECOVERY GAME */}
              <div className="glass-card p-6 border-green-500/40 rounded-3xl bg-gradient-to-b from-slate-900/90 to-green-950/30 flex flex-col justify-between relative overflow-hidden group shadow-xl shadow-green-500/5 hover:border-green-400 transition-all">
                <div className="absolute top-0 right-0 p-4">
                  <span className="px-2.5 py-1 bg-green-500/20 border border-green-500/40 rounded-full text-[9px] font-black text-green-400 uppercase tracking-widest flex items-center gap-1">
                    🆓 FREE RECOVERY
                  </span>
                </div>
                <div>
                  <div className="h-11 w-11 rounded-2xl bg-gradient-to-tr from-green-500/20 to-emerald-500/30 border border-green-500/40 flex items-center justify-center text-green-400 mb-5 font-display font-black text-xl italic uppercase shadow-lg shadow-green-500/10">
                    ♙
                  </div>
                  <h3 className="text-xl font-display font-black text-white italic uppercase mb-2">Chess Basics Academy</h3>
                  <p className="text-slate-400 text-xs font-medium leading-relaxed max-w-md">
                    Master piece trajectories, star captures, and fundamental tactics. 100% Free with 0 XP Entry Fee — play to earn XP points when running low!
                  </p>
                  <div className="flex items-center gap-3 mt-5 text-[9px] font-black text-slate-500 uppercase tracking-widest">
                    <span className="text-green-400 font-bold">0 XP Entry Fee</span>
                    <span>•</span>
                    <span className="text-emerald-400 font-bold">+40 XP / Stage</span>
                    <span>•</span>
                    <span className="text-blue-400 font-bold">6 Lessons</span>
                  </div>
                </div>
                <div className="pt-6">
                  <Link 
                    to="/play-zone/basics"
                    className="w-full text-center block font-black uppercase text-xs tracking-widest py-3 rounded-xl transition-all bg-gradient-to-r from-green-500 to-emerald-500 hover:brightness-110 cursor-pointer text-slate-950 shadow-lg shadow-green-500/20 font-display"
                  >
                    Play Free Game (+40 XP)
                  </Link>
                </div>
              </div>
              
              {/* ChessMed Puzzle Arena Card */}
              <div className="glass-card p-6 border-emerald-500/40 rounded-3xl bg-gradient-to-b from-slate-900/90 to-emerald-950/25 flex flex-col justify-between relative overflow-hidden group shadow-xl shadow-emerald-500/5 hover:border-emerald-400 transition-all">
                <div className="absolute top-0 right-0 p-4">
                  {lichessStatus === 'done' ? (
                    <span className="px-2.5 py-1 bg-green-500/20 border border-green-500/40 rounded-full text-[9px] font-black text-green-400 uppercase tracking-widest">SOLVED TODAY</span>
                  ) : (
                    <span className="px-2.5 py-1 bg-emerald-500/20 border border-emerald-500/40 rounded-full text-[9px] font-black text-emerald-400 uppercase tracking-widest animate-pulse flex items-center gap-1">
                      <Sparkles className="w-3 h-3" /> WIN PRIZES
                    </span>
                  )}
                </div>
                <div>
                  <div className="h-11 w-11 rounded-2xl bg-gradient-to-tr from-emerald-500/20 to-teal-500/30 border border-emerald-500/40 flex items-center justify-center text-emerald-400 mb-5 font-display font-black text-lg italic uppercase shadow-lg shadow-emerald-500/10">
                    <Swords className="w-5 h-5 text-emerald-400" />
                  </div>
                  <h3 className="text-xl font-display font-black text-white italic uppercase mb-2">ChessMed Puzzle Arena</h3>
                  <p className="text-slate-400 text-xs font-medium leading-relaxed max-w-md">
                    Solve tactical positions to gain XP, climb the leaderboard, and unlock real cash & course prizes. Beware: incorrect moves deduct -10 XP!
                  </p>
                  <div className="flex items-center gap-3 mt-5 text-[9px] font-black text-slate-500 uppercase tracking-widest">
                    <span className="text-amber-400 font-bold">200 XP Fee</span>
                    <span>•</span>
                    <span className="text-emerald-400 font-bold">+80 XP Solve</span>
                    <span>•</span>
                    <span className="text-rose-400 font-bold">-10 XP Mistake</span>
                  </div>
                </div>
                <div className="pt-6">
                  <button 
                    type="button"
                    onClick={() => handleLaunchGameWithFeeCheck('puzzles', '/play-zone/puzzles')}
                    className="w-full text-center block font-black uppercase text-xs tracking-widest py-3 rounded-xl transition-all bg-gradient-to-r from-emerald-600 via-teal-500 to-green-500 hover:brightness-110 cursor-pointer text-white shadow-lg shadow-emerald-500/25 font-display"
                  >
                    {lichessStatus === 'done' ? 'Play More Puzzles (200 XP)' : 'Enter Puzzle Arena (200 XP)'}
                  </button>
                </div>
              </div>

              {/* Quiz Card */}
              <div className="glass-card p-6 border-slate-800 rounded-3xl bg-slate-900/50 flex flex-col justify-between relative overflow-hidden group">
                <div className="absolute top-0 right-0 p-4">
                  {quizStatus === 'done' ? (
                    <span className="px-2.5 py-1 bg-green-500/10 border border-green-500/20 rounded-full text-[9px] font-black text-green-400 uppercase tracking-widest">SOLVED</span>
                  ) : (
                    <span className="px-2.5 py-1 bg-amber-500/10 border border-amber-500/20 rounded-full text-[9px] font-black text-amber-400 uppercase tracking-widest animate-pulse">AVAILABLE</span>
                  )
                }
                </div>
                <div>
                  <div className="h-11 w-11 rounded-2xl bg-gradient-to-tr from-emerald-500/10 to-emerald-500/20 border border-emerald-500/30 flex items-center justify-center text-emerald-400 mb-5">
                    <Award className="w-5 h-5" />
                  </div>
                  <h3 className="text-xl font-display font-black text-white italic uppercase mb-2">Daily Chess Quiz</h3>
                  <p className="text-slate-400 text-xs font-medium leading-relaxed max-w-md">
                    Test your tactical execution, history, and board coordinates in today's daily chess question. Win +150 XP, or lose entry fee on wrong answer.
                  </p>
                  <div className="flex items-center gap-3 mt-5 text-[9px] font-black text-slate-500 uppercase tracking-widest">
                    <span className="text-amber-400 font-bold">100 XP Fee</span>
                    <span>•</span>
                    <span className="text-emerald-400 font-bold">+150 XP Win</span>
                    <span>•</span>
                    <span className="text-rose-400 font-bold">-50 XP Wrong</span>
                  </div>
                </div>
                <div className="pt-6">
                  <button 
                    type="button"
                    onClick={() => handleLaunchGameWithFeeCheck('quiz', '/play-zone/quiz')}
                    className={`w-full text-center block font-black uppercase text-xs tracking-widest py-3 rounded-xl transition-all ${
                      quizStatus === 'done' 
                        ? 'bg-slate-800 text-slate-400 border border-slate-700 hover:text-white cursor-pointer' 
                        : 'bg-gradient-to-r from-emerald-600 to-green-500 text-white shadow-lg shadow-green-500/10 hover:brightness-110 cursor-pointer'
                    }`}
                  >
                    {quizStatus === 'done' ? 'View Solved (100 XP)' : 'Start Quiz (100 XP)'}
                  </button>
                </div>
              </div>

              {/* Trivia Game Card - NEW */}
              <div className="glass-card p-6 border-slate-800 rounded-3xl bg-slate-900/50 flex flex-col justify-between relative overflow-hidden group">
                <div className="absolute top-0 right-0 p-4">
                  <span className="px-2.5 py-1 bg-yellow-500/10 border border-yellow-500/20 rounded-full text-[9px] font-black text-yellow-400 uppercase tracking-widest animate-pulse">POPULAR</span>
                </div>
                <div>
                  <div className="h-11 w-11 rounded-2xl bg-gradient-to-tr from-yellow-500/10 to-yellow-500/20 border border-yellow-500/30 flex items-center justify-center text-yellow-500 mb-5 font-display font-black text-lg italic uppercase">
                    🏆
                  </div>
                  <h3 className="text-xl font-display font-black text-white italic uppercase mb-2">Test Chess Lore</h3>
                  <p className="text-slate-400 text-xs font-medium leading-relaxed max-w-md">
                    Fast-paced addictive chess trivia. Progressive unlocking levels from Level 1 to Level 5. Deducts -10 XP on wrong answer.
                  </p>
                  <div className="flex items-center gap-3 mt-5 text-[9px] font-black text-slate-500 uppercase tracking-widest">
                    <span className="text-amber-400 font-bold">100 XP Fee</span>
                    <span>•</span>
                    <span className="text-green-400 font-bold">+25 XP / Correct</span>
                    <span>•</span>
                    <span className="text-rose-400 font-bold">-10 XP Wrong</span>
                  </div>
                </div>
                <div className="pt-6">
                  <button 
                    type="button"
                    onClick={() => handleLaunchGameWithFeeCheck('trivia', '/play-zone/trivia')}
                    className="w-full text-center block font-black uppercase text-xs tracking-widest py-3 rounded-xl transition-all bg-gradient-to-r from-yellow-500 to-amber-500 hover:brightness-110 cursor-pointer text-slate-950 shadow-lg shadow-yellow-500/20"
                  >
                    Enter Trivia (100 XP)
                  </button>
                </div>
              </div>

              {/* Guess Superstar Card */}
              <div className="glass-card p-6 border-slate-800 rounded-3xl bg-slate-900/50 flex flex-col justify-between relative overflow-hidden group">
                <div className="absolute top-0 right-0 p-4">
                  {guessStatus === 'mastered' ? (
                    <span className="px-2.5 py-1 bg-amber-500/10 border border-amber-500/30 rounded-full text-[9px] font-black text-amber-400 uppercase tracking-widest flex items-center gap-1">
                      🏆 40/40 MASTERED
                    </span>
                  ) : guessStatus === 'done' ? (
                    <span className="px-2.5 py-1 bg-green-500/10 border border-green-500/20 rounded-full text-[9px] font-black text-green-400 uppercase tracking-widest">
                      TODAY SOLVED
                    </span>
                  ) : (
                    <span className="px-2.5 py-1 bg-amber-500/10 border border-amber-500/20 rounded-full text-[9px] font-black text-amber-400 uppercase tracking-widest animate-pulse">
                      AVAILABLE
                    </span>
                  )}
                </div>
                <div>
                  <div className="h-11 w-11 rounded-2xl bg-gradient-to-tr from-blue-500/10 to-blue-500/20 border border-blue-500/30 flex items-center justify-center text-blue-400 mb-5 font-display font-black text-lg italic uppercase">
                    ?
                  </div>
                  <h3 className="text-xl font-display font-black text-white italic uppercase mb-2">Guess Superstar</h3>
                  <p className="text-slate-400 text-xs font-medium leading-relaxed max-w-md">
                    {guessStatus === 'mastered'
                      ? "Incredible feat! You've identified and conquered all 40 Chess Superstars in the Academy Hall of Fame."
                      : "Decrypt a famous master hidden behind blur filters. One-time XP reward per superstar—no repeat farming!"
                    }
                  </p>
                  <div className="flex items-center gap-3 mt-5 text-[9px] font-black text-slate-500 uppercase tracking-widest">
                    <span className="text-emerald-400 font-bold">{completedSuperstarsCount}/{SEED_CHALLENGES.length} Mastered</span>
                    <span>•</span>
                    <span className="text-blue-400 font-bold">Up to +150 XP</span>
                    <span>•</span>
                    <span className="text-amber-400 font-bold">One-Time Solve</span>
                  </div>
                </div>
                <div className="pt-6">
                  {guessStatus === 'mastered' ? (
                    <button 
                      type="button"
                      onClick={() => navigate('/play-zone/guess-player')}
                      className="w-full text-center block font-black uppercase text-xs tracking-widest py-3 rounded-xl transition-all bg-gradient-to-r from-amber-500/20 to-yellow-500/20 border border-amber-500/30 text-amber-300 hover:text-white cursor-pointer font-display"
                    >
                      Hall of Fame (Review All)
                    </button>
                  ) : guessStatus === 'done' ? (
                    <button 
                      type="button"
                      onClick={() => handleLaunchGameWithFeeCheck('guess-player', '/play-zone/guess-player')}
                      className="w-full text-center block font-black uppercase text-xs tracking-widest py-3 rounded-xl transition-all bg-gradient-to-r from-blue-600 to-indigo-600 hover:brightness-110 text-white shadow-lg shadow-blue-500/10 cursor-pointer"
                    >
                      Play Next Star (150 XP)
                    </button>
                  ) : (
                    <button 
                      type="button"
                      onClick={() => handleLaunchGameWithFeeCheck('guess-player', '/play-zone/guess-player')}
                      className="w-full text-center block font-black uppercase text-xs tracking-widest py-3 rounded-xl transition-all bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-lg shadow-blue-500/10 hover:brightness-110 cursor-pointer"
                    >
                      Guess Superstar (150 XP)
                    </button>
                  )}
                </div>
              </div>

              {/* Puzzle Storm Card - BRAND NEW LICHESS-STYLE SPRINT */}
              <div className="glass-card p-6 border-amber-500/30 rounded-3xl bg-gradient-to-b from-slate-900/90 to-amber-950/20 flex flex-col justify-between relative overflow-hidden group shadow-xl shadow-amber-500/5 hover:border-amber-400 transition-all">
                <div className="absolute top-0 right-0 p-4">
                  <span className="px-2.5 py-1 bg-amber-500/20 border border-amber-500/40 rounded-full text-[9px] font-black text-amber-300 uppercase tracking-widest animate-pulse flex items-center gap-1">
                    <Zap className="w-3 h-3 fill-current" /> FAST SPRINT
                  </span>
                </div>
                <div>
                  <div className="h-11 w-11 rounded-2xl bg-gradient-to-tr from-amber-500/20 to-yellow-500/30 border border-amber-500/40 flex items-center justify-center text-amber-400 mb-5 font-display font-black text-lg italic uppercase shadow-lg shadow-amber-500/10">
                    <Zap className="w-5 h-5 fill-current" />
                  </div>
                  <h3 className="text-xl font-display font-black text-white italic uppercase mb-2">Puzzle Storm</h3>
                  <p className="text-slate-400 text-xs font-medium leading-relaxed max-w-md">
                    Solve as many tactical puzzles as you can in 3 minutes! Build combos for bonus time, dodge 3 strikes, and set your record.
                  </p>
                  <div className="flex items-center gap-3 mt-5 text-[9px] font-black text-slate-500 uppercase tracking-widest">
                    <span className="text-amber-400 font-bold">200 XP Fee</span>
                    <span>•</span>
                    <span className="text-orange-400 font-bold">+10 XP / Solved</span>
                    <span>•</span>
                    <span className="text-rose-400 font-bold">3 Strikes Out</span>
                  </div>
                </div>
                <div className="pt-6">
                  <button 
                    type="button"
                    onClick={() => handleLaunchGameWithFeeCheck('storm', '/play-zone/storm')}
                    className="w-full text-center block font-black uppercase text-xs tracking-widest py-3 rounded-xl transition-all bg-gradient-to-r from-amber-400 via-yellow-400 to-amber-500 hover:brightness-110 cursor-pointer text-slate-950 shadow-lg shadow-amber-500/25 font-display"
                  >
                    Launch Puzzle Storm (200 XP)
                  </button>
                </div>
              </div>

              {/* 15-Minute Puzzle Tournament Card - Hidden from public until launched */}
              {showHiddenPuzzleTournament && (
                <div className="glass-card p-6 border-2 border-dashed border-amber-500/50 rounded-3xl bg-gradient-to-b from-slate-900/95 to-amber-950/40 flex flex-col justify-between relative overflow-hidden group shadow-xl shadow-amber-500/10 hover:border-amber-400 transition-all">
                  <div className="absolute top-0 right-0 p-4">
                    <span className="px-2.5 py-1 bg-amber-400 text-slate-950 rounded-full text-[9px] font-black uppercase tracking-widest flex items-center gap-1 shadow-sm">
                      🔒 ORGANIZER PREVIEW
                    </span>
                  </div>
                  <div>
                    <div className="h-11 w-11 rounded-2xl bg-gradient-to-tr from-amber-500/20 to-yellow-500/30 border border-amber-500/40 flex items-center justify-center text-amber-400 mb-5 font-display font-black text-lg italic uppercase shadow-lg shadow-amber-500/10">
                      <Medal className="w-5 h-5 text-amber-400" />
                    </div>
                    <h3 className="text-xl font-display font-black text-white italic uppercase mb-2">15-Min Puzzle Arena</h3>
                    <p className="text-slate-400 text-xs font-medium leading-relaxed max-w-md">
                      Solve a minimum of 15 tactical puzzles in 15 minutes. Everyone who hits the goal wins an official Physical Medal delivered to their door!
                    </p>
                    <div className="flex items-center gap-3 mt-5 text-[9px] font-black text-slate-500 uppercase tracking-widest">
                      <span className="text-amber-400 font-bold">₹99 Entry</span>
                      <span>•</span>
                      <span className="text-emerald-400 font-bold">15-Min Clock</span>
                      <span>•</span>
                      <span className="text-yellow-400 font-bold">Real Medal For All Qualifiers</span>
                    </div>
                  </div>
                  <div className="pt-6 space-y-2">
                    <Link 
                      to="/puzzle-tournament"
                      className="w-full text-center block font-black uppercase text-xs tracking-widest py-3 rounded-xl transition-all bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-500 hover:brightness-110 cursor-pointer text-slate-950 shadow-lg shadow-amber-500/25 font-display"
                    >
                      Enter 15-Min Tournament (₹99)
                    </Link>
                    <Link
                      to="/puzzle-tournament?mode=test"
                      className="w-full text-center block font-bold uppercase text-[10px] tracking-wider py-1.5 rounded-lg text-amber-400/90 hover:text-amber-300 hover:bg-amber-500/10 transition-colors"
                    >
                      🧪 Test Arena Mode (Free Demo / Practice) &rarr;
                    </Link>
                  </div>
                </div>
              )}

              {/* Knight's Coin Rush Card - NEW HOT FEATURE */}
              <div className="glass-card p-6 border-slate-800 rounded-3xl bg-slate-900/50 flex flex-col justify-between relative overflow-hidden group">
                <div className="absolute top-0 right-0 p-4">
                  <span className="px-2.5 py-1 bg-amber-500/15 border border-amber-500/30 rounded-full text-[9px] font-black text-amber-450 uppercase tracking-widest animate-pulse flex items-center gap-1">
                    HOT GAME 🔥
                  </span>
                </div>
                <div>
                  <div className="h-11 w-11 rounded-2xl bg-gradient-to-tr from-green-500/10 to-green-500/20 border border-green-500/30 flex items-center justify-center text-green-400 mb-5 font-display font-black text-[22px] italic uppercase">
                    ♞
                  </div>
                  <h3 className="text-xl font-display font-black text-white italic uppercase mb-2">Knight's Coin Rush</h3>
                  <p className="text-slate-400 text-xs font-medium leading-relaxed max-w-md">
                    Master L-shaped leaps in a level-based maze action race! Dodge Patrolling Rooks and Sniping Bishops to grab gold.
                  </p>
                  <div className="flex items-center gap-3 mt-5 text-[9px] font-black text-slate-500 uppercase tracking-widest">
                    <span className="text-amber-400 font-bold">100 XP Fee</span>
                    <span>•</span>
                    <span className="text-green-400 font-bold">Up to 40 XP / Stage</span>
                    <span>•</span>
                    <span className="text-slate-400 font-bold">5 Levels</span>
                  </div>
                </div>
                <div className="pt-6">
                  <button 
                    type="button"
                    onClick={() => handleLaunchGameWithFeeCheck('coin-rush', '/play-zone/coin-rush')}
                    className="w-full text-center block font-black uppercase text-xs tracking-widest py-3 rounded-xl transition-all bg-gradient-to-r from-green-500 to-emerald-500 hover:brightness-110 cursor-pointer text-slate-950 shadow-lg shadow-green-500/20"
                  >
                    Play Coin Rush (100 XP)
                  </button>
                </div>
              </div>

              {/* Play Chess Arena Board Card - NEW */}
              <div className="glass-card p-6 border-slate-800 rounded-3xl bg-slate-900/50 flex flex-col justify-between relative overflow-hidden group">
                <div className="absolute top-0 right-0 p-4">
                  <span className="px-2.5 py-1 bg-amber-500/10 border border-amber-500/20 rounded-full text-[9px] font-black text-amber-400 uppercase tracking-widest animate-pulse">🐾 5 ANIMAL CHARACTERS</span>
                </div>
                <div>
                  <div className="h-11 w-11 rounded-2xl bg-gradient-to-tr from-amber-500/10 to-amber-500/20 border border-amber-500/30 flex items-center justify-center text-amber-500 mb-5 font-display font-black text-2xl">
                    🦁
                  </div>
                  <h3 className="text-xl font-display font-black text-white italic uppercase mb-2">Animal Chess Playground</h3>
                  <p className="text-slate-400 text-xs font-medium leading-relaxed max-w-md">
                    Challenge 5 charismatic animal chess bots (from playful 🐰 Bunny ~800 to ruthless 🦁 Lion GM ~2150+ like Lichess) with instant snappy moves.
                  </p>
                  <div className="flex items-center gap-2 mt-4 text-[9px] font-black text-slate-400 uppercase tracking-widest flex-wrap">
                    <span className="px-2 py-0.5 rounded-md bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">🐰 Bunny ~800</span>
                    <span className="px-2 py-0.5 rounded-md bg-sky-500/15 text-sky-400 border border-sky-500/30">🦊 Fox ~1100</span>
                    <span className="px-2 py-0.5 rounded-md bg-purple-500/15 text-purple-400 border border-purple-500/30">🐻 Bear ~1400</span>
                    <span className="px-2 py-0.5 rounded-md bg-amber-500/15 text-amber-400 border border-amber-500/30">🦅 Eagle ~1750</span>
                    <span className="px-2 py-0.5 rounded-md bg-rose-500/15 text-rose-400 border border-rose-500/30">🦁 Lion GM 2150+</span>
                  </div>
                </div>
                <div className="pt-6">
                  <Link 
                    to="/play-zone/arena"
                    className="w-full text-center block font-black uppercase text-xs tracking-widest py-3 rounded-xl transition-all bg-gradient-to-r from-amber-500 to-amber-600 hover:brightness-110 cursor-pointer text-slate-950 shadow-lg shadow-amber-500/20"
                  >
                    Play with Animals
                  </Link>
                </div>
              </div>
            </div>

            {/* Compact Global Leaderboard Callout Banner under Games - Desktop only */}
            <div className="hidden md:flex mt-8 p-6 rounded-3xl bg-gradient-to-r from-slate-900 via-amber-950/20 to-slate-900 border border-amber-500/30 flex-col sm:flex-row items-center justify-between gap-4 shadow-xl">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-2xl bg-amber-500/20 border border-amber-500/40 text-amber-400 flex items-center justify-center text-2xl shrink-0 shadow-lg shadow-amber-500/10">
                  🏆
                </div>
                <div>
                  <h4 className="text-base font-display font-black text-white uppercase italic">
                    Global Rankings & Trophy Standings
                  </h4>
                  <p className="text-xs text-slate-400 mt-0.5 max-w-md">
                    Compete with international chess competitors, earn XP badges, and win real engraved physical trophies!
                  </p>
                </div>
              </div>
              <Link
                to="/play-zone/leaderboard"
                className="w-full sm:w-auto px-6 py-3.5 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-400 hover:from-amber-400 hover:to-yellow-300 text-slate-950 font-black text-xs uppercase tracking-wider transition-all shadow-md flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer font-display"
              >
                <Trophy className="w-4 h-4" />
                <span>View Full Leaderboard</span>
              </Link>
            </div>
          </div>
        )}

            {/* TAB 2: ACHIEVEMENTS & BADGES - Dedicated, compact, filterable */}
            {hubTab === 'badges' && (
              <div className="glass-card p-6 sm:p-8 border-slate-800 rounded-3xl bg-slate-900/30 max-w-5xl mx-auto shadow-2xl">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6 border-b border-slate-800 pb-4">
                  <div>
                    <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-400 text-[10px] font-black uppercase tracking-wider mb-1.5">
                      <Award className="w-3 h-3" /> Hall of Achievements
                    </div>
                    <h3 className="font-display font-black uppercase italic text-2xl flex items-center gap-2 text-white">
                      Badges & Medals
                    </h3>
                    <p className="text-xs text-slate-400 font-medium mt-0.5">
                      Unlock exclusive badges through quiz streaks, tactical puzzle mastery, and arena competitions.
                    </p>
                  </div>

                  {/* Filter Pills */}
                  <div className="flex items-center gap-1.5 bg-slate-950/80 p-1 rounded-xl border border-slate-800 self-start sm:self-auto">
                    <button
                      type="button"
                      onClick={() => setBadgeFilter('all')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-black uppercase tracking-wider transition-all cursor-pointer ${
                        badgeFilter === 'all'
                          ? 'bg-amber-400 text-slate-950 shadow-sm'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      All ({CHESS_BADGES.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setBadgeFilter('unlocked')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-black uppercase tracking-wider transition-all cursor-pointer ${
                        badgeFilter === 'unlocked'
                          ? 'bg-emerald-400 text-slate-950 shadow-sm'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      Unlocked ({userProfile?.badges?.length || 0})
                    </button>
                    <button
                      type="button"
                      onClick={() => setBadgeFilter('locked')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-black uppercase tracking-wider transition-all cursor-pointer ${
                        badgeFilter === 'locked'
                          ? 'bg-slate-700 text-white shadow-sm'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      Locked ({Math.max(0, CHESS_BADGES.length - (userProfile?.badges?.length || 0))})
                    </button>
                  </div>
                </div>

                {/* Compact badges grid */}
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
                  {CHESS_BADGES
                    .filter((badge) => {
                      const isUnlocked = userProfile?.badges?.includes(badge.id);
                      if (badgeFilter === 'unlocked') return isUnlocked;
                      if (badgeFilter === 'locked') return !isUnlocked;
                      return true;
                    })
                    .map((badge) => {
                      const isUnlocked = userProfile?.badges?.includes(badge.id);
                      return (
                        <div 
                          key={badge.id} 
                          className={`p-4 rounded-2xl border text-center relative overflow-hidden transition-all duration-300 ${
                            isUnlocked 
                              ? 'border-amber-500/30 bg-slate-900/70 shadow-lg shadow-black/40 hover:border-amber-400/60' 
                              : 'border-slate-800/80 bg-slate-950/40 opacity-40 select-none'
                          }`}
                        >
                          {isUnlocked && <div className={`absolute inset-0 bg-gradient-to-b ${badge.color} opacity-10 blur-[60px]`} />}
                          
                          <div className={`mx-auto w-11 h-11 rounded-xl flex items-center justify-center border mb-3 ${
                            isUnlocked 
                              ? 'border-amber-400/50 bg-gradient-to-tr ' + badge.color + ' text-white shadow-md' 
                              : 'bg-slate-850 border-slate-800 text-slate-500'
                          }`}>
                            <Award className="w-5 h-5" />
                          </div>
                          <h4 className="font-black text-xs text-white uppercase tracking-tight truncate">{badge.title}</h4>
                          <span className="inline-block text-[9px] text-amber-400/90 font-black tracking-widest uppercase my-1">
                            {isUnlocked ? 'Unlocked ✨' : badge.rarity}
                          </span>
                          <p className="text-[11px] text-slate-400 leading-snug line-clamp-2 font-medium">{badge.description}</p>
                        </div>
                      );
                    })}
                </div>
              </div>
            )}

            {/* TAB 3: DEDICATED ACTIVITY LOGS - Clean timeline without redundant Leaderboard */}
            {hubTab === 'activity' && (
              <div className="glass-card p-6 sm:p-8 border-slate-800 rounded-3xl bg-slate-900/30 max-w-4xl mx-auto shadow-2xl">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6 border-b border-slate-800 pb-4">
                  <div>
                    <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-[10px] font-black uppercase tracking-wider mb-1.5">
                      <History className="w-3 h-3" /> Realtime Timeline
                    </div>
                    <h3 className="font-display font-black uppercase italic text-2xl flex items-center gap-2 text-white">
                      Recent Activity Logs
                    </h3>
                    <p className="text-xs text-slate-400 font-medium mt-0.5">
                      Track every puzzle solved, tournament game, quiz attempt, and XP earned in your account.
                    </p>
                  </div>
                  <span className="text-xs font-black text-slate-500 uppercase tracking-widest shrink-0 self-start sm:self-auto">
                    {recentActivities.length} {recentActivities.length === 1 ? 'Event' : 'Events'} Logged
                  </span>
                </div>

                <div className="space-y-3.5">
                  {recentActivities.length === 0 ? (
                    <div className="text-center py-16 px-4 rounded-2xl border border-dashed border-slate-800/80 bg-slate-950/30">
                      <div className="w-12 h-12 rounded-2xl bg-slate-800/60 border border-slate-700/60 flex items-center justify-center mx-auto text-2xl mb-3">
                        ♟️
                      </div>
                      <h4 className="text-sm font-bold text-slate-300 uppercase tracking-wider">No Activity Logged Yet</h4>
                      <p className="text-xs text-slate-500 max-w-xs mx-auto mt-1 mb-4">
                        Play tactical puzzles, take the daily quiz, or challenge animal bots to start logging your achievements!
                      </p>
                      <button
                        onClick={() => setHubTab('games')}
                        className="px-4 py-2 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/40 text-xs font-black uppercase tracking-wider transition-all cursor-pointer"
                      >
                        Explore Arena Games &rarr;
                      </button>
                    </div>
                  ) : (
                    recentActivities.map((log) => (
                      <div key={log.id} className="flex items-start justify-between p-4 rounded-2xl border border-slate-800/60 bg-slate-950/50 hover:bg-slate-900/60 transition-colors gap-4">
                        <div className="flex items-start gap-3.5 min-w-0">
                          <div className="w-9 h-9 rounded-xl bg-slate-800 border border-slate-700/80 flex items-center justify-center text-slate-300 shrink-0 mt-0.5">
                            <Clock className="w-4 h-4 text-slate-400" />
                          </div>
                          <div className="min-w-0">
                            <h4 className="text-sm font-black text-slate-200 truncate">{log.title}</h4>
                            <p className="text-xs text-slate-400 leading-relaxed font-medium mt-0.5">{log.description}</p>
                            <div className="text-[10px] text-slate-500 font-bold uppercase tracking-wider flex items-center gap-1.5 mt-1.5">
                              <span>{log.timestamp ? new Date((log.timestamp as any).toDate()).toLocaleString() : 'Just now'}</span>
                            </div>
                          </div>
                        </div>
                        {log.points > 0 && (
                          <span className="shrink-0 text-xs font-black bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 px-2.5 py-1 rounded-xl">
                            +{log.points} XP
                          </span>
                        )}
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}

            {/* TAB 4: OFFICIAL REWARD DISPATCH PROFILE & E-CREDENTIALS */}
            {hubTab === 'profile' && (
              <div className="space-y-12">
                {/* OFFICIAL REWARD DISPATCH PROFILE */}
                <div className="glass-card p-6 sm:p-8 border-slate-800 rounded-3xl bg-slate-900/20 space-y-6">
              <div>
                <h3 className="font-display font-black uppercase italic text-xl flex items-center gap-2 text-amber-400">
                  <Trophy className="w-5 h-5 animate-bounce text-amber-400" /> Reward Dispatch Address & Profile
                </h3>
                <p className="text-slate-400 text-xs font-semibold mt-1">
                  Ensure your formal name, contact phone number, and physical shipping address are kept up-to-date. This makes it effortless for our team to package and dispatch physical medals or trophies to your exact location!
                </p>
              </div>

              <form onSubmit={handleUpdateProfileDetails} className="grid md:grid-cols-12 gap-4 bg-slate-950/60 p-5 rounded-2xl border border-slate-850">
                {/* Formal Name */}
                <div className="md:col-span-4 space-y-1.5">
                  <label className="block text:[10px] font-black uppercase text-slate-500 tracking-wider">Formal Full Name</label>
                  <input 
                    type="text"
                    required
                    placeholder="e.g. Garry Kasparov"
                    value={fullNameInput}
                    onChange={(e) => setFullNameInput(e.target.value)}
                    className="w-full rounded-xl border border-slate-850 bg-slate-900 px-3 py-2.5 text-xs font-semibold text-white focus:outline-none focus:border-purple-500"
                  />
                </div>

                {/* Contact phone */}
                <div className="md:col-span-4 space-y-1.5">
                  <label className="block text:[10px] font-black uppercase text-slate-500 tracking-wider">Contact Phone Line</label>
                  <div className="flex gap-2">
                    <select
                      value={countryCodeInput}
                      onChange={(e) => setCountryCodeInput(e.target.value)}
                      className="rounded-xl border border-slate-850 bg-slate-900 px-2 py-2.5 text-xs font-semibold text-white focus:outline-none focus:border-purple-500 cursor-pointer"
                    >
                      <option value="+91">🇮🇳 +91</option>
                      <option value="+1">🇺🇸 +1</option>
                      <option value="+44">🇬🇧 +44</option>
                      <option value="+971">🇦🇪 +971</option>
                      <option value="+61">🇦🇺 +61</option>
                      <option value="+7">🇷🇺 +7</option>
                      <option value="+86">🇨🇳 +86</option>
                    </select>
                    <input 
                      type="tel"
                      required
                      placeholder="e.g. 9876543210"
                      value={phoneInput}
                      onChange={(e) => setPhoneInput(e.target.value.replace(/\D/g, ''))}
                      className="flex-1 rounded-xl border border-slate-850 bg-slate-900 px-3 py-2.5 text-xs font-semibold text-white focus:outline-none focus:border-purple-500"
                    />
                  </div>
                </div>

                {/* Shipping Location Address */}
                <div className="md:col-span-4 space-y-1.5">
                  <label className="block text-[10px] font-black uppercase text-slate-500 tracking-wider font-semibold">Physical Dispatch Address</label>
                  <input 
                    type="text"
                    required
                    placeholder="e.g. Flat/House, Layout, Landmark, City, Pincode"
                    value={shippingAddressInput}
                    onChange={(e) => setShippingAddressInput(e.target.value)}
                    className="w-full rounded-xl border border-slate-850 bg-slate-900 px-3 py-2.5 text-xs font-semibold text-white focus:outline-none focus:border-purple-500"
                  />
                </div>

                {/* Submit button */}
                <div className="md:col-span-12 flex justify-end pt-3 border-t border-slate-900/50">
                  <button
                    type="submit"
                    disabled={savingName}
                    className="w-full sm:w-auto bg-green-600 hover:bg-green-500 text-white font-black uppercase text-xs tracking-widest px-6 py-3 rounded-xl shadow-lg shadow-green-500/10 hover:brightness-110 cursor-pointer transition-all flex items-center justify-center gap-2 font-bold"
                  >
                    <Save className="w-4 h-4" />
                    {savingName ? 'SAVING...' : updatingSuccess ? 'PROFILE SAVED SUCCESSFULLY! ✓' : 'SAVE REWARD PROFILE'}
                  </button>
                </div>
              </form>
            </div>

            {/* E-Certificates Section - Moved to footer of play zone area */}
            <div className="glass-card p-8 border-slate-850 rounded-3xl bg-slate-900/10 space-y-6 mt-12">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 border-b border-slate-850 pb-6">
                <div>
                  <h3 className="font-display font-black uppercase italic text-xl flex items-center gap-2">
                    <Award className="w-5 h-5 text-amber-500 animate-pulse" /> E-Certificate Repository
                  </h3>
                  <p className="text-slate-500 text-xs font-semibold mt-1">
                    Manage and download your accredited competitive tournament credentials.
                  </p>
                </div>
              </div>

              {loadingCerts ? (
                <div className="text-center py-6 space-y-4">
                  <div className="w-6 h-6 border-2 border-amber-500 border-t-transparent rounded-full animate-spin mx-auto" />
                  <span className="text-xs font-black text-slate-600 uppercase tracking-widest block">Retrieving Secure Credentials...</span>
                </div>
              ) : certificates.length === 0 ? (
                <div className="text-center py-6 space-y-3">
                  <p className="text-xs font-black text-slate-600 uppercase tracking-widest">No E-Credentials issued yet</p>
                  <p className="text-xs text-slate-600 max-w-sm mx-auto font-medium">
                    Your dynamic tournament participation and achievement listings will automatically populate here.
                  </p>
                </div>
              ) : (
                <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {certificates.map((cert) => (
                    <div 
                      key={cert.certificateId} 
                      className="glass-card border border-slate-800/80 rounded-2xl bg-gradient-to-b from-slate-900/60 to-slate-950/60 p-5 relative overflow-hidden transition-all duration-300 hover:border-amber-500/20 shadow-lg"
                    >
                      {/* Mini ornamental layout design resembling parent landscape style */}
                      <div className="absolute inset-2.5 border border-slate-800/40 rounded-xl pointer-events-none" />
                      
                      <div className="relative z-10 space-y-4">
                        <div className="flex justify-between items-start">
                          <span className="text-[8px] bg-amber-500/15 border border-amber-500/30 font-black text-amber-400 px-2.5 py-0.5 rounded-full uppercase tracking-wider">
                            {cert.position.includes('Champion') ? '🥇 Champion' : cert.position.includes('Runner-Up') ? '🥈 Runner-Up' : 'Contended'}
                          </span>
                          <span className="text-[9px] font-mono font-bold text-slate-500">{cert.certificateId}</span>
                        </div>
                        
                        <div>
                          <h4 className="font-display font-black text-sm text-white leading-snug uppercase tracking-tight line-clamp-1">
                            {cert.tournamentTitle}
                          </h4>
                          <span className="text-[10px] text-slate-400 font-medium block mt-0.5">Recipient: <span className="font-bold text-amber-300">{cert.recipientName}</span></span>
                        </div>

                        <div className="flex justify-between items-center text-[10px] text-slate-500 border-t border-slate-900 pt-3">
                          <span className="font-semibold uppercase tracking-wider text-[9px]">Standing: {cert.position}</span>
                          <span className="font-bold">+{cert.score} XP</span>
                        </div>

                        {/* Interactive Buttons */}
                        <div className="grid grid-cols-2 gap-2 pt-1 border-t border-slate-900">
                          <button
                            type="button"
                            onClick={() => downloadCertificatePDF(cert, certConfig || {
                              header: 'CHESSMED GRAND ARENA',
                              subtitle: 'CERTIFICATE OF ACHIEVEMENT',
                              body1: 'This credential is officially conferred to certify that ChessMed Arena competitor',
                              body2: 'has successfully completed and participated with high competitive standing in',
                              signatureName: 'Nilesh',
                              signatureTitle: 'CEO & Founder, ChessMed Academy',
                              enabled: true
                            })}
                            className="bg-brand-accent hover:bg-brand-accent-hover text-white font-black uppercase text-[9px] tracking-widest py-2 rounded-lg flex items-center justify-center gap-1.5 shadow-md shadow-brand-accent/10 cursor-pointer transition-all hover:scale-[1.01]"
                          >
                            <Download className="w-3 h-3" /> Download PDF
                          </button>
                          
                          <button
                            type="button"
                            onClick={() => {
                              const verifyUrl = `${publicOrigin()}/play-zone/verify?id=${cert.certificateId}`;
                              navigator.clipboard.writeText(verifyUrl);
                              alert(`Registry Link copied to clipboard:\n${verifyUrl}`);
                            }}
                            className="bg-slate-900 border border-slate-850 hover:bg-slate-800 text-slate-300 font-extrabold uppercase text-[9px] tracking-wider py-2 rounded-lg flex items-center justify-center gap-1 cursor-pointer transition-all"
                          >
                            Share Link
                          </button>
                        </div>
                        
                        {/* Option to view details */}
                        <Link 
                          to={`/play-zone/verify?id=${cert.certificateId}`}
                          className="block text-center text-[8px] font-black uppercase text-slate-600 hover:text-slate-400 tracking-widest transition-all mt-1"
                        >
                          Verify official standing →
                        </Link>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

          </div>
        )}

      </div>

      <PlayAuthModal 
        isOpen={authModalOpen} 
        onClose={() => setAuthModalOpen(false)} 
      />

      {/* Mandatory Contact Details Collection Modal */}
      <AnimatePresence>
        {user && userProfile && !userProfile.phone && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-950/95 backdrop-blur-md">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 30 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              className="relative w-full max-w-md rounded-3xl border border-slate-800 bg-slate-900 p-8 shadow-2xl shadow-green-500/5 text-center overflow-hidden"
            >
              <div className="mx-auto h-14 w-14 bg-gradient-to-tr from-green-500 to-emerald-400 rounded-2xl flex items-center justify-center text-slate-950 mb-6 shadow-md shadow-green-500/10">
                <Phone className="h-7 w-7 text-green-950" />
              </div>

              <h3 className="text-2xl font-display font-black uppercase text-white tracking-tight italic">
                ♟️ Profile Setup Required
              </h3>
              <p className="text-slate-400 text-[10px] font-black uppercase tracking-widest mt-1 text-green-400">
                Contact Number Verification
              </p>

              <p className="text-slate-350 text-xs mt-4 leading-relaxed font-semibold">
                To participate in the rewards arena, secure your eligibility, and allow ChessMed Academy to contact you for medal/trophy deliveries, a mobile number is mandatory.
              </p>

              <form onSubmit={handleModalPhoneSubmit} className="mt-6 space-y-4 text-left">
                <div className="space-y-1.5">
                  <label className="block text-[10px] font-black uppercase text-slate-500 tracking-wider">
                    Country Code & Contact Mobile Number
                  </label>
                  <div className="flex gap-2">
                    <select
                      value={modalCountryCode}
                      onChange={(e) => {
                        setModalCountryCode(e.target.value);
                        if (e.target.value === '+91') {
                          setModalPhone(prev => prev.replace(/\D/g, '').slice(0, 10));
                        }
                      }}
                      className="rounded-xl border border-slate-800 bg-slate-950 px-3 py-3 text-xs font-semibold text-white focus:outline-none focus:border-green-500 cursor-pointer"
                    >
                      <option value="+91">🇮🇳 +91</option>
                      <option value="+1">🇺🇸 +1</option>
                      <option value="+44">🇬🇧 +44</option>
                      <option value="+971">🇦🇪 +971</option>
                      <option value="+61">🇦🇺 +61</option>
                      <option value="+7">🇷🇺 +7</option>
                      <option value="+86">🇨🇳 +86</option>
                    </select>
                    <input 
                      type="tel"
                      required
                      placeholder="e.g. 9876543210"
                      value={modalPhone}
                      onChange={(e) => {
                        const cleaned = e.target.value.replace(/\D/g, '');
                        if (modalCountryCode === '+91') {
                          setModalPhone(cleaned.slice(0, 10));
                        } else {
                          setModalPhone(cleaned);
                        }
                      }}
                      className="flex-1 rounded-xl border border-slate-800 bg-slate-950 px-4 py-3 text-xs font-semibold text-white focus:outline-none focus:border-green-500"
                    />
                  </div>
                </div>

                {phoneError && (
                  <p className="text-red-400 text-[10px] font-black uppercase tracking-wider text-center pt-1 backdrop-blur-sm">
                    ⚠️ {phoneError}
                  </p>
                )}

                <div className="pt-2">
                  <button
                    type="submit"
                    disabled={submittingPhone}
                    className="w-full bg-green-600 hover:bg-green-500 text-white font-black uppercase text-xs tracking-widest py-3.5 rounded-xl transition-all shadow-lg shadow-green-500/10 cursor-pointer flex items-center justify-center gap-2 font-bold"
                  >
                    {submittingPhone ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" /> SAVING DETAILS...
                      </>
                    ) : (
                      'COMPLETE & ENTER ARENA'
                    )}
                  </button>
                </div>
              </form>

              <div className="mt-6 pt-4 border-t border-slate-800/60 font-medium">
                <button
                  type="button"
                  onClick={logout}
                  className="text-[10px] font-black uppercase tracking-widest text-slate-500 hover:text-red-400 transition-colors inline-flex items-center gap-1 cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" /> Sign Out from Account
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Prizes & Rewards Informative Popup Modal */}
      <AnimatePresence>
        {prizesModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            {/* Backdrop */}
            <div 
              className="absolute inset-0 bg-slate-950/80 backdrop-blur-md cursor-pointer" 
              onClick={() => setPrizesModalOpen(false)}
            />

            {/* Modal Box */}
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="relative w-full max-w-lg overflow-y-auto max-h-[90vh] rounded-3xl border border-slate-800 bg-slate-900/90 p-8 shadow-2xl shadow-amber-500/5 z-10"
            >
              {/* Close Button */}
              <button
                type="button"
                onClick={() => setPrizesModalOpen(false)}
                className="absolute top-4 right-4 p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800/50 hover:scale-105 transition-all z-30"
                aria-label="Close prizes modal"
              >
                <X className="h-5 w-5" />
              </button>

              {/* Decorative Glows */}
              <div className="absolute -right-20 -top-20 h-40 w-40 rounded-full bg-amber-500/10 blur-3xl" />
              <div className="absolute -left-20 -bottom-20 h-40 w-40 rounded-full bg-blue-500/10 blur-3xl" />

              {/* Icon & Title */}
              <div className="text-center mb-6 relative z-10">
                <div className="mx-auto h-14 w-14 bg-gradient-to-tr from-amber-500 to-yellow-400 rounded-2xl flex items-center justify-center text-slate-950 mb-4 shadow-lg shadow-amber-500/20">
                  <Trophy className="h-8 w-8 font-black" />
                </div>
                <h3 className="text-3xl font-display font-black uppercase text-white tracking-tight italic">
                  🏆 ChessMed <span className="text-amber-400">Prizes</span>
                </h3>
                <p className="text-slate-400 text-[10px] font-bold uppercase tracking-widest mt-1">
                  Physical Milestones & Rewards
                </p>
              </div>

              {/* Body Content */}
              <div className="space-y-6 relative z-10">
                <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-center">
                  <div className="text-[10px] font-black uppercase tracking-widest text-amber-400 mb-1">🎁 Starting Balance</div>
                  <div className="text-xl font-display font-black text-white italic">Every Player Starts With 3,000 XP!</div>
                  <p className="text-slate-350 text-xs mt-1">
                    Pay entry fees as XP points to play arena games. Correct answers reward you with more XP, while mistakes deduct XP. Physical and masterclass prizes unlock after each 25,000 XP!
                  </p>
                </div>

                {/* Progress bar (if user logged in) */}
                {user && userProfile && (() => {
                  const currentPts = userProfile.points || 0;
                  const nextTarget = Math.max(25000, Math.ceil((currentPts + 1) / 25000) * 25000);
                  const prevMilestone = nextTarget - 25000;
                  const progressPct = Math.min(100, Math.max(0, ((currentPts - prevMilestone) / 25000) * 100));

                  return (
                    <div className="bg-slate-950/90 rounded-2xl border-2 border-amber-500/30 p-5 shadow-[0_0_20px_rgba(245,158,11,0.1)]">
                      <div className="flex justify-between items-center mb-2">
                        <span className="text-[10px] font-black text-amber-400 uppercase tracking-widest flex items-center gap-1.5 animate-pulse">
                          <span className="w-2 h-2 rounded-full bg-amber-500" />
                          Live XP Tracking:
                        </span>
                        <span className="text-sm font-black text-white bg-slate-800 px-2.5 py-0.5 rounded-full border border-slate-705">
                          {currentPts} <span className="text-[10px] text-green-400 font-extrabold uppercase ml-0.5">/ {nextTarget} XP</span>
                        </span>
                      </div>
                      {/* Progress slider */}
                      <div className="w-full bg-slate-900 h-3.5 rounded-full overflow-hidden relative border border-slate-800 p-[2px]">
                        <div 
                          className="h-full bg-gradient-to-r from-yellow-500 via-amber-500 to-yellow-400 rounded-full transition-all duration-500 shadow-[0_0_8px_rgba(245,158,11,0.5)]"
                          style={{ width: `${progressPct}%` }}
                        />
                      </div>
                      <div className="flex justify-between text-[9px] font-black text-slate-400 mt-2 uppercase tracking-wide">
                        <span>Tier Milestone ({prevMilestone}k)</span>
                        <span className="text-amber-400 font-black">Next Milestone: {nextTarget.toLocaleString()} XP</span>
                      </div>
                    </div>
                  );
                })()}

                {/* Prize Tier 1: 25,000 XP */}
                <div className="p-5 rounded-2xl border-2 border-yellow-500/30 bg-gradient-to-r from-slate-950 via-yellow-950/5 to-slate-950 shadow-[0_4px_30px_rgba(234,179,8,0.05)] hover:border-yellow-500/60 transition-all duration-300 flex items-start gap-4 transform hover:-translate-y-0.5 group">
                  <div className="p-3.5 rounded-xl bg-yellow-500/10 border-2 border-yellow-500/30 text-yellow-400 shrink-0 transform group-hover:rotate-12 transition-transform shadow-[0_0_15px_rgba(234,179,8,0.1)]">
                    <Award className="w-7 h-7" />
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[9px] font-black text-slate-950 bg-gradient-to-r from-yellow-500 to-amber-400 uppercase tracking-widest px-2.5 py-0.5 rounded-md shadow-sm">
                        🎖️ TIER 1 REWARD (25,000 XP)
                      </span>
                      <span className="text-yellow-400 text-[10px] font-black uppercase tracking-wide">
                        Decided by Admin
                      </span>
                    </div>
                    <h4 className="text-lg font-black text-white mt-1.5 flex items-center gap-1.5">
                      🥇 Physical Engraved Gold Medal & Academy Honors
                    </h4>
                    <p className="text-xs text-slate-300 leading-relaxed mt-1 font-medium">
                      Win a shiny, premium double-sided custom physical Gold Medal beautifully engraved with your personal ChessMed achievements and title!
                    </p>
                  </div>
                </div>

                {/* Prize Tier 2: 50,000 XP */}
                <div className="p-5 rounded-2xl border-2 border-amber-500/50 bg-gradient-to-r from-slate-950 via-amber-950/10 to-slate-950 shadow-[0_4px_30px_rgba(245,158,11,0.08)] hover:border-amber-500/80 transition-all duration-300 flex items-start gap-4 transform hover:-translate-y-0.5 group">
                  <div className="p-3.5 rounded-xl bg-amber-500/20 border-2 border-amber-500/40 text-amber-400 shrink-0 transform group-hover:scale-110 transition-transform animate-pulse shadow-[0_0_20px_rgba(245,158,11,0.25)]">
                    <Trophy className="w-7 h-7" />
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[9px] font-black text-slate-950 bg-gradient-to-r from-amber-500 to-yellow-400 uppercase tracking-widest px-2.5 py-0.5 rounded-md shadow-sm">
                        👑 TIER 2 REWARD (50,000 XP)
                      </span>
                      <span className="text-amber-400 text-[10px] font-black uppercase tracking-wide">
                        Decided by Admin
                      </span>
                    </div>
                    <h4 className="text-lg font-black text-white mt-1.5 flex items-center gap-1.5">
                      🏆 Custom Marble & Wood Classic Trophy
                    </h4>
                    <p className="text-xs text-slate-300 leading-relaxed mt-1 font-medium">
                      Receive an official heavy-duty Marble-and-wood core classic Trophy, custom engraved with your name and FIDE trainer commendations!
                    </p>
                  </div>
                </div>

                {/* 75,000 XP & 100,000 XP Milestones - Prizes Decided Later */}
                <div className="p-5 rounded-2xl border-2 border-slate-800 bg-gradient-to-r from-slate-950 via-slate-900 to-slate-950 shadow-md flex items-start gap-4">
                  <div className="p-3.5 rounded-xl bg-slate-800/60 border border-slate-700 text-amber-400 shrink-0">
                    <Crown className="w-7 h-7" />
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[9px] font-black text-amber-400 bg-amber-500/10 border border-amber-500/30 uppercase tracking-widest px-2.5 py-0.5 rounded-md shadow-sm">
                        ✨ 75,000 XP & 100,000 XP MILESTONES
                      </span>
                      <span className="text-slate-400 text-[10px] font-bold uppercase tracking-wide">
                        To Be Decided
                      </span>
                    </div>
                    <h4 className="text-base sm:text-lg font-black text-white mt-1.5">
                      Prizes To Be Decided by Admin
                    </h4>
                    <p className="text-xs text-slate-400 leading-relaxed mt-1 font-medium">
                      Prizes for reaching 75,000 XP and 100,000 XP will be decided and announced later by the ChessMed Admin team. Keep playing games, climbing the leaderboard, and leveling up your XP!
                    </p>
                  </div>
                </div>

                {/* Ongoing 25K Milestones Note */}
                <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 text-center">
                  <span className="text-xs font-black text-slate-300 uppercase tracking-wider block">
                    ✨ Continuous Rewards After Each 25,000 XP!
                  </span>
                  <p className="text-slate-400 text-[11px] mt-1 font-medium">
                    Every additional 25,000 XP reached unlocks the next prestigious Academy Milestone. All prizes are decided, curated, and directly awarded by the ChessMed Admin team!
                  </p>
                </div>
              </div>

              {/* Bottom Actions */}
              <div className="mt-6 pt-4 border-t border-slate-800 flex justify-center relative z-10">
                <button
                  type="button"
                  onClick={() => setPrizesModalOpen(false)}
                  className="bg-amber-500 hover:bg-amber-400 text-slate-950 font-black uppercase text-xs tracking-widest px-8 py-3.5 rounded-xl transition-all cursor-pointer w-full text-center"
                >
                  Got It, Let's Earn XP!
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* XP Top Up Modal (₹199 for 3K XP & ₹499 for 10K XP) */}
      <XpTopUpModal
        isOpen={xpTopUpModalOpen}
        onClose={() => setXpTopUpModalOpen(false)}
        user={user}
        userProfile={userProfile}
        refreshProfile={refreshProfile}
      />

      {/* Game Entry Fee Confirmation Prompt Modal */}
      <GameEntryConfirmationModal
        isOpen={Boolean(confirmFeeConfig)}
        onClose={() => {
          setConfirmFeeConfig(null);
          setTargetNavigationPath(null);
        }}
        config={confirmFeeConfig}
        onConfirm={() => {
          const path = targetNavigationPath;
          const gameId = confirmFeeConfig?.gameId;
          setConfirmFeeConfig(null);
          setTargetNavigationPath(null);
          if (path) {
            if (gameId === 'storm') {
              try { sessionStorage.setItem('chessmed_storm_ticket_paid', 'true'); } catch {}
            } else if (gameId === 'puzzles') {
              try { sessionStorage.setItem('chessmed_puzzles_ticket_paid', 'true'); } catch {}
            } else if (gameId === 'trivia') {
              try { sessionStorage.setItem('chessmed_trivia_ticket_paid', 'true'); } catch {}
            }
            navigate(path, { state: { feePaid: true, paidAt: Date.now() } });
          }
        }}
      />
    </div>
  );
}
