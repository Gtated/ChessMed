import React, { useState, useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';
import { usePlayAuth } from '../../context/PlayAuthContext';
import { 
  updateUserProfile, 
  addActivityLog 
} from '../../lib/chessFirebase';
import { 
  ArrowLeft, 
  Trophy, 
  Coins, 
  Zap, 
  RotateCcw, 
  Volume2, 
  VolumeX, 
  HelpCircle, 
  Play, 
  ChevronRight, 
  Heart, 
  CheckCircle,
  AlertTriangle,
  Award,
  Sparkles,
  Gamepad2,
  Clock,
  ArrowRight
} from 'lucide-react';
import GameEntryConfirmationModal, { GAME_XP_FEES } from '../../components/GameEntryConfirmationModal';

// Define the shape of level targets / enemies / state
export interface Enemy {
  type: 'rook' | 'bishop';
  r: number;
  c: number;
  minC?: number;
  maxC?: number;
  minR?: number;
  maxR?: number;
  dir: number; // 1 or -1
  name: string;
}

export interface LevelConfig {
  number: number;
  name: string;
  rows: number;
  cols: number;
  startR: number;
  startC: number;
  exitR: number;
  exitC: number;
  coins: { r: number; c: number }[];
  obstacles: { r: number; c: number }[];
  enemies: Enemy[];
  moveLimit: number;
  timeLimit: number; // in seconds
  xpReward: number;
  tips: string;
}

export const RUSH_LEVELS: LevelConfig[] = [
  {
    number: 1,
    name: "Knight's Training Academy",
    rows: 6,
    cols: 6,
    startR: 5,
    startC: 0,
    exitR: 0,
    exitC: 5,
    coins: [
      { r: 4, c: 2 },
      { r: 2, c: 1 },
      { r: 1, c: 3 },
      { r: 3, c: 5 },
      { r: 0, c: 2 }
    ],
    obstacles: [],
    enemies: [],
    moveLimit: 14,
    timeLimit: 45,
    xpReward: 15,
    tips: "Learn how the Knight leaps! Focus on planning 2 squares straight and 1 to the side. Collect all 5 coins, then rush to the Castle Gate! 🏰"
  },
  {
    number: 2,
    name: "The High-Voltage Fields",
    rows: 8,
    cols: 8,
    startR: 7,
    startC: 0,
    exitR: 0,
    exitC: 7,
    coins: [
      { r: 5, c: 2 },
      { r: 6, c: 5 },
      { r: 3, c: 1 },
      { r: 2, c: 6 },
      { r: 1, c: 2 },
      { r: 0, c: 4 }
    ],
    obstacles: [
      { r: 4, c: 3 },
      { r: 4, c: 4 },
      { r: 3, c: 3 },
      { r: 3, c: 4 }
    ],
    enemies: [],
    moveLimit: 18,
    timeLimit: 60,
    xpReward: 20,
    tips: "Watch out for the central Power Station (shaded red grid block obstacles). Knights can jump over obstacles, but you cannot land on them!"
  },
  {
    number: 3,
    name: "Rook's Laser Patrol",
    rows: 8,
    cols: 8,
    startR: 7,
    startC: 1,
    exitR: 0,
    exitC: 4,
    coins: [
      { r: 6, c: 3 },
      { r: 5, c: 6 },
      { r: 2, c: 1 },
      { r: 1, c: 7 },
      { r: 0, c: 0 }
    ],
    obstacles: [
      { r: 3, c: 2 },
      { r: 4, c: 5 }
    ],
    enemies: [
      {
        type: 'rook',
        r: 3,
        c: 0,
        minC: 0,
        maxC: 7,
        dir: 1,
        name: "Patrolling Rook"
      }
    ],
    moveLimit: 22,
    timeLimit: 75,
    xpReward: 25,
    tips: "An enemy Patrolling Rook (♜) moves left and right along row 4 on every hop you make! Avoid landing on row 4 when the rook's laser attack intersects!"
  },
  {
    number: 4,
    name: "Bishop's Crossfire Valley",
    rows: 8,
    cols: 8,
    startR: 7,
    startC: 0,
    exitR: 0,
    exitC: 7,
    coins: [
      { r: 5, c: 1 },
      { r: 3, c: 5 },
      { r: 1, c: 3 },
      { r: 2, c: 0 },
      { r: 0, c: 5 },
      { r: 6, c: 6 }
    ],
    obstacles: [
      { r: 2, c: 2 },
      { r: 5, c: 5 }
    ],
    enemies: [
      {
        type: 'bishop',
        r: 4,
        c: 4,
        minR: 1,
        maxR: 6,
        dir: 1,
        name: "Sniping Bishop"
      }
    ],
    moveLimit: 25,
    timeLimit: 90,
    xpReward: 30,
    tips: "A Sniping Bishop (♝) is guarding the diagonal crossroads. It shifts along its diagonal alignment on every turn you take."
  },
  {
    number: 5,
    name: "The Royal Maze Vault",
    rows: 9,
    cols: 9,
    startR: 8,
    startC: 0,
    exitR: 4,
    exitC: 4,
    coins: [
      { r: 1, c: 1 },
      { r: 1, c: 7 },
      { r: 7, c: 1 },
      { r: 7, c: 7 },
      { r: 3, c: 3 },
      { r: 5, c: 5 },
      { r: 0, c: 4 },
      { r: 8, c: 8 }
    ],
    obstacles: [
      { r: 2, c: 1 }, { r: 2, c: 2 }, { r: 2, c: 3 },
      { r: 6, c: 5 }, { r: 6, c: 6 }, { r: 6, c: 7 }
    ],
    enemies: [
      {
        type: 'rook',
        r: 4,
        c: 0,
        minC: 0,
        maxC: 8,
        dir: 1,
        name: "Master Rook"
      },
      {
        type: 'bishop',
        r: 4,
        c: 4,
        minR: 2,
        maxR: 6,
        dir: -1,
        name: "Grandmaster Bishop"
      }
    ],
    moveLimit: 30,
    timeLimit: 120,
    xpReward: 40,
    tips: "The ultimate vault! Both Rook and Bishop are patrolling. Grid size is 9x9. Leap over walls and slip past guard lines to open the central gate! 🏰"
  }
];

// Robust Web Audio API Synthesizer Class (safely initialized on user interaction)
class SoundSynthesizer {
  private ctx: AudioContext | null = null;
  private isMuted: boolean = false;

  constructor() {
    // Lazy initialized to comply with browser autoplay protections
  }

  private init() {
    if (!this.ctx) {
      this.ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
    }
  }

  setMute(muted: boolean) {
    this.isMuted = muted;
  }

  playCoinSound() {
    if (this.isMuted) return;
    try {
      this.init();
      if (!this.ctx) return;
      const t = this.ctx.currentTime;
      // High-frequency dual chime beep (retro style)
      const osc1 = this.ctx.createOscillator();
      const osc2 = this.ctx.createOscillator();
      const gainNode = this.ctx.createGain();

      osc1.type = 'sine';
      osc2.type = 'sine';

      // Middle C -> C6 chime
      osc1.frequency.setValueAtTime(523.25, t); // C5
      osc1.frequency.setValueAtTime(1046.50, t + 0.08); // C6

      osc2.frequency.setValueAtTime(659.25, t); // E5
      osc2.frequency.setValueAtTime(1318.51, t + 0.08); // E6

      gainNode.gain.setValueAtTime(0.15, t);
      gainNode.gain.exponentialRampToValueAtTime(0.001, t + 0.3);

      osc1.connect(gainNode);
      osc2.connect(gainNode);
      gainNode.connect(this.ctx.destination);

      osc1.start(t);
      osc2.start(t);
      osc1.stop(t + 0.3);
      osc2.stop(t + 0.3);
    } catch (e) {
      console.warn("Audio Context blocked or failed:", e);
    }
  }

  playJumpSound() {
    if (this.isMuted) return;
    try {
      this.init();
      if (!this.ctx) return;
      const t = this.ctx.currentTime;
      // Sliding low frequency pitch swoop (Knight jump weightiness)
      const osc = this.ctx.createOscillator();
      const gainNode = this.ctx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(220, t);
      osc.frequency.exponentialRampToValueAtTime(440, t + 0.12);

      gainNode.gain.setValueAtTime(0.2, t);
      gainNode.gain.exponentialRampToValueAtTime(0.01, t + 0.15);

      osc.connect(gainNode);
      gainNode.connect(this.ctx.destination);

      osc.start(t);
      osc.stop(t + 0.15);
    } catch {}
  }

  playHitObstacleSound() {
    if (this.isMuted) return;
    try {
      this.init();
      if (!this.ctx) return;
      const t = this.ctx.currentTime;
      // Heavy buzz alarm noise (lost life)
      const osc1 = this.ctx.createOscillator();
      const osc2 = this.ctx.createOscillator();
      const gainNode = this.ctx.createGain();

      osc1.type = 'sawtooth';
      osc2.type = 'square';

      osc1.frequency.setValueAtTime(150, t);
      osc1.frequency.linearRampToValueAtTime(80, t + 0.3);

      osc2.frequency.setValueAtTime(153, t);
      osc2.frequency.linearRampToValueAtTime(83, t + 0.3);

      gainNode.gain.setValueAtTime(0.25, t);
      gainNode.gain.exponentialRampToValueAtTime(0.01, t + 0.4);

      osc1.connect(gainNode);
      osc2.connect(gainNode);
      gainNode.connect(this.ctx.destination);

      osc1.start(t);
      osc2.start(t);
      osc1.stop(t + 0.45);
      osc2.stop(t + 0.45);
    } catch {}
  }

  playLevelCompleteSound() {
    if (this.isMuted) return;
    try {
      this.init();
      if (!this.ctx) return;
      const t = this.ctx.currentTime;
      // Celebratory ascending major chord arpeggio
      const notes = [261.63, 329.63, 392.00, 523.25, 659.25, 1046.50]; // C major notes
      const duration = 0.08;

      notes.forEach((freq, idx) => {
        const osc = this.ctx!.createOscillator();
        const gainNode = this.ctx!.createGain();

        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, t + idx * duration);

        gainNode.gain.setValueAtTime(0.12, t + idx * duration);
        gainNode.gain.exponentialRampToValueAtTime(0.001, t + idx * duration + 0.25);

        osc.connect(gainNode);
        gainNode.connect(this.ctx!.destination);

        osc.start(t + idx * duration);
        osc.stop(t + idx * duration + 0.3);
      });
    } catch {}
  }

  playGameOverSound() {
    if (this.isMuted) return;
    try {
      this.init();
      if (!this.ctx) return;
      const t = this.ctx.currentTime;
      // Descending minor theme
      const notes = [440.00, 415.30, 349.23, 329.63, 220.00]; // A minor sad decay
      const duration = 0.15;

      notes.forEach((freq, idx) => {
        const osc = this.ctx!.createOscillator();
        const gainNode = this.ctx!.createGain();

        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, t + idx * duration);

        gainNode.gain.setValueAtTime(0.15, t + idx * duration);
        gainNode.gain.exponentialRampToValueAtTime(0.001, t + idx * duration + 0.4);

        osc.connect(gainNode);
        gainNode.connect(this.ctx!.destination);

        osc.start(t + idx * duration);
        osc.stop(t + idx * duration + 0.5);
      });
    } catch {}
  }
}

const synth = new SoundSynthesizer();

export default function CoinRushGame() {
  const { user, userProfile, refreshProfile } = usePlayAuth();
  const navigate = useNavigate();

  // Redirect if guest (standard security in PlayZone)
  useEffect(() => {
    if (!user) {
      navigate('/play-zone');
    }
  }, [user, navigate]);

  // Game States
  const [currentLevelIdx, setCurrentLevelIdx] = useState(0);
  const activeLevel = RUSH_LEVELS[currentLevelIdx];

  const [knightPos, setKnightPos] = useState({ r: activeLevel.startR, c: activeLevel.startC });
  const [coinsLeft, setCoinsLeft] = useState<{ r: number; c: number }[]>(activeLevel.coins);
  const [enemies, setEnemies] = useState<Enemy[]>(JSON.parse(JSON.stringify(activeLevel.enemies)));
  
  const [movesRemaining, setMovesRemaining] = useState(activeLevel.moveLimit);
  const [timeLeft, setTimeLeft] = useState(activeLevel.timeLimit);
  const [lives, setLives] = useState(3);
  const [score, setScore] = useState(0);
  const [totalXpWon, setTotalXpWon] = useState(0);

  const [isGameOver, setIsGameOver] = useState(false);
  const [isLevelCleared, setIsLevelCleared] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [isGameRunning, setIsGameRunning] = useState(false);
  const [showFeeModal, setShowFeeModal] = useState(false);

  // Hover visual tracing states
  const [hoveredTile, setHoveredTile] = useState<{ r: number; c: number } | null>(null);

  // floating visual rewards animation states
  const [floatingRewards, setFloatingRewards] = useState<{ id: number; r: number; c: number; text: string; color: string }[]>([]);
  const floatingIdRef = useRef(0);

  // Timer Ref
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  // Fetch current score details
  const totalCoinsInLevel = activeLevel.coins.length;
  const exitOpen = coinsLeft.length === 0;

  // Initialize synth mute state from state
  useEffect(() => {
    synth.setMute(isMuted);
  }, [isMuted]);

  // Spawn visual candy popping float texts
  const spawnFloatingText = (r: number, c: number, text: string, color = 'text-brand-gold') => {
    const id = floatingIdRef.current++;
    setFloatingRewards(prev => [...prev, { id, r, c, text, color }]);
    setTimeout(() => {
      setFloatingRewards(prev => prev.filter(t => t.id !== id));
    }, 1200);
  };

  // Setup Level When CurrentLevelIdx shifts
  const setupLevel = (idx: number) => {
    const cfg = RUSH_LEVELS[idx];
    setKnightPos({ r: cfg.startR, c: cfg.startC });
    setCoinsLeft([...cfg.coins]);
    setEnemies(JSON.parse(JSON.stringify(cfg.enemies)));
    setMovesRemaining(cfg.moveLimit);
    setTimeLeft(cfg.timeLimit);
    setIsLevelCleared(false);
    setIsGameOver(false);
    setHoveredTile(null);
    setIsGameRunning(idx === 0 ? false : true); // Pause Level 1 first so they can read tips
  };

  useEffect(() => {
    setupLevel(currentLevelIdx);
  }, [currentLevelIdx]);

  // Main countdown timer loop
  useEffect(() => {
    if (isGameRunning && !isGameOver && !isLevelCleared) {
      timerRef.current = setInterval(() => {
        setTimeLeft(prev => {
          if (prev <= 1) {
            clearInterval(timerRef.current!);
            handleLifeDeduction("Out of Time! ⏰");
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [isGameRunning, isGameOver, isLevelCleared, currentLevelIdx]);

  // Standard legal knight moving calculation (2 in one dir, 1 perp)
  const getLegalKnightMoves = (currR: number, currC: number) => {
    const directions = [
      { dr: -2, dc: -1 }, { dr: -2, dc: 1 },
      { dr: -1, dc: -2 }, { dr: -1, dc: 2 },
      { dr: 1, dc: -2 },  { dr: 1, dc: 2 },
      { dr: 2, dc: -1 },  { dr: 2, dc: 1 }
    ];
    
    const legals: { r: number; c: number }[] = [];
    directions.forEach(d => {
      const targetR = currR + d.dr;
      const targetC = currC + d.dc;
      
      // Bounds check
      if (targetR >= 0 && targetR < activeLevel.rows && targetC >= 0 && targetC < activeLevel.cols) {
        // Obstacle check (cannot land on obstacles)
        const isBlocked = activeLevel.obstacles.some(o => o.r === targetR && o.c === targetC);
        if (!isBlocked) {
          legals.push({ r: targetR, c: targetC });
        }
      }
    });
    
    return legals;
  };

  const legalMoves = getLegalKnightMoves(knightPos.r, knightPos.c);

  // Game action: Knight Leap Triggered
  const makeMove = async (targetR: number, targetC: number) => {
    if (isGameOver || isLevelCleared) return;
    
    // Start timers automatically if not already running
    if (!isGameRunning) {
      setIsGameRunning(true);
    }

    // Step verification
    const isLegal = legalMoves.some(m => m.r === targetR && m.c === targetC);
    if (!isLegal) return;

    // Trigger Hop leap sound
    synth.playJumpSound();

    // Deduct steps remaining
    const nextMoves = movesRemaining - 1;
    setMovesRemaining(nextMoves);

    // Relocate knight
    setKnightPos({ r: targetR, c: targetC });

    // Step 1: Check Coin Collisions
    const coinMatchIdx = coinsLeft.findIndex(coin => coin.r === targetR && coin.c === targetC);
    let updatedCoins = [...coinsLeft];
    if (coinMatchIdx !== -1) {
      synth.playCoinSound();
      spawnFloatingText(targetR, targetC, "+10 XP! 🪙", "text-amber-400");
      setScore(prev => prev + 100);
      setTotalXpWon(prev => prev + 5); // 5 points per coin
      updatedCoins.splice(coinMatchIdx, 1);
      setCoinsLeft(updatedCoins);
    }

    // Step 2: Patrol shift of enemies
    const updatedEnemies = enemies.map(enemy => {
      let nextR = enemy.r;
      let nextC = enemy.c;
      let nextDir = enemy.dir;

      if (enemy.type === 'rook') {
        // Patrolling left and right
        nextC += nextDir;
        if (enemy.minC !== undefined && enemy.maxC !== undefined) {
          if (nextC > enemy.maxC) {
            nextC = enemy.maxC - 1;
            nextDir = -1;
          } else if (nextC < enemy.minC) {
            nextC = enemy.minC + 1;
            nextDir = 1;
          }
        }
      } else if (enemy.type === 'bishop') {
        // Patrolling diagonally or slide up-down rows
        nextR += nextDir;
        if (enemy.minR !== undefined && enemy.maxR !== undefined) {
          if (nextR > enemy.maxR) {
            nextR = enemy.maxR - 1;
            nextDir = -1;
          } else if (nextR < enemy.minR) {
            nextR = enemy.minR + 1;
            nextDir = 1;
          }
        }
      }

      return {
        ...enemy,
        r: nextR,
        c: nextC,
        dir: nextDir
      } as Enemy;
    });

    setEnemies(updatedEnemies);

    // Step 3: Intersection & Collision damage validation
    // Evaluate if landed on any patrolling enemy directly OR if intersected by laser/diagonal path!
    let tookDamage = false;
    let damageReason = "";

    // A. Direct hit
    const hitEnemyIdx = updatedEnemies.findIndex(e => e.r === targetR && e.c === targetC);
    if (hitEnemyIdx !== -1) {
      tookDamage = true;
      damageReason = `Crashed into Patrolling Guard! 🛡️`;
    }

    // B. Guard danger zone calculation (e.g. Rook laser lines check or Bishop diagonals check)
    if (!tookDamage) {
      updatedEnemies.forEach(e => {
        if (e.type === 'rook') {
          // If knight is in the same row AND has direct non-blocked sight
          if (e.r === targetR) {
            tookDamage = true;
            damageReason = `Caught in Rook's laser line-of-sight! ♜`;
          }
        } else if (e.type === 'bishop') {
          // Check diagonal intersection: |dr| === |dc|
          if (Math.abs(e.r - targetR) === Math.abs(e.c - targetC)) {
            tookDamage = true;
            damageReason = `Sniped by Bishop's diagonal view! ♝`;
          }
        }
      });
    }

    if (tookDamage) {
      handleLifeDeduction(damageReason);
      return;
    }

    // Step 4: Validate Level Victory Gate Trigger
    if (updatedCoins.length === 0 && targetR === activeLevel.exitR && targetC === activeLevel.exitC) {
      handleLevelVictory();
      return;
    }

    // Step 5: Check moves exhaustion
    if (nextMoves <= 0) {
      handleLifeDeduction("Out of Moves! ⚔️");
    }
  };

  // Lost a life or time-out penalty
  const handleLifeDeduction = (reason: string) => {
    synth.playHitObstacleSound();
    const nextLives = lives - 1;
    setLives(nextLives);
    
    // Respawn knight back to base
    setKnightPos({ r: activeLevel.startR, c: activeLevel.startC });
    setMovesRemaining(activeLevel.moveLimit);
    setTimeLeft(activeLevel.timeLimit);

    if (nextLives <= 0) {
      setIsGameOver(true);
      synth.playGameOverSound();
      setIsGameRunning(false);

      // Deduct entry fee (-100 XP) on complete defeat
      if (user && userProfile) {
        const cachedPoints = userProfile.points || 0;
        const newPoints = Math.max(0, cachedPoints - 100);
        addActivityLog({
          userId: user.uid,
          type: 'coin_rush_defeat',
          title: `Coin Rush: Defeated in Level ${activeLevel.number} ❌`,
          description: `Depleted all hearts in "${activeLevel.name}". Entry fee (-100 XP) lost.`,
          points: -100,
          timestamp: new Date()
        }).catch(() => {});

        updateUserProfile(user.uid, { points: newPoints }).catch(() => {});
        if (refreshProfile) refreshProfile();
      }
    } else {
      spawnFloatingText(activeLevel.startR, activeLevel.startC, "-1 Heart! ❤️", "text-red-500");
      alert(`⚠️ Oops! ${reason}\nRespawned back at base. You have ${nextLives} lives left.`);
    }
  };

  const handleLevelVictory = async () => {
    synth.playLevelCompleteSound();
    setIsLevelCleared(true);
    setIsGameRunning(false);
    
    // Calculate final score bonuses
    const speedBonus = timeLeft * 10;
    const movesBonus = movesRemaining * 100;
    setScore(prev => prev + speedBonus + movesBonus);

    // Save logs and sync XP progression with firebase
    if (user && userProfile) {
      try {
        const bonusXp = activeLevel.xpReward;
        const totalAwarded = bonusXp + Math.round(score / 500);
        
        // Scaled down rewards (cap single stage complete reward at 40 XP, not 500)
        const cappedReward = Math.min(totalAwarded, 40);
        
        // Push activity log to database
        await addActivityLog({
          userId: user.uid,
          type: 'coin_rush_level_clear',
          title: `Cleared Level ${activeLevel.number}! 🪙`,
          description: `Mastered "${activeLevel.name}" with ${lives} HP remaining, scoring +${cappedReward} Reward XP!`,
          points: cappedReward,
          timestamp: new Date()
        });

        // Update overall user profile Points
        const cachedPoints = userProfile.points || 0;
        await updateUserProfile(user.uid, {
          points: cachedPoints + cappedReward
        });

        if (refreshProfile) {
          await refreshProfile();
        }
      } catch (err) {
        console.error("Firebase sync error on Level Victory:", err);
      }
    }
  };

  // Skip / Next Level helper
  const handleNextLevel = () => {
    if (currentLevelIdx < RUSH_LEVELS.length - 1) {
      setCurrentLevelIdx(prev => prev + 1);
    } else {
      // Completed all levels!
      alert("✨ CONGRATULATIONS! ✨\nYou have mastered all levels of Knight's Coin Rush! You are a true Knight leap master. 🏰♞");
      navigate('/play-zone');
    }
  };

  const handleRetryLevel = () => {
    setLives(3);
    setScore(0);
    setTotalXpWon(0);
    setupLevel(currentLevelIdx);
  };

  // Keyboard navigation helpers overlaying numbers
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const keyVal = parseInt(e.key);
      if (!isNaN(keyVal) && keyVal >= 1 && keyVal <= legalMoves.length) {
        const target = legalMoves[keyVal - 1];
        if (target) {
          makeMove(target.r, target.c);
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [legalMoves, knightPos]);

  // Utility to check if tile has hover trail
  const getHoverPathCells = (startR: number, startC: number, endR: number, endC: number) => {
    const path: { r: number; c: number }[] = [];
    const diffR = endR - startR;
    const diffC = endC - startC;

    // Knight L-movement is either 2 horizontal + 1 vertical OR 2 vertical + 1 horizontal
    if (Math.abs(diffR) === 2 && Math.abs(diffC) === 1) {
      // Step vertical 2, then horizontal 1
      path.push({ r: startR + Math.sign(diffR), c: startC });
      path.push({ r: startR + diffR, c: startC });
      path.push({ r: endR, c: endC });
    } else if (Math.abs(diffR) === 1 && Math.abs(diffC) === 2) {
      // Step horizontal 2, then vertical 1
      path.push({ r: startR, c: startC + Math.sign(diffC) });
      path.push({ r: startR, c: startC + diffC });
      path.push({ r: endR, c: endC });
    }
    return path;
  };

  const hoveredPathColors = hoveredTile && legalMoves.some(m => m.r === hoveredTile.r && m.c === hoveredTile.c)
    ? getHoverPathCells(knightPos.r, knightPos.c, hoveredTile.r, hoveredTile.c)
    : [];

  return (
    <div className="min-h-screen bg-slate-950 text-white pt-28 pb-20 relative overflow-hidden">
      {/* Glow Effects */}
      <div className="absolute top-[10%] left-[-10%] w-[400px] h-[400px] bg-green-500/5 rounded-full blur-[120px] pointer-events-none" />
      <div className="absolute bottom-[10%] right-[-10%] w-[500px] h-[500px] bg-amber-500/5 rounded-full blur-[140px] pointer-events-none" />

      <div className="max-w-7xl mx-auto px-4 md:px-8 relative z-10">
        
        {/* Top Back Action Header */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-8">
          <Link 
            to="/play-zone" 
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-900 border border-slate-800 text-xs font-black uppercase text-slate-400 hover:text-white hover:border-slate-700 transition-all cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" /> Exit to Play Zone
          </Link>

          <div className="flex items-center gap-4">
            <button
              onClick={() => setIsMuted(!isMuted)}
              className="p-2 w-10 h-10 rounded-xl bg-slate-900 border border-slate-800 text-slate-400 hover:text-white flex items-center justify-center transition-all cursor-pointer"
              title={isMuted ? "Unmute sounds" : "Mute sounds"}
            >
              {isMuted ? <VolumeX className="w-5 h-5 text-red-400" /> : <Volume2 className="w-5 h-5 text-green-400" />}
            </button>

            <span className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-green-500/10 text-green-400 text-xs font-black uppercase tracking-wider border border-green-500/20">
              <Trophy className="w-3.5 h-3.5" /> XP Points: {userProfile?.points || 0}
            </span>
          </div>
        </div>

        {/* Central Display Game Layout Split */}
        <div className="grid lg:grid-cols-12 gap-8 items-start">
          
          {/* LEFT COLUMN: The Interactive Gameboard Grid */}
          <div className="lg:col-span-8 flex flex-col items-center w-full">
            
            {/* Level & Dashboard Header Panel */}
            <div className="w-full glass-card p-5 border-slate-800 rounded-3xl mb-6 bg-slate-900/60 leading-none">
              <div className="flex justify-between items-center mb-3">
                <span className="text-[10px] bg-amber-500/15 text-amber-400 font-black px-3 py-1 rounded-full uppercase tracking-widest border border-amber-500/20">
                  Level {activeLevel.number} of {RUSH_LEVELS.length}
                </span>
                
                {/* Hearts / Lives indicator */}
                <div className="flex items-center gap-1.5" title="Remaining Lives">
                  {[...Array(3)].map((_, i) => (
                    <Heart 
                      key={i} 
                      className={`w-5 h-5 transition-transform duration-300 ${
                        i < lives 
                          ? 'text-red-500 fill-red-500 animate-pulse' 
                          : 'text-slate-700'
                      }`} 
                    />
                  ))}
                </div>
              </div>
              
              <h2 className="text-xl md:text-2xl font-display font-black uppercase text-white tracking-wide mt-1">
                {activeLevel.name}
              </h2>
              <div className="flex flex-wrap items-center gap-3 mt-3 text-[10px] font-black uppercase tracking-wider">
                <span className="text-amber-400 bg-amber-500/10 px-2.5 py-1 rounded-md border border-amber-500/20">
                  🎟️ Entry Fee: 25 XP
                </span>
                <span className="text-green-400 bg-green-500/10 px-2.5 py-1 rounded-md border border-green-500/20">
                  🏆 Victory: +{activeLevel.xpReward} XP
                </span>
                <span className="text-slate-400">
                  Wrong / Defeat: -25 XP (Entry Fee Lost)
                </span>
              </div>
              {userProfile && userProfile.points < 25 && (
                <div className="mt-4 p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs">
                  <div className="text-rose-300 font-medium">
                    <strong className="text-rose-400 font-black uppercase">Low XP Warning:</strong> You have {userProfile.points} XP (Need 25 XP). Play our Free Academy game to earn XP back!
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

            {/* Game Canvas Board Wrapper */}
            <div className="relative w-full aspect-square max-w-[680px] bg-slate-950 border-4 border-slate-800 rounded-2xl overflow-hidden shadow-2xl p-2 select-none">
              {/* Chess Board Grid Matrix */}
              <div 
                className="w-full h-full grid gap-1.5"
                style={{ 
                  gridTemplateRows: `repeat(${activeLevel.rows}, minmax(0, 1fr))`,
                  gridTemplateColumns: `repeat(${activeLevel.cols}, minmax(0, 1fr))` 
                }}
              >
                {Array.from({ length: activeLevel.rows }).map((_, rIdx) => {
                  return Array.from({ length: activeLevel.cols }).map((_, cIdx) => {
                    const isDark = (rIdx + cIdx) % 2 === 1;
                    const isKnight = knightPos.r === rIdx && knightPos.c === cIdx;
                    
                    const isCoin = coinsLeft.some(coin => coin.r === rIdx && coin.c === cIdx);
                    const isObstacle = activeLevel.obstacles.some(o => o.r === rIdx && o.c === cIdx);
                    const isExit = activeLevel.exitR === rIdx && activeLevel.exitC === cIdx;

                    // Legal destination overlays
                    const targetIdx = legalMoves.findIndex(m => m.r === rIdx && m.c === cIdx);
                    const isLegalMove = targetIdx !== -1;

                    // Hover path tracing
                    const isHoverPathCell = hoveredPathColors.some(p => p.r === rIdx && p.c === cIdx);

                    // Patrolling guard checks
                    const activeEnemy = enemies.find(e => e.r === rIdx && e.c === cIdx);
                    let isInAttackLine = false;
                    let lineIcon = "";

                    enemies.forEach(e => {
                      if (e.type === 'rook' && e.r === rIdx) {
                        isInAttackLine = true;
                        lineIcon = "♜";
                      }
                      if (e.type === 'bishop' && Math.abs(e.r - rIdx) === Math.abs(e.c - cIdx)) {
                        isInAttackLine = true;
                        lineIcon = "♝";
                      }
                    });

                    return (
                      <div
                        key={`${rIdx}-${cIdx}`}
                        onMouseEnter={() => isLegalMove && setHoveredTile({ r: rIdx, c: cIdx })}
                        onMouseLeave={() => setHoveredTile(null)}
                        onClick={() => isLegalMove && makeMove(rIdx, cIdx)}
                        className={`relative rounded-lg flex items-center justify-center transition-all ${
                          isDark 
                            ? 'bg-slate-900 border border-slate-900/40' 
                            : 'bg-slate-800/80 border border-slate-800/20'
                        } ${
                          isObstacle 
                            ? 'bg-red-500/10 border-2 border-red-500/40 opacity-90 cursor-not-allowed !text-red-400' 
                            : ''
                        } ${
                          isLegalMove 
                            ? 'ring-2 ring-emerald-500/40 bg-emerald-500/[0.04] cursor-pointer hover:scale-95' 
                            : ''
                        } ${
                          isHoverPathCell ? 'bg-emerald-500/15 font-bold scale-[0.98]' : ''
                        }`}
                      >
                        {/* Static coordinate labels */}
                        {rIdx === activeLevel.rows - 1 && (
                          <span className="absolute bottom-0.5 right-1 pointer-events-none text-[8px] font-bold text-slate-600 font-mono">
                            {String.fromCharCode(97 + cIdx)}
                          </span>
                        )}
                        {cIdx === 0 && (
                          <span className="absolute top-0.5 left-1 pointer-events-none text-[8px] font-bold text-slate-600 font-mono">
                            {activeLevel.rows - rIdx}
                          </span>
                        )}

                        {/* Guard Attack Line Lasers / Threat Overlay */}
                        {isInAttackLine && !isObstacle && !isKnight && (
                          <div className="absolute inset-0 bg-red-400/[0.03] animate-pulse border border-red-500/10 flex items-center justify-center">
                            <span className="text-[6px] text-red-500 font-black opacity-30 select-none">LASER {lineIcon}</span>
                          </div>
                        )}

                        {/* 1. Obstacle block */}
                        {isObstacle && (
                          <span className="font-display font-black text-xs uppercase tracking-tighter text-red-500 animate-pulse text-center select-none">
                            ⚡ BLOCK
                          </span>
                        )}

                        {/* 2. Knight representation */}
                        {isKnight && (
                          <motion.div 
                            layoutId="knight-token"
                            className="z-20 text-4xl md:text-5xl lg:text-6xl filter drop-shadow-[0_4px_10px_rgba(34,197,94,0.4)] cursor-pointer"
                          >
                            ♞
                          </motion.div>
                        )}

                        {/* 3. Gold Coins */}
                        {isCoin && !isKnight && (
                          <motion.div 
                            animate={{ scale: [1, 1.1, 1], rotate: [0, 10, -10, 0] }}
                            transition={{ repeat: Infinity, duration: 1.8 }}
                            className="z-10 text-2xl md:text-3xl lg:text-4xl filter drop-shadow-[0_2px_4px_rgba(234,179,8,0.5)] cursor-pointer"
                          >
                            🪙
                          </motion.div>
                        )}

                        {/* 4. Exit / Gate Castle representation */}
                        {isExit && (
                          <div className={`z-15 absolute inset-0 flex flex-col items-center justify-center p-1 font-sans rounded-lg ${
                            exitOpen 
                              ? 'bg-amber-500/15 border-2 border-amber-400 animate-pulse text-amber-300' 
                              : 'opacity-40 text-slate-600'
                          }`}>
                            <span className="text-2xl md:text-3xl lg:text-4xl">🏰</span>
                            <span className="text-[7px] md:text-[9px] font-black uppercase text-center mt-0.5 tracking-tight leading-none">
                              {exitOpen ? "EXIT OPEN!" : "GATE LOCKED"}
                            </span>
                          </div>
                        )}

                        {/* 5. Active Patrol Enemy (Rook or Bishop) */}
                        {activeEnemy && (
                          <div className="z-15 absolute text-3xl md:text-4xl lg:text-5xl filter drop-shadow-[0_3px_6px_rgba(239,68,68,0.6)] animate-bounce select-none">
                            {activeEnemy.type === 'rook' ? '♜' : '♝'}
                          </div>
                        )}

                        {/* 6. Legal Move Overlay Targets */}
                        {isLegalMove && !isKnight && (
                          <div className="absolute inset-0 flex items-center justify-center">
                            <span className="w-5 h-5 rounded-full bg-emerald-500 border border-emerald-400 flex items-center justify-center text-[9px] font-black text-slate-950 shadow-md">
                              {targetIdx + 1}
                            </span>
                          </div>
                        )}

                        {/* Floating texts */}
                        {floatingRewards.filter(t => t.r === rIdx && t.c === cIdx).map(f => (
                          <motion.div
                            key={f.id}
                            initial={{ opacity: 1, y: 0 }}
                            animate={{ opacity: 0, y: -40 }}
                            transition={{ duration: 1 }}
                            className={`absolute z-30 font-black text-xs pointer-events-none drop-shadow ${f.color}`}
                          >
                            {f.text}
                          </motion.div>
                        ))}

                      </div>
                    );
                  });
                })}
              </div>

              {/* Pause Intro Overlay for level start */}
              {!isGameRunning && !isGameOver && !isLevelCleared && (
                <div className="absolute inset-0 bg-slate-950/90 backdrop-blur-sm flex flex-col items-center justify-center text-center p-6 z-30">
                  <div className="p-4 bg-amber-500/10 border border-amber-500/20 rounded-2xl text-amber-400 mb-4 animate-bounce">
                    <Gamepad2 className="w-10 h-10" />
                  </div>
                  <h3 className="text-xl font-display font-black text-white uppercase italic tracking-wide">
                    {activeLevel.name} Setup
                  </h3>
                  <p className="text-slate-400 text-xs font-semibold leading-relaxed max-w-sm mt-3 mb-6">
                    {activeLevel.tips}
                  </p>
                  <div className="mb-4">
                    <span className="px-3.5 py-1 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-400 font-bold text-xs">
                      🎟️ Entry Fee: 100 XP
                    </span>
                  </div>
                  <button 
                    onClick={() => {
                      setShowFeeModal(true);
                    }}
                    className="px-6 py-3 rounded-xl bg-green-500 hover:bg-green-600 text-slate-950 text-xs font-black uppercase tracking-widest cursor-pointer shadow-lg shadow-green-500/20 flex items-center gap-2"
                  >
                    🚀 Start Level Challenge (100 XP)
                  </button>
                </div>
              )}

              {/* Game Over modal overlay */}
              {isGameOver && (
                <div className="absolute inset-0 bg-red-950/90 backdrop-blur-sm flex flex-col items-center justify-center text-center p-6 z-30 leading-none">
                  <div className="p-4 bg-red-500/20 border border-red-500/30 rounded-2xl text-red-400 mb-4 animate-pulse">
                    <AlertTriangle className="w-10 h-10" />
                  </div>
                  <h3 className="text-2xl font-display font-black text-white uppercase italic tracking-wide">
                    Defeated! ⚔️
                  </h3>
                  <p className="text-slate-400 text-xs font-semibold leading-relaxed max-w-sm mt-2 mb-6">
                    You have run out of lives. Review the Knight's L-shape route layout diagram to plan your jumps more efficiently and try again!
                  </p>
                  <button 
                    onClick={handleRetryLevel}
                    className="px-6 py-3 rounded-xl bg-white text-slate-950 text-xs font-black uppercase tracking-widest cursor-pointer hover:bg-slate-200 transition-all flex items-center gap-2 shadow-lg"
                  >
                    <RotateCcw className="w-4 h-4" /> Restart Level
                  </button>
                </div>
              )}

              {/* Level Cleared congratulations overlay */}
              {isLevelCleared && (
                <div className="absolute inset-0 bg-green-950/95 backdrop-blur-sm flex flex-col items-center justify-center text-center p-6 z-30 leading-none">
                  <div className="p-4 bg-green-500/20 border border-green-500/30 rounded-2xl text-green-400 mb-3 animate-bounce">
                    <CheckCircle className="w-10 h-10" />
                  </div>
                  <h3 className="text-2xl font-display font-black text-white uppercase italic tracking-wide">
                    Stage Cleared! 🎉
                  </h3>
                  <p className="text-green-300 text-sm font-black mt-1 mb-2">
                    +{activeLevel.xpReward} Reward XP Added!
                  </p>
                  <div className="bg-slate-950/60 p-4 rounded-xl border border-green-500/20 w-full max-w-xs space-y-2 mb-6 text-left">
                    <div className="flex justify-between text-xs text-slate-400">
                      <span>Speed Bonus:</span>
                      <span className="text-white font-bold">{timeLeft * 10} pts</span>
                    </div>
                    <div className="flex justify-between text-xs text-slate-400">
                      <span>Moves Left Bonus:</span>
                      <span className="text-white font-bold">{movesRemaining * 100} pts</span>
                    </div>
                    <div className="border-t border-slate-800 pt-2 flex justify-between text-xs font-black text-amber-400 uppercase">
                      <span>Total Score:</span>
                      <span>{score} pts</span>
                    </div>
                  </div>
                  <button 
                    onClick={handleNextLevel}
                    className="w-full max-w-xs px-6 py-3.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-black uppercase tracking-widest cursor-pointer shadow-lg shadow-amber-500/20 flex items-center justify-center gap-2"
                  >
                    {currentLevelIdx === RUSH_LEVELS.length - 1 ? "Complete Journey 🏆" : "Load Next level"} <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              )}

            </div>
          </div>

          {/* RIGHT COLUMN: Instructions, Stats, Controls Dashboard */}
          <div className="lg:col-span-4 space-y-6">
            
            {/* Active Level Live Core Stats widget */}
            <div className="glass-card p-6 border-slate-800 rounded-3xl bg-slate-900/40">
              <h4 className="text-xs font-black text-slate-400 uppercase tracking-widest border-b border-slate-800 pb-3 mb-4 flex items-center gap-2">
                <Gamepad2 className="w-4 h-4 text-green-400" /> Active Stage Stats
              </h4>

              <div className="grid grid-cols-2 gap-4">
                
                {/* Timer details */}
                <div className="bg-slate-950/60 p-4 rounded-2xl border border-slate-850">
                  <div className="text-[10px] uppercase font-black text-slate-500 tracking-wider flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-blue-400" /> Timer Countdown
                  </div>
                  <div className={`text-2xl font-display font-black italic mt-1.5 ${
                    timeLeft <= 10 ? 'text-red-400 animate-pulse' : 'text-slate-200'
                  }`}>
                    {timeLeft} <span className="text-xs font-medium text-slate-500">seconds</span>
                  </div>
                </div>

                {/* Move Counter */}
                <div className="bg-slate-950/60 p-4 rounded-2xl border border-slate-850">
                  <div className="text-[10px] uppercase font-black text-slate-500 tracking-wider flex items-center gap-1.5">
                    <Zap className="w-3.5 h-3.5 text-amber-400 animate-pulse" /> Moves Left
                  </div>
                  <div className={`text-2xl font-display font-black italic mt-1.5 ${
                    movesRemaining <= 4 ? 'text-red-400 animate-pulse' : 'text-slate-200'
                  }`}>
                    {movesRemaining} <span className="text-xs font-medium text-slate-500">left</span>
                  </div>
                </div>

                {/* Coins progress */}
                <div className="bg-slate-950/60 p-4 rounded-2xl border border-slate-850">
                  <div className="text-[10px] uppercase font-black text-slate-500 tracking-wider flex items-center gap-1.5">
                    <Coins className="w-3.5 h-3.5 text-yellow-400 animate-spin" /> Level Coins
                  </div>
                  <div className="text-2xl font-display font-black text-slate-200 italic mt-1.5">
                    {totalCoinsInLevel - coinsLeft.length}
                    <span className="text-slate-550 font-normal">/{totalCoinsInLevel}</span>
                  </div>
                </div>

                {/* Status Indicator */}
                <div className="bg-slate-950/60 p-4 rounded-2xl border border-slate-850">
                  <div className="text-[10px] uppercase font-black text-slate-500 tracking-wider">
                    Exit Status
                  </div>
                  <div className={`text-xs font-black uppercase mt-2.5 px-2 py-1 rounded-md inline-block ${
                    exitOpen 
                      ? 'bg-amber-500/10 border border-amber-500/20 text-amber-400 animate-pulse' 
                      : 'bg-slate-900 border border-slate-800 text-slate-500'
                  }`}>
                    {exitOpen ? "🏰 EXIT OPEN!" : "🔒 UNLOCK EN ROUTE"}
                  </div>
                </div>

              </div>

              {/* Action buttons */}
              <div className="flex gap-2.5 mt-5">
                <button
                  type="button"
                  onClick={handleRetryLevel}
                  className="flex-1 bg-slate-900 hover:bg-slate-850 text-slate-200 border border-slate-800 hover:border-slate-750 text-xs font-black uppercase tracking-widest py-3.5 rounded-xl cursor-pointer transition-all flex items-center justify-center gap-2"
                >
                  <RotateCcw className="w-4 h-4" /> Restart Level
                </button>
              </div>

            </div>

            {/* Interactive Knight Moving Education Section */}
            <div className="glass-card p-6 border-slate-800 rounded-3xl bg-slate-900/40">
              <h4 className="text-xs font-black text-slate-400 uppercase tracking-widest border-b border-slate-800 pb-3 mb-4 flex items-center gap-2">
                <HelpCircle className="w-4 h-4 text-amber-400 animate-pulse" /> How to Play & Controls
              </h4>

              <div className="space-y-3.5 text-slate-400 text-xs font-semibold leading-relaxed">
                <p>
                  🎯 <strong className="text-white">Goal:</strong> Control the Chess Knight ♞ to collect all gold coins 🪙 before you run out of moves or time, then escape through the castle 🏰!
                </p>
                <div className="p-3.5 rounded-2xl bg-slate-950/50 border border-slate-850 space-y-1.5">
                  <div className="text-white font-extrabold uppercase text-[10px] tracking-wider mb-1 flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-amber-400 animate-ping" /> Knight Navigation Tip:
                  </div>
                  <p>
                    Knights move strictly in an <strong className="text-amber-400">"L" shape</strong>: 2 squares up, down, left or right, and then 1 square to either side!
                  </p>
                  <p className="text-slate-500 text-[10px]">
                    The grid highlights valid options. Hover your mouse/finger to check out the dotted movement path!
                  </p>
                </div>
                
                <div className="bg-slate-950/50 p-3.5 rounded-2xl border border-slate-850">
                  <div className="text-white font-extrabold text-[10px] uppercase tracking-wider mb-1">
                    ⌨️ Speedy Keyboard Controls:
                  </div>
                  <p className="text-[10px] text-slate-450 leading-normal">
                    Press keys <kbd className="bg-slate-800 text-slate-300 px-1 py-0.5 rounded border border-slate-700 text-[9px] font-mono">1</kbd> to <kbd className="bg-slate-800 text-slate-300 px-1 py-0.5 rounded border border-slate-700 text-[9px] font-mono">8</kbd> on your keyboard to instantly hop to the targeted legal move of your choice!
                  </p>
                </div>
              </div>
            </div>

            {/* Campaign Progression Panel */}
            <div className="glass-card p-6 border-slate-800 rounded-3xl bg-slate-900/20">
              <h4 className="text-xs font-black text-slate-400 uppercase tracking-widest border-b border-slate-800 pb-3 mb-4">
                Level Selection Map
              </h4>
              <div className="space-y-2.5">
                {RUSH_LEVELS.map((lvl, idx) => {
                  const isActive = idx === currentLevelIdx;
                  return (
                    <button
                      key={lvl.number}
                      disabled={isGameRunning && !isLevelCleared}
                      onClick={() => {
                        synth.playJumpSound();
                        setCurrentLevelIdx(idx);
                      }}
                      className={`w-full p-3.5 rounded-xl border text-left flex items-center justify-between transition-all ${
                        isActive 
                          ? 'bg-amber-500/10 border-amber-400 text-white' 
                          : 'bg-slate-900/40 border-slate-805 text-slate-400 hover:border-slate-700 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed'
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <span className={`w-6 h-6 rounded-lg flex items-center justify-center text-[10px] font-black ${
                          isActive ? 'bg-amber-400 text-slate-950' : 'bg-slate-800 text-slate-450'
                        }`}>
                          {lvl.number}
                        </span>
                        <div>
                          <span className="text-xs font-bold block">{lvl.name}</span>
                          <span className="text-[9px] text-slate-500 font-extrabold uppercase tracking-wider">
                            {lvl.coins.length} Coins • {lvl.enemies.length === 0 ? 'Peaceful Grid' : 'Guard Patrolled'}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 text-[10px] font-black text-green-400">
                        {lvl.xpReward} XP
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

          </div>

        </div>

      </div>

      <GameEntryConfirmationModal
        isOpen={showFeeModal}
        onClose={() => setShowFeeModal(false)}
        config={GAME_XP_FEES['coin-rush']}
        onConfirm={() => {
          setShowFeeModal(false);
          synth.playJumpSound();
          setIsGameRunning(true);
        }}
      />
    </div>
  );
}
