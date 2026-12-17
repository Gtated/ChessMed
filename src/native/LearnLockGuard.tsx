import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { lockedMessageForUrl } from '../shared/learn/course';

/**
 * App-only route guard for Learn lessons: a lesson that is still locked (its level, course.ts levelUnlocked, or in
 * Level 2 the item before it, itemUnlocked) never opens, even from a deep link or an old notification. It goes to the
 * Learn path instead, which shows the "Finish Level 1 first!" / "Score 4 of 8 in ..." toast (the practice's own numbers) (passed as router state).
 * Used in NativeApp around the lesson screens (Lesson, Chess Basics, Arena); other URLs of those screens
 * (e.g. the Arena from the Play tab) are not lessons and open as before.
 */
export function withLearnLock<P extends object>(Screen: React.ComponentType<P>): React.ComponentType<P> {
  function Guarded(props: P) {
    const { pathname, search } = useLocation();
    const locked = lockedMessageForUrl(pathname, search);
    if (locked) return <Navigate to="/learn" replace state={{ learnToast: locked }} />;
    return <Screen {...props} />;
  }
  Guarded.displayName = `withLearnLock(${Screen.displayName || Screen.name || 'Screen'})`;
  return Guarded;
}
