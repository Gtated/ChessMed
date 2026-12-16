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
  const isPlayZone =
    pathname.startsWith('/play-zone') ||
    pathname.startsWith('/play') ||
    pathname === '/shop' ||
    pathname === '/rewards';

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
        isPlayZone ? 'bg-slate-950 pb-16 md:pb-0' : 'bg-[#0b1220] text-[#e2e8f0]'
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
      {!isPlayZone && <Footer />}
      {!isPlayZone && <FloatingWhatsApp />}
      {isPlayZone && <MobileAppBottomNav />}
      <OfflineIndicator />
    </div>
  );
}
