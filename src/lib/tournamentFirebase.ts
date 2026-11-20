import { 
  collection, 
  doc, 
  getDoc, 
  getDocs, 
  setDoc, 
  updateDoc, 
  addDoc, 
  deleteDoc,
  query, 
  where, 
  orderBy, 
  limit, 
  serverTimestamp,
  increment,
  writeBatch
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import { Tournament, TournamentPlayer, TournamentGame } from '../types/chessTournament';
import { UserProfile } from '../types/chessPlay';
import { addActivityLog, updateUserProfile, updateUserGamesRating } from './chessFirebase';

// 1. Create a Tournament (Admin Only)
export async function createTournament(
  title: string,
  description: string,
  durationMinutes: number,
  secondsPerPlayer: number,
  incrementSeconds: number,
  createdBy: string
): Promise<string> {
  try {
    const tournamentRef = doc(collection(db, 'play_tournaments'));
    const id = tournamentRef.id;
    const newTournament: Tournament = {
      id,
      title,
      description,
      durationMinutes,
      secondsPerPlayer,
      incrementSeconds,
      status: 'pending',
      createdAt: serverTimestamp(),
      createdBy,
      players: {}
    };
    await setDoc(tournamentRef, newTournament);
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'play_tournaments');
    throw error;
  }
}

// 2. Start Tournament (Admin Only)
export async function startTournament(tournamentId: string): Promise<void> {
  try {
    const ref = doc(db, 'play_tournaments', tournamentId);
    await updateDoc(ref, {
      status: 'active',
      startTime: serverTimestamp()
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `play_tournaments/${tournamentId}`);
    throw error;
  }
}

// 3. End Tournament (Admin Only)
import { generateCertificatesForTournament } from './certificateService';

export async function endTournament(tournamentId: string): Promise<void> {
  try {
    const ref = doc(db, 'play_tournaments', tournamentId);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      throw new Error("Tournament not found");
    }
    const tData = snap.data() as Tournament;
    
    // Mark completed
    await updateDoc(ref, {
      status: 'completed'
    });

    // Generate certificates automatically
    const todayStr = new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
    try {
      await generateCertificatesForTournament(
        tData.id,
        tData.title,
        todayStr,
        tData.players || {}
      );
    } catch (certError) {
      console.error("[Certificates] Failed to generate certificates during tournament finalization:", certError);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `play_tournaments/${tournamentId}`);
    throw error;
  }
}

// 4. Join Tournament (Authenticated Player)
export async function joinTournament(
  tournamentId: string,
  userProfile: UserProfile
): Promise<void> {
  try {
    const ref = doc(db, 'play_tournaments', tournamentId);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      throw new Error("Tournament does not exist.");
    }

    const tData = snap.data() as Tournament;
    if (tData.status === 'completed') {
      throw new Error("This tournament is already finished.");
    }

    const joinedPlayer: TournamentPlayer = {
      uid: userProfile.uid,
      username: userProfile.username,
      photoURL: userProfile.photoURL || `https://api.dicebear.com/7.x/pixel-art/svg?seed=${userProfile.uid}`,
      points: 0,
      wins: 0,
      losses: 0,
      draws: 0,
      streak: 0,
      status: 'waiting',
      currentGameId: null,
      waitingSince: Date.now()
    };

    const playersMap = { ...tData.players };
    playersMap[userProfile.uid] = joinedPlayer;

    await updateDoc(ref, {
      players: playersMap
    });

    // Add activity log
    await addActivityLog({
      userId: userProfile.uid,
      type: 'tournament_join',
      title: 'Joined Chess Tournament!',
      description: `Registered for "${tData.title}" Arena. Get ready for competition!`,
      points: 0,
      timestamp: serverTimestamp()
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `play_tournaments/${tournamentId}`);
    throw error;
  }
}

// 5. Leave Tournament
export async function leaveTournament(tournamentId: string, userId: string): Promise<void> {
  try {
    const ref = doc(db, 'play_tournaments', tournamentId);
    const snap = await getDoc(ref);
    if (!snap.exists()) return;

    const tData = snap.data() as Tournament;
    const playersMap = { ...tData.players };
    delete playersMap[userId];

    await updateDoc(ref, {
      players: playersMap
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `play_tournaments/${tournamentId}`);
    throw error;
  }
}

// 6. Set Player Status (e.g. idle vs waiting vs playing)
export async function updatePlayerStatus(
  tournamentId: string,
  userId: string,
  status: 'waiting' | 'playing' | 'idle',
  currentGameId: string | null = null
): Promise<void> {
  try {
    const ref = doc(db, 'play_tournaments', tournamentId);
    const snap = await getDoc(ref);
    if (!snap.exists()) return;

    const tData = snap.data() as Tournament;
    const playersMap = { ...tData.players };
    if (playersMap[userId]) {
      playersMap[userId].status = status;
      playersMap[userId].currentGameId = currentGameId;
      
      if (status === 'waiting') {
        playersMap[userId].waitingSince = playersMap[userId].waitingSince || Date.now();
      } else {
        delete playersMap[userId].waitingSince;
      }

      await updateDoc(ref, {
        players: playersMap
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `play_tournaments/${tournamentId}`);
    throw error;
  }
}

// 7. Decentralized Multi-User Client-Owned Pairing Trigger
export async function initiateAutoPairing(
  tournamentId: string,
  playerAProfile: { uid: string; username: string; photoURL: string },
  playerBProfile: { uid: string; username: string; photoURL: string },
  timeLimitSec: number
): Promise<string> {
  const batch = writeBatch(db);
  try {
    const gameId = `${tournamentId}_${playerAProfile.uid}_${playerBProfile.uid}_${Date.now()}`;
    const gameRef = doc(db, 'play_tournament_games', gameId);

    // Randomize white vs black coloring
    const isPlayerAWhite = Math.random() > 0.5;
    const whitePlayer = isPlayerAWhite ? playerAProfile : playerBProfile;
    const blackPlayer = isPlayerAWhite ? playerBProfile : playerAProfile;

    const initialGame: TournamentGame = {
      id: gameId,
      tournamentId,
      whitePlayer,
      blackPlayer,
      fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
      turn: 'w',
      history: [],
      whiteTimeRemaining: timeLimitSec * 1000,
      blackTimeRemaining: timeLimitSec * 1000,
      lastMoveTime: Date.now(),
      status: 'active',
      winner: null,
      winnerUid: null,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    };

    batch.set(gameRef, initialGame);

    // Update both players' statuses inside the tournament doc
    const tournamentRef = doc(db, 'play_tournaments', tournamentId);
    const tSnap = await getDoc(tournamentRef);
    if (tSnap.exists()) {
      const tData = tSnap.data() as Tournament;
      const playersMap = { ...tData.players };

      if (playersMap[playerAProfile.uid]) {
        playersMap[playerAProfile.uid].status = 'playing';
        playersMap[playerAProfile.uid].currentGameId = gameId;
      }
      if (playersMap[playerBProfile.uid]) {
        playersMap[playerBProfile.uid].status = 'playing';
        playersMap[playerBProfile.uid].currentGameId = gameId;
      }

      batch.update(tournamentRef, {
        players: playersMap
      });
    }

    await batch.commit();
    return gameId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `play_tournament_games`);
    throw error;
  }
}

// 8. Submit game move (Real-time update)
export async function updateGameMove(
  gameId: string,
  fen: string,
  turn: 'w' | 'b',
  history: string[],
  whiteTimeRemaining: number,
  blackTimeRemaining: number
): Promise<void> {
  try {
    const ref = doc(db, 'play_tournament_games', gameId);
    await updateDoc(ref, {
      fen,
      turn,
      history,
      whiteTimeRemaining,
      blackTimeRemaining,
      lastMoveTime: Date.now(),
      updatedAt: serverTimestamp()
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `play_tournament_games/${gameId}`);
    throw error;
  }
}

// 9. End Game operations & Arena Tally Logic (Lichess Arena Inspired)
export async function handleGameEnd(
  gameId: string,
  tournamentId: string,
  winnerSide: 'w' | 'b' | 'draw' | null,
  winnerUid: string | null,
  statusReason: 'mate' | 'draw' | 'resign_white' | 'resign_black' | 'timeout_white' | 'timeout_black',
  whiteUid: string,
  blackUid: string
): Promise<void> {
  const batch = writeBatch(db);
  try {
    const gameRef = doc(db, 'play_tournament_games', gameId);
    batch.update(gameRef, {
      status: statusReason,
      winner: winnerSide,
      winnerUid: winnerUid,
      updatedAt: serverTimestamp()
    });

    const tournamentRef = doc(db, 'play_tournaments', tournamentId);
    const tSnap = await getDoc(tournamentRef);
    if (tSnap.exists()) {
      const tData = tSnap.data() as Tournament;
      const playersMap = { ...tData.players };

      const whitePlayer = playersMap[whiteUid];
      const blackPlayer = playersMap[blackUid];

      if (whitePlayer && blackPlayer) {
        // Clear game locks
        whitePlayer.status = 'idle';
        whitePlayer.currentGameId = null;
        blackPlayer.status = 'idle';
        blackPlayer.currentGameId = null;

        if (winnerSide === 'draw') {
          // Both get 1 point. Win streaks do not break but do not grow
          whitePlayer.points += 1;
          whitePlayer.draws += 1;
          
          blackPlayer.points += 1;
          blackPlayer.draws += 1;
        } else if (winnerSide === 'w') {
          // White wins
          const whiteStreak = whitePlayer.streak || 0;
          const pointsEarned = whiteStreak >= 2 ? 4 : 2; // Double points on streak fire (consecutive >= 2 wins)

          whitePlayer.points += pointsEarned;
          whitePlayer.wins += 1;
          whitePlayer.streak = whiteStreak + 1;

          // Black loses
          blackPlayer.losses += 1;
          blackPlayer.streak = 0; // streak reset
        } else {
          // Black wins
          const blackStreak = blackPlayer.streak || 0;
          const pointsEarned = blackStreak >= 2 ? 4 : 2;

          blackPlayer.points += pointsEarned;
          blackPlayer.wins += 1;
          blackPlayer.streak = blackStreak + 1;

          // White loses
          whitePlayer.losses += 1;
          whitePlayer.streak = 0; // streak reset
        }

        batch.update(tournamentRef, {
          players: playersMap
        });

        // Update tournament ratings and record Elo changes in ChessMed internal rating system
        try {
          if (winnerSide === 'draw') {
            await updateUserGamesRating(whiteUid, 'draw', true);
            await updateUserGamesRating(blackUid, 'draw', true);
          } else if (winnerSide === 'w') {
            await updateUserGamesRating(whiteUid, 'win', true);
            await updateUserGamesRating(blackUid, 'loss', true);
          } else if (winnerSide === 'b') {
            await updateUserGamesRating(whiteUid, 'loss', true);
            await updateUserGamesRating(blackUid, 'win', true);
          }
        } catch (e) {
          console.error("Error updating ChessMed ratings at tournament conclusion:", e);
        }
      }
    }

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `play_tournament_games/${gameId}`);
    throw error;
  }
}
