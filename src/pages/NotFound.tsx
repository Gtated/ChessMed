import { Link } from 'react-router-dom';
import SEO from '../components/SEO';

export default function NotFound() {
  return (
    <div className="pt-40 pb-32 px-4 text-center text-white">
      <SEO title="Page not found | ChessMed Academy" description="This page does not exist." noindex />
      <p className="text-7xl font-black text-brand-accent">404</p>
      <h1 className="mt-4 text-3xl font-black">This page doesn&apos;t exist</h1>
      <p className="mt-3 text-slate-400">The link may be old or mistyped.</p>
      <div className="mt-8 flex flex-wrap justify-center gap-4">
        <Link to="/" className="btn-primary">Go to home page</Link>
        <Link to="/blog" className="px-6 py-3 rounded-xl border border-slate-600 font-bold">Read the blog</Link>
      </div>
    </div>
  );
}
