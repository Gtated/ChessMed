export interface UserProfile {
  uid: string;
  username: string;
  fullName?: string;
  age?: number;
  phone?: string;
  countryCode?: string;
  email: string;
  photoURL?: string;
  points: number;
  streak: number;
  quizzesPlayed: number;
  correctAnswers: number;
  joinedAt: any; // Timestamp
  lastQuizAttempt?: any; // Timestamp
  badges: string[];
  dailyXpEarned?: number;
  monthlyXp?: number;
  lastXpDate?: string;
  
  // ChessMed Rating System Fields
  rating: number;
  peakRating: number;
  gamesPlayed: number;
  wins: number;
  losses: number;
  draws: number;
  monthlyRating: number;
  monthlyPeakRating: number;
  tournamentRating: number;
  tournamentPeakRating: number;
  trophyStatus?: string; // 'none' | 'contacted' | 'shipped' | 'delivered'
  trophyNotes?: string;  // Contact info, dispatched details, etc.
  shippingAddress?: string; // Physical shipping address form
  phoneVerified?: boolean;
  notified25k?: boolean;
  notified50k?: boolean;
  lastMilestoneEmailSentAt?: any;
  starterXpGranted?: boolean;
  milestonesClaimed?: number[];
  prizeCustomNotes?: Record<string, string>;
  /** XP titles claimed before app 1.2.8 (old server /api/titles/claim; never written by the client). Kept forever.
   *  Since 1.2.8 the app also unlocks every title whose XP threshold is <= `points` (src/native/titles.tsx). */
  title?: string;
  ownedTitles?: string[];
  prizeStatus?: Record<string, 'pending' | 'approved' | 'shipped' | 'delivered'>;
  completedSuperstars?: string[]; // Keys/names of superstars already completed by the user
}

export type QuizType = 'trivia' | 'opening' | 'player' | 'history' | 'champion';

export interface QuizQuestion {
  id: string;
  question: string;
  type: QuizType;
  options: string[];
  correctAnswerIndex: number;
  explanation: string;
  date: string; // YYYY-MM-DD
}

export interface QuizAttempt {
  id?: string;
  userId: string;
  quizId: string;
  solvedAt: any; // Timestamp
  isCorrect: boolean;
  pointsAwarded: number;
}

export interface PlayerGuessChallenge {
  id: string;
  name: string; // Name of the famous chess player (e.g., "Magnus Carlsen")
  imageUrl: string; // URL of their photo
  clues: string[]; // List of historical/achievement clues
  date: string; // YYYY-MM-DD
  aliases?: string[]; // Optional accepted nicknames, abbreviations, or surnames (e.g., ["nepo", "ian"])
  superstarKey?: string; // Canonical identifier (e.g. "magnus-carlsen")
}

export interface PlayerGuessLog {
  id?: string;
  userId: string;
  challengeId: string;
  superstarKey?: string;
  superstarName?: string;
  guessedAt: any; // Timestamp
  cluesRevealedCount: number; // 1, 2, or 3
  isCorrect: boolean;
  pointsAwarded: number; // 150, 100, or 50
}

export interface ActivityLog {
  id?: string;
  userId: string;
  type: string; // 'quiz_correct' | 'quiz_wrong' | 'player_guess_correct' | 'badge_unlocked' | 'streak_milestone'
  title: string;
  description: string;
  points: number;
  timestamp: any; // Timestamp
}

export interface BadgeDefinition {
  id: string;
  title: string;
  description: string;
  icon: string; // lucide icon name
  rarity: 'common' | 'rare' | 'epic' | 'legendary';
  color: string;
}

export const CHESS_BADGES: BadgeDefinition[] = [
  {
    id: 'daily_champion',
    title: 'Daily Champion',
    description: 'Earned the most XP of everyone in a day!',
    icon: 'Trophy',
    rarity: 'legendary',
    color: 'from-amber-400 to-yellow-600',
  },
  {
    id: 'first_win',
    title: 'First Step',
    description: 'Answered your first Daily Quiz correctly!',
    icon: 'Compass',
    rarity: 'common',
    color: 'from-emerald-500 to-green-600',
  },
  {
    id: 'streak_7',
    title: '7-Day Fire',
    description: 'Maintained a consecutive 7-day learning streak! (+500 XP Awarded)',
    icon: 'Flame',
    rarity: 'rare',
    color: 'from-orange-500 to-red-600',
  },
  {
    id: 'streak_14',
    title: '14-Day Tactical Champion',
    description: 'Crushed a consecutive 14-day streak! (+1,200 XP Awarded)',
    icon: 'Zap',
    rarity: 'epic',
    color: 'from-amber-500 to-yellow-600',
  },
  {
    id: 'streak_21',
    title: '21-Day Consistency Master',
    description: 'Unstoppable 3 weeks of daily games! (+2,000 XP Awarded)',
    icon: 'Award',
    rarity: 'epic',
    color: 'from-purple-500 to-indigo-600',
  },
  {
    id: 'streak_28',
    title: '28-Day Grandmaster Dedication',
    description: 'Completed 4 full weeks of chess supremacy! (+3,500 XP Awarded)',
    icon: 'Crown',
    rarity: 'legendary',
    color: 'from-rose-500 to-red-700',
  },
  {
    id: 'chess_historian',
    title: 'Chess Historian',
    description: 'Solved 10 trivia or history-related quizzes.',
    icon: 'BookOpen',
    rarity: 'rare',
    color: 'from-blue-500 to-indigo-600',
  },
  {
    id: 'grandmaster_brain',
    title: 'Grandmaster Brain',
    description: 'Guessed a famous player on the very first clue!',
    icon: 'Brain',
    rarity: 'epic',
    color: 'from-purple-500 to-fuchsia-600',
  },
  {
    id: 'quiz_master',
    title: 'Quiz Master',
    description: 'Answered 20 quizzes correctly with perfect accuracy.',
    icon: 'Trophy',
    rarity: 'legendary',
    color: 'from-yellow-400 to-amber-600',
  },
  {
    id: 'tactical_genius',
    title: 'Tactical Genius',
    description: 'Solved an official tactical puzzle in ChessMed Puzzle Arena!',
    icon: 'Swords',
    rarity: 'epic',
    color: 'from-violet-500 to-purple-600',
  },
];

export interface LichessPuzzleGamePlayer {
  name: string;
  id?: string;
  color: 'white' | 'black';
  rating: number;
}

export interface LichessPuzzle {
  id: string;
  rating: number;
  plays: number;
  initialPly: number;
  solution: string[];
  themes: string[];
}

export interface LichessPuzzleResponse {
  game: {
    id: string;
    perf: {
      key: string;
      name: string;
    };
    rated: boolean;
    players: LichessPuzzleGamePlayer[];
    pgn: string;
    clock?: string;
  };
  puzzle: LichessPuzzle;
}
