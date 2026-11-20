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
  const isPlayZone = pathname.startsWith('/play-zone') || pathname.startsWith('/play') || pathname === '/shop' || pathname === '/rewards';

  // Initialize native status bar & splash screen
  useEffect(() => {
    initNativeAppPlugins();
  }, []);

  // When launched from mobile app icon (Capacitor or standalone PWA), open straight to Play Zone
  useEffect(() => {
    if (isHome && isStandaloneApp()) {
      navigate('/play-zone', { replace: true });
    }
  }, [isHome, navigate]);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  return (
    <div className={`flex flex-col min-h-screen ${isPlayZone ? 'bg-slate-950 pb-16 md:pb-0' : ''}`}>
      {!isPlayZone && isHome && <PromotionBanner />}
      {!isPlayZone && (
        <div className={isHome ? 'relative' : ''}>
          <Navbar bannerActive={isHome} />
        </div>
      )}
      <main className={`flex-grow ${!isPlayZone && isHome ? 'pt-[52px]' : ''}`}>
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
      {!isPlayZone && <Footer />}
      {!isPlayZone && <FloatingWhatsApp />}
      {isPlayZone && <MobileAppBottomNav />}
      <OfflineIndicator />
    </div>
  );
}

