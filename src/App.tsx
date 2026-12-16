/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect } from 'react';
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
import PlayZoneHome from './pages/PlayZone/PlayZoneHome';
import QuizSection from './pages/PlayZone/QuizSection';
import GuessPlayerSection from './pages/PlayZone/GuessPlayerSection';
import LeaderboardSection from './pages/PlayZone/LeaderboardSection';
import PlayAdminSection from './pages/PlayZone/PlayAdminSection';
import TriviaGameSection from './pages/PlayZone/TriviaGameSection';
import VerifyCertificate from './pages/PlayZone/VerifyCertificate';
import CertificatesPortal from './pages/CertificatesPortal';
import PlayChessGamePage from './pages/PlayZone/PlayChessGamePage';
import CoinRushGame from './pages/PlayZone/CoinRushGame';
import LichessPuzzleArena from './pages/PlayZone/LichessPuzzleArena';
import PuzzleStormArena from './pages/PlayZone/PuzzleStormArena';
import ChessBasicsArena from './pages/PlayZone/ChessBasicsArena';
import PuzzleTournamentPage from './pages/PlayZone/PuzzleTournamentPage';
import TitlesPage from './pages/PlayZone/TitlesPage';
import AnalyticsTracker from './components/AnalyticsTracker';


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
            <Route path="programs" element={<Programs />} />
            <Route path="personal-coaching" element={<PersonalCoaching />} />
            <Route path="group-classes" element={<Navigate to="/online-chess-classes-for-kids" replace />} />
            <Route path="school-programs" element={<SchoolPrograms />} />
            <Route path="tournament-training" element={<TournamentTraining />} />
            <Route path="student-achievements" element={<Achievements />} />
            <Route path="testimonials" element={<Testimonials />} />
            <Route path="pricing" element={<Pricing />} />
            <Route path="blog" element={<Blog />} />
            <Route path="blog/:slug" element={<BlogPost />} />
            <Route path="contact" element={<Contact />} />
            <Route path="book-free-trial" element={<FreeTrial />} />
            <Route path="free-trial" element={<FreeTrial />} />
            <Route path="faq" element={<FAQ />} />
            <Route path="careers" element={<Careers />} />
            <Route path="tournament-registration" element={<TournamentRegistration />} />
            <Route path="tournament-admin" element={<TournamentAdmin />} />
            <Route path="admin" element={<TournamentAdmin />} />
            <Route path="tournament/admin" element={<TournamentAdmin />} />
            <Route path="certificates" element={<CertificatesPortal />} />
            <Route path="foundation" element={<Foundation />} />
            <Route path="online-chess-classes-for-kids" element={<KidsChessClasses />} />
            <Route path="puzzle-tournament" element={<PuzzleTournamentPage />} />
            
            {/* Learn Chess Basics Routes */}
            <Route path="learn" element={<ChessBasicsArena />} />
            <Route path="learn/basics" element={<ChessBasicsArena />} />
            
            {/* Play Zone Routes */}
            <Route path="play-zone" element={<PlayZoneHome />} />
            <Route path="play-zone/basics" element={<ChessBasicsArena />} />
            <Route path="play-zone/puzzles" element={<LichessPuzzleArena />} />
            <Route path="play-zone/tactics" element={<LichessPuzzleArena />} />
            <Route path="play-zone/puzzle-tournament" element={<PuzzleTournamentPage />} />
            <Route path="play-zone/storm" element={<PuzzleStormArena />} />
            <Route path="storm" element={<PuzzleStormArena />} />
            <Route path="play-zone/quiz" element={<QuizSection />} />
            <Route path="play-zone/trivia" element={<TriviaGameSection />} />
            <Route path="play-zone/guess-player" element={<GuessPlayerSection />} />
            <Route path="play-zone/coin-rush" element={<CoinRushGame />} />
            <Route path="play-zone/leaderboard" element={<LeaderboardSection />} />
            <Route path="play-zone/verify" element={<VerifyCertificate />} />
            <Route path="play-zone/admin" element={<PlayAdminSection />} />
            
            {/* Rewards Shop Routes */}
            <Route path="shop" element={<TitlesPage />} />
            <Route path="rewards" element={<TitlesPage />} />
            <Route path="play/shop" element={<TitlesPage />} />
            <Route path="play-zone/shop" element={<TitlesPage />} />
            
            {/* Play Premium Chess Board Arena */}
            <Route path="play" element={<PlayChessGamePage />} />
            <Route path="play/:gameId" element={<PlayChessGamePage />} />
            <Route path="play-zone/arena" element={<PlayChessGamePage />} />
            <Route path="play-zone/play/:gameId" element={<PlayChessGamePage />} />
            <Route path="*" element={<NotFound />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </PlayAuthProvider>
  );
}
