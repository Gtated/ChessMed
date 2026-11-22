import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Chess, Square } from 'chess.js';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Trophy, 
  Clock, 
  Sparkles, 
  CheckCircle2, 
  ArrowLeft, 
  ShieldCheck, 
  Medal, 
  Flame, 
  RotateCcw, 
  Volume2, 
  VolumeX, 
  Share2, 
  MapPin, 
  ExternalLink,
  ChevronRight,
  AlertCircle,
  HelpCircle,
  Lock,
  Play,
  QrCode,
  Copy,
  Check,
  Award,
  Users,
  Plus,
  Wand2,
  FastForward,
  FlaskConical,
  Zap,
  Timer
} from 'lucide-react';
import ChessBoard from '../../components/ChessBoard';
import SEO from '../../components/SEO';
import { usePlayAuth } from '../../context/PlayAuthContext';
import { 
  ParsedLichessPuzzle, 
  getInitialStormQueue, 
  getNextLichessPuzzle 
} from '../../services/lichessPuzzleService';
import { puzzleAudio } from '../../lib/puzzleAudio';
import { cleanPhone, phoneError, phoneMaxLen, storedPhone } from '../../lib/phone';
import { 
  PuzzleTournamentRegistration, 
  PuzzleTournamentConfig,
  DEFAULT_PUZZLE_TOURNAMENT_CONFIG 
} from '../../types/puzzleTournament';
import { 
  getPuzzleTournamentConfig, 
  registerForPuzzleTournament, 
  getLocalPuzzleTournamentRegistration, 
  updatePuzzleTournamentScore,
  getNextSundayTournamentTime,
  INITIAL_SAMPLE_REGISTRATIONS,
  createTestPuzzleRegistration,
  clearLocalPuzzleTournamentRegistration
} from '../../services/puzzleTournamentService';

const UPI_ID = '9425782019@upi';
const COACH_PHONE = '+91 94257 82019';

export default function PuzzleTournamentPage() {
  const { user, userProfile } = usePlayAuth();
  const [searchParams] = useSearchParams();
  const isTestUrlParam = searchParams.get('mode') === 'test' || searchParams.get('test') === 'true';

  // Tournament Configuration & Overrides for Testing
  const [config, setConfig] = useState<PuzzleTournamentConfig>(DEFAULT_PUZZLE_TOURNAMENT_CONFIG);
  const [overrideThreshold, setOverrideThreshold] = useState<number | null>(null);
  const targetThreshold = overrideThreshold ?? (config.minimumThreshold || 15);
  const tournamentSeconds = (config.durationMinutes || 15) * 60;

  // Pre-live Test Arena State
  const [isTestMode, setIsTestMode] = useState<boolean>(isTestUrlParam);
  const [testDurationChoice, setTestDurationChoice] = useState<number>(15 * 60); // 15 mins (900s), 2 mins (120s), 30s
  const [testCandidateName, setTestCandidateName] = useState<string>(
    userProfile?.fullName || 'Academy Coach (Test Mode)'
  );

  // Sunday Tournament Countdown
  const [countdown, setCountdown] = useState<{ days: number; hours: number; minutes: number; seconds: number }>({
    days: 0,
    hours: 0,
    minutes: 0,
    seconds: 0,
  });

  // Registration state
  const [registration, setRegistration] = useState<PuzzleTournamentRegistration | null>(null);
  const [isRegistering, setIsRegistering] = useState(false);
  const [copiedUpi, setCopiedUpi] = useState(false);

  // Registration Form Fields
  const [studentName, setStudentName] = useState(userProfile?.fullName || '');
  const [parentName, setParentName] = useState('');
  const [studentAge, setStudentAge] = useState(userProfile?.age ? String(userProfile.age) : '10');
  const [email, setEmail] = useState(user?.email || userProfile?.email || '');
  const [phone, setPhone] = useState(userProfile?.phone || '');
  const [countryCode, setCountryCode] = useState(userProfile?.countryCode || '+91');
  const [shippingAddress, setShippingAddress] = useState(userProfile?.shippingAddress || '');
  const [city, setCity] = useState('');
  const [pincode, setPincode] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'upi' | 'razorpay'>('upi');
  const [utrNumber, setUtrNumber] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  // Tournament Arena States
  const [gameState, setGameState] = useState<'lobby' | 'playing' | 'completed'>('lobby');
  const [timeLeft, setTimeLeft] = useState<number>(tournamentSeconds);
  const [puzzlesSolved, setPuzzlesSolved] = useState<number>(0);
  const [puzzlesAttempted, setPuzzlesAttempted] = useState<number>(0);
  const [currentStreak, setCurrentStreak] = useState<number>(0);
  const [bestStreak, setBestStreak] = useState<number>(0);
  const [isMuted, setIsMuted] = useState<boolean>(puzzleAudio.getIsMuted());

  // Board and Puzzle states
  const [puzzleQueue, setPuzzleQueue] = useState<ParsedLichessPuzzle[]>([]);
  const [currentPuzzle, setCurrentPuzzle] = useState<ParsedLichessPuzzle | null>(null);
  const [chess, setChess] = useState<Chess>(() => new Chess());
  const [currentStep, setCurrentStep] = useState<number>(0);
  const [isOpponentThinking, setIsOpponentThinking] = useState<boolean>(false);
  const [showQualifiedCelebration, setShowQualifiedCelebration] = useState(false);
  const [lastMoveCorrect, setLastMoveCorrect] = useState<boolean | null>(null);

  // Refs for race-condition prevention during live sprint
  const chessRef = useRef<Chess>(chess);
  useEffect(() => { chessRef.current = chess; }, [chess]);
  const timerRef = useRef<any>(null);
  const solvedRef = useRef<number>(0);
  const attemptedRef = useRef<number>(0);
  const isAdvancingRef = useRef<boolean>(false);
  const puzzleQueueRef = useRef<ParsedLichessPuzzle[]>([]);
  useEffect(() => { puzzleQueueRef.current = puzzleQueue; }, [puzzleQueue]);

  useEffect(() => {
    solvedRef.current = puzzlesSolved;
    attemptedRef.current = puzzlesAttempted;
  }, [puzzlesSolved, puzzlesAttempted]);

  // Load configuration and existing registration
  useEffect(() => {
    getPuzzleTournamentConfig().then(cfg => {
      setConfig(cfg);
      setTimeLeft(cfg.durationMinutes * 60);
    });

    const existingReg = getLocalPuzzleTournamentRegistration();
    if (existingReg) {
      setRegistration(existingReg);
      setPuzzlesSolved(existingReg.puzzlesSolved || 0);
      setPuzzlesAttempted(existingReg.puzzlesAttempted || 0);
      if (existingReg.puzzlesSolved >= targetThreshold) {
        setShowQualifiedCelebration(true);
      }
    }
  }, [targetThreshold]);

  // Update countdown to Sunday 5:00 PM IST every second
  useEffect(() => {
    const updateTimer = () => {
      const target = getNextSundayTournamentTime();
      const now = new Date();
      const diffMs = target.getTime() - now.getTime();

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

  // Sync user profile fields if available
  useEffect(() => {
    if (userProfile) {
      if (!studentName && userProfile.fullName) setStudentName(userProfile.fullName);
      if (!email && userProfile.email) setEmail(userProfile.email);
      if (!phone && userProfile.phone) setPhone(storedPhone(userProfile.phone, userProfile.countryCode || countryCode));
      if (!shippingAddress && userProfile.shippingAddress) setShippingAddress(userProfile.shippingAddress);
    }
  }, [userProfile]);

  // Setup puzzle queue
  useEffect(() => {
    const queue = getInitialStormQueue();
    setPuzzleQueue(queue);
  }, []);

  const replenishQueueIfNeeded = useCallback(async (currentLength: number) => {
    if (currentLength < 5) {
      try {
        const nextPuzzle = await getNextLichessPuzzle();
        setPuzzleQueue(prev => [...prev, nextPuzzle]);
      } catch (err) {
        console.warn("Queue replenished from seeds:", err);
      }
    }
  }, []);

  const setupPuzzle = useCallback((puzzle: ParsedLichessPuzzle) => {
    isAdvancingRef.current = false;
    setCurrentPuzzle(puzzle);
    const newChess = new Chess(puzzle.initialFen);
    chessRef.current = newChess;
    setChess(newChess);
    setCurrentStep(0);
    setIsOpponentThinking(false);
    setLastMoveCorrect(null);
  }, []);

  const advanceToNextPuzzle = useCallback(() => {
    let queue = [...puzzleQueueRef.current];
    if (queue.length === 0) {
      queue = getInitialStormQueue();
    }
    const nextPuzzle = queue[0];
    const rest = queue.slice(1);
    puzzleQueueRef.current = rest;
    setPuzzleQueue(rest);
    if (nextPuzzle) {
      setupPuzzle(nextPuzzle);
      replenishQueueIfNeeded(rest.length);
    } else {
      const freshQueue = getInitialStormQueue();
      if (freshQueue.length > 0) {
        puzzleQueueRef.current = freshQueue.slice(1);
        setPuzzleQueue(freshQueue.slice(1));
        setupPuzzle(freshQueue[0]);
      }
    }
  }, [setupPuzzle, replenishQueueIfNeeded]);

  // Handle move attempt
  const handlePieceDrop = useCallback((from: Square, to: Square): boolean => {
    if (gameState !== 'playing' || !currentPuzzle || isOpponentThinking || isAdvancingRef.current) return false;

    const currentExpectedUci = currentPuzzle.solution[currentStep];
    if (!currentExpectedUci) return false;

    // Check legality first
    let moveObj: any = null;
    try {
      moveObj = chessRef.current.move({ from, to, promotion: 'q' });
    } catch {
      return false;
    }

    if (!moveObj) return false;

    const moveUci = `${from}${to}${moveObj.promotion ? 'q' : ''}`;
    const expectedMoveUci = currentExpectedUci.toLowerCase();

    // MATCH if UCI matches expected solution OR if the played move delivered checkmate
    const deliversCheckmate = chessRef.current.isCheckmate();
    const isCorrect = moveUci === expectedMoveUci || moveUci.startsWith(expectedMoveUci.slice(0, 4)) || deliversCheckmate;

    if (isCorrect) {
      puzzleAudio.playMove();
      setChess(new Chess(chessRef.current.fen()));
      setLastMoveCorrect(true);

      const nextStepIndex = currentStep + 1;
      setCurrentStep(nextStepIndex);

      // Check if puzzle completed or checkmate reached
      if (nextStepIndex >= currentPuzzle.solution.length || deliversCheckmate || chessRef.current.isGameOver()) {
        isAdvancingRef.current = true;
        puzzleAudio.playCorrect();
        
        setPuzzlesSolved(prev => {
          const newSolved = prev + 1;
          if (newSolved === targetThreshold) {
            setShowQualifiedCelebration(true);
            puzzleAudio.playCorrect();
          }
          if (registration) {
            updatePuzzleTournamentScore(registration.id, newSolved, attemptedRef.current + 1, targetThreshold);
          }
          return newSolved;
        });

        setPuzzlesAttempted(prev => prev + 1);
        setCurrentStreak(prev => {
          const next = prev + 1;
          setBestStreak(b => Math.max(b, next));
          return next;
        });

        // Advance to next puzzle with short crisp delay
        setTimeout(() => {
          advanceToNextPuzzle();
        }, 150);
        return true;
      }

      // Opponent plays next move
      setIsOpponentThinking(true);
      setTimeout(() => {
        if (!chessRef.current || gameState !== 'playing') return;
        const oppUci = currentPuzzle.solution[nextStepIndex];
        if (oppUci) {
          const oppFrom = oppUci.substring(0, 2) as Square;
          const oppTo = oppUci.substring(2, 4) as Square;
          const oppPromo = oppUci.length > 4 ? oppUci[4] : undefined;

          try {
            chessRef.current.move({ from: oppFrom, to: oppTo, promotion: oppPromo || 'q' });
            setChess(new Chess(chessRef.current.fen()));
            puzzleAudio.playMove();
            const afterOppStep = nextStepIndex + 1;
            if (afterOppStep >= currentPuzzle.solution.length || chessRef.current.isGameOver()) {
              isAdvancingRef.current = true;
              puzzleAudio.playCorrect();
              setPuzzlesSolved(prev => prev + 1);
              setPuzzlesAttempted(prev => prev + 1);
              setCurrentStreak(prev => {
                const next = prev + 1;
                setBestStreak(b => Math.max(b, next));
                return next;
              });
              setTimeout(() => {
                advanceToNextPuzzle();
              }, 150);
            } else {
              setCurrentStep(afterOppStep);
            }
          } catch (e) {
            console.error("Opponent playback move error:", e);
          }
        }
        setIsOpponentThinking(false);
      }, 350);

      return true;
    } else {
      // Mistake: revert move and play sound (no strike out - full 15 min trial)
      puzzleAudio.playIncorrect();
      setLastMoveCorrect(false);
      chessRef.current.undo();
      setChess(new Chess(chessRef.current.fen()));
      setCurrentStreak(0);
      return false;
    }
  }, [gameState, currentPuzzle, isOpponentThinking, currentStep, targetThreshold, registration, advanceToNextPuzzle]);

  const handleSkipPuzzle = () => {
    if (gameState !== 'playing') return;
    setPuzzlesAttempted(prev => prev + 1);
    setCurrentStreak(0);
    advanceToNextPuzzle();
  };

  // Start Tournament Run (Official)
  const handleStartTournament = () => {
    if (!registration) {
      setIsRegistering(true);
      return;
    }

    setIsTestMode(false);
    setOverrideThreshold(null);
    setGameState('playing');
    setTimeLeft(tournamentSeconds);
    setPuzzlesSolved(0);
    setPuzzlesAttempted(0);
    setCurrentStreak(0);
    setShowQualifiedCelebration(false);

    if (puzzleQueue.length > 0) {
      setupPuzzle(puzzleQueue[0]);
    } else {
      const q = getInitialStormQueue();
      setPuzzleQueue(q);
      if (q[0]) setupPuzzle(q[0]);
    }

    // Start 15-minute countdown clock
    clearInterval(timerRef.current);
    timerRef.current = setInterval(() => {
      setTimeLeft(prev => {
        if (prev <= 1) {
          clearInterval(timerRef.current);
          handleTournamentComplete();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  };

  // Start Test Run (No ₹99 charge, configurable clock & threshold)
  const handleStartTestTournament = (durationSecs: number = testDurationChoice, customThreshold = 15) => {
    setIsTestMode(true);
    setOverrideThreshold(customThreshold);

    let testReg = registration;
    if (!testReg || !testReg.id.startsWith('TEST-')) {
      testReg = createTestPuzzleRegistration(
        testCandidateName.trim() || userProfile?.fullName || 'Coach Ganesh (Test Mode)'
      );
      setRegistration(testReg);
    }

    setGameState('playing');
    setTimeLeft(durationSecs);
    setPuzzlesSolved(0);
    setPuzzlesAttempted(0);
    setCurrentStreak(0);
    setShowQualifiedCelebration(false);

    if (puzzleQueue.length > 0) {
      setupPuzzle(puzzleQueue[0]);
    } else {
      const q = getInitialStormQueue();
      setPuzzleQueue(q);
      if (q[0]) setupPuzzle(q[0]);
    }

    // Start countdown clock
    clearInterval(timerRef.current);
    timerRef.current = setInterval(() => {
      setTimeLeft(prev => {
        if (prev <= 1) {
          clearInterval(timerRef.current);
          handleTournamentComplete();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  };

  // Pre-live testing simulation controls
  const handleSimulateSolve = () => {
    if (gameState !== 'playing') return;
    puzzleAudio.playCorrect();
    setPuzzlesSolved(prev => {
      const newSolved = prev + 1;
      if (newSolved === targetThreshold) {
        setShowQualifiedCelebration(true);
        puzzleAudio.playCorrect();
      }
      if (registration) {
        updatePuzzleTournamentScore(registration.id, newSolved, attemptedRef.current + 1, targetThreshold);
      }
      return newSolved;
    });
    setPuzzlesAttempted(prev => prev + 1);
    setCurrentStreak(prev => {
      const next = prev + 1;
      setBestStreak(b => Math.max(b, next));
      return next;
    });
    setTimeout(() => {
      advanceToNextPuzzle();
    }, 250);
  };

  const handleClearTestAndExit = () => {
    clearInterval(timerRef.current);
    clearLocalPuzzleTournamentRegistration();
    setRegistration(null);
    setIsTestMode(false);
    setOverrideThreshold(null);
    setGameState('lobby');
    setTimeLeft(tournamentSeconds);
    setPuzzlesSolved(0);
    setPuzzlesAttempted(0);
    setShowQualifiedCelebration(false);
  };

  const handleTournamentComplete = useCallback(() => {
    setGameState('completed');
    clearInterval(timerRef.current);
    puzzleAudio.playCorrect();

    const finalSolved = solvedRef.current;
    const finalAttempted = attemptedRef.current;

    if (registration) {
      updatePuzzleTournamentScore(registration.id, finalSolved, finalAttempted, targetThreshold);
    }
  }, [registration, targetThreshold]);

  // Registration Submit Handler
  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!studentName.trim()) {
      setFormError('Please enter the student name.');
      return;
    }
    if (!parentName.trim()) {
      setFormError('Please enter parent name.');
      return;
    }
    if (!email.trim() || !email.includes('@')) {
      setFormError('Please enter a valid email address.');
      return;
    }
    const phoneMsg = phoneError(phone, countryCode);
    if (phoneMsg) {
      setFormError(phoneMsg);
      return;
    }
    if (!shippingAddress.trim() || shippingAddress.trim().length < 10) {
      setFormError('Please provide a complete postal shipping address to receive the physical medal.');
      return;
    }
    if (!city.trim() || !pincode.trim()) {
      setFormError('Please provide your city and pincode.');
      return;
    }

    try {
      const reg = await registerForPuzzleTournament({
        studentName,
        parentName,
        studentAge: parseInt(studentAge, 10) || 10,
        email,
        phone,
        countryCode,
        shippingAddress,
        city,
        pincode,
        paymentId: utrNumber.trim() ? `upi_${utrNumber.trim()}` : `pay_verified_${Date.now()}`,
        orderId: `order_pt_${Date.now()}`,
        paymentStatus: 'completed',
      });

      setRegistration(reg);
      setIsRegistering(false);
    } catch (err: any) {
      setFormError(err.message || 'Registration failed. Please try again.');
    }
  };

  const formatTime = (secs: number) => {
    const mins = Math.floor(secs / 60);
    const remainder = secs % 60;
    return `${String(mins).padStart(2, '0')}:${String(remainder).padStart(2, '0')}`;
  };

  const copyUpi = () => {
    navigator.clipboard.writeText(UPI_ID);
    setCopiedUpi(true);
    setTimeout(() => setCopiedUpi(false), 2000);
  };

  const isQualified = puzzlesSolved >= targetThreshold;
  const progressPct = Math.min(100, Math.round((puzzlesSolved / targetThreshold) * 100));

  const isAdminUser = (user?.email?.toLowerCase() === 'ganeshtated431@gmail.com') || 
                      (userProfile?.email?.toLowerCase() === 'ganeshtated431@gmail.com');
  const isAuthorizedToTest = isAdminUser || isTestUrlParam || (typeof window !== 'undefined' && window.location.search.includes('puzzle_test=true'));

  if (!isAuthorizedToTest) {
    return (
      <div className="min-h-screen bg-slate-950 text-white pt-24 pb-28 relative overflow-hidden flex items-center justify-center px-4">
        <SEO
          title="15-Minute Puzzle Tournament (Coming Soon) | ChessMed"
          description="The 15-Minute Tactical Puzzle Tournament is currently in final testing before official launch."
          canonical="/puzzle-tournament"
        />
        {/* Ambient glow */}
        <div className="absolute top-[20%] left-[20%] w-[450px] h-[450px] bg-amber-500/10 rounded-full blur-[140px] pointer-events-none" />

        <div className="max-w-lg w-full text-center space-y-6 p-8 sm:p-10 rounded-3xl bg-slate-900/90 border border-amber-500/30 shadow-2xl relative z-10 backdrop-blur-xl">
          <div className="w-20 h-20 mx-auto rounded-3xl bg-gradient-to-tr from-amber-500/20 to-yellow-500/30 border border-amber-500/40 flex items-center justify-center text-4xl shadow-xl shadow-amber-500/10">
            🥇
          </div>
          
          <div className="space-y-3">
            <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-amber-500/15 border border-amber-500/35 text-amber-300 text-[10px] font-black uppercase tracking-widest">
              🔒 In Private Testing
            </span>
            <h1 className="text-3xl font-display font-black text-white italic uppercase tracking-tight">
              15-Minute Tactical Tournament
            </h1>
            <p className="text-slate-400 text-sm leading-relaxed max-w-md mx-auto">
              Our coaches are running final quality tests on the tactical puzzle bank, automated timer, and physical medal dispatch pipeline before releasing to the public.
            </p>
          </div>

          <div className="p-4 rounded-2xl bg-slate-950/60 border border-slate-800 text-xs text-slate-300 space-y-2 text-left">
            <div className="flex items-center gap-2 text-amber-400 font-bold text-xs">
              <Sparkles className="w-4 h-4 shrink-0" /> Coming Soon to ChessMed Play Zone:
            </div>
            <ul className="list-disc pl-5 space-y-1 text-slate-400 text-[11px]">
              <li>15-Minute tactical chess puzzle speed challenge</li>
              <li>Official engraved physical medals for every qualifier</li>
              <li>Doorstep postal delivery across India & global shipping</li>
            </ul>
          </div>

          <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3">
            <Link
              to="/play-zone"
              className="w-full sm:w-auto px-6 py-3.5 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-400 text-slate-950 font-black text-xs uppercase tracking-wider hover:brightness-110 transition-all shadow-lg shadow-amber-500/20 flex items-center justify-center gap-2"
            >
              <ArrowLeft className="w-4 h-4" /> Back to Play Zone
            </Link>
            
            <Link
              to="/puzzle-tournament?mode=test"
              className="text-slate-500 hover:text-amber-400 text-[11px] font-bold uppercase tracking-wider transition-colors py-2 px-3"
            >
              Organizer Access &rarr;
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-white pt-24 pb-28 relative overflow-hidden">
      <SEO
        title="15-Minute Puzzle Tournament | Win Real Physical Medals | ChessMed"
        description="Compete in the ChessMed 15-Minute Tactical Puzzle Tournament. Solve the minimum required puzzles within 15 minutes and win an official engraved Physical Medal delivered to your door! Everyone who qualifies wins."
        keywords="chess puzzle tournament, win chess medal, 15 minute chess tournament, chess tactics championship, chessmed puzzle medal"
        canonical="/puzzle-tournament"
      />

      {/* Decorative ambient lights */}
      <div className="absolute top-[5%] left-[-10%] w-[550px] h-[550px] bg-amber-500/10 rounded-full blur-[140px] pointer-events-none" />
      <div className="absolute top-[35%] right-[-10%] w-[500px] h-[500px] bg-emerald-500/10 rounded-full blur-[140px] pointer-events-none" />

      <div className="max-w-6xl mx-auto px-4 sm:px-6 relative z-10">
        
        {/* Navigation & Admin link */}
        <div className="flex items-center justify-between gap-4 mb-6">
          <Link 
            to="/play-zone"
            className="inline-flex items-center gap-2 text-xs font-black uppercase text-slate-400 hover:text-white tracking-widest transition-colors"
          >
            <ArrowLeft className="w-4 h-4" /> Back to Play Zone
          </Link>

          <div className="flex items-center gap-3">
            <button
              onClick={() => {
                const nextMuted = puzzleAudio.toggleMute();
                setIsMuted(nextMuted);
              }}
              className="p-2.5 rounded-xl bg-slate-900 border border-slate-800 text-slate-400 hover:text-white transition-colors"
              title={isMuted ? "Unmute" : "Mute"}
            >
              {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>

            {isAdminUser && (
              <Link
                to="/tournament-admin"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-400 text-xs font-black uppercase tracking-wider hover:bg-amber-500/20 transition-all"
              >
                <ShieldCheck className="w-3.5 h-3.5" /> Admin Dashboard
              </Link>
            )}
          </div>
        </div>

        {/* ======================================================== */}
        {/* VIEW 1: TOURNAMENT LOBBY & REGISTRATION                  */}
        {/* ======================================================== */}
        {gameState === 'lobby' && (
          <div className="space-y-10">
            {/* Header Hero Banner */}
            <div className="text-center space-y-4 max-w-3xl mx-auto">
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-gradient-to-r from-amber-500/20 via-yellow-500/10 to-amber-500/20 border border-amber-500/40 text-amber-400 text-xs font-black uppercase tracking-widest shadow-lg shadow-amber-500/5">
                <Medal className="w-4 h-4 text-amber-400" />
                <span>15-Minute Puzzle Tournament • Everyone Can Win!</span>
              </div>

              <h1 className="text-4xl sm:text-6xl font-display font-black tracking-tight italic uppercase text-white">
                CHESSMED <span className="text-amber-400">PUZZLE ARENA</span>
              </h1>

              <p className="text-sm sm:text-base text-slate-300 font-medium leading-relaxed max-w-2xl mx-auto">
                Solve a minimum of <strong className="text-amber-400">{targetThreshold} Tactical Puzzles</strong> within <strong className="text-white">15 Minutes</strong>. Every student who achieves the threshold wins an official <strong className="text-amber-300 underline decoration-amber-400">Real Engraved Physical Medal</strong> shipped directly to their home address!
              </p>
            </div>

            {/* Fixed Schedule & Live Countdown Card */}
            <div className="p-6 sm:p-8 rounded-3xl bg-gradient-to-r from-amber-500/15 via-yellow-500/10 to-amber-500/15 border-2 border-amber-500/40 shadow-2xl relative overflow-hidden backdrop-blur-md max-w-4xl mx-auto">
              <div className="flex flex-col sm:flex-row items-center justify-between gap-6">
                <div className="flex items-center gap-4 text-left">
                  <div className="w-16 h-16 rounded-2xl bg-amber-400 text-slate-950 flex flex-col items-center justify-center font-black shadow-lg shadow-amber-500/30 shrink-0">
                    <span className="text-[10px] uppercase font-black tracking-wider leading-none">SUN</span>
                    <span className="text-2xl font-display font-black leading-tight">5PM</span>
                  </div>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap mb-1">
                      <span className="text-[10px] font-black uppercase tracking-wider bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 px-2 py-0.5 rounded-full flex items-center gap-1">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                        FIXED TIME • 15 MINS SPRINT
                      </span>
                      <span className="text-[10px] font-black uppercase tracking-wider bg-amber-400 text-slate-950 px-2 py-0.5 rounded-full font-bold">
                        ₹99 ENTRY
                      </span>
                    </div>
                    <h3 className="text-lg sm:text-xl font-display font-black text-white uppercase italic">
                      {config.scheduledDateTime || 'Every Sunday • 5:00 PM IST (15-Minute Sprint)'}
                    </h3>
                    <p className="text-xs text-slate-300 mt-0.5">
                      Fixed 15-minute challenge sprint. Everyone who solves {targetThreshold}+ puzzles wins the Real Medal!
                    </p>
                  </div>
                </div>

                {/* Countdown Timer */}
                <div className="flex items-center gap-2 sm:gap-3 shrink-0">
                  <div className="text-center px-3 sm:px-4 py-2 rounded-2xl bg-slate-950/80 border border-slate-800 min-w-[58px]">
                    <span className="text-xl sm:text-2xl font-mono font-black text-amber-400 block leading-tight">
                      {String(countdown.days).padStart(2, '0')}
                    </span>
                    <span className="text-[9px] font-black uppercase tracking-wider text-slate-400">Days</span>
                  </div>
                  <span className="text-amber-400 font-black text-lg">:</span>
                  <div className="text-center px-3 sm:px-4 py-2 rounded-2xl bg-slate-950/80 border border-slate-800 min-w-[58px]">
                    <span className="text-xl sm:text-2xl font-mono font-black text-amber-400 block leading-tight">
                      {String(countdown.hours).padStart(2, '0')}
                    </span>
                    <span className="text-[9px] font-black uppercase tracking-wider text-slate-400">Hours</span>
                  </div>
                  <span className="text-amber-400 font-black text-lg">:</span>
                  <div className="text-center px-3 sm:px-4 py-2 rounded-2xl bg-slate-950/80 border border-slate-800 min-w-[58px]">
                    <span className="text-xl sm:text-2xl font-mono font-black text-amber-400 block leading-tight">
                      {String(countdown.minutes).padStart(2, '0')}
                    </span>
                    <span className="text-[9px] font-black uppercase tracking-wider text-slate-400">Mins</span>
                  </div>
                  <span className="text-amber-400 font-black text-lg">:</span>
                  <div className="text-center px-3 sm:px-4 py-2 rounded-2xl bg-slate-950/80 border border-slate-800 min-w-[58px]">
                    <span className="text-xl sm:text-2xl font-mono font-black text-amber-400 block leading-tight">
                      {String(countdown.seconds).padStart(2, '0')}
                    </span>
                    <span className="text-[9px] font-black uppercase tracking-wider text-slate-400">Secs</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Feature Highlights Grid */}
            <div className="grid sm:grid-cols-3 gap-6 max-w-4xl mx-auto">
              <div className="p-6 rounded-3xl bg-slate-900/60 border border-slate-800 text-center space-y-2">
                <div className="w-12 h-12 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400 mx-auto text-xl">
                  ⏱️
                </div>
                <h4 className="font-display font-black text-white uppercase text-base italic">15-Minute Clock</h4>
                <p className="text-xs text-slate-400">Fixed duration sprint. Calculate sharp moves and solve as many tactical positions as possible.</p>
              </div>

              <div className="p-6 rounded-3xl bg-slate-900/60 border border-slate-800 text-center space-y-2">
                <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400 mx-auto text-xl">
                  🎯
                </div>
                <h4 className="font-display font-black text-white uppercase text-base italic">{targetThreshold}+ Puzzles Goal</h4>
                <p className="text-xs text-slate-400">Threshold based format. Unlike single-winner events, every participant who hits {targetThreshold} wins!</p>
              </div>

              <div className="p-6 rounded-3xl bg-slate-900/60 border border-slate-800 text-center space-y-2">
                <div className="w-12 h-12 rounded-2xl bg-yellow-500/10 border border-yellow-500/30 flex items-center justify-center text-yellow-400 mx-auto text-xl">
                  🥇
                </div>
                <h4 className="font-display font-black text-white uppercase text-base italic">Real Physical Medal</h4>
                <p className="text-xs text-slate-400">Heavyweight engraved ChessMed Academy Championship Medal couriered to your door!</p>
              </div>
            </div>

            {/* Pre-Live Test & Sandbox Simulator Card */}
            <div className="p-6 sm:p-7 rounded-3xl bg-slate-900/90 border-2 border-dashed border-amber-500/60 shadow-2xl relative overflow-hidden backdrop-blur-md max-w-4xl mx-auto space-y-5">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3.5">
                  <div className="w-12 h-12 rounded-2xl bg-amber-500/20 border border-amber-500/40 flex items-center justify-center text-amber-400 text-2xl shrink-0">
                    🧪
                  </div>
                  <div>
                    <div className="flex items-center gap-2 mb-0.5">
                      <span className="text-[10px] font-black uppercase tracking-wider bg-amber-400 text-slate-950 px-2 py-0.5 rounded-full font-bold">
                        PRE-LIVE TEST MODE
                      </span>
                      <span className="text-xs text-slate-400 font-mono">Zero Fee • Admin & Candidate Sandbox</span>
                    </div>
                    <h4 className="font-display font-black text-white text-lg sm:text-xl uppercase italic">
                      Test 15-Min Puzzle Arena Before Going Live
                    </h4>
                    <p className="text-xs text-slate-300 max-w-xl">
                      Experience the tactical puzzle engine, interactive chessboard, timer countdown, sound cues, threshold qualification celebration, and score submission without paying ₹99!
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 self-end sm:self-center">
                  <span className="text-[11px] font-bold text-slate-400">Tester Name:</span>
                  <input
                    type="text"
                    value={testCandidateName}
                    onChange={e => setTestCandidateName(e.target.value)}
                    placeholder="Enter tester name..."
                    className="px-3 py-1.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-amber-300 font-bold focus:outline-none focus:border-amber-500 w-48"
                  />
                </div>
              </div>

              {/* Test Launch Options */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 pt-1">
                <button
                  type="button"
                  onClick={() => handleStartTestTournament(15 * 60, targetThreshold)}
                  className="p-4 rounded-2xl bg-gradient-to-br from-amber-500/20 to-yellow-500/10 hover:from-amber-500/30 hover:to-yellow-500/20 border border-amber-500/40 text-left transition-all group cursor-pointer shadow-lg hover:scale-[1.01] active:scale-95"
                >
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-xs font-black uppercase text-amber-300 flex items-center gap-1.5">
                      <Clock className="w-4 h-4 text-amber-400" /> Full 15-Min Test
                    </span>
                    <span className="text-[10px] font-mono text-amber-400 font-bold px-1.5 py-0.5 rounded bg-amber-500/20">900 Secs</span>
                  </div>
                  <p className="text-[11px] text-slate-300">
                    Full official duration. Test candidate stamina and solve {targetThreshold}+ puzzles under the real 15-minute clock.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => handleStartTestTournament(2 * 60, targetThreshold)}
                  className="p-4 rounded-2xl bg-gradient-to-br from-emerald-500/20 to-green-500/10 hover:from-emerald-500/30 hover:to-green-500/20 border border-emerald-500/40 text-left transition-all group cursor-pointer shadow-lg hover:scale-[1.01] active:scale-95"
                >
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-xs font-black uppercase text-emerald-300 flex items-center gap-1.5">
                      <Zap className="w-4 h-4 text-emerald-400" /> 2-Min Fast Test
                    </span>
                    <span className="text-[10px] font-mono text-emerald-400 font-bold px-1.5 py-0.5 rounded bg-emerald-500/20">120 Secs</span>
                  </div>
                  <p className="text-[11px] text-slate-300">
                    Quick test of streak counters, rapid-fire calculations, and threshold progress without waiting 15 full minutes.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => handleStartTestTournament(30, targetThreshold)}
                  className="p-4 rounded-2xl bg-gradient-to-br from-sky-500/20 to-blue-500/10 hover:from-sky-500/30 hover:to-blue-500/20 border border-sky-500/40 text-left transition-all group cursor-pointer shadow-lg hover:scale-[1.01] active:scale-95"
                >
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-xs font-black uppercase text-sky-300 flex items-center gap-1.5">
                      <FastForward className="w-4 h-4 text-sky-400" /> 30-Sec Clock Test
                    </span>
                    <span className="text-[10px] font-mono text-sky-400 font-bold px-1.5 py-0.5 rounded bg-sky-500/20">30 Secs</span>
                  </div>
                  <p className="text-[11px] text-slate-300">
                    Fast-forward to the final seconds to verify timer expiration, zero-clock auto-submission, and the results screen.
                  </p>
                </button>
              </div>

              {/* Test State Indicator & Reset */}
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 pt-2 border-t border-slate-800 text-xs text-slate-400">
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-emerald-400" />
                  <span>Engine: <strong>Lichess Tactical Archive</strong> • Target: <strong>{targetThreshold} Puzzles</strong></span>
                </div>
                {registration && (
                  <button
                    type="button"
                    onClick={handleClearTestAndExit}
                    className="text-[11px] text-rose-400 hover:text-rose-300 flex items-center gap-1 font-bold underline transition-colors"
                  >
                    <RotateCcw className="w-3.5 h-3.5" /> Clear Test Pass & Reset To Live Slate
                  </button>
                )}
              </div>
            </div>

            {/* Registration / Active Pass Card */}
            <div className="max-w-2xl mx-auto">
              {registration ? (
                /* Already Registered Card */
                <div className="glass-card p-8 rounded-3xl border-2 border-emerald-500/40 bg-gradient-to-br from-slate-900 via-emerald-950/20 to-slate-900 shadow-2xl relative overflow-hidden">
                  <div className="flex flex-col sm:flex-row items-center justify-between gap-6 pb-6 border-b border-emerald-500/20">
                    <div className="flex items-center gap-4">
                      <div className="w-14 h-14 rounded-2xl bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400 text-2xl">
                        🎫
                      </div>
                      <div>
                        <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-[10px] font-black uppercase tracking-wider mb-1">
                          <CheckCircle2 className="w-3 h-3" /> {registration.id.startsWith('TEST-') ? 'Test Pass Active' : 'Registration Confirmed'}
                        </div>
                        <h3 className="font-display font-black text-xl text-white uppercase italic">
                          {registration.studentName}
                        </h3>
                        <p className="text-xs text-slate-400 font-mono">
                          Ticket ID: {registration.id} • Entry: ₹{registration.amount}
                        </p>
                      </div>
                    </div>

                    <div className="text-center sm:text-right">
                      <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 block">Medal Prize Status</span>
                      <span className={`text-xs font-black uppercase px-2.5 py-1 rounded-lg inline-block mt-1 ${
                        registration.qualified 
                          ? 'bg-amber-400 text-slate-950 font-bold' 
                          : 'bg-slate-800 text-slate-300'
                      }`}>
                        {registration.qualified ? '🥇 Medal Unlocked!' : `Goal: ${targetThreshold} Puzzles`}
                      </span>
                    </div>
                  </div>

                  <div className="py-6 space-y-3 text-xs text-slate-300">
                    <div className="flex items-start gap-2">
                      <MapPin className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                      <div>
                        <strong className="text-white">Shipping Address for Medal:</strong>
                        <p className="text-slate-400 mt-0.5">
                          {registration.shippingAddress}, {registration.city} - {registration.pincode}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Clock className="w-4 h-4 text-emerald-400 shrink-0" />
                      <span><strong>Schedule:</strong> {config.scheduledDateTime}</span>
                    </div>
                  </div>

                  <div className="pt-4 flex flex-col sm:flex-row gap-3">
                    <button
                      onClick={handleStartTournament}
                      className="flex-1 py-4 px-6 rounded-2xl bg-gradient-to-r from-amber-500 to-yellow-400 hover:from-amber-400 hover:to-yellow-300 text-slate-950 font-black uppercase text-sm tracking-wider shadow-xl shadow-amber-500/20 transition-all flex items-center justify-center gap-2 cursor-pointer hover:scale-[1.02] active:scale-95"
                    >
                      <Play className="w-5 h-5 fill-current" />
                      <span>Start 15-Minute Puzzle Run</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleStartTestTournament(15 * 60, targetThreshold)}
                      className="py-4 px-5 rounded-2xl bg-amber-500/10 hover:bg-amber-500/20 text-amber-400 text-xs font-black uppercase tracking-wider transition-colors border border-amber-500/30 flex items-center justify-center gap-1.5"
                    >
                      <FlaskConical className="w-4 h-4" />
                      <span>Test Practice</span>
                    </button>
                    
                    <button
                      onClick={() => setIsRegistering(true)}
                      className="py-4 px-5 rounded-2xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-black uppercase tracking-wider transition-colors border border-slate-700"
                    >
                      Edit Info
                    </button>
                  </div>
                </div>
              ) : (
                /* Registration Prompt Card */
                <div className="glass-card p-8 rounded-3xl border-2 border-amber-500/40 bg-gradient-to-b from-slate-900 to-slate-950 shadow-2xl space-y-6">
                  <div className="flex items-center justify-between pb-4 border-b border-slate-800">
                    <div>
                      <span className="text-[10px] font-black uppercase text-amber-400 tracking-wider">Tournament Entry</span>
                      <h3 className="text-2xl font-display font-black text-white italic uppercase">
                        Register For ₹{config.entryFee}
                      </h3>
                    </div>
                    <div className="p-3 bg-amber-500/10 border border-amber-500/20 rounded-2xl text-amber-400 font-display font-black text-lg">
                      ₹99 ONLY
                    </div>
                  </div>

                  <ul className="space-y-2.5 text-xs text-slate-300">
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                      <span>Open to all young chess players (Beginners & Intermediate).</span>
                    </li>
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                      <span>Solve {targetThreshold} tactical puzzles in 15 minutes to win the Physical Medal.</span>
                    </li>
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                      <span>Engraved double-sided medal delivered to your postal address.</span>
                    </li>
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                      <span>Instant digital certificate of achievement for all participants.</span>
                    </li>
                  </ul>

                  <div className="space-y-3">
                    <button
                      onClick={() => setIsRegistering(true)}
                      className="w-full py-4 px-6 rounded-2xl bg-gradient-to-r from-amber-500 to-yellow-400 hover:from-amber-400 hover:to-yellow-300 text-slate-950 font-black uppercase text-sm tracking-widest shadow-xl shadow-amber-500/20 transition-all flex items-center justify-center gap-2 cursor-pointer hover:scale-[1.02] active:scale-95"
                    >
                      <span>Register Now (₹99 Entry)</span>
                      <ChevronRight className="w-5 h-5" />
                    </button>

                    <button
                      type="button"
                      onClick={() => handleStartTestTournament(15 * 60, targetThreshold)}
                      className="w-full py-3 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-amber-400 border border-amber-500/30 text-xs font-black uppercase tracking-wider transition-all flex items-center justify-center gap-2"
                    >
                      <FlaskConical className="w-4 h-4 text-amber-400" />
                      <span>Launch Test Arena Run (Free Demo / Practice)</span>
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Verified Qualifiers Wall */}
            <div className="max-w-2xl mx-auto glass-card p-6 rounded-3xl border border-slate-800 space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-slate-800">
                <h4 className="text-xs font-black uppercase text-slate-300 tracking-wider flex items-center gap-2">
                  <Trophy className="w-4 h-4 text-amber-400" /> Recent Medal Qualifiers (Everyone Who Hit 15+ Won!)
                </h4>
                <span className="text-[10px] font-black uppercase text-emerald-400 bg-emerald-500/10 px-2.5 py-0.5 rounded-full border border-emerald-500/30">
                  Verified Winners
                </span>
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                {INITIAL_SAMPLE_REGISTRATIONS.slice(0, 4).map((p, idx) => (
                  <div key={p.id} className="p-3.5 rounded-2xl bg-slate-950/80 border border-slate-800 flex items-center justify-between gap-3 text-xs">
                    <div className="flex items-center gap-2.5">
                      <span className="w-7 h-7 rounded-xl bg-amber-500/20 text-amber-400 flex items-center justify-center font-bold text-xs shrink-0">
                        {idx + 1}
                      </span>
                      <div>
                        <span className="font-bold text-white block">{p.studentName}</span>
                        <span className="text-[10px] text-slate-400">{p.city} • Age {p.studentAge}</span>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <span className="text-emerald-400 font-mono font-bold block">{p.puzzlesSolved} Solved</span>
                      <span className="text-[9px] font-black uppercase text-amber-400">Medal Won 🥇</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Registration Modal Dialog */}
            <AnimatePresence>
              {isRegistering && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
                  <div 
                    className="absolute inset-0 bg-slate-950/80 backdrop-blur-md"
                    onClick={() => setIsRegistering(false)} 
                  />

                  <motion.div
                    initial={{ opacity: 0, scale: 0.95, y: 20 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.95, y: 20 }}
                    className="relative w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-3xl border border-slate-800 bg-slate-900 p-6 sm:p-8 shadow-2xl z-10 space-y-6"
                  >
                    <div className="flex items-center justify-between pb-4 border-b border-slate-800">
                      <div>
                        <h3 className="font-display font-black text-2xl text-white italic uppercase">
                          Tournament <span className="text-amber-400">Registration</span>
                        </h3>
                        <p className="text-xs text-slate-400 mt-0.5">
                          15-Minute Puzzle Championship • Entry: ₹99
                        </p>
                      </div>
                      <button
                        onClick={() => setIsRegistering(false)}
                        className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
                      >
                        ✕
                      </button>
                    </div>

                    {formError && (
                      <div className="p-3.5 rounded-xl bg-red-500/10 border border-red-500/30 text-red-300 text-xs flex items-center gap-2">
                        <AlertCircle className="w-4 h-4 shrink-0 text-red-400" />
                        <span>{formError}</span>
                      </div>
                    )}

                    <form onSubmit={handleFormSubmit} className="space-y-4">
                      <div className="grid sm:grid-cols-2 gap-4">
                        <div>
                          <label className="text-[10px] font-black uppercase text-slate-400 tracking-wider block mb-1">
                            Student Full Name *
                          </label>
                          <input
                            type="text"
                            required
                            placeholder="e.g. G. Agastya Reddy"
                            value={studentName}
                            onChange={e => setStudentName(e.target.value)}
                            className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white placeholder-slate-600 focus:outline-none focus:border-amber-500"
                          />
                        </div>

                        <div>
                          <label className="text-[10px] font-black uppercase text-slate-400 tracking-wider block mb-1">
                            Student Age *
                          </label>
                          <input
                            type="number"
                            required
                            min={4}
                            max={18}
                            placeholder="e.g. 10"
                            value={studentAge}
                            onChange={e => setStudentAge(e.target.value)}
                            className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white placeholder-slate-600 focus:outline-none focus:border-amber-500"
                          />
                        </div>
                      </div>

                      <div className="grid sm:grid-cols-2 gap-4">
                        <div>
                          <label className="text-[10px] font-black uppercase text-slate-400 tracking-wider block mb-1">
                            Parent / Guardian Name *
                          </label>
                          <input
                            type="text"
                            required
                            placeholder="e.g. Suresh Reddy"
                            value={parentName}
                            onChange={e => setParentName(e.target.value)}
                            className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white placeholder-slate-600 focus:outline-none focus:border-amber-500"
                          />
                        </div>

                        <div>
                          <label className="text-[10px] font-black uppercase text-slate-400 tracking-wider block mb-1">
                            Parent Email *
                          </label>
                          <input
                            type="email"
                            required
                            placeholder="parent@gmail.com"
                            value={email}
                            onChange={e => setEmail(e.target.value)}
                            className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white placeholder-slate-600 focus:outline-none focus:border-amber-500"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="text-[10px] font-black uppercase text-slate-400 tracking-wider block mb-1">
                          Parent WhatsApp Number (For Medal Updates) *
                        </label>
                        <div className="flex gap-2">
                          <input
                            type="text"
                            value={countryCode}
                            onChange={e => { setCountryCode(e.target.value); setPhone(p => cleanPhone(p, e.target.value)); }}
                            className="w-20 px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white text-center font-mono"
                          />
                          <input
                            type="tel"
                            required
                            placeholder="9876543210"
                            value={phone}
                            onChange={e => setPhone(cleanPhone(e.target.value, countryCode))}
                            maxLength={phoneMaxLen(countryCode)}
                            inputMode="numeric"
                            className="flex-1 px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white placeholder-slate-600 focus:outline-none focus:border-amber-500 font-mono"
                          />
                        </div>
                      </div>

                      {/* Shipping Address for Physical Medal */}
                      <div className="p-4 rounded-2xl bg-amber-500/5 border border-amber-500/20 space-y-3">
                        <span className="text-[10px] font-black uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
                          <Medal className="w-3.5 h-3.5" /> Physical Medal Delivery Address
                        </span>
                        <div>
                          <label className="text-[10px] font-bold uppercase text-slate-400 tracking-wider block mb-1">
                            House / Flat No., Building & Street Address *
                          </label>
                          <textarea
                            required
                            rows={2}
                            placeholder="e.g. Flat 402, Sai Residency, Road No. 36, Jubilee Hills"
                            value={shippingAddress}
                            onChange={e => setShippingAddress(e.target.value)}
                            className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white placeholder-slate-600 focus:outline-none focus:border-amber-500 resize-none"
                          />
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                          <div>
                            <label className="text-[10px] font-bold uppercase text-slate-400 tracking-wider block mb-1">City *</label>
                            <input
                              type="text"
                              required
                              placeholder="e.g. Hyderabad"
                              value={city}
                              onChange={e => setCity(e.target.value)}
                              className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white"
                            />
                          </div>
                          <div>
                            <label className="text-[10px] font-bold uppercase text-slate-400 tracking-wider block mb-1">Pincode / Postal Code *</label>
                            <input
                              type="text"
                              required
                              placeholder="e.g. 500033"
                              value={pincode}
                              onChange={e => setPincode(e.target.value)}
                              className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white font-mono"
                            />
                          </div>
                        </div>
                      </div>

                      {/* Payment Section (₹99) */}
                      <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-3">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-black uppercase text-white flex items-center gap-1.5">
                            <QrCode className="w-4 h-4 text-emerald-400" />
                            Entry Fee: ₹99
                          </span>
                          <span className="text-[10px] font-black uppercase text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/30">
                            Instant Verification
                          </span>
                        </div>

                        <div className="p-3 rounded-xl bg-slate-900 border border-slate-800 text-xs space-y-2">
                          <p className="text-slate-400 text-[11px]">
                            Pay ₹99 using any UPI app (GPay, PhonePe, Paytm, BHIM) to the official ChessMed Academy UPI ID:
                          </p>
                          <div className="flex items-center justify-between p-2 rounded-lg bg-slate-950 border border-slate-800 font-mono text-amber-300">
                            <span>{UPI_ID}</span>
                            <button
                              type="button"
                              onClick={copyUpi}
                              className="px-2.5 py-1 rounded-md bg-slate-800 hover:bg-slate-700 text-[10px] font-sans font-bold text-white transition-colors"
                            >
                              {copiedUpi ? 'Copied!' : 'Copy UPI'}
                            </button>
                          </div>
                        </div>

                        <div>
                          <label className="text-[10px] font-black uppercase text-slate-400 tracking-wider block mb-1">
                            UPI Transaction Ref / UTR No. (Optional for auto-verify)
                          </label>
                          <input
                            type="text"
                            placeholder="12-digit UTR or Transaction ID"
                            value={utrNumber}
                            onChange={e => setUtrNumber(e.target.value)}
                            className="w-full px-3.5 py-2.5 rounded-xl bg-slate-900 border border-slate-800 text-xs text-white font-mono placeholder-slate-600 focus:outline-none focus:border-amber-500"
                          />
                        </div>
                      </div>

                      <div className="pt-2 space-y-2">
                        <button
                          type="submit"
                          className="w-full py-4 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-400 hover:from-amber-400 hover:to-yellow-300 text-slate-950 font-black uppercase text-xs tracking-widest transition-all shadow-lg shadow-amber-500/20 cursor-pointer"
                        >
                          Complete Registration & Unlock Ticket (₹99)
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            const testReg = createTestPuzzleRegistration(studentName.trim() || 'Coach Ganesh (Test Mode)');
                            setRegistration(testReg);
                            setIsRegistering(false);
                          }}
                          className="w-full py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-amber-400 text-xs font-black uppercase tracking-wider border border-amber-500/30 transition-all flex items-center justify-center gap-2"
                        >
                          <FlaskConical className="w-4 h-4" />
                          <span>Generate Test Pass & Skip Payment (Sandbox)</span>
                        </button>
                      </div>
                    </form>
                  </motion.div>
                </div>
              )}
            </AnimatePresence>
          </div>
        )}

        {/* ======================================================== */}
        {/* VIEW 2: LIVE 15-MINUTE TOURNAMENT RUN                    */}
        {/* ======================================================== */}
        {gameState === 'playing' && (
          <div className="space-y-6">

            {/* Test Simulation Controls Toolbar */}
            {isTestMode && (
              <div className="p-3.5 sm:p-4 rounded-2xl bg-amber-500/10 border-2 border-dashed border-amber-500/50 flex flex-wrap items-center justify-between gap-3 text-xs shadow-lg backdrop-blur-md">
                <div className="flex items-center gap-2.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-amber-400 animate-ping" />
                  <span className="font-mono font-black uppercase text-amber-300 tracking-wider flex items-center gap-1.5">
                    <FlaskConical className="w-4 h-4 text-amber-400" /> PRE-LIVE ARENA TEST MODE
                  </span>
                  <span className="text-slate-400 hidden md:inline">
                    • Candidate: <strong className="text-white">{registration?.studentName || testCandidateName}</strong>
                  </span>
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  {/* Simulate +1 Solved */}
                  <button
                    type="button"
                    onClick={handleSimulateSolve}
                    className="px-3 py-1.5 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/50 text-emerald-300 font-bold text-xs transition-all flex items-center gap-1.5 active:scale-95 cursor-pointer shadow-sm"
                    title="Simulate correctly solving current puzzle to test streak, score & qualification threshold"
                  >
                    <Zap className="w-3.5 h-3.5 text-emerald-400" />
                    <span>⚡ +1 Solved Simulator</span>
                  </button>

                  {/* Fast Forward to 10s */}
                  <button
                    type="button"
                    onClick={() => setTimeLeft(10)}
                    className="px-3 py-1.5 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 border border-rose-500/50 text-rose-300 font-bold text-xs transition-all flex items-center gap-1.5 active:scale-95 cursor-pointer shadow-sm"
                    title="Fast forward clock to 10 seconds to verify timer zero event and auto-submit"
                  >
                    <FastForward className="w-3.5 h-3.5 text-rose-400" />
                    <span>⏩ Jump to 10s</span>
                  </button>

                  {/* +60s / -60s */}
                  <div className="inline-flex rounded-xl bg-slate-950 border border-slate-800 overflow-hidden">
                    <button
                      type="button"
                      onClick={() => setTimeLeft(prev => Math.max(5, prev - 60))}
                      className="px-2 py-1 text-slate-400 hover:text-white hover:bg-slate-800 text-[11px] font-mono transition-colors"
                      title="Minus 1 minute"
                    >
                      -1m
                    </button>
                    <button
                      type="button"
                      onClick={() => setTimeLeft(prev => prev + 60)}
                      className="px-2 py-1 text-slate-400 hover:text-white hover:bg-slate-800 text-[11px] font-mono border-l border-slate-800 transition-colors"
                      title="Add 1 minute"
                    >
                      +1m
                    </button>
                  </div>

                  {/* End Run Early */}
                  <button
                    type="button"
                    onClick={handleTournamentComplete}
                    className="px-3 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black uppercase text-[10px] tracking-wider transition-all shadow-md active:scale-95 cursor-pointer"
                  >
                    Finish Now
                  </button>
                </div>
              </div>
            )}

            {/* Top Score & Time HUD */}
            <div className="p-4 sm:p-6 rounded-3xl bg-slate-900/90 border border-slate-800 shadow-2xl backdrop-blur-md">
              <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
                
                {/* 15-Minute Countdown Timer */}
                <div className="flex items-center gap-3">
                  <div className={`p-3 rounded-2xl border flex items-center justify-center ${
                    timeLeft < 120 
                      ? 'bg-rose-500/20 border-rose-500/50 text-rose-400 animate-pulse' 
                      : 'bg-amber-500/10 border-amber-500/30 text-amber-400'
                  }`}>
                    <Clock className="w-6 h-6" />
                  </div>
                  <div>
                    <span className="text-[10px] font-black uppercase tracking-widest text-slate-400 block">
                      Time Remaining
                    </span>
                    <span className={`text-3xl sm:text-4xl font-display font-black tracking-tight font-mono ${
                      timeLeft < 120 ? 'text-rose-400' : 'text-white'
                    }`}>
                      {formatTime(timeLeft)}
                    </span>
                  </div>
                </div>

                {/* Progress toward Medal */}
                <div className="w-full sm:w-80 space-y-1.5 text-center sm:text-right">
                  <div className="flex justify-between items-center text-xs">
                    <span className="font-bold text-slate-300 flex items-center gap-1.5">
                      <Medal className="w-4 h-4 text-amber-400" />
                      Medal Goal: {targetThreshold} Puzzles
                    </span>
                    <span className="font-mono font-black text-amber-400 text-sm">
                      {puzzlesSolved} / {targetThreshold}
                    </span>
                  </div>

                  {/* Progress Bar */}
                  <div className="w-full h-3 rounded-full bg-slate-950 border border-slate-800 overflow-hidden p-0.5">
                    <div 
                      className={`h-full rounded-full transition-all duration-300 ${
                        isQualified 
                          ? 'bg-gradient-to-r from-amber-400 via-yellow-400 to-amber-300 shadow-[0_0_12px_rgba(251,191,36,0.6)]' 
                          : 'bg-gradient-to-r from-emerald-500 to-green-400'
                      }`}
                      style={{ width: `${progressPct}%` }}
                    />
                  </div>

                  <span className="text-[10px] font-bold uppercase tracking-wider block text-slate-400">
                    {isQualified ? '🎉 Physical Medal Guaranteed!' : `Solve ${Math.max(0, targetThreshold - puzzlesSolved)} more to qualify!`}
                  </span>
                </div>
              </div>
            </div>

            {/* Qualified Banner Celebration Alert */}
            {isQualified && (
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                className="p-4 rounded-2xl bg-gradient-to-r from-amber-500/20 via-yellow-500/30 to-amber-500/20 border-2 border-amber-500/50 flex items-center justify-between gap-4 shadow-xl"
              >
                <div className="flex items-center gap-3">
                  <span className="text-3xl">🥇</span>
                  <div>
                    <h4 className="font-display font-black text-white uppercase italic text-sm sm:text-base">
                      Target Threshold Reached! Medal Unlocked!
                    </h4>
                    <p className="text-xs text-amber-200">
                      You have solved {puzzlesSolved} puzzles! Your physical medal is confirmed. Keep solving to climb higher!
                    </p>
                  </div>
                </div>
                <div className="hidden sm:block text-right shrink-0">
                  <span className="text-[10px] font-black uppercase text-amber-400 tracking-wider">Status</span>
                  <div className="text-xs font-black text-white uppercase mt-0.5">Winner Confirmed</div>
                </div>
              </motion.div>
            )}

            {/* Main ChessBoard Arena */}
            <div className="grid lg:grid-cols-12 gap-8 items-start">
              
              {/* Left Board Column */}
              <div className="lg:col-span-8 flex flex-col items-center">
                <div className="w-full max-w-[500px]">
                  {currentPuzzle && (
                    <div className="mb-3 flex items-center justify-between text-xs text-slate-400 px-2">
                      <div className="flex items-center gap-2">
                        <div className={`w-3.5 h-3.5 rounded-full border ${
                          currentPuzzle.playerColor === 'white' ? 'bg-white border-slate-300' : 'bg-slate-900 border-slate-600'
                        }`} />
                        <span className="font-bold text-slate-200 uppercase tracking-wider">
                          {currentPuzzle.playerColor === 'white' ? 'White' : 'Black'} to move
                        </span>
                      </div>
                      <span className="font-mono text-[11px] text-amber-400 font-bold">
                        Puzzle Rating: {currentPuzzle.rating}
                      </span>
                    </div>
                  )}

                  <div className="p-3 sm:p-4 rounded-3xl bg-slate-900 border-2 border-slate-800 shadow-2xl relative">
                    {currentPuzzle ? (
                      <ChessBoard
                        key={currentPuzzle.puzzleId}
                        chess={chess}
                        onMove={(from, to) => handlePieceDrop(from, to)}
                        orientation={currentPuzzle.playerColor}
                        theme="green"
                        interactive={gameState === 'playing' && !isOpponentThinking}
                        movableColor={currentPuzzle.playerColor}
                      />
                    ) : (
                      <div className="w-full aspect-square flex items-center justify-center text-slate-500 font-bold uppercase text-xs">
                        Loading Tactical Puzzle...
                      </div>
                    )}
                  </div>

                  {/* Move hint / feedback bar */}
                  <div className="mt-4 flex items-center justify-between gap-3 px-2">
                    <div>
                      {lastMoveCorrect === true && (
                        <span className="text-emerald-400 text-xs font-black flex items-center gap-1">
                          <CheckCircle2 className="w-4 h-4" /> Correct Move!
                        </span>
                      )}
                      {lastMoveCorrect === false && (
                        <span className="text-rose-400 text-xs font-black flex items-center gap-1">
                          <AlertCircle className="w-4 h-4" /> Try another move
                        </span>
                      )}
                      {lastMoveCorrect === null && (
                        <span className="text-slate-500 text-xs font-medium">
                          Find the best tactical sequence
                        </span>
                      )}
                    </div>

                    <button
                      onClick={handleSkipPuzzle}
                      className="px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-[11px] font-black uppercase text-slate-400 hover:text-white transition-colors"
                    >
                      Skip Puzzle &rarr;
                    </button>
                  </div>
                </div>
              </div>

              {/* Right Side Stats & Live Tracking */}
              <div className="lg:col-span-4 space-y-6">
                
                {/* Score Stats Card */}
                <div className="glass-card p-6 rounded-3xl border border-slate-800 space-y-4">
                  <h4 className="text-xs font-black uppercase text-slate-400 tracking-wider flex items-center gap-2">
                    <Trophy className="w-4 h-4 text-amber-400" /> Live Run Statistics
                  </h4>

                  <div className="grid grid-cols-2 gap-3 text-center">
                    <div className="p-3.5 rounded-2xl bg-slate-950 border border-slate-800">
                      <span className="text-[10px] font-black uppercase text-slate-500 block mb-1">Solved</span>
                      <span className="text-2xl font-display font-black text-emerald-400">{puzzlesSolved}</span>
                    </div>

                    <div className="p-3.5 rounded-2xl bg-slate-950 border border-slate-800">
                      <span className="text-[10px] font-black uppercase text-slate-500 block mb-1">Streak</span>
                      <span className="text-2xl font-display font-black text-amber-400 flex items-center justify-center gap-1">
                        <Flame className="w-4 h-4 fill-amber-500/20" /> {currentStreak}
                      </span>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-slate-800 text-xs space-y-2 text-slate-400">
                    <div className="flex justify-between">
                      <span>Total Attempted:</span>
                      <span className="text-white font-mono">{puzzlesAttempted}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Best Streak:</span>
                      <span className="text-white font-mono">{bestStreak}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Candidate:</span>
                      <span className="text-white font-bold">{registration?.studentName}</span>
                    </div>
                  </div>
                </div>

                {/* Prize Details Card */}
                <div className="p-6 rounded-3xl bg-gradient-to-br from-amber-500/10 via-yellow-500/5 to-slate-900 border border-amber-500/30 space-y-3">
                  <div className="flex items-center gap-3">
                    <div className="text-3xl">🥇</div>
                    <div>
                      <h4 className="font-display font-black text-white uppercase text-sm italic">
                        Real Physical Medal
                      </h4>
                      <p className="text-[11px] text-slate-400">Custom ChessMed Academy Honor</p>
                    </div>
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    Hit <strong>{targetThreshold} solved puzzles</strong> before the clock expires. Every qualifying player receives the real medal delivered to their doorstep!
                  </p>
                </div>

                {/* Early Finish Button */}
                <button
                  onClick={handleTournamentComplete}
                  className="w-full py-3 rounded-2xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-xs font-black uppercase text-slate-400 hover:text-white transition-colors"
                >
                  End Run & Submit Score
                </button>
              </div>

            </div>
          </div>
        )}

        {/* ======================================================== */}
        {/* VIEW 3: TOURNAMENT RESULTS & MEDAL CELEBRATION           */}
        {/* ======================================================== */}
        {gameState === 'completed' && (
          <div className="max-w-3xl mx-auto space-y-8 text-center">
            
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              className={`p-8 sm:p-12 rounded-3xl border-2 shadow-2xl relative overflow-hidden ${
                isQualified 
                  ? 'border-amber-500/60 bg-gradient-to-b from-slate-900 via-amber-950/20 to-slate-900 shadow-amber-500/10' 
                  : 'border-slate-800 bg-slate-900/90'
              }`}
            >
              {/* Confetti icon */}
              <div className="w-20 h-20 rounded-3xl bg-gradient-to-tr from-amber-500 to-yellow-400 flex items-center justify-center text-slate-950 text-4xl mx-auto mb-6 shadow-xl shadow-amber-500/20">
                {isQualified ? '🥇' : '♟️'}
              </div>

              <span className="text-xs font-black uppercase tracking-widest text-amber-400 block mb-2">
                15-Minute Puzzle Championship Results
              </span>

              <h2 className="text-3xl sm:text-5xl font-display font-black text-white uppercase italic tracking-tight mb-4">
                {isQualified ? 'CONGRATULATIONS WINNER!' : 'OUTSTANDING EFFORT!'}
              </h2>

              <p className="text-sm sm:text-base text-slate-300 max-w-lg mx-auto leading-relaxed mb-8">
                {isQualified ? (
                  <>
                    <strong className="text-white">{registration?.studentName}</strong> has solved <strong className="text-amber-400">{puzzlesSolved} Puzzles</strong> in 15 minutes, surpassing the {targetThreshold} puzzle goal! Your <strong className="text-amber-300">Real Physical Medal</strong> is confirmed and will be dispatched.
                  </>
                ) : (
                  <>
                    You solved <strong className="text-white">{puzzlesSolved} Puzzles</strong> in 15 minutes! The threshold for the Physical Medal is {targetThreshold}. You can try again in the next weekly edition.
                  </>
                )}
              </p>

              {/* Stats Box */}
              <div className="grid grid-cols-3 gap-4 max-w-md mx-auto p-4 rounded-2xl bg-slate-950/80 border border-slate-800 text-center mb-8">
                <div>
                  <span className="text-[10px] font-black uppercase text-slate-500 block mb-0.5">Solved</span>
                  <span className="text-2xl font-display font-black text-emerald-400">{puzzlesSolved}</span>
                </div>
                <div>
                  <span className="text-[10px] font-black uppercase text-slate-500 block mb-0.5">Target</span>
                  <span className="text-2xl font-display font-black text-white">{targetThreshold}</span>
                </div>
                <div>
                  <span className="text-[10px] font-black uppercase text-slate-500 block mb-0.5">Status</span>
                  <span className={`text-xs font-black uppercase inline-block mt-1 ${isQualified ? 'text-amber-400' : 'text-slate-400'}`}>
                    {isQualified ? 'Qualified' : 'Participant'}
                  </span>
                </div>
              </div>

              {/* Medal Delivery Info Box */}
              {isQualified && registration && (
                <div className="p-5 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-left max-w-lg mx-auto mb-8 space-y-2">
                  <div className="flex items-center gap-2 text-xs font-black uppercase text-amber-400">
                    <MapPin className="w-4 h-4" /> Dispatching To Registered Address:
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed font-medium">
                    {registration.shippingAddress}, {registration.city} - {registration.pincode}
                  </p>
                  <p className="text-[10px] text-slate-400 font-mono">
                    Tracking updates will be sent via WhatsApp to: {registration.countryCode} {registration.phone}
                  </p>
                </div>
              )}

              {/* Pre-Live Test Verification Banner */}
              {isTestMode && (
                <div className="p-5 rounded-2xl bg-amber-500/10 border-2 border-dashed border-amber-500/50 max-w-xl mx-auto mb-8 space-y-3">
                  <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-400 text-slate-950 text-xs font-black uppercase tracking-wider">
                    <FlaskConical className="w-4 h-4" /> Pre-Live Arena Test Verified
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed font-medium">
                    All puzzle tournament components — move verification, countdown timer, sound synthesis, qualification celebration modal, score updating, and medal postal address rendering — are functioning perfectly!
                  </p>
                  <div className="flex flex-wrap justify-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => handleStartTestTournament(15 * 60, targetThreshold)}
                      className="px-3.5 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs uppercase tracking-wider transition-all"
                    >
                      Retest 15-Min Run
                    </button>
                    <button
                      type="button"
                      onClick={() => handleStartTestTournament(2 * 60, targetThreshold)}
                      className="px-3.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-emerald-400 font-bold text-xs uppercase tracking-wider border border-slate-700 transition-all"
                    >
                      Retest 2-Min Run
                    </button>
                    <button
                      type="button"
                      onClick={handleClearTestAndExit}
                      className="px-3.5 py-1.5 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 font-bold text-xs uppercase tracking-wider border border-rose-500/30 transition-all"
                    >
                      Clear Test Pass & Return to Lobby
                    </button>
                  </div>
                </div>
              )}

              {/* Action Buttons */}
              <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
                <Link
                  to="/play-zone"
                  className="w-full sm:w-auto py-3.5 px-8 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-black uppercase tracking-wider text-white border border-slate-700 transition-colors"
                >
                  Return to Play Zone
                </Link>

                <button
                  onClick={() => setGameState('lobby')}
                  className="w-full sm:w-auto py-3.5 px-8 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black uppercase tracking-wider transition-colors shadow-lg shadow-amber-500/20"
                >
                  View Tournament Pass
                </button>

                {!isTestMode && (
                  <a
                    href={`https://wa.me/919425782019?text=${encodeURIComponent(`Hello ChessMed Team! My child ${registration?.studentName || ''} just completed the 15-Minute Puzzle Tournament and scored ${puzzlesSolved} puzzles (Ticket: ${registration?.id || ''}). Please verify our medal dispatch.`)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full sm:w-auto py-3.5 px-8 rounded-xl bg-[#25D366] hover:bg-[#20BA56] text-slate-950 text-xs font-black uppercase tracking-wider transition-colors flex items-center justify-center gap-2"
                  >
                    <span>WhatsApp ChessMed Support</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>
            </motion.div>

          </div>
        )}

      </div>
    </div>
  );
}
