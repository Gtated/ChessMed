/**
 * App-only: the app's shell parts for shared screens (src/shared/shell.tsx). They are the app's existing components,
 * so a shared screen looks exactly like the app's own screens.
 */
import type { ShellParts } from '../shared/shell';
import { BottomSheet, GameHeader, SignInCard } from './gameUi';
import { Skeleton } from './ui';

export const appShell: ShellParts = {
  kind: 'app',
  Header: GameHeader,
  BottomSheet,
  SignInCard,
  Skeleton,
};
