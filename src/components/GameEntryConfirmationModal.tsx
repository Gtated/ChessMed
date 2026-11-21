import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Zap, 
  Coins, 
  AlertCircle, 
  CheckCircle2, 
  X, 
  Loader2, 
  Sparkles,
  ArrowRight,
  ShieldCheck
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { usePlayAuth } from '../context/PlayAuthContext';
import { deductUserEntryFee } from '../lib/chessFirebase';
import { isNativePlatform } from '../lib/devicePlatform';
import XpTopUpModal from './XpTopUpModal';

/** Android app only (never rendered on the website): replaces "Top Up XP" with a link to the free games. */
function NativeEarnXpButton({ onClose }: { onClose: () => void }) {
  const navigate = useNavigate();
  return (
    <button
      type="button"
      onClick={() => { onClose(); navigate('/play-zone'); }}
      className="w-full py-3 px-3 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-500 text-slate-950 text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5"
    >
      Earn XP in free games
    </button>
  );
}

export interface GameEntryFeeConfig {
  gameId: string;
  gameTitle: string;
  entryFee: number;
  icon?: string;
  description?: string;
  rewardsSummary?: string;
}

export const GAME_XP_FEES: Record<string, GameEntryFeeConfig> = {
  puzzles: {
    gameId: 'puzzles',
    gameTitle: 'Puzzle Arena',
    entryFee: 200,
    icon: '🧩',
    description: 'Solve unlimited tactical positions to climb the daily leaderboard.',
    rewardsSummary: '+80 XP Solve • -10 XP Mistake'
  },
  quiz: {
    gameId: 'quiz',
    gameTitle: 'Daily Chess Quiz',
    entryFee: 100,
    icon: '🎯',
    description: "Today's curated tactical, opening, and chess history challenge.",
    rewardsSummary: 'Win +150 XP on correct answer'
  },
  trivia: {
    gameId: 'trivia',
    gameTitle: 'Test Chess Lore',
    entryFee: 100,
    icon: '🏆',
    description: 'Multi-level fast-paced chess trivia challenge with combo streaks.',
    rewardsSummary: '+25 XP per correct answer • Streak multipliers'
  },
  'guess-player': {
    gameId: 'guess-player',
    gameTitle: 'Guess Superstar',
    entryFee: 150,
    icon: '🕵️',
    description: 'Decrypt famous Grandmasters hidden behind tactical clues and blur filters.',
    rewardsSummary: 'Up to +150 XP on 1st clue solve'
  },
  storm: {
    gameId: 'storm',
    gameTitle: 'Puzzle Storm',
    entryFee: 200,
    icon: '⚡',
    description: '3-minute high-octane tactical sprint against the clock with combo multipliers.',
    rewardsSummary: '+10 XP per puzzle solved • High score glory'
  },
  'coin-rush': {
    gameId: 'coin-rush',
    gameTitle: 'Knight Coin',
    entryFee: 100,
    icon: '♞',
    description: "Knight's Coin Rush maze action race dodging enemy pieces.",
    rewardsSummary: 'Up to 40 XP reward per stage cleared'
  }
};

interface GameEntryConfirmationModalProps {
  isOpen: boolean;
  onClose: () => void;
  config: GameEntryFeeConfig | null;
  onConfirm: () => void;
}

export default function GameEntryConfirmationModal({
  isOpen,
  onClose,
  config,
  onConfirm
}: GameEntryConfirmationModalProps) {
  const { user, userProfile, refreshProfile } = usePlayAuth();
  const [isDeducting, setIsDeducting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [showTopUpModal, setShowTopUpModal] = useState(false);

  if (!isOpen || !config) return null;

  const currentPoints = userProfile?.points || 0;
  const hasEnoughXp = currentPoints >= config.entryFee;
  const deficit = Math.max(0, config.entryFee - currentPoints);

  const handlePayAndEnter = async () => {
    if (!user || !userProfile) {
      // Allow proceeding if guest/unauthenticated or prompt sign-in
      onConfirm();
      return;
    }

    if (!hasEnoughXp) {
      setErrorMsg(`Insufficient XP! You need ${config.entryFee} XP to enter ${config.gameTitle}. (You have ${currentPoints} XP).`);
      return;
    }

    setIsDeducting(true);
    setErrorMsg(null);

    try {
      const result = await deductUserEntryFee(
        user.uid,
        userProfile,
        config.entryFee,
        config.gameTitle
      );

      if (!result.success) {
        setErrorMsg(`Failed to deduct ${config.entryFee} XP. You need ${config.entryFee} XP to enter.`);
        setIsDeducting(false);
        return;
      }

      if (refreshProfile) {
        await refreshProfile().catch(() => {});
      }

      setIsDeducting(false);
      onConfirm();
    } catch (err: any) {
      console.error("Entry fee deduction failed:", err);
      setErrorMsg("An unexpected error occurred while paying entry fee. Please try again.");
      setIsDeducting(false);
    }
  };

  return (
    <>
      <AnimatePresence>
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md">
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 15 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 15 }}
            transition={{ duration: 0.2 }}
            className="w-full max-w-md bg-gradient-to-b from-slate-900 to-slate-950 border border-slate-800 rounded-3xl p-6 sm:p-7 shadow-2xl relative overflow-hidden text-white"
          >
            {/* Ambient background glow */}
            <div className="absolute top-0 right-0 w-44 h-44 bg-amber-500/10 rounded-full blur-3xl pointer-events-none" />
            <div className="absolute bottom-0 left-0 w-44 h-44 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />

            {/* Close button */}
            <button
              onClick={onClose}
              disabled={isDeducting}
              className="absolute top-4 right-4 p-2 text-slate-400 hover:text-white rounded-full hover:bg-slate-800 transition-colors cursor-pointer disabled:opacity-50"
              aria-label="Close"
            >
              <X className="w-5 h-5" />
            </button>

            {/* Header Icon & Title */}
            <div className="flex items-center gap-3.5 mb-4">
              <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-amber-500/20 via-yellow-500/15 to-amber-500/10 border border-amber-500/30 flex items-center justify-center text-3xl shadow-lg shadow-amber-500/10 shrink-0">
                {config.icon || '⚡'}
              </div>
              <div>
                <span className="text-[10px] font-black uppercase tracking-widest text-amber-400 bg-amber-500/10 border border-amber-500/25 px-2.5 py-0.5 rounded-full inline-block mb-1">
                  GAME ENTRY PASS
                </span>
                <h3 className="text-xl sm:text-2xl font-display font-black uppercase italic tracking-tight text-white leading-tight">
                  {config.gameTitle}
                </h3>
              </div>
            </div>

            {/* Main Prompt: "Do you want to pay this much XP Fee?" */}
            <div className="p-4 sm:p-5 rounded-2xl bg-slate-950/70 border border-slate-800/90 mb-5 space-y-3">
              <p className="text-xs text-slate-300 font-medium leading-relaxed">
                {config.description}
              </p>

              <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/25 flex items-center justify-between">
                <span className="text-xs font-bold text-slate-300">
                  Required Entry Fee:
                </span>
                <span className="text-lg font-black text-amber-400 flex items-center gap-1.5 font-display tracking-wide">
                  <Zap className="w-4 h-4 fill-current text-amber-400" />
                  {config.entryFee} XP
                </span>
              </div>

              {config.rewardsSummary && (
                <div className="text-[11px] text-emerald-400/90 font-bold flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 shrink-0" />
                  <span>{config.rewardsSummary}</span>
                </div>
              )}
            </div>

            {/* User Current Balance Status */}
            <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-slate-900/60 border border-slate-800 text-xs mb-5">
              <span className="text-slate-400 font-bold flex items-center gap-1.5">
                <Coins className="w-3.5 h-3.5 text-amber-400" /> Your Current Balance:
              </span>
              <span className={`font-black ${hasEnoughXp ? 'text-emerald-400' : 'text-rose-400'}`}>
                {currentPoints} XP
              </span>
            </div>

            {/* Error Message if any */}
            {errorMsg && (
              <div className="mb-5 p-3 rounded-xl bg-rose-500/10 border border-rose-500/25 text-rose-300 text-xs font-semibold flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                <div className="flex-1">
                  {errorMsg}
                </div>
              </div>
            )}

            {/* Prompt Question */}
            <div className="text-center mb-5">
              <p className="text-sm sm:text-base font-black text-white">
                Do you want to pay <span className="text-amber-400 font-display italic">{config.entryFee} XP</span> to enter?
              </p>
            </div>

            {/* Yes / No Action Buttons */}
            {hasEnoughXp ? (
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={onClose}
                  disabled={isDeducting}
                  className="w-full py-3 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white text-xs font-black uppercase tracking-wider transition-all cursor-pointer border border-slate-700 disabled:opacity-50"
                >
                  No, Cancel
                </button>
                <button
                  type="button"
                  onClick={handlePayAndEnter}
                  disabled={isDeducting}
                  className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-emerald-500 via-green-500 to-emerald-600 hover:brightness-110 text-slate-950 text-xs font-black uppercase tracking-wider transition-all cursor-pointer shadow-lg shadow-emerald-500/20 flex items-center justify-center gap-2 disabled:opacity-60"
                >
                  {isDeducting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Deducting...
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="w-4 h-4" />
                      Yes, Pay {config.entryFee} XP
                    </>
                  )}
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-center">
                  <p className="text-xs text-rose-300 font-medium">
                    You need <strong className="text-rose-400">{deficit} more XP</strong> to enter this game.
                  </p>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={onClose}
                    className="w-full py-3 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-black uppercase tracking-wider transition-all cursor-pointer border border-slate-700"
                  >
                    No, Go Back
                  </button>
                  {isNativePlatform() ? (
                    // Android app: buying XP is not offered (XpTopUpModal renders nothing there), so point to free games.
                    <NativeEarnXpButton onClose={onClose} />
                  ) : (
                  <button
                    type="button"
                    onClick={() => setShowTopUpModal(true)}
                    className="w-full py-3 px-3 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-500 text-slate-950 text-xs font-black uppercase tracking-wider hover:brightness-110 transition-all cursor-pointer shadow-lg shadow-amber-500/20 flex items-center justify-center gap-1.5"
                  >
                    <Zap className="w-3.5 h-3.5 fill-current" /> Top Up XP
                  </button>
                  )}
                </div>
              </div>
            )}

            {/* Safe & Fair Play note */}
            <div className="mt-4 pt-3 border-t border-slate-800/60 flex items-center justify-center gap-1.5 text-[10px] text-slate-500 font-bold uppercase tracking-wider">
              <ShieldCheck className="w-3 h-3 text-emerald-400" />
              <span>Official Fair Play & Anti-Abuse Protected</span>
            </div>
          </motion.div>
        </div>
      </AnimatePresence>

      {/* Embedded XP Top-Up Modal if user runs low on XP */}
      <XpTopUpModal
        isOpen={showTopUpModal}
        onClose={() => setShowTopUpModal(false)}
        user={user}
        userProfile={userProfile}
        refreshProfile={refreshProfile}
        requiredXp={config.entryFee}
        gameTitle={config.gameTitle}
      />
    </>
  );
}
