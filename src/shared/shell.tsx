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
  /** Page title of a main screen (app: a back arrow too when it is not a tab root). */
  ScreenHeader: React.ComponentType<{ title: string; subtitle?: string }>;
  /** A back arrow on its own. */
  BackButton: React.ComponentType;
  /** Returns "go back one screen" (app: or to the tab's root when opened directly). A hook. */
  useGoBack: () => () => void;
  /** Optional strip above the Learn path (app: the voice-pack download offer; website: voice language). */
  LearnBanner?: React.ComponentType<{ className?: string }>;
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

/*
 * Ready-made pieces for shared screens: each one draws the current shell's version, so a screen simply writes
 * <GameHeader .../> or <BottomSheet ...> and looks right in the app and on the website.
 */
export function GameHeader(p: ShellHeaderProps) { const H = useShell().Header; return <H {...p} />; }
export function ScreenHeader(p: { title: string; subtitle?: string }) { const H = useShell().ScreenHeader; return <H {...p} />; }
export function BackButton() { const B = useShell().BackButton; return <B />; }
export function BottomSheet(p: { open: boolean; onClose?: () => void; children: React.ReactNode }) {
  const S = useShell().BottomSheet; return <S {...p} />;
}
export function SignInCard(p: { game: string; blurb: string }) { const C = useShell().SignInCard; return <C {...p} />; }
export function LearnBanner(p: { className?: string }) { const B = useShell().LearnBanner; return B ? <B {...p} /> : null; }
/** "Go back" for the current shell (a hook: call it at the top of a component). */
export function useGoBack(): () => void { return useShell().useGoBack(); }
