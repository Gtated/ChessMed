/**
 * App-only: the app's shell parts for shared screens (src/shared/shell.tsx). They are the app's existing components,
 * so a shared screen looks exactly like the app's own screens.
 */
import type { ShellParts } from '../shared/shell';
import { BottomSheet, GameHeader, SignInCard } from './gameUi';
import { BackButton, ScreenHeader, Skeleton, useGoBack } from './ui';
import { VoicePackBanner } from './VoicePackUI';

export const appShell: ShellParts = {
  kind: 'app',
  Header: GameHeader,
  BottomSheet,
  SignInCard,
  Skeleton,
  ScreenHeader,
  BackButton,
  useGoBack,
  LearnBanner: VoicePackBanner,
};
