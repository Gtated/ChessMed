/**
 * Lichess Reusable API Service Functions
 * Proxy requests through internal express server to securely query Lichess endpoints
 */

export interface LichessTournament {
  id: string;
  name?: string;
  fullName?: string;
  createdBy: string;
  system: string;
  minutes: number;
  clock: {
    limit: number;
    increment: number;
  };
  variant: {
    key: string;
    name: string;
  };
  rated: boolean;
  isStarted: boolean;
  isFinished: boolean;
  secondsToStart?: number;
  nbPlayers: number;
  [key: string]: any;
}

export interface StandingPlayer {
  rank: number;
  score: number;
  rating: number;
  username: string;
  withdraw?: boolean;
  sheet?: {
    scores: number[];
    fire: boolean;
  };
  performance?: number;
}

export interface LichessGame {
  id: string;
  rated: boolean;
  variant: string;
  speed: string;
  perf: string;
  createdAt: number;
  lastMoveAt?: number;
  status: string; // e.g. "started", "mate", "resign", "outoftime", "draw"
  players: {
    white: {
      user: {
        id: string;
        name: string;
      };
      rating: number;
      ratingDiff?: number;
    };
    black: {
      user: {
        id: string;
        name: string;
      };
      rating: number;
      ratingDiff?: number;
    };
  };
  winner?: 'white' | 'black';
  clock?: {
    initial: number;
    increment: number;
    totalTime: number;
  };
  moves?: string;
  pgn?: string;
  [key: string]: any;
}

/**
 * Fetches main Lichess tournament metadata details from internal secure proxy
 * @param tournamentId Lichess tournament unique identifier
 */
export async function fetchLichessTournamentDetails(tournamentId: string): Promise<LichessTournament> {
  const response = await fetch(`/api/lichess/tournament/${tournamentId}`);
  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.error || `HTTP ${response.status}: Failed to load tournament details`);
  }
  return response.json();
}

/**
 * Fetches tournament players standings results NDJSON array from internal proxy
 * @param tournamentId Lichess tournament unique identifier
 */
export async function fetchLichessTournamentStandings(tournamentId: string): Promise<StandingPlayer[]> {
  const response = await fetch(`/api/lichess/tournament/${tournamentId}/results`);
  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.error || `HTTP ${response.status}: Failed to load tournament standings`);
  }
  return response.json();
}

/**
 * Fetches live and completed games for the given Lichess tournament via internal proxy
 * @param tournamentId Lichess tournament unique identifier
 * @param max maximum games to fetch (default: 30)
 */
export async function fetchLichessTournamentGames(tournamentId: string, max = 30): Promise<LichessGame[]> {
  const response = await fetch(`/api/lichess/tournament/${tournamentId}/games?max=${max}`);
  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.error || `HTTP ${response.status}: Failed to load tournament games`);
  }
  return response.json();
}
