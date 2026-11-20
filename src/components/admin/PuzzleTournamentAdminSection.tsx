import React, { useState, useEffect, useMemo } from 'react';
import { 
  Trophy, 
  Medal, 
  Users, 
  Search, 
  Download, 
  CheckCircle2, 
  MapPin, 
  MessageSquare, 
  Mail, 
  Clock, 
  ExternalLink,
  Truck,
  Plus,
  Save,
  RefreshCw,
  Tag,
  AlertCircle,
  FlaskConical,
  Zap,
  Play
} from 'lucide-react';
import { 
  PuzzleTournamentRegistration, 
  PuzzleTournamentConfig 
} from '../../types/puzzleTournament';
import { 
  getAllPuzzleTournamentRegistrations, 
  updateMedalDispatchStatus, 
  getPuzzleTournamentConfig, 
  updatePuzzleTournamentConfig,
  registerForPuzzleTournament 
} from '../../services/puzzleTournamentService';

export default function PuzzleTournamentAdminSection() {
  const [registrations, setRegistrations] = useState<PuzzleTournamentRegistration[]>([]);
  const [config, setConfig] = useState<PuzzleTournamentConfig | null>(null);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'qualified' | 'dispatched' | 'pending_dispatch'>('all');

  // Config edit state
  const [isEditingConfig, setIsEditingConfig] = useState(false);
  const [configThreshold, setConfigThreshold] = useState(15);
  const [configDuration, setConfigDuration] = useState(15);
  const [configEntryFee, setConfigEntryFee] = useState(99);
  const [configSchedule, setConfigSchedule] = useState('');
  const [savingConfig, setSavingConfig] = useState(false);

  // Manual Add Modal
  const [isManualModalOpen, setIsManualModalOpen] = useState(false);
  const [manualStudentName, setManualStudentName] = useState('');
  const [manualParentName, setManualParentName] = useState('');
  const [manualAge, setManualAge] = useState('10');
  const [manualEmail, setManualEmail] = useState('');
  const [manualPhone, setManualPhone] = useState('');
  const [manualAddress, setManualAddress] = useState('');
  const [manualCity, setManualCity] = useState('');
  const [manualPincode, setManualPincode] = useState('');
  const [manualError, setManualError] = useState<string | null>(null);

  const loadData = async () => {
    setLoading(true);
    try {
      const [regs, cfg] = await Promise.all([
        getAllPuzzleTournamentRegistrations(),
        getPuzzleTournamentConfig()
      ]);
      setRegistrations(regs);
      setConfig(cfg);
      setConfigThreshold(cfg.minimumThreshold);
      setConfigDuration(cfg.durationMinutes);
      setConfigEntryFee(cfg.entryFee);
      setConfigSchedule(cfg.scheduledDateTime);
    } catch (e) {
      console.error("Error loading admin puzzle tournament data:", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingConfig(true);
    try {
      await updatePuzzleTournamentConfig({
        minimumThreshold: Number(configThreshold) || 15,
        durationMinutes: Number(configDuration) || 15,
        entryFee: Number(configEntryFee) || 99,
        scheduledDateTime: configSchedule.trim() || 'Sunday • 5:00 PM IST',
      });
      setIsEditingConfig(false);
      await loadData();
    } catch (e) {
      console.error("Failed to save config:", e);
    } finally {
      setSavingConfig(false);
    }
  };

  const handleStatusChange = async (
    regId: string, 
    newStatus: 'pending' | 'unlocked' | 'dispatched' | 'delivered',
    currentTracking?: string
  ) => {
    let tracking = currentTracking;
    if (newStatus === 'dispatched' && !tracking) {
      const input = prompt("Enter courier / Speed Post tracking number (or leave empty):");
      if (input !== null) {
        tracking = input.trim();
      }
    }
    await updateMedalDispatchStatus(regId, newStatus, tracking);
    await loadData();
  };

  const handleManualAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setManualError(null);
    if (!manualStudentName.trim() || !manualPhone.trim() || !manualAddress.trim()) {
      setManualError("Student Name, Phone, and Address are required.");
      return;
    }

    try {
      await registerForPuzzleTournament({
        studentName: manualStudentName,
        parentName: manualParentName || 'Parent',
        studentAge: parseInt(manualAge, 10) || 10,
        email: manualEmail || `${manualStudentName.toLowerCase().replace(/\s+/g, '')}@chessmed.com`,
        phone: manualPhone,
        countryCode: '+91',
        shippingAddress: manualAddress,
        city: manualCity || 'India',
        pincode: manualPincode || '000000',
        paymentStatus: 'completed',
        paymentId: `manual_admin_${Date.now()}`
      });

      setIsManualModalOpen(false);
      setManualStudentName('');
      setManualParentName('');
      setManualPhone('');
      setManualAddress('');
      setManualCity('');
      setManualPincode('');
      await loadData();
    } catch (err: any) {
      setManualError(err.message || "Failed to add manual registration.");
    }
  };

  // Filtered dataset
  const filteredList = useMemo(() => {
    let list = registrations;

    // Filter by status
    if (statusFilter === 'qualified') {
      list = list.filter(r => r.qualified);
    } else if (statusFilter === 'dispatched') {
      list = list.filter(r => r.medalStatus === 'dispatched' || r.medalStatus === 'delivered');
    } else if (statusFilter === 'pending_dispatch') {
      list = list.filter(r => r.qualified && r.medalStatus !== 'dispatched' && r.medalStatus !== 'delivered');
    }

    // Filter by search
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      list = list.filter(r => 
        (r.studentName && r.studentName.toLowerCase().includes(q)) ||
        (r.parentName && r.parentName.toLowerCase().includes(q)) ||
        (r.email && r.email.toLowerCase().includes(q)) ||
        (r.phone && r.phone.toLowerCase().includes(q)) ||
        (r.city && r.city.toLowerCase().includes(q)) ||
        (r.shippingAddress && r.shippingAddress.toLowerCase().includes(q)) ||
        (r.id && r.id.toLowerCase().includes(q))
      );
    }

    return list;
  }, [registrations, statusFilter, searchQuery]);

  // Aggregated Metrics
  const totalRegistrations = registrations.length;
  const totalRevenue = totalRegistrations * (config?.entryFee || 99);
  const totalQualified = registrations.filter(r => r.qualified).length;
  const totalDispatched = registrations.filter(r => r.medalStatus === 'dispatched' || r.medalStatus === 'delivered').length;
  const pendingDispatch = totalQualified - totalDispatched;

  // Export to CSV for Courier
  const exportCSV = () => {
    const headers = [
      "Ticket ID",
      "Student Name",
      "Parent Name",
      "Age",
      "Phone",
      "Email",
      "Shipping Address",
      "City",
      "Pincode",
      "Puzzles Solved",
      "Qualified (Winner)",
      "Medal Status",
      "Tracking Number"
    ];

    const rows = filteredList.map(r => [
      r.id,
      `"${r.studentName || ''}"`,
      `"${r.parentName || ''}"`,
      r.studentAge || '',
      `"${r.countryCode || ''} ${r.phone || ''}"`,
      `"${r.email || ''}"`,
      `"${(r.shippingAddress || '').replace(/"/g, '""')}"`,
      `"${r.city || ''}"`,
      `"${r.pincode || ''}"`,
      r.puzzlesSolved || 0,
      r.qualified ? "YES (MEDAL WINNER)" : "NO",
      r.medalStatus || 'pending',
      `"${r.trackingNumber || ''}"`
    ]);

    const csvContent = "data:text/csv;charset=utf-8," + [headers.join(","), ...rows.map(e => e.join(","))].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `ChessMed_Puzzle_Tournament_Medals_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-8">
      {/* Metrics Row */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="glass-card p-5 rounded-2xl border border-slate-800 bg-slate-900/60">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-500/10 border border-blue-500/30 flex items-center justify-center text-blue-400">
              <Users className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[10px] font-black uppercase text-slate-500 tracking-wider block">Registrations</span>
              <span className="text-2xl font-display font-black text-white">{totalRegistrations}</span>
            </div>
          </div>
        </div>

        <div className="glass-card p-5 rounded-2xl border border-slate-800 bg-slate-900/60">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400 font-bold">
              ₹
            </div>
            <div>
              <span className="text-[10px] font-black uppercase text-slate-500 tracking-wider block">Total Collected</span>
              <span className="text-2xl font-display font-black text-emerald-400">₹{totalRevenue.toLocaleString()}</span>
            </div>
          </div>
        </div>

        <div className="glass-card p-5 rounded-2xl border border-amber-500/30 bg-amber-500/5">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500/20 border border-amber-500/40 flex items-center justify-center text-amber-400">
              <Medal className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[10px] font-black uppercase text-amber-400 tracking-wider block">Medal Qualifiers</span>
              <span className="text-2xl font-display font-black text-white">{totalQualified} Winners</span>
            </div>
          </div>
        </div>

        <div className="glass-card p-5 rounded-2xl border border-slate-800 bg-slate-900/60">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-purple-500/10 border border-purple-500/30 flex items-center justify-center text-purple-400">
              <Truck className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[10px] font-black uppercase text-slate-500 tracking-wider block">Pending Dispatch</span>
              <span className="text-2xl font-display font-black text-purple-300">{pendingDispatch}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Pre-Live Arena Test Sandbox Banner */}
      <div className="p-6 rounded-3xl bg-slate-900/90 border-2 border-dashed border-amber-500/50 flex flex-col md:flex-row items-start md:items-center justify-between gap-5 shadow-xl">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-amber-500/20 border border-amber-500/40 flex items-center justify-center text-amber-400 text-2xl shrink-0">
            🧪
          </div>
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="px-2 py-0.5 rounded-full bg-amber-400 text-slate-950 font-black text-[10px] uppercase tracking-wider">
                ADMIN PRE-LIVE TEST
              </span>
              <span className="text-xs text-slate-400">Sandbox Simulation Engine</span>
            </div>
            <h4 className="font-display font-black text-white text-lg uppercase italic">
              Test 15-Minute Puzzle Arena Gameplay
            </h4>
            <p className="text-xs text-slate-300 max-w-xl">
              Launch test runs to inspect the live tactical puzzle flow, test 15-min and 2-min clocks, verify qualifying celebrations, and inspect score reporting.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 flex-wrap">
          <a
            href="/puzzle-tournament?mode=test"
            target="_blank"
            rel="noopener noreferrer"
            className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-400 hover:from-amber-400 hover:to-yellow-300 text-slate-950 text-xs font-black uppercase tracking-wider transition-all flex items-center gap-2 shadow-lg shadow-amber-500/20"
          >
            <Play className="w-4 h-4 fill-current" />
            <span>Launch Test Arena</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>

          <a
            href="/puzzle-tournament"
            target="_blank"
            rel="noopener noreferrer"
            className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-black uppercase tracking-wider border border-slate-700 transition-all flex items-center gap-1.5"
          >
            <span>View Public Lobby</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      </div>

      {/* Tournament Settings Card */}
      <div className="glass-card p-6 rounded-3xl border border-slate-800 bg-slate-900/40">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-4 border-b border-slate-800">
          <div>
            <h3 className="font-display font-black text-lg text-white uppercase italic flex items-center gap-2">
              <Clock className="w-5 h-5 text-amber-400" />
              Tournament Format & Rules Settings
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Live parameters for the 15-Minute Puzzle Championship.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setIsEditingConfig(!isEditingConfig)}
              className="px-3.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-black uppercase tracking-wider text-slate-300 border border-slate-700 transition-colors"
            >
              {isEditingConfig ? 'Cancel' : 'Edit Rules & Threshold'}
            </button>
            <button
              onClick={() => setIsManualModalOpen(true)}
              className="px-3.5 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-xs font-black uppercase tracking-wider text-slate-950 transition-colors flex items-center gap-1.5 shadow-md"
            >
              <Plus className="w-3.5 h-3.5" /> Add Participant
            </button>
          </div>
        </div>

        {isEditingConfig ? (
          <form onSubmit={handleSaveConfig} className="pt-5 space-y-4">
            <div className="grid sm:grid-cols-4 gap-4">
              <div>
                <label className="text-[10px] font-black uppercase text-slate-400 block mb-1">
                  Threshold Goal (Min Puzzles to Win Medal)
                </label>
                <input
                  type="number"
                  required
                  min={5}
                  max={50}
                  value={configThreshold}
                  onChange={e => setConfigThreshold(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white"
                />
              </div>

              <div>
                <label className="text-[10px] font-black uppercase text-slate-400 block mb-1">
                  Duration (Minutes)
                </label>
                <input
                  type="number"
                  required
                  min={5}
                  max={60}
                  value={configDuration}
                  onChange={e => setConfigDuration(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white"
                />
              </div>

              <div>
                <label className="text-[10px] font-black uppercase text-slate-400 block mb-1">
                  Entry Fee (INR ₹)
                </label>
                <input
                  type="number"
                  required
                  min={0}
                  value={configEntryFee}
                  onChange={e => setConfigEntryFee(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white"
                />
              </div>

              <div>
                <label className="text-[10px] font-black uppercase text-slate-400 block mb-1">
                  Schedule Text
                </label>
                <input
                  type="text"
                  required
                  value={configSchedule}
                  onChange={e => setConfigSchedule(e.target.value)}
                  placeholder="e.g. Sunday • 5:00 PM IST"
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white"
                />
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="submit"
                disabled={savingConfig}
                className="px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black uppercase text-xs tracking-wider transition-colors flex items-center gap-1.5"
              >
                <Save className="w-4 h-4" />
                <span>{savingConfig ? 'Saving...' : 'Save Settings'}</span>
              </button>
            </div>
          </form>
        ) : (
          <div className="pt-4 grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
            <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800/80">
              <span className="text-[10px] text-slate-500 font-bold uppercase block">Minimum Solved for Medal</span>
              <span className="text-base font-black text-amber-400 font-mono">{config?.minimumThreshold || 15} Puzzles</span>
            </div>
            <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800/80">
              <span className="text-[10px] text-slate-500 font-bold uppercase block">Sprint Duration</span>
              <span className="text-base font-black text-white font-mono">{config?.durationMinutes || 15} Minutes</span>
            </div>
            <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800/80">
              <span className="text-[10px] text-slate-500 font-bold uppercase block">Participant Entry Fee</span>
              <span className="text-base font-black text-emerald-400 font-mono">₹{config?.entryFee || 99}</span>
            </div>
            <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800/80">
              <span className="text-[10px] text-slate-500 font-bold uppercase block">Event Schedule</span>
              <span className="text-sm font-bold text-slate-300 truncate block">{config?.scheduledDateTime || 'Sunday • 5:00 PM IST'}</span>
            </div>
          </div>
        )}
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
        {/* Filter Pills */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 sm:pb-0">
          <button
            onClick={() => setStatusFilter('all')}
            className={`px-3 py-1.5 rounded-xl text-xs font-black uppercase tracking-wider transition-colors ${
              statusFilter === 'all' ? 'bg-amber-400 text-slate-950' : 'bg-slate-900 text-slate-400 hover:text-white'
            }`}
          >
            All ({registrations.length})
          </button>
          <button
            onClick={() => setStatusFilter('qualified')}
            className={`px-3 py-1.5 rounded-xl text-xs font-black uppercase tracking-wider transition-colors ${
              statusFilter === 'qualified' ? 'bg-amber-400 text-slate-950' : 'bg-slate-900 text-slate-400 hover:text-white'
            }`}
          >
            🥇 Medal Qualifiers ({totalQualified})
          </button>
          <button
            onClick={() => setStatusFilter('pending_dispatch')}
            className={`px-3 py-1.5 rounded-xl text-xs font-black uppercase tracking-wider transition-colors ${
              statusFilter === 'pending_dispatch' ? 'bg-amber-400 text-slate-950' : 'bg-slate-900 text-slate-400 hover:text-white'
            }`}
          >
            📦 Pending Courier ({pendingDispatch})
          </button>
          <button
            onClick={() => setStatusFilter('dispatched')}
            className={`px-3 py-1.5 rounded-xl text-xs font-black uppercase tracking-wider transition-colors ${
              statusFilter === 'dispatched' ? 'bg-amber-400 text-slate-950' : 'bg-slate-900 text-slate-400 hover:text-white'
            }`}
          >
            🚚 Dispatched ({totalDispatched})
          </button>
        </div>

        {/* Search & Export Buttons */}
        <div className="flex items-center gap-3">
          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
            <input
              type="text"
              placeholder="Search by student, phone, city..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 rounded-xl bg-slate-900 border border-slate-800 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-amber-500"
            />
          </div>

          <button
            onClick={exportCSV}
            className="px-3.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-black uppercase tracking-wider text-slate-200 transition-colors flex items-center gap-1.5 border border-slate-700 shrink-0"
            title="Export courier shipping label CSV"
          >
            <Download className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Export Labels</span>
          </button>

          <button
            onClick={loadData}
            className="p-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-400 hover:text-white transition-colors border border-slate-800"
            title="Refresh"
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Participants Table */}
      <div className="glass-card border border-slate-800 rounded-3xl overflow-hidden shadow-2xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-950/80 border-b border-slate-800 text-[10px] font-black uppercase tracking-widest text-slate-400">
              <tr>
                <th className="py-4 px-4">Student & Age</th>
                <th className="py-4 px-4">Score & Goal</th>
                <th className="py-4 px-4">Prize Status</th>
                <th className="py-4 px-4">Shipping Postal Address</th>
                <th className="py-4 px-4">Contact (Parent)</th>
                <th className="py-4 px-4 text-right">Dispatch Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/40">
              {filteredList.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-500 font-bold uppercase text-xs">
                    No puzzle tournament participants match the selected filter.
                  </td>
                </tr>
              ) : (
                filteredList.map((player) => {
                  const isWinner = player.qualified;
                  const medalDispatched = player.medalStatus === 'dispatched' || player.medalStatus === 'delivered';

                  const whatsappMsg = encodeURIComponent(
                    `Hello ${player.parentName || 'Parent'}! Greetings from ChessMed Academy.\n\n` +
                    `🏆 Congratulations! ${player.studentName} scored ${player.puzzlesSolved} solved puzzles in our 15-Minute Puzzle Tournament and WON the official Engraved Physical Medal!\n\n` +
                    `We are preparing your medal parcel for:\n` +
                    `📍 ${player.shippingAddress}, ${player.city} - ${player.pincode}\n\n` +
                    (player.trackingNumber ? `🚚 Tracking Number: ${player.trackingNumber}\n\n` : '') +
                    `Please reply to confirm your address.`
                  );

                  return (
                    <tr 
                      key={player.id} 
                      className={`hover:bg-slate-900/40 transition-colors ${
                        isWinner ? 'bg-amber-500/[0.03]' : ''
                      }`}
                    >
                      {/* Student Info */}
                      <td className="py-4 px-4">
                        <div className="flex items-center gap-2.5">
                          <div className={`w-8 h-8 rounded-lg flex items-center justify-center font-bold text-xs ${
                            isWinner ? 'bg-amber-500/20 text-amber-400 border border-amber-500/40' : 'bg-slate-800 text-slate-400'
                          }`}>
                            {isWinner ? '🥇' : '♟️'}
                          </div>
                          <div>
                            <div className="font-bold text-slate-200 text-sm flex items-center gap-1.5">
                              <span>{player.studentName}</span>
                              <span className="text-[10px] text-slate-500 font-normal">({player.studentAge}y)</span>
                            </div>
                            <span className="text-[10px] text-slate-500 font-mono">{player.id}</span>
                          </div>
                        </div>
                      </td>

                      {/* Score & Threshold */}
                      <td className="py-4 px-4">
                        <div className="space-y-0.5">
                          <div className="font-mono text-sm font-black text-white">
                            <span className={isWinner ? 'text-emerald-400' : 'text-slate-300'}>
                              {player.puzzlesSolved}
                            </span>
                            <span className="text-slate-500 text-xs"> / {player.targetThreshold || 15}</span>
                          </div>
                          <span className="text-[10px] text-slate-500 font-semibold uppercase block">
                            {player.puzzlesAttempted} attempted
                          </span>
                        </div>
                      </td>

                      {/* Prize Status */}
                      <td className="py-4 px-4">
                        {isWinner ? (
                          <div className="space-y-1">
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-amber-400 text-slate-950 font-bold shadow-sm">
                              <Medal className="w-3 h-3" /> Medal Winner
                            </span>
                            {player.trackingNumber && (
                              <span className="text-[9px] text-emerald-400 font-mono block font-bold">
                                Trk: {player.trackingNumber}
                              </span>
                            )}
                          </div>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-slate-800 text-slate-400 border border-slate-700">
                            Participant
                          </span>
                        )}
                      </td>

                      {/* Shipping Address */}
                      <td className="py-4 px-4 max-w-xs">
                        <div className="text-xs text-slate-300 leading-snug">
                          <p className="line-clamp-2">{player.shippingAddress}</p>
                          <span className="text-[10px] text-slate-500 font-bold uppercase mt-0.5 block">
                            {player.city} • {player.pincode}
                          </span>
                        </div>
                      </td>

                      {/* Contact Info */}
                      <td className="py-4 px-4">
                        <div className="space-y-1">
                          <div className="flex items-center gap-1.5 text-xs text-white font-mono">
                            <span>{player.countryCode || '+91'} {player.phone}</span>
                            <a
                              href={`https://wa.me/${(player.countryCode || '+91').replace(/\+/g, '')}${player.phone.replace(/\D/g, '')}?text=${whatsappMsg}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="p-1 rounded-md bg-[#25D366]/20 text-[#25D366] hover:bg-[#25D366] hover:text-slate-950 transition-colors"
                              title="Message parent on WhatsApp"
                            >
                              <MessageSquare className="w-3.5 h-3.5" />
                            </a>
                          </div>
                          <span className="text-[10px] text-slate-500 block truncate max-w-[140px]">
                            {player.email}
                          </span>
                        </div>
                      </td>

                      {/* Dispatch Action dropdown */}
                      <td className="py-4 px-4 text-right">
                        {isWinner ? (
                          <div className="inline-flex items-center gap-2">
                            <select
                              value={player.medalStatus}
                              onChange={(e) => handleStatusChange(player.id, e.target.value as any, player.trackingNumber)}
                              className={`text-[11px] font-black uppercase px-2.5 py-1.5 rounded-xl border focus:outline-none transition-colors cursor-pointer ${
                                medalDispatched 
                                  ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40' 
                                  : 'bg-amber-500/10 text-amber-400 border-amber-500/30'
                              }`}
                            >
                              <option value="unlocked" className="bg-slate-900 text-white">Pending Dispatch</option>
                              <option value="dispatched" className="bg-slate-900 text-white">Mark Shipped</option>
                              <option value="delivered" className="bg-slate-900 text-white">Delivered</option>
                            </select>
                          </div>
                        ) : (
                          <span className="text-[10px] text-slate-600 font-bold uppercase">N/A</span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Manual Add Participant Modal */}
      {isManualModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div 
            className="absolute inset-0 bg-slate-950/80 backdrop-blur-md"
            onClick={() => setIsManualModalOpen(false)}
          />

          <div className="relative w-full max-w-lg rounded-3xl border border-slate-800 bg-slate-900 p-6 shadow-2xl z-10 space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <h3 className="font-display font-black text-lg text-white uppercase italic">
                Add Manual Participant
              </h3>
              <button onClick={() => setIsManualModalOpen(false)} className="text-slate-400 hover:text-white">✕</button>
            </div>

            {manualError && (
              <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-300 text-xs">
                {manualError}
              </div>
            )}

            <form onSubmit={handleManualAdd} className="space-y-3.5 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[10px] font-black uppercase text-slate-400 block mb-1">Student Name *</label>
                  <input
                    type="text"
                    required
                    value={manualStudentName}
                    onChange={e => setManualStudentName(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-black uppercase text-slate-400 block mb-1">Age</label>
                  <input
                    type="number"
                    value={manualAge}
                    onChange={e => setManualAge(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[10px] font-black uppercase text-slate-400 block mb-1">Parent Phone / WhatsApp *</label>
                  <input
                    type="tel"
                    required
                    value={manualPhone}
                    onChange={e => setManualPhone(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white font-mono"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-black uppercase text-slate-400 block mb-1">Parent Email</label>
                  <input
                    type="email"
                    value={manualEmail}
                    onChange={e => setManualEmail(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white"
                  />
                </div>
              </div>

              <div>
                <label className="text-[10px] font-black uppercase text-slate-400 block mb-1">Postal Shipping Address *</label>
                <textarea
                  required
                  rows={2}
                  value={manualAddress}
                  onChange={e => setManualAddress(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white resize-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[10px] font-black uppercase text-slate-400 block mb-1">City</label>
                  <input
                    type="text"
                    value={manualCity}
                    onChange={e => setManualCity(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-black uppercase text-slate-400 block mb-1">Pincode</label>
                  <input
                    type="text"
                    value={manualPincode}
                    onChange={e => setManualPincode(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white font-mono"
                  />
                </div>
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsManualModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300 font-bold uppercase text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black uppercase text-xs tracking-wider"
                >
                  Save Participant
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
