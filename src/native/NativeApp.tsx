import React, { lazy } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { PlayAuthProvider } from '../context/PlayAuthContext';
import AnalyticsTracker from '../components/AnalyticsTracker';
import NativeShell from './NativeShell';
import './native.css';

// New app-first screens
const HomeScreen = lazy(() => import('./screens/HomeScreen'));
const PlayHubScreen = lazy(() => import('./screens/PlayHubScreen'));
const RewardsScreen = lazy(() => import('./screens/RewardsScreen'));
const ProfileScreen = lazy(() => import('./screens/ProfileScreen'));

// Existing website screens, reused as-is (same Firebase + API + game logic)
const PlayZoneHome = lazy(() => import('../pages/PlayZone/PlayZoneHome'));
const ChessBasicsArena = lazy(() => import('../pages/PlayZone/ChessBasicsArena'));
const ArenaScreen = lazy(() => import('./screens/ArenaScreen'));
const LichessPuzzleArena = lazy(() => import('../pages/PlayZone/LichessPuzzleArena'));
const PuzzleStormArena = lazy(() => import('../pages/PlayZone/PuzzleStormArena'));
const PuzzleTournamentPage = lazy(() => import('../pages/PlayZone/PuzzleTournamentPage'));
const TriviaGameSection = lazy(() => import('../pages/PlayZone/TriviaGameSection'));
const QuizScreen = lazy(() => import('./screens/QuizScreen'));
const GuessPlayerScreen = lazy(() => import('./screens/GuessPlayerScreen'));
const CoinRushGame = lazy(() => import('../pages/PlayZone/CoinRushGame'));
const RanksScreen = lazy(() => import('./screens/RanksScreen'));
const VerifyCertificate = lazy(() => import('../pages/PlayZone/VerifyCertificate'));
const XPShopPage = lazy(() => import('../pages/PlayZone/XPShopPage'));
const CertificatesPortal = lazy(() => import('../pages/CertificatesPortal'));

/**
 * The Android app's router. Existing screens keep their original URLs, so every internal navigate('/play-zone/...')
 * in your current code keeps working. Admin pages and marketing pages are intentionally not in the app
 * (they stay on the website; marketing links open in the in-app browser from the Profile tab).
 */
export default function NativeApp() {
  return (
    <PlayAuthProvider>
      <BrowserRouter>
        <AnalyticsTracker />
        <Routes>
          <Route element={<NativeShell />}>
            <Route index element={<HomeScreen />} />

            {/* Play (the old Learn tab's games now live in the Play hub) */}
            <Route path="play-zone" element={<PlayHubScreen />} />
            <Route path="learn" element={<Navigate to="/play-zone" replace />} />
            <Route path="learn/basics" element={<Navigate to="/play-zone/basics" replace />} />
            <Route path="play-zone/basics" element={<ChessBasicsArena />} />
            <Route path="play-zone/quiz" element={<QuizScreen />} />
            <Route path="play-zone/trivia" element={<TriviaGameSection />} />
            <Route path="play-zone/guess-player" element={<GuessPlayerScreen />} />
            <Route path="play" element={<ArenaScreen />} />
            <Route path="play/:gameId" element={<ArenaScreen />} />
            <Route path="play-zone/arena" element={<ArenaScreen />} />
            <Route path="play-zone/play/:gameId" element={<ArenaScreen />} />
            <Route path="play-zone/puzzles" element={<LichessPuzzleArena />} />
            <Route path="play-zone/tactics" element={<LichessPuzzleArena />} />
            <Route path="play-zone/storm" element={<PuzzleStormArena />} />
            <Route path="storm" element={<PuzzleStormArena />} />
            <Route path="play-zone/puzzle-tournament" element={<PuzzleTournamentPage />} />
            <Route path="puzzle-tournament" element={<PuzzleTournamentPage />} />
            <Route path="play-zone/coin-rush" element={<CoinRushGame />} />

            {/* Ranks */}
            <Route path="play-zone/leaderboard" element={<RanksScreen />} />
            <Route path="ranks" element={<Navigate to="/play-zone/leaderboard" replace />} />

            {/* Rewards (RewardsScreen is the tab; XPShopPage is the existing full shop / claim flow) */}
            <Route path="rewards" element={<RewardsScreen />} />
            <Route path="shop" element={<XPShopPage />} />
            <Route path="play/shop" element={<XPShopPage />} />
            <Route path="play-zone/shop" element={<XPShopPage />} />

            {/* Profile */}
            <Route path="me" element={<ProfileScreen />} />
            <Route path="hub" element={<PlayZoneHome />} />
            <Route path="certificates" element={<CertificatesPortal />} />
            <Route path="play-zone/verify" element={<VerifyCertificate />} />

            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </PlayAuthProvider>
  );
}
