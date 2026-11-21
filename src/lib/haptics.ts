import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';
import { isNativePlatform } from './devicePlatform';

/**
 * Native Haptic Feedback bridge for ChessMed.
 * Provides tactile physical sensations for piece moves, correct/incorrect solves,
 * and button interactions on native Android (Capacitor) and supported mobile browsers.
 */
/** App-only setting (Profile > Vibration). The website ignores it, so its behaviour is unchanged. */
export const HAPTICS_OFF_KEY = 'chessmed_haptics_off';
function appHapticsOff(): boolean {
  if (!isNativePlatform()) return false;
  try { return localStorage.getItem(HAPTICS_OFF_KEY) === '1'; } catch { return false; }
}

class HapticFeedbackService {
  private hasVibrateSupport = typeof window !== 'undefined' && 'vibrate' in navigator;

  /** Subtle tap feedback for picking up pieces or tapping controls */
  public async light(): Promise<void> {
    if (appHapticsOff()) return;
    try {
      if (isNativePlatform()) {
        await Haptics.impact({ style: ImpactStyle.Light });
      } else if (this.hasVibrateSupport) {
        navigator.vibrate(10);
      }
    } catch {
      // Graceful fallback if device/browser rejects
    }
  }

  /** Satisfying solid thump when placing or capturing a chess piece */
  public async medium(): Promise<void> {
    if (appHapticsOff()) return;
    try {
      if (isNativePlatform()) {
        await Haptics.impact({ style: ImpactStyle.Medium });
      } else if (this.hasVibrateSupport) {
        navigator.vibrate(25);
      }
    } catch {
      // Graceful fallback
    }
  }

  /** Heavy impact for checkmate or major board alerts */
  public async heavy(): Promise<void> {
    if (appHapticsOff()) return;
    try {
      if (isNativePlatform()) {
        await Haptics.impact({ style: ImpactStyle.Heavy });
      } else if (this.hasVibrateSupport) {
        navigator.vibrate(40);
      }
    } catch {
      // Graceful fallback
    }
  }

  /** Crisp double-tap celebration pulse for correct moves, puzzle clears, and XP rewards */
  public async success(): Promise<void> {
    if (appHapticsOff()) return;
    try {
      if (isNativePlatform()) {
        await Haptics.notification({ type: NotificationType.Success });
      } else if (this.hasVibrateSupport) {
        navigator.vibrate([20, 60, 35]);
      }
    } catch {
      // Graceful fallback
    }
  }

  /** Double buzz warning for invalid or blunder moves */
  public async error(): Promise<void> {
    if (appHapticsOff()) return;
    try {
      if (isNativePlatform()) {
        await Haptics.notification({ type: NotificationType.Error });
      } else if (this.hasVibrateSupport) {
        navigator.vibrate([40, 50, 40]);
      }
    } catch {
      // Graceful fallback
    }
  }

  /** Micro-click for dropdown selection, tab change, or superstar pick */
  public async selection(): Promise<void> {
    if (appHapticsOff()) return;
    try {
      if (isNativePlatform()) {
        await Haptics.selectionStart();
        await Haptics.selectionChanged();
      } else if (this.hasVibrateSupport) {
        navigator.vibrate(8);
      }
    } catch {
      // Graceful fallback
    }
  }
}

export const haptics = new HapticFeedbackService();
