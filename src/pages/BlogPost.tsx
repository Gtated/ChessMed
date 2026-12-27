import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Calendar, Clock, User, Lightbulb } from 'lucide-react';
import SEO from '../components/SEO';
import { BLOG_ARTICLES, getArticle } from '../data/blogArticles';
import NotFound from './NotFound';

export default function BlogPost() {
  const { slug } = useParams();
  const article = getArticle(slug);
  if (!article) return <NotFound />;

  const others = BLOG_ARTICLES.filter((a) => a.slug !== article.slug).slice(0, 3);
  const schema = {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: article.title,
    description: article.description,
    image: article.image,
    datePublished: article.isoDate,
    dateModified: article.isoDate,
    author: { '@type': 'Organization', name: 'ChessMed Academy' },
    publisher: { '@type': 'Organization', name: 'ChessMed Academy', logo: { '@type': 'ImageObject', url: 'https://chessmed.com/favicon.svg' } },
    mainEntityOfPage: `https://chessmed.com/blog/${article.slug}`,
  };

  return (
    <div className="pt-32 pb-24 text-white">
      <SEO
        title={`${article.title} | ChessMed Academy`}
        description={article.description}
        canonical={`/blog/${article.slug}`}
        ogType="article"
        ogImage={article.image}
        schema={schema}
      />
      <article className="max-w-3xl mx-auto px-4 sm:px-6">
        <Link to="/blog" className="flex w-fit items-center gap-2 text-slate-400 hover:text-white text-sm font-bold mb-8">
          <ArrowLeft className="w-4 h-4" /> All articles
        </Link>
        <span className="block text-brand-accent text-xs font-black uppercase tracking-widest">{article.category}</span>
        <h1 className="mt-3 text-3xl md:text-5xl font-black leading-tight">{article.title}</h1>
        <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-slate-400">
          <span className="inline-flex items-center gap-1.5"><User className="w-4 h-4" />{article.author}</span>
          <span className="inline-flex items-center gap-1.5"><Calendar className="w-4 h-4" />{article.date}</span>
          <span className="inline-flex items-center gap-1.5"><Clock className="w-4 h-4" />{article.readMinutes} min read</span>
        </div>
        <img src={article.image} alt={article.title} className="mt-8 w-full h-64 md:h-96 object-cover rounded-2xl" />

        <div className="mt-10 space-y-6 text-lg leading-relaxed text-slate-300">
          {article.body.map((b, i) => {
            if (b.type === 'h2') return <h2 key={i} className="pt-4 text-2xl md:text-3xl font-black text-white">{b.text}</h2>;
            if (b.type === 'ul') return (
              <ul key={i} className="list-disc pl-6 space-y-3 marker:text-brand-accent">
                {b.items.map((it, j) => <li key={j}>{it}</li>)}
              </ul>
            );
            if (b.type === 'tip') return (
              <div key={i} className="flex gap-3 p-5 rounded-2xl border border-brand-accent/30 bg-brand-accent/5 text-white">
                <Lightbulb className="w-6 h-6 shrink-0 text-brand-accent" /><p>{b.text}</p>
              </div>
            );
            return <p key={i}>{b.text}</p>;
          })}
        </div>

        <div className="mt-14 p-8 rounded-2xl bg-slate-900/70 border border-slate-700 text-center">
          <h2 className="text-2xl font-black">Want a coach to guide you?</h2>
          <p className="mt-2 text-slate-400">Book a free trial class with ChessMed Academy.</p>
          <Link to="/book-free-trial" className="btn-primary inline-block mt-6">Book a free trial</Link>
        </div>

        <h2 className="mt-14 text-xl font-black">Practise what you learned</h2>
        <ul className="mt-4 grid sm:grid-cols-2 gap-3">
          {[
            ['/online-chess-classes-for-kids', 'Online chess classes for kids', '1-on-1 live coaching'],
            ['/learn', 'Free chess course', 'Step-by-step lessons'],
            ['/play-zone/puzzles', 'Chess puzzles', 'New puzzles every day'],
            ['/play-zone/basics', 'How the chess pieces move', 'Interactive basics'],
          ].map(([href, label, sub]) => (
            <li key={href}><Link to={href} className="block p-4 rounded-xl bg-slate-900/70 border border-slate-700 hover:border-brand-accent"><span className="font-bold text-white">{label}</span><span className="block text-sm text-slate-400">{sub}</span></Link></li>
          ))}
        </ul>

        <h2 className="mt-16 text-xl font-black">More from the blog</h2>
        <ul className="mt-4 space-y-3">
          {others.map((o) => (
            <li key={o.slug}><Link to={`/blog/${o.slug}`} className="text-brand-accent hover:underline font-bold">{o.title}</Link></li>
          ))}
        </ul>
      </article>
    </div>
  );
}
