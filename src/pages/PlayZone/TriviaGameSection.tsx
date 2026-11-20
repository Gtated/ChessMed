import { useState, useEffect, useRef } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';
import { usePlayAuth } from '../../context/PlayAuthContext';
import PlayAuthModal from '../../components/PlayAuthModal';
import { 
  Trophy, 
  Flame, 
  Sparkles, 
  Timer, 
  Lock, 
  Unlock, 
  CheckCircle2, 
  XCircle, 
  ChevronRight, 
  RotateCcw, 
  Award, 
  HelpCircle,
  TrendingUp,
  ListFilter,
  Brain,
  Zap,
  BookOpen,
  ArrowLeft,
  Crown
} from 'lucide-react';
import { 
  getGlobalLeaderboard, 
  submitTriviaGameResult 
} from '../../lib/chessFirebase';
import { TRIVIA_QUESTIONS, DIFFICULTY_LEVELS, TriviaQuestion } from '../../data/triviaQuestions';
import { UserProfile, CHESS_BADGES } from '../../types/chessPlay';
import GameEntryConfirmationModal, { GAME_XP_FEES } from '../../components/GameEntryConfirmationModal';

const playAudioSfx = (type: 'correct' | 'incorrect') => {
  try {
    const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioContextClass) return;
    const ctx = new AudioContextClass();
    
    if (type === 'correct') {
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const gainNode = ctx.createGain();
      
      osc1.type = 'sine';
      osc1.frequency.setValueAtTime(523.25, ctx.currentTime); // C5
      osc1.frequency.setValueAtTime(659.25, ctx.currentTime + 0.08); // E5
      
      osc2.type = 'sine';
      osc2.frequency.setValueAtTime(783.99, ctx.currentTime + 0.08); // G5
      
      gainNode.gain.setValueAtTime(0.12, ctx.currentTime);
      gainNode.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
      
      osc1.connect(gainNode);
      osc2.connect(gainNode);
      gainNode.connect(ctx.destination);
      
      osc1.start();
      osc2.start();
      osc1.stop(ctx.currentTime + 0.35);
      osc2.stop(ctx.currentTime + 0.35);
    } else {
      const osc = ctx.createOscillator();
      const gainNode = ctx.createGain();
      
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(140, ctx.currentTime); // Low F#
      osc.frequency.linearRampToValueAtTime(100, ctx.currentTime + 0.22);
      
      gainNode.gain.setValueAtTime(0.12, ctx.currentTime);
      gainNode.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.28);
      
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(320, ctx.currentTime);
      
      osc.connect(filter);
      filter.connect(gainNode);
      gainNode.connect(ctx.destination);
      
      osc.start();
      osc.stop(ctx.currentTime + 0.28);
    }
  } catch (err) {
    console.warn('Playback of synth audio failed or blocked:', err);
  }
};

export default function TriviaGameSection() {
  const { user, userProfile, loading, refreshProfile } = usePlayAuth();
  const navigate = useNavigate();
  const location = useLocation();
  
  // App States
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [showFeeModal, setShowFeeModal] = useState(false);
  const [hasPaidEntry, setHasPaidEntry] = useState(() => Boolean((location.state as any)?.feePaid));
  const [pendingDiffId, setPendingDiffId] = useState<string | null>(null);
  const [selectedDifficulty, setSelectedDifficulty] = useState<string | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [gameQuestions, setGameQuestions] = useState<TriviaQuestion[]>([]);
  const [gameState, setGameState] = useState<'lobby' | 'playing' | 'score'>('lobby');
  
  // Game Play States
  const [currentIdx, setCurrentIdx] = useState(0);
  const [timeLeft, setTimeLeft] = useState(25);
  const [selectedAnswerIdx, setSelectedAnswerIdx] = useState<number | null>(null);
  const [isAnswered, setIsAnswered] = useState(false);
  const [runningStreak, setRunningStreak] = useState(0);
  const [maxStreak, setMaxStreak] = useState(0);
  const [pointsWon, setPointsWon] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [speedBonusTotal, setSpeedBonusTotal] = useState(0);
  const [streakBonusTotal, setStreakBonusTotal] = useState(0);
  
  // Stats
  const [quizStats, setQuizStats] = useState({
    fastestTime: 25,
    lastTime: 0
  });

  // Dynamic Unlocked badge tracking in this session
  const [unlockedBadgesInSession, setUnlockedBadgesInSession] = useState<string[]>([]);
  const [syncingResult, setSyncingResult] = useState(false);
  const [leaderboard, setLeaderboard] = useState<UserProfile[]>([]);

  const timerRef = useRef<NodeJS.Timeout | null>(null);

  // Load Leaderboard on Lobby enter
  useEffect(() => {
    const fetchLeaderboard = async () => {
      try {
        const board = await getGlobalLeaderboard(5);
        setLeaderboard(board || []);
      } catch (e) {
        console.error("Leaderboard fetch error:", e);
      }
    };
    fetchLeaderboard();
  }, []);

  // Handle countdown logic
  useEffect(() => {
    if (gameState === 'playing' && !isAnswered) {
      timerRef.current = setInterval(() => {
        setTimeLeft((prev) => {
          if (prev <= 1) {
            clearInterval(timerRef.current!);
            handleTimeOut();
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [gameState, currentIdx, isAnswered]);

  const handleTimeOut = () => {
    playAudioSfx('incorrect');
    setSelectedAnswerIdx(-1); // Mark as failed/timed out
    setIsAnswered(true);
    setRunningStreak(0); // Reset consecutive streak
    // -10 XP penalty on timeout/incorrect
    setPointsWon(prev => Math.max(-40, prev - 10));
  };

  // Categories list
  const categories = [
    'All',
    'World Champions',
    'Chess History',
    'Openings',
    'Famous Games',
    'Modern Chess',
    'Indian Chess',
    'Chess Culture'
  ];

  // Helper to filter question bank and start the session
  const startTriviaQuiz = (diffId: string) => {
    if (!user) {
      setAuthModalOpen(true);
      return;
    }

    const primaryPool = TRIVIA_QUESTIONS.filter(q => q.difficulty === diffId);

    let finalPool: any[] = [];
    if (selectedCategory !== 'All') {
      const categoryFiltered = primaryPool.filter(q => q.category === selectedCategory);
      const shuffledPrimary = [...categoryFiltered].sort(() => 0.5 - Math.random());
      
      const otherCategories = primaryPool.filter(q => q.category !== selectedCategory);
      const shuffledBackfill = [...otherCategories].sort(() => 0.5 - Math.random());
      
      finalPool = [...shuffledPrimary, ...shuffledBackfill];
    } else {
      finalPool = [...primaryPool].sort(() => 0.5 - Math.random());
    }

    // Pick maximum of 15 questions
    const selected = finalPool.slice(0, 15);

    setGameQuestions(selected);
    setCurrentIdx(0);
    setTimeLeft(25);
    setSelectedAnswerIdx(null);
    setIsAnswered(false);
    setRunningStreak(0);
    setMaxStreak(0);
    setPointsWon(0);
    setCorrectCount(0);
    setSpeedBonusTotal(0);
    setStreakBonusTotal(0);
    setUnlockedBadgesInSession([]);
    setSelectedDifficulty(diffId);
    setGameState('playing');
  };

  const selectAnswer = (optionIdx: number) => {
    if (isAnswered) return;
    
    setIsAnswered(true);
    setSelectedAnswerIdx(optionIdx);
    if (timerRef.current) clearInterval(timerRef.current);

    const question = gameQuestions[currentIdx];
    const isCorrect = optionIdx === question.correctAnswerIndex;

    const currentDiffObj = DIFFICULTY_LEVELS.find(d => d.id === selectedDifficulty);
    const basePts = currentDiffObj?.points || 25;

    if (isCorrect) {
      playAudioSfx('correct');
      const nextCorrectCount = correctCount + 1;
      setCorrectCount(nextCorrectCount);

      // Streak tracking
      const nextStreak = runningStreak + 1;
      setRunningStreak(nextStreak);
      if (nextStreak > maxStreak) {
        setMaxStreak(nextStreak);
      }

      // Fast response calculation
      const responseTime = 25 - timeLeft;
      if (responseTime < quizStats.fastestTime) {
        setQuizStats(prev => ({ ...prev, fastestTime: responseTime }));
      }

      // Bonus calculations
      let speedBonus = 0;
      if (timeLeft >= 15) {
        speedBonus = Math.round((timeLeft - 15) * 2); // Up to 20 bonus points
        setSpeedBonusTotal(p => p + speedBonus);
      }

      let streakBonus = 0;
      if (nextStreak >= 2) {
        streakBonus = Math.round(nextStreak * 5); // Progressive streak bonus
        setStreakBonusTotal(p => p + streakBonus);
      }

      const totalGain = basePts + speedBonus + streakBonus;
      setPointsWon(prev => prev + totalGain);

    } else {
      playAudioSfx('incorrect');
      // Wrong response: deduct 10 XP penalty
      setRunningStreak(0);
      setPointsWon(prev => Math.max(-40, prev - 10));
    }
  };

  const nextQuestion = () => {
    if (currentIdx + 1 < gameQuestions.length) {
      setCurrentIdx((prev) => prev + 1);
      setTimeLeft(25);
      setSelectedAnswerIdx(null);
      setIsAnswered(false);
    } else {
      // Finish round & update DB
      saveAndFinishQuiz();
    }
  };

  const saveAndFinishQuiz = async () => {
    setGameState('score');
    if (!user || !userProfile || !selectedDifficulty) return;

    setSyncingResult(true);
    try {
      const diffObj = DIFFICULTY_LEVELS.find(d => d.id === selectedDifficulty);
      const difficultyLabel = diffObj?.label || 'Challenger';

      // Deduct 40 XP entry fee from total session earnings
      const netPoints = pointsWon - 40;

      const response = await submitTriviaGameResult(
        user.uid,
        userProfile,
        netPoints,
        gameQuestions.length,
        correctCount,
        maxStreak,
        difficultyLabel
      );

      setUnlockedBadgesInSession(response.newlyUnlockedBadges || []);
      // Push updated stats live inside context
      await refreshProfile();
    } catch (e) {
      console.error("Error saving score to Firebase profile:", e);
    } finally {
      setSyncingResult(false);
    }
  };

  // Points mapping for progressive locking
  const totalUserXP = userProfile?.points || 0;

  // Custom Animated Arc Circular Countdown configuration
  const radius = 32;
  const strokeDash = 2 * Math.PI * radius; // ~201
  const dashOffset = (1 - timeLeft / 25) * strokeDash;

  const isLastSeconds = timeLeft <= 5;

  return (
    <div className="min-h-screen bg-slate-950 text-white pt-28 pb-20 relative overflow-hidden">
      {/* Dynamic atmospheric radial glow grids */}
      <div className="absolute top-[15%] right-[-10%] w-[450px] h-[450px] bg-emerald-500/5 rounded-full blur-[120px] pointer-events-none" />
      <div className="absolute bottom-[20%] left-[-15%] w-[500px] h-[500px] bg-green-500/5 rounded-full blur-[140px] pointer-events-none" />

      <div className="max-w-6xl mx-auto px-4 relative z-10">
        
        {/* Navigation Breadcrumb */}
        <div className="flex items-center gap-3 mb-8">
          <Link to="/play-zone" className="h-10 w-10 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-center text-slate-400 hover:text-white hover:bg-slate-850 hover:border-slate-700 transition-all">
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <div>
            <span className="text-[10px] font-extrabold uppercase text-green-400 tracking-widest block">Fun Arena Module</span>
            <h2 className="text-sm font-black uppercase text-slate-400">Test Your Chess Knowledge</h2>
          </div>
        </div>

        {/* --- LOBBY STATE --- */}
        {gameState === 'lobby' && (
          <div className="grid lg:grid-cols-12 gap-8">
            
            {/* Left Hero & Configurations Box */}
            <div className="lg:col-span-8 space-y-8">
              
              {/* Grand Banner Header */}
              <div className="p-8 md:p-10 rounded-3xl bg-gradient-to-br from-slate-900 via-slate-900 to-green-950/30 border border-slate-800 relative overflow-hidden">
                <div className="absolute top-0 right-0 w-80 h-80 bg-green-500/5 rounded-full blur-[100px] pointer-events-none" />
                
                <div className="max-w-2xl">
                  <div className="inline-flex items-center gap-2 px-3 py-1 bg-green-500/10 border border-green-500/20 text-green-400 text-[10px] font-black uppercase tracking-wider rounded-full mb-4">
                    <Zap className="w-3.5 h-3.5 fill-green-400" /> Fast-Paced Trivia Arena
                  </div>
                  <h1 className="text-4xl md:text-5xl font-display font-black tracking-tight uppercase italic mb-4">
                    TEST YOUR <span className="text-brand-accent italic">CHESS BRAIN</span>
                  </h1>
                  <p className="text-slate-400 text-sm md:text-base leading-relaxed mb-6 font-medium">
                    No board positions, no chess moves, and no tricky puzzles! Challenge your memory with historical matchups, famous world champion trivia, opening lore, Indian chess milestones, and grand chess culture.
                  </p>

                  <div className="grid grid-cols-3 gap-6 pt-4 border-t border-slate-800">
                    <div>
                      <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest block">QUICK RULES</span>
                      <span className="text-sm font-black text-slate-200">15 Questions / Round</span>
                    </div>
                    <div>
                      <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest block">TIMER</span>
                      <span className="text-sm font-black text-slate-200">25s Countdown</span>
                    </div>
                    <div>
                      <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest block">BONUS BOUNTY</span>
                      <span className="text-sm font-black text-green-400">Streak Multipliers</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Category selector slider */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-black uppercase text-slate-400 tracking-wider flex items-center gap-2">
                    <ListFilter className="w-4 h-4 text-green-500" /> 1. Filter by Category
                  </h3>
                  <span className="text-xs font-bold text-slate-500">Filters question pools instantly</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {categories.map((cat) => (
                    <button
                      key={cat}
                      onClick={() => setSelectedCategory(cat)}
                      className={`px-4 py-2 rounded-xl text-xs font-black transition-all border ${
                        selectedCategory === cat
                          ? 'bg-green-500 border-green-400 text-slate-950 font-black shadow-lg shadow-green-500/15'
                          : 'bg-slate-900/60 border-slate-800 text-slate-400 hover:text-white'
                      }`}
                    >
                      {cat === 'All' ? '🌐 All Mixed' : cat}
                    </button>
                  ))}
                </div>
              </div>

              {/* Economy Info & Low XP Warning */}
              <div className="p-4 rounded-2xl bg-slate-900/50 border border-slate-800 flex flex-wrap items-center justify-between text-xs font-black uppercase tracking-wider gap-3">
                <span className="text-amber-400">🎟️ Entry Fee: 100 XP</span>
                <span className="text-green-400">🏆 Correct Answer: +25 XP</span>
                <span className="text-rose-400">❌ Incorrect: -10 XP</span>
              </div>

              {userProfile && userProfile.points < 100 && (
                <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/20 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs">
                  <div className="text-rose-300 font-medium">
                    <strong className="text-rose-400 font-black uppercase">Low XP Warning:</strong> You have {userProfile.points} XP (Need 100 XP to enter). Play our Free Academy game to earn XP back!
                  </div>
                  <Link
                    to="/play-zone/basics"
                    className="px-4 py-2 rounded-xl bg-green-500 hover:bg-green-400 text-slate-950 font-black uppercase tracking-wider text-xs whitespace-nowrap shadow-md"
                  >
                    Play Free Game (+40 XP)
                  </Link>
                </div>
              )}

              {/* Progressive unlocked Tiers Grid */}
              <div className="space-y-4">
                <h3 className="text-sm font-black uppercase text-slate-400 tracking-wider flex items-center gap-2">
                  <Crown className="w-4 h-4 text-amber-500" /> 2. Choose Difficulty & Play
                </h3>
                
                <div className="grid md:grid-cols-2 gap-4">
                  {DIFFICULTY_LEVELS.map((level, idx) => {
                    const isUnlocked = totalUserXP >= level.minPointsRequired;
                    
                    return (
                      <div 
                        key={level.id}
                        className={`p-5 rounded-2xl border transition-all duration-300 relative overflow-hidden flex flex-col justify-between ${
                          isUnlocked 
                            ? 'bg-slate-900/40 border-slate-800 hover:border-slate-700 hover:bg-slate-900/70 group'
                            : 'bg-slate-950/40 border-slate-900 opacity-40 select-none'
                        }`}
                      >
                        {/* Status Icon */}
                        <div className="absolute top-4 right-4 text-slate-500">
                          {isUnlocked ? (
                            <Unlock className="w-4 h-4 text-green-500 group-hover:scale-110 transition-transform" />
                          ) : (
                            <div className="flex items-center gap-1.5 text-xs text-amber-500 font-extrabold uppercase bg-amber-500/10 px-2 py-0.5 rounded-md">
                              <Lock className="w-3.5 h-3.5" /> Locked
                            </div>
                          )}
                        </div>

                        <div>
                          <span className="text-[10px] font-black uppercase text-slate-500 tracking-wider block mb-1">LEVEL 0{idx + 1}</span>
                          <h4 className="font-display font-black uppercase italic text-lg text-white group-hover:text-green-400 transition-colors">{level.label}</h4>
                          <p className="text-xs text-slate-400 font-medium mt-1 leading-relaxed max-w-[250px]">{level.text}</p>
                        </div>

                        <div className="flex items-center justify-between border-t border-slate-800/40 pt-4 mt-6">
                          <div className="flex items-center gap-1">
                            <span className="text-xs font-bold text-slate-500">Value:</span>
                            <span className="text-xs font-black text-green-400">+{level.points} XP <span className="text-[9px] font-medium text-slate-500 font-sans">/ Q</span></span>
                          </div>

                          {isUnlocked ? (
                            <button
                              onClick={() => {
                                setPendingDiffId(level.id);
                                if (hasPaidEntry) {
                                  setHasPaidEntry(false);
                                  startTriviaQuiz(level.id);
                                } else {
                                  setShowFeeModal(true);
                                }
                              }}
                              className="px-4 py-1.5 bg-green-500/10 border border-green-500/20 text-green-400 hover:bg-green-500 hover:text-slate-950 rounded-lg text-xs font-black transition-all font-display uppercase tracking-wider"
                            >
                              {hasPaidEntry ? 'Play Now' : 'Play Now (100 XP)'}
                            </button>
                          ) : (
                            <span className="text-[10px] text-slate-500 font-black uppercase tracking-wider">Requires {level.minPointsRequired} XP</span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

            </div>

            {/* Right Leaderboards / Stats split */}
            <div className="lg:col-span-4 space-y-6">
              
              {/* Current Trivia stats */}
              {user && (
                <div className="p-6 rounded-3xl bg-slate-900/30 border border-slate-800/50">
                  <h4 className="font-display font-black uppercase italic text-sm text-slate-400 mb-4 flex items-center gap-2">
                    <TrendingUp className="w-4 h-4 text-green-400" /> Your Trivia Record
                  </h4>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="p-3 bg-slate-950/60 rounded-xl border border-slate-800/40">
                      <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest block">SOLVES</span>
                      <span className="text-xl font-display font-black text-white">{userProfile?.quizzesPlayed || 0}</span>
                    </div>
                    <div className="p-3 bg-slate-950/60 rounded-xl border border-slate-800/40">
                      <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest block">CORRECT</span>
                      <span className="text-xl font-display font-black text-green-400">{userProfile?.correctAnswers || 0}</span>
                    </div>
                    <div className="p-3 bg-slate-950/60 rounded-xl border border-slate-800/40">
                      <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest block">MAX STREAK</span>
                      <span className="text-xl font-display font-black text-orange-400">🔥 {userProfile?.streak || 0}</span>
                    </div>
                    <div className="p-3 bg-slate-950/60 rounded-xl border border-slate-800/40">
                      <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest block">ACCURACY</span>
                      <span className="text-xl font-display font-black text-brand-accent">
                        {userProfile?.quizzesPlayed && userProfile?.quizzesPlayed > 0
                          ? `${Math.round(((userProfile.correctAnswers || 0) / userProfile.quizzesPlayed) * 100)}%`
                          : '0%'
                        }
                      </span>
                    </div>
                  </div>
                </div>
              )}

              {/* Leaderboard panel preview */}
              <div className="p-6 rounded-3xl bg-slate-900/30 border border-slate-800/50">
                <div className="flex justify-between items-center mb-4 pb-2 border-b border-slate-800/60">
                  <h4 className="font-display font-black uppercase italic text-sm text-white flex items-center gap-2">
                    <Trophy className="w-4 h-4 text-amber-500" /> Elite Sages
                  </h4>
                  <Link to="/play-zone/leaderboard" className="text-[10px] font-black uppercase text-green-400 hover:underline">Full Board</Link>
                </div>

                <div className="space-y-3">
                  {leaderboard.slice(0, 5).map((player, idx) => (
                    <div key={player.uid} className="flex items-center justify-between p-2.5 rounded-xl bg-slate-950/50 border border-slate-850">
                      <div className="flex items-center gap-2">
                        <span className="w-5 text-center text-[10px] font-black text-slate-500">#{idx + 1}</span>
                        <img src={player.photoURL} alt={player.username} className="w-7 h-7 rounded-lg object-cover" />
                        <span className="text-xs font-black text-slate-300">{player.username}</span>
                      </div>
                      <span className="text-xs font-black text-green-400">{player.points} <span className="text-[9px] font-medium text-slate-600">XP</span></span>
                    </div>
                  ))}
                </div>
              </div>

            </div>

          </div>
        )}

        {/* --- PLAYING STATE --- */}
        {gameState === 'playing' && gameQuestions.length > 0 && (
          <div className="max-w-3xl mx-auto">
            
            {/* Play Bar Headers */}
            <div className="flex justify-between items-center mb-6">
              <div className="flex items-center gap-4">
                <span className="px-3 py-1 bg-slate-900 border border-slate-800 rounded-xl text-xs font-black text-slate-400">
                  Question <span className="text-white">{currentIdx + 1}</span> / {gameQuestions.length}
                </span>

                {runningStreak >= 2 && (
                  <motion.div 
                    initial={{ scale: 0.8, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    className="flex items-center gap-1 px-3 py-1 bg-orange-500/15 border border-orange-500/20 text-orange-400 rounded-full text-[10px] font-black uppercase tracking-wider"
                  >
                    <Flame className="w-3.5 h-3.5 fill-orange-500" /> {runningStreak} Streak Multiplier!
                  </motion.div>
                )}
              </div>

              {/* Score Display */}
              <div className="flex items-center gap-2">
                <Trophy className="w-4 h-4 text-amber-400" />
                <span className="text-xs font-bold text-slate-500">Points Accumulating:</span>
                <span className="text-base font-black text-green-400">{pointsWon} <span className="text-xs font-black">XP</span></span>
              </div>
            </div>

            {/* Main Interactive Trivia Card */}
            <div className="p-8 md:p-10 rounded-3xl bg-slate-900/40 border border-slate-800 relative overflow-hidden space-y-8">
              {/* Progress Bar Header */}
              <div className="w-full bg-slate-950 h-1 rounded-full overflow-hidden">
                <motion.div 
                  className="bg-green-500 h-full"
                  initial={{ width: '0%' }}
                  animate={{ width: `${((currentIdx + 1) / gameQuestions.length) * 100}%` }}
                />
              </div>

              {/* Timer/Category Grid line */}
              <div className="flex justify-between items-center flex-wrap gap-4 border-b border-slate-800/40 pb-6">
                
                {/* Category & difficulty badges */}
                <div className="flex items-center gap-2.5">
                  <span className="px-3 py-1 bg-blue-500/10 border border-blue-500/20 text-blue-400 text-[10px] font-black uppercase tracking-widest rounded-lg">
                    {gameQuestions[currentIdx].category}
                  </span>
                  <span className="px-3 py-1 bg-green-500/10 border border-green-500/20 text-green-400 text-[10px] font-black uppercase tracking-widest rounded-lg">
                    {DIFFICULTY_LEVELS.find(l => l.id === selectedDifficulty)?.label}
                  </span>
                </div>

                {/* Circular Animated SVG Countdown Timer */}
                <div className="flex items-center gap-3">
                  <span className={`text-xs font-black uppercase tracking-wider ${isLastSeconds ? 'text-red-500 font-extrabold animate-pulse' : 'text-slate-500'}`}>
                    {isLastSeconds ? 'HURRY OVER!' : 'Time Left:'}
                  </span>
                  
                  <div className={`relative h-14 w-14 flex items-center justify-center rounded-full bg-slate-950 border border-slate-850 ${
                    isLastSeconds ? 'ring-2 ring-red-500/50 animate-pulse' : ''
                  }`}>
                    {/* SVG Progress Circle */}
                    <svg className="absolute inset-0 h-full w-full rotate-[-90deg]">
                      <circle 
                        cx="28" 
                        cy="28" 
                        r={radius} 
                        fill="none" 
                        stroke="#1e293b" 
                        strokeWidth="3.5" 
                      />
                      <motion.circle 
                        cx="28" 
                        cy="28" 
                        r={radius} 
                        fill="none" 
                        stroke={isLastSeconds ? '#ef4444' : '#22c55e'} 
                        strokeWidth="3.5" 
                        strokeDasharray={strokeDash}
                        animate={{ strokeDashoffset: dashOffset }}
                        transition={{ duration: 1, ease: 'linear' }}
                      />
                    </svg>
                    <span className={`relative text-base font-black ${
                      isLastSeconds ? 'text-red-500' : 'text-slate-200'
                    }`}>
                      {timeLeft}
                    </span>
                  </div>
                </div>

              </div>

              {/* The Question Text */}
              <div className="space-y-4">
                <span className="text-[10px] font-extrabold text-slate-500 uppercase tracking-widest block">CHALLENGE QUESTION</span>
                <h3 className="text-xl md:text-2xl font-display font-medium text-slate-100 leading-relaxed">
                  {gameQuestions[currentIdx].question}
                </h3>
              </div>

              {/* Answers Options Grid */}
              <div className="grid md:grid-cols-2 gap-4">
                {gameQuestions[currentIdx].options.map((option, idx) => {
                  const isCorrectAnswer = idx === gameQuestions[currentIdx].correctAnswerIndex;
                  const isUserSelection = idx === selectedAnswerIdx;
                  
                  let optStyle = 'bg-slate-950/60 border-slate-850 hover:border-slate-700 hover:bg-slate-950 text-slate-300';
                  
                  if (isAnswered) {
                    if (isCorrectAnswer) {
                      optStyle = 'bg-green-500/10 border-green-500 text-green-400 font-bold';
                    } else if (isUserSelection) {
                      optStyle = 'bg-red-500/10 border-red-500 text-red-500';
                    } else {
                      optStyle = 'bg-slate-950/40 border-slate-900 opacity-30';
                    }
                  }

                  return (
                    <button
                      key={idx}
                      disabled={isAnswered}
                      onClick={() => selectAnswer(idx)}
                      className={`p-5 rounded-2xl border text-left text-sm font-medium transition-all flex items-center justify-between gap-4 ${
                        !isAnswered ? 'cursor-pointer active:scale-[0.98]' : 'cursor-default'
                      } ${optStyle}`}
                    >
                      <span>{option}</span>
                      
                      {isAnswered && isCorrectAnswer && (
                        <CheckCircle2 className="w-5 h-5 text-green-500 shrink-0" />
                      )}
                      {isAnswered && isUserSelection && !isCorrectAnswer && (
                        <XCircle className="w-5 h-5 text-red-500 shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Instant feedback explanation panel */}
              <AnimatePresence>
                {isAnswered && (
                  <motion.div 
                    initial={{ opacity: 0, y: 15 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -15 }}
                    className={`p-6 rounded-2xl border ${
                      selectedAnswerIdx === gameQuestions[currentIdx].correctAnswerIndex 
                        ? 'bg-green-500/5 border-green-500/20' 
                        : 'bg-red-500/5 border-red-500/20'
                    }`}
                  >
                    <div className="flex gap-3">
                      <div className="h-8 w-8 rounded-lg bg-slate-900 border border-slate-800 flex items-center justify-center text-slate-400 shrink-0 mt-0.5">
                        <BookOpen className="w-4 h-4 text-green-400" />
                      </div>
                      <div>
                        <h4 className="text-xs font-black uppercase text-slate-300 tracking-wider mb-1">LEARNING LORE & DETAILS</h4>
                        <p className="text-xs text-slate-400 leading-relaxed font-sans mt-1">
                          {gameQuestions[currentIdx].explanation}
                        </p>
                      </div>
                    </div>

                    <div className="mt-6 flex justify-end">
                      <button
                        onClick={nextQuestion}
                        className="btn-primary py-3 px-6 text-xs flex items-center gap-2 uppercase tracking-widest font-black"
                      >
                        {currentIdx + 1 === gameQuestions.length ? 'Finalize Score' : 'Next Question'}
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

            </div>

          </div>
        )}

        {/* --- SCOREBAR / SUMMARY STATE --- */}
        {gameState === 'score' && (
          <div className="max-w-2xl mx-auto space-y-8">
            
            {/* Round Completed Header */}
            <div className="text-center space-y-3">
              <span className="h-10 w-10 mx-auto rounded-full bg-green-500/10 border border-green-500/30 flex items-center justify-center text-green-400 animate-bounce">
                🎉
              </span>
              <h2 className="text-3xl md:text-4xl font-display font-black tracking-tight italic uppercase">Round Finished!</h2>
              <p className="text-slate-400 text-sm font-medium">Your absolute chess knowledge scorecard breakdown:</p>
            </div>

            {/* score glass card */}
            <div className="p-8 rounded-3xl bg-slate-900/40 border border-[#1e293b] relative overflow-hidden space-y-6 text-center">
              <div className="absolute top-0 left-1/2 -translate-x-1/2 w-48 h-48 bg-green-500/10 rounded-full blur-[70px] pointer-events-none" />

              {/* Grand Earned XP Banner */}
              <div className="bg-slate-950/70 border border-slate-850 p-6 rounded-2xl max-w-sm mx-auto">
                <span className="text-[10px] font-black uppercase tracking-wider text-slate-500">BOUNTY CREDITED</span>
                <div className="text-5xl font-display font-black text-white italic mt-1 font-mono tracking-tight flex justify-center items-center gap-2">
                  +{pointsWon} <span className="text-green-400 text-xl font-black uppercase font-sans">XP</span>
                </div>
              </div>

              {/* stats matrix */}
              <div className="grid grid-cols-3 gap-4 text-center mt-6">
                <div className="p-4 bg-slate-950/40 border border-slate-850/60 rounded-xl">
                  <span className="text-[9px] font-black text-slate-500 uppercase tracking-widest block mb-1">ACCURACY</span>
                  <span className="text-lg font-display font-black text-white">
                    {Math.round((correctCount / gameQuestions.length) * 100)}%
                  </span>
                  <span className="text-[9px] text-slate-500 block">({correctCount}/{gameQuestions.length})</span>
                </div>
                <div className="p-4 bg-slate-950/40 border border-slate-850/60 rounded-xl">
                  <span className="text-[9px] font-black text-slate-500 uppercase tracking-widest block mb-1">MAX STREAK</span>
                  <span className="text-lg font-display font-black text-orange-400">
                    🔥 {maxStreak}
                  </span>
                  <span className="text-[9px] text-slate-500 block">consecutive</span>
                </div>
                <div className="p-4 bg-slate-950/40 border border-slate-850/60 rounded-xl">
                  <span className="text-[9px] font-black text-slate-500 uppercase tracking-widest block mb-1">FAST SOLVE BONUS</span>
                  <span className="text-lg font-display font-black text-yellow-400">
                    +{speedBonusTotal} <span className="text-[10px] font-sans">XP</span>
                  </span>
                  <span className="text-[9px] text-slate-500 block">under 10s</span>
                </div>
              </div>

              {/* Multipliers Detail Line */}
              <p className="text-xs text-slate-500 font-sans">
                Bonus breakdowns: Base correctness: {correctCount * (DIFFICULTY_LEVELS.find(d => d.id === selectedDifficulty)?.points || 25)} XP | Speed response bonuses: {speedBonusTotal} XP | Series streak bonuses: {streakBonusTotal} XP
              </p>

              {/* Synchronizing Database State */}
              <AnimatePresence>
                {syncingResult ? (
                  <div className="text-xs font-black uppercase text-slate-500 tracking-wider flex items-center justify-center gap-2 animate-pulse">
                    <span className="h-2 w-2 rounded-full bg-green-500" /> Connecting to Global ChessMed Registry...
                  </div>
                ) : (
                  <div className="text-xs font-black uppercase text-green-400 tracking-wider flex items-center justify-center gap-1.5 bg-green-500/5 py-2 px-4 rounded-xl max-w-fit mx-auto border border-green-500/10">
                    <CheckCircle2 className="w-3.5 h-3.5" /> Saved & Global Leaderboard Recalculated!
                  </div>
                )}
              </AnimatePresence>

              {/* Newly Unlocked Badges Panel */}
              {unlockedBadgesInSession.length > 0 && (
                <div className="border-t border-slate-850 pt-6 mt-4 text-center">
                  <span className="text-[10px] font-black text-yellow-400 uppercase tracking-widest block mb-3">NEW BADGE UNLOCKED!</span>
                  <div className="flex flex-wrap gap-4 justify-center">
                    {unlockedBadgesInSession.map((badgeId) => {
                      const badgeObj = CHESS_BADGES.find(b => b.id === badgeId);
                      return (
                        <div key={badgeId} className="flex items-center gap-3 p-3 rounded-xl bg-slate-950/70 border border-yellow-500/20 shadow-lg shadow-yellow-500/5">
                          <div className={`w-8 h-8 rounded-lg bg-gradient-to-tr ${badgeObj?.color} flex items-center justify-center text-white`}>
                            <Award className="w-5 h-5" />
                          </div>
                          <div className="text-left">
                            <h5 className="text-xs font-black text-white uppercase">{badgeObj?.title}</h5>
                            <span className="text-[9px] text-slate-500 lowercase">{badgeObj?.rarity} accomplishment</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Actions Box */}
              <div className="flex flex-col sm:flex-row gap-4 justify-center pt-8 border-t border-slate-850">
                <button
                  onClick={() => setGameState('lobby')}
                  className="bg-slate-900 border border-slate-800 text-slate-300 hover:text-white px-6 py-3.5 rounded-xl text-xs font-black uppercase tracking-widest transition-all cursor-pointer flex items-center justify-center gap-2"
                >
                  <RotateCcw className="w-4 h-4" /> Try Different Tier
                </button>

                <Link
                  to="/play-zone"
                  className="bg-green-500 hover:bg-green-400 text-slate-950 px-6 py-3.5 rounded-xl text-xs font-black uppercase tracking-widest transition-all cursor-pointer flex items-center justify-center gap-2 shadow-lg shadow-green-500/10"
                >
                  Return to Home Area <ChevronRight className="w-4 h-4" />
                </Link>
              </div>

            </div>

          </div>
        )}

      </div>

      <PlayAuthModal isOpen={authModalOpen} onClose={() => setAuthModalOpen(false)} />

      <GameEntryConfirmationModal
        isOpen={showFeeModal}
        onClose={() => {
          setShowFeeModal(false);
          setPendingDiffId(null);
        }}
        config={GAME_XP_FEES.trivia}
        onConfirm={() => {
          const diffId = pendingDiffId || 'beginner';
          setShowFeeModal(false);
          setPendingDiffId(null);
          startTriviaQuiz(diffId);
        }}
      />
    </div>
  );
}
