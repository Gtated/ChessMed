import React, { useEffect, useState } from 'react';
import { AlertTriangle, Loader2 } from 'lucide-react';
import { auth } from '../lib/firebase';
import { haptics } from '../lib/haptics';
import { BottomSheet } from './gameUi';

/**
 * In-app account deletion (required by Google Play). Same steps as the website's /delete-account page:
 * type DELETE, POST /api/account/delete with a fresh ID token (runtime.ts sends /api to chessmed.com); onDeleted signs out.
 */
const SUPPORT_EMAIL = 'hello@chessmed.com';

export default function DeleteAccountSheet({ open, onClose, onDeleted }: { open: boolean; onClose: () => void; onDeleted: () => Promise<void> | void }) {
  const [confirmText, setConfirmText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => { if (open) { setConfirmText(''); setError(null); setBusy(false); } }, [open]);

  const ready = confirmText.trim().toUpperCase() === 'DELETE';

  const remove = async () => {
    const current = auth.currentUser;
    if (!current || !ready || busy) return;
    haptics.heavy();
    setBusy(true);
    setError(null);
    try {
      const token = await current.getIdToken(true);
      const res = await fetch('/api/account/delete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
        body: '{}',
      });
      const data: any = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Could not delete the account. Please contact ' + SUPPORT_EMAIL + '.');
      haptics.success();
      await onDeleted();
    } catch (e: any) {
      haptics.error();
      const msg = String(e?.message || '');
      setError(/failed to fetch|network/i.test(msg) ? 'No internet connection. Check your Wi-Fi or mobile data and try again.' : msg);
    } finally {
      setBusy(false);
    }
  };

  return (
    <BottomSheet open={open} onClose={busy ? undefined : onClose}>
      <div className="flex items-center gap-3">
        <span className="w-11 h-11 rounded-2xl bg-rose-500/15 flex items-center justify-center text-rose-400"><AlertTriangle className="w-6 h-6" /></span>
        <h2 className="text-lg font-bold text-white">Delete your account?</h2>
      </div>
      <ul className="mt-4 space-y-1.5 text-sm text-slate-300 list-disc pl-5">
        <li>Your login and profile (username, name, email, age, country) and verified phone number.</li>
        <li>Your XP, streaks, puzzle and quiz history, games and leaderboard entries.</li>
      </ul>
      <p className="mt-3 text-sm text-slate-400">
        This cannot be undone and any unused XP is lost. Records of payments, orders and prize deliveries may be kept for legal reasons.
      </p>
      <p className="mt-4 text-sm text-slate-300">Type <b className="text-white">DELETE</b> to confirm.</p>
      <input
        value={confirmText}
        onChange={(e) => setConfirmText(e.target.value)}
        placeholder="DELETE"
        autoCapitalize="characters"
        autoCorrect="off"
        spellCheck={false}
        disabled={busy}
        className="mt-2 w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-white font-semibold placeholder-slate-600 focus:border-rose-500/60 focus:outline-none"
      />
      {error && <p className="mt-3 text-sm font-semibold text-rose-300" role="alert">{error}</p>}
      <button
        onClick={remove}
        disabled={!ready || busy}
        className="native-press mt-4 w-full h-12 rounded-xl bg-rose-600 text-white font-bold flex items-center justify-center gap-2 disabled:opacity-40"
      >
        {busy ? <><Loader2 className="w-4 h-4 animate-spin" /> Deleting…</> : 'Permanently delete my account'}
      </button>
      <button onClick={onClose} disabled={busy} className="native-press mt-2 w-full h-12 rounded-xl text-slate-300 font-semibold disabled:opacity-40">
        Cancel
      </button>
    </BottomSheet>
  );
}
