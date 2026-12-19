import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { collection, getDocs, query, where } from 'firebase/firestore';
import { Award, ChevronRight, Copy, Eye, GraduationCap, RefreshCw, Share2, ShieldCheck, Download } from 'lucide-react';
import { usePlayAuth } from '../../context/PlayAuthContext';
import { db } from '../../lib/firebase';
import { getUserCertificates } from '../../lib/certificateService';
import { haptics } from '../../lib/haptics';
import { AppCert, copyText, fromIssued, fromRegistration, verifyLink } from '../progress/appCert';
import { BottomSheet, GameHeader, SignInCard } from '../shell';
import { TITLES, TitleBadge, TitleDef, TitleId, ownedTitleIds } from '../progress/titles';
import { drawLevelCertificate, drawTitleCertificate, drawTournamentCertificate, formatCertDate, levelCertId, shareLevelCertificate, shareTitleCertificate, shareTournamentCertificate, saveCertificateToPhone, titleCertId, titleEarnedDates, type LevelCertificate } from '../progress/certificateShare';
import { certificateLessons, earnedLevelCertificates } from '../learn/course';
import { BackButton } from '../shell';
import { Skeleton, Toast } from '../ui/basics';

/**
 * "My certificates": the certificates issued to this account (play_certificates, like the website hub) plus
 * tournament registrations found by the account's email (like the website's /certificates portal),
 * plus one personal certificate for each XP title the player owns (drawn in the app, see titleCertificates.ts),
 * plus a course certificate for each finished Learn level (course.ts earnedLevelCertificates).
 */
export default function CertificatesScreen() {
  const navigate = useNavigate();
  const { user, userProfile, loading } = usePlayAuth();
  const [certs, setCerts] = useState<AppCert[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<number | undefined>(undefined);
  const [reload, setReload] = useState(0);
  const [params, setParams] = useSearchParams();

  // Title certificates (CM, FM, ...) come straight from the profile, highest first.
  const ownedKey = Array.from(ownedTitleIds(userProfile)).sort().join(',');
  const titles = useMemo(() => TITLES.filter((t) => ownedKey.split(',').includes(t.id)).reverse(), [ownedKey]);
  const [dates, setDates] = useState<Partial<Record<TitleId, Date>>>({});
  const [viewing, setViewing] = useState<TitleDef | null>(null);
  const [image, setImage] = useState<string | null>(null);
  const certName = userProfile?.fullName || userProfile?.username || 'ChessMed Player';

  useEffect(() => {
    if (!user || !titles.length) return;
    let alive = true;
    titleEarnedDates(user.uid, titles.map((t) => t.id)).then((d) => { if (alive) setDates(d); });
    return () => { alive = false; };
  }, [user?.uid, ownedKey]);

  // Opened from the Rewards celebration: /me/certificates?title=gm
  useEffect(() => {
    const id = params.get('title');
    const t = id ? titles.find((x) => x.id === id) : null;
    if (t) { setViewing(t); params.delete('title'); setParams(params, { replace: true }); }
  }, [titles.length]);

  useEffect(() => {
    if (!viewing || !user) { setImage(null); return; }
    setImage(null);
    // Let the sheet open first, then draw (takes a moment on slower phones).
    const id = window.setTimeout(() => {
      try { setImage(drawTitleCertificate({ uid: user.uid, name: certName, title: viewing, earned: dates[viewing.id] })); }
      catch (e) { console.warn('Certificate draw:', e); }
    }, 30);
    return () => window.clearTimeout(id);
  }, [viewing?.id, dates, certName]);

  // Learn course certificates (Level 1...): earned on this phone when every lesson of the level is finished.
  const levels = useMemo(() => earnedLevelCertificates(), []);
  const levelCert = (id: string): LevelCertificate | null => {
    const l = levels.find((x) => x.level.id === id);
    return l && user ? {
      uid: user.uid, name: certName, levelId: l.level.id, levelTitle: l.level.title,
      lessons: certificateLessons(l.level).map((x) => x.title), earned: l.earned,
    } : null;
  };
  const [viewingLevel, setViewingLevel] = useState<string | null>(null);
  const [levelImage, setLevelImage] = useState<string | null>(null);
  // Opened from the Learn tab: /me/certificates?level=level-1
  useEffect(() => {
    const id = params.get('level');
    if (id && levels.some((l) => l.level.id === id)) { setViewingLevel(id); params.delete('level'); setParams(params, { replace: true }); }
  }, []);
  useEffect(() => {
    const c = viewingLevel ? levelCert(viewingLevel) : null;
    if (!c) { setLevelImage(null); return; }
    setLevelImage(null);
    const id = window.setTimeout(() => {
      try { setLevelImage(drawLevelCertificate(c)); }
      catch (e) { console.warn('Certificate draw:', e); }
    }, 30);
    return () => window.clearTimeout(id);
  }, [viewingLevel, certName, user?.uid]);
  const shareLevel = async () => {
    const c = viewingLevel ? levelCert(viewingLevel) : null;
    if (c && !(await shareLevelCertificate(c, levelImage || undefined))) say('Could not share the certificate');
  };
  const hasOwn = titles.length > 0 || levels.length > 0;

  // Tournament certificates are drawn in the app too (they used to open the website in the browser).
  const [viewingCert, setViewingCert] = useState<AppCert | null>(null);
  const [certImage, setCertImage] = useState<string | null>(null);
  useEffect(() => {
    if (!viewingCert) { setCertImage(null); return; }
    setCertImage(null);
    const id = window.setTimeout(() => {
      try { setCertImage(drawTournamentCertificate(viewingCert)); }
      catch (e) { console.warn("Certificate draw:", e); }
    }, 30);
    return () => window.clearTimeout(id);
  }, [viewingCert?.code]);
  const shareTournament = async () => {
    if (!viewingCert) return;
    if (!(await shareTournamentCertificate(viewingCert, certImage || undefined))) say("Could not share the certificate");
  };

  const shareCert = async () => {
    if (!viewing || !user) return;
    const ok = await shareTitleCertificate({ uid: user.uid, name: certName, title: viewing, earned: dates[viewing.id] }, image || undefined);
    if (!ok) say('Could not share the certificate');
  };

  const say = (m: string, ms = 2000) => {
    setToast(m);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), ms);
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
        subtitle="Your title and tournament certificates"
        right={user ? (
          <button onClick={() => { haptics.light(); setReload((n) => n + 1); }} aria-label="Refresh" className="native-press w-11 h-11 rounded-full flex items-center justify-center text-slate-300">
            <RefreshCw className="w-5 h-5" />
          </button>
        ) : undefined}
      />

      {user && titles.length > 0 && (
        <section className="px-4 mb-5">
          <h2 className="mb-2 text-sm font-semibold text-slate-300">Title certificates</h2>
          <ul className="space-y-2.5">
            {titles.map((t) => (
              <li key={t.id}>
                <button
                  onClick={() => { haptics.light(); setViewing(t); }}
                  className="native-press w-full flex items-center gap-3 rounded-2xl p-3.5 text-left bg-gradient-to-br from-amber-400/10 to-slate-900 border border-amber-400/25"
                >
                  <span className="w-14 h-11 shrink-0 rounded-xl bg-slate-950/60 border border-white/5 flex items-center justify-center text-base"><TitleBadge title={t} /></span>
                  <span className="flex-1 min-w-0">
                    <span className="block font-semibold text-white truncate">{t.name}</span>
                    <span className="block text-xs text-slate-400 truncate">{dates[t.id] ? `Earned ${formatCertDate(dates[t.id]!)}` : 'Earned'} · {titleCertId(user.uid, t.id)}</span>
                  </span>
                  <ChevronRight className="w-4 h-4 shrink-0 text-slate-500" />
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {user && levels.length > 0 && (
        <section className="px-4 mb-5">
          <h2 className="mb-2 text-sm font-semibold text-slate-300">Course certificates</h2>
          <ul className="space-y-2.5">
            {levels.map(({ level, earned }) => (
              <li key={level.id}>
                <button
                  onClick={() => { haptics.light(); setViewingLevel(level.id); }}
                  className="native-press w-full flex items-center gap-3 rounded-2xl p-3.5 text-left bg-gradient-to-br from-emerald-500/10 to-slate-900 border border-emerald-400/25"
                >
                  <span className="w-14 h-11 shrink-0 rounded-xl bg-slate-950/60 border border-white/5 flex items-center justify-center text-emerald-300"><GraduationCap className="w-6 h-6" /></span>
                  <span className="flex-1 min-w-0">
                    <span className="block font-semibold text-white truncate">{level.certificate?.title || `${level.title} Certificate`}</span>
                    <span className="block text-xs text-slate-400 truncate">Completed {formatCertDate(earned)} · {levelCertId(user.uid, level.id)}</span>
                  </span>
                  <ChevronRight className="w-4 h-4 shrink-0 text-slate-500" />
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {user && hasOwn && certs !== null && certs.length > 0 && (
        <h2 className="px-4 mb-2 text-sm font-semibold text-slate-300">Tournament certificates</h2>
      )}

      {!user ? (
        <SignInCard game="ChessMed" blurb="Sign in with the email you used for the tournament to see your certificates." />
      ) : certs === null ? (
        <div className="px-4 space-y-3" aria-busy="true"><Skeleton className="h-40" /><Skeleton className="h-40" /></div>
      ) : certs.length === 0 && hasOwn && !failed ? (
        <p className="px-4 text-xs text-slate-500">Certificates from ChessMed tournaments will also show up here.</p>
      ) : certs.length === 0 ? (
        <div className="mx-4 rounded-2xl p-6 bg-slate-900/80 border border-slate-800 text-center">
          <span className="mx-auto w-14 h-14 rounded-2xl bg-green-500/10 flex items-center justify-center text-green-500"><Award className="w-7 h-7" /></span>
          <p className="mt-3 text-lg font-bold text-white">{failed ? 'Could not load certificates' : 'No certificates yet'}</p>
          <p className="mt-1 text-sm text-slate-400">
            {failed
              ? 'Check your internet connection and tap refresh.'
              : <>Unlock a title by reaching its XP (see More → Rewards) to get your own certificate. Certificates from ChessMed tournaments also show up here automatically{user.email ? <> for <b className="text-slate-200">{user.email}</b></> : ''}.</>}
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
                <button onClick={() => { haptics.light(); setViewingCert(c); }} className="native-press col-span-3 py-3 rounded-xl bg-green-500 text-slate-950 font-bold flex items-center justify-center gap-1.5">
                  <Eye className="w-4 h-4" /> View certificate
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
          <p className="text-xs text-slate-500 text-center pt-1">Open a certificate to save it to your phone or share it.</p>
        </ul>
      )}
      {/* Title certificate viewer */}
      <BottomSheet open={!!viewing} onClose={() => setViewing(null)}>
        {viewing && (
          <div className="text-center">
            <p className="text-lg font-bold text-white flex items-center justify-center gap-2"><TitleBadge title={viewing} /> {viewing.name}</p>
            <div className="mt-3 rounded-lg overflow-hidden border border-slate-700 bg-[#F3E9D2] aspect-[1600/1130]">
              {image
                ? <img src={image} alt={`${viewing.name} certificate for ${certName}`} className="w-full h-full object-contain" />
                : <Skeleton className="w-full h-full rounded-none" />}
            </div>
            <CertButtons image={image} fileName={`${viewing.short}-title-certificate`} onShare={shareCert} say={say} />
            <button onClick={() => setViewing(null)} className="native-press mt-2 w-full py-3 rounded-xl text-slate-400 font-semibold">Close</button>
          </div>
        )}
      </BottomSheet>

      {/* Course (Level) certificate viewer */}
      <BottomSheet open={!!viewingLevel} onClose={() => setViewingLevel(null)}>
        {viewingLevel && (
          <div className="text-center">
            <p className="text-lg font-bold text-white flex items-center justify-center gap-2"><GraduationCap className="w-5 h-5 text-emerald-300" /> {levels.find((l) => l.level.id === viewingLevel)?.level.certificate?.title}</p>
            <div className="mt-3 rounded-lg overflow-hidden border border-slate-700 bg-[#F3E9D2] aspect-[1600/1130]">
              {levelImage
                ? <img src={levelImage} alt={`Course certificate for ${certName}`} className="w-full h-full object-contain" />
                : <Skeleton className="w-full h-full rounded-none" />}
            </div>
            <CertButtons image={levelImage} fileName={`${viewingLevel}-certificate`} onShare={shareLevel} say={say} />
            <button onClick={() => setViewingLevel(null)} className="native-press mt-2 w-full py-3 rounded-xl text-slate-400 font-semibold">Close</button>
          </div>
        )}
      </BottomSheet>

      {/* Tournament certificate viewer (in the app; nothing opens the browser) */}
      <BottomSheet open={!!viewingCert} onClose={() => setViewingCert(null)}>
        {viewingCert && (
          <div className="text-center">
            <p className="text-lg font-bold text-white">{viewingCert.title}</p>
            <div className="mt-3 rounded-lg overflow-hidden border border-slate-700 bg-[#F3E9D2] aspect-[1600/1130]">
              {certImage
                ? <img src={certImage} alt={`Certificate for ${viewingCert.name}`} className="w-full h-full object-contain" />
                : <Skeleton className="w-full h-full rounded-none" />}
            </div>
            <CertButtons image={certImage} fileName={`certificate-${viewingCert.code}`} onShare={shareTournament} say={say} />
            <button onClick={() => setViewingCert(null)} className="native-press mt-2 w-full py-3 rounded-xl text-slate-400 font-semibold">Close</button>
          </div>
        )}
      </BottomSheet>

      <Toast message={toast} />
    </div>
  );
}

/** Certificate viewer buttons: "Download" saves the image to the phone (Documents › ChessMed); "Share" opens the share sheet.
 *  If the phone can't save directly (Android 10 or older), Download opens the share sheet so it can be saved from there. */
function CertButtons({ image, fileName, onShare, say }: {
  image: string | null; fileName: string; onShare: () => void; say: (m: string, ms?: number) => void;
}) {
  const [saving, setSaving] = useState(false);
  const download = async () => {
    if (!image || saving) return;
    setSaving(true);
    const ok = await saveCertificateToPhone(image, fileName);
    setSaving(false);
    if (ok) { haptics.success(); say('Saved to your phone: Documents › ChessMed', 3500); }
    else { say('Pick Files or Photos to save it', 3000); onShare(); }
  };
  return (
    <>
      <div className="mt-4 grid grid-cols-2 gap-3">
        <button onClick={download} disabled={!image || saving} className="native-press py-3.5 rounded-xl bg-green-500 text-slate-950 font-extrabold flex items-center justify-center gap-2 disabled:opacity-60">
          <Download className="w-4 h-4" /> {saving ? 'Saving…' : 'Download'}
        </button>
        <button onClick={onShare} disabled={!image} className="native-press py-3.5 rounded-xl bg-slate-800 border border-slate-700 text-white font-extrabold flex items-center justify-center gap-2 disabled:opacity-60">
          <Share2 className="w-4 h-4" /> Share
        </button>
      </div>
      <p className="mt-2 text-xs text-slate-500">Download saves it in your phone’s Documents › ChessMed folder. Share sends it to a friend or another app.</p>
    </>
  );
}
