import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AlertCircle, CheckCircle2, Eye, Loader2, Search, Share2 } from 'lucide-react';
import { verifyCertificate } from '../../lib/certificateService';
import { haptics } from '../../lib/haptics';
import { AppCert, fromIssued } from '../progress/appCert';
import { BottomSheet, GameHeader } from '../shell';
import { drawTournamentCertificate, shareTournamentCertificate } from '../progress/certificateShare';
import { Skeleton } from '../ui/basics';

/** App version of /play-zone/verify. Same lookup (verifyCertificate); works without signing in. */
export default function VerifyScreen() {
  const [params] = useSearchParams();
  const [id, setId] = useState('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<AppCert | null>(null);
  const [error, setError] = useState<string | null>(null);
  // The certificate is drawn and shown in the app (it used to open the website in the browser).
  const [viewing, setViewing] = useState(false);
  const [image, setImage] = useState<string | null>(null);
  useEffect(() => {
    if (!viewing || !result) { setImage(null); return; }
    const t = window.setTimeout(() => { try { setImage(drawTournamentCertificate(result)); } catch (e) { console.warn('Certificate draw:', e); } }, 30);
    return () => window.clearTimeout(t);
  }, [viewing, result]);

  const check = async (raw: string) => {
    const target = raw.trim();
    if (!target) return;
    (document.activeElement as HTMLElement | null)?.blur(); // close the keyboard so the result is visible
    setBusy(true);
    setResult(null);
    setViewing(false);
    setError(null);
    try {
      const cert = await verifyCertificate(target);
      if (cert) { setResult(fromIssued(cert)); haptics.success(); }
      else if (!navigator.onLine) setError('You are offline. Connect to the internet and try again.');
      else { setError('No ChessMed certificate has this ID. Check the letters and numbers and try again.'); haptics.error(); }
    } catch {
      setError('Could not reach ChessMed. Check your internet and try again.');
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    const q = params.get('id');
    if (q) { setId(q); check(q); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params]);

  return (
    <div className="pb-10">
      <GameHeader title="Verify a certificate" subtitle="Check that a ChessMed certificate is genuine" />

      <form onSubmit={(e) => { e.preventDefault(); haptics.light(); check(id); }} className="mx-4 rounded-2xl bg-slate-900/80 border border-slate-800 p-4">
        <label htmlFor="cert-id" className="block mb-1.5 text-sm font-medium text-slate-300">Certificate ID</label>
        <div className="relative">
          <Search className="w-5 h-5 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            id="cert-id"
            value={id}
            onChange={(e) => setId(e.target.value.toUpperCase())}
            placeholder="CM-2026-62843"
            autoCapitalize="characters"
            autoCorrect="off"
            spellCheck={false}
            className="w-full rounded-xl bg-slate-950 border border-slate-700 pl-11 pr-3.5 py-3 text-base font-mono text-white placeholder:text-slate-600 focus:outline-none focus:border-green-500"
          />
        </div>
        <button type="submit" disabled={busy || !id.trim()} className="native-press mt-3 w-full py-3.5 rounded-xl bg-green-500 text-slate-950 font-bold flex items-center justify-center gap-2 disabled:opacity-50">
          {busy ? <><Loader2 className="w-4 h-4 animate-spin" /> Checking…</> : 'Verify'}
        </button>
        <p className="mt-2 text-xs text-slate-500">The ID is printed at the bottom of every ChessMed certificate.</p>
      </form>

      {result && (
        <section className="mx-4 mt-4 rounded-2xl border border-emerald-500/30 bg-emerald-500/5 p-4" aria-live="polite">
          <p className="flex items-center gap-2 text-emerald-300 font-bold"><CheckCircle2 className="w-5 h-5" /> Genuine certificate</p>
          <p className="mt-3 text-xs text-slate-500">Awarded to</p>
          <p className="text-xl font-bold text-green-400">{result.name}</p>
          <dl className="mt-3 space-y-2 text-sm">
            <Info label="Tournament" value={result.title} />
            <Info label="Date" value={result.date} />
            <Info label="Standing" value={result.standing} />
            {result.score > 0 && <Info label="Score" value={`+${result.score} XP`} />}
            <Info label="Certificate ID" value={result.code} mono />
          </dl>
          <button onClick={() => { haptics.light(); setViewing(true); }} className="native-press mt-4 w-full py-3 rounded-xl border border-green-500/60 text-green-400 font-bold flex items-center justify-center gap-1.5">
            <Eye className="w-4 h-4" /> View certificate
          </button>
        </section>
      )}

      <BottomSheet open={viewing && !!result} onClose={() => setViewing(false)}>
        {result && (
          <div className="text-center">
            <p className="text-lg font-bold text-white">{result.title}</p>
            <div className="mt-3 rounded-lg overflow-hidden border border-slate-700 bg-[#F3E9D2] aspect-[1600/1130]">
              {image
                ? <img src={image} alt={`Certificate for ${result.name}`} className="w-full h-full object-contain" />
                : <Skeleton className="w-full h-full rounded-none" />}
            </div>
            <button onClick={() => shareTournamentCertificate(result, image || undefined)} disabled={!image} className="native-press mt-4 w-full py-3.5 rounded-xl bg-green-500 text-slate-950 font-extrabold flex items-center justify-center gap-2 disabled:opacity-60">
              <Share2 className="w-4 h-4" /> Share or save
            </button>
            <button onClick={() => setViewing(false)} className="native-press mt-2 w-full py-3 rounded-xl text-slate-400 font-semibold">Close</button>
          </div>
        )}
      </BottomSheet>

      {error && (
        <section className="mx-4 mt-4 rounded-2xl border border-rose-500/30 bg-rose-500/5 p-4 flex gap-3" role="alert">
          <AlertCircle className="w-5 h-5 text-rose-300 shrink-0 mt-0.5" />
          <div>
            <p className="font-bold text-white">Not found</p>
            <p className="text-sm text-slate-400 mt-0.5">{error}</p>
          </div>
        </section>
      )}
    </div>
  );
}

function Info({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="flex justify-between gap-3">
      <dt className="text-slate-500 shrink-0">{label}</dt>
      <dd className={`text-white text-right ${mono ? 'font-mono' : ''}`}>{value}</dd>
    </div>
  );
}
