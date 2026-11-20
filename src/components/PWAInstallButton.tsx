import React, { useState } from 'react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { Smartphone, Download, CheckCircle2, X, ExternalLink, Sparkles, ShieldCheck } from 'lucide-react';

interface PWAInstallButtonProps {
  variant?: 'header' | 'banner' | 'card' | 'floating';
  className?: string;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ variant = 'header', className = '' }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);
  const [showPlayStoreInfo, setShowPlayStoreInfo] = useState(false);

  // If already running inside standalone app, show a verified badge or nothing
  if (isInstalled) {
    if (variant === 'banner') {
      return (
        <div className="flex items-center gap-2 bg-emerald-500/10 border border-emerald-500/30 px-3 py-1.5 rounded-xl text-emerald-400 text-xs font-semibold">
          <CheckCircle2 className="w-4 h-4" /> Installed App Active
        </div>
      );
    }
    return null;
  }

  const handleInstallClick = async () => {
    if (isInstallable) {
      await install();
    } else if (isIOS) {
      setShowIOSGuide(true);
    } else {
      setShowPlayStoreInfo(true);
    }
  };

  return (
    <>
      {variant === 'header' && (
        <button
          onClick={handleInstallClick}
          className={`flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
            isInstallable
              ? 'bg-gradient-to-r from-green-500 to-emerald-600 hover:from-green-400 hover:to-emerald-500 text-slate-950 shadow-md shadow-green-500/20 animate-pulse'
              : 'bg-slate-900/90 border border-slate-700/80 hover:border-green-500/50 text-slate-300 hover:text-white'
          } ${className}`}
          title="Install ChessMed App on your device / Android"
        >
          <Smartphone className="w-3.5 h-3.5" />
          <span>{isInstallable ? 'Install App' : 'Get Mobile App'}</span>
        </button>
      )}

      {variant === 'banner' && (
        <div className={`p-4 rounded-2xl bg-gradient-to-r from-slate-900 via-emerald-950/20 to-slate-900 border border-emerald-500/30 flex flex-col sm:flex-row items-center justify-between gap-4 shadow-lg ${className}`}>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-green-500/20 border border-green-500/40 flex items-center justify-center text-green-400 shrink-0">
              <Smartphone className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-white font-bold text-sm">Play ChessMed on Android & iOS</span>
                <span className="bg-green-500/20 text-green-400 text-[10px] font-black uppercase px-2 py-0.5 rounded-full border border-green-500/30">
                  Instant Load
                </span>
              </div>
              <p className="text-slate-400 text-xs mt-0.5">
                Install as a full native-feel app on your phone. Play quizzes, join arenas, and manage your XP anywhere!
              </p>
            </div>
          </div>
          <button
            onClick={handleInstallClick}
            className="shrink-0 bg-green-500 hover:bg-green-400 text-slate-950 font-black text-xs uppercase tracking-wider px-5 py-2.5 rounded-xl shadow-md shadow-green-500/20 transition-all flex items-center gap-2 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            {isInstallable ? 'Install Now' : 'Add to Phone'}
          </button>
        </div>
      )}

      {/* iOS Installation Guide Modal */}
      {showIOSGuide && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="w-full max-w-sm rounded-3xl bg-slate-900 border border-slate-800 p-6 shadow-2xl relative text-left">
            <button
              onClick={() => setShowIOSGuide(false)}
              className="absolute top-4 right-4 p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition"
            >
              <X className="w-5 h-5" />
            </button>
            <div className="w-12 h-12 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-400 flex items-center justify-center mb-4">
              <Smartphone className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-black text-white uppercase tracking-tight">
              Install ChessMed on iPhone / iPad
            </h3>
            <p className="text-slate-350 text-xs mt-2 leading-relaxed">
              Safari supports 1-tap installation directly to your iOS Home Screen:
            </p>
            <div className="mt-4 space-y-3 bg-slate-950/80 p-4 rounded-2xl border border-slate-800/80 text-xs text-slate-300">
              <div className="flex items-start gap-2.5">
                <span className="w-5 h-5 rounded-full bg-green-500/20 text-green-400 font-bold flex items-center justify-center shrink-0 text-[11px]">
                  1
                </span>
                <span>Tap the <strong>Share button</strong> (square with up arrow) in Safari bottom bar.</span>
              </div>
              <div className="flex items-start gap-2.5">
                <span className="w-5 h-5 rounded-full bg-green-500/20 text-green-400 font-bold flex items-center justify-center shrink-0 text-[11px]">
                  2
                </span>
                <span>Scroll down and tap <strong>"Add to Home Screen"</strong>.</span>
              </div>
              <div className="flex items-start gap-2.5">
                <span className="w-5 h-5 rounded-full bg-green-500/20 text-green-400 font-bold flex items-center justify-center shrink-0 text-[11px]">
                  3
                </span>
                <span>Tap <strong>Add</strong> at top-right. ChessMed will open fullscreen!</span>
              </div>
            </div>
            <button
              onClick={() => setShowIOSGuide(false)}
              className="mt-5 w-full rounded-xl bg-slate-800 hover:bg-slate-700 py-3 text-xs font-black uppercase tracking-wider text-white transition"
            >
              Close
            </button>
          </div>
        </div>
      )}

      {/* Play Store & Install Guide Modal */}
      {showPlayStoreInfo && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-3xl bg-slate-900 border border-slate-800 p-6 shadow-2xl relative text-left">
            <button
              onClick={() => setShowPlayStoreInfo(false)}
              className="absolute top-4 right-4 p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition"
            >
              <X className="w-5 h-5" />
            </button>
            <div className="w-12 h-12 rounded-2xl bg-green-500/10 border border-green-500/30 text-green-400 flex items-center justify-center mb-4">
              <Sparkles className="w-6 h-6" />
            </div>
            <h3 className="text-xl font-black text-white uppercase tracking-tight">
              Android App & Play Store
            </h3>
            <p className="text-slate-350 text-xs mt-2 leading-relaxed">
              ChessMed is built with full <strong>PWA & Trusted Web Activity (TWA)</strong> compliance:
            </p>
            <div className="mt-4 space-y-3 bg-slate-950/80 p-4 rounded-2xl border border-slate-800/80 text-xs text-slate-300">
              <div className="flex items-start gap-2">
                <ShieldCheck className="w-4 h-4 text-green-400 shrink-0 mt-0.5" />
                <span><strong>Instant Mobile Install:</strong> Tap the browser menu (⋮) on Android and choose <strong>"Install app"</strong> or <strong>"Add to Home screen"</strong>.</span>
              </div>
              <div className="flex items-start gap-2">
                <ShieldCheck className="w-4 h-4 text-green-400 shrink-0 mt-0.5" />
                <span><strong>Google Play Store Ready:</strong> Packaging takes less than 2 minutes with Bubblewrap / TWA.</span>
              </div>
              <div className="flex items-start gap-2">
                <ShieldCheck className="w-4 h-4 text-green-400 shrink-0 mt-0.5" />
                <span><strong>Over-The-Air AI Studio Updates:</strong> Any modifications you make in AI Studio update live in the Play Store app immediately without re-uploading an APK!</span>
              </div>
            </div>
            <button
              onClick={() => setShowPlayStoreInfo(false)}
              className="mt-5 w-full rounded-xl bg-green-500 hover:bg-green-400 py-3 text-xs font-black uppercase tracking-wider text-slate-950 transition"
            >
              Got It!
            </button>
          </div>
        </div>
      )}
    </>
  );
};
