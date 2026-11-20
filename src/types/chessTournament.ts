export interface TournamentPlayer {
  uid: string;
  username: string;
  photoURL: string;
  points: number;
  wins: number;
  losses: number;
  draws: number;
  streak: number; // Consecutive wins (Arena multiplier!)
  status: 'waiting' | 'playing' | 'idle';
  currentGameId: string | null;
  waitingSince?: number; // timestamp in ms of when the player joined the queue
}

export interface Tournament {
  id: string;
  title: string;
  description: string;
  durationMinutes: number;
  secondsPerPlayer: number;
  incrementSeconds: number;
  status: 'pending' | 'active' | 'completed';
  createdAt: any; // Timestamp
  startTime?: any; // Timestamp
  createdBy: string;
  players: { [uid: string]: TournamentPlayer };
}

export interface TournamentGame {
  id: string;
  tournamentId: string;
  whitePlayer: {
    uid: string;
    username: string;
    photoURL: string;
  };
  blackPlayer: {
    uid: string;
    username: string;
    photoURL: string;
  };
  fen: string;
  turn: 'w' | 'b';
  history: string[];
  whiteTimeRemaining: number; // ms
  blackTimeRemaining: number; // ms
  lastMoveTime: number; // Javascript ms timestamp of the last move state
  status: 'active' | 'mate' | 'draw' | 'resign_white' | 'resign_black' | 'timeout_white' | 'timeout_black';
  winner: 'w' | 'b' | 'draw' | null;
  winnerUid: string | null;
  createdAt: any; // Timestamp
  updatedAt: any; // Timestamp
}
