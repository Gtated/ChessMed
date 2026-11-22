import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { collection, getDocs, query, where } from 'firebase/firestore';
import { Award, Copy, ExternalLink, RefreshCw, ShieldCheck } from 'lucide-react';
import { usePlayAuth } from '../../context/PlayAuthContext';
import { db } from '../../lib/firebase';
import { getUserCertificates } from '../../lib/certificateService';
import { haptics } from '../../lib/haptics';
import { AppCert, copyText, fromIssued, fromRegistration, openPdf, verifyLink } from '../certificates';
import { GameHeader, SignInCard } from '../gameUi';
import { BackButton, Skeleton, Toast } from '../ui';

/**
 * "My certificates": the certificates issued to this account (play_certificates, like the website hub) plus
 * tournament registrations found by the account's email (like the website's /certificates portal).
 */
export default function CertificatesScreen() {
  const navigate = useNavigate();
  const { user, userProfile, loading } = usePlayAuth();
  const [certs, setCerts] = useState<AppCert[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<number | undefined>(undefined);
  const [reload, setReload] = useState(0);

  const say = (m: string) => {
    setToast(m);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 2000);
  };

  useEffect(() => {
    if (!user) { setCerts([]); return; }
    let alive = true;
    setCerts(null);
    setFailed(false);
    (async () => {
      const list: AppCert[] = [];
      const seen = new Set<string>();
      const add = (c: AppCert) => { if (!seen.has(c.code)) { seen.add(c.code); list.push(c); } };
      let anyOk = false;

      try {
        (await getUserCertificates(user.uid)).forEach((c) => add(fromIssued(c)));
        anyOk = true;
      } catch (e) { console.warn('Certificates load:', e); }

      const email = user.email?.trim();
      if (email) {
        try {
          const res = await fetch('/api/certificates/search', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ query: email }),
          });
          if (res.ok) {
            anyOk = true;
            const data = await res.json();
            if (Array.isArray(data.certificates)) data.certificates.forEach((r: any) => add(fromRegistration(r, email)));
          }
        } catch (e) { console.warn('Certificate search:', e); }
        for (const v of Array.from(new Set([email, email.toLowerCase()]))) {
          try {
            const snap = await getDocs(query(collection(db, 'tournament-registrations'), where('email', '==', v)));
            snap.forEach((d) => add(fromRegistration({ id: d.id, ...d.data() }, email)));
          } catch { /* not allowed or offline: the server search above covers it */ }
        }
      }

      if (!alive) return;
      setFailed(!anyOk);
      setCerts(list);
    })();
    return () => { alive = false; };
  }, [user?.uid, reload]);

  const copy = async (c: AppCert) => {
    haptics.light();
    say((await copyText(verifyLink(c.code))) ? 'Verification link copied' : 'Could not copy the link');
  };

  if (loading && !userProfile) {
    return <div className="px-4 pt-2 space-y-3"><div className="-ml-2"><BackButton /></div><Skeleton className="h-10 w-2/3" /><Skeleton className="h-40" /></div>;
  }

  return (
    <div className="pb-10">
      <GameHeader
        title="My certificates"
        subtitle="Tournament certificates for your account"
        right={user ? (
          <button onClick={() => { haptics.light(); setReload((n) => n + 1); }} aria-label="Refresh" className="native-press w-11 h-11 rounded-full flex items-center justify-center text-slate-300">
            <RefreshCw className="w-5 h-5" />
          </button>
        ) : undefined}
      />

      {!user ? (
        <SignInCard game="ChessMed" blurb="Sign in with the email you used for the tournament to see your certificates." />
      ) : certs === null ? (
        <div className="px-4 space-y-3" aria-busy="true"><Skeleton className="h-40" /><Skeleton className="h-40" /></div>
      ) : certs.length === 0 ? (
        <div className="mx-4 rounded-2xl p-6 bg-slate-900/80 border border-slate-800 text-center">
          <span className="mx-auto w-14 h-14 rounded-2xl bg-green-500/10 flex items-center justify-center text-green-500"><Award className="w-7 h-7" /></span>
          <p className="mt-3 text-lg font-bold text-white">{failed ? 'Could not load certificates' : 'No certificates yet'}</p>
          <p className="mt-1 text-sm text-slate-400">
            {failed
              ? 'Check your internet connection and tap refresh.'
              : <>Certificates from ChessMed tournaments show up here automatically{user.email ? <> for <b className="text-slate-200">{user.email}</b></> : ''}.</>}
          </p>
          {user.isAnonymous && <p className="mt-2 text-xs text-slate-500">You are playing as a guest. Sign in with your email to find your certificates.</p>}
        </div>
      ) : (
        <ul className="px-4 space-y-3 sm:space-y-0 sm:grid sm:grid-cols-2 sm:gap-3">
          {certs.map((c) => (
            <li key={c.code} className="rounded-2xl p-4 bg-gradient-to-br from-green-600/10 to-slate-900 border border-green-600/25">
              <div className="flex items-start gap-3">
                <span className="w-11 h-11 shrink-0 rounded-xl bg-green-500/15 flex items-center justify-center text-green-400"><Award className="w-6 h-6" /></span>
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-white leading-snug">{c.title}</p>
                  <p className="text-xs text-slate-400 mt-0.5">{c.date}</p>
                </div>
              </div>
              <dl className="mt-3 grid grid-cols-2 gap-2 text-sm">
                <div className="rounded-xl bg-slate-950/50 px-3 py-2"><dt className="text-[11px] text-slate-500">Name</dt><dd className="text-white font-medium truncate">{c.name}</dd></div>
                <div className="rounded-xl bg-slate-950/50 px-3 py-2"><dt className="text-[11px] text-slate-500">Standing</dt><dd className="text-white font-medium truncate">{c.standing}</dd></div>
              </dl>
              <p className="mt-2 text-xs text-slate-500 font-mono">ID {c.code}</p>
              <div className="mt-3 grid grid-cols-3 gap-2">
                <button onClick={() => { haptics.light(); openPdf(c); }} className="native-press col-span-3 py-3 rounded-xl bg-green-500 text-slate-950 font-bold flex items-center justify-center gap-1.5">
                  Download PDF <ExternalLink className="w-4 h-4" />
                </button>
                <button onClick={() => copy(c)} className="native-press col-span-1 py-2.5 rounded-xl border border-slate-700 text-slate-200 text-sm font-semibold flex items-center justify-center gap-1">
                  <Copy className="w-4 h-4" /> Link
                </button>
                <button onClick={() => { haptics.light(); navigate(`/me/verify?id=${encodeURIComponent(c.code)}`); }} className="native-press col-span-2 py-2.5 rounded-xl border border-slate-700 text-slate-200 text-sm font-semibold flex items-center justify-center gap-1">
                  <ShieldCheck className="w-4 h-4" /> Check it is genuine
                </button>
              </div>
            </li>
          ))}
          <p className="text-xs text-slate-500 text-center pt-1">The PDF opens in your browser, where you can save or share it.</p>
        </ul>
      )}
      <Toast message={toast} />
    </div>
  );
}
