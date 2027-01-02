import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useEffect } from 'react';
import Navbar from './Navbar';
import Footer from './Footer';
import FloatingWhatsApp from './FloatingWhatsApp';
import PromotionBanner from './PromotionBanner';
import ErrorBoundary from './ErrorBoundary';
import { OfflineIndicator } from './OfflineIndicator';
import MobileAppBottomNav from './MobileAppBottomNav';
import { isStandaloneApp, initNativeAppPlugins } from '../lib/devicePlatform';
import { motion, AnimatePresence } from 'motion/react';

export default function Layout() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const isHome = pathname === '/';
  // Website-only Playzone pages that keep their own full-screen look (paid Puzzle Tournament, certificate check, admin).
  const isPlayZone = /^\/play-zone\/(puzzle-tournament|verify|admin)(\/|$)/.test(pathname);
  // App features (src/web/WebScreens): website header on top; on phones a bottom tab bar like the app's.
  const isAppScreen =
    !isPlayZone &&
    (/^\/(home|learn|play-zone|play|storm|rewards|shop|me|more)(\/|$)/.test(pathname) || /^\/tournament\/(?!admin$)[^/]+$/.test(pathname));
  // The footer only under overview pages, never under a game or a lesson (their buttons sit at the bottom).
  const showFooter = !isPlayZone && (!isAppScreen || ['/learn', '/play-zone', '/play-zone/leaderboard', '/rewards'].includes(pathname));
  const bottomNav = isPlayZone || isAppScreen;

  useEffect(() => {
    initNativeAppPlugins();
  }, []);

  useEffect(() => {
    if (isHome && isStandaloneApp()) {
      navigate('/play-zone', { replace: true });
    }
  }, [isHome, navigate]);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  return (
    <div
      className={`flex flex-col min-h-screen overflow-x-clip ${
        isPlayZone ? 'bg-slate-950 pb-16 md:pb-0' : `bg-[#0b1220] text-[#e2e8f0] ${bottomNav ? 'pb-16 md:pb-0' : ''}`
      }`}
    >
      {!isPlayZone && isHome && <PromotionBanner />}
      {!isPlayZone && <Navbar bannerActive={isHome} />}
      <main className="flex-grow">
        <AnimatePresence>
          <motion.div
            key={pathname}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
          >
            <ErrorBoundary>
              <Outlet />
            </ErrorBoundary>
          </motion.div>
        </AnimatePresence>
      </main>
      {showFooter && <Footer />}
      {!isPlayZone && !isAppScreen && <FloatingWhatsApp />}
      {bottomNav && <MobileAppBottomNav />}
      <OfflineIndicator />
    </div>
  );
}
