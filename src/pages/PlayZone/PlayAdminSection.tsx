import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { usePlayAuth } from '../../context/PlayAuthContext';
import { 
  getGlobalLeaderboard, 
  updateUserProfile,
  adminGetAllUsers,
  isOfflineError
} from '../../lib/chessFirebase';
import { UserProfile } from '../../types/chessPlay';
import { 
  Plus, 
  ArrowLeft, 
  Lock, 
  FileText, 
  PlusCircle, 
  History, 
  Users, 
  LineChart, 
  Award, 
  Sparkles, 
  ShieldCheck, 
  Loader2,
  Search,
  Mail,
  Phone,
  Copy,
  Check,
  Save,
  Trophy,
  CheckCircle,
  ExternalLink,
  MapPin,
  Pencil,
  X,
  Smartphone,
  Download,
  QrCode
} from 'lucide-react';
import { collection, getDocs } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { PWAInstallButton } from '../../components/PWAInstallButton';
import { 
  getCertificateConfig, 
  saveCertificateConfig, 
  regenerateCertificates, 
  CertificateConfig, 
  downloadCertificatePDF 
} from '../../lib/certificateService';

export default function PlayAdminSection() {
  const { user, userProfile, loading: authLoading } = usePlayAuth();
  const navigate = useNavigate();

  const isAdminUser = (user?.email?.toLowerCase() === 'ganeshtated431@gmail.com') || (userProfile?.email?.toLowerCase() === 'ganeshtated431@gmail.com');

  // Redirect if not the designated administrator
  // (only once sign-in has finished loading, or the admin is sent away before Google sign-in is known)
  useEffect(() => {
    if (!authLoading && !isAdminUser) {
      navigate('/play-zone');
    }
  }, [authLoading, isAdminUser, navigate]);

  // Analytics states
  const [playersList, setPlayersList] = useState<UserProfile[]>([]);
  const [sortBy, setSortBy] = useState<'joinedAt' | 'points'>('joinedAt');

  // Contact details editing states
  const [editingPlayer, setEditingPlayer] = useState<UserProfile | null>(null);
  const [editFullName, setEditFullName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editCountryCode, setEditCountryCode] = useState('+91');
  const [editShippingAddress, setEditShippingAddress] = useState('');
  const [savingContact, setSavingContact] = useState(false);

  const startEditingPlayer = (player: UserProfile) => {
    setEditingPlayer(player);
    setEditFullName(player.fullName || player.username || '');
    setEditPhone(player.phone || '');
    setEditCountryCode(player.countryCode || '+91');
    setEditShippingAddress(player.shippingAddress || '');
  };

  const handleSaveContactDetails = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPlayer) return;
    setSavingContact(true);
    setActionError(null);
    setActionSuccess(null);
    try {
      const updates = {
        fullName: editFullName.trim(),
        phone: editPhone.trim(),
        countryCode: editCountryCode.trim(),
        shippingAddress: editShippingAddress.trim()
      };
      
      await updateUserProfile(editingPlayer.uid, updates);
      
      // Update local state instantly
      setPlayersList(prev => prev.map(p => {
        if (p.uid === editingPlayer.uid) {
          return {
            ...p,
            ...updates
          };
        }
        return p;
      }));
      
      setActionSuccess(`Successfully updated details for ${editFullName || editingPlayer.username}!`);
      setTimeout(() => setActionSuccess(null), 3000);
      setEditingPlayer(null);
    } catch (err: any) {
      console.error(err);
      setActionError("Failed to update contact details: " + err.message);
    } finally {
      setSavingContact(false);
    }
  };

  // Certificate template states
  const [certConfig, setCertConfig] = useState<CertificateConfig>({
    header: 'CHESSMED GRAND ARENA',
    subtitle: 'CERTIFICATE OF ACHIEVEMENT & CHAMPIONSHIP STANDING',
    body1: 'This credential is officially conferred to certify that ChessMed Arena competitor',
    body2: 'has successfully completed and participated with high competitive standing in the tournament event',
    signatureName: 'Nilesh',
    signatureTitle: 'CEO & Founder, ChessMed Academy',
    enabled: true,
  });
  const [completedTournaments, setCompletedTournaments] = useState<any[]>([]);
  const [selectedTournamentId, setSelectedTournamentId] = useState('');
  const [savingConfig, setSavingConfig] = useState(false);
  const [regenerating, setRegenerating] = useState(false);

  // States for XP Milestones Email Testing
  const [testEmailInput, setTestEmailInput] = useState('hello@chessmed.com');
  const [testMilestoneType, setTestMilestoneType] = useState<'25k' | '50k'>('25k');
  const [testNameInput, setTestNameInput] = useState('Challenger Master');
  const [sendingTestEmail, setSendingTestEmail] = useState(false);

  const handleSendTestMilestoneEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    setSendingTestEmail(true);
    setActionError(null);
    setActionSuccess(null);
    try {
      const response = await fetch('/api/send-test-milestone', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          targetEmail: testEmailInput.trim(),
          milestoneType: testMilestoneType,
          name: testNameInput.trim()
        })
      });
      const data = await response.json();
      if (response.ok && data.success) {
        setActionSuccess(`Success! Milestone Test email sent to ${testEmailInput}`);
        setTimeout(() => setActionSuccess(null), 5000);
      } else {
        setActionError(data.reason || data.error || 'Failed to send test email. Ensure SMTP keys are in .env.');
      }
    } catch (err: any) {
      setActionError('Error sending test email: ' + err.message);
    } finally {
      setSendingTestEmail(false);
    }
  };

  // Trophy Dispatch & User management admin states
  const [activeTab, setActiveTab] = useState<'content' | 'players' | 'app'>('content');
  const [searchQuery, setSearchQuery] = useState('');
  const [copiedUid, setCopiedUid] = useState<string | null>(null);
  const [savingUserId, setSavingUserId] = useState<string | null>(null);
  const [editedNotes, setEditedNotes] = useState<{ [userId: string]: string }>({});
  
  const [loading, setLoading] = useState(true);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const handleUpdateTrophyData = async (userId: string, status: string, notes: string) => {
    setSavingUserId(userId);
    setActionError(null);
    setActionSuccess(null);
    try {
      await updateUserProfile(userId, {
        trophyStatus: status,
        trophyNotes: notes
      });
      
      // Update local state instantly
      setPlayersList(prev => prev.map(p => {
        if (p.uid === userId) {
          return {
            ...p,
            trophyStatus: status,
            trophyNotes: notes
          };
        }
        return p;
      }));
      
      setActionSuccess("Player trophy log saved successfully!");
      setTimeout(() => setActionSuccess(null), 3000);
    } catch (err: any) {
      console.error(err);
      setActionError("Failed to update trophy records: " + err.message);
    } finally {
      setSavingUserId(null);
    }
  };

  const copyPlayerDetails = (player: UserProfile) => {
    const text = `Name: ${player.fullName || player.username}\nEmail: ${player.email}\nPhone: ${player.phone ? `${player.countryCode || ""}${player.phone}` : 'N/A'}\nXP Points: ${player.points || 0}\nStreak: ${player.streak || 0}\nAddress: ${player.shippingAddress || 'N/A'}`;
    navigator.clipboard.writeText(text);
    setCopiedUid(player.uid);
    setTimeout(() => setCopiedUid(null), 2000);
  };

  const fetchAdminData = async () => {
    setLoading(true);
    try {
      const users = await adminGetAllUsers();
      setPlayersList(users || []);

      // Fetch Cert Configuration
      try {
        const config = await getCertificateConfig();
        setCertConfig(config);
      } catch (certErr: any) {
        console.warn("Notice loading certificate config in admin:", certErr?.message || certErr);
      }

      // Fetch completed tournaments for manual regeneration
      const completedTournamentsCacheKey = 'cached_admin_completed_tournaments';
      try {
        const tSnaps = await getDocs(collection(db, 'play_tournaments'));
        const tList: any[] = [];
        tSnaps.forEach(snap => {
          const data = snap.data();
          if (data.status === 'completed') {
            tList.push(data);
          }
        });
        setCompletedTournaments(tList);
        try {
          localStorage.setItem(completedTournamentsCacheKey, JSON.stringify(tList));
        } catch {}
      } catch (tErr: any) {
        if (isOfflineError(tErr)) {
          console.warn("[Quota/Offline Notice] Using cached completed tournaments:", tErr?.message || tErr);
          try {
            const cached = localStorage.getItem(completedTournamentsCacheKey);
            if (cached) {
              setCompletedTournaments(JSON.parse(cached));
            }
          } catch {}
        } else {
          console.warn("Unable to load completed tournaments:", tErr?.message || tErr);
        }
      }
    } catch (e: any) {
      if (isOfflineError(e)) {
        console.warn("[Quota/Offline Notice] Metrics panel data gathering note:", e?.message || e);
      } else {
        console.warn("Notice gathering stats for metrics panel:", e?.message || e);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (userProfile?.email?.toLowerCase() === 'ganeshtated431@gmail.com') {
      fetchAdminData();
    }
  }, [userProfile?.email]);

  const handleSaveCertConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingConfig(true);
    setActionError(null);
    setActionSuccess(null);
    try {
      await saveCertificateConfig(certConfig);
      setActionSuccess("ChessMed E-Certificate template configuration saved live!");
    } catch (err: any) {
      console.error(err);
      setActionError("Failed to update certificate configuration: " + err.message);
    } finally {
      setSavingConfig(false);
    }
  };

  const handleRegenerateCerts = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTournamentId) {
      setActionError("Please select a target tournament to regenerate credentials.");
      return;
    }
    const targetTournament = completedTournaments.find(t => t.id === selectedTournamentId);
    if (!targetTournament) {
      setActionError("Target tournament not found.");
      return;
    }
    
    setRegenerating(true);
    setActionError(null);
    setActionSuccess(null);
    
    try {
      await regenerateCertificates(
        targetTournament.id,
        targetTournament.title,
        new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' }),
        targetTournament.players || {}
      );
      setActionSuccess(`Successfully updated & regenerated credentials for all ${Object.keys(targetTournament.players || {}).length} participants of "${targetTournament.title}"!`);
    } catch (err: any) {
      console.error(err);
      setActionError("Credential regeneration process failed: " + err.message);
    } finally {
      setRegenerating(false);
    }
  };

  const handlePreviewCertificateMock = () => {
    const mockCert = {
      certificateId: 'CM-2026-PREVIEW',
      userId: 'mock_user_id',
      tournamentId: 'mock_tournament',
      tournamentTitle: 'ChessMed Grand Tournament Arena',
      tournamentDate: new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' }),
      recipientName: 'MASTER ALEXANDER CHESS',
      position: 'Tournament Champion (1st Place)',
      score: 450,
      issuedAt: new Date()
    };
    downloadCertificatePDF(mockCert, certConfig);
  };

  if (!isAdminUser) {
    return (
      <div className="min-h-screen bg-slate-950 text-white flex items-center justify-center p-6 pt-32">
        <div className="glass-card max-w-md p-10 border-red-500/20 bg-red-950/5 text-center rounded-3xl space-y-6">
          <div className="mx-auto w-12 h-12 bg-red-500/10 border border-red-500/30 rounded-xl flex items-center justify-center text-red-400">
            <Lock className="w-6 h-6" />
          </div>
          <h2 className="text-2xl font-display font-black uppercase italic tracking-tight">Access Control Protection</h2>
          <p className="text-sm text-slate-400 font-medium">
            This module is restricted to system administrators of ChessMed Academy. Standard users are denied authorization schemas.
          </p>
          <Link 
            to="/play-zone" 
            className="block w-full bg-slate-900 border border-slate-850 hover:text-white text-slate-400 py-3 rounded-xl text-xs font-black uppercase tracking-wider"
          >
            Back to Play Hub
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-white pt-32 pb-24 relative overflow-hidden">
      {/* Decorative backdrop blobs */}
      <div className="absolute top-[20%] right-[-10%] w-[500px] h-[500px] bg-purple-500/5 rounded-full blur-[140px] pointer-events-none" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        
        {/* Navigation */}
        <Link 
          to="/play-zone"
          className="inline-flex items-center gap-2 text-xs font-black uppercase text-slate-500 hover:text-white tracking-widest mb-10 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" /> Exit admin view
        </Link>

        {/* Header */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6 mb-12">
          <div>
            <div className="inline-flex items-center gap-2 text-[10px] font-black uppercase text-purple-400 tracking-widest bg-purple-500/10 border border-purple-500/20 px-3 py-1 rounded-full">
              <ShieldCheck className="w-3.5 h-3.5" /> Security Tier Level 1
            </div>
            <h1 className="text-4xl md:text-5xl font-display font-black tracking-tight italic uppercase mt-4">
              PLAY ZONE <span className="text-purple-400 italic">ADMIN PANEL</span>
            </h1>
            <p className="text-slate-400 text-sm font-medium mt-1 leading-relaxed">
              Formulate daily tournament arena questions, design player silhouettes guessing tasks, and track player metrics.
            </p>
          </div>
        </div>

        {actionSuccess && (
          <div className="mb-8 rounded-xl border border-green-500/20 bg-green-500/10 p-4 text-xs font-black text-green-400 text-center uppercase tracking-wider">
            {actionSuccess}
          </div>
        )}

        {actionError && (
          <div className="mb-8 rounded-xl border border-red-500/20 bg-red-500/10 p-4 text-xs font-black text-red-500 text-center uppercase tracking-wider">
            {actionError}
          </div>
        )}

        {/* 1. Play analytics widgets */}
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-12">
          <div className="glass-card p-5 border-slate-800 rounded-2xl bg-slate-900/40">
            <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Total Players</span>
            <div className="text-3xl font-display font-black text-white italic mt-1">{playersList.length}</div>
          </div>
          <div className="glass-card p-5 border-emerald-500/30 rounded-2xl bg-emerald-950/20 shadow-lg shadow-emerald-950/30">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-black text-emerald-400 uppercase tracking-widest">DAU (Today)</span>
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
            </div>
            <div className="text-3xl font-display font-black text-emerald-400 italic mt-1">
              {playersList.filter(p => {
                const todayStr = new Date().toISOString().split('T')[0];
                if (p.lastXpDate === todayStr) return true;
                if (p.joinedAt) {
                  const joinDate = p.joinedAt?.toDate ? p.joinedAt.toDate().toISOString().split('T')[0] : (typeof p.joinedAt === 'string' ? p.joinedAt.split('T')[0] : '');
                  if (joinDate === todayStr) return true;
                }
                return false;
              }).length}
            </div>
            <span className="text-[10px] text-emerald-500/80 font-semibold">Active in last 24h</span>
          </div>
          <div className="glass-card p-5 border-slate-800 rounded-2xl bg-slate-900/40">
            <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Global XP Pool</span>
            <div className="text-2xl font-display font-black text-green-400 italic mt-1 truncate">
              {playersList.reduce((acc, p) => acc + (p.points || 0), 0).toLocaleString()} <span className="text-xs uppercase font-extrabold text-slate-500">XP</span>
            </div>
          </div>
          <div className="glass-card p-5 border-slate-800 rounded-2xl bg-slate-900/40">
            <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Trophy Contenders</span>
            <div className="text-3xl font-display font-black text-amber-400 italic mt-1">
              {playersList.filter(p => (p.points || 0) >= 25000).length}
            </div>
            <span className="text-[10px] text-amber-500/70 font-semibold">25K+ XP Eligible</span>
          </div>
          <div className="glass-card p-5 border-slate-800 rounded-2xl bg-slate-900/40">
            <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Tournaments</span>
            <div className="text-3xl font-display font-black text-blue-400 italic mt-1">{completedTournaments.length}</div>
            <span className="text-[10px] text-slate-500 font-semibold">Completed Events</span>
          </div>
        </div>

        {/* Beautiful Dynamic Tabs Switcher */}
        <div className="flex border-b border-slate-850 mb-10 gap-1 sm:gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('content')}
            className={`px-4 sm:px-6 py-3.5 text-[10px] sm:text-xs font-black uppercase tracking-widest border-b-2 transition-all flex items-center gap-2 cursor-pointer ${
              activeTab === 'content'
                ? 'border-purple-500 text-white bg-purple-500/5'
                : 'border-transparent text-slate-550 hover:text-slate-350'
            }`}
          >
            <Award className="w-4 h-4 text-purple-400" /> Certificates & Milestones
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('players')}
            className={`px-4 sm:px-6 py-3.5 text-[10px] sm:text-xs font-black uppercase tracking-widest border-b-2 transition-all flex items-center gap-2 cursor-pointer relative ${
              activeTab === 'players'
                ? 'border-purple-500 text-white bg-purple-500/5'
                : 'border-transparent text-slate-550 hover:text-slate-350'
            }`}
          >
            <Users className="w-4 h-4 text-blue-400" /> Player Trophy Hub
            <span className="absolute right-2 top-2 w-1.5 h-1.5 bg-amber-500 rounded-full animate-ping" />
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('app')}
            className={`px-4 sm:px-6 py-3.5 text-[10px] sm:text-xs font-black uppercase tracking-widest border-b-2 transition-all flex items-center gap-2 cursor-pointer relative ${
              activeTab === 'app'
                ? 'border-emerald-500 text-white bg-emerald-500/10'
                : 'border-transparent text-slate-550 hover:text-slate-350'
            }`}
          >
            <Smartphone className="w-4 h-4 text-emerald-400" /> My App & Download
            <span className="bg-emerald-500/20 text-emerald-400 text-[9px] font-black uppercase px-2 py-0.5 rounded-full border border-emerald-500/30">
              Private
            </span>
          </button>
        </div>

        {activeTab === 'content' ? (
          <>
            <div>
          {/* Form manual milestone test emails dispatcher */}
          <div className="glass-card p-8 border-slate-800 rounded-3xl bg-slate-900/20 space-y-6">
            <div className="flex items-center gap-3 border-b border-slate-800 pb-4">
              <Mail className="w-6 h-6 text-purple-400" />
              <div>
                <h2 className="text-2xl font-display font-black uppercase italic">Milestone Email Arena</h2>
                <p className="text-[10px] uppercase font-black tracking-widest text-slate-500 mt-0.5">Directly dispatch test copies of milestone emails to any inbox</p>
              </div>
            </div>

            <form onSubmit={handleSendTestMilestoneEmail} className="space-y-4">
              <div>
                <label className="block text-[10px] font-black uppercase text-slate-500 tracking-wider mb-1.5">Recipient Email Address</label>
                <input 
                  type="email"
                  required
                  placeholder="admin@chessmed.com"
                  value={testEmailInput}
                  onChange={(e) => setTestEmailInput(e.target.value)}
                  className="w-full rounded-xl border border-slate-850 bg-slate-950 px-4 py-3 text-sm font-semibold text-white focus:outline-none focus:border-purple-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-[10px] font-black uppercase text-slate-500 tracking-wider mb-1.5">Recipient Full Name</label>
                  <input 
                    type="text"
                    required
                    placeholder="Challenger Name"
                    value={testNameInput}
                    onChange={(e) => setTestNameInput(e.target.value)}
                    className="w-full rounded-xl border border-slate-850 bg-slate-950 px-4 py-3 text-sm font-semibold text-white focus:outline-none focus:border-purple-500"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-black uppercase text-slate-500 tracking-wider mb-1.5">Milestone Tier Award</label>
                  <select
                    value={testMilestoneType}
                    onChange={(e) => setTestMilestoneType(e.target.value as '25k' | '50k')}
                    className="w-full rounded-xl border border-slate-850 bg-slate-950 px-4 py-3 text-sm font-bold text-slate-300 focus:outline-none focus:border-purple-500"
                  >
                    <option value="25k">🥇 25K XP Gold Medal</option>
                    <option value="50k">🏆 50K XP Wood/Marble Trophy</option>
                  </select>
                </div>
              </div>

              <button
                type="submit"
                disabled={sendingTestEmail}
                className="w-full bg-gradient-to-r from-purple-600 to-indigo-600 text-white font-black uppercase text-xs tracking-widest py-3.5 rounded-xl transition-all cursor-pointer hover:from-purple-500 hover:to-indigo-500 disabled:opacity-50"
              >
                {sendingTestEmail ? 'DISPATCHING TEST EMAIL...' : 'SEND TEST EMAIL'}
              </button>
            </form>
          </div>

        </div>

        {/* Certificate Registrar Setup Section - FULL WIDTH */}
        <div className="glass-card p-8 border-slate-800 rounded-3xl bg-slate-900/20 space-y-8 mt-12">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between border-b border-slate-800 pb-4 gap-4">
            <div className="flex items-center gap-3">
              <Award className="w-7 h-7 text-amber-400 animate-pulse" />
              <div>
                <h2 className="text-2xl font-display font-black uppercase italic">E-Certificate Registrar Settings</h2>
                <p className="text-[10px] uppercase font-black tracking-widest text-slate-500 mt-0.5">Customize authorized credential templates and back-issue cards</p>
              </div>
            </div>
            
            {/* Automatic toggle flag */}
            <div className="flex items-center gap-2 bg-slate-950 px-4 py-2 rounded-xl border border-slate-900">
              <span className="text-[10px] font-black uppercase text-slate-500 tracking-wider">Auto-Issuance:</span>
              <button
                type="button"
                onClick={() => setCertConfig({ ...certConfig, enabled: !certConfig.enabled })}
                className={`text-[9px] font-black uppercase tracking-widest px-3 py-1.5 rounded-lg cursor-pointer transition-all ${
                  certConfig.enabled 
                    ? 'bg-green-500/10 border border-green-500/20 text-green-400' 
                    : 'bg-red-500/10 border border-red-500/20 text-red-500'
                }`}
              >
                {certConfig.enabled ? 'ACTIVE (AUTO)' : 'PAUSED (MANUAL)'}
              </button>
            </div>
          </div>

          <form onSubmit={handleSaveCertConfig} className="grid md:grid-cols-2 gap-8">
            
            {/* Left template content editor */}
            <div className="space-y-4">
              <h3 className="text-xs font-black uppercase tracking-widest text-amber-400">1. Template Copyset</h3>
              
              <div>
                <label className="block text-[9px] font-black uppercase text-slate-500 tracking-wider mb-1.5">Academy Header Title</label>
                <input 
                  type="text" 
                  required
                  value={certConfig.header}
                  onChange={(e) => setCertConfig({ ...certConfig, header: e.target.value })}
                  className="w-full rounded-xl border border-slate-850 bg-slate-950 px-4 py-3 text-xs font-semibold text-white focus:outline-none focus:border-amber-500"
                />
              </div>

              <div>
                <label className="block text-[9px] font-black uppercase text-slate-500 tracking-wider mb-1.5">Subtitle Award Type</label>
                <input 
                  type="text" 
                  required
                  value={certConfig.subtitle}
                  onChange={(e) => setCertConfig({ ...certConfig, subtitle: e.target.value })}
                  className="w-full rounded-xl border border-slate-850 bg-slate-950 px-4 py-3 text-xs font-semibold text-white focus:outline-none focus:border-amber-500"
                />
              </div>

              <div>
                <label className="block text-[9px] font-black uppercase text-slate-500 tracking-wider mb-1.5">Conferring Segment 1 (Name Intro)</label>
                <textarea 
                  required
                  rows={2}
                  value={certConfig.body1}
                  onChange={(e) => setCertConfig({ ...certConfig, body1: e.target.value })}
                  className="w-full rounded-xl border border-slate-850 bg-slate-950 px-4 py-2.5 text-xs font-semibold text-white focus:outline-none focus:border-amber-500"
                />
              </div>

              <div>
                <label className="block text-[9px] font-black uppercase text-slate-500 tracking-wider mb-1.5">Conferring Segment 2 (Event Description)</label>
                <textarea 
                  required
                  rows={2}
                  value={certConfig.body2}
                  onChange={(e) => setCertConfig({ ...certConfig, body2: e.target.value })}
                  className="w-full rounded-xl border border-slate-850 bg-slate-950 px-4 py-2.5 text-xs font-semibold text-white focus:outline-none focus:border-amber-500"
                />
              </div>
            </div>

            {/* Right Signatories & manual issuance */}
            <div className="space-y-6">
              
              <div className="space-y-4">
                <h3 className="text-xs font-black uppercase tracking-widest text-amber-400">2. Official Signatories</h3>
                
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[9px] font-black uppercase text-slate-500 tracking-wider mb-1.5">Staff Name Print</label>
                    <input 
                      type="text" 
                      required
                      value={certConfig.signatureName}
                      onChange={(e) => setCertConfig({ ...certConfig, signatureName: e.target.value })}
                      className="w-full rounded-xl border border-slate-850 bg-slate-950 px-4 py-3 text-xs font-semibold text-white focus:outline-none focus:border-amber-500"
                    />
                  </div>
                  <div>
                    <label className="block text-[9px] font-black uppercase text-slate-500 tracking-wider mb-1.5">Registrar Title Label</label>
                    <input 
                      type="text" 
                      required
                      value={certConfig.signatureTitle}
                      onChange={(e) => setCertConfig({ ...certConfig, signatureTitle: e.target.value })}
                      className="w-full rounded-xl border border-slate-850 bg-slate-950 px-4 py-3 text-xs font-semibold text-white focus:outline-none focus:border-amber-500"
                    />
                  </div>
                </div>
              </div>

              {/* Action layout controls */}
              <div className="pt-2 flex flex-col sm:flex-row gap-3">
                <button
                  type="submit"
                  disabled={savingConfig}
                  className="flex-1 bg-amber-500 hover:bg-amber-400 text-slate-950 font-black uppercase text-xs tracking-widest py-3 rounded-xl cursor-pointer transition-all disabled:opacity-50"
                >
                  {savingConfig ? 'SAVING TEMPLATE...' : 'SAVE CONFIGURATION'}
                </button>
                <button
                  type="button"
                  onClick={handlePreviewCertificateMock}
                  className="bg-slate-900 border border-slate-800 hover:text-white text-slate-400 font-black uppercase text-xs tracking-widest py-3 px-6 rounded-xl cursor-pointer transition-all hover:border-slate-700"
                >
                  LIVE PREVIEW (PDF)
                </button>
              </div>

              {/* Force Regenerate Back-Issuance Section */}
              <div className="bg-slate-950 border border-slate-900 p-6 rounded-3xl space-y-4 text-left">
                <div>
                  <h4 className="text-xs font-black uppercase text-white flex items-center gap-1.5 leading-none">
                    <History className="w-4 h-4 text-amber-500" /> Manual Back-Issue & Regeneration
                  </h4>
                  <p className="text-[10px] text-slate-500 font-semibold mt-1">Force regenerate credentials for any finished tournament using current name tags and template texts.</p>
                </div>
                
                <div className="flex flex-col sm:flex-row gap-3">
                  <select
                    value={selectedTournamentId}
                    onChange={(e) => setSelectedTournamentId(e.target.value)}
                    className="flex-1 rounded-xl border border-slate-850 bg-slate-900 px-4 py-2.5 text-xs font-bold text-slate-300 focus:outline-none focus:border-amber-500"
                  >
                    <option value="">-- Choose Completed Tournament --</option>
                    {completedTournaments.map(t => (
                      <option key={t.id} value={t.id}>{t.title} ({Object.keys(t.players || {}).length} players)</option>
                    ))}
                  </select>
                  
                  <button
                    type="button"
                    disabled={regenerating || !selectedTournamentId}
                    onClick={handleRegenerateCerts}
                    className="bg-slate-900 border border-slate-850 hover:border-amber-500/40 hover:text-amber-400 text-slate-300 font-extrabold uppercase text-[10px] tracking-wider px-5 py-2.5 rounded-xl disabled:opacity-50 transition-all cursor-pointer"
                  >
                    {regenerating ? 'REGENERATING...' : 'REGENERATE ALL'}
                  </button>
                </div>
              </div>

            </div>
          </form>
        </div>
      </>
    ) : activeTab === 'players' ? (
      /* USER MANAGEMENT & TROPHY WORKFLOW HUB */
      <div className="space-y-8 animate-fadeIn">
        <div className="glass-card p-8 border-slate-800 rounded-3xl bg-slate-900/20 space-y-6">
          <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 pb-4 border-b border-slate-850">
            <div>
              <h2 className="text-2xl font-display font-black uppercase italic flex items-center gap-2 text-amber-400">
                <Trophy className="w-6 h-6 animate-bounce" /> Players & Trophy Dispatch Manager
              </h2>
              <p className="text-[10px] uppercase font-black tracking-widest text-slate-500 mt-1">
                View competitor standings, look up user contact info, email them directly, and track trophy shipment status.
              </p>
            </div>
            
            <div className="flex gap-2">
              <span className="text-[9px] font-black uppercase bg-amber-500/10 border border-amber-500/20 text-amber-400 px-3 py-1.5 rounded-xl">
                Real database sync
              </span>
            </div>
          </div>

          {/* Search bar & statistics overview */}
          <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
            <div className="flex flex-col sm:flex-row gap-3 flex-1 max-w-2xl">
              <div className="relative flex-1">
                <Search className="absolute left-4 top-3.5 w-4 h-4 text-slate-500" />
                <input
                  type="text"
                  placeholder="Search players by name, email or username..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full rounded-xl border border-slate-850 bg-slate-950 pl-11 pr-4 py-3 text-xs font-semibold text-slate-200 focus:outline-none focus:border-purple-500 placeholder-slate-500 transition-all"
                />
              </div>

              {/* Sorting Options Toggles */}
              <div className="flex rounded-xl bg-slate-950 border border-slate-850 p-1 shrink-0 h-11 items-center">
                <button
                  type="button"
                  onClick={() => setSortBy('joinedAt')}
                  className={`h-9 px-3.5 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all cursor-pointer flex items-center gap-1.5 ${
                    sortBy === 'joinedAt' 
                      ? 'bg-purple-600/20 text-purple-400 border border-purple-500/30' 
                      : 'text-slate-500 hover:text-slate-350 border border-transparent'
                  }`}
                  title="Sort users by newest registration date"
                >
                  ⏱️ Newest
                </button>
                <button
                  type="button"
                  onClick={() => setSortBy('points')}
                  className={`h-9 px-3.5 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all cursor-pointer flex items-center gap-1.5 ${
                    sortBy === 'points' 
                      ? 'bg-amber-600/20 text-amber-400 border border-amber-500/30' 
                      : 'text-slate-500 hover:text-slate-350 border border-transparent'
                  }`}
                  title="Sort users by highest XP points score"
                >
                  🔥 Leaderboard
                </button>
              </div>
            </div>
            
            <div className="flex flex-wrap gap-2 text-xs">
              <div className="bg-slate-950 border border-slate-850 px-4 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest text-slate-450">
                Contacted: <span className="text-purple-400 font-black">{playersList.filter(p => p.trophyStatus === 'contacted').length}</span>
              </div>
              <div className="bg-slate-950 border border-slate-850 px-4 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest text-slate-450">
                Shipped: <span className="text-blue-400 font-black">{playersList.filter(p => p.trophyStatus === 'shipped').length}</span>
              </div>
              <div className="bg-slate-950 border border-slate-850 px-4 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest text-slate-450">
                Delivered: <span className="text-green-400 font-black">{playersList.filter(p => p.trophyStatus === 'delivered').length}</span>
              </div>
            </div>
          </div>

          {/* Grid display layout */}
          <div className="grid gap-6">
            {playersList
              .filter(p => {
                const queryStr = searchQuery.toLowerCase();
                return (
                  p.email?.toLowerCase().includes(queryStr) ||
                  p.username?.toLowerCase().includes(queryStr) ||
                  p.fullName?.toLowerCase().includes(queryStr)
                );
              })
              .sort((a, b) => {
                if (sortBy === 'points') {
                  return (b.points || 0) - (a.points || 0);
                } else {
                  const dateA = a.joinedAt ? (a.joinedAt.toDate ? a.joinedAt.toDate().getTime() : new Date(a.joinedAt as any).getTime()) : 0;
                  const dateB = b.joinedAt ? (b.joinedAt.toDate ? b.joinedAt.toDate().getTime() : new Date(b.joinedAt as any).getTime()) : 0;
                  return dateB - dateA;
                }
              })
              .map((player, idx) => {
                const currentStatus = player.trophyStatus || 'none';
                const currentNotes = editedNotes[player.uid] !== undefined ? editedNotes[player.uid] : (player.trophyNotes || '');

                return (
                  <div 
                    key={player.uid} 
                    className="glass-card p-6 border-slate-850 rounded-2xl bg-slate-900/40 hover:bg-slate-900/60 transition-all grid lg:grid-cols-12 gap-6 items-center border hover:border-slate-800"
                  >
                    {/* Index & Basic Profile */}
                    <div className="lg:col-span-3 flex items-center gap-4">
                      <div className="text-xs font-black text-slate-600 bg-slate-950 border border-slate-900 w-8 h-8 rounded-lg flex items-center justify-center shrink-0">
                        #{idx + 1}
                      </div>
                      
                      <img 
                        src={player.photoURL || `https://api.dicebear.com/7.x/pixel-art/svg?seed=${player.uid}`} 
                        alt={player.username} 
                        className="w-12 h-12 rounded-xl object-cover ring-2 ring-slate-800 bg-slate-950 shrink-0"
                        referrerPolicy="no-referrer"
                      />
                      
                      <div className="min-w-0">
                        <div className="font-display font-extrabold uppercase text-sm tracking-tight text-white truncate flex items-center gap-1.5">
                          {player.fullName || player.username}
                        </div>
                        <div className="text-[10px] font-mono font-medium text-slate-500 truncate">
                          @{player.username || 'unknown'}
                        </div>
                        <div className="text-[9px] font-black text-purple-400 uppercase tracking-widest mt-1">
                          Rating: {player.rating || 1200}
                        </div>
                      </div>
                    </div>

                    {/* Stats Metric Panel */}
                    <div className="lg:col-span-2 flex justify-start lg:justify-center gap-8">
                      <div>
                        <span className="block text-[8px] font-black text-slate-500 uppercase tracking-widest">Points Score</span>
                        <div className="text-lg font-display font-black text-green-400 italic mt-0.5">{player.points || 0} XP</div>
                      </div>
                      
                      <div>
                        <span className="block text-[8px] font-black text-slate-500 uppercase tracking-widest">Active Streak</span>
                        <div className="text-lg font-display font-black text-amber-550 italic mt-0.5">🔥 {player.streak || 0} days</div>
                      </div>
                    </div>

                    {/* Contact & Dispatch channels */}
                    <div className="lg:col-span-3 space-y-1.5 min-w-0">
                      <div className="flex items-center justify-between">
                        <span className="block text-[8px] font-black text-slate-500 uppercase tracking-widest">Contact details</span>
                        <button
                          onClick={() => startEditingPlayer(player)}
                          type="button"
                          className="text-purple-400 hover:text-purple-300 p-1 flex items-center gap-1 text-[9px] font-bold uppercase tracking-wider cursor-pointer transition-colors"
                          title="Click to edit contact details of this participant"
                        >
                          <Pencil className="w-3 h-3" /> Edit
                        </button>
                      </div>
                      
                      {/* Email address */}
                      <div className="flex items-center gap-2 text-xs min-w-0">
                        <Mail className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                        <a 
                          href={`mailto:${player.email}`} 
                          className="hover:underline text-slate-300 font-semibold truncate hover:text-white"
                          title="Click to draft direct email in your application"
                        >
                          {player.email}
                        </a>
                      </div>

                      {/* Phone number */}
                      {player.phone ? (
                        <div className="flex items-center gap-2 text-xs">
                          <Phone className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                          <a 
                            href={`tel:${player.phone}`} 
                            className="hover:underline text-slate-300 font-semibold hover:text-blue-400 flex items-center gap-1"
                          >
                            {player.phone} {player.countryCode ? `(${player.countryCode})` : ''}
                          </a>
                        </div>
                      ) : (
                        <div className="flex items-center gap-2 text-[10px] text-slate-500 italic font-medium">
                          <Phone className="w-3.5 h-3.5 text-slate-650 shrink-0" />
                          No phone provided
                        </div>
                      )}

                      {/* Physical address display */}
                      {player.shippingAddress ? (
                        <div className="flex items-start gap-1 text-[11px] bg-slate-950 p-2 rounded-xl border border-slate-900 mt-2">
                          <MapPin className="w-3.5 h-3.5 text-amber-500 shrink-0 mt-0.5" />
                          <div className="min-w-0">
                            <span className="block text-[8px] text-slate-500 uppercase tracking-widest font-black leading-none mb-0.5">DISPATCH ADDRESS</span>
                            <span className="text-slate-300 font-semibold break-words leading-tight block select-all">
                              {player.shippingAddress}
                            </span>
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-center gap-1.5 text-[10px] text-slate-500 italic mt-1 font-medium">
                          <MapPin className="w-3 h-3 text-slate-650 shrink-0" />
                          No address provided
                        </div>
                      )}

                      {/* Utility Action copy */}
                      <button
                        onClick={() => copyPlayerDetails(player)}
                        type="button"
                        className="flex items-center gap-1 text-[9px] font-black uppercase tracking-widest text-slate-500 hover:text-slate-300 transition-colors mt-2 cursor-pointer"
                      >
                        {copiedUid === player.uid ? (
                          <>
                            <Check className="w-3 h-3 text-green-400" /> Copied Info!
                          </>
                        ) : (
                          <>
                            <Copy className="w-3 h-3" /> Quick Copy Details
                          </>
                        )}
                      </button>
                    </div>

                    {/* Trophy Status Workflow & Notes Input */}
                    <div className="lg:col-span-4 grid sm:grid-cols-12 gap-3 items-center">
                      {/* Trophy Status state drop */}
                      <div className="sm:col-span-5 space-y-1">
                        <span className="block text-[8px] font-black text-slate-500 uppercase tracking-widest">Award Status</span>
                        <select
                          value={currentStatus}
                          onChange={(e) => handleUpdateTrophyData(player.uid, e.target.value, currentNotes)}
                          disabled={savingUserId === player.uid}
                          className={`w-full rounded-xl border py-2 px-2 text-[10px] font-black uppercase tracking-wider bg-slate-950 focus:outline-none cursor-pointer transition-colors ${
                            currentStatus === 'none' 
                              ? 'border-slate-850 text-slate-400'
                              : currentStatus === 'contacted'
                              ? 'border-purple-500/40 text-purple-400 bg-purple-500/5'
                              : currentStatus === 'shipped'
                              ? 'border-blue-500/40 text-blue-400 bg-blue-500/5'
                              : 'border-green-500/40 text-green-400 bg-green-500/5'
                          }`}
                        >
                          <option value="none">🏆 No Trophy</option>
                          <option value="contacted">💬 Contacted</option>
                          <option value="shipped">📦 Shipped</option>
                          <option value="delivered">✅ Delivered</option>
                        </select>
                      </div>

                      {/* Notes & Save confirmation */}
                      <div className="sm:col-span-7 space-y-1 relative">
                        <span className="block text-[8px] font-black text-slate-500 uppercase tracking-widest">Office Notes / Address</span>
                        <div className="flex gap-2">
                          <input
                            type="text"
                            placeholder="Add address, tracking #, size..."
                            value={currentNotes}
                            onChange={(e) => setEditedNotes({ ...editedNotes, [player.uid]: e.target.value })}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                handleUpdateTrophyData(player.uid, currentStatus, currentNotes);
                              }
                            }}
                            className="flex-1 rounded-xl border border-slate-850 bg-slate-950 px-3 py-2 text-xs font-semibold text-slate-200 placeholder-slate-600 focus:outline-none focus:border-purple-500 min-w-0"
                          />
                          <button
                            type="button"
                            onClick={() => handleUpdateTrophyData(player.uid, currentStatus, currentNotes)}
                            disabled={savingUserId === player.uid}
                            className={`p-2 rounded-xl border border-slate-850 flex items-center justify-center shrink-0 cursor-pointer hover:border-purple-500 transition-all ${
                              savingUserId === player.uid ? 'bg-purple-600 border-purple-500 text-white' : 'bg-slate-900 text-slate-400 hover:text-white hover:bg-slate-850'
                            }`}
                            title="Save Note Modifications"
                          >
                            {savingUserId === player.uid ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Save className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}

            {playersList.filter(p => {
              const queryStr = searchQuery.toLowerCase();
              return (
                p.email?.toLowerCase().includes(queryStr) ||
                p.username?.toLowerCase().includes(queryStr) ||
                p.fullName?.toLowerCase().includes(queryStr)
              );
            }).length === 0 && (
              <div className="text-center py-12 border border-dashed border-slate-850 rounded-3xl bg-slate-900/5">
                <Users className="w-8 h-8 text-slate-600 mx-auto mb-3" />
                <h4 className="text-xs font-black uppercase text-slate-400 tracking-wider">No ChessMed Competitors Found</h4>
                <p className="text-[10px] text-slate-500 font-medium max-w-sm mx-auto mt-1 leading-normal">
                  Try adjusting your search criteria or review if other users have signed up to the platform.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    ) : (
      /* Private App Download & Testing Tab */
      <div className="space-y-8 animate-fade-in">
        {/* Header Notice */}
        <div className="glass-card p-6 sm:p-8 border-emerald-500/30 bg-gradient-to-r from-slate-900 via-emerald-950/20 to-slate-900 rounded-3xl relative overflow-hidden">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
            <div className="flex items-start gap-4">
              <div className="w-12 h-12 rounded-2xl bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400 shrink-0">
                <Smartphone className="w-6 h-6" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-white font-black text-lg sm:text-xl uppercase tracking-tight">
                    Private App Testing Center
                  </span>
                  <span className="bg-emerald-500/20 text-emerald-400 text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full border border-emerald-500/30">
                    Admin Only
                  </span>
                </div>
                <p className="text-slate-350 text-xs sm:text-sm font-medium mt-1 max-w-2xl">
                  Public install banners are removed from the website so visitors cannot see it. You can download and test the full native-feel app on your phone right now.
                </p>
              </div>
            </div>
            <div className="shrink-0 w-full sm:w-auto">
              <PWAInstallButton variant="header" className="w-full sm:w-auto justify-center text-sm py-3 px-6 bg-emerald-500 text-slate-950 font-black hover:bg-emerald-400" />
            </div>
          </div>
        </div>

        {/* Step-by-Step Device Download Guide */}
        <div className="grid md:grid-cols-2 gap-8">
          {/* Android Card */}
          <div className="glass-card p-6 sm:p-8 border-slate-800 rounded-3xl bg-slate-900/40 space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-green-500/15 border border-green-500/30 text-green-400 flex items-center justify-center font-black text-sm">
                🤖
              </div>
              <div>
                <h3 className="text-white font-black text-base uppercase tracking-tight">
                  How to Download on Android Phone
                </h3>
                <span className="text-[10px] text-green-400 font-bold uppercase tracking-wider">
                  Works in 10 Seconds via Chrome
                </span>
              </div>
            </div>

            <ol className="space-y-3 text-xs text-slate-300 font-medium">
              <li className="flex items-start gap-2.5">
                <span className="w-5 h-5 rounded-full bg-slate-800 text-green-400 font-bold flex items-center justify-center shrink-0 text-[11px] border border-slate-700">
                  1
                </span>
                <span>Open your app URL in <strong>Google Chrome</strong> on your Android phone.</span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="w-5 h-5 rounded-full bg-slate-800 text-green-400 font-bold flex items-center justify-center shrink-0 text-[11px] border border-slate-700">
                  2
                </span>
                <span>Tap the <strong>three dots menu (⋮)</strong> in Chrome at the top right corner.</span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="w-5 h-5 rounded-full bg-slate-800 text-green-400 font-bold flex items-center justify-center shrink-0 text-[11px] border border-slate-700">
                  3
                </span>
                <span>Tap <strong>"Install app"</strong> or <strong>"Add to Home screen"</strong>.</span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="w-5 h-5 rounded-full bg-slate-800 text-green-400 font-bold flex items-center justify-center shrink-0 text-[11px] border border-slate-700">
                  4
                </span>
                <span>Tap <strong>Install</strong>. ChessMed is instantly installed with its app icon in your phone's app drawer!</span>
              </li>
            </ol>

            <div className="p-3.5 rounded-2xl bg-slate-950/70 border border-slate-800 text-[11px] text-slate-400">
              💡 <strong>Instant Launch:</strong> Opens full screen like a native app — no Chrome URL bar or browser tabs!
            </div>
          </div>

          {/* iPhone / iPad Card */}
          <div className="glass-card p-6 sm:p-8 border-slate-800 rounded-3xl bg-slate-900/40 space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-blue-500/15 border border-blue-500/30 text-blue-400 flex items-center justify-center font-black text-sm">
                🍏
              </div>
              <div>
                <h3 className="text-white font-black text-base uppercase tracking-tight">
                  How to Download on iPhone / iPad
                </h3>
                <span className="text-[10px] text-blue-400 font-bold uppercase tracking-wider">
                  Works via Safari
                </span>
              </div>
            </div>

            <ol className="space-y-3 text-xs text-slate-300 font-medium">
              <li className="flex items-start gap-2.5">
                <span className="w-5 h-5 rounded-full bg-slate-800 text-blue-400 font-bold flex items-center justify-center shrink-0 text-[11px] border border-slate-700">
                  1
                </span>
                <span>Open your app URL in <strong>Safari</strong> on your iPhone or iPad.</span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="w-5 h-5 rounded-full bg-slate-800 text-blue-400 font-bold flex items-center justify-center shrink-0 text-[11px] border border-slate-700">
                  2
                </span>
                <span>Tap the <strong>Share button</strong> (square icon with an arrow pointing up) in the bottom toolbar.</span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="w-5 h-5 rounded-full bg-slate-800 text-blue-400 font-bold flex items-center justify-center shrink-0 text-[11px] border border-slate-700">
                  3
                </span>
                <span>Scroll down and tap <strong>"Add to Home Screen"</strong>.</span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="w-5 h-5 rounded-full bg-slate-800 text-blue-400 font-bold flex items-center justify-center shrink-0 text-[11px] border border-slate-700">
                  4
                </span>
                <span>Tap <strong>Add</strong> at top right. The ChessMed app icon will appear right on your home screen!</span>
              </li>
            </ol>

            <div className="p-3.5 rounded-2xl bg-slate-950/70 border border-slate-800 text-[11px] text-slate-400">
              💡 <strong>Native Feel:</strong> Launches with your custom splash screen and standalone display.
            </div>
          </div>
        </div>

        {/* Live Over-The-Air AI Studio Updates Explained */}
        <div className="glass-card p-6 sm:p-8 border-slate-800 rounded-3xl bg-slate-900/30 space-y-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-purple-500/15 border border-purple-500/30 text-purple-400 flex items-center justify-center font-black">
              ⚡
            </div>
            <div>
              <h3 className="text-white font-black text-base uppercase tracking-tight">
                How Over-The-Air Updates Work
              </h3>
              <p className="text-slate-400 text-xs">
                You never have to redownload or re-upload an APK whenever you make changes!
              </p>
            </div>
          </div>

          <p className="text-slate-350 text-xs leading-relaxed">
            Because this application uses the modern <strong>Trusted Web Activity & PWA standard</strong>, the app shell automatically checks for updates in the background. Whenever you make code edits, add new chess quizzes, or alter XP prices here in AI Studio, your installed app updates itself automatically next time you open it!
          </p>
        </div>

        {/* Google Play Store Packaging Box (When ready to release publicly) */}
        <div className="glass-card p-6 sm:p-8 border-amber-500/30 bg-gradient-to-r from-slate-900 via-amber-950/10 to-slate-900 rounded-3xl space-y-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-400 flex items-center justify-center font-black">
              🏆
            </div>
            <div>
              <h3 className="text-white font-black text-base uppercase tracking-tight">
                Google Play Store Upload (Whenever You Want to Launch Publicly)
              </h3>
              <span className="text-[10px] text-amber-400 font-bold uppercase tracking-wider">
                Generate .aab file with Bubblewrap in 2 minutes
              </span>
            </div>
          </div>

          <p className="text-slate-350 text-xs leading-relaxed">
            When you've finished testing and want to list ChessMed on the official Google Play Store, Google's official Bubblewrap tool builds the ready-to-upload bundle:
          </p>

          <div className="space-y-2 font-mono text-[11px] bg-slate-950 p-4 rounded-2xl border border-slate-800 text-slate-350">
            <div><span className="text-slate-500"># 1. Install Google Bubblewrap CLI</span></div>
            <div className="text-green-400">npm install -g @bubblewrap/cli</div>
            <div className="mt-2"><span className="text-slate-500"># 2. Initialize using your manifest</span></div>
            <div className="text-green-400">bubblewrap init --manifest="https://academy.chessmed.com/manifest.webmanifest"</div>
            <div className="mt-2"><span className="text-slate-500"># 3. Build your Play Store bundle</span></div>
            <div className="text-green-400">bubblewrap build</div>
          </div>
          <p className="text-[11px] text-slate-400">
            This creates <code className="text-amber-400 font-mono">app-release-bundle.aab</code>, which you upload directly to the Google Play Console.
          </p>
        </div>
      </div>
    )}

      </div>

      {/* Edit Player Contact Details Modal */}
      {editingPlayer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-fade-in">
          <div className="w-full max-w-md rounded-3xl border border-slate-800 bg-slate-900 p-8 shadow-2xl relative">
            <button
              onClick={() => setEditingPlayer(null)}
              className="absolute right-5 top-5 hover:bg-slate-800 p-2 rounded-xl text-slate-405 hover:text-white transition-all cursor-pointer border border-transparent hover:border-slate-750"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-xl bg-purple-600/10 flex items-center justify-center text-purple-400">
                <Pencil className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-display font-black text-sm uppercase tracking-wider text-white">
                  Edit Contributor Contact
                </h3>
                <p className="text-[10px] text-slate-500 font-semibold uppercase tracking-wider mt-0.5">
                  Registry Account: <span className="text-purple-400 font-bold">@{editingPlayer.username}</span>
                </p>
              </div>
            </div>

            <p className="text-xs text-slate-400 mb-6 font-medium leading-relaxed border-b border-slate-850 pb-4">
              Admin bypass override: Directly modify and update telephone details, official names, and shipping targets of registered competitors in the live tournament databases.
            </p>

            <form onSubmit={handleSaveContactDetails} className="space-y-4 text-left">
              <div>
                <label className="block text-[8px] font-black text-slate-400 uppercase tracking-widest mb-1.5">
                  Full Name / Registered Name
                </label>
                <input
                  type="text"
                  required
                  value={editFullName}
                  onChange={(e) => setEditFullName(e.target.value)}
                  placeholder="Enter tournament full name..."
                  className="w-full rounded-xl border border-slate-850 bg-slate-950 px-3.5 py-3 text-xs font-semibold text-slate-200 focus:outline-none focus:border-purple-500 placeholder-slate-600 transition-all"
                />
              </div>

              <div className="grid grid-cols-12 gap-3">
                <div className="col-span-4">
                  <label className="block text-[8px] font-black text-slate-400 uppercase tracking-widest mb-1.5">
                    Country Code
                  </label>
                  <select
                    value={editCountryCode}
                    onChange={(e) => setEditCountryCode(e.target.value)}
                    className="w-full h-11 rounded-xl border border-slate-850 bg-slate-950 px-2.5 py-1 text-xs font-semibold text-slate-200 focus:outline-none focus:border-purple-500 transition-all cursor-pointer"
                  >
                    <option value="+91">🇮🇳 +91</option>
                    <option value="+1">🇺🇸 +1</option>
                    <option value="+44">🇬🇧 +44</option>
                    <option value="+971">🇦🇪 +971</option>
                    <option value="+61">🇦🇺 +61</option>
                  </select>
                </div>

                <div className="col-span-8">
                  <label className="block text-[8px] font-black text-slate-400 uppercase tracking-widest mb-1.5">
                    Active Mobile Line
                  </label>
                  <input
                    type="tel"
                    required
                    value={editPhone}
                    onChange={(e) => {
                      const cleaned = e.target.value.replace(/\D/g, '');
                      setEditPhone(editCountryCode === '+91' ? cleaned.slice(0, 10) : cleaned);
                    }}
                    placeholder="e.g. 9876543210"
                    className="w-full rounded-xl border border-slate-850 bg-slate-950 px-3.5 py-3 text-xs font-semibold text-slate-200 focus:outline-none focus:border-purple-500 placeholder-slate-600 transition-all"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[8px] font-black text-slate-400 uppercase tracking-widest mb-1.5">
                  Physical Dispatch / Shipping target
                </label>
                <textarea
                  value={editShippingAddress}
                  onChange={(e) => setEditShippingAddress(e.target.value)}
                  placeholder="Street details, city, region, postal code..."
                  rows={3}
                  className="w-full rounded-xl border border-slate-850 bg-slate-950 px-3.5 py-3 text-xs font-semibold text-slate-200 focus:outline-none focus:border-purple-500 placeholder-slate-600 transition-all resize-none"
                />
              </div>

              <div className="flex gap-3 pt-3">
                <button
                  type="button"
                  onClick={() => setEditingPlayer(null)}
                  className="flex-1 h-11 rounded-xl border border-slate-800 bg-slate-950 hover:bg-slate-900 text-xs font-black uppercase tracking-wider text-slate-400 hover:text-white transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingContact}
                  className="flex-1 h-11 rounded-xl bg-purple-600 hover:bg-purple-500 text-xs font-black uppercase tracking-wider text-white transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {savingContact ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" /> Saving...
                    </>
                  ) : (
                    "Confirm"
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
