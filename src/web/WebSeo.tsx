/**
 * Website-only: page title, description, canonical and robots for the app features (rendered by WebScreens).
 * Pages that existed before keep their old titles and descriptions (from the old website pages); private pages
 * (My home, profile, a running game) are noindex. Keep in step with PAGE_META / NOINDEX_PATHS in server.ts, which
 * puts the same tags in the HTML that crawlers get first.
 */
import React from 'react';
import { useLocation } from 'react-router-dom';
import { SEO } from '../components/SEO';
import { COURSE } from '../shared/learn/course';

interface Meta { title: string; description: string; keywords?: string; canonical?: string; noindex?: boolean }

const PAGES: Record<string, Meta> = {
  '/learn': {
    title: 'Learn Chess Step by Step | Free Course for Kids | ChessMed',
    description: 'A free chess course for kids and beginners: 7 levels from the pieces to checkmate, forks, pins and skewers, with story films, talking animal teachers in English and Hindi, practice puzzles and level certificates.',
    keywords: 'learn chess for kids, free chess course, chess lessons for beginners, how to play chess, chess in hindi',
  },
  '/play-zone/basics': {
    title: 'Chess Basics: How the Pieces Move | ChessMed',
    description: 'Learn how every chess piece moves with short, friendly lessons: Rook, Bishop, Queen, King, Knight, Pawn and capturing. Free for kids and beginners.',
    keywords: 'how chess pieces move, chess basics for kids, learn chess pieces',
  },
  '/play-zone': {
    title: 'Chess Play Zone | Daily Tactical Quiz, Trivia & Global Leaderboard',
    description: 'Test your chess tactics with daily puzzles, chess player guessing games, interactive trivia, and climb the international ChessMed global leaderboard.',
    keywords: 'daily chess puzzle, online chess quiz, guess the chess player, chess trivia game, chess leaderboard, free chess tactics trainer',
  },
  '/play-zone/arena': {
    title: 'Play Chess Against Animal Bots | Free | ChessMed',
    description: 'Play real chess online for free against five friendly animal bots, from Bunny to Lion. Beat each one to earn its badge and unlock the next.',
    keywords: 'play chess against computer, chess bots for kids, free online chess game',
  },
  '/play': { title: 'Play Chess Against Animal Bots | Free | ChessMed', description: 'Play real chess online for free against five friendly animal bots, from Bunny to Lion.', canonical: '/play-zone/arena' },
  '/play-zone/puzzles': { title: 'Tactical Chess Puzzles | ChessMed', description: 'Solve tactical chess puzzles with interactive hints, resets, and unlimited practice.' },
  '/play-zone/tactics': { title: 'Tactical Chess Puzzles | ChessMed', description: 'Solve tactical chess puzzles with interactive hints, resets, and unlimited practice.', canonical: '/play-zone/puzzles' },
  '/play-zone/storm': {
    title: 'Puzzle Storm — Fast-Paced Chess Tactical Sprint | ChessMed',
    description: 'Solve as many tactical chess puzzles as you can in 3 minutes! Beat your high score, build combos, and climb the ChessMed Arena leaderboards.',
    keywords: 'puzzle storm, chess storm, tactical chess sprint, lichess puzzle storm, chess tactics speedrun',
  },
  '/storm': {
    title: 'Puzzle Storm — Fast-Paced Chess Tactical Sprint | ChessMed',
    description: 'Solve as many tactical chess puzzles as you can in 3 minutes! Beat your high score, build combos, and climb the ChessMed Arena leaderboards.',
    canonical: '/play-zone/storm',
  },
  '/play-zone/quiz': {
    // Was "Earn XP & Medals": no medals any more (virtual rewards only), so "Badges".
    title: 'Daily Tactical Chess Quiz | Earn XP & Badges | ChessMed',
    description: "Challenge yourself with today's daily chess quiz. Solve interactive openings, history, and tactics questions to earn XP and level up your chess ranking.",
    keywords: 'daily chess quiz, chess quiz today, test chess knowledge, chess tactics test online',
  },
  '/play-zone/trivia': { title: 'Chess Trivia Game | Free | ChessMed', description: 'Answer fun chess trivia questions about players, history and rules, and earn XP for every right answer. Free to play.' },
  '/play-zone/guess-player': { title: 'Guess the Chess Player | Free Game | ChessMed', description: 'Can you name the chess legend from the clues? A free guessing game about famous chess players. Earn XP for every right guess.' },
  '/play-zone/coin-rush': { title: 'Knight Coin Rush | Chess Knight Puzzle Game | ChessMed', description: 'Leap the knight through mazes, grab every coin and reach the castle gate. A free game that teaches how the knight moves.' },
  '/play-zone/square-sprint': { title: 'Square Sprint | Learn the Chessboard Squares | ChessMed', description: 'Learn the names of the chessboard squares: tap the square the Eagle calls out before time runs out. Free to play.' },
  '/play-zone/leaderboard': {
    title: 'ChessMed XP Leaderboards | Global & Daily Challenge',
    description: 'Check your live XP rankings on ChessMed. Compete in Global and Daily Challenge leaderboards to rank among all registered chess players and earn the Daily Champion badge.',
    keywords: 'chess leaderboard, global chess rank, daily challenge xp, chess titles, daily champion, registered users xp',
  },
  '/play-zone/leaderboard/hall-of-fame': { title: 'Hall of Fame | Titled Players | ChessMed', description: 'The ChessMed players who earned titles like CM, FM, IM, GM and Super GM by earning XP.' },
  '/rewards': {
    title: 'XP Titles | ChessMed PlayZone',
    description: 'Earn XP by solving puzzles and playing chess. Titles like CM, FM, IM, GM and Super GM unlock when your XP reaches them and show before your name.',
  },
};

const PRIVATE = /^\/(home|me|more)(\/|$)|^\/(play|play-zone\/play)\/[^/]+$/;

export function metaForPath(pathname: string): Meta {
  if (PAGES[pathname]) return PAGES[pathname];
  if (PRIVATE.test(pathname)) return { title: 'ChessMed', description: 'Your ChessMed progress.', noindex: true };
  if (pathname.startsWith('/tournament/')) return { title: 'Online Chess Tournament | ChessMed', description: 'Join this ChessMed tournament and play live games in your browser.', noindex: true };
  const m = /^\/learn\/([^/]+)$/.exec(pathname);
  if (m) {
    for (const level of COURSE) {
      const lesson = level.lessons.find((l) => l.id === m[1]);
      if (lesson) {
        return {
          title: `${lesson.title} | ${level.title} Chess Lesson | ChessMed`,
          description: `Free chess lesson for kids: ${lesson.title} (${lesson.description}). Part of ${level.title} "${level.name}" of the ChessMed Learn course.`,
        };
      }
    }
  }
  return { title: 'ChessMed', description: 'Learn and play chess on ChessMed.' };
}

export default function WebSeo() {
  const { pathname } = useLocation();
  const meta = metaForPath(pathname.replace(/\/+$/, '') || '/');
  return <SEO title={meta.title} description={meta.description} keywords={meta.keywords} canonical={meta.canonical ?? pathname} noindex={meta.noindex} />;
}
