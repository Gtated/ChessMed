import { Link } from 'react-router-dom';

const footerLinks = [
  { name: 'About', href: '/about' },
  { name: 'FAQ', href: '/faq' },
  { name: 'Blog', href: '/blog' },
  { name: 'Privacy', href: '/privacy-policy' },
  { name: 'Terms', href: '/rewards-rules' },
];

export default function Footer() {
  return (
    <footer className="bg-[#0b1220] border-t border-[#1e293b] text-[#94a3b8]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-5">
            <Link to="/" className="font-game text-lg text-white tracking-tight">
              CHESS<span className="text-[#22c55e]">MED</span>
            </Link>
            <span className="text-sm text-[#94a3b8]">
              © ChessMed Academy
            </span>
            <a
              href="mailto:hello@chessmed.com"
              className="text-sm font-medium text-[#e2e8f0] hover:text-[#22c55e] transition-colors"
            >
              hello@chessmed.com
            </a>
          </div>

          <nav className="flex flex-wrap items-center gap-x-6 gap-y-2" aria-label="Footer">
            {footerLinks.map((link) => (
              <Link
                key={link.name}
                to={link.href}
                className="text-sm font-semibold text-[#94a3b8] hover:text-white transition-colors"
              >
                {link.name}
              </Link>
            ))}
          </nav>
        </div>
      </div>
    </footer>
  );
}
