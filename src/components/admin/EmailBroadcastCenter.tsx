import React, { useState } from 'react';
import { Mail, Check, Copy, Play, Send, RefreshCw, Eye, Smartphone, Monitor, Sparkles, Filter, Users, ShieldAlert } from 'lucide-react';

export interface Participant {
  id: string;
  name: string;
  email: string;
  phone?: string;
  countryCode?: string;
  lichessUsername?: string;
  paymentStatus?: string;
  createdAt?: any;
}

interface EmailBroadcastCenterProps {
  confirmedParticipants: Participant[];
  adminEmail?: string;
}

type TemplateType = 'daily_prizes' | 'match_reminder' | 'lichess_guide' | 'countdown' | 'results' | 'custom';

export default function EmailBroadcastCenter({
  confirmedParticipants = [],
  adminEmail = 'hello@chessmed.com'
}: EmailBroadcastCenterProps) {
  // Filter out any admin/personal email from participant broadcast lists
  const safeParticipants = React.useMemo(() => {
    return (confirmedParticipants || []).filter(p => {
      const em = String(p.email || '').toLowerCase().trim();
      return em !== 'ganeshtated431@gmail.com';
    });
  }, [confirmedParticipants]);

  const [selectedTemplate, setSelectedTemplate] = useState<TemplateType>('daily_prizes');
  const [tournamentName, setTournamentName] = useState('ChessMed Grand Arena Championship');
  const [arenaLink, setArenaLink] = useState('https://chessmed.com/play-zone/leaderboard');
  const [eventDate, setEventDate] = useState('Daily Midnight IST Reset');
  const [customSubject, setCustomSubject] = useState('');
  const [customNotes, setCustomNotes] = useState('Daily Leaderboard Rank #1 wins a Real Physical Medal shipped to your door! Ranks #2-#5 win a flat 30% off course coupon (Code: CHESSMED30).');
  const [customMessage, setCustomMessage] = useState('');
  
  // Recipient selection
  const [recipientFilter, setRecipientFilter] = useState<'all' | 'yahoo' | 'gmail'>('all');
  const [selectedIds, setSelectedIds] = useState<string[]>(() => safeParticipants.map(p => p.id));
  const [searchQuery, setSearchQuery] = useState('');

  // Automatically select all participants once they finish loading from Firestore
  React.useEffect(() => {
    if (safeParticipants.length > 0 && selectedIds.length === 0) {
      setSelectedIds(safeParticipants.map(p => p.id));
    }
  }, [safeParticipants]);

  // Also auto-sync participants list to backend so backend has persistence (excluding personal email)
  React.useEffect(() => {
    if (safeParticipants.length > 0) {
      fetch("/api/sync-recipients", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          recipients: safeParticipants.map(p => ({ email: p.email, name: p.name }))
        })
      }).catch(() => {});
    }
  }, [safeParticipants]);

  // Test email state (defaults to official academy desk)
  const [testEmailInput, setTestEmailInput] = useState('hello@chessmed.com');
  const [isSendingTest, setIsSendingTest] = useState(false);
  const [testSendResult, setTestSendResult] = useState<string | null>(null);

  // Batch sending state
  const [isSendingBatch, setIsSendingBatch] = useState(false);
  const [batchProgress, setBatchProgress] = useState({ current: 0, total: 0 });
  const [batchLogs, setBatchLogs] = useState<string[]>([]);

  // Preview & Copy states
  const [previewDevice, setPreviewDevice] = useState<'desktop' | 'mobile'>('desktop');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const isYahooEmail = (email: string) => /@(yahoo|ymail|rocketmail)\./i.test(email || '');
  const isGmailEmail = (email: string) => /@(gmail|googlemail)\./i.test(email || '');

  const yahooList = confirmedParticipants.filter(p => isYahooEmail(p.email));
  const gmailList = confirmedParticipants.filter(p => isGmailEmail(p.email));

  const handleFilterChange = (filter: 'all' | 'yahoo' | 'gmail') => {
    setRecipientFilter(filter);
    if (filter === 'yahoo') {
      setSelectedIds(yahooList.map(p => p.id));
    } else if (filter === 'gmail') {
      setSelectedIds(gmailList.map(p => p.id));
    } else {
      setSelectedIds(confirmedParticipants.map(p => p.id));
    }
  };

  const toggleSelectAll = () => {
    const activeGroup = recipientFilter === 'yahoo' 
      ? yahooList 
      : recipientFilter === 'gmail' 
        ? gmailList 
        : confirmedParticipants;

    if (selectedIds.length === activeGroup.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(activeGroup.map(p => p.id));
    }
  };

  const toggleParticipant = (id: string) => {
    setSelectedIds(prev => 
      prev.includes(id) ? prev.filter(item => item !== id) : [...prev, id]
    );
  };

  const getActiveSubject = () => {
    if (customSubject.trim()) return customSubject;
    switch (selectedTemplate) {
      case 'daily_prizes':
        return `🥇 Win Real Medals & 30% Off Courses: ChessMed Daily XP Battle is LIVE!`;
      case 'match_reminder':
        return `REMINDER: Upcoming Chess Tournament - ${tournamentName}`;
      case 'lichess_guide':
        return `IMPORTANT: How to Join Your Lichess Arena - ${tournamentName}`;
      case 'countdown':
        return `🚨 15 MINUTES WARNING: Tournament Arena is LIVE - ${tournamentName}`;
      case 'results':
        return `🏆 Leaderboard & E-Certificates Announcement - ${tournamentName}`;
      case 'custom':
        return `ANNOUNCEMENT: ChessMed Academy Update - ${tournamentName}`;
    }
  };

  const getRenderedPlainBody = (sampleName: string = '{name}') => {
    if (selectedTemplate === 'daily_prizes') {
      return `Hello ${sampleName}! 🏆\n\nWe have just launched the Daily XP Challenge Battle on ChessMed!\n\n🥇 Rank #1: Wins a Real Physical Engraved Medal shipped to your doorstep!\n🎟️ Ranks #2 to #5: Win a Flat 30% OFF Course Discount Coupon (Code: CHESSMED30)!\n\n👉 Join Today's Daily Battle: https://chessmed.com/play-zone/leaderboard\n\nThe leaderboard resets every midnight at 12:00 AM IST. Log in now and claim your daily streak!\n\nBest regards,\nChessMed Academy Team\nhttps://chessmed.com | WhatsApp: +91 94257 82019`;
    }
    if (selectedTemplate === 'custom' && customMessage) {
      return `Hello ${sampleName},\n\n${customMessage}\n\nTournament: ${tournamentName}\nArena Link: ${arenaLink}\n\nBest regards,\nChessMed Academy Operations\nhttps://chessmed.com | +91 94257 82019`;
    }
    if (selectedTemplate === 'lichess_guide') {
      return `Hello ${sampleName}! ♟️\n\nHere are the instructions to join the ${tournamentName}:\n\n1. Sign in to your Lichess account (https://lichess.org/login).\n2. Visit the tournament arena page: ${arenaLink}\n3. Click the green "Join" button.\n4. Make sure your status is set to Active so the system automatically pairs your games.\n\nSchedule: ${eventDate}\n\nNeed assistance? Reply to this email or WhatsApp us at +91 94257 82019.\n\nBest regards,\nChessMed Academy`;
    }
    if (selectedTemplate === 'countdown') {
      return `🚨 15-MINUTE WARNING!\n\nHello ${sampleName},\n\nThe ${tournamentName} will begin in just 15 minutes!\n\n👉 Click here to enter and join the arena: ${arenaLink}\n\nBe logged into Lichess and stay in the arena lobby to avoid missing Round 1 pairings.\n\nGood luck! ♟️\nChessMed Academy Team`;
    }
    if (selectedTemplate === 'results') {
      return `Congratulations ${sampleName}! 🏆\n\nThank you for participating in the ${tournamentName}.\n\nThe official final standings and certificates are now available.\nYou can download your verified E-Certificate by visiting https://chessmed.com/certificates\n\nKeep training with ChessMed Academy!\nBest regards,\nChessMed Team`;
    }
    // Default match_reminder
    return `Hello ${sampleName}! 🏆\n\nThis is a friendly reminder that you are confirmed for the ${tournamentName}!\n\n📅 Schedule: ${eventDate}\n🔗 Lichess Arena Link: ${arenaLink}\n\n${customNotes ? `Important Notes:\n${customNotes}\n\n` : ''}Quick Checklist:\n1. Make sure you have a registered Lichess account.\n2. Log into Lichess and click the "Join" button on the arena page.\n3. Be in the arena 5-10 minutes prior to start so you are paired in Round 1.\n4. Keep a stable internet connection.\n\nBest regards,\nChessMed Academy Operations Team\nhttps://chessmed.com | WhatsApp: +91 94257 82019`;
  };

  const getBccEmailList = () => {
    return confirmedParticipants.filter(p => selectedIds.includes(p.id)).map(p => p.email).join(', ');
  };

  const getYahooWebmailUrl = () => {
    const bccList = confirmedParticipants.filter(p => selectedIds.includes(p.id)).map(p => p.email).join(',');
    const subject = encodeURIComponent(getActiveSubject());
    const body = encodeURIComponent(getRenderedPlainBody("Chess Champion"));
    return `https://compose.mail.yahoo.com/?bcc=${encodeURIComponent(bccList)}&subj=${subject}&body=${body}`;
  };

  const getGmailWebmailUrl = () => {
    const bccList = confirmedParticipants.filter(p => selectedIds.includes(p.id)).map(p => p.email).join(',');
    const subject = encodeURIComponent(getActiveSubject());
    const body = encodeURIComponent(getRenderedPlainBody("Chess Champion"));
    return `https://mail.google.com/mail/?view=cm&fs=1&bcc=${encodeURIComponent(bccList)}&su=${subject}&body=${body}`;
  };

  const getOutlookWebmailUrl = () => {
    const bccList = confirmedParticipants.filter(p => selectedIds.includes(p.id)).map(p => p.email).join(',');
    const subject = encodeURIComponent(getActiveSubject());
    const body = encodeURIComponent(getRenderedPlainBody("Chess Champion"));
    return `https://outlook.live.com/mail/0/deeplink/compose?bcc=${encodeURIComponent(bccList)}&subject=${subject}&body=${body}`;
  };

  const getMailtoUrl = () => {
    const bccList = confirmedParticipants.filter(p => selectedIds.includes(p.id)).map(p => p.email).join(',');
    const subject = encodeURIComponent(getActiveSubject());
    const body = encodeURIComponent(getRenderedPlainBody("Chess Champion"));
    return `mailto:?bcc=${bccList}&subject=${subject}&body=${body}`;
  };

  const handleCopy = (text: string, key: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const sendTestEmail = async () => {
    if (!testEmailInput) {
      alert("Please specify a test email recipient address.");
      return;
    }
    setIsSendingTest(true);
    setTestSendResult(null);
    try {
      const endpoint = selectedTemplate === 'daily_prizes' ? "/api/send-daily-prizes-announcement" : "/api/send-reminder";
      const payload = selectedTemplate === 'daily_prizes'
        ? {
            recipients: [{ email: testEmailInput, name: "ChessMed Coach" }],
            customSubject: getActiveSubject()
          }
        : {
            email: testEmailInput,
            name: "Admin Tester",
            tournament: tournamentName,
            link: arenaLink,
            dateStr: eventDate,
            additionalNotes: customNotes,
            customSubject: getActiveSubject(),
            customText: getRenderedPlainBody("Admin Tester"),
            isTest: true
          };

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (res.ok) {
        setTestSendResult(`✓ Test email delivered to ${testEmailInput}!`);
      } else {
        setTestSendResult(`❌ Test send failed: ${data.error || 'Server error'}`);
      }
    } catch (err: any) {
      setTestSendResult(`❌ Test error: ${err.message || 'Connection failed'}`);
    } finally {
      setIsSendingTest(false);
    }
  };

  const sendBatchServer = async () => {
    // If selectedIds is empty, auto-select all confirmed participants
    const activeList = selectedIds.length > 0 
      ? confirmedParticipants.filter(p => selectedIds.includes(p.id))
      : confirmedParticipants;

    if (activeList.length === 0) {
      setBatchLogs(["⚠️ No recipients found. Please wait for participants to load or check your filters."]);
      return;
    }

    setIsSendingBatch(true);
    setBatchProgress({ current: 0, total: activeList.length });
    setBatchLogs([
      `🚀 Initializing backend broadcast to ${activeList.length} recipient(s)...`,
      `⏳ Server SMTP transporter dispatched...`
    ]);

    try {
      const endpoint = selectedTemplate === 'daily_prizes' 
        ? "/api/send-daily-prizes-announcement" 
        : "/api/send-batch-reminders";
      
      const payload = selectedTemplate === 'daily_prizes'
        ? {
            recipients: activeList.map(p => ({ email: p.email, name: p.name })),
            customSubject: getActiveSubject()
          }
        : {
            recipients: activeList.map(p => ({ email: p.email, name: p.name })),
            tournament: tournamentName,
            link: arenaLink,
            dateStr: eventDate,
            additionalNotes: customNotes,
            customSubject: getActiveSubject(),
            customText: getRenderedPlainBody()
          };

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });

      const data = await res.json();
      if (res.ok) {
        setBatchProgress({ current: data.sent || activeList.length, total: activeList.length });
        setBatchLogs([
          `✅ BROADCAST COMPLETE!`,
          `✓ Successfully dispatched to: ${data.sent} recipient(s)`,
          ...(data.failed > 0 ? [`⚠️ Failed: ${data.failed}`] : []),
          `⚡ Daily prizes announcement is now delivered.`
        ]);
      } else {
        setBatchLogs([`❌ Server reported error: ${data.error || 'Server error'}`]);
      }
    } catch (err: any) {
      setBatchLogs([`❌ Network dispatch failed: ${err.message || 'Connection error'}`]);
    } finally {
      setIsSendingBatch(false);
    }
  };

  const filteredRecipients = confirmedParticipants.filter(p => {
    if (!p) return false;
    const q = (searchQuery || '').toLowerCase();
    const nameStr = (p.name || '').toLowerCase();
    const emailStr = (p.email || '').toLowerCase();
    const lichessStr = (p.lichessUsername || '').toLowerCase();
    
    const matchesSearch = !q || 
      nameStr.includes(q) || 
      emailStr.includes(q) ||
      lichessStr.includes(q);
    
    if (!matchesSearch) return false;
    if (recipientFilter === 'yahoo') return isYahooEmail(p.email);
    if (recipientFilter === 'gmail') return isGmailEmail(p.email);
    return true;
  });

  return (
    <div className="space-y-8 text-left">
      {/* Top Banner */}
      <div className="p-6 md:p-8 rounded-3xl bg-gradient-to-br from-slate-900 via-slate-900 to-purple-950/40 border border-purple-500/20 shadow-xl">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-purple-500/10 text-purple-300 text-xs font-bold border border-purple-500/20">
              <Sparkles className="w-3.5 h-3.5 text-purple-400" />
              <span>Participant Broadcast & Email Center</span>
            </div>
            <h2 className="text-2xl md:text-3xl font-display font-black text-white italic uppercase tracking-tight">
              Send Email to <span className="text-brand-accent">Confirmed Participants</span>
            </h2>
            <p className="text-slate-400 text-xs md:text-sm max-w-2xl leading-relaxed">
              Compose reminders, joining guides, or custom announcements and deliver them seamlessly to all confirmed participants with full Yahoo, Gmail, and Outlook inbox optimization.
            </p>
          </div>

          {/* Quick Metrics */}
          <div className="flex items-center gap-3 flex-wrap">
            <div className="px-4 py-2.5 rounded-2xl bg-white/5 border border-white/10 text-center">
              <div className="text-[10px] uppercase font-bold text-slate-500">Confirmed</div>
              <div className="text-lg font-display font-black text-brand-accent">{confirmedParticipants.length}</div>
            </div>
            <div className="px-4 py-2.5 rounded-2xl bg-purple-500/10 border border-purple-500/25 text-center">
              <div className="text-[10px] uppercase font-bold text-purple-400">🟣 Yahoo</div>
              <div className="text-lg font-display font-black text-purple-300">{yahooList.length}</div>
            </div>
            <div className="px-4 py-2.5 rounded-2xl bg-red-500/10 border border-red-500/25 text-center">
              <div className="text-[10px] uppercase font-bold text-red-400">🔴 Gmail</div>
              <div className="text-lg font-display font-black text-red-300">{gmailList.length}</div>
            </div>
          </div>
        </div>
      </div>

      {/* Main Grid: Composer & Recipients */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        
        {/* Left Column: Template & Message Composer (7 cols) */}
        <div className="lg:col-span-7 space-y-6">
          
          {/* 1. Template Selector */}
          <div className="glass-card p-6 rounded-3xl space-y-4">
            <label className="text-xs font-black uppercase text-slate-400 tracking-wider flex items-center gap-2">
              <Filter className="w-4 h-4 text-brand-accent" /> Select Message Preset
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {[
                { id: 'daily_prizes', label: '🥇 Daily Prizes & Medals', desc: 'Real medals & 30% coupons' },
                { id: 'match_reminder', label: '🏆 Matchday Reminder', desc: 'Schedule & checklist' },
                { id: 'lichess_guide', label: '♟️ Lichess Guide', desc: 'Step-by-step join' },
                { id: 'countdown', label: '🚨 15-Min Warning', desc: 'Urgent check-in' },
                { id: 'results', label: '🏅 Standings & Certs', desc: 'Certificate links' },
                { id: 'custom', label: '✍️ Custom Message', desc: 'Custom announcement' },
              ].map((tmpl) => (
                <button
                  key={tmpl.id}
                  type="button"
                  onClick={() => setSelectedTemplate(tmpl.id as TemplateType)}
                  className={`p-3 rounded-2xl text-left transition-all border ${
                    selectedTemplate === tmpl.id
                      ? 'bg-brand-accent text-slate-950 border-brand-accent font-black shadow-lg shadow-brand-accent/20'
                      : 'bg-white/5 text-slate-300 border-white/5 hover:border-white/20'
                  }`}
                >
                  <div className="text-xs font-bold truncate">{tmpl.label}</div>
                  <div className={`text-[10px] mt-0.5 truncate ${selectedTemplate === tmpl.id ? 'text-slate-800' : 'text-slate-500'}`}>
                    {tmpl.desc}
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* 2. Message Fields */}
          <div className="glass-card p-6 rounded-3xl space-y-4">
            <h3 className="text-xs font-black uppercase text-slate-400 tracking-wider">
              Email Content & Fields
            </h3>

            <div className="space-y-1">
              <label className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">Subject Line</label>
              <input 
                type="text"
                value={customSubject || getActiveSubject()}
                onChange={(e) => setCustomSubject(e.target.value)}
                placeholder="Enter email subject line..."
                className="w-full bg-slate-950 border border-white/10 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-brand-accent font-medium"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">Tournament Title</label>
                <input 
                  type="text"
                  value={tournamentName}
                  onChange={(e) => setTournamentName(e.target.value)}
                  className="w-full bg-slate-950 border border-white/10 rounded-xl px-4 py-2 text-sm text-white focus:outline-none focus:border-brand-accent"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">Event Date & Time</label>
                <input 
                  type="text"
                  value={eventDate}
                  onChange={(e) => setEventDate(e.target.value)}
                  className="w-full bg-slate-950 border border-white/10 rounded-xl px-4 py-2 text-sm text-white focus:outline-none focus:border-brand-accent"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">Lichess Arena Link</label>
              <input 
                type="text"
                value={arenaLink}
                onChange={(e) => setArenaLink(e.target.value)}
                className="w-full bg-slate-950 border border-white/10 rounded-xl px-4 py-2 text-sm text-white focus:outline-none focus:border-brand-accent"
              />
            </div>

            {selectedTemplate === 'custom' ? (
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">Custom Announcement Message</label>
                <textarea 
                  rows={4}
                  value={customMessage}
                  onChange={(e) => setCustomMessage(e.target.value)}
                  placeholder="Type your custom email message here..."
                  className="w-full bg-slate-950 border border-white/10 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-brand-accent resize-none"
                />
              </div>
            ) : (
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">Additional Instructions / Notes</label>
                <textarea 
                  rows={3}
                  value={customNotes}
                  onChange={(e) => setCustomNotes(e.target.value)}
                  className="w-full bg-slate-950 border border-white/10 rounded-xl px-4 py-2 text-sm text-white focus:outline-none focus:border-brand-accent resize-none"
                />
              </div>
            )}
          </div>

          {/* 3. Test Email Verification Box */}
          <div className="p-5 rounded-3xl bg-slate-950/70 border border-white/10 space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-xs font-black uppercase text-slate-400 tracking-wider flex items-center gap-2">
                <Send className="w-3.5 h-3.5 text-amber-400" /> Send Test Email First
              </label>
              <span className="text-[10px] text-slate-500">Verify appearance in your inbox</span>
            </div>
            
            <div className="flex gap-2">
              <input 
                type="email"
                value={testEmailInput}
                onChange={(e) => setTestEmailInput(e.target.value)}
                placeholder="Enter test email address..."
                className="flex-1 bg-slate-900 border border-white/10 rounded-xl px-4 py-2 text-xs text-white focus:outline-none focus:border-brand-accent"
              />
              <button
                type="button"
                onClick={sendTestEmail}
                disabled={isSendingTest}
                className="px-4 py-2 bg-amber-500 hover:bg-amber-600 text-slate-950 rounded-xl text-xs font-black uppercase tracking-wider transition-all disabled:opacity-50 shrink-0"
              >
                {isSendingTest ? 'Sending...' : 'Send Test'}
              </button>
            </div>

            {testSendResult && (
              <div className={`text-xs p-2 rounded-lg font-mono ${testSendResult.startsWith('✓') ? 'text-green-400 bg-green-500/10' : 'text-red-400 bg-red-500/10'}`}>
                {testSendResult}
              </div>
            )}
          </div>

          {/* 4. 1-Click Webmail Launchers & Copy Utilities */}
          <div className="glass-card p-6 rounded-3xl space-y-4">
            <h3 className="text-xs font-black uppercase text-slate-400 tracking-wider">
              1-Click Webmail Launchers ({selectedIds.length} Recipients Selected)
            </h3>
            
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <a 
                href={getYahooWebmailUrl()}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-center gap-2 px-4 py-3 bg-purple-500/20 hover:bg-purple-500/30 text-purple-200 text-xs font-bold rounded-2xl transition-all border border-purple-500/30 shadow-sm"
              >
                <span>🟣 Open in Yahoo Mail Web</span>
              </a>

              <a 
                href={getGmailWebmailUrl()}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-center gap-2 px-4 py-3 bg-red-500/20 hover:bg-red-500/30 text-red-200 text-xs font-bold rounded-2xl transition-all border border-red-500/30 shadow-sm"
              >
                <span>🔴 Open in Gmail Web</span>
              </a>

              <a 
                href={getOutlookWebmailUrl()}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-center gap-2 px-4 py-3 bg-sky-500/20 hover:bg-sky-500/30 text-sky-200 text-xs font-bold rounded-2xl transition-all border border-sky-500/30 shadow-sm"
              >
                <span>🔵 Open in Outlook Web</span>
              </a>

              <a 
                href={getMailtoUrl()}
                className="flex items-center justify-center gap-2 px-4 py-3 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold rounded-2xl transition-all border border-white/5 shadow-sm"
              >
                <Play className="w-3.5 h-3.5 text-brand-accent" />
                <span>Open Mail Client (Mailto)</span>
              </a>
            </div>

            <div className="flex flex-wrap gap-2 pt-2 border-t border-white/5">
              <button 
                type="button"
                onClick={() => handleCopy(getBccEmailList(), 'all-emails')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold rounded-xl transition-colors border border-white/5"
              >
                {copiedKey === 'all-emails' ? <Check className="w-3 h-3 text-green-400" /> : <Copy className="w-3 h-3" />}
                <span>{copiedKey === 'all-emails' ? 'Emails Copied!' : `Copy Emails (${selectedIds.length})`}</span>
              </button>

              {yahooList.length > 0 && (
                <button 
                  type="button"
                  onClick={() => handleCopy(yahooList.map(p => p.email).join(', '), 'yahoo-emails')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-purple-500/15 hover:bg-purple-500/25 text-purple-300 text-xs font-bold rounded-xl transition-colors border border-purple-500/30"
                >
                  {copiedKey === 'yahoo-emails' ? <Check className="w-3 h-3 text-green-400" /> : <Copy className="w-3 h-3" />}
                  <span>{copiedKey === 'yahoo-emails' ? 'Yahoo Emails Copied!' : `Copy Yahoo Emails (${yahooList.length})`}</span>
                </button>
              )}

              <button 
                type="button"
                onClick={() => handleCopy(getRenderedPlainBody("Chess Champion"), 'body')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold rounded-xl transition-colors border border-white/5"
              >
                {copiedKey === 'body' ? <Check className="w-3 h-3 text-green-400" /> : <Copy className="w-3 h-3" />}
                <span>{copiedKey === 'body' ? 'Message Copied!' : 'Copy Message Body'}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Right Column: Recipient Selector & Server Dispatch (5 cols) */}
        <div className="lg:col-span-5 space-y-6">
          
          {/* Recipient Selector */}
          <div className="glass-card p-6 rounded-3xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-black uppercase text-slate-400 tracking-wider flex items-center gap-2">
                <Users className="w-4 h-4 text-brand-accent" /> Select Participants ({selectedIds.length}/{confirmedParticipants.length})
              </h3>
              <button 
                type="button"
                onClick={toggleSelectAll}
                className="text-[10px] font-black uppercase text-brand-accent hover:underline"
              >
                {selectedIds.length === filteredRecipients.length ? 'Deselect All' : 'Select All'}
              </button>
            </div>

            {/* Filter Tabs */}
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => handleFilterChange('all')}
                className={`px-3 py-1 rounded-xl text-[10px] font-black uppercase transition-all ${
                  recipientFilter === 'all' 
                    ? 'bg-brand-accent text-slate-950 font-black' 
                    : 'bg-white/5 text-slate-400 hover:text-white'
                }`}
              >
                All ({confirmedParticipants.length})
              </button>
              <button
                type="button"
                onClick={() => handleFilterChange('yahoo')}
                className={`px-3 py-1 rounded-xl text-[10px] font-black uppercase transition-all flex items-center gap-1 ${
                  recipientFilter === 'yahoo' 
                    ? 'bg-purple-500 text-white font-black' 
                    : 'bg-purple-500/10 text-purple-300 hover:bg-purple-500/20'
                }`}
              >
                🟣 Yahoo ({yahooList.length})
              </button>
              <button
                type="button"
                onClick={() => handleFilterChange('gmail')}
                className={`px-3 py-1 rounded-xl text-[10px] font-black uppercase transition-all flex items-center gap-1 ${
                  recipientFilter === 'gmail' 
                    ? 'bg-red-500 text-white font-black' 
                    : 'bg-red-500/10 text-red-300 hover:bg-red-500/20'
                }`}
              >
                🔴 Gmail ({gmailList.length})
              </button>
            </div>

            {/* Search Input */}
            <input 
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by name, email, or Lichess ID..."
              className="w-full bg-slate-950 border border-white/10 rounded-xl px-3.5 py-2 text-xs text-white placeholder:text-slate-600 focus:outline-none focus:border-brand-accent"
            />

            {/* Scrollable list of players */}
            <div className="bg-slate-950 border border-white/10 rounded-2xl h-64 overflow-y-auto p-2 space-y-1.5">
              {filteredRecipients.map(p => {
                const isSelected = selectedIds.includes(p.id);
                const isYahoo = isYahooEmail(p.email);
                const isGmail = isGmailEmail(p.email);

                return (
                  <div 
                    key={p.id}
                    onClick={() => toggleParticipant(p.id)}
                    className={`flex items-center gap-2.5 p-2 rounded-xl cursor-pointer transition-all ${
                      isSelected ? 'bg-white/10 text-white border border-white/10' : 'text-slate-500 hover:text-slate-300 bg-transparent'
                    }`}
                  >
                    <input 
                      type="checkbox"
                      checked={isSelected}
                      onChange={() => {}}
                      className="rounded border-slate-700 bg-slate-800 text-brand-accent focus:ring-brand-accent text-xs"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-bold truncate leading-tight">{p.name}</span>
                        {isYahoo && (
                          <span className="px-1.5 py-0.2 rounded bg-purple-500/20 text-purple-300 text-[8px] font-bold border border-purple-500/30 shrink-0">
                            🟣 Yahoo
                          </span>
                        )}
                        {isGmail && (
                          <span className="px-1.5 py-0.2 rounded bg-red-500/20 text-red-300 text-[8px] font-bold border border-red-500/30 shrink-0">
                            🔴 Gmail
                          </span>
                        )}
                      </div>
                      <div className="text-[10px] font-mono text-slate-500 block truncate">{p.email}</div>
                    </div>
                    {p.lichessUsername && (
                      <span className="text-[9px] font-mono bg-white/5 px-1.5 py-0.5 rounded text-amber-400">
                        @{p.lichessUsername}
                      </span>
                    )}
                  </div>
                );
              })}

              {filteredRecipients.length === 0 && (
                <div className="text-center text-slate-500 text-xs py-10">
                  No confirmed participants matched.
                </div>
              )}
            </div>
          </div>

          {/* Automated Server Dispatch Action */}
          <div className="glass-card p-6 rounded-3xl space-y-4">
            <h3 className="text-xs font-black uppercase text-slate-400 tracking-wider flex items-center gap-2">
              <Send className="w-4 h-4 text-brand-accent" /> Automated Server SMTP Dispatch
            </h3>
            
            <p className="text-slate-400 text-xs leading-relaxed">
              Dispatches multi-part HTML & plain text emails with high-priority headers to each recipient sequentially.
            </p>

            {batchLogs.length > 0 && (
              <div className="space-y-1">
                <div className="flex items-center justify-between text-[10px] font-bold text-slate-500 uppercase">
                  <span>Console Output</span>
                  <span>{batchProgress.current} / {batchProgress.total}</span>
                </div>
                <div className="bg-slate-950 border border-white/10 rounded-2xl p-3 h-32 overflow-y-auto font-mono text-[10px] text-slate-400 space-y-1">
                  {batchLogs.map((log, i) => (
                    <div key={i} className={log.startsWith('✓') ? 'text-green-400 font-bold' : log.startsWith('❌') ? 'text-red-400 font-bold' : log.startsWith('Done!') ? 'text-amber-400 font-bold' : ''}>
                      {log}
                    </div>
                  ))}
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={sendBatchServer}
              disabled={isSendingBatch || (confirmedParticipants.length === 0 && selectedIds.length === 0)}
              className="w-full py-4 bg-brand-accent hover:bg-brand-accent/90 text-slate-950 rounded-2xl font-black text-xs uppercase tracking-widest transition-all disabled:opacity-50 disabled:cursor-not-allowed shadow-xl shadow-brand-accent/20 flex items-center justify-center gap-2 cursor-pointer"
            >
              {isSendingBatch ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>Dispatching to Server ({batchProgress.current}/{batchProgress.total})...</span>
                </>
              ) : (
                <>
                  <Mail className="w-4 h-4" />
                  <span>Send Broadcast to {selectedIds.length > 0 ? selectedIds.length : confirmedParticipants.length} Player(s)</span>
                </>
              )}
            </button>
          </div>

          {/* Live Message Preview */}
          <div className="glass-card p-6 rounded-3xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-black uppercase text-slate-400 tracking-wider flex items-center gap-2">
                <Eye className="w-4 h-4 text-brand-accent" /> Live Email Preview
              </h3>
              <div className="flex gap-1 bg-slate-950 p-1 rounded-xl border border-white/10">
                <button
                  type="button"
                  onClick={() => setPreviewDevice('desktop')}
                  className={`p-1.5 rounded-lg text-xs ${previewDevice === 'desktop' ? 'bg-brand-accent text-slate-950' : 'text-slate-500'}`}
                >
                  <Monitor className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewDevice('mobile')}
                  className={`p-1.5 rounded-lg text-xs ${previewDevice === 'mobile' ? 'bg-brand-accent text-slate-950' : 'text-slate-500'}`}
                >
                  <Smartphone className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className={`mx-auto bg-slate-950 border border-white/10 rounded-2xl p-4 text-xs font-mono whitespace-pre-wrap text-slate-300 leading-relaxed ${
              previewDevice === 'mobile' ? 'max-w-[280px]' : 'w-full'
            }`}>
              <div className="pb-2 mb-2 border-b border-white/10 text-[10px] text-amber-400 font-bold">
                Subject: {getActiveSubject()}
              </div>
              {getRenderedPlainBody("John Doe")}
            </div>
          </div>

        </div>

      </div>
    </div>
  );
}
