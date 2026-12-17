/**
 * Screen "shell": the parts of a screen that look different in the app and on the website (top bar, slide-up sheet,
 * sign-in card, loading skeleton). Shared screens take them from useShell() instead of importing the app's components,
 * so the same screen logic can run in the app (dark look, back arrow; src/native/appShell.tsx) and on the website
 * (the site's own header and style; the website shell, Phase 2).
 */
import React, { createContext, useContext } from 'react';

export interface ShellHeaderProps {
  title: string;
  subtitle?: string;
  right?: React.ReactNode;
  /** The screen's spoken intro ids: a "Hear it again" button + the animal mute button. */
  guide?: string[];
}

export interface ShellParts {
  kind: 'app' | 'web';
  /** A screen's top bar (title, back, extra buttons on the right). */
  Header: React.ComponentType<ShellHeaderProps>;
  /** Slide-up panel / dialog. */
  BottomSheet: React.ComponentType<{ open: boolean; onClose?: () => void; children: React.ReactNode }>;
  /** Shown instead of a game when nobody is signed in. */
  SignInCard: React.ComponentType<{ game: string; blurb: string }>;
  /** Grey placeholder while something loads. */
  Skeleton: React.ComponentType<{ className?: string }>;
}

const ShellContext = createContext<ShellParts | null>(null);

export function ShellProvider({ shell, children }: { shell: ShellParts; children: React.ReactNode }) {
  return <ShellContext.Provider value={shell}>{children}</ShellContext.Provider>;
}

/** The shell of the app or the website this screen is shown in. */
export function useShell(): ShellParts {
  const s = useContext(ShellContext);
  if (!s) throw new Error('useShell: wrap the screen in <ShellProvider> (app: NativeApp, website: the site layout)');
  return s;
}
