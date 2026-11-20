import { Link, useLocation } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';
import { useState, useEffect } from 'react';
import { Menu, X, ChevronRight, MessageSquare, LogIn, LogOut, ShieldCheck } from 'lucide-react';
import { usePlayAuth } from '../context/PlayAuthContext';
import { PWAInstallButton } from './PWAInstallButton';
import XpTopUpModal from './XpTopUpModal';
import PlayAuthModal from './PlayAuthModal';

const navLinks = [
  { name: 'Learn', href: '/learn' },
  { name: 'Tournament', href: '/tournament-registration' },
  { name: 'Win Prizes', href: '/play-zone' },
  { name: 'Pricing', href: '/pricing' },
];

export default function Navbar({ bannerActive }: { bannerActive?: boolean }) {
  const [isOpen, setIsOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [xpModalOpen, setXpModalOpen] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const location = useLocation();
  const { user, userProfile, refreshProfile, logout } = usePlayAuth();

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 20);
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  return (
    <>
      <nav 
        className={`fixed left-0 right-0 z-50 transition-all duration-300 ${
          bannerActive ? (scrolled ? 'top-0' : 'top-[52px]') : 'top-0'
        } ${
          scrolled ? 'bg-brand-primary/90 backdrop-blur-lg border-b border-white/10 py-3 shadow-lg' : 'bg-transparent py-4 sm:py-5'
        }`}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center">
            {/* Logo */}
            <Link to="/" className="flex items-center gap-2 group">
              <div className="w-10 h-10 bg-brand-accent rounded-lg flex items-center justify-center transform group-hover:rotate-12 transition-transform shadow-md shadow-brand-accent/20">
                <svg className="w-6 h-6 text-brand-primary" fill="currentColor" viewBox="0 0 24 24"><path d="M12 2l-2 2h4l-2-2zm-2 4v2h4V6h-4zm7 3l-1.5 1.5L14 10l.5-.5H9.5l.5.5-1.5.5L7 9V7h10v2zM6 10v2h12v-2H6zm0 3v2h12v-2H6zm-1 3v2h14v-2H5zm-1 3v2h16v-2H4z"/></svg>
              </div>
              <span className="text-2xl font-black italic tracking-tighter text-white">
                CHESS<span className="text-brand-accent">MED</span>
              </span>
            </Link>

            {/* Desktop Nav */}
            <div className="hidden lg:flex items-center gap-8">
              {navLinks.map((link) => {
                const isWinPrizes = link.href === '/play-zone';
                const isShop = link.href.includes('/shop');
                return (
                  <Link 
                    key={link.name} 
                    to={link.href}
                    className={
                      isWinPrizes
                        ? `relative text-xs font-black uppercase tracking-widest px-4 py-2 rounded-xl text-brand-primary bg-brand-accent shadow-[0_0_15px_rgba(245,158,11,0.3)] hover:bg-brand-accent/90 hover:shadow-[0_0_20px_rgba(245,158,11,0.5)] hover:scale-105 transition-all duration-300 flex items-center gap-1.5`
                        : isShop
                        ? `relative text-xs font-black uppercase tracking-widest px-3.5 py-2 rounded-xl text-amber-300 bg-amber-500/15 border border-amber-500/35 hover:bg-amber-500/25 hover:text-white transition-all flex items-center gap-1.5 shadow-sm`
                        : `text-sm font-bold uppercase tracking-widest hover:text-brand-accent transition-colors ${
                            location.pathname === link.href ? 'text-brand-accent underline underline-offset-8 decoration-2' : 'text-slate-400'
                          }`
                    }
                  >
                    {isWinPrizes && <span className="text-sm select-none">🎁</span>}
                    {link.name}
                    {isWinPrizes && (
                      <span className="absolute -top-2 -right-2 bg-red-600 border border-red-500 text-white font-extrabold text-[8px] px-1.5 py-0.5 rounded-full animate-bounce">
                        HOT
                      </span>
                    )}
                  </Link>
                );
              })}
            </div>

            {/* Actions */}
            <div className="hidden md:flex items-center gap-3">
              {/* User Account / Sign In */}
              {userProfile ? (
                <button
                  onClick={() => logout()}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-slate-400 hover:text-rose-400 bg-slate-900 border border-slate-800 hover:border-slate-700 text-xs font-bold transition-all cursor-pointer"
                  title="Sign Out"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Sign Out</span>
                </button>
              ) : (
                <button
                  onClick={() => setAuthModalOpen(true)}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-800 hover:border-slate-700 text-slate-200 hover:text-white text-xs font-bold uppercase tracking-wider transition-all cursor-pointer active:scale-95"
                >
                  <LogIn className="w-3.5 h-3.5 text-amber-400" />
                  <span>Sign In</span>
                </button>
              )}

              <Link
                to="/tournament-admin"
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 border border-amber-500/30 text-xs font-bold transition-all shadow-sm"
                title="Admin Dashboard"
              >
                <ShieldCheck className="w-3.5 h-3.5 text-amber-400" />
                <span>Admin</span>
              </Link>

              <Link to="/book-free-trial" className="btn-white text-xs px-4 py-2">
                Book Free Trial
              </Link>
            </div>

            {/* Mobile Menu Toggle */}
            <div className="flex md:hidden items-center gap-2">
              <Link
                to="/tournament-admin"
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-500/10 text-amber-300 border border-amber-500/30 text-xs font-bold"
                title="Admin Dashboard"
              >
                <ShieldCheck className="w-3.5 h-3.5 text-amber-400" />
                <span>Admin</span>
              </Link>
              <button 
                className="text-white p-2 rounded-lg bg-slate-900 border border-slate-800"
                onClick={() => setIsOpen(!isOpen)}
                aria-label="Toggle menu"
              >
                {isOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
              </button>
            </div>
          </div>
        </div>

        {/* Mobile Menu */}
        <AnimatePresence>
          {isOpen && (
            <motion.div 
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="md:hidden bg-brand-secondary border-b border-white/10 overflow-hidden"
            >
              <div className="px-4 py-6 space-y-4">
                {/* Mobile Auth / Sign In CTA */}
                {userProfile ? (
                  <div className="bg-slate-900/90 border border-slate-800 p-3 rounded-2xl flex items-center justify-between">
                    <span className="text-xs text-slate-400 font-semibold">Account Active</span>
                    <button
                      onClick={() => {
                        logout();
                        setIsOpen(false);
                      }}
                      className="px-3 py-1.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <LogOut className="w-3.5 h-3.5" /> Sign Out
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={() => {
                      setIsOpen(false);
                      setAuthModalOpen(true);
                    }}
                    className="w-full bg-slate-900 hover:bg-slate-800 border border-slate-800 text-white font-bold text-xs uppercase tracking-wider px-4 py-3 rounded-2xl flex items-center justify-center gap-2 transition-all cursor-pointer"
                  >
                    <LogIn className="w-4 h-4 text-amber-400" />
                    <span>Sign In</span>
                  </button>
                )}

                <Link
                  to="/book-free-trial"
                  onClick={() => setIsOpen(false)}
                  className="w-full btn-white text-xs py-3 text-center block rounded-2xl font-bold"
                >
                  Book Free Trial
                </Link>

                {navLinks.map((link) => {
                  const isWinPrizes = link.href === '/play-zone';
                  const isShop = link.href.includes('/shop');
                  return (
                    <Link 
                      key={link.name} 
                      to={link.href}
                      onClick={() => setIsOpen(false)}
                      className={
                        isWinPrizes
                          ? "block text-base font-black text-brand-primary bg-brand-accent px-4 py-3 rounded-2xl flex items-center justify-between shadow-[0_0_15px_rgba(245,158,11,0.2)] animate-pulse"
                          : isShop
                          ? "block text-base font-black text-amber-300 bg-amber-500/10 border border-amber-500/30 px-4 py-3 rounded-2xl flex items-center justify-between"
                          : "block text-lg font-medium text-gray-300 hover:text-brand-accent flex items-center justify-between"
                      }
                    >
                      <span className="flex items-center gap-2">
                        {isWinPrizes && <span className="text-lg">🎁</span>}
                        {link.name}
                        {isWinPrizes && (
                          <span className="bg-red-600 border border-red-500 text-white font-extrabold text-[8px] px-1.5 py-0.5 rounded-full uppercase tracking-tighter">
                            HOT
                          </span>
                        )}
                      </span>
                      <ChevronRight className={isWinPrizes ? "w-5 h-5 text-brand-primary" : "w-5 h-5 opacity-50"} />
                    </Link>
                  );
                })}

                <div className="pt-4 flex flex-col gap-3">
                  <PWAInstallButton 
                    variant="header" 
                    className="w-full justify-center py-2.5 text-xs bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black rounded-xl" 
                  />
                  <Link 
                    to="/book-free-trial" 
                    onClick={() => setIsOpen(false)}
                    className="btn-primary text-center"
                  >
                    Book Free Trial
                  </Link>
                  <a 
                    href="https://wa.me/yournumber" 
                    className="btn-secondary text-center flex items-center justify-center gap-2 text-xs"
                  >
                    <MessageSquare className="w-4 h-4" />
                    Chat on WhatsApp
                  </a>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </nav>

      {/* Global XP Top-Up Modal (₹199 for 3K XP & ₹499 for 10K XP) */}
      <XpTopUpModal
        isOpen={xpModalOpen}
        onClose={() => setXpModalOpen(false)}
        user={user}
        userProfile={userProfile}
        refreshProfile={refreshProfile}
      />

      {/* Global Play Auth Modal */}
      <PlayAuthModal
        isOpen={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
      />
    </>
  );
}
