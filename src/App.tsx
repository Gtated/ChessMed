/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { lazy, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import Layout from './components/Layout';
import { PrivacyPolicy, DeleteAccount, RewardsRules } from './pages/AppLegalPages';
import Home from './pages/Home';
import FreeTrial from './pages/FreeTrial';
import Pricing from './pages/Pricing';
import Contact from './pages/Contact';
import Achievements from './pages/Achievements';
import Blog from './pages/Blog';
import BlogPost from './pages/BlogPost';
import NotFound from './pages/NotFound';
import KidsChessClasses from './pages/KidsChessClasses';
import About from './pages/About';
import FAQ from './pages/FAQ';
import TournamentRegistration from './pages/TournamentRegistration';
import Foundation from './pages/Foundation';
import TournamentAdmin from './pages/TournamentAdmin';
import { PlayAuthProvider } from './context/PlayAuthContext';
import VerifyAccountGate from './components/VerifyAccountGate';
import AppMessagePopup from './components/AppMessagePopup';
import PlayAdminSection from './pages/PlayZone/PlayAdminSection';
import VerifyCertificate from './pages/PlayZone/VerifyCertificate';
import CertificatesPortal from './pages/CertificatesPortal';
import PuzzleTournamentPage from './pages/PlayZone/PuzzleTournamentPage';
import AnalyticsTracker from './components/AnalyticsTracker';
import WebScreens from './web/WebScreens';
import { SignedInOnly, RedirectWithParams } from './web/routeHelpers';

// App features on the website (Phase 2 of the website match): the same screens as the Android app, from
// src/shared/screens, inside the website's header and style (src/web). Loaded only when a visitor opens them.
const learnLocked = <P extends object>(m: { default: React.ComponentType<P> }) =>
  import('./shared/learn/LearnLockGuard').then((g) => ({ default: g.withLearnLock(m.default) }));
const HomeScreen = lazy(() => import('./shared/screens/HomeScreen'));
const LearnScreen = lazy(() => import('./shared/screens/LearnScreen'));
const LessonScreen = lazy(() => import('./shared/screens/LessonScreen').then(learnLocked));
const BasicsScreen = lazy(() => import('./shared/screens/BasicsScreen').then(learnLocked));
const ArenaScreen = lazy(() => import('./shared/screens/ArenaScreen').then(learnLocked));
const PlayHubScreen = lazy(() => import('./shared/screens/PlayHubScreen'));
const PuzzlesScreen = lazy(() => import('./shared/screens/PuzzlesScreen'));
const StormScreen = lazy(() => import('./shared/screens/StormScreen'));
const QuizScreen = lazy(() => import('./shared/screens/QuizScreen'));
const TriviaScreen = lazy(() => import('./shared/screens/TriviaScreen'));
const GuessPlayerScreen = lazy(() => import('./shared/screens/GuessPlayerScreen'));
const CoinRushScreen = lazy(() => import('./shared/screens/CoinRushScreen'));
const SquareSprintScreen = lazy(() => import('./shared/screens/SquareSprintScreen'));
const RanksScreen = lazy(() => import('./shared/screens/RanksScreen'));
const HallOfFameScreen = lazy(() => import('./shared/screens/HallOfFameScreen'));
const RewardsScreen = lazy(() => import('./shared/screens/RewardsScreen'));
const ProfileScreen = lazy(() => import('./shared/screens/ProfileScreen'));
const BadgesScreen = lazy(() => import('./shared/screens/BadgesScreen'));
const DetailsScreen = lazy(() => import('./shared/screens/DetailsScreen'));
const ReferScreen = lazy(() => import('./shared/screens/ReferScreen'));
const CertificatesScreen = lazy(() => import('./shared/screens/CertificatesScreen'));
const VerifyScreen = lazy(() => import('./shared/screens/VerifyScreen'));
const TournamentPage = lazy(() => import('./web/TournamentPage'));


// Placeholders for other pages
const Programs = () => <div className="pt-40 pb-20 text-center text-4xl font-display font-bold">Global Chess Programs</div>;
const PersonalCoaching = () => <div className="pt-40 pb-20 text-center text-4xl font-display font-bold">1-on-1 Elite Coaching</div>;
const SchoolPrograms = () => <div className="pt-40 pb-20 text-center text-4xl font-display font-bold">School Chess Partnerships</div>;
const TournamentTraining = () => <div className="pt-40 pb-20 text-center text-4xl font-display font-bold">Tournament Preparation</div>;
const Testimonials = () => <div className="pt-40 pb-20 text-center text-4xl font-display font-bold">What Our Community Says</div>;
const Careers = () => <div className="pt-40 pb-20 text-center text-4xl font-display font-bold">Join Our Global Team of Coaches</div>;

const ASSETLINKS_RAW = `[{"relation":["delegate_permission/common.handle_all_urls"],"target":{"namespace":"android_app","package_name":"com.chessmed.twa","sha256_cert_fingerprints":["68:EE:43:DD:56:39:A0:5D:47:38:7A:82:9B:38:80:7E:64:F6:31:C4:47:38:10:B4:AD:D9:07:CA:8A:37:E9:9A"]}}]`;

function AssetLinksRenderer() {
  React.useEffect(() => {
    document.title = "assetlinks.json";
    document.body.innerText = ASSETLINKS_RAW;
  }, []);
  return (
    <pre style={{ fontFamily: 'monospace', whiteSpace: 'pre-wrap', padding: '16px', margin: 0, color: '#000', backgroundColor: '#fff' }}>
      {ASSETLINKS_RAW}
    </pre>
  );
}

export default function App() {
  return (
    <PlayAuthProvider>
      <VerifyAccountGate />
      <BrowserRouter>
        <AnalyticsTracker />
        <AppMessagePopup platform="web" />
        <Routes>
          <Route path=".well-known/assetlinks.json" element={<AssetLinksRenderer />} />
          <Route path=".well-known/assetlinks" element={<AssetLinksRenderer />} />
          {/* Plain pages for Google Play (no main menu or banners) */}
          <Route path="privacy-policy" element={<PrivacyPolicy />} />
          <Route path="delete-account" element={<DeleteAccount />} />
          <Route path="rewards-rules" element={<RewardsRules />} />
          <Route path="/" element={<Layout />}>
            <Route index element={<Home />} />
            <Route path="about" element={<About />} />
            <Route path="programs" element={<Navigate to="/online-chess-classes-for-kids" replace />} />
            <Route path="personal-coaching" element={<Navigate to="/online-chess-classes-for-kids" replace />} />
            <Route path="group-classes" element={<Navigate to="/online-chess-classes-for-kids" replace />} />
            <Route path="school-programs" element={<Navigate to="/contact" replace />} />
            <Route path="tournament-training" element={<Navigate to="/online-chess-classes-for-kids" replace />} />
            <Route path="student-achievements" element={<Achievements />} />
            <Route path="testimonials" element={<Navigate to="/" replace />} />
            <Route path="pricing" element={<Pricing />} />
            <Route path="blog" element={<Blog />} />
            <Route path="blog/:slug" element={<BlogPost />} />
            <Route path="contact" element={<Contact />} />
            <Route path="book-free-trial" element={<FreeTrial />} />
            <Route path="free-trial" element={<FreeTrial />} />
            <Route path="faq" element={<FAQ />} />
            <Route path="careers" element={<Navigate to="/contact" replace />} />
            <Route path="tournament-registration" element={<TournamentRegistration />} />
            <Route path="tournament-admin" element={<TournamentAdmin />} />
            <Route path="admin" element={<TournamentAdmin />} />
            <Route path="tournament/admin" element={<TournamentAdmin />} />
            <Route path="certificates" element={<CertificatesPortal />} />
            <Route path="foundation" element={<Foundation />} />
            <Route path="online-chess-classes-for-kids" element={<KidsChessClasses />} />
            <Route path="puzzle-tournament" element={<PuzzleTournamentPage />} />
            
            {/* Website-only pages of the Playzone (paid Puzzle Tournament, certificate check, admin) */}
            <Route path="play-zone/puzzle-tournament" element={<PuzzleTournamentPage />} />
            <Route path="play-zone/verify" element={<VerifyCertificate />} />
            <Route path="play-zone/admin" element={<PlayAdminSection />} />

            {/* App features: Learn, Playzone games, Ranks, My home, profile (free; XP is never taken away) */}
            <Route element={<WebScreens />}>
              <Route path="home" element={<SignedInOnly><HomeScreen /></SignedInOnly>} />
              <Route path="learn" element={<LearnScreen />} />
              <Route path="learn/basics" element={<Navigate to="/play-zone/basics" replace />} />
              <Route path="learn/:lessonId" element={<LessonScreen />} />
              <Route path="play-zone" element={<PlayHubScreen />} />
              <Route path="play-zone/basics" element={<BasicsScreen />} />
              <Route path="play-zone/puzzles" element={<PuzzlesScreen />} />
              <Route path="play-zone/tactics" element={<PuzzlesScreen />} />
              <Route path="play-zone/storm" element={<StormScreen />} />
              <Route path="storm" element={<StormScreen />} />
              <Route path="play-zone/quiz" element={<QuizScreen />} />
              <Route path="play-zone/trivia" element={<TriviaScreen />} />
              <Route path="play-zone/guess-player" element={<GuessPlayerScreen />} />
              <Route path="play-zone/coin-rush" element={<CoinRushScreen />} />
              <Route path="play-zone/square-sprint" element={<SquareSprintScreen />} />
              <Route path="play-zone/leaderboard" element={<RanksScreen />} />
              <Route path="play-zone/leaderboard/hall-of-fame" element={<HallOfFameScreen />} />
              <Route path="play" element={<ArenaScreen />} />
              <Route path="play/:gameId" element={<ArenaScreen />} />
              <Route path="play-zone/arena" element={<ArenaScreen />} />
              <Route path="play-zone/play/:gameId" element={<ArenaScreen />} />
              {/* XP titles unlock by XP (nothing is spent); the old shop URLs open them */}
              <Route path="rewards" element={<RewardsScreen />} />
              <Route path="shop" element={<Navigate to="/rewards" replace />} />
              <Route path="play/shop" element={<Navigate to="/rewards" replace />} />
              <Route path="play-zone/shop" element={<Navigate to="/rewards" replace />} />
              <Route path="me" element={<ProfileScreen />} />
              <Route path="me/badges" element={<BadgesScreen />} />
              <Route path="more/badges" element={<Navigate to="/me/badges" replace />} />
              <Route path="me/details" element={<DetailsScreen />} />
              <Route path="me/refer" element={<ReferScreen />} />
              <Route path="me/certificates" element={<CertificatesScreen />} />
              <Route path="me/verify" element={<VerifyScreen />} />
              {/* Online tournament by link (made in the admin console, App Tournaments) */}
              <Route path="tournament/:tid" element={<TournamentPage />} />
            </Route>

            {/* Short addresses */}
            <Route path="ranks" element={<Navigate to="/play-zone/leaderboard" replace />} />
            <Route path="playzone" element={<Navigate to="/play-zone" replace />} />
            <Route path="playzone/bots" element={<Navigate to="/play-zone/arena" replace />} />
            <Route path="playzone/:game" element={<RedirectWithParams to="/play-zone/:game" />} />
            <Route path="profile" element={<Navigate to="/me" replace />} />
            <Route path="*" element={<NotFound />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </PlayAuthProvider>
  );
}
