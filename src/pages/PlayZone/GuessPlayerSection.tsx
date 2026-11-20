import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';
import { usePlayAuth } from '../../context/PlayAuthContext';
import { 
  getDailyPlayerChallenge, 
  checkPlayerGuessLogToday, 
  submitPlayerGuess,
  getOrCreateUserProfile,
  getSuperstarKey,
  isSuperstarCompletedByUser,
  getAllCompletedSuperstars
} from '../../lib/chessFirebase';
import { PlayerGuessChallenge, PlayerGuessLog } from '../../types/chessPlay';
import { SEED_CHALLENGES } from '../../data/seedData';
import { haptics } from '../../lib/haptics';
import { 
  ArrowLeft, 
  Sparkles, 
  Brain, 
  HelpCircle, 
  CheckCircle, 
  CheckCircle2,
  XCircle, 
  ChevronLeft, 
  ChevronRight, 
  Coins, 
  Eye, 
  Loader2, 
  Shuffle, 
  Users,
  Trophy,
  Award,
  Lock
} from 'lucide-react';

export default function GuessPlayerSection() {
  const { user, userProfile, refreshProfile, loading: authLoading } = usePlayAuth();
  const navigate = useNavigate();

  const [challenge, setChallenge] = useState<PlayerGuessChallenge | null>(null);
  const [loading, setLoading] = useState(true);
  
  const [cluesUnlocked, setCluesUnlocked] = useState(1);
  const [guessInput, setGuessInput] = useState('');
  const [alreadySolved, setAlreadySolved] = useState<PlayerGuessLog | null>(null);
  
  const [hasSubmitted, setHasSubmitted] = useState(false);
  const [guessCorrectly, setGuessCorrectly] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [wrongAttempts, setWrongAttempts] = useState<string[]>([]);
  const [currentChallengeIndex, setCurrentChallengeIndex] = useState<number>(0);

  // Superstar mastery completion states
  const [completedKeys, setCompletedKeys] = useState<string[]>([]);
  const [isCurrentCompleted, setIsCurrentCompleted] = useState<boolean>(false);
  const [allCompleted, setAllCompleted] = useState<boolean>(false);

  const loadChallenge = async (indexToLoad?: number) => {
    if (!user) return;
    setLoading(true);
    setErrorMessage(null);
    setWrongAttempts([]);
    setGuessInput('');
    setHasSubmitted(false);
    setGuessCorrectly(false);

    try {
      const todayStr = new Date().toISOString().split('T')[0];

      // Retrieve full list of superstars already completed by this user
      const solvedKeys = getAllCompletedSuperstars(user.uid, userProfile);
      setCompletedKeys(solvedKeys);

      const allSolved = SEED_CHALLENGES.length > 0 && SEED_CHALLENGES.every(
        ch => solvedKeys.includes(getSuperstarKey(ch.name))
      );
      setAllCompleted(allSolved);

      let fetchedChallenge: PlayerGuessChallenge | null = null;
      let actualIndex = 0;

      if (indexToLoad !== undefined) {
        // Sequential seed loading
        const normalizedIndex = (indexToLoad + SEED_CHALLENGES.length) % SEED_CHALLENGES.length;
        const targetSeed = SEED_CHALLENGES[normalizedIndex];
        fetchedChallenge = {
          id: `seed_challenge_${normalizedIndex}`,
          ...targetSeed,
          date: todayStr
        };
        actualIndex = normalizedIndex;
      } else {
        // Default: load daily challenge
        const daily = await getDailyPlayerChallenge(todayStr);
        let candidateSeed = daily;
        let candidateIdx = 0;

        if (!candidateSeed) {
          const dayVal = new Date().getDate();
          candidateIdx = dayVal % SEED_CHALLENGES.length;
          candidateSeed = {
            id: `seed_challenge_${candidateIdx}`,
            ...SEED_CHALLENGES[candidateIdx],
            date: todayStr
          };
        } else {
          // Find its index in SEED_CHALLENGES
          const foundIdx = SEED_CHALLENGES.findIndex(
            c => c.name.toLowerCase() === candidateSeed!.name.toLowerCase()
          );
          candidateIdx = foundIdx !== -1 ? foundIdx : 0;
        }

        // If today's daily candidate is ALREADY completed by this user,
        // automatically route them to the first uncompleted superstar!
        const isCandidateCompleted = isSuperstarCompletedByUser(userProfile, user.uid, candidateSeed.name, candidateSeed.id) ||
          solvedKeys.includes(getSuperstarKey(candidateSeed.name));

        if (isCandidateCompleted && !allSolved) {
          const nextUncompletedIdx = SEED_CHALLENGES.findIndex(
            ch => !solvedKeys.includes(getSuperstarKey(ch.name))
          );
          if (nextUncompletedIdx !== -1) {
            candidateIdx = nextUncompletedIdx;
            candidateSeed = {
              id: `seed_challenge_${nextUncompletedIdx}`,
              ...SEED_CHALLENGES[nextUncompletedIdx],
              date: todayStr
            };
          }
        }

        fetchedChallenge = candidateSeed;
        actualIndex = candidateIdx;
      }

      setChallenge(fetchedChallenge);
      setCurrentChallengeIndex(actualIndex);

      // Check if user has already solved this superstar
      const starKey = getSuperstarKey(fetchedChallenge.name);
      const isAlreadyDone = isSuperstarCompletedByUser(userProfile, user.uid, starKey, fetchedChallenge.id) ||
        solvedKeys.includes(starKey);

      if (isAlreadyDone) {
        setIsCurrentCompleted(true);
        setGuessCorrectly(true);
        setHasSubmitted(true);
        setCluesUnlocked(3);
        setGuessInput(fetchedChallenge.name);
        setAlreadySolved({
          id: `solved_${fetchedChallenge.id}`,
          userId: user.uid,
          challengeId: fetchedChallenge.id,
          superstarKey: starKey,
          superstarName: fetchedChallenge.name,
          guessedAt: { toDate: () => new Date() },
          cluesRevealedCount: 1,
          isCorrect: true,
          pointsAwarded: 150
        });
      } else {
        // Query Firestore logs for existing attempt today
        const log = await checkPlayerGuessLogToday(user.uid, fetchedChallenge.id, fetchedChallenge.name);
        if (log && log.isCorrect) {
          setIsCurrentCompleted(true);
          setAlreadySolved(log);
          setCluesUnlocked(3);
          setGuessCorrectly(true);
          setHasSubmitted(true);
          setGuessInput(fetchedChallenge.name);
          setCompletedKeys(prev => prev.includes(starKey) ? prev : [...prev, starKey]);
        } else if (log && !log.isCorrect) {
          setIsCurrentCompleted(false);
          setAlreadySolved(log);
          setCluesUnlocked(log.cluesRevealedCount);
          setGuessCorrectly(false);
          setHasSubmitted(true);
          setGuessInput("Incorrect Attempt");
        } else {
          setIsCurrentCompleted(false);
          setAlreadySolved(null);
          setCluesUnlocked(1);
        }
      }
    } catch (e) {
      console.error("Error setting up chess superstar puzzle:", e);
      setErrorMessage("Database sync issue. Using local challenge.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!user) {
      navigate('/play-zone');
      return;
    }
    loadChallenge();
  }, [user, navigate]);

  const handleGuessSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!guessInput.trim() || hasSubmitted || isCurrentCompleted || !challenge || !user) return;

    setSubmitting(true);
    setErrorMessage(null);

    // Self-healing user profile if missing from context temporarily
    let activeProfile = userProfile;
    if (!activeProfile) {
      try {
        const profile = await getOrCreateUserProfile({
          uid: user.uid,
          email: user.email || '',
          displayName: user.displayName,
          photoURL: user.photoURL
        });
        if (profile) {
          activeProfile = profile;
          await refreshProfile();
        }
      } catch (err) {
        console.error("Self-healing profile check failed:", err);
        setErrorMessage("Synchronizing profile database failed. Please check connection and try again.");
        setSubmitting(false);
        return;
      }
    }

    if (!activeProfile) {
      setErrorMessage("Please sign in or wait for profile sync to complete.");
      setSubmitting(false);
      return;
    }

    const playerRealName = challenge.name.toLowerCase().trim();
    const cleanGuess = guessInput.toLowerCase().trim();
    const aliases = (challenge.aliases || []).map(a => a.toLowerCase().trim());

    // Normalize accents and punctuation (e.g. José Raúl -> jose raul)
    const normalizeStr = (str: string) =>
      str.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9\s]/gi, ' ').replace(/\s+/g, ' ').trim();

    const normGuess = normalizeStr(cleanGuess);
    const normReal = normalizeStr(playerRealName);

    // 1. Direct equality
    let correctGuess = normGuess === normReal;

    // 2. Alias match (e.g. "nepo", "mvl", "vishy", "capa", "tal", "chucky", "shakh")
    if (!correctGuess) {
      correctGuess = aliases.some(alias => {
        const normAlias = normalizeStr(alias);
        return normGuess === normAlias || (normGuess.length >= 3 && normAlias === normGuess);
      });
    }

    // 3. Name token match (e.g. user types "Aronian", "Morphy", "Kasparov", "Giri", "Vidit", "Dubov", "Lasker")
    if (!correctGuess) {
      const realTokens = normReal.split(/\s+/).filter(t => t.length >= 2);
      const guessTokens = normGuess.split(/\s+/).filter(t => t.length >= 2);

      const tokenMatch = realTokens.some(token => 
        (token.length >= 3 && normGuess === token) || 
        (normGuess.length >= 4 && token.includes(normGuess)) ||
        (token.length >= 4 && normGuess.includes(token))
      );
      if (tokenMatch) correctGuess = true;

      // Also if all tokens typed by user are present in real name
      if (!correctGuess && guessTokens.length > 0 && guessTokens.every(gt => normReal.includes(gt))) {
        correctGuess = true;
      }
    }

    // 4. Substring fallback if at least 4 characters
    if (!correctGuess && normGuess.length >= 4 && (normReal.includes(normGuess) || normGuess.includes(normReal))) {
      correctGuess = true;
    }

    if (correctGuess) {
      haptics.success();
      try {
        const result = await submitPlayerGuess(user.uid, activeProfile, challenge, cluesUnlocked, true);
        const starKey = getSuperstarKey(challenge.name);
        setCompletedKeys(prev => prev.includes(starKey) ? prev : [...prev, starKey]);
        setIsCurrentCompleted(true);
        setGuessCorrectly(true);
        setHasSubmitted(true);
        if (result.alreadyCompleted) {
          setErrorMessage("Superstar was already completed previously. No duplicate XP awarded.");
        }
        await refreshProfile();
      } catch (err) {
        console.error(err);
        setErrorMessage("Could not record solve. Please try again.");
      } finally {
        setSubmitting(false);
      }
    } else {
      haptics.error();
      // Record wrong attempts locally
      if (!wrongAttempts.includes(guessInput.trim())) {
        setWrongAttempts([...wrongAttempts, guessInput.trim()]);
      }
      setGuessInput('');
      setSubmitting(false);

      // If they have unlocked all clues, this is their final attempt failure submit
      if (cluesUnlocked === 3) {
        try {
          await submitPlayerGuess(user.uid, activeProfile, challenge, cluesUnlocked, false);
          setGuessCorrectly(false);
          setHasSubmitted(true);
          await refreshProfile();
        } catch (err) {
          console.error(err);
        }
      } else {
        setErrorMessage("Incorrect guess! Don't fret—unlock another clue to gain clarity.");
      }
    }
  };

  const handleProgressClue = () => {
    if (cluesUnlocked < 3 && !hasSubmitted && !isCurrentCompleted) {
      haptics.selection();
      setCluesUnlocked(cluesUnlocked + 1);
      setErrorMessage(null);
    }
  };

  const getPointsValue = () => {
    if (cluesUnlocked === 1) return 150;
    if (cluesUnlocked === 2) return 100;
    return 50;
  };

  // Determine dynamic visual blur amount
  const getBlurPixels = () => {
    if (isCurrentCompleted) return 0;
    if (hasSubmitted && guessCorrectly) return 0;
    if (hasSubmitted && !guessCorrectly) return 0;
    if (cluesUnlocked === 1) return 24;
    if (cluesUnlocked === 2) return 12;
    return 4;
  };

  if (loading || authLoading) {
    return (
      <div className="min-h-screen bg-slate-950 text-white flex items-center justify-center">
        <div className="text-center space-y-4">
          <Loader2 className="w-10 h-10 animate-spin text-blue-500 mx-auto" />
          <p className="text-xs uppercase font-black text-slate-500 tracking-wider">Loading Superstar Puzzle...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-white pt-32 pb-24 relative overflow-hidden">
      {/* Decorative Blur Backgrounds */}
      <div className="absolute top-[20%] left-[-10%] w-[500px] h-[500px] bg-blue-500/5 rounded-full blur-[140px] pointer-events-none" />

      <div className="max-w-6xl mx-auto px-4 sm:px-6 relative z-10">
        
        {/* Progress & Grandmaster Browser */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
          <Link 
            to="/play-zone"
            className="inline-flex items-center gap-2 text-xs font-black uppercase text-slate-500 hover:text-white tracking-widest transition-colors"
          >
            <ArrowLeft className="w-4 h-4" /> Back to play zone
          </Link>

          {/* Mastery Progress Tracker */}
          <div className="flex items-center gap-3 bg-slate-900/80 border border-slate-800 px-4 py-2.5 rounded-2xl shadow-sm">
            <Trophy className="w-4 h-4 text-amber-400" />
            <div className="text-left">
              <div className="text-[10px] font-black uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                <span>Superstar Mastery:</span>
                <span className="text-white font-bold">{completedKeys.length}</span>
                <span className="text-slate-500">/</span>
                <span className="text-slate-300">{SEED_CHALLENGES.length} Solved</span>
              </div>
              <div className="w-36 sm:w-44 h-1.5 bg-slate-800 rounded-full mt-1 overflow-hidden">
                <div 
                  className="h-full bg-gradient-to-r from-blue-500 via-indigo-500 to-emerald-400 rounded-full transition-all duration-500"
                  style={{ width: `${Math.min(100, (completedKeys.length / Math.max(1, SEED_CHALLENGES.length)) * 100)}%` }}
                />
              </div>
            </div>
            {completedKeys.length >= SEED_CHALLENGES.length && (
              <span className="px-2 py-0.5 bg-amber-500/10 border border-amber-500/30 text-amber-400 text-[9px] font-black uppercase rounded-full">
                ALL MASTERED!
              </span>
            )}
          </div>

          {/* Quick Grandmaster Browser Controls */}
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              disabled={currentChallengeIndex <= 0}
              onClick={() => loadChallenge(currentChallengeIndex - 1)}
              className="px-3 py-2 bg-slate-900 border border-slate-800 hover:border-slate-700 disabled:opacity-40 disabled:hover:border-slate-800 text-slate-300 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer"
              title="Previous Grandmaster"
            >
              <ChevronLeft className="w-4 h-4" /> Prev
            </button>

            {/* Quick Selector Dropdown */}
            <div className="relative">
              <select
                value={currentChallengeIndex}
                onChange={(e) => loadChallenge(Number(e.target.value))}
                className="bg-slate-900 border border-slate-800 text-slate-200 text-xs font-bold py-2 px-3 pr-8 rounded-xl appearance-none cursor-pointer focus:outline-none focus:border-blue-500 transition-all max-w-[200px] truncate"
              >
                {SEED_CHALLENGES.map((ch, idx) => {
                  const isSolved = completedKeys.includes(getSuperstarKey(ch.name));
                  return (
                    <option key={idx} value={idx} className="bg-slate-900 text-white">
                      {isSolved ? `✓ #${idx + 1} ${ch.name} (Solved)` : `#${idx + 1} ????? (Available)`}
                    </option>
                  );
                })}
              </select>
              <Users className="w-3.5 h-3.5 text-slate-500 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>

            <button
              type="button"
              onClick={() => {
                const uncompleted = SEED_CHALLENGES
                  .map((ch, i) => ({ ch, i }))
                  .filter(({ ch }) => !completedKeys.includes(getSuperstarKey(ch.name)));
                if (uncompleted.length > 0) {
                  const pick = uncompleted[Math.floor(Math.random() * uncompleted.length)].i;
                  loadChallenge(pick);
                } else {
                  let randomIdx = Math.floor(Math.random() * SEED_CHALLENGES.length);
                  if (randomIdx === currentChallengeIndex && SEED_CHALLENGES.length > 1) {
                    randomIdx = (randomIdx + 1) % SEED_CHALLENGES.length;
                  }
                  loadChallenge(randomIdx);
                }
              }}
              className="px-3 py-2 bg-blue-600/10 border border-blue-500/20 hover:bg-blue-600/20 text-blue-400 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer"
              title="Random Grandmaster"
            >
              <Shuffle className="w-3.5 h-3.5" /> Next Star
            </button>

            <button
              type="button"
              disabled={currentChallengeIndex >= SEED_CHALLENGES.length - 1}
              onClick={() => loadChallenge(currentChallengeIndex + 1)}
              className="px-3 py-2 bg-slate-900 border border-slate-800 hover:border-slate-700 disabled:opacity-40 disabled:hover:border-slate-800 text-slate-300 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer"
              title="Next Grandmaster"
            >
              Next <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* All Mastered Grand Celebration Banner */}
        {allCompleted && (
          <div className="mb-8 p-6 rounded-3xl bg-gradient-to-r from-amber-500/15 via-yellow-500/10 to-amber-500/15 border border-amber-500/30 flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-2xl bg-amber-500/20 border border-amber-500/40 flex items-center justify-center text-amber-400 text-2xl shadow-lg shadow-amber-500/10 shrink-0">
                🏆
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-black uppercase tracking-widest text-amber-400 bg-amber-500/20 px-2.5 py-0.5 rounded-full border border-amber-500/30">
                    Grandmaster Hall of Fame
                  </span>
                  <span className="text-xs text-slate-300 font-bold">All 40 Solved!</span>
                </div>
                <p className="text-sm text-slate-200 font-semibold mt-1">
                  You have successfully identified and mastered all {SEED_CHALLENGES.length} Chess Superstars in the Academy! All available XP has been collected.
                </p>
              </div>
            </div>
            <Link
              to="/play-zone"
              className="px-5 py-2.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-black uppercase text-xs tracking-wider rounded-xl shadow-md whitespace-nowrap transition-all font-display shrink-0"
            >
              Play Zone Hub →
            </Link>
          </div>
        )}

        <div className="flex flex-col lg:flex-row gap-12 items-start">
          
          {/* Left Side: Dynamic blurred canvas and image */}
          <div className="w-full lg:w-1/2 space-y-6">
            <div className="relative group">
              <div className="absolute -inset-4 bg-blue-500/10 rounded-3xl blur-2xl transition-all" />
              <div className="relative glass-card border-slate-800 overflow-hidden rounded-3xl aspect-[4/5] bg-slate-900/50 flex items-center justify-center">
                {challenge && (
                  <img 
                    src={challenge.imageUrl} 
                    alt="Who is this chess superstar?" 
                    style={{ filter: `blur(${getBlurPixels()}px)` }}
                    onError={(e) => {
                      (e.target as HTMLImageElement).src = '/magnus_carlsen.jfif';
                    }}
                    className="w-full h-full object-cover transition-all duration-700 select-none pointer-events-none" 
                  />
                )}
                
                {/* Visual feedback filter overlays */}
                {hasSubmitted && (
                  <div className="absolute inset-0 bg-slate-950/40 backdrop-blur-none" />
                )}

                <div className="absolute inset-x-0 bottom-0 p-8 bg-gradient-to-t from-slate-950/90 via-slate-950/50 to-transparent">
                  <div className="flex items-center gap-2 mb-2">
                    <HelpCircle className="w-4 h-4 text-blue-400" />
                    <span className="text-[10px] font-black text-white uppercase tracking-widest">GUESS THE CHOP</span>
                  </div>
                  <div className="text-3xl font-display font-black text-white italic uppercase tracking-tighter">
                    {hasSubmitted ? challenge?.name : '????? ?????'}
                  </div>
                  <div className="text-sm font-medium text-slate-400 mt-1">
                    {hasSubmitted ? 'Solution Revealed' : `Clue Tier: ${cluesUnlocked} of 3`}
                  </div>
                </div>
              </div>
            </div>

            {/* Score / rewards values info block */}
            <div className="grid grid-cols-3 gap-4">
              {[150, 100, 75].map((points, index) => {
                const tier = index + 1;
                const isCurrentTier = cluesUnlocked === tier;
                return (
                  <div 
                    key={tier}
                    className={`p-4 rounded-xl border text-center transition-all ${
                      isCurrentTier && !hasSubmitted
                        ? 'border-blue-500 bg-blue-500/10 text-blue-400 shadow-md shadow-blue-500/10 scale-102'
                        : 'border-slate-850 bg-slate-900/40 text-slate-500'
                    }`}
                  >
                    <div className="text-[9px] font-black uppercase tracking-wider mb-1">CLUE {tier}</div>
                    <div className="text-lg font-display font-black italic">+{points} XP</div>
                  </div>
                );
              })}
            </div>

            {/* Economy details */}
            <div className="p-3.5 rounded-2xl bg-slate-900/50 border border-slate-800 flex flex-wrap items-center justify-between text-[10px] font-black uppercase tracking-wider gap-2">
              <span className="text-amber-400">🎟️ Entry Fee: 150 XP</span>
              <span className="text-slate-400">❌ Incorrect / Give up: -150 XP</span>
            </div>

            {userProfile && userProfile.points < 150 && (
              <div className="p-3.5 rounded-2xl bg-rose-500/10 border border-rose-500/20 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs">
                <div className="text-rose-300 font-medium">
                  <strong className="text-rose-400 font-black uppercase">Low XP Warning:</strong> You have {userProfile.points} XP (Need 150 XP to play).
                </div>
                <Link
                  to="/play-zone/basics"
                  className="px-3.5 py-1.5 rounded-lg bg-green-500 hover:bg-green-400 text-slate-950 font-black uppercase tracking-wider text-[10px] whitespace-nowrap shadow-md"
                >
                  Play Free Game (+40 XP)
                </Link>
              </div>
            )}
          </div>

          {/* Right Side: Clues list and input guessing submissions */}
          <div className="w-full lg:w-1/2 space-y-8">
            <div>
              <div className="flex flex-wrap gap-2 mb-4">
                <span className="px-3 py-1 bg-blue-500/10 border border-blue-500/20 text-[10px] font-black uppercase tracking-widest text-blue-400 rounded-full">
                  CHALLENGE {currentChallengeIndex + 1} OF {SEED_CHALLENGES.length}
                </span>
                <span className="px-3 py-1 bg-slate-900 border border-slate-800 text-[10px] font-black uppercase tracking-widest text-slate-400 rounded-full">
                  LORE PROGRESSION
                </span>
              </div>
              <h2 className="text-4xl lg:text-5xl font-display font-black tracking-tight italic uppercase mt-4">
                WHO IS THE <span className="text-blue-500">CHESS STAR?</span>
              </h2>
              <p className="text-slate-400 mt-2 text-sm font-medium leading-relaxed">
                Read the details below, trigger and unlock extra clues if you get stumped, and claim the XP bounty when you identify the legendary Grandmaster!
              </p>
            </div>

            {errorMessage && (
              <div className="rounded-xl border border-blue-500/20 bg-blue-500/10 p-4 text-xs font-bold text-blue-400">
                {errorMessage}
              </div>
            )}

            {/* Clues layout */}
            <div className="space-y-4">
              {challenge?.clues.map((clue, idx) => {
                const isUnlocked = cluesUnlocked > idx;
                return (
                  <div 
                    key={idx}
                    className={`p-5 rounded-2xl border transition-all ${
                      isUnlocked 
                        ? 'border-slate-800 bg-slate-900/40 text-slate-300' 
                        : 'border-slate-900 bg-slate-950/10 opacity-30 cursor-not-allowed select-none'
                    }`}
                  >
                    <div className="flex justify-between items-center mb-2">
                      <span className="text-[10px] font-black uppercase text-blue-400 tracking-wider">Clue #{idx + 1}</span>
                      {!isUnlocked && (
                        <span className="text-[9px] font-black text-slate-500 uppercase flex items-center gap-1">
                          <Eye className="w-3.5 h-3.5" /> Faded
                        </span>
                      )}
                    </div>
                    {isUnlocked ? (
                      <p className="text-sm font-medium leading-relaxed">{clue}</p>
                    ) : (
                      <p className="text-xs text-slate-600 font-semibold italic">Unlock this clue below to reveal next criteria...</p>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Input and interactive controls */}
            {isCurrentCompleted ? (
              // Dedicated Mastered & Solved State Card
              <motion.div
                initial={{ opacity: 0, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                className="space-y-6"
              >
                <div className="p-6 rounded-2xl border border-emerald-500/30 bg-emerald-950/20 shadow-xl shadow-emerald-500/5">
                  <div className="flex items-center gap-3.5 mb-3">
                    <div className="p-2.5 rounded-xl bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                      <CheckCircle2 className="w-6 h-6" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] font-black uppercase tracking-wider text-emerald-400 bg-emerald-500/15 px-2.5 py-0.5 rounded-md border border-emerald-500/30">
                          SOLVED & MASTERED
                        </span>
                        <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">
                          XP Bounty Awarded
                        </span>
                      </div>
                      <h4 className="font-display font-black uppercase italic text-xl text-white mt-1">
                        {challenge?.name}
                      </h4>
                    </div>
                  </div>

                  <p className="text-xs text-slate-300 font-medium leading-relaxed bg-slate-900/60 p-3.5 rounded-xl border border-slate-800">
                    <strong className="text-emerald-400">Mastery Locked:</strong> You have already successfully identified this Chess Superstar! To preserve competitive fairness on the global leaderboard and prevent daily memorization farming, completed superstars cannot be replayed for duplicate XP.
                  </p>
                </div>

                <div className="flex flex-col sm:flex-row gap-4 justify-between items-center bg-slate-900/40 border border-slate-850 p-6 rounded-2xl">
                  <div className="space-y-1">
                    <span className="text-[9px] font-black uppercase text-slate-500 tracking-wider">ROSTER STATUS</span>
                    <div className="font-display font-black uppercase italic text-sm text-slate-300">
                      {completedKeys.length} of {SEED_CHALLENGES.length} Mastered
                    </div>
                  </div>
                  <div className="flex gap-3 w-full sm:w-auto">
                    <Link 
                      to="/play-zone"
                      className="flex-1 sm:flex-initial text-center bg-slate-900 border border-slate-800 hover:text-white text-slate-400 font-black uppercase text-xs tracking-widest px-6 py-3.5 rounded-xl transition-all"
                    >
                      Back to Hub
                    </Link>
                    {!allCompleted ? (
                      <button
                        type="button"
                        onClick={() => {
                          const nextUnsolved = SEED_CHALLENGES.findIndex(
                            ch => !completedKeys.includes(getSuperstarKey(ch.name))
                          );
                          if (nextUnsolved !== -1) {
                            loadChallenge(nextUnsolved);
                          }
                        }}
                        className="flex-1 sm:flex-initial bg-gradient-to-r from-blue-600 to-indigo-600 hover:brightness-110 text-white font-black uppercase text-xs tracking-widest px-8 py-3.5 rounded-xl shadow-lg shadow-blue-500/15 transition-all text-center flex items-center justify-center gap-2 cursor-pointer font-bold"
                      >
                        Next Unsolved Star <ChevronRight className="w-4 h-4" />
                      </button>
                    ) : (
                      <div className="flex-1 sm:flex-initial flex items-center gap-2 px-6 py-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-400 text-xs font-black uppercase tracking-widest">
                        <Trophy className="w-4 h-4" /> All Solved!
                      </div>
                    )}
                  </div>
                </div>
              </motion.div>
            ) : !hasSubmitted ? (
              <div className="space-y-6">
                
                {/* Guess input form */}
                <form onSubmit={handleGuessSubmit} className="flex gap-3">
                  <input 
                    type="text"
                    required
                    placeholder="Enter full name (e.g., Garry Kasparov)..."
                    value={guessInput}
                    onChange={(e) => setGuessInput(e.target.value)}
                    className="flex-1 rounded-xl border border-slate-800 bg-slate-950 px-4 py-4 text-sm font-bold text-white placeholder-slate-700/80 focus:border-blue-500/50 focus:outline-none focus:ring-1 focus:ring-blue-500/30 transition-all"
                  />
                  <button
                    type="submit"
                    disabled={submitting || !guessInput.trim()}
                    className="bg-blue-600 hover:bg-blue-500 disabled:opacity-40 text-white font-black uppercase text-xs tracking-widest px-8 rounded-xl shadow-lg shadow-blue-500/15 transition-all flex items-center justify-center cursor-pointer font-bold"
                  >
                    {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Guess'}
                  </button>
                </form>

                {/* Unlock next clue buttons */}
                {cluesUnlocked < 3 && (
                  <button
                    type="button"
                    onClick={handleProgressClue}
                    className="w-full bg-slate-900 hover:bg-slate-850 hover:text-white border border-slate-800 py-4 rounded-xl text-xs font-black uppercase tracking-widest text-slate-400 transition-all flex items-center justify-center gap-2 cursor-pointer"
                  >
                    Unlock Clue #{cluesUnlocked + 1} <ChevronRight className="w-4 h-4 text-blue-400" />
                  </button>
                )}

                {/* Wrong attempts logs list */}
                {wrongAttempts.length > 0 && (
                  <div className="space-y-2">
                    <span className="text-[10px] font-black text-slate-600 uppercase tracking-widest block">Wrong guesses registration</span>
                    <div className="flex flex-wrap gap-2">
                      {wrongAttempts.map((wa, i) => (
                        <span key={i} className="px-3 py-1 bg-red-500/10 border border-red-500/20 text-[10px] font-black uppercase tracking-widest text-red-400 rounded-lg">
                          {wa}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              
              // End game visual cards
              <motion.div 
                initial={{ opacity: 0, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                className="space-y-6"
              >
                <div className={`p-6 rounded-2xl border ${
                  guessCorrectly 
                    ? 'border-green-500/20 bg-green-500/5 text-green-400' 
                    : 'border-red-500/20 bg-red-500/5 text-red-400'
                }`}>
                  <div className="flex items-center gap-3">
                    <div className={`p-2 rounded-xl ${
                      guessCorrectly ? 'bg-green-500/10' : 'bg-red-500/10'
                    }`}>
                      {guessCorrectly ? <CheckCircle className="w-6 h-6" /> : <XCircle className="w-6 h-6" />}
                    </div>
                    <div>
                      <h4 className="font-display font-black uppercase italic text-lg text-white">
                        {guessCorrectly ? `Correct Solution (+${getPointsValue()} XP)` : 'Failed Guess (0 XP)'}
                      </h4>
                      <p className="text-xs font-black uppercase tracking-wider text-slate-500 mt-0.5">
                        {guessCorrectly 
                          ? 'You correctly recognized the grandmaster!' 
                          : `The correct solution was ${challenge?.name}.`
                        }
                      </p>
                    </div>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row gap-4 justify-between items-center bg-slate-900/40 border border-slate-850 p-6 rounded-2xl">
                  <div className="space-y-1">
                    <span className="text-[9px] font-black uppercase text-slate-500 tracking-wider">CHALLENGE REFERENCE</span>
                    <div className="font-display font-black uppercase italic text-lg text-white">
                      {challenge?.name}
                    </div>
                  </div>
                  <div className="flex gap-3 w-full sm:w-auto">
                    <Link 
                      to="/play-zone"
                      className="flex-1 sm:flex-initial text-center bg-slate-900 border border-slate-800 hover:text-white text-slate-400 font-black uppercase text-xs tracking-widest px-6 py-3.5 rounded-xl transition-all"
                    >
                      Back to Hub
                    </Link>
                    {currentChallengeIndex < SEED_CHALLENGES.length - 1 ? (
                      <button
                        type="button"
                        onClick={() => {
                          const nextIdx = currentChallengeIndex + 1;
                          loadChallenge(nextIdx);
                        }}
                        className="flex-1 sm:flex-initial bg-blue-600 hover:bg-blue-500 text-white font-black uppercase text-xs tracking-widest px-8 py-3.5 rounded-xl shadow-lg shadow-blue-500/15 transition-all text-center flex items-center justify-center gap-2 cursor-pointer font-bold"
                      >
                        Next Guess <ChevronRight className="w-4 h-4" />
                      </button>
                    ) : (
                      <div className="flex-1 sm:flex-initial flex items-center gap-2 px-6 py-3.5 rounded-xl bg-green-500/10 border border-green-500/20 text-green-400 text-xs font-black uppercase tracking-widest">
                        <CheckCircle className="w-4 h-4" />
                        All {SEED_CHALLENGES.length} Completed!
                      </div>
                    )}
                  </div>
                </div>
              </motion.div>
            )}

          </div>

        </div>

      </div>
    </div>
  );
}
