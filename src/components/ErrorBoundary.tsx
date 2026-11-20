import React, { Component, ErrorInfo, ReactNode } from 'react';
import { AlertTriangle, RotateCcw, Trash2 } from 'lucide-react';

interface Props {
  children: ReactNode;
  fallbackTitle?: string;
}

interface State {
  hasError: boolean;
  error: Error | null;
  errorInfo: ErrorInfo | null;
}

export default class ErrorBoundary extends React.Component<Props, State> {
  declare props: Readonly<Props>;
  declare state: Readonly<State>;

  constructor(props: Props) {
    super(props);
    this.state = {
      hasError: false,
      error: null,
      errorInfo: null
    };
  }

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error, errorInfo: null };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('ErrorBoundary caught an error:', error, errorInfo);
    (this as any).setState({ errorInfo });
  }

  private handleReload = () => {
    window.location.reload();
  };

  private handleClearCacheAndReset = () => {
    try {
      localStorage.removeItem('chessmed_cached_admin_tournament-registrations');
      localStorage.removeItem('chessmed_cached_admin_leads');
      localStorage.removeItem('chessmed_admin_unlocked');
      sessionStorage.removeItem('chessmed_admin_unlocked');
    } catch (e) {
      console.error('Error clearing cache:', e);
    }
    window.location.reload();
  };

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-[70vh] flex items-center justify-center p-6 text-white">
          <div className="glass-card max-w-lg w-full p-8 rounded-3xl border border-red-500/20 text-center space-y-6 shadow-2xl bg-slate-900/90">
            <div className="w-16 h-16 bg-red-500/10 border border-red-500/30 text-red-400 rounded-2xl flex items-center justify-center mx-auto">
              <AlertTriangle className="w-8 h-8" />
            </div>

            <div>
              <h2 className="text-2xl font-display font-black text-white uppercase italic tracking-tight">
                {this.props.fallbackTitle || 'Portal Display Notice'}
              </h2>
              <p className="text-slate-400 text-xs mt-2 leading-relaxed">
                The dashboard encountered a temporary loading error. Your records and registrations in Firebase remain completely safe.
              </p>
            </div>

            {this.state.error && (
              <div className="bg-slate-950/80 border border-white/5 rounded-xl p-3 text-left font-mono text-[11px] text-red-300 max-h-32 overflow-y-auto">
                {this.state.error.message || String(this.state.error)}
              </div>
            )}

            <div className="flex flex-col sm:flex-row gap-3 pt-2">
              <button
                type="button"
                onClick={this.handleReload}
                className="flex-1 py-3 bg-brand-accent hover:bg-brand-accent/90 text-slate-950 rounded-xl font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition-all cursor-pointer shadow-lg shadow-brand-accent/20"
              >
                <RotateCcw className="w-4 h-4" /> Reload Portal
              </button>

              <button
                type="button"
                onClick={this.handleClearCacheAndReset}
                className="flex-1 py-3 bg-white/5 hover:bg-white/10 text-slate-300 hover:text-white rounded-xl font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition-all border border-white/10 cursor-pointer"
              >
                <Trash2 className="w-4 h-4 text-amber-400" /> Clear Cache & Re-login
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
