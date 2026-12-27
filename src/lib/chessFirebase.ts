import { 
  collection, 
  doc, 
  getDoc, 
  getDocs, 
  setDoc, 
  updateDoc, 
  addDoc, 
  query, 
  where, 
  orderBy, 
  limit, 
  serverTimestamp,
  Timestamp,
  arrayUnion
} from 'firebase/firestore';
import { db, auth, handleFirestoreError, OperationType, authedFetch } from './firebase';
import { 
  UserProfile, 
  QuizQuestion, 
  QuizAttempt, 
  PlayerGuessChallenge, 
  PlayerGuessLog, 
  ActivityLog,
  CHESS_BADGES,
  QuizType
} from '../types/chessPlay';
import { TRIVIA_QUESTIONS } from '../data/triviaQuestions';
import { isNativePlatform } from './devicePlatform';
import { CHESSMED_REGISTERED_PLAYERS } from '../data/registeredPlayersData';

// Helper to check if two dates are the same day (local time based)
export function isSameDay(date1: Date, date2: Date): boolean {
  return (
    date1.getFullYear() === date2.getFullYear() &&
    date1.getMonth() === date2.getMonth() &&
    date1.getDate() === date2.getDate()
  );
}

// Helper to get official today date string synchronized to Midnight IST (12:00 AM Indian Standard Time, UTC+5:30)
export function getIstTodayStr(): string {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Kolkata',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    }).format(new Date());
  } catch {
    const now = new Date();
    const ist = new Date(now.getTime() + (5.5 * 3600 * 1000));
    return ist.toISOString().slice(0, 10);
  }
}

// Today's XP for the Daily Challenge. No daily cap on the app (since 2026-11-28) or the website (owner, 2026-12-20).
export function calculateAllowedXp(
  userProfile: UserProfile,
  pointsAwarded: number
): { pointsEarned: number; newDailyXpEarned: number; todayStr: string } {
  const todayStr = getIstTodayStr();
  
  const lastXpDate = userProfile.lastXpDate;
  const currentDailyXp = lastXpDate === todayStr ? (userProfile.dailyXpEarned || 0) : 0;
  
  // Deductions/negative points are never capped by daily gain limit
  if (pointsAwarded <= 0) {
    return {
      pointsEarned: pointsAwarded,
      newDailyXpEarned: currentDailyXp,
      todayStr
    };
  }

  // No daily cap anywhere (app since 2026-11-28, website since 2026-12-20; rewards are virtual only).
  // Today's XP is still tracked for the Daily Challenge.
  const pointsEarned = pointsAwarded;
  const newDailyXpEarned = currentDailyXp + pointsEarned;
  
  return {
    pointsEarned,
    newDailyXpEarned,
    todayStr
  };
}

// Local caching helpers for offline resilience
export function cacheProfileLocally(userId: string, profile: UserProfile) {
  try {
    localStorage.setItem(`chessmed_profile_${userId}`, JSON.stringify(profile));
  } catch (e) {
    console.warn('Failed to cache profile in localStorage:', e);
  }
}

export function getCachedProfileLocally(userId: string): UserProfile | null {
  try {
    const data = localStorage.getItem(`chessmed_profile_${userId}`);
    if (data) {
      const parsed = JSON.parse(data);
      // Ensure Mock/Real Timestamp representation
      if (parsed.joinedAt && typeof parsed.joinedAt === 'object' && !parsed.joinedAt.toDate) {
        const d = new Date(parsed.joinedAt.seconds ? parsed.joinedAt.seconds * 1000 : Date.now());
        parsed.joinedAt = {
          toDate: () => d,
          seconds: Math.floor(d.getTime() / 1000),
          nanoseconds: 0
        };
      }
      return parsed as UserProfile;
    }
  } catch (e) {
    console.warn('Failed to parse cached profile:', e);
  }
  return null;
}

export function isOfflineError(error: any): boolean {
  const errorMsg = (error instanceof Error ? error.message : String(error)).toLowerCase();
  return (
    errorMsg.includes('offline') || 
    errorMsg.includes('could not reach') ||
    errorMsg.includes('failed to get document') ||
    errorMsg.includes('network') ||
    errorMsg.includes('unavailable') ||
    errorMsg.includes('cannot reach') ||
    errorMsg.includes('quota') ||
    errorMsg.includes('resource-exhausted') ||
    errorMsg.includes('resource_exhausted') ||
    errorMsg.includes('free daily read units') ||
    errorMsg.includes('retry after quota limits') ||
    errorMsg.includes('exceeded')
  );
}

// 1. User Profile Management
export async function getOrCreateUserProfile(user: { 
  uid: string; 
  email: string; 
  displayName?: string | null; 
  photoURL?: string | null; 
  fullName?: string; 
  age?: number; 
  phone?: string; 
  countryCode?: string; 
}): Promise<UserProfile> {
  const userRef = doc(db, 'play_users', user.uid);
  try {
    const userSnap = await Promise.race([
      getDoc(userRef),
      new Promise<never>((_, reject) => setTimeout(() => reject(new Error('timeout')), 6000))
    ]);
    if (userSnap.exists()) {
      const profile = userSnap.data() as UserProfile;
      // Backfill missing fields from registration if they exist we have them now
      let needsUpdate = false;
      const updates: any = {};
      if (user.phone && !profile.phone) {
        profile.phone = user.phone;
        updates.phone = user.phone;
        needsUpdate = true;
      }
      if (user.countryCode && !profile.countryCode) {
        profile.countryCode = user.countryCode;
        updates.countryCode = user.countryCode;
        needsUpdate = true;
      }
      if (user.fullName && !profile.fullName) {
        profile.fullName = user.fullName;
        updates.fullName = user.fullName;
        needsUpdate = true;
      }
      if (user.age && !profile.age) {
        profile.age = user.age;
        updates.age = user.age;
        needsUpdate = true;
      }
      // Grant 3,000 Starting XP for new gamified economy
      if ((profile.points === undefined || profile.points === null || profile.points < 3000) && !profile.starterXpGranted) {
        profile.points = 3000;
        profile.starterXpGranted = true;
        updates.points = 3000;
        updates.starterXpGranted = true;
        needsUpdate = true;
        addActivityLog({
          userId: user.uid,
          type: 'starter_bonus',
          title: '3,000 Starter XP Granted! 🎁',
          description: 'Every user starts with 3,000 XP for arena games.',
          points: 3000,
          timestamp: serverTimestamp()
        }).catch(() => {});
      } else if (isNativePlatform() && !profile.starterXpGranted && typeof profile.points === 'number' && profile.points >= 3000) {
        // App only: older accounts already hold at least the starter XP, so mark the grant as done.
        // Otherwise spending XP (e.g. earning a title) later drops them below 3,000 and the grant above
        // wrongly tops them back up to 3,000.
        profile.starterXpGranted = true;
        updates.starterXpGranted = true;
        needsUpdate = true;
      }

      if (needsUpdate) {
        await updateDoc(userRef, updates).catch(() => {});
      }

      cacheProfileLocally(user.uid, profile);
      return profile;
    } else {
      const newProfile: UserProfile = {
        uid: user.uid,
        username: user.displayName || user.email.split('@')[0],
        fullName: user.fullName || user.displayName || '',
        email: user.email,
        photoURL: user.photoURL || `https://api.dicebear.com/7.x/pixel-art/svg?seed=${user.uid}`,
        points: 3000, // Every user starts with 3K XPs
        starterXpGranted: true,
        milestonesClaimed: [],
        streak: 0,
        quizzesPlayed: 0,
        correctAnswers: 0,
        joinedAt: serverTimestamp(),
        badges: [],
        rating: 1200,
        peakRating: 1200,
        gamesPlayed: 0,
        wins: 0,
        losses: 0,
        draws: 0,
        monthlyRating: 1200,
        monthlyPeakRating: 1200,
        tournamentRating: 1200,
        tournamentPeakRating: 1200
      };
      if (user.age !== undefined) {
        newProfile.age = user.age;
      }
      if (user.phone !== undefined) {
        newProfile.phone = user.phone;
      }
      if (user.countryCode !== undefined) {
        newProfile.countryCode = user.countryCode;
      }
      await setDoc(userRef, newProfile).catch((err) => {
        console.warn("Could not save newProfile to Firestore immediately:", err);
      });
      cacheProfileLocally(user.uid, newProfile);
      
      // Add a registration activity
      addActivityLog({
        userId: user.uid,
        type: 'welcome',
        title: 'Joined Play Arena with 3,000 Starter XP! 🏆',
        description: 'Welcome to ChessMed Academy. 3,000 XP granted to play arena games!',
        points: 3000,
        timestamp: serverTimestamp()
      }).catch(() => {});

      return newProfile;
    }
  } catch (error: any) {
    console.warn("Firestore error in getOrCreateUserProfile, falling back to local/cached profile:", error?.message);
    const cached = getCachedProfileLocally(user.uid);
    if (cached) {
      return cached;
    }
    const fallbackProfile: UserProfile = {
      uid: user.uid,
      username: user.displayName || (user.email ? user.email.split('@')[0] : 'Player'),
      fullName: user.fullName || user.displayName || '',
      email: user.email,
      photoURL: user.photoURL || `https://api.dicebear.com/7.x/pixel-art/svg?seed=${user.uid}`,
      points: 3000,
      starterXpGranted: true,
      streak: 1,
      quizzesPlayed: 0,
      correctAnswers: 0,
      joinedAt: { toDate: () => new Date(), seconds: Math.floor(Date.now() / 1000), nanoseconds: 0 },
      badges: ['player'],
      rating: 1200,
      peakRating: 1200,
      gamesPlayed: 0,
      wins: 0,
      losses: 0,
      draws: 0,
      monthlyRating: 1200,
      monthlyPeakRating: 1200,
      tournamentRating: 1200,
      tournamentPeakRating: 1200
    };
    cacheProfileLocally(user.uid, fallbackProfile);
    return fallbackProfile;
  }
}

// Update User Profile Fields Safely
export async function updateUserProfile(userId: string, updates: Partial<UserProfile>): Promise<void> {
  // XP titles are written only by the server, so never send them from the browser
  updates = { ...updates };
  delete (updates as any).title;
  delete (updates as any).ownedTitles;
  const userRef = doc(db, 'play_users', userId);
  
  // Optimistically cache locally
  const cached = getCachedProfileLocally(userId);
  if (cached) {
    const updated = { ...cached, ...updates };
    cacheProfileLocally(userId, updated);
  }

  try {
    try {
      // Badges are only ever added, never removed: arrayUnion keeps badges the server gave
      // (e.g. daily_champion) even when this browser's copy of the profile is out of date.
      const toWrite: any = { ...updates };
      if (Array.isArray(toWrite.badges)) {
        if (toWrite.badges.length) toWrite.badges = arrayUnion(...toWrite.badges);
        else delete toWrite.badges;
      }
      await updateDoc(userRef, toWrite);
    } catch (updateErr: any) {
      const errStr = updateErr instanceof Error ? updateErr.message : String(updateErr);
      if (errStr.includes('No document to update') || errStr.includes('not-found') || errStr.includes('NOT_FOUND')) {
        // Document does not exist in Firestore yet! Create or merge it with cached profile
        const fullProfile: any = { ...(cached || {}), ...updates, uid: userId };
        delete fullProfile.title;
        delete fullProfile.ownedTitles;
        await setDoc(userRef, fullProfile, { merge: true });
      } else {
        throw updateErr;
      }
    }
    if (updates.points !== undefined && updates.points >= 25000) {
      checkXpMilestones(userId).catch(err => console.warn("Async milestone check error:", err));
    }
  } catch (error: any) {
    if (isOfflineError(error)) {
      console.warn("Firestore offline during profile update. Updates saved only to localStorage cache.");
      return;
    }
    // Try setDoc merge fallback before reporting error
    try {
      await setDoc(userRef, updates, { merge: true });
      return;
    } catch {}
    handleFirestoreError(error, OperationType.UPDATE, `play_users/${userId}`);
  }
}

// 2. Activity Logs
export async function addActivityLog(activity: Omit<ActivityLog, 'id'>): Promise<string | undefined> {
  try {
    const docRef = await addDoc(collection(db, 'play_activities'), {
      ...activity,
      timestamp: serverTimestamp()
    });
    return docRef.id;
  } catch (error: any) {
    if (isOfflineError(error)) {
      console.warn("Firestore offline! Suppressed activity log write.");
      return "offline_log_id";
    }
    handleFirestoreError(error, OperationType.WRITE, 'play_activities');
  }
}

export async function getUserActivities(userId: string, limitCount = 10): Promise<ActivityLog[]> {
  const q = query(
    collection(db, 'play_activities'),
    where('userId', '==', userId),
    orderBy('timestamp', 'desc'),
    limit(limitCount)
  );
  try {
    const snap = await getDocs(q);
    return snap.docs.map(doc => ({ id: doc.id, ...doc.data() }) as ActivityLog);
  } catch (error: any) {
    if (isOfflineError(error)) {
      console.warn("Firestore offline! Returning empty activity log list.");
      return [];
    }
    handleFirestoreError(error, OperationType.LIST, 'play_activities');
    throw error;
  }
}

// -------------------------------------------------------------
// ECONOMY, ENTRY FEES, STREAK MILESTONES & 25K REWARDS
// -------------------------------------------------------------

/**
 * Calculates bonus XP and badges earned when completing 7, 14, 21, and 28 day active streaks
 */
export function calculateStreakMilestones(currentStreak: number, existingBadges: string[] = []): {
  bonusXp: number;
  newBadges: string[];
  milestoneDay?: number;
} {
  const newBadges: string[] = [];
  let bonusXp = 0;
  let milestoneDay: number | undefined;

  if (currentStreak === 7 && !existingBadges.includes('streak_7')) {
    bonusXp = 500;
    newBadges.push('streak_7');
    milestoneDay = 7;
  } else if (currentStreak === 14 && !existingBadges.includes('streak_14')) {
    bonusXp = 1200;
    newBadges.push('streak_14');
    milestoneDay = 14;
  } else if (currentStreak === 21 && !existingBadges.includes('streak_21')) {
    bonusXp = 2000;
    newBadges.push('streak_21');
    milestoneDay = 21;
  } else if (currentStreak === 28 && !existingBadges.includes('streak_28')) {
    bonusXp = 3500;
    newBadges.push('streak_28');
    milestoneDay = 28;
  }

  return { bonusXp, newBadges, milestoneDay };
}

/**
 * Deduct an entry fee before an arena game begins.
 */
export async function deductUserEntryFee(
  userId: string,
  userProfile: UserProfile,
  fee: number,
  gameTitle: string
): Promise<{ success: boolean; newPoints: number; updatedProfile: UserProfile }> {
  const currentPoints = userProfile.points || 0;
  if (currentPoints < fee) {
    return { success: false, newPoints: currentPoints, updatedProfile: userProfile };
  }

  const newPoints = Math.max(0, currentPoints - fee);
  const updatedProfile: UserProfile = {
    ...userProfile,
    points: newPoints
  };

  cacheProfileLocally(userId, updatedProfile);

  try {
    const userRef = doc(db, 'play_users', userId);
    await updateDoc(userRef, { points: newPoints });

    addActivityLog({
      userId,
      type: 'entry_fee',
      title: `Entry Fee: ${gameTitle}`,
      description: `Paid ${fee} XP entry fee to enter ${gameTitle}.`,
      points: -fee,
      timestamp: serverTimestamp()
    }).catch(() => {});
  } catch (err) {
    console.warn("Could not sync entry fee to cloud, cached locally:", err);
  }

  return { success: true, newPoints, updatedProfile };
}

/**
 * Settle a game result: win adds points; loss deducts points.
 */
export async function settleGameResult(
  userId: string,
  userProfile: UserProfile,
  netPointsDiff: number, // positive for win payout, negative for loss
  gameTitle: string,
  details: string
): Promise<{ newPoints: number; updatedProfile: UserProfile }> {
  const currentPoints = userProfile.points || 0;
  const newPoints = Math.max(0, currentPoints + netPointsDiff);
  const updatedProfile: UserProfile = {
    ...userProfile,
    points: newPoints
  };

  cacheProfileLocally(userId, updatedProfile);

  try {
    const userRef = doc(db, 'play_users', userId);
    await updateDoc(userRef, { points: newPoints });

    addActivityLog({
      userId,
      type: netPointsDiff >= 0 ? 'game_win' : 'game_loss',
      title: `${gameTitle}: ${netPointsDiff >= 0 ? 'Victory! 🏆' : 'Defeat ❌'}`,
      description: details,
      points: netPointsDiff,
      timestamp: serverTimestamp()
    }).catch(() => {});

    // Check 25K milestones whenever points increase
    if (newPoints >= 25000 && netPointsDiff > 0) {
      checkXpMilestones(userId).catch(() => {});
    }
  } catch (err) {
    console.warn("Could not sync game settlement to cloud, cached locally:", err);
  }

  return { newPoints, updatedProfile };
}

/**
 * Free Recovery Mode reward (0 XP Entry Fee):
 * Allows players who hit 0 XP or want practice to earn +40 XP per lesson/stage.
 */
export async function awardFreePracticeReward(
  userId: string,
  userProfile: UserProfile,
  lessonTitle: string = 'Chess Basics Practice'
): Promise<{ pointsAwarded: number; newPoints: number; updatedProfile: UserProfile }> {
  const rewardXp = 40;
  const currentPoints = userProfile.points || 0;
  const newPoints = currentPoints + rewardXp;

  const updatedProfile: UserProfile = {
    ...userProfile,
    points: newPoints
  };

  cacheProfileLocally(userId, updatedProfile);

  try {
    const userRef = doc(db, 'play_users', userId);
    await updateDoc(userRef, { points: newPoints });

    addActivityLog({
      userId,
      type: 'practice_win',
      title: `Free Practice Completed! ♟️`,
      description: `Completed "${lessonTitle}" in Free Recovery Mode (+${rewardXp} XP)!`,
      points: rewardXp,
      timestamp: serverTimestamp()
    }).catch(() => {});
  } catch (err) {
    console.warn("Could not sync free practice reward to cloud:", err);
  }

  return { pointsAwarded: rewardXp, newPoints, updatedProfile };
}

// Fallback high-contrast quizzes
export const OFFLINE_QUIZZES: QuizQuestion[] = [
  {
    id: "offline-quiz-1",
    question: "Which chess piece is the only one that CANNOT move backwards?",
    type: "trivia",
    options: ["Rook", "Knight", "Bishop", "Pawn"],
    correctAnswerIndex: 3,
    explanation: "Pawns can only move forward. They can never move or capture backwards.",
    date: ""
  },
  {
    id: "offline-quiz-2",
    question: "Under which condition is castling NOT allowed?",
    type: "opening",
    options: [
      "The rook is under attack",
      "The king is in check",
      "The king has already castled",
      "Both B and C"
    ],
    correctAnswerIndex: 3,
    explanation: "Castling is illegal if the king is currently in check, or if the king has already moved or castled in the game.",
    date: ""
  }
];

// Helper to get deterministic seed index from a date string (changes every 24h at midnight)
export function getDailySeedIndex(dateStr: string, poolSize: number): number {
  if (poolSize <= 0) return 0;
  let hash = 0;
  for (let i = 0; i < dateStr.length; i++) {
    hash = dateStr.charCodeAt(i) + ((hash << 5) - hash);
  }
  return Math.abs(hash) % poolSize;
}

// Daily quiz and challenge in-memory caches to save Firestore read quota
const dailyQuizCache = new Map<string, QuizQuestion | null>();
const dailyGuessCache = new Map<string, PlayerGuessChallenge | null>();

// 3. Quiz Database Core Operations
export async function getDailyQuizForDate(dateStr: string): Promise<QuizQuestion | null> {
  // Check memory cache first (0 reads)
  if (dailyQuizCache.has(dateStr)) {
    return dailyQuizCache.get(dateStr) || null;
  }

  // Check localStorage persistent daily cache (0 reads)
  try {
    const localSaved = localStorage.getItem(`chessmed_daily_quiz_${dateStr}`);
    if (localSaved) {
      const parsed = JSON.parse(localSaved);
      if (parsed && parsed.id) {
        dailyQuizCache.set(dateStr, parsed);
        return parsed;
      }
    }
  } catch {}

  const q = query(collection(db, 'play_quizzes'), where('date', '==', dateStr), limit(1));
  try {
    const snap = await getDocs(q);
    if (!snap.empty) {
      const result = { id: snap.docs[0].id, ...snap.docs[0].data() } as QuizQuestion;
      dailyQuizCache.set(dateStr, result);
      try {
        localStorage.setItem(`chessmed_daily_quiz_${dateStr}`, JSON.stringify(result));
      } catch {}
      return result;
    }
    
    // Deterministic daily seeded rotation of official TRIVIA_QUESTIONS bank (0 Firestore reads!)
    if (TRIVIA_QUESTIONS && TRIVIA_QUESTIONS.length > 0) {
      const index = getDailySeedIndex(dateStr, TRIVIA_QUESTIONS.length);
      const trivia = TRIVIA_QUESTIONS[index];
      
      let mappedType: QuizType = 'trivia';
      if (trivia.category === 'World Champions') mappedType = 'champion';
      else if (trivia.category === 'Openings') mappedType = 'opening';
      else if (trivia.category === 'Chess History') mappedType = 'history';

      const result: QuizQuestion = {
        id: trivia.id,
        question: trivia.question,
        type: mappedType,
        options: trivia.options,
        correctAnswerIndex: trivia.correctAnswerIndex,
        explanation: trivia.explanation,
        date: dateStr
      };
      dailyQuizCache.set(dateStr, result);
      try {
        localStorage.setItem(`chessmed_daily_quiz_${dateStr}`, JSON.stringify(result));
      } catch {}
      return result;
    }

    const fallback = OFFLINE_QUIZZES[0];
    dailyQuizCache.set(dateStr, fallback);
    return fallback;
  } catch (error: any) {
    console.warn("Using high-contrast offline fallback quiz (0 read penalty):", error?.message);
    const index = getDailySeedIndex(dateStr, OFFLINE_QUIZZES.length);
    const fallback = OFFLINE_QUIZZES[index];
    dailyQuizCache.set(dateStr, fallback);
    return fallback;
  }
}

// Inline helper to parse Firestore collections
function allSnapToQuizzes(snap: any): QuizQuestion[] {
  const list: QuizQuestion[] = [];
  snap.forEach((doc: any) => {
    list.push({ id: doc.id, ...doc.data() } as QuizQuestion);
  });
  return list;
}

export async function checkQuizAttemptToday(userId: string, quizId: string): Promise<QuizAttempt | null> {
  // Check local solved status first to avoid redundant reads (0 reads)
  try {
    const isSolvedLocally = localStorage.getItem(`offline_quiz_solved_${userId}_${quizId}`) === 'true' ||
      localStorage.getItem(`chessmed_quiz_attempt_${userId}_${quizId}`) === 'true';
    if (isSolvedLocally) {
      return {
        id: `offline_attempt_${quizId}`,
        userId,
        quizId,
        solvedAt: { toDate: () => new Date() },
        isCorrect: true,
        pointsAwarded: 100
      };
    }
  } catch {}

  const q = query(
    collection(db, 'play_attempts'),
    where('userId', '==', userId),
    where('quizId', '==', quizId),
    limit(1)
  );
  try {
    const snap = await getDocs(q);
    if (!snap.empty) {
      const data = { id: snap.docs[0].id, ...snap.docs[0].data() } as QuizAttempt;
      try {
        localStorage.setItem(`chessmed_quiz_attempt_${userId}_${quizId}`, 'true');
      } catch {}
      return data;
    }
    return null;
  } catch (error: any) {
    return null;
  }
}

// Record Quiz Answer and Recalculate Streaks / Points
export async function submitQuizAnswer(
  userId: string,
  userProfile: UserProfile,
  quiz: QuizQuestion,
  isCorrect: boolean,
  options: { noXpLoss?: boolean } = {}
): Promise<{ attempt: QuizAttempt; updatedProfile: UserProfile; newBadges: string[] }> {
  // 100 XP Entry fee: Correct = +150 XP, Incorrect = -100 XP (entry fee lost)
  // options.noXpLoss (Android app only): a wrong answer gives 0 XP instead. The website never passes it.
  const entryFee = 100;
  const netPointsChange = isCorrect ? 150 : (options.noXpLoss ? 0 : -entryFee);
  let newStreak = userProfile.streak;
  const now = new Date();

  // Helper for simulating offline submissions
  const handleOfflineSubmission = () => {
    try {
      localStorage.setItem(`offline_quiz_solved_${userId}_${quiz.id}`, 'true');
    } catch (e) {
      console.warn(e);
    }
    
    const lastAttemptTime = userProfile.lastQuizAttempt ? (userProfile.lastQuizAttempt as any).toDate() : null;
    if (!lastAttemptTime) {
      newStreak = isCorrect ? 1 : 0;
    } else {
      const diffMs = now.getTime() - lastAttemptTime.getTime();
      const diffHours = diffMs / (1000 * 60 * 60);

      if (isSameDay(lastAttemptTime, now)) {
        newStreak = userProfile.streak || (isCorrect ? 1 : 0);
      } else if (diffHours <= 36) {
        newStreak = isCorrect ? (userProfile.streak || 0) + 1 : 0;
      } else {
        newStreak = isCorrect ? 1 : 0;
      }
    }
    
    const earnedBadges = [...(userProfile.badges || [])];
    const newlyUnlocked: string[] = [];
    let streakBonusXp = 0;

    if (isCorrect) {
      const milestone = calculateStreakMilestones(newStreak, earnedBadges);
      if (milestone.bonusXp > 0) {
        streakBonusXp = milestone.bonusXp;
        for (const b of milestone.newBadges) {
          earnedBadges.push(b);
          newlyUnlocked.push(b);
        }
      }
    }

    const nextQuizzesPlayed = (userProfile.quizzesPlayed || 0) + 1;
    const nextCorrectAnswers = (userProfile.correctAnswers || 0) + (isCorrect ? 1 : 0);
    const nextPoints = Math.max(0, (userProfile.points || 0) + netPointsChange + streakBonusXp);
    
    if (isCorrect && nextCorrectAnswers === 1 && !earnedBadges.includes('first_win')) {
      earnedBadges.push('first_win');
      newlyUnlocked.push('first_win');
    }
    
    const localUpdatedProfile: UserProfile = {
      ...userProfile,
      points: nextPoints,
      streak: newStreak,
      quizzesPlayed: nextQuizzesPlayed,
      correctAnswers: nextCorrectAnswers,
      lastQuizAttempt: { toDate: () => now, seconds: Math.floor(now.getTime() / 1000), nanoseconds: 0 },
      badges: earnedBadges
    };
    cacheProfileLocally(userId, localUpdatedProfile);
    
    return {
      attempt: {
        id: `offline_attempt_${quiz.id}_${now.getTime()}`,
        userId,
        quizId: quiz.id,
        solvedAt: { toDate: () => now },
        isCorrect,
        pointsAwarded: netPointsChange
      },
      updatedProfile: localUpdatedProfile,
      newBadges: newlyUnlocked
    };
  };

  try {
    const attemptData: Omit<QuizAttempt, 'id'> = {
      userId,
      quizId: quiz.id,
      solvedAt: serverTimestamp(),
      isCorrect,
      pointsAwarded: netPointsChange
    };
    
    const attemptDoc = await addDoc(collection(db, 'play_attempts'), attemptData).catch((err) => {
      console.warn("Could not save attemptDoc to Firestore, continuing with local persistence:", err);
      return null;
    });

    const lastAttemptTime = userProfile.lastQuizAttempt ? (userProfile.lastQuizAttempt as any).toDate() : null;

    if (!lastAttemptTime) {
      newStreak = isCorrect ? 1 : 0;
    } else {
      const diffMs = now.getTime() - lastAttemptTime.getTime();
      const diffHours = diffMs / (1000 * 60 * 60);

      if (isSameDay(lastAttemptTime, now)) {
        newStreak = userProfile.streak || (isCorrect ? 1 : 0);
      } else if (diffHours <= 36) {
        newStreak = isCorrect ? (userProfile.streak || 0) + 1 : 0;
      } else {
        newStreak = isCorrect ? 1 : 0;
      }
    }

    const earnedBadges = [...(userProfile.badges || [])];
    const newlyUnlocked: string[] = [];
    let streakBonusXp = 0;

    // Check active streak milestones (7, 14, 21, 28 days)
    if (isCorrect) {
      const milestone = calculateStreakMilestones(newStreak, earnedBadges);
      if (milestone.bonusXp > 0) {
        streakBonusXp = milestone.bonusXp;
        for (const b of milestone.newBadges) {
          if (!earnedBadges.includes(b)) {
            earnedBadges.push(b);
            newlyUnlocked.push(b);
          }
        }
      }
    }

    const nextQuizzesPlayed = (userProfile.quizzesPlayed || 0) + 1;
    const nextCorrectAnswers = (userProfile.correctAnswers || 0) + (isCorrect ? 1 : 0);
    const nextPoints = Math.max(0, (userProfile.points || 0) + netPointsChange + streakBonusXp);

    const awardHelper = (badgeId: string) => {
      if (!earnedBadges.includes(badgeId)) {
        earnedBadges.push(badgeId);
        newlyUnlocked.push(badgeId);
      }
    };

    if (isCorrect && nextCorrectAnswers === 1) {
      awardHelper('first_win');
    }
    if (nextCorrectAnswers >= 20) {
      awardHelper('quiz_master');
    }

    const updatedProfileUpdates = {
      points: nextPoints,
      streak: newStreak,
      quizzesPlayed: nextQuizzesPlayed,
      correctAnswers: nextCorrectAnswers,
      lastQuizAttempt: serverTimestamp(),
      badges: earnedBadges
    };

    await updateUserProfile(userId, updatedProfileUpdates).catch((err) => {
      console.warn("Could not update profile in Firestore, relying on local cache:", err);
    });

    addActivityLog({
      userId,
      type: isCorrect ? 'quiz_correct' : 'quiz_wrong',
      title: isCorrect ? 'Quiz Victory! 🎉' : 'Quiz Incorrect ❌',
      description: isCorrect 
        ? `Solved daily quiz "${quiz.question.substring(0, 40)}..." correctly (+150 XP Win, Net +100 XP)!`
        : options.noXpLoss
          ? `Missed daily quiz "${quiz.question.substring(0, 40)}...". No XP lost.`
          : `Missed daily quiz "${quiz.question.substring(0, 40)}...". Entry fee (-50 XP) lost.`,
      points: netPointsChange,
      timestamp: serverTimestamp()
    }).catch((err) => console.warn("Activity log write notice:", err));

    if (streakBonusXp > 0) {
      addActivityLog({
        userId,
        type: 'streak_milestone',
        title: `🔥 ${newStreak}-Day Streak Milestone!`,
        description: `Completed ${newStreak} consecutive active days! Awarded +${streakBonusXp} Streak Bonus XP!`,
        points: streakBonusXp,
        timestamp: serverTimestamp()
      }).catch(() => {});
    }

    for (const badgeId of newlyUnlocked) {
      const badgeObj = CHESS_BADGES.find(b => b.id === badgeId);
      addActivityLog({
        userId,
        type: 'badge_unlocked',
        title: `Badge Earned: ${badgeObj?.title || 'Achievement Unlocked'}!`,
        description: `Unlocked award: ${badgeObj?.description || 'Badge earned'}`,
        points: 0,
        timestamp: serverTimestamp()
      }).catch(() => {});
    }

    // Persist solved state locally
    try {
      localStorage.setItem(`offline_quiz_solved_${userId}_${quiz.id}`, 'true');
      localStorage.setItem(`chessmed_quiz_attempt_${userId}_${quiz.id}`, 'true');
    } catch {}

    // Check 25K milestones
    if (nextPoints >= 25000 && isCorrect) {
      checkXpMilestones(userId).catch(() => {});
    }

    const savedAttemptId = attemptDoc ? attemptDoc.id : `attempt_${quiz.id}_${now.getTime()}`;

    return {
      attempt: { id: savedAttemptId, ...attemptData } as QuizAttempt,
      updatedProfile: {
        ...userProfile,
        ...updatedProfileUpdates,
        joinedAt: userProfile.joinedAt
      },
      newBadges: newlyUnlocked
    };

  } catch (error: any) {
    console.warn("Firestore quiz submit notice. Running local fallback submission state:", error);
    return handleOfflineSubmission();
  }
}

// Fallback high-contrast character guessing challenge
export const OFFLINE_CHALLENGES: PlayerGuessChallenge[] = [
  {
    id: "offline-challenge-1",
    name: "Magnus Carlsen",
    imageUrl: "/magnus_carlsen.jfif",
    clues: [
      "This player became a Grandmaster at age 13 in the year 2004.",
      "He successfully defended his World Chess Championship title four times before abdicating in 2023.",
      "Often referred to as the 'Mozart of Chess', he is Norwegian and holds the highest peak classical rating in history (2882)."
    ],
    date: ""
  },
  {
    id: "offline-challenge-2",
    name: "Viswanathan Anand",
    imageUrl: "/viswanathan_anand.jfif",
    clues: [
      "Known as the 'Lightning Kid' in his youth, this legendary Grandmaster was the first-ever World Chess Champion from Asia.",
      "He successfully defended his Undisputed Title against Kramnik, Topalov, and Gelfand.",
      "In 2007, he won the double-round tournament in Mexico City to become the undivided World Champion."
    ],
    date: ""
  },
  {
    id: "offline-challenge-3",
    name: "Bobby Fischer",
    imageUrl: "/bobby_fischer.jfif",
    clues: [
      "Born in Brooklyn, this legendary player single-handedly conquered decades of Soviet dominance in classic chess.",
      "His 1972 showdown with Boris Spassky in Reykjavik is immortalized as the 'Match of the Century'.",
      "He forfeited his title in 1975 after FIDE did not agree to all of his match condition formats."
    ],
    date: ""
  },
  {
    id: "offline-challenge-4",
    name: "Garry Kasparov",
    imageUrl: "/garry_kasparov.jfif",
    clues: [
      "At age 22, he defeated Anatoly Karpov in 1985 to become the youngest Undisputed World Chess Champion in history.",
      "He of historic fame played matches against IBM's Deep Blue supercomputer in 1996 and 1997.",
      "He held the World No. 1 rank almost continuously for 20 years and 255 total months."
    ],
    date: ""
  },
  {
    id: "offline-challenge-5",
    name: "Mikhail Tal",
    imageUrl: "/mikhail_tal.jfif",
    clues: [
      "Commonly nicknamed 'The Magician from Riga', this 8th World Champion played with spectacular aggressive tactics.",
      "He is famous for declaring that you must lead your opponent into a forest where 2+2=5.",
      "Despite severe chronic illness, he shattered the chess landscape with unbelievable, intuitive piece sacrifices."
    ],
    date: ""
  }
];

// 4. Guess The Chess Player Core Operations
export async function getDailyPlayerChallenge(dateStr: string): Promise<PlayerGuessChallenge | null> {
  // Check memory cache first (0 reads)
  if (dailyGuessCache.has(dateStr)) {
    return dailyGuessCache.get(dateStr) || null;
  }

  // Check persistent localStorage cache (0 reads)
  try {
    const localSaved = localStorage.getItem(`chessmed_daily_guess_${dateStr}`);
    if (localSaved) {
      const parsed = JSON.parse(localSaved);
      if (parsed && parsed.id) {
        dailyGuessCache.set(dateStr, parsed);
        return parsed;
      }
    }
  } catch {}

  const q = query(collection(db, 'play_guess_challenges'), where('date', '==', dateStr), limit(1));
  try {
    const snap = await getDocs(q);
    if (!snap.empty) {
      const result = { id: snap.docs[0].id, ...snap.docs[0].data() } as PlayerGuessChallenge;
      dailyGuessCache.set(dateStr, result);
      try {
        localStorage.setItem(`chessmed_daily_guess_${dateStr}`, JSON.stringify(result));
      } catch {}
      return result;
    }
    
    // Deterministic rotate of local offline challenges every 24h (0 reads!)
    const index = getDailySeedIndex(dateStr, OFFLINE_CHALLENGES.length);
    const result = {
      ...OFFLINE_CHALLENGES[index],
      date: dateStr
    };
    dailyGuessCache.set(dateStr, result);
    try {
      localStorage.setItem(`chessmed_daily_guess_${dateStr}`, JSON.stringify(result));
    } catch {}
    return result;
  } catch (error: any) {
    console.warn("Using offline fallback challenge (0 read penalty):", error?.message);
    const index = getDailySeedIndex(dateStr, OFFLINE_CHALLENGES.length);
    const fallback = {
      ...OFFLINE_CHALLENGES[index],
      date: dateStr
    };
    dailyGuessCache.set(dateStr, fallback);
    return fallback;
  }
}

// Canonical superstar key helper
export function getSuperstarKey(name: string): string {
  if (!name) return '';
  return name.toLowerCase().replace(/[^a-z0-9]/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '');
}

// Check if a user has completed a superstar either in profile or local cache
export function isSuperstarCompletedByUser(
  userProfile: UserProfile | null | undefined,
  userId: string,
  superstarNameOrKey: string,
  challengeId?: string
): boolean {
  if (!userId) return false;
  const key = getSuperstarKey(superstarNameOrKey);

  // 1. Check userProfile.completedSuperstars
  if (userProfile?.completedSuperstars && Array.isArray(userProfile.completedSuperstars)) {
    if (userProfile.completedSuperstars.includes(key) || userProfile.completedSuperstars.includes(superstarNameOrKey)) {
      return true;
    }
  }

  // 2. Check localStorage
  try {
    if (key && localStorage.getItem(`chessmed_superstar_completed_${userId}_${key}`) === 'true') {
      return true;
    }
    const localList = localStorage.getItem(`chessmed_completed_keys_${userId}`);
    if (localList) {
      const parsed: string[] = JSON.parse(localList);
      if (Array.isArray(parsed) && (parsed.includes(key) || parsed.includes(superstarNameOrKey))) {
        return true;
      }
    }
    if (challengeId && (
      localStorage.getItem(`offline_challenge_solved_${userId}_${challengeId}`) === 'true' ||
      localStorage.getItem(`chessmed_guess_log_${userId}_${challengeId}`) === 'true'
    )) {
      return true;
    }
  } catch {}

  return false;
}

// Mark a superstar as completed locally
export function markSuperstarCompletedLocally(userId: string, superstarNameOrKey: string, challengeId?: string) {
  if (!userId) return;
  const key = getSuperstarKey(superstarNameOrKey);
  try {
    if (key) {
      localStorage.setItem(`chessmed_superstar_completed_${userId}_${key}`, 'true');
    }
    if (challengeId) {
      localStorage.setItem(`chessmed_guess_log_${userId}_${challengeId}`, 'true');
      localStorage.setItem(`offline_challenge_solved_${userId}_${challengeId}`, 'true');
    }
    const saved = localStorage.getItem(`chessmed_completed_keys_${userId}`);
    const list: string[] = saved ? JSON.parse(saved) : [];
    if (key && !list.includes(key)) {
      list.push(key);
      localStorage.setItem(`chessmed_completed_keys_${userId}`, JSON.stringify(list));
    }
  } catch {}
}

// Retrieve combined list of completed superstar keys
export function getAllCompletedSuperstars(userId: string, userProfile?: UserProfile | null): string[] {
  const set = new Set<string>();
  if (userProfile?.completedSuperstars && Array.isArray(userProfile.completedSuperstars)) {
    userProfile.completedSuperstars.forEach(k => set.add(getSuperstarKey(k)));
  }
  try {
    const local = localStorage.getItem(`chessmed_completed_keys_${userId}`);
    if (local) {
      const arr = JSON.parse(local);
      if (Array.isArray(arr)) {
        arr.forEach(k => set.add(getSuperstarKey(k)));
      }
    }
  } catch {}
  return Array.from(set);
}

export async function checkPlayerGuessLogToday(userId: string, challengeId: string, superstarName?: string): Promise<PlayerGuessLog | null> {
  const key = superstarName ? getSuperstarKey(superstarName) : '';

  // Check local solved status first to avoid redundant reads (0 reads)
  try {
    const isSolvedLocally =
      (key && localStorage.getItem(`chessmed_superstar_completed_${userId}_${key}`) === 'true') ||
      localStorage.getItem(`offline_challenge_solved_${userId}_${challengeId}`) === 'true' ||
      localStorage.getItem(`chessmed_guess_log_${userId}_${challengeId}`) === 'true';
    if (isSolvedLocally) {
      return {
        id: `offline_log_${challengeId}`,
        userId,
        challengeId,
        superstarKey: key || undefined,
        superstarName: superstarName || undefined,
        guessedAt: { toDate: () => new Date() },
        cluesRevealedCount: 1,
        isCorrect: true,
        pointsAwarded: 150
      };
    }
  } catch {}

  try {
    const q = query(
      collection(db, 'play_guess_logs'),
      where('userId', '==', userId),
      where('challengeId', '==', challengeId),
      limit(1)
    );
    const snap = await getDocs(q);
    if (!snap.empty) {
      const data = { id: snap.docs[0].id, ...snap.docs[0].data() } as PlayerGuessLog;
      if (data.isCorrect) {
        markSuperstarCompletedLocally(userId, key || challengeId, challengeId);
      }
      return data;
    }

    // Check by superstarKey if provided
    if (key) {
      const qKey = query(
        collection(db, 'play_guess_logs'),
        where('userId', '==', userId),
        where('superstarKey', '==', key),
        where('isCorrect', '==', true),
        limit(1)
      );
      const snapKey = await getDocs(qKey);
      if (!snapKey.empty) {
        const data = { id: snapKey.docs[0].id, ...snapKey.docs[0].data() } as PlayerGuessLog;
        markSuperstarCompletedLocally(userId, key, challengeId);
        return data;
      }
    }

    return null;
  } catch (error: any) {
    return null;
  }
}

// Submit a player guessing log
export async function submitPlayerGuess(
  userId: string,
  userProfile: UserProfile,
  challenge: PlayerGuessChallenge,
  cluesRevealedCount: number, // 1, 2, or 3
  isCorrect: boolean
): Promise<{ log: PlayerGuessLog; updatedProfile: UserProfile; newBadges: string[]; alreadyCompleted?: boolean }> {
  const superstarKey = getSuperstarKey(challenge.name);

  // Check if they already have completed this superstar to prevent XP farming
  const isAlreadyDone = isSuperstarCompletedByUser(userProfile, userId, superstarKey, challenge.id);
  if (isAlreadyDone) {
    console.warn(`[submitPlayerGuess] User ${userId} already completed superstar "${challenge.name}" (${superstarKey}). Aborting duplicate scoring.`);
    return {
      log: {
        id: `already_done_${challenge.id}`,
        userId,
        challengeId: challenge.id,
        superstarKey,
        superstarName: challenge.name,
        guessedAt: { toDate: () => new Date() },
        cluesRevealedCount,
        isCorrect: true,
        pointsAwarded: 0
      },
      updatedProfile: userProfile,
      newBadges: [],
      alreadyCompleted: true
    };
  }

  // Check if they already have logged this challenge in Firestore to prevent multi-point farming
  try {
    const existingLog = await checkPlayerGuessLogToday(userId, challenge.id, challenge.name);
    if (existingLog && existingLog.isCorrect) {
      console.warn(`[submitPlayerGuess] User ${userId} already completed challenge ${challenge.id}. Aborting duplicate scoring.`);
      markSuperstarCompletedLocally(userId, superstarKey, challenge.id);
      return {
        log: existingLog,
        updatedProfile: userProfile,
        newBadges: [],
        alreadyCompleted: true
      };
    }
  } catch (error) {
    console.error("Error checking duplicate player guess log:", error);
  }

  // Entry fee: 150 XP. Correct = win points (+150, +100, +75), Incorrect = lose entry fee (-150 XP)
  let pointsAwarded = -150;
  if (isCorrect) {
    if (cluesRevealedCount === 1) pointsAwarded = 150;
    else if (cluesRevealedCount === 2) pointsAwarded = 100;
    else pointsAwarded = 75;
  }

  const now = new Date();

  // Prepare updated completedSuperstars list
  const currentCompleted: string[] = Array.isArray(userProfile.completedSuperstars)
    ? [...userProfile.completedSuperstars]
    : [];

  if (isCorrect && !currentCompleted.includes(superstarKey)) {
    currentCompleted.push(superstarKey);
  }

  const handleOfflineSubmission = () => {
    markSuperstarCompletedLocally(userId, superstarKey, challenge.id);

    const { pointsEarned, newDailyXpEarned, todayStr } = calculateAllowedXp(userProfile, pointsAwarded);
    const nextPoints = Math.max(0, (userProfile.points || 0) + pointsEarned);
    const earnedBadges = [...(userProfile.badges || [])];
    const newlyUnlocked: string[] = [];

    if (isCorrect && cluesRevealedCount === 1 && !earnedBadges.includes('grandmaster_brain')) {
      earnedBadges.push('grandmaster_brain');
      newlyUnlocked.push('grandmaster_brain');
    }

    const localUpdatedProfile: UserProfile = {
      ...userProfile,
      points: nextPoints,
      badges: earnedBadges,
      dailyXpEarned: newDailyXpEarned,
      lastXpDate: todayStr,
      completedSuperstars: currentCompleted
    };
    cacheProfileLocally(userId, localUpdatedProfile);

    return {
      log: {
        id: `offline_log_${challenge.id}_${now.getTime()}`,
        userId,
        challengeId: challenge.id,
        superstarKey,
        superstarName: challenge.name,
        guessedAt: { toDate: () => now },
        cluesRevealedCount,
        isCorrect,
        pointsAwarded: pointsEarned
      },
      updatedProfile: localUpdatedProfile,
      newBadges: newlyUnlocked
    };
  };

  try {
    const { pointsEarned, newDailyXpEarned, todayStr } = calculateAllowedXp(userProfile, pointsAwarded);

    const logData: Omit<PlayerGuessLog, 'id'> = {
      userId,
      challengeId: challenge.id,
      superstarKey,
      superstarName: challenge.name,
      guessedAt: serverTimestamp(),
      cluesRevealedCount,
      isCorrect,
      pointsAwarded: pointsEarned
    };

    const logDoc = await addDoc(collection(db, 'play_guess_logs'), logData);

    if (isCorrect) {
      markSuperstarCompletedLocally(userId, superstarKey, challenge.id);
    }

    const nextPoints = Math.max(0, (userProfile.points || 0) + pointsEarned);
    const earnedBadges = [...(userProfile.badges || [])];
    const newlyUnlocked: string[] = [];

    const awardHelper = (badgeId: string) => {
      if (!earnedBadges.includes(badgeId)) {
        earnedBadges.push(badgeId);
        newlyUnlocked.push(badgeId);
      }
    };

    if (isCorrect && cluesRevealedCount === 1) {
      awardHelper('grandmaster_brain');
    }

    const profileUpdates: Partial<UserProfile> = {
      points: nextPoints,
      badges: earnedBadges,
      dailyXpEarned: newDailyXpEarned,
      lastXpDate: todayStr,
      completedSuperstars: currentCompleted
    };

    await updateUserProfile(userId, profileUpdates);

    await addActivityLog({
      userId,
      type: isCorrect ? 'player_guess_correct' : 'player_guess_wrong',
      title: isCorrect ? 'Guessed Famous Player! 🏆' : 'Incorrect Guess ❌',
      description: isCorrect 
        ? `Successfully guessed chess champion "${challenge.name}" on clue ${cluesRevealedCount} (+${pointsEarned} XP!).`
        : `Failed to identify daily chess icon "${challenge.name}". Entry fee (-50 XP) lost.`,
      points: pointsEarned,
      timestamp: serverTimestamp()
    });

    for (const badgeId of newlyUnlocked) {
      const badgeObj = CHESS_BADGES.find(b => b.id === badgeId);
      await addActivityLog({
        userId,
        type: 'badge_unlocked',
        title: `Badge Earned: ${badgeObj?.title}!`,
        description: `Unlocked award: ${badgeObj?.description}`,
        points: 0,
        timestamp: serverTimestamp()
      });
    }

    return {
      log: { id: logDoc.id, ...logData } as PlayerGuessLog,
      updatedProfile: {
        ...userProfile,
        ...profileUpdates,
        joinedAt: userProfile.joinedAt
      },
      newBadges: newlyUnlocked
    };

  } catch (error: any) {
    if (isOfflineError(error)) {
      console.warn("Firestore offline during player guess submission. Returning local simulation stats.");
      return handleOfflineSubmission();
    }
    handleFirestoreError(error, OperationType.WRITE, 'play_guess_logs');
    throw error;
  }
}

// Real ChessMed Academy registered players roster (all 462 registered participants ranked strictly by XP)
export const MOCK_LEADERBOARD_LEGENDS: UserProfile[] = CHESSMED_REGISTERED_PLAYERS;

// Helper to update User Chess Rating and Stats dynamically
export async function updateUserGamesRating(
  userId: string,
  result: 'win' | 'loss' | 'draw',
  isTournament: boolean = false,
  historyLength: number = 10
): Promise<UserProfile> {
  const userRef = doc(db, 'play_users', userId);
  try {
    const snap = await getDoc(userRef);
    if (!snap.exists()) {
      throw new Error(`Profile ${userId} does not exist`);
    }
    const profile = snap.data() as UserProfile;

    // Strict safety check: Requires at least 5 completed moves (10 half-moves/plys) to prevent instant-resignation farming
    if (historyLength < 10) {
      await addActivityLog({
        userId,
        type: 'rating_update_aborted',
        title: 'Match Unrated (Aborted)',
        description: 'No Rating or XP points settled as the game concluded with fewer than 5 full moves (10 plys) of play.',
        points: 0,
        timestamp: serverTimestamp()
      });
      return profile;
    }

    const currentRating = profile.rating !== undefined ? profile.rating : 1200;
    const currentPeakRating = profile.peakRating !== undefined ? profile.peakRating : 1200;
    const currentMonthlyRating = profile.monthlyRating !== undefined ? profile.monthlyRating : 1200;
    const currentMonthlyPeakRating = profile.monthlyPeakRating !== undefined ? profile.monthlyPeakRating : 1200;
    const currentTournamentRating = profile.tournamentRating !== undefined ? profile.tournamentRating : 1200;
    const currentTournamentPeakRating = profile.tournamentPeakRating !== undefined ? profile.tournamentPeakRating : 1200;

    let pointsAwarded = 0;
    let ratingChange = 0;
    let wins = profile.wins || 0;
    let losses = profile.losses || 0;
    let draws = profile.draws || 0;

    if (result === 'win') {
      ratingChange = 20;
      wins += 1;
      pointsAwarded = 100; // Balanced win XP to prevent excessive inflation
    } else if (result === 'loss') {
      ratingChange = -20;
      losses += 1;
      pointsAwarded = 0; // Defeats give 0 XP to prevent quick resignation farming
    } else {
      ratingChange = 0;
      draws += 1;
      pointsAwarded = 15; // Balanced draw XP to prevent draw farming
    }

    const nextRating = Math.max(100, currentRating + ratingChange);
    const nextPeak = Math.max(currentPeakRating, nextRating);

    const nextMonthly = Math.max(100, currentMonthlyRating + ratingChange);
    const nextMonthlyPeak = Math.max(currentMonthlyPeakRating, nextMonthly);

    const nextTournament = isTournament ? Math.max(100, currentTournamentRating + ratingChange) : currentTournamentRating;
    const nextTournamentPeak = isTournament ? Math.max(currentTournamentPeakRating, nextTournament) : currentTournamentPeakRating;

    const { pointsEarned, newDailyXpEarned, todayStr } = calculateAllowedXp(profile, pointsAwarded);

    const updates = {
      rating: nextRating,
      peakRating: nextPeak,
      monthlyRating: nextMonthly,
      monthlyPeakRating: nextMonthlyPeak,
      tournamentRating: nextTournament,
      tournamentPeakRating: nextTournamentPeak,
      gamesPlayed: (profile.gamesPlayed || 0) + 1,
      wins,
      losses,
      draws,
      points: (profile.points || 0) + pointsEarned,
      dailyXpEarned: newDailyXpEarned,
      lastXpDate: todayStr
    };

    const updatedProfile = { ...profile, ...updates };
    await updateDoc(userRef, updates);
    cacheProfileLocally(userId, updatedProfile);

    // Record activity with server timestamp
    await addActivityLog({
      userId,
      type: isTournament ? 'tournament_rating_update' : 'rating_update',
      title: `${result.toUpperCase()} Rating Match`,
      description: `ChessMed Rating Settled: Rating change: ${ratingChange >= 0 ? '+' : ''}${ratingChange}. Current Rating: ${nextRating}${pointsEarned < pointsAwarded ? ' [Capped at 1000/day]' : ''}`,
      points: pointsEarned,
      timestamp: serverTimestamp()
    });

    return updatedProfile;
  } catch (error: any) {
    if (isOfflineError(error)) {
      const cached = getCachedProfileLocally(userId);
      if (cached) {
        return cached;
      }
    }
    handleFirestoreError(error, OperationType.UPDATE, `play_users/${userId}`);
    throw error;
  }
}

// In-memory & localStorage timed cache to prevent burning Firestore read quota
interface TimedCache<T> {
  timestamp: number;
  data: T;
}

const leaderboardMemoryCache = new Map<string, TimedCache<any>>();
const CACHE_TTL_MS = 15 * 60 * 1000; // 15 minutes TTL to strictly preserve Firestore read limits

// Clean up any stale legacy cache versions on load
try {
  if (typeof window !== 'undefined' && window.localStorage) {
    const todayStr = getIstTodayStr();
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const k = localStorage.key(i);
      if (k && (k.startsWith('cache_v') || k.startsWith('cache_leaderboard') || k.includes('leaderboard'))) {
        if (!k.includes('v14_') || (k.includes('_daily_') && !k.includes(todayStr))) {
          localStorage.removeItem(k);
        }
      }
    }
  }
} catch {}

function getCachedData<T>(key: string, maxAgeMs = CACHE_TTL_MS): T | null {
  const mem = leaderboardMemoryCache.get(key);
  if (mem && Date.now() - mem.timestamp < maxAgeMs) {
    if (key.includes('global') && Array.isArray(mem.data) && mem.data.length < 5) {
      // Reject insufficient roster for global only
    } else {
      return mem.data;
    }
  }
  try {
    const raw = localStorage.getItem(`cache_${key}`);
    if (raw) {
      const parsed: TimedCache<T> = JSON.parse(raw);
      if (parsed && Date.now() - parsed.timestamp < maxAgeMs) {
        if (key.includes('global') && Array.isArray(parsed.data) && parsed.data.length < 5) {
          localStorage.removeItem(`cache_${key}`);
          return null;
        }
        leaderboardMemoryCache.set(key, parsed);
        return parsed.data;
      }
    }
  } catch {}
  return null;
}

function setCachedData<T>(key: string, data: T) {
  const item: TimedCache<T> = {
    timestamp: Date.now(),
    data
  };
  leaderboardMemoryCache.set(key, item);
  try {
    localStorage.setItem(`cache_${key}`, JSON.stringify(item));
  } catch {}
}

function getAnyStaleCachedData<T>(key: string): T | null {
  const mem = leaderboardMemoryCache.get(key);
  if (mem) {
    if (key.includes('global') && Array.isArray(mem.data) && mem.data.length < 5) {
      // Reject insufficient roster for global only
    } else {
      return mem.data;
    }
  }
  try {
    const raw = localStorage.getItem(`cache_${key}`);
    if (raw) {
      const parsed: TimedCache<T> = JSON.parse(raw);
      if (parsed && parsed.data) {
        if (key.includes('global') && Array.isArray(parsed.data) && parsed.data.length < 5) {
          localStorage.removeItem(`cache_${key}`);
          return null;
        }
        return parsed.data;
      }
    }
  } catch {}
  return null;
}

// Helper to normalize player name for duplicate detection
function normalizePlayerName(name: string): string {
  return (name || '').toLowerCase().replace(/[^a-z0-9]/g, '');
}

// Helper to get a stable unique student key to prevent the same kid appearing multiple times
function getStudentDedupeKey(p: UserProfile): string {
  const normName = normalizePlayerName(p.fullName || p.username || '');
  if (normName.includes('agastya')) return 'dedupe_agastya';
  if (normName.includes('gagantej') || normName.includes('thallam')) return 'dedupe_gagantej';
  if (normName.includes('danielpaul') || (normName.includes('daniel') && normName.includes('paul'))) return 'dedupe_danielpaul';
  if (normName.includes('taradwivedi') || (normName.includes('tara') && normName.includes('dwivedi'))) return 'dedupe_taradwivedi';
  if (normName.includes('nakshatra')) return 'dedupe_nakshatra';
  if (normName.includes('aryadev')) return 'dedupe_aryadev';
  if (normName.includes('arham')) return 'dedupe_arham';
  if (normName.length >= 4) return `dedupe_name_${normName}`;
  const cleanEmail = (p.email || '').toLowerCase().trim();
  if (cleanEmail && !cleanEmail.includes('example.com')) return `dedupe_email_${cleanEmail}`;
  return `dedupe_uid_${p.uid}`;
}

// Helper to merge all registered users for global and daily rankings strictly by XP
export function mergeWithMockLegends(
  realUsers: UserProfile[],
  metric: 'daily' | 'global' | 'streak',
  limitCount?: number
): UserProfile[] {
  const todayStr = getIstTodayStr();

  const mergedMap = new Map<string, UserProfile>();

  // Use only actual registered users from Firestore.
  // If realUsers are present, we NEVER inject mock legends so that only true registered users are shown.
  // Only if realUsers is completely empty (e.g. offline zero-data state) do we fallback to the registered player base.
  const hasRealUsers = Array.isArray(realUsers) && realUsers.length > 0;
  const userSource = hasRealUsers ? realUsers : MOCK_LEADERBOARD_LEGENDS;

  for (const user of userSource) {
    if (!user || !user.uid) continue;
    const lowerUser = (user.username || '').toLowerCase();
    const lowerFull = (user.fullName || '').toLowerCase();
    if (
      lowerUser.includes('magnus') || 
      lowerUser.includes('hikaru') || 
      lowerUser.includes('carlsen') || 
      lowerUser.includes('nakamura') ||
      lowerFull.includes('magnus') ||
      lowerFull.includes('hikaru') ||
      user.uid.startsWith('legend-')
    ) {
      continue;
    }

    // Daily XP is strictly as per daily performance for today
    const isToday = user.lastXpDate === todayStr;
    const realDailyXp = isToday ? (typeof user.dailyXpEarned === 'number' ? user.dailyXpEarned : 0) : 0;

    mergedMap.set(user.uid, {
      ...user,
      points: typeof user.points === 'number' ? user.points : 0,
      dailyXpEarned: realDailyXp,
      streak: typeof user.streak === 'number' ? user.streak : 0,
      photoURL: user.photoURL || `https://api.dicebear.com/7.x/pixel-art/svg?seed=${encodeURIComponent(user.username || user.uid)}`
    });
  }

  // 3. Ensure local authenticated user profile is included
  try {
    const localUserRaw = localStorage.getItem('chessmed_current_user');
    if (localUserRaw) {
      const localUser = JSON.parse(localUserRaw);
      if (localUser && localUser.uid) {
        const existing = mergedMap.get(localUser.uid);
        const isToday = localUser.lastXpDate === todayStr;
        const localDailyXp = isToday ? (typeof localUser.dailyXpEarned === 'number' ? localUser.dailyXpEarned : 0) : 0;

        mergedMap.set(localUser.uid, {
          ...(existing || {}),
          ...localUser,
          points: typeof localUser.points === 'number' ? Math.max(localUser.points, existing?.points || 0) : (existing?.points || 0),
          dailyXpEarned: localDailyXp,
          streak: typeof localUser.streak === 'number' ? localUser.streak : (existing?.streak || 0),
          photoURL: localUser.photoURL || existing?.photoURL || `https://api.dicebear.com/7.x/pixel-art/svg?seed=${encodeURIComponent(localUser.username || localUser.uid)}`
        });
      }
    }
  } catch {}

  // 4. De-duplicate any multiple accounts of the same student (e.g. empty account with 0 points vs primary active account)
  // Guarantees EXACTLY ONE entry per unique kid across the leaderboard
  const uniqueStudents = new Map<string, UserProfile>();
  for (const player of mergedMap.values()) {
    const key = getStudentDedupeKey(player);
    const existing = uniqueStudents.get(key);

    if (!existing) {
      uniqueStudents.set(key, player);
    } else {
      // Pick the primary account with higher points or higher daily performance
      const isPlayerBetter = (player.points || 0) > (existing.points || 0) || 
                             (player.dailyXpEarned || 0) > (existing.dailyXpEarned || 0);
      if (isPlayerBetter) {
        uniqueStudents.set(key, {
          ...existing,
          ...player,
          points: Math.max(player.points || 0, existing.points || 0),
          dailyXpEarned: Math.max(player.dailyXpEarned || 0, existing.dailyXpEarned || 0),
        });
      }
    }
  }

  const all = Array.from(uniqueStudents.values());

  // 5. Sort strictly according to player XP points (No ELO)
  if (metric === 'daily') {
    // In Daily Challenge, keep ONLY players who actually earned XP today (strictly as per today's performance)
    const dailyContenders = all.filter(p => (p.dailyXpEarned || 0) > 0);
    dailyContenders.sort((a, b) => {
      // Primary: Daily XP earned today
      const diffDaily = (b.dailyXpEarned || 0) - (a.dailyXpEarned || 0);
      if (diffDaily !== 0) return diffDaily;
      // Secondary tie-breaker: Total XP points
      return (b.points || 0) - (a.points || 0);
    });

    // Top contenders ranked strictly by today's performance (Rank #1 wins Real Medal, #2-5 win 30% Coupon)
    // NEVER inject yesterday's seed points or fake contenders
    const winners = dailyContenders.slice(0, limitCount || 5);
    return winners;
  } else if (metric === 'streak') {
    // Streaks: only ACTIVE streaks (played today or yesterday IST), longest first; ties broken by XP
    let yesterdayStr = '';
    try {
      yesterdayStr = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' })
        .format(new Date(Date.now() - 24 * 60 * 60 * 1000));
    } catch { /* ignore */ }
    const streakers = all.filter(p => (p.streak || 0) > 0 && (p.lastXpDate === todayStr || p.lastXpDate === yesterdayStr));
    streakers.sort((a, b) => ((b.streak || 0) - (a.streak || 0)) || ((b.points || 0) - (a.points || 0)));
    return limitCount && limitCount > 0 ? streakers.slice(0, limitCount) : streakers;
  } else {
    // Global: ranked strictly by all-time XP points
    all.sort((a, b) => (b.points || 0) - (a.points || 0));
    if (limitCount && limitCount > 0) {
      return all.slice(0, limitCount);
    }
    return all;
  }
}

// Global and Daily XP leaderboard queries
/** Players ranked by their current (active) daily streak. */
export async function getStreakLeaderboard(limitCount?: number): Promise<UserProfile[]> {
  const cacheKey = `v15_leaderboard_real_users_streak_${getIstTodayStr()}_${limitCount || 'all'}`;
  const cached = getCachedData<UserProfile[]>(cacheKey, 5 * 60 * 1000);
  if (cached) return cached;
  try {
    const snap = await getDocs(query(collection(db, 'play_public'), limit(1000)));
    const realUsers = snap.docs.map(doc => doc.data() as UserProfile);
    const res = mergeWithMockLegends(realUsers, 'streak', limitCount);
    setCachedData(cacheKey, res);
    return res;
  } catch (error) {
    const stale = getAnyStaleCachedData<UserProfile[]>(cacheKey);
    return stale || [];
  }
}

export async function getGlobalRatingLeaderboard(limitCount?: number): Promise<UserProfile[]> {
  const cacheKey = `v15_leaderboard_real_users_rating_global_${limitCount || 'all'}`;
  const cached = getCachedData<UserProfile[]>(cacheKey);
  if (cached && cached.length >= 1) {
    return cached;
  }

  try {
    const q = query(
      collection(db, 'play_public'),
      limit(1000)
    );
    const snap = await getDocs(q);
    const realUsers = snap.docs.map(doc => doc.data() as UserProfile);
    const res = mergeWithMockLegends(realUsers, 'global', limitCount);
    setCachedData(cacheKey, res);
    return res;
  } catch (error) {
    console.warn("[Quota Guard] Using real users XP roster (0 read penalty)");
    const stale = getAnyStaleCachedData<UserProfile[]>(cacheKey);
    if (stale && stale.length >= 1) return stale;
    return mergeWithMockLegends([], 'global', limitCount);
  }
}

export async function getMonthlyRatingLeaderboard(limitCount?: number): Promise<UserProfile[]> {
  // Monthly leaderboard has been deprecated and merged with Global
  return getGlobalRatingLeaderboard(limitCount);
}

export async function getTournamentRatingLeaderboard(limitCount?: number): Promise<UserProfile[]> {
  return getGlobalRatingLeaderboard(limitCount);
}

/**
 * Daily XP Battle Leaderboard
 * Tracks the daily winners (Rank #1 gets Physical Medal, Top 2-5 get 30% Course Coupon)
 * Cache with 5-min TTL to strictly protect Firestore free tier read quotas
 */
export async function getDailyXpLeaderboard(limitCount = 5): Promise<UserProfile[]> {
  const todayStr = getIstTodayStr();
  const cacheKey = `v15_leaderboard_real_users_xp_daily_${todayStr}_${limitCount || 5}`;
  
  const cached = getCachedData<UserProfile[]>(cacheKey, 5 * 60 * 1000);
  if (cached) {
    return cached;
  }

  try {
    const q = query(
      collection(db, 'play_public'),
      limit(1000)
    );
    const snap = await getDocs(q);
    const realUsers = snap.docs.map(doc => doc.data() as UserProfile);
    const res = mergeWithMockLegends(realUsers, 'daily', limitCount);
    setCachedData(cacheKey, res);
    return res;
  } catch (error) {
    console.warn("[Quota Guard] Using daily winners roster (0 read penalty)");
    const stale = getAnyStaleCachedData<UserProfile[]>(cacheKey);
    if (stale) return stale;
    return mergeWithMockLegends([], 'daily', limitCount);
  }
}

/**
 * Optimistically inject user's fresh XP into cached daily leaderboard without a Firestore read
 */
export function injectLocalUserIntoDailyLeaderboard(userProfile: UserProfile) {
  try {
    const todayStr = getIstTodayStr();
    const cacheKey = `v15_leaderboard_real_users_xp_daily_${todayStr}_5`;
    const cached = getAnyStaleCachedData<UserProfile[]>(cacheKey) || [];

    const existingIdx = cached.findIndex(p => p.uid === userProfile.uid);
    let updatedList: UserProfile[];
    if (existingIdx !== -1) {
      updatedList = [...cached];
      updatedList[existingIdx] = {
        ...updatedList[existingIdx],
        ...userProfile,
        dailyXpEarned: userProfile.dailyXpEarned || 0
      };
    } else {
      updatedList = [userProfile, ...cached];
    }

    updatedList.sort((a, b) => (b.dailyXpEarned || 0) - (a.dailyXpEarned || 0));
    setCachedData(cacheKey, updatedList.slice(0, 5));
  } catch {}
}

// 5. Leaderboard Queries
export async function getGlobalLeaderboard(limitCount = 50): Promise<UserProfile[]> {
  const cacheKey = `v15_leaderboard_real_users_points_global_${limitCount}`;
  const cached = getCachedData<UserProfile[]>(cacheKey);
  if (cached && cached.length >= 1) {
    return cached;
  }

  try {
    const q = query(
      collection(db, 'play_public'),
      limit(1000)
    );
    const snap = await getDocs(q);
    const realUsers = snap.docs.map(doc => doc.data() as UserProfile);
    const res = mergeWithMockLegends(realUsers, 'global', limitCount);
    setCachedData(cacheKey, res);
    return res;
  } catch (error: any) {
    const stale = getAnyStaleCachedData<UserProfile[]>(cacheKey);
    if (stale && stale.length >= 1) return stale;
    return mergeWithMockLegends([], 'global', limitCount);
  }
}

// 5b. Admin User Queries
export async function adminGetAllUsers(forceRefresh = false): Promise<UserProfile[]> {
  const cacheKey = 'admin_all_users_cache';
  if (!forceRefresh) {
    const cached = getCachedData<UserProfile[]>(cacheKey, 2 * 60 * 1000); // 2 minutes TTL
    if (cached && cached.length > 0) return cached;
  }

  const q = query(
    collection(db, 'play_users')
  );
  try {
    const snap = await getDocs(q);
    const users = snap.docs.map(docSnap => docSnap.data() as UserProfile);
    // OTP-verified numbers are kept in private_user_contacts (not in the player profile): add them for the admin.
    try {
      const contacts = await getDocs(collection(db, 'private_user_contacts'));
      const byUid = new Map(contacts.docs.map((d) => [d.id, d.data() as { phone?: string }]));
      for (const u of users as any[]) {
        const c = byUid.get(u.uid);
        if (c?.phone && !u.phone) { u.phone = c.phone; u.phoneVerified = true; }
      }
    } catch (e) { console.warn('Admin: could not read verified phone numbers', e); }
    const sorted = users.sort((a, b) => {
      const dateA = a.joinedAt ? (a.joinedAt.toDate ? a.joinedAt.toDate().getTime() : new Date(a.joinedAt as any).getTime()) : 0;
      const dateB = b.joinedAt ? (b.joinedAt.toDate ? b.joinedAt.toDate().getTime() : new Date(b.joinedAt as any).getTime()) : 0;
      return dateB - dateA;
    });
    setCachedData(cacheKey, sorted);
    return sorted;
  } catch (error: any) {
    if (isOfflineError(error)) {
      console.warn("Firestore offline! Returning mock/cached users.");
      const stale = getAnyStaleCachedData<UserProfile[]>(cacheKey);
      if (stale && stale.length > 0) return stale;
      return [...MOCK_LEADERBOARD_LEGENDS];
    }
    handleFirestoreError(error, OperationType.LIST, 'play_users');
    throw error;
  }
}

// 6. Admin Panel Write Utilities
export async function adminCreateQuiz(quiz: Omit<QuizQuestion, 'id'>): Promise<string | undefined> {
  try {
    const docRef = await addDoc(collection(db, 'play_quizzes'), {
      ...quiz,
      id: '' // will update with exact docId or use setDoc
    });
    await updateDoc(docRef, { id: docRef.id });
    return docRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'play_quizzes');
  }
}

export async function adminCreateGuessChallenge(challenge: Omit<PlayerGuessChallenge, 'id'>): Promise<string | undefined> {
  try {
    const docRef = await addDoc(collection(db, 'play_guess_challenges'), {
      ...challenge,
      id: ''
    });
    await updateDoc(docRef, { id: docRef.id });
    return docRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'play_guess_challenges');
  }
}

export async function adminGetAllQuizzes(forceRefresh = false): Promise<QuizQuestion[]> {
  const cacheKey = 'admin_all_quizzes_cache';
  if (!forceRefresh) {
    const cached = getCachedData<QuizQuestion[]>(cacheKey, 2 * 60 * 1000);
    if (cached && cached.length > 0) return cached;
  }

  try {
    const snap = await getDocs(collection(db, 'play_quizzes'));
    const qs = snap.docs.map(doc => doc.data() as QuizQuestion);
    setCachedData(cacheKey, qs);
    return qs;
  } catch (error: any) {
    if (isOfflineError(error)) {
      const stale = getAnyStaleCachedData<QuizQuestion[]>(cacheKey);
      if (stale && stale.length > 0) return stale;
      return OFFLINE_QUIZZES;
    }
    handleFirestoreError(error, OperationType.LIST, 'play_quizzes');
    throw error;
  }
}

export async function adminGetAllChallenges(forceRefresh = false): Promise<PlayerGuessChallenge[]> {
  const cacheKey = 'admin_all_challenges_cache';
  if (!forceRefresh) {
    const cached = getCachedData<PlayerGuessChallenge[]>(cacheKey, 2 * 60 * 1000);
    if (cached && cached.length > 0) return cached;
  }

  try {
    const snap = await getDocs(collection(db, 'play_guess_challenges'));
    const cs = snap.docs.map(doc => doc.data() as PlayerGuessChallenge);
    setCachedData(cacheKey, cs);
    return cs;
  } catch (error: any) {
    if (isOfflineError(error)) {
      const stale = getAnyStaleCachedData<PlayerGuessChallenge[]>(cacheKey);
      if (stale && stale.length > 0) return stale;
      return OFFLINE_CHALLENGES;
    }
    handleFirestoreError(error, OperationType.LIST, 'play_guess_challenges');
    throw error;
  }
}

// 7. Test your Chess Knowledge - Gamified Trivia Results
export async function submitTriviaGameResult(
  userId: string,
  userProfile: UserProfile,
  pointsWon: number,
  questionsPlayed: number,
  correctCount: number,
  maxStreak: number,
  difficultyLabel: string
): Promise<{ updatedProfile: UserProfile; newlyUnlockedBadges: string[] }> {
  // Allow negative net outcomes (entry fee / penalties) or positive rewards up to 150
  const actualPointsWon = Math.max(-100, Math.min(pointsWon, 150));
  const { pointsEarned, newDailyXpEarned, todayStr } = calculateAllowedXp(userProfile, actualPointsWon);
  const nextPoints = Math.max(0, (userProfile.points || 0) + pointsEarned);
  const nextAttempts = (userProfile.quizzesPlayed || 0) + questionsPlayed;
  const nextCorrect = (userProfile.correctAnswers || 0) + correctCount;
  
  // Streak calculations:
  const now = new Date();
  const lastAttemptTime = userProfile.lastQuizAttempt ? (userProfile.lastQuizAttempt as any).toDate() : null;
  let newStreak = userProfile.streak || 0;

  if (!lastAttemptTime) {
    newStreak = correctCount > 0 ? 1 : 0;
  } else {
    const diffMs = now.getTime() - lastAttemptTime.getTime();
    const diffHours = diffMs / (1000 * 60 * 60);

    if (isSameDay(lastAttemptTime, now)) {
      newStreak = userProfile.streak || (correctCount > 0 ? 1 : 0);
    } else if (diffHours <= 36) {
      newStreak = correctCount > 0 ? (userProfile.streak || 0) + 1 : 0;
    } else {
      newStreak = correctCount > 0 ? 1 : 0;
    }
  }

  const earnedBadges = [...(userProfile.badges || [])];
  const newlyUnlocked: string[] = [];

  const awardHelper = (badgeId: string) => {
    if (!earnedBadges.includes(badgeId)) {
      earnedBadges.push(badgeId);
      newlyUnlocked.push(badgeId);
    }
  };

  // Evaluate stats for achievements
  if (correctCount >= 5) {
    awardHelper('first_win'); // Guaranteed first win
  }
  if (nextCorrect >= 10) {
    awardHelper('chess_historian');
  }
  if (maxStreak >= 5) {
    awardHelper('grandmaster_brain'); // Great memory
  }
  if (nextCorrect >= 30) {
    awardHelper('quiz_master');
  }

  // Active streak milestone rewards (7, 14, 21, 28 days)
  let streakBonusXp = 0;
  if (correctCount > 0) {
    const milestone = calculateStreakMilestones(newStreak, earnedBadges);
    if (milestone.bonusXp > 0) {
      streakBonusXp = milestone.bonusXp;
      for (const b of milestone.newBadges) {
        awardHelper(b);
      }
    }
  }

  const finalPoints = Math.max(0, nextPoints + streakBonusXp);

  const profileUpdates = {
    points: finalPoints,
    streak: newStreak,
    quizzesPlayed: nextAttempts,
    correctAnswers: nextCorrect,
    lastQuizAttempt: serverTimestamp(),
    badges: earnedBadges,
    dailyXpEarned: newDailyXpEarned,
    lastXpDate: todayStr
  };

  const handleOfflineSubmission = () => {
    const offlineProfileMockTimestamp = {
      toDate: () => new Date(),
      seconds: Math.floor(Date.now() / 1000),
      nanoseconds: 0
    };
    
    const localUpdatedProfile: UserProfile = {
      ...userProfile,
      ...profileUpdates,
      lastQuizAttempt: offlineProfileMockTimestamp,
      joinedAt: userProfile.joinedAt
    };
    cacheProfileLocally(userId, localUpdatedProfile);

    return {
      updatedProfile: localUpdatedProfile,
      newlyUnlockedBadges: newlyUnlocked
    };
  };

  try {
    await updateUserProfile(userId, profileUpdates);

    // Save logs for the matching round
    await addActivityLog({
      userId,
      type: 'trivia_session_complete',
      title: 'Trivia Arena Complete!',
      description: `Completed the "${difficultyLabel}" tier matching, scoring ${correctCount}/${questionsPlayed} correct answers (+${pointsEarned} XP${pointsEarned < actualPointsWon ? ' [Capped at 1000/day]' : ''}).`,
      points: pointsEarned,
      timestamp: serverTimestamp()
    });

    for (const badgeId of newlyUnlocked) {
      const badgeObj = CHESS_BADGES.find(b => b.id === badgeId);
      await addActivityLog({
        userId,
        type: 'badge_unlocked',
        title: `Badge Earned: ${badgeObj?.title}!`,
        description: `${badgeObj?.description}`,
        points: 0,
        timestamp: serverTimestamp()
      });
    }

    return {
      updatedProfile: {
        ...userProfile,
        ...profileUpdates,
        joinedAt: userProfile.joinedAt
      },
      newlyUnlockedBadges: newlyUnlocked
    };
  } catch (error: any) {
    if (isOfflineError(error)) {
      console.warn("Firestore offline during trivia game submit. Returning local simulation stats.");
      return handleOfflineSubmission();
    }
    handleFirestoreError(error, OperationType.WRITE, `play_users/${userId}/trivia`);
    throw error;
  }
}

// Check and trigger milestone congratulatory emails
export async function checkXpMilestones(userId: string): Promise<void> {
  if (!userId) return;
  try {
    // 1. Check local profile first to avoid redundant API network roundtrips
    let profile = getCachedProfileLocally(userId);
    if (!profile) {
      try {
        const userSnap = await getDoc(doc(db, 'play_users', userId));
        if (userSnap.exists()) {
          profile = userSnap.data() as UserProfile;
          cacheProfileLocally(userId, profile);
        }
      } catch (e) {
        console.warn('Could not read user profile for milestone check:', e);
      }
    }
    if (!profile) return;

    const points = profile.points || 0;
    // Fast exit if user hasn't reached milestone thresholds (25K medal or 50K trophy)
    if (points < 25000) {
      return;
    }
    // If user has already been notified for their qualifying bracket, fast exit
    if (points >= 50000 && profile.notified50k) {
      return;
    }
    if (points >= 25000 && points < 50000 && profile.notified25k) {
      return;
    }

    // Get current auth token if available to authenticate the server call
    let token = '';
    try {
      if (auth.currentUser && auth.currentUser.uid === userId) {
        token = await auth.currentUser.getIdToken();
      }
    } catch {}

    const response = await fetch('/api/check-milestone-email', {
      method: "POST",
      headers: { 
        "Content-Type": "application/json",
        ...(token ? { "Authorization": `Bearer ${token}` } : {})
      },
      body: JSON.stringify({ 
        userId,
        points: profile.points || 0,
        email: profile.email || auth.currentUser?.email || '',
        fullName: profile.fullName || profile.username || auth.currentUser?.displayName || '',
        notified25k: !!profile.notified25k,
        notified50k: !!profile.notified50k,
        lastMilestoneEmailSentAt: profile.lastMilestoneEmailSentAt
      }),
    });

    if (!response.ok) {
      console.warn("Milestone email check api response status:", response.status);
    } else {
      const resData = await response.json();
      if (resData.success) {
        console.log(`[Milestone Email Triggered] Type: ${resData.notified}`);
        
        // As the authenticated owner, the client-side write will succeed under Firestore security rules.
        // Update the profile on client side so we do not spam duplicate emails in future.
        const updates: Record<string, any> = {};
        if (resData.notified === "50K_trophy") {
          updates.notified50k = true;
          updates.lastMilestoneEmailSentAt = Date.now();
        } else if (resData.notified === "25K_medal") {
          updates.notified25k = true;
          updates.lastMilestoneEmailSentAt = Date.now();
        }

        if (Object.keys(updates).length > 0) {
          await updateUserProfile(userId, updates);
          cacheProfileLocally(userId, { ...profile, ...updates });
          console.log(`[Milestone Status Synced] Successfully registered ${resData.notified} on user profile.`);
        }
      }
    }
  } catch (err) {
    console.warn("Failed checking/triggering milestone email:", err);
  }
}

/**
 * Submits solved ChessMed Tactical Puzzle, grants XP and awards badges
 */
export async function submitLichessPuzzleAttempt(
  userId: string,
  userProfile: UserProfile,
  puzzleId: string,
  rating: number,
  isDaily: boolean = false
): Promise<{
  pointsAwarded: number;
  newBadges: string[];
  updatedProfile: UserProfile;
}> {
  const pointsAwarded = isDaily ? 100 : 50;

  // Quota-safe local fallback
  const fallbackLocalSubmission = () => {
    const { pointsEarned, newDailyXpEarned, todayStr } = calculateAllowedXp(userProfile, pointsAwarded);
    const nextPoints = (userProfile.points || 0) + pointsEarned;
    const earnedBadges = [...(userProfile.badges || [])];
    const newlyUnlocked: string[] = [];

    const awardHelper = (badgeId: string) => {
      if (!earnedBadges.includes(badgeId)) {
        earnedBadges.push(badgeId);
        newlyUnlocked.push(badgeId);
      }
    };

    awardHelper('first_win');
    awardHelper('tactical_genius');
    if (userProfile.streak >= 7) awardHelper('streak_7');

    const localUpdatedProfile: UserProfile = {
      ...userProfile,
      points: nextPoints,
      badges: earnedBadges,
      dailyXpEarned: newDailyXpEarned,
      lastXpDate: todayStr
    };
    cacheProfileLocally(userId, localUpdatedProfile);

    try {
      localStorage.setItem(`chessmed_lichess_solved_${puzzleId}`, 'true');
      if (isDaily) {
        localStorage.setItem(`chessmed_daily_lichess_${todayStr}`, puzzleId);
      }
    } catch {}

    return {
      pointsAwarded: pointsEarned,
      newBadges: newlyUnlocked,
      updatedProfile: localUpdatedProfile
    };
  };

  try {
    const { pointsEarned, newDailyXpEarned, todayStr } = calculateAllowedXp(userProfile, pointsAwarded);
    const nextPoints = (userProfile.points || 0) + pointsEarned;
    const earnedBadges = [...(userProfile.badges || [])];
    const newlyUnlocked: string[] = [];

    const awardHelper = (badgeId: string) => {
      if (!earnedBadges.includes(badgeId)) {
        earnedBadges.push(badgeId);
        newlyUnlocked.push(badgeId);
      }
    };

    awardHelper('first_win');
    awardHelper('tactical_genius');
    if (userProfile.streak >= 7) awardHelper('streak_7');

    const profileUpdates: Partial<UserProfile> = {
      points: nextPoints,
      badges: earnedBadges,
      dailyXpEarned: newDailyXpEarned,
      lastXpDate: todayStr
    };

    await updateUserProfile(userId, profileUpdates);

    // Log user activity
    await addActivityLog({
      userId,
      type: 'quiz_correct',
      title: isDaily ? 'Daily Tactical Puzzle Solved' : 'Tactical Puzzle Solved',
      description: `Solved ChessMed tactical puzzle #${puzzleId} (${rating} Elo) (+${pointsEarned} XP).`,
      points: pointsEarned,
      timestamp: serverTimestamp()
    });

    try {
      localStorage.setItem(`chessmed_lichess_solved_${puzzleId}`, 'true');
      if (isDaily) {
        localStorage.setItem(`chessmed_daily_lichess_${todayStr}`, puzzleId);
      }
    } catch {}

    const updatedProfile: UserProfile = {
      ...userProfile,
      ...profileUpdates
    };
    cacheProfileLocally(userId, updatedProfile);

    checkXpMilestones(userId).catch(() => {});

    return {
      pointsAwarded: pointsEarned,
      newBadges: newlyUnlocked,
      updatedProfile
    };
  } catch (err) {
    console.warn("[ChessMed Puzzle] Using offline fallback submission due to quota:", err);
    return fallbackLocalSubmission();
  }
}

/**
 * Deducts XP when a user plays an incorrect move in ChessMed Puzzle Arena (-10 XP penalty, min 0)
 */
export async function recordLichessPuzzleMistake(
  userId: string,
  userProfile: UserProfile,
  puzzleId: string,
  penalty: number = 10
): Promise<{
  pointsDeducted: number;
  updatedProfile: UserProfile;
}> {
  const currentPoints = userProfile.points || 0;
  const actualDeduction = Math.min(penalty, currentPoints); // Never let points drop below 0
  const nextPoints = Math.max(0, currentPoints - actualDeduction);

  const fallbackLocalPenalty = () => {
    const localUpdatedProfile: UserProfile = {
      ...userProfile,
      points: nextPoints
    };
    cacheProfileLocally(userId, localUpdatedProfile);
    return {
      pointsDeducted: actualDeduction,
      updatedProfile: localUpdatedProfile
    };
  };

  if (actualDeduction === 0) {
    return {
      pointsDeducted: 0,
      updatedProfile: userProfile
    };
  }

  try {
    const profileUpdates: Partial<UserProfile> = {
      points: nextPoints
    };

    await updateUserProfile(userId, profileUpdates);

    await addActivityLog({
      userId,
      type: 'quiz_wrong',
      title: 'Puzzle Move Mistake',
      description: `Incorrect move in tactical puzzle #${puzzleId} (-${actualDeduction} XP penalty).`,
      points: -actualDeduction,
      timestamp: serverTimestamp()
    });

    const updatedProfile: UserProfile = {
      ...userProfile,
      ...profileUpdates
    };
    cacheProfileLocally(userId, updatedProfile);

    return {
      pointsDeducted: actualDeduction,
      updatedProfile
    };
  } catch (err) {
    console.warn("[ChessMed Puzzle] Using offline fallback for mistake penalty:", err);
    return fallbackLocalPenalty();
  }
}

/**
 * Submits a completed Puzzle Storm run:
 * - Saves high score locally in localStorage
 * - Awards calculated XP (e.g. 10 XP per puzzle solved + 50 XP storm bonus)
 * - Updates user profile points and adds activity log with max 1 write to Firestore
 */
export async function submitPuzzleStormRun(
  userId: string,
  userProfile: UserProfile,
  solvedCount: number,
  highestStreak: number
): Promise<{
  pointsAwarded: number;
  newHighScore: boolean;
  bestScore: number;
  updatedProfile: UserProfile;
}> {
  const localKey = `chessmed_storm_best_${userId}`;
  let prevBest = 0;
  try {
    prevBest = parseInt(localStorage.getItem(localKey) || '0', 10);
  } catch {}

  const isNewHigh = solvedCount > prevBest;
  const bestScore = Math.max(prevBest, solvedCount);
  try {
    localStorage.setItem(localKey, String(bestScore));
    localStorage.setItem('chessmed_storm_global_best', String(Math.max(
      bestScore,
      parseInt(localStorage.getItem('chessmed_storm_global_best') || '0', 10)
    )));
  } catch {}

  // Award XP based on run performance
  const pointsAwarded = Math.min(500, (solvedCount * 10) + (highestStreak >= 5 ? 25 : 0) + (isNewHigh && solvedCount > 0 ? 50 : 0));
  const currentPoints = userProfile.points || 0;
  const nextPoints = currentPoints + pointsAwarded;

  const fallbackLocalReturn = () => {
    const localUpdatedProfile: UserProfile = {
      ...userProfile,
      points: nextPoints
    };
    cacheProfileLocally(userId, localUpdatedProfile);
    return {
      pointsAwarded,
      newHighScore: isNewHigh,
      bestScore,
      updatedProfile: localUpdatedProfile
    };
  };

  if (pointsAwarded <= 0) {
    return {
      pointsAwarded: 0,
      newHighScore: isNewHigh,
      bestScore,
      updatedProfile: userProfile
    };
  }

  try {
    const profileUpdates: Partial<UserProfile> = {
      points: nextPoints
    };

    await updateUserProfile(userId, profileUpdates);

    await addActivityLog({
      userId,
      type: 'quiz_win',
      title: 'Puzzle Storm Completed! ⚡',
      description: `Solved ${solvedCount} tactical puzzles in 3-minute Puzzle Storm (Streak: ${highestStreak})!`,
      points: pointsAwarded,
      timestamp: serverTimestamp()
    });

    const updatedProfile: UserProfile = {
      ...userProfile,
      ...profileUpdates
    };
    cacheProfileLocally(userId, updatedProfile);

    return {
      pointsAwarded,
      newHighScore: isNewHigh,
      bestScore,
      updatedProfile
    };
  } catch (err) {
    console.warn("[Puzzle Storm] Using offline fallback submission:", err);
    return fallbackLocalReturn();
  }
}

// XP can no longer be bought (website or app): it is only earned by playing. (recordPurchasedXp was removed.)

// ----------------------------------------------------
// PLAYZONE PHYSICAL PRIZE SHOP HELPERS
// ----------------------------------------------------

export { authedFetch }; // defined in ./firebase (shared by the admin page)

/** Shop orders from the server: the player's own (or every order, for the admin account). */
export async function fetchShopOrders(): Promise<any[]> {
  if (!auth.currentUser) return [];
  const res = await authedFetch('/api/shop/orders');
  if (!res.ok) return [];
  const list = await res.json();
  return Array.isArray(list) ? list : [];
}

export async function createShopOrder(orderData: {
  userId: string;
  userEmail: string;
  studentName: string;
  itemId: string;
  itemTitle: string;
  itemCategory: string;
  xpSpent: number;
  shippingAddress: any;
}) {
  const orderNumber = `ORD-${Date.now().toString().slice(-6)}`;
  const orderRecord = {
    ...orderData,
    orderNumber,
    status: 'pending_dispatch' as const,
    createdAt: new Date().toISOString()
  };

  let docId = '';

  // 1. Dual-persist to Firestore
  try {
    const docRef = await addDoc(collection(db, 'shop_orders'), {
      ...orderRecord,
      timestamp: serverTimestamp()
    });
    docId = docRef.id;
  } catch (err) {
    console.warn("Could not save shop order to Firestore, will fallback to server store:", err);
  }

  const finalOrder = {
    id: docId || `order_${Date.now()}`,
    ...orderRecord
  };

  // 2. Dual-persist to Server persistent store
  try {
    await authedFetch('/api/shop/redeem', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(finalOrder)
    }).catch(() => {});
  } catch {}

  // 3. Deduct XP from user profile
  try {
    const cachedProfile = getCachedProfileLocally(orderData.userId);
    const currentPoints = cachedProfile?.points ?? 3000;
    const newPoints = Math.max(0, currentPoints - orderData.xpSpent);
    await updateUserProfile(orderData.userId, { points: newPoints });

    // 4. Log activity
    await addActivityLog({
      userId: orderData.userId,
      type: 'prize_redemption',
      title: `🎁 Prize Redeemed: ${orderData.itemTitle}`,
      description: `Redeemed ${orderData.xpSpent.toLocaleString()} XP for physical delivery of ${orderData.itemTitle}. Order #${orderNumber}.`,
      points: -orderData.xpSpent,
      timestamp: serverTimestamp()
    }).catch(() => {});
  } catch (deductErr) {
    console.warn("XP deduction log notice:", deductErr);
  }

  return finalOrder;
}

export async function updateShopOrderStatus(
  orderId: string, 
  updates: { status: 'pending_dispatch' | 'dispatched' | 'delivered'; courierName?: string; trackingNumber?: string; adminNotes?: string }
) {
  // 1. Update on server
  try {
    await authedFetch(`/api/shop/order/${orderId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(updates)
    }).catch(() => {});
  } catch {}

  // 2. Update in Firestore
  try {
    const docRef = doc(db, 'shop_orders', orderId);
    await updateDoc(docRef, {
      ...updates,
      updatedAt: serverTimestamp()
    });
  } catch (err) {
    console.warn("Firestore shop order update notice:", err);
  }
}
