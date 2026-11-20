import React, { useState, useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowLeft, ShieldCheck, AlertCircle, Sparkles, Download, CheckCircle, Search, Clock } from 'lucide-react';
import { verifyCertificate, CertificateConfig, getCertificateConfig, downloadCertificatePDF, E_Certificate } from '../../lib/certificateService';

export default function VerifyCertificate() {
  const [searchParams] = useSearchParams();
  const [certId, setCertId] = useState('');
  const [loading, setLoading] = useState(false);
  const [verifiedCert, setVerifiedCert] = useState<E_Certificate | null>(null);
  const [config, setConfig] = useState<CertificateConfig | null>(null);
  const [searched, setSearched] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);

  // Load from query parameter if present (optional support for deep links like /play-zone/verify?id=CM-2026-12345)
  useEffect(() => {
    const idParam = searchParams.get('id');
    if (idParam) {
      setCertId(idParam);
      handleVerification(idParam);
    }
    // Load config
    getCertificateConfig().then(setConfig).catch(console.error);
  }, [searchParams]);

  const handleVerification = async (targetId: string) => {
    if (!targetId.trim()) return;
    setLoading(true);
    setSearched(true);
    setErrorText(null);
    setVerifiedCert(null);

    try {
      const result = await verifyCertificate(targetId);
      if (result) {
        setVerifiedCert(result);
      } else {
        setErrorText("No authentic certificate matches this Certificate ID in the ChessMed Global Registry. Please recheck your digits.");
      }
    } catch (e: any) {
      console.error(e);
      setErrorText("Error contacting ChessMed Registry servers. Please attempt lookup again.");
    } finally {
      setLoading(false);
    }
  };

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    handleVerification(certId);
  };

  return (
    <div className="min-h-screen bg-slate-950 text-white pt-36 pb-24 relative overflow-hidden">
      {/* Dynamic background highlights */}
      <div className="absolute top-[10%] left-[-15%] w-[600px] h-[600px] bg-amber-500/5 rounded-full blur-[150px] pointer-events-none" />
      <div className="absolute bottom-[10%] right-[-15%] w-[600px] h-[600px] bg-blue-500/5 rounded-full blur-[150px] pointer-events-none" />

      <div className="max-w-4xl mx-auto px-4 relative z-10">
        
        {/* Navigation */}
        <Link 
          to="/play-zone"
          className="inline-flex items-center gap-2 text-xs font-black uppercase text-slate-500 hover:text-white tracking-widest mb-8 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" /> Go to play hub
        </Link>

        {/* Title area */}
        <div className="text-center mb-12">
          <div className="inline-flex items-center gap-2 text-[10px] font-black uppercase text-amber-400 tracking-widest bg-amber-500/10 border border-amber-500/20 px-4 py-1.5 rounded-full mb-4">
            <ShieldCheck className="w-4 h-4" /> Secure Registry Verification
          </div>
          <h1 className="text-4xl md:text-5xl font-display font-black tracking-tight uppercase italic">
            CHESSMED <span className="text-amber-400 italic">VERIFICATION OFFICE</span>
          </h1>
          <p className="text-slate-400 text-sm font-medium mt-2 max-w-xl mx-auto leading-relaxed">
            Verify structural authenticity and academic tournament standing for official ChessMed E-Certificates.
          </p>
        </div>

        {/* Lookup Card */}
        <div className="glass-card p-8 border-slate-800 rounded-3xl bg-slate-900/10 mb-8 max-w-2xl mx-auto">
          <form onSubmit={onSubmit} className="space-y-4">
            <span className="block text-[10px] font-black uppercase text-slate-500 tracking-wider mb-1.5">
              Enter official ChessMed Credential ID
            </span>
            <div className="flex flex-col sm:flex-row gap-3">
              <div className="relative flex-1">
                <input 
                  type="text"
                  required
                  placeholder="e.g. CM-2026-62843"
                  value={certId}
                  onChange={(e) => setCertId(e.target.value)}
                  className="w-full rounded-xl border border-slate-850 bg-slate-950 px-12 py-3.5 text-sm font-semibold text-white uppercase placeholder:lowercase focus:outline-none focus:border-amber-500/40"
                />
                <Search className="w-5 h-5 text-slate-500 absolute left-4 top-1/2 -translate-y-1/2" />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="bg-amber-550 bg-amber-500 hover:bg-amber-400 hover:scale-[1.01] transition-all text-slate-950 font-black uppercase text-xs tracking-widest px-8 py-3.5 rounded-xl block text-center cursor-pointer shrink-0 disabled:opacity-50"
              >
                {loading ? 'LOOKING UP...' : 'VERIFY SYSTEM'}
              </button>
            </div>
          </form>
        </div>

        {/* Verification Result Display */}
        {searched && (
          <div className="max-w-2xl mx-auto">
            {loading ? (
              <div className="text-center py-10 space-y-4">
                <div className="w-8 h-8 border-2 border-amber-500 border-t-transparent rounded-full animate-spin mx-auto" />
                <span className="text-xs font-black text-slate-500 uppercase tracking-widest block">Querying ChessMed Immutable Ledger...</span>
              </div>
            ) : verifiedCert ? (
              // Authentic Card
              <div className="space-y-6">
                
                {/* Visual Status Notification */}
                <div className="rounded-2xl border border-green-500/20 bg-green-500/10 p-5 flex items-center gap-4">
                  <div className="w-10 h-10 rounded-xl bg-green-500/10 border border-green-500/20 flex items-center justify-center text-green-400 shrink-0">
                    <CheckCircle className="w-6 h-6" />
                  </div>
                  <div>
                    <h4 className="text-sm font-black text-white uppercase tracking-wider">OFFICIALLY VERIFIED CREDENTIAL</h4>
                    <p className="text-xs text-slate-350 font-medium leading-relaxed mt-0.5">
                      The credentials entered match a legitimate completion record in the ChessMed Academy tournament database.
                    </p>
                  </div>
                </div>

                {/* Certificate High-Fidelity Details Visualizer Card */}
                <div className="glass-card border-2 border-amber-500/30 rounded-3xl bg-slate-900/40 overflow-hidden relative shadow-2xl shadow-amber-500/5">
                  {/* Decorative internal golden border */}
                  <div className="absolute inset-4 border border-amber-500/10 rounded-2xl pointer-events-none" />
                  
                  {/* Background Crown Icon Watermark */}
                  <div className="absolute inset-0 flex items-center justify-center pointer-events-none opacity-[0.02]">
                    <Sparkles className="w-80 h-80 text-amber-500" />
                  </div>

                  <div className="p-8 relative z-10 space-y-8">
                    {/* Header */}
                    <div className="text-center space-y-1">
                      <span className="text-[9px] font-black tracking-widest text-amber-400 uppercase">CHESSMED ARENA REGISTERED</span>
                      <h3 className="text-2xl font-display font-black tracking-tight uppercase italic">{verifiedCert.tournamentTitle}</h3>
                      <div className="flex justify-center items-center gap-2 text-[10px] text-slate-500 font-bold uppercase tracking-wider">
                        <span>Issued On: {verifiedCert.tournamentDate}</span>
                        <span>•</span>
                        <span>ID: {verifiedCert.certificateId}</span>
                      </div>
                    </div>

                    {/* Recipient info card */}
                    <div className="bg-slate-950/70 border border-slate-900 p-6 rounded-2xl text-center space-y-2">
                      <span className="text-[10px] text-slate-500 font-extrabold uppercase tracking-widest">THIS CREDENTIAL RECOGNIZES COMPETITOR:</span>
                      <div className="text-2xl font-display font-black text-amber-400 uppercase italic">
                        {verifiedCert.recipientName}
                      </div>
                      <div className="text-xs text-slate-400 font-medium max-w-md mx-auto">
                        For participating and achieving distinguished rankings during live competitive academy matches.
                      </div>
                    </div>

                    {/* Meta information splits */}
                    <div className="grid grid-cols-2 gap-4">
                      <div className="bg-slate-950/40 p-4 rounded-xl border border-slate-900 text-center space-y-1">
                        <span className="text-[9px] text-slate-500 font-extrabold uppercase tracking-widest block">AWARDED STANDING LEVEL</span>
                        <div className="text-sm font-black text-white uppercase italic tracking-wide">{verifiedCert.position}</div>
                      </div>
                      <div className="bg-slate-950/40 p-4 rounded-xl border border-slate-900 text-center space-y-1">
                        <span className="text-[9px] text-slate-500 font-extrabold uppercase tracking-widest block">ARENA PERFORMANCE POINT TALLY</span>
                        <div className="text-sm font-black text-green-400 flex justify-center items-baseline gap-1">
                          +{verifiedCert.score} <span className="text-[9px] text-slate-500 font-extrabold uppercase">XP</span>
                        </div>
                      </div>
                    </div>

                    {/* Issuer blocks */}
                    <div className="flex flex-col sm:flex-row justify-between items-center pt-4 border-t border-slate-900 gap-4">
                      <div className="text-center sm:text-left">
                        <span className="text-[10px] text-slate-500 font-bold uppercase">Registrar Authority</span>
                        <h5 className="text-xs font-black text-brand-accent mt-0.5">Nilesh</h5>
                        <p className="text-[9px] text-slate-500 font-semibold uppercase">CEO & Founder, ChessMed</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => downloadCertificatePDF(verifiedCert, config || {
                          header: 'CHESSMED GRAND ARENA',
                          subtitle: 'CERTIFICATE OF ACHIEVEMENT',
                          body1: 'This credential is officially conferred to certify that ChessMed Arena competitor',
                          body2: 'has successfully completed and participated with high competitive standing in',
                          signatureName: 'Nilesh',
                          signatureTitle: 'CEO & Founder, ChessMed Academy',
                          enabled: true
                        })}
                        className="bg-brand-accent hover:bg-brand-accent-hover text-white font-black uppercase text-[10px] tracking-widest px-6 py-3 rounded-xl flex items-center gap-2 shadow-lg shadow-brand-accent/10 cursor-pointer hover:scale-[1.02] transition-all"
                      >
                        <Download className="w-3.5 h-3.5" /> Download Verified PDF Copy
                      </button>
                    </div>

                  </div>
                </div>

              </div>
            ) : (
              // Invalid Card
              <div className="rounded-2xl border border-red-500/20 bg-red-500/10 p-6 flex items-start gap-4 space-y-1">
                <div className="w-10 h-10 rounded-xl bg-red-500/10 border border-red-500/20 flex items-center justify-center text-red-400 shrink-0">
                  <AlertCircle className="w-6 h-6" />
                </div>
                <div>
                  <h4 className="text-sm font-black text-white uppercase tracking-wider">REGISTRY LOOKUP FAILURE</h4>
                  <p className="text-xs text-slate-350 font-medium leading-relaxed mt-1">
                    {errorText}
                  </p>
                  <p className="text-[10px] text-slate-500 font-extrabold uppercase tracking-widest mt-2">
                    Note: Fake or manual certificate IDs do not compile valid records in our security logs.
                  </p>
                </div>
              </div>
            )}
          </div>
        )}

      </div>
    </div>
  );
}
