import React, { lazy } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { PlayAuthProvider } from '../context/PlayAuthContext';
import AnalyticsTracker from '../components/AnalyticsTracker';
import NativeShell from './NativeShell';
import VerifyAccountGate from '../components/VerifyAccountGate';
import { ShellProvider } from '../shared/shell';
import { appShell } from './appShell';
import '../shared/screens.css';
import './native.css';

// New app-first screens
const HomeScreen = lazy(() => import('../shared/screens/HomeScreen'));
const PlayHubScreen = lazy(() => import('../shared/screens/PlayHubScreen'));
const RewardsScreen = lazy(() => import('../shared/screens/RewardsScreen'));
const ProfileScreen = lazy(() => import('../shared/screens/ProfileScreen'));
const LearnScreen = lazy(() => import('../shared/screens/LearnScreen'));
// Learn lessons of a locked level never open (LearnLockGuard): Lesson, Chess Basics and Arena are wrapped.
const learnLocked = <P extends object>(m: { default: React.ComponentType<P> }) =>
  import('../shared/learn/LearnLockGuard').then((g) => ({ default: g.withLearnLock(m.default) }));
const LessonScreen = lazy(() => import('../shared/screens/LessonScreen').then(learnLocked));
const MoreScreen = lazy(() => import('./screens/MoreScreen'));
const MembershipScreen = lazy(() => import('./screens/MoreScreen').then((m) => ({ default: m.MembershipScreen })));
const BadgesScreen = lazy(() => import('../shared/screens/BadgesScreen'));

const DetailsScreen = lazy(() => import('../shared/screens/DetailsScreen'));
const ReferScreen = lazy(() => import('../shared/screens/ReferScreen'));
const BookClassScreen = lazy(() => import('./screens/BookClassScreen'));
const ContactScreen = lazy(() => import('./screens/ContactScreen'));
const CertificatesScreen = lazy(() => import('../shared/screens/CertificatesScreen'));
const VerifyScreen = lazy(() => import('../shared/screens/VerifyScreen'));

// Existing website screens, reused as-is (same Firebase + API + game logic)
const BasicsScreen = lazy(() => import('../shared/screens/BasicsScreen').then(learnLocked));
const ArenaScreen = lazy(() => import('../shared/screens/ArenaScreen').then(learnLocked));
const PuzzlesScreen = lazy(() => import('../shared/screens/PuzzlesScreen'));
const StormScreen = lazy(() => import('../shared/screens/StormScreen'));
const TriviaScreen = lazy(() => import('../shared/screens/TriviaScreen'));
const QuizScreen = lazy(() => import('../shared/screens/QuizScreen'));
const GuessPlayerScreen = lazy(() => import('../shared/screens/GuessPlayerScreen'));
const CoinRushScreen = lazy(() => import('../shared/screens/CoinRushScreen'));
const SquareSprintScreen = lazy(() => import('../shared/screens/SquareSprintScreen'));
const RanksScreen = lazy(() => import('../shared/screens/RanksScreen'));
const HallOfFameScreen = lazy(() => import('../shared/screens/HallOfFameScreen'));
const PrivacyPolicyScreen = lazy(() => import('./screens/LegalScreens').then((m) => ({ default: m.PrivacyPolicyScreen })));
const RewardsRulesScreen = lazy(() => import('./screens/LegalScreens').then((m) => ({ default: m.RewardsRulesScreen })));
const DeleteAccountInfoScreen = lazy(() => import('./screens/LegalScreens').then((m) => ({ default: m.DeleteAccountInfoScreen })));

/**
 * The Android app's router. Existing screens keep their original URLs, so every internal navigate('/play-zone/...')
 * in your current code keeps working. Admin pages and marketing pages are intentionally not in the app
 * (they stay on the website; marketing links open in the in-app browser from the Profile tab).
 */
export default function NativeApp() {
  return (
    <ShellProvider shell={appShell}>
    <PlayAuthProvider>
      {/* Phone OTP check for new accounts (same component as the website). The wrapper only adds safe-area padding. */}
      <div className="native-verify-gate">
        <VerifyAccountGate />
      </div>
      <BrowserRouter>
        <AnalyticsTracker />
        <Routes>
          <Route element={<NativeShell />}>
            <Route index element={<HomeScreen />} />

            {/* Play */}
            <Route path="play-zone" element={<PlayHubScreen />} />
            {/* Learn tab (Chess Basics keeps its URL /play-zone/basics but belongs to the Learn tab) */}
            <Route path="learn" element={<LearnScreen />} />
            <Route path="learn/basics" element={<Navigate to="/play-zone/basics" replace />} />
            <Route path="learn/:lessonId" element={<LessonScreen />} />
            <Route path="play-zone/basics" element={<BasicsScreen />} />
            <Route path="play-zone/quiz" element={<QuizScreen />} />
            <Route path="play-zone/trivia" element={<TriviaScreen />} />
            <Route path="play-zone/guess-player" element={<GuessPlayerScreen />} />
            <Route path="play" element={<ArenaScreen />} />
            <Route path="play/:gameId" element={<ArenaScreen />} />
            <Route path="play-zone/arena" element={<ArenaScreen />} />
            <Route path="play-zone/play/:gameId" element={<ArenaScreen />} />
            <Route path="play-zone/puzzles" element={<PuzzlesScreen />} />
            <Route path="play-zone/tactics" element={<PuzzlesScreen />} />
            <Route path="play-zone/storm" element={<StormScreen />} />
            <Route path="storm" element={<StormScreen />} />
            {/* Google Play: no real-money purchases in the app. The paid (₹) Puzzle Tournament stays website-only. */}
            <Route path="play-zone/puzzle-tournament" element={<Navigate to="/play-zone" replace />} />
            <Route path="puzzle-tournament" element={<Navigate to="/play-zone" replace />} />
            {/* The paid (₹199) tournament sign-up is website-only too. */}
            <Route path="tournament-registration" element={<Navigate to="/play-zone" replace />} />
            <Route path="play-zone/coin-rush" element={<CoinRushScreen />} />
            <Route path="play-zone/square-sprint" element={<SquareSprintScreen />} />

            {/* Ranks */}
            <Route path="play-zone/leaderboard" element={<RanksScreen />} />
            <Route path="play-zone/leaderboard/hall-of-fame" element={<HallOfFameScreen />} />
            <Route path="ranks" element={<Navigate to="/play-zone/leaderboard" replace />} />

            {/* Rewards (XP titles; the website's shop URLs open it too) */}
            <Route path="rewards" element={<RewardsScreen />} />
            <Route path="shop" element={<Navigate to="/rewards" replace />} />
            <Route path="play/shop" element={<Navigate to="/rewards" replace />} />
            <Route path="play-zone/shop" element={<Navigate to="/rewards" replace />} />

            {/* More tab (Rewards and Profile are opened from here now) */}
            <Route path="more" element={<MoreScreen />} />
            <Route path="more/badges" element={<BadgesScreen />} />
            <Route path="more/membership" element={<MembershipScreen />} />
            <Route path="more/hall-of-fame" element={<HallOfFameScreen />} />

            {/* Profile (opened from More) */}
            <Route path="me" element={<ProfileScreen />} />
            <Route path="me/details" element={<DetailsScreen />} />
            <Route path="me/refer" element={<ReferScreen />} />
            {/* No prize orders in the app (titles replaced physical prizes) */}
            <Route path="me/orders" element={<Navigate to="/rewards" replace />} />
            <Route path="me/book-class" element={<BookClassScreen />} />
            <Route path="me/contact" element={<ContactScreen />} />
            {/* Website pages people may reach by link: show the in-app versions instead */}
            <Route path="book-free-trial" element={<Navigate to="/me/book-class" replace />} />
            <Route path="online-chess-classes-for-kids" element={<Navigate to="/me/book-class" replace />} />
            <Route path="contact" element={<Navigate to="/me/contact" replace />} />
            <Route path="me/certificates" element={<CertificatesScreen />} />
            <Route path="me/verify" element={<VerifyScreen />} />
            {/* Policy pages: in-app copies of the website pages (same URLs), no links out to the website. */}
            <Route path="privacy-policy" element={<PrivacyPolicyScreen />} />
            <Route path="rewards-rules" element={<RewardsRulesScreen />} />
            <Route path="delete-account" element={<DeleteAccountInfoScreen />} />
            {/* Old website URLs (links, notifications) open the app screens */}
            <Route path="hub" element={<Navigate to="/me/details" replace />} />
            <Route path="certificates" element={<CertificatesScreen />} />
            <Route path="play-zone/verify" element={<VerifyScreen />} />

            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </PlayAuthProvider>
    </ShellProvider>
  );
}
