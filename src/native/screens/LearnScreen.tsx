import React from 'react';
import { useNavigate } from 'react-router-dom';
import { BookOpen, HelpCircle, Brain, UserSearch, ChevronRight } from 'lucide-react';
import { haptics } from '../../lib/haptics';
import { ScreenHeader } from '../ui';

const ITEMS = [
  { to: '/learn/basics', icon: BookOpen, title: 'Chess basics', sub: 'Interactive lessons from the first move', tone: 'from-emerald-500/20' },
  { to: '/play-zone/quiz', icon: HelpCircle, title: 'Daily quiz', sub: 'A new question every day', tone: 'from-amber-500/20' },
  { to: '/play-zone/trivia', icon: Brain, title: 'Chess trivia', sub: 'Test your chess knowledge', tone: 'from-sky-500/20' },
  { to: '/play-zone/guess-player', icon: UserSearch, title: 'Guess the player', sub: 'Name the legend from the clues', tone: 'from-fuchsia-500/20' },
];

export default function LearnScreen() {
  const navigate = useNavigate();
  return (
    <div className="pb-6">
      <ScreenHeader title="Learn" subtitle="Study, practice and test yourself" />
      <ul className="px-4 space-y-3">
        {ITEMS.map(({ to, icon: Icon, title, sub, tone }) => (
          <li key={to}>
            <button
              onClick={() => { haptics.light(); navigate(to); }}
              className={`native-press w-full flex items-center gap-4 p-4 rounded-2xl border border-slate-800 bg-gradient-to-br ${tone} to-slate-900/80 text-left`}
            >
              <span className="w-12 h-12 rounded-xl bg-slate-950/60 flex items-center justify-center text-amber-400"><Icon className="w-6 h-6" /></span>
              <span className="flex-1 min-w-0">
                <span className="block font-semibold text-white">{title}</span>
                <span className="block text-sm text-slate-400">{sub}</span>
              </span>
              <ChevronRight className="w-5 h-5 text-slate-500" />
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
