import React, { useState, useEffect, useRef, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';
import { usePlayAuth } from '../../context/PlayAuthContext';
import SEO from '../../components/SEO';
import { 
  getGlobalRatingLeaderboard, 
  getDailyXpLeaderboard,
  getStreakLeaderboard,
  getIstTodayStr
} from '../../lib/chessFirebase';
import { TitleBadge } from '../../components/TitleBadge';
import { UserProfile } from '../../types/chessPlay';
import { 
  ArrowLeft, 
  Trophy, 
  Flame, 
  Sparkles, 
  Loader2,
  Medal,
  Tag,
  Clock,
  Zap,
  Globe,
  Users,
  Search,
  Mail,
  Copy,
  Check
} from 'lucide-react';

export default function LeaderboardSection() {
  const { user } = usePlayAuth();
  // Only the admin may see players' contact details on the leaderboard
  const isAdmin = (user?.email?.toLowerCase() === 'ganeshtated431@gmail.com');
  const [boardPlayers, setBoardPlayers] = useState<UserProfile[]>([]);
  const [activeTab, setActiveTab] = useState<'global' | 'daily' | 'streak'>('global');
  const [loading, setLoading] = useState(true);
  const [timeLeft, setTimeLeft] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [displayCount, setDisplayCount] = useState(50);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  
  // Cache to avoid refetching on rapid tab switches
  const tabCacheRef = useRef<Partial<Record<'global' | 'daily' | 'streak', UserProfile[]>>>({});
  const lastDateKeyRef = useRef<string>(getIstTodayStr());

  const handleCopyWinner = (player: UserProfile, rank: number) => {
    const prize = rank === 1 ? 'Daily Champion badge' : 'Top 5 finish';
    const text = `Winner: ${player.fullName || player.username}\nRank: #${rank}\nPrize: ${prize}\nEmail: ${player.email || 'N/A'}\nPhone: ${player.phone ? `${player.countryCode || ''}${player.phone}` : 'N/A'}\nAddress: ${player.shippingAddress || 'N/A'}\nToday's XP: ${player.dailyXpEarned || 0} XP`;
    navigator.clipboard.writeText(text);
    setCopiedId(player.uid);
    setTimeout(() => setCopiedId(null), 2500);
  };

  // Daily reset countdown to midnight IST (12:00 AM Indian Standard Time, UTC +5:30)
  useEffect(() => {
    const updateCountdown = () => {
      try {
        const now = new Date();
        const istFormatter = new Intl.DateTimeFormat('en-US', {
          timeZone: 'Asia/Kolkata',
          hour12: false,
          hour: 'numeric',
          minute: 'numeric',
          second: 'numeric'
        });
        const parts = istFormatter.formatToParts(now);
        const h = parseInt(parts.find(p => p.type === 'hour')?.value || '0', 10);
        const m = parseInt(parts.find(p => p.type === 'minute')?.value || '0', 10);
        const s = parseInt(parts.find(p => p.type === 'second')?.value || '0', 10);
        const secondsPassed = h * 3600 + m * 60 + s;
        const diffSeconds = Math.max(0, 86400 - secondsPassed);

        const hours = Math.floor(diffSeconds / 3600);
        const minutes = Math.floor((diffSeconds % 3600) / 60);
        const seconds = diffSeconds % 60;
        setTimeLeft(`${hours}h ${minutes}m ${seconds}s`);
      } catch {
        const now = new Date();
        const istMs = now.getTime() + (5.5 * 3600 * 1000);
        const diffMs = 86400000 - (istMs % 86400000);
        const hours = Math.floor(diffMs / 3600000);
        const minutes = Math.floor((diffMs % 3600000) / 60000);
        const seconds = Math.floor((diffMs % 60000) / 1000);
        setTimeLeft(`${hours}h ${minutes}m ${seconds}s`);
      }
    };

    updateCountdown();
    const timer = setInterval(updateCountdown, 1000);
    return () => clearInterval(timer);
  }, []);

  // Fetch rankings whenever the active tab changes
  useEffect(() => {
    const todayStr = getIstTodayStr();
    if (lastDateKeyRef.current !== todayStr) {
      // Midnight reset triggered - purge cached daily standings
      delete tabCacheRef.current['daily'];
      lastDateKeyRef.current = todayStr;
    }

    const cached = tabCacheRef.current[activeTab];
    if (cached) {
      setBoardPlayers(cached);
      setLoading(false);
      return;
    }

    const fetchLeaderboard = async () => {
      setLoading(true);
      try {
        let list: UserProfile[] = [];
        if (activeTab === 'daily') {
          list = await getDailyXpLeaderboard();
        } else if (activeTab === 'streak') {
          list = await getStreakLeaderboard();
        } else {
          list = await getGlobalRatingLeaderboard();
        }
        const finalPlayers = list && list.length > 0 ? list : [];
        setBoardPlayers(finalPlayers);
        tabCacheRef.current[activeTab] = finalPlayers;
      } catch (e) {
        console.error("Leaderboard fetch error:", e);
      } finally {
        setLoading(false);
      }
    };

    fetchLeaderboard();
  }, [activeTab]);

  // Strict XP Metric logic across categories (No ELO)
  const getPlayerXp = (player: UserProfile): number => {
    if (activeTab === 'daily') {
      return player.dailyXpEarned || 0;
    }
    if (activeTab === 'streak') {
      return player.streak || 0;
    }
    // Global
    return player.points || 0;
  };

  const getMetricLabel = () => {
    if (activeTab === 'daily') return "Today's XP";
    if (activeTab === 'streak') return 'Current Streak';
    return "Total XP";
  };

  // Filtered by search
  const filteredList = useMemo(() => {
    if (!searchQuery.trim()) return boardPlayers;
    const q = searchQuery.toLowerCase().trim();
    return boardPlayers.filter(p => 
      (p.fullName && p.fullName.toLowerCase().includes(q)) ||
      (p.username && p.username.toLowerCase().includes(q)) ||
      (p.email && p.email.toLowerCase().includes(q))
    );
  }, [boardPlayers, searchQuery]);

  const processedList = filteredList;
  const topThree = processedList.slice(0, 3);
  const reorderedTopThree = useMemo(() => {
    if (topThree.length === 3) {
      return [topThree[1], topThree[0], topThree[2]]; // Silver, Gold, Bronze
    }
    return topThree;
  }, [topThree]);

  const remainingPlayers = processedList.slice(topThree.length);

  // Check if current user is in the list
  const currentUserIndex = boardPlayers.findIndex(p => p.uid === user?.uid);
  const currentUserRank = currentUserIndex !== -1 ? currentUserIndex + 1 : null;
  const currentUserObj = currentUserIndex !== -1 ? boardPlayers[currentUserIndex] : null;

  return (
    <div className="min-h-screen bg-slate-950 text-white pt-24 pb-24 relative overflow-hidden">
      <SEO
        title="ChessMed XP Leaderboards | Global & Daily Challenge"
        description="Check your live XP rankings on ChessMed. Compete in Global and Daily Challenge leaderboards to rank among all registered chess players and earn the Daily Champion badge."
        keywords="chess leaderboard, global chess rank, daily challenge xp, chess titles, daily champion, registered users xp"
        canonical="/play-zone/leaderboard"
      />

      {/* Decorative ambient blur */}
      <div className="absolute top-[8%] left-[-10%] w-[500px] h-[500px] bg-amber-500/5 rounded-full blur-[140px] pointer-events-none" />
      <div className="absolute top-[30%] right-[-10%] w-[450px] h-[450px] bg-blue-500/5 rounded-full blur-[140px] pointer-events-none" />

      <div className="max-w-5xl mx-auto px-4 sm:px-6 relative z-10">
        
        {/* Navigation */}
        <Link 
          to="/play-zone"
          className="inline-flex items-center gap-2 text-xs font-black uppercase text-slate-500 hover:text-white tracking-widest mb-6 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" /> Back to play zone
        </Link>

        {/* Clean Header */}
        <div className="text-center space-y-3 mb-8">
          <div className="inline-flex items-center gap-2 px-3 py-1 bg-amber-500/10 border border-amber-500/20 text-amber-400 rounded-full text-[10px] font-black uppercase tracking-widest">
            <Trophy className="w-3.5 h-3.5" /> XP Standings
          </div>
          <h1 className="text-3xl sm:text-5xl font-display font-black tracking-tight italic uppercase">
            CHESSMED <span className="text-amber-400 italic">LEADERBOARDS</span>
          </h1>
          <p className="text-slate-400 max-w-lg mx-auto text-xs sm:text-sm font-medium leading-relaxed">
            Players are ranked strictly by XP earned through games, daily puzzles, and arena challenges.
          </p>
        </div>

        {/* 2 Simple Categories: Global Leaderboard & Daily Challenge */}
        <div className="flex justify-center mb-8">
          <div className="grid grid-cols-3 bg-slate-900 border border-slate-800 p-1.5 rounded-2xl max-w-lg w-full shadow-xl">
            <button
              onClick={() => setActiveTab('global')}
              className={`py-3 px-3 rounded-xl text-xs font-black uppercase tracking-wider transition-all cursor-pointer flex items-center justify-center gap-2 ${
                activeTab === 'global' 
                  ? 'bg-gradient-to-r from-emerald-500 to-green-400 text-slate-950 font-black shadow-lg shadow-emerald-500/20 scale-[1.02]' 
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Globe className="w-4 h-4 shrink-0" />
              <span className="truncate">Global Leaderboard</span>
            </button>

            <button
              onClick={() => setActiveTab('daily')}
              className={`py-3 px-3 rounded-xl text-xs font-black uppercase tracking-wider transition-all cursor-pointer flex items-center justify-center gap-2 ${
                activeTab === 'daily' 
                  ? 'bg-gradient-to-r from-amber-500 to-yellow-400 text-slate-950 font-black shadow-lg shadow-amber-500/20 scale-[1.02]' 
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Zap className="w-4 h-4 shrink-0" />
              <span className="truncate">Daily Challenge</span>
            </button>

            <button
              onClick={() => setActiveTab('streak')}
              className={`py-3 px-3 rounded-xl text-xs font-black uppercase tracking-wider transition-all cursor-pointer flex items-center justify-center gap-2 ${
                activeTab === 'streak'
                  ? 'bg-gradient-to-r from-orange-500 to-red-500 text-white font-black shadow-lg shadow-orange-500/20 scale-[1.02]'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Flame className="w-4 h-4 shrink-0" />
              <span className="truncate">Streaks</span>
            </button>
          </div>
        </div>

        {/* Category Description Banner */}
        <AnimatePresence mode="wait">
          {activeTab === 'daily' ? (
            <motion.div 
              key="daily-banner"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="mb-8 p-6 rounded-3xl border-2 border-amber-500/40 bg-gradient-to-r from-slate-900 via-amber-950/20 to-slate-900 shadow-2xl relative overflow-hidden"
            >
              <div className="flex flex-col md:flex-row items-center justify-between gap-6">
                <div className="space-y-2 text-center md:text-left">
                  <div className="flex flex-wrap items-center justify-center md:justify-start gap-2">
                    <span className="inline-flex items-center gap-1 text-[11px] font-black uppercase tracking-wider bg-amber-500 text-slate-950 px-2.5 py-0.5 rounded-full">
                      <Medal className="w-3.5 h-3.5" /> Daily Challenge
                    </span>
                    <span className="inline-flex items-center gap-1 text-[11px] font-black uppercase tracking-wider bg-slate-800 text-amber-400 border border-amber-500/30 px-2.5 py-0.5 rounded-full font-mono">
                      <Clock className="w-3.5 h-3.5" /> Resets in: {timeLeft}
                    </span>
                  </div>
                  <h3 className="text-xl md:text-2xl font-display font-black text-white uppercase italic tracking-tight">
                    Daily Challenge: Become the Daily Champion!
                  </h3>
                  <p className="text-slate-350 text-xs font-medium max-w-xl leading-relaxed">
                    Earn the most XP today by playing animal bots, solving tactical puzzles, and completing quizzes. #1 earns the Daily Champion badge.
                  </p>
                </div>

                {/* Prize Badges */}
                <div className="flex items-center gap-3 shrink-0">
                  <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-center min-w-[120px]">
                    <div className="text-2xl mb-1">🥇</div>
                    <div className="text-[10px] font-black uppercase text-amber-400 tracking-wider">Rank #1</div>
                    <div className="text-xs font-black text-white uppercase mt-0.5">Champion badge</div>
                    <div className="text-[9px] text-slate-400 font-semibold">Shown on your profile</div>
                  </div>

                  <div className="p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-center min-w-[130px]">
                    <div className="text-2xl mb-1">🔥</div>
                    <div className="text-[10px] font-black uppercase text-emerald-400 tracking-wider">Every day</div>
                    <div className="text-xs font-black text-white uppercase mt-0.5">New race</div>
                    <div className="text-[9px] text-emerald-300 font-mono font-bold">Resets at midnight IST</div>
                  </div>
                </div>
              </div>

              {currentUserRank && (currentUserObj?.dailyXpEarned || 0) > 0 && (
                <div className="mt-4 pt-4 border-t border-amber-500/20 flex flex-col sm:flex-row items-center justify-between text-xs gap-2">
                  <span className="text-amber-300 font-bold flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-amber-400" />
                    You are currently <strong>Rank #{currentUserRank}</strong> with <strong>{currentUserObj?.dailyXpEarned || 0} XP</strong> today!
                  </span>
                  <span className="text-[10px] font-mono text-slate-400 font-bold uppercase">
                    {currentUserRank === 1 ? '🥇 On track for the Champion badge!' : currentUserRank <= 5 ? '🔥 So close! Keep earning XP!' : 'Play games to climb the board!'}
                  </span>
                </div>
              )}
            </motion.div>
          ) : (
            <motion.div 
              key="global-banner"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="mb-8 p-6 rounded-3xl border-2 border-emerald-500/40 bg-gradient-to-r from-slate-900 via-emerald-950/20 to-slate-900 shadow-2xl relative overflow-hidden"
            >
              <div className="flex flex-col md:flex-row items-center justify-between gap-6">
                <div className="space-y-2 text-center md:text-left">
                  <div className="flex items-center justify-center md:justify-start gap-2">
                    <span className="inline-flex items-center gap-1 text-[11px] font-black uppercase tracking-wider bg-emerald-500 text-slate-950 px-2.5 py-0.5 rounded-full">
                      <Globe className="w-3.5 h-3.5" /> Global XP Leaderboard
                    </span>
                    <span className="text-[11px] font-black uppercase text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2.5 py-0.5 rounded-full">
                      All-Time Total XP
                    </span>
                  </div>
                  <h3 className="text-xl md:text-2xl font-display font-black text-white uppercase italic tracking-tight">
                    All-Time Global XP Standings
                  </h3>
                  <p className="text-slate-350 text-xs font-medium max-w-xl leading-relaxed">
                    Total lifetime XP accumulated by registered players and competitors on ChessMed. All registered users are ranked strictly according to their XP points!
                  </p>
                </div>
                <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-center shrink-0 min-w-[140px]">
                  <div className="text-2xl mb-1">👑</div>
                  <div className="text-[10px] font-black uppercase text-emerald-400 tracking-wider">All-Time XP</div>
                  <div className="text-xs font-black text-white uppercase mt-0.5">Global Ranking</div>
                  <div className="text-[9px] text-slate-400 font-semibold">Lifetime Points</div>
                </div>
              </div>

              {currentUserRank && (
                <div className="mt-4 pt-4 border-t border-emerald-500/20 flex flex-col sm:flex-row items-center justify-between text-xs gap-2">
                  <span className="text-emerald-300 font-bold flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-emerald-400" />
                    You are currently <strong>Rank #{currentUserRank}</strong> with <strong>{(currentUserObj?.points || 0).toLocaleString()} XP</strong>!
                  </span>
                  <span className="text-[10px] font-mono text-slate-400 font-bold uppercase">
                    Keep playing to climb higher!
                  </span>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Clean Search Box & Registered Players Stats */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 mb-6">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-slate-900 border border-slate-800 text-xs font-black uppercase text-slate-300">
              <Users className="w-3.5 h-3.5 text-amber-500" />
              {activeTab === 'daily' ? (
                <span>Daily Challenge Winners (<strong>{boardPlayers.length}</strong>) • Ranked by Today's XP</span>
              ) : (
                <span>All <strong>{boardPlayers.length}</strong> Registered Players Ranked by XP</span>
              )}
            </span>
          </div>
          {activeTab === 'global' && (
            <div className="relative w-full sm:w-80">
              <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" />
              <input
                type="text"
                placeholder={`Search among all ${boardPlayers.length} players...`}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-4 py-2 bg-slate-900 border border-slate-800 rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:border-amber-500/50"
              />
            </div>
          )}
        </div>

        {loading ? (
          <div className="py-24 text-center space-y-4">
            <Loader2 className="w-10 h-10 animate-spin text-amber-500 mx-auto" />
            <p className="text-xs uppercase font-black text-slate-500 tracking-wider">Loading Ranks...</p>
          </div>
        ) : (
          <>
            {/* Daily Challenge Reset Banner when 0 players have claimed XP yet today */}
            {activeTab === 'daily' && processedList.length === 0 && !searchQuery.trim() && (
              <div className="mb-12 p-8 sm:p-12 rounded-3xl border-2 border-amber-500/40 bg-gradient-to-b from-slate-900/90 via-slate-900/60 to-slate-950 text-center max-w-2xl mx-auto shadow-2xl relative overflow-hidden">
                <div className="w-16 h-16 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center mx-auto text-3xl mb-4">
                  🌅
                </div>
                <h3 className="text-xl sm:text-2xl font-display font-black text-white uppercase italic tracking-tight">
                  Today's Daily Challenge Is Live & Fresh!
                </h3>
                <p className="text-slate-300 text-xs sm:text-sm font-medium leading-relaxed max-w-lg mx-auto mt-2">
                  The Daily XP challenge resets every midnight at <strong>12:00 AM IST</strong>. All scores are fresh for today — no player has claimed daily XP yet today!
                </p>
                <div className="mt-5 p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-300 font-bold max-w-md mx-auto flex items-center justify-center gap-2">
                  <Medal className="w-4 h-4 text-amber-400 shrink-0" />
                  <span>The first player to solve tactical puzzles or complete quizzes today will immediately hold <strong>Rank #1</strong> and race for the Daily Champion badge!</span>
                </div>
                <div className="mt-6 flex flex-wrap justify-center gap-3">
                  <Link
                    to="/play-zone/tactics"
                    className="px-6 py-3 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-400 text-slate-950 font-black text-xs uppercase tracking-wider hover:brightness-110 shadow-lg shadow-amber-500/20 transition-all inline-flex items-center gap-2"
                  >
                    <Zap className="w-4 h-4" /> Solve Daily Puzzles &rarr;
                  </Link>
                  <Link
                    to="/play-zone/bots"
                    className="px-6 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-black text-xs uppercase tracking-wider border border-slate-700 transition-all"
                  >
                    Play Animal Bots
                  </Link>
                </div>
              </div>
            )}

            {/* Podiums (Top 3 Users) */}
            {topThree.length > 0 && !searchQuery.trim() && (
              <div className={`grid gap-6 max-w-4xl mx-auto items-end mb-12 ${
                topThree.length === 1 ? 'max-w-md grid-cols-1' : topThree.length === 2 ? 'max-w-2xl grid-cols-1 sm:grid-cols-2' : 'md:grid-cols-3'
              }`}>
                {reorderedTopThree.map((player) => {
                  const rawIdx = processedList.findIndex(p => p.uid === player.uid);
                  const rank = rawIdx + 1;
                  const isCurrentUser = player.uid === user?.uid;

                  let podiumStyle = '';
                  let badgeColor = '';
                  let shadowColor = '';
                  let prizeTag = null;

                  if (rank === 1) {
                    podiumStyle = 'border-amber-500/40 bg-gradient-to-tr from-slate-900 via-slate-900 to-amber-950/30 md:scale-105 md:-translate-y-4';
                    badgeColor = 'bg-amber-400 text-slate-950';
                    shadowColor = 'shadow-amber-500/10';
                    if (activeTab === 'daily') {
                      prizeTag = (
                        <span className="inline-flex items-center gap-1 text-[10px] font-black uppercase tracking-wider bg-amber-400 text-slate-950 px-2.5 py-1 rounded-full shadow-md mt-2">
                          <Medal className="w-3.5 h-3.5" /> Champion badge
                        </span>
                      );
                    }
                  } else if (rank === 2) {
                    podiumStyle = 'border-slate-700/60 bg-gradient-to-tr from-slate-900 via-slate-900 to-slate-800/20';
                    badgeColor = 'bg-slate-300 text-slate-950';
                    shadowColor = 'shadow-slate-500/5';
                    if (activeTab === 'daily') {
                      prizeTag = null; // Daily Champion badge goes to #1 only
                    }
                  } else {
                    podiumStyle = 'border-amber-900/40 bg-gradient-to-tr from-slate-900 via-slate-900 to-amber-900/10';
                    badgeColor = 'bg-amber-700 text-white';
                    shadowColor = 'shadow-amber-700/5';
                    if (activeTab === 'daily') {
                      prizeTag = null; // Daily Champion badge goes to #1 only
                    }
                  }

                  return (
                    <div 
                      key={player.uid}
                      className={`glass-card p-6 sm:p-8 rounded-3xl border text-center relative flex flex-col items-center justify-between ${podiumStyle} ${shadowColor} shadow-xl ${
                        isCurrentUser ? 'outline outline-2 outline-green-500/40 ring-4 ring-green-500/20' : ''
                      }`}
                    >
                      {/* Rank Badge */}
                      <div className={`absolute top-0 -translate-y-1/2 w-8 h-8 rounded-xl ${badgeColor} font-display font-black text-sm flex items-center justify-center shadow-lg shadow-black/40`}>
                        #{rank}
                      </div>

                      <div className="space-y-2 mt-2 flex flex-col items-center">
                        <img 
                          src={player.photoURL || `https://api.dicebear.com/7.x/pixel-art/svg?seed=${encodeURIComponent(player.username || player.uid)}`} 
                          alt={player.username} 
                          className={`w-20 h-20 rounded-2xl bg-slate-800 object-cover mx-auto border-2 ${
                            rank === 1 ? 'border-amber-400' : rank === 2 ? 'border-slate-300' : 'border-amber-700'
                          }`} 
                          onError={(e) => {
                            (e.target as HTMLImageElement).src = `https://api.dicebear.com/7.x/pixel-art/svg?seed=${encodeURIComponent(player.username || player.uid)}`;
                          }}
                        />
                        <div>
                          <div className="flex items-center justify-center gap-1.5">
                            <h3 className="font-display font-black uppercase text-base text-white max-w-[180px] truncate"><TitleBadge title={player.title} />{player.fullName || player.username}</h3>
                            {isCurrentUser && (
                              <span className="text-[9px] font-black uppercase bg-green-500/20 text-green-300 border border-green-500/40 px-1.5 py-0.5 rounded-full">
                                You
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-slate-400 font-semibold">{isAdmin && player.email ? player.email : `@${player.username}`}</p>
                        </div>
                        {prizeTag}
                        {isAdmin && activeTab === 'daily' && player.email && (
                          <div className="mt-3 flex items-center justify-center gap-2">
                            <a
                              href={`mailto:${player.email}?subject=${encodeURIComponent(`Congratulations on winning ChessMed Daily Challenge (${rank === 1 ? 'Daily Champion' : 'Top 5'})`)}&body=${encodeURIComponent(`Hello ${player.fullName || player.username},\n\nCongratulations on winning Rank #${rank} in today's ChessMed Daily Challenge! ${rank === 1 ? 'You are today\'s Daily Champion! The badge is now on your profile.' : 'Great job finishing in the top 5!'}\n\nKeep playing and see you on the leaderboard tomorrow.\n\nBest regards,\nChessMed Academy Team`)}`}
                              className="inline-flex items-center gap-1 px-3 py-1 rounded-xl bg-slate-800 hover:bg-slate-700 text-[10px] font-black uppercase tracking-wider text-brand-accent border border-slate-700 transition-colors shadow-sm"
                            >
                              <Mail className="w-3 h-3" /> Contact
                            </a>
                            <button
                              onClick={() => handleCopyWinner(player, rank)}
                              className="inline-flex items-center gap-1 px-3 py-1 rounded-xl bg-slate-800 hover:bg-slate-700 text-[10px] font-black uppercase tracking-wider text-slate-300 border border-slate-700 transition-colors shadow-sm"
                              title="Copy winner contact info"
                            >
                              {copiedId === player.uid ? (
                                <>
                                  <Check className="w-3 h-3 text-green-400" />
                                  <span className="text-green-400">Copied</span>
                                </>
                              ) : (
                                <>
                                  <Copy className="w-3 h-3 text-slate-400" />
                                  <span>Copy</span>
                                </>
                              )}
                            </button>
                          </div>
                        )}
                      </div>

                      <div className="mt-5 pt-3.5 border-t border-slate-800/40 w-full flex justify-around items-center">
                        <div>
                          <span className="text-[9px] font-black text-slate-500 uppercase tracking-widest block">{getMetricLabel()}</span>
                          <span className="text-xl font-display font-black text-green-400">
                            {getPlayerXp(player).toLocaleString()}{activeTab === 'streak' ? ' 🔥' : ''} <span className="text-xs text-green-500 font-bold">{activeTab === 'streak' ? 'days' : 'XP'}</span>
                          </span>
                        </div>
                        <div>
                          <span className="text-[9px] font-black text-slate-500 uppercase tracking-widest block">Streak</span>
                          <span className="text-sm font-display font-black text-orange-400 mt-0.5 block flex items-center gap-1 justify-center">
                            <Flame className="w-3.5 h-3.5 text-orange-500" /> {player.streak || 0}d
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Standings Table */}
            {(activeTab === 'global' || processedList.length > 0 || searchQuery.trim()) && (
              <div className="glass-card border-slate-800 rounded-3xl overflow-hidden bg-slate-900/30 shadow-2xl">
                <div className="px-6 py-4 border-b border-slate-800/60 bg-slate-950/40 text-xs font-black uppercase tracking-widest text-slate-400 flex items-center justify-between">
                  <span className="flex items-center gap-2">
                    <Users className="w-4 h-4 text-amber-500" />
                    <span>
                      {activeTab === 'daily'
                        ? `Daily Top Players (Ranks #4 & #5)`
                        : (searchQuery.trim() 
                            ? `Matching Results (${processedList.length})` 
                            : `Standings Rank #4 to #${processedList.length}`)}
                    </span>
                  </span>
                  <span className="text-slate-500 font-mono text-[11px]">
                    {activeTab === 'daily' ? `${processedList.length} Daily Winners` : `${processedList.length} Registered Players`}
                  </span>
                </div>

                <div className="divide-y divide-slate-800/40">
                  {(searchQuery.trim() ? processedList : remainingPlayers.slice(0, displayCount)).map((player, index) => {
                    const rank = searchQuery.trim() ? index + 1 : index + 4;
                    const isCurrentUser = player.uid === user?.uid;
                    const isCouponWinner = activeTab === 'daily' && (rank >= 2 && rank <= 5);
                    const isMedalWinner = activeTab === 'daily' && rank === 1;

                    return (
                      <div 
                        key={player.uid}
                        className={`px-6 sm:px-8 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors ${
                          isCurrentUser ? 'bg-green-500/10 border-l-4 border-green-500' : 'hover:bg-slate-900/40'
                        }`}
                      >
                        <div className="flex items-center gap-3 sm:gap-4">
                          <span className={`w-7 font-display font-black text-sm text-center ${
                            rank === 1 ? 'text-amber-400' : rank === 2 ? 'text-slate-300' : rank === 3 ? 'text-amber-600' : 'text-slate-500'
                          }`}>
                            #{rank}
                          </span>
                          <img 
                            src={player.photoURL || `https://api.dicebear.com/7.x/pixel-art/svg?seed=${encodeURIComponent(player.username || player.uid)}`} 
                            alt={player.username} 
                            className="w-10 h-10 rounded-xl bg-slate-800 object-cover shrink-0 border border-slate-700/60" 
                            onError={(e) => {
                              (e.target as HTMLImageElement).src = `https://api.dicebear.com/7.x/pixel-art/svg?seed=${encodeURIComponent(player.username || player.uid)}`;
                            }}
                          />
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <h4 className="font-bold text-slate-200 text-sm"><TitleBadge title={player.title} />{player.fullName || player.username}</h4>
                              {isMedalWinner && (
                                <span className="inline-flex items-center gap-1 text-[9px] font-black uppercase tracking-wider bg-amber-400 text-slate-950 px-2 py-0.5 rounded-full font-bold">
                                  <Medal className="w-2.5 h-2.5" /> Champion badge
                                </span>
                              )}
                              {false && isCouponWinner && !isMedalWinner && (
                                <span className="inline-flex items-center gap-1 text-[9px] font-black uppercase tracking-wider bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 px-2 py-0.5 rounded-full font-bold">
                                  <Tag className="w-2.5 h-2.5" /> Top 5
                                </span>
                              )}
                              {isCurrentUser && (
                                <span className="text-[9px] font-black uppercase bg-green-500/20 text-green-300 border border-green-500/30 px-2 py-0.5 rounded-full">
                                  You
                                </span>
                              )}
                            </div>
                            <div className="flex flex-wrap items-center gap-2 sm:gap-3 text-[10px] text-slate-500 font-bold uppercase tracking-wider mt-0.5">
                              <span className="flex items-center gap-0.5">
                                <Flame className="w-3.5 h-3.5 text-orange-500 fill-orange-500/10" /> 
                                Streak: {player.streak || 0} days
                              </span>
                              <span>•</span>
                              <span>{player.gamesPlayed || 0} games played</span>
                              {isAdmin && activeTab === 'daily' && player.email && (
                                <>
                                  <span>•</span>
                                  <span className="lowercase text-slate-400 font-mono">{player.email}</span>
                                </>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                          {isAdmin && activeTab === 'daily' && player.email && (
                            <div className="flex items-center gap-1.5">
                              <a
                                href={`mailto:${player.email}?subject=${encodeURIComponent(`Congratulations on winning ChessMed Daily Challenge (Rank #${rank})!`)}&body=${encodeURIComponent(`Hello ${player.fullName || player.username},\n\nCongratulations on winning Rank #${rank} in today's ChessMed Daily Challenge! Great job finishing near the top!\n\nKeep playing and see you on the leaderboard tomorrow.\n\nBest regards,\nChessMed Academy Team`)}`}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-[10px] font-black uppercase text-brand-accent border border-slate-700 transition-colors"
                              >
                                <Mail className="w-3 h-3" /> Contact
                              </a>
                              <button
                                onClick={() => handleCopyWinner(player, rank)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-[10px] font-black uppercase text-slate-300 border border-slate-700 transition-colors"
                                title="Copy winner contact info"
                              >
                                {copiedId === player.uid ? (
                                  <span className="text-green-400 font-bold">Copied</span>
                                ) : (
                                  <>
                                    <Copy className="w-3 h-3 text-slate-400" />
                                    <span>Copy</span>
                                  </>
                                )}
                              </button>
                            </div>
                          )}
                          <div className="flex items-center gap-1.5 shrink-0 pl-1">
                            <span className="font-display font-black text-base text-green-400">
                              {getPlayerXp(player).toLocaleString()}
                            </span>
                            <span className="text-[10px] font-black text-slate-500 uppercase">
                              {activeTab === 'streak' ? 'Days 🔥' : 'XP'}
                            </span>
                          </div>
                        </div>
                      </div>
                    );
                  })}

                  {/* Pagination Controls */}
                  {!searchQuery.trim() && remainingPlayers.length > displayCount && (
                    <div className="p-5 bg-slate-950/60 border-t border-slate-800/60 flex flex-col sm:flex-row items-center justify-between gap-4">
                      <span className="text-xs text-slate-400 font-semibold">
                        Showing top <strong>{Math.min(displayCount + 3, processedList.length)}</strong> of <strong>{processedList.length}</strong> registered players
                      </span>
                      <div className="flex items-center gap-3">
                        <button
                          onClick={() => setDisplayCount(prev => Math.min(prev + 50, remainingPlayers.length))}
                          className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-black uppercase tracking-wider text-white border border-slate-700 transition-colors shadow-sm"
                        >
                          Load Next 50
                        </button>
                        <button
                          onClick={() => setDisplayCount(remainingPlayers.length)}
                          className="px-4 py-2 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 text-xs font-black uppercase tracking-wider text-emerald-400 border border-emerald-500/40 transition-colors shadow-sm"
                        >
                          Show All {processedList.length} Players
                        </button>
                      </div>
                    </div>
                  )}

                  {!searchQuery.trim() && displayCount >= remainingPlayers.length && remainingPlayers.length > 50 && (
                    <div className="p-4 bg-slate-950/60 border-t border-slate-800/60 flex items-center justify-between">
                      <span className="text-xs text-emerald-400 font-bold flex items-center gap-1.5">
                        ✓ All {processedList.length} registered players listed in order of XP points
                      </span>
                      <button
                        onClick={() => setDisplayCount(50)}
                        className="text-xs text-slate-400 hover:text-white uppercase font-bold underline transition-colors"
                      >
                        Collapse to Top 50
                      </button>
                    </div>
                  )}

                  {processedList.length === 0 && searchQuery.trim() && (
                    <div className="py-12 text-center text-xs text-slate-500 uppercase font-bold">
                      No players found matching "{searchQuery}".
                    </div>
                  )}
                </div>
              </div>
            )}
          </>
        )}

      </div>
    </div>
  );
}
