import { Link, useLocation } from 'react-router-dom';
import { useState, useEffect } from 'react';
import { Menu, X } from 'lucide-react';
import { usePlayAuth } from '../context/PlayAuthContext';
import PlayAuthModal from './PlayAuthModal';

const navLinks = [
  { name: 'Learn', href: '/learn' },
  { name: 'Playzone', href: '/play-zone' },
  { name: 'Tournaments', href: '/tournament-registration' },
  { name: 'Coaching', href: '/online-chess-classes-for-kids' },
  { name: 'Pricing', href: '/pricing' },
];

export default function Navbar({ bannerActive: _bannerActive }: { bannerActive?: boolean }) {
  const [isOpen, setIsOpen] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const location = useLocation();
  const { user, userProfile } = usePlayAuth();

  const isSignedIn = Boolean(userProfile || (user && !user.isAnonymous));

  useEffect(() => {
    setIsOpen(false);
  }, [location.pathname]);

  return (
    <>
      <header className="sticky top-0 z-50 w-full bg-[#0b1220] border-b border-[#1e293b]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="h-[68px] flex items-center justify-between gap-4">
            {/* Logo */}
            <Link to="/" className="flex items-center gap-2.5 shrink-0 group">
              <div className="w-10 h-10 bg-[#22c55e] rounded-[12px] flex items-center justify-center shadow-[0_3px_0_#15803d]">
                <svg
                  className="w-6 h-6 text-[#0b1220]"
                  fill="currentColor"
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                >
                  <path d="M5 4h3v2h2V4h4v2h2V4h3v5l-2 2v5l2 2v2H5v-2l2-2v-5L5 9V4zm4 7v5h6v-5H9z" />
                </svg>
              </div>
              <span className="font-game text-2xl tracking-tight text-white">
                CHESS<span className="text-[#22c55e]">MED</span>
              </span>
            </Link>

            {/* Desktop Menu */}
            <nav className="hidden lg:flex items-center gap-7" aria-label="Primary">
              {navLinks.map((link) => {
                const isActive =
                  location.pathname === link.href ||
                  (link.href !== '/' && location.pathname.startsWith(link.href));
                return (
                  <Link
                    key={link.name}
                    to={link.href}
                    className={`text-sm font-bold transition-colors ${
                      isActive
                        ? 'text-[#22c55e]'
                        : 'text-[#e2e8f0] hover:text-[#22c55e]'
                    }`}
                  >
                    {link.name}
                  </Link>
                );
              })}
            </nav>

            {/* Desktop Right Actions */}
            <div className="hidden lg:flex items-center gap-3 shrink-0">
              {!isSignedIn && (
                <button
                  type="button"
                  onClick={() => setAuthModalOpen(true)}
                  className="px-4 py-2.5 rounded-[14px] text-sm font-bold text-[#e2e8f0] hover:text-white border border-[#1e293b] hover:border-[#334155] bg-[#111a2e] transition-colors cursor-pointer"
                >
                  Sign in
                </button>
              )}

              <Link
                to="/book-free-trial"
                className="game-btn game-btn-white text-xs px-5 py-2.5"
              >
                Book free trial
              </Link>
            </div>

            {/* Mobile Hamburger */}
            <button
              type="button"
              className="lg:hidden inline-flex items-center justify-center w-10 h-10 rounded-[12px] bg-[#111a2e] border border-[#1e293b] text-[#e2e8f0] hover:text-white cursor-pointer"
              onClick={() => setIsOpen((prev) => !prev)}
              aria-label="Toggle menu"
              aria-expanded={isOpen}
            >
              {isOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {isOpen && (
          <div className="lg:hidden bg-[#111a2e] border-t border-[#1e293b]">
            <div className="max-w-7xl mx-auto px-4 py-5 flex flex-col gap-2">
              {navLinks.map((link) => {
                const isActive =
                  location.pathname === link.href ||
                  (link.href !== '/' && location.pathname.startsWith(link.href));
                return (
                  <Link
                    key={link.name}
                    to={link.href}
                    onClick={() => setIsOpen(false)}
                    className={`px-4 py-3 rounded-[14px] text-base font-bold transition-colors ${
                      isActive
                        ? 'bg-[#0b1220] text-[#22c55e] border border-[#1e293b]'
                        : 'text-[#e2e8f0] hover:bg-[#0b1220]'
                    }`}
                  >
                    {link.name}
                  </Link>
                );
              })}

              <div className="pt-3 mt-2 border-t border-[#1e293b] flex flex-col gap-3">
                {!isSignedIn && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsOpen(false);
                      setAuthModalOpen(true);
                    }}
                    className="w-full py-3 rounded-[14px] bg-[#0b1220] border border-[#1e293b] text-[#e2e8f0] font-bold text-sm cursor-pointer"
                  >
                    Sign in
                  </button>
                )}

                <Link
                  to="/book-free-trial"
                  onClick={() => setIsOpen(false)}
                  className="game-btn game-btn-white w-full py-3 text-sm text-center"
                >
                  Book free trial
                </Link>
              </div>
            </div>
          </div>
        )}
      </header>

      <PlayAuthModal
        isOpen={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
      />
    </>
  );
}
