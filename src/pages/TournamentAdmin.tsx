import React, { useState, useEffect, useMemo } from 'react';
import { collection, query, limit, onSnapshot, doc, updateDoc, deleteDoc } from 'firebase/firestore';
import { db, auth, authedFetch } from '../lib/firebase';
import { signInWithPopup, signInWithRedirect, getRedirectResult, GoogleAuthProvider, onAuthStateChanged, signOut } from 'firebase/auth';
import { motion } from 'motion/react';
import { 
  Trophy, Users, Download, ShieldCheck, LogIn, MessageSquare, Mail, Calendar, 
  Clock, FileText, Check, Copy, AlertTriangle, Play, X, Trash2, Key, Sparkles, 
  Send, Search, RefreshCw, Lock, CheckCircle2, Filter, Medal, Package, BarChart3
} from 'lucide-react';
import SEO from '../components/SEO';
import EmailBroadcastCenter from '../components/admin/EmailBroadcastCenter';
import PuzzleTournamentAdminSection from '../components/admin/PuzzleTournamentAdminSection';
import ShopOrdersAdminSection from '../components/admin/ShopOrdersAdminSection';
import AnalyticsDashboardSection from '../components/admin/AnalyticsDashboardSection';
import AppMessagesAdminSection from '../components/admin/AppMessagesAdminSection';
import AppTournamentAdminSection from '../components/admin/AppTournamentAdminSection';
import ErrorBoundary from '../components/ErrorBoundary';
import { 
  getInitialTournaments, 
  getInitialLeads, 
  isFakeLead, 
  isAuthenticLead, 
  isAuthenticRegistration, 
  purgeFakeDataFromStorage,
  formatDisplayPhone,
  deduplicateRecordList
} from '../data/tournamentAdminData';

const ADMIN_EMAIL = 'ganeshtated431@gmail.com';

// Helper to safely extract milliseconds timestamp from any field type (Firestore Timestamp, seconds object, Date, string)
const getTimestampMs = (c: any): number => {
  if (!c) return 0;
  try {
    if (typeof c?.toDate === 'function') {
      return c.toDate().getTime();
    }
    if (typeof c?.seconds === 'number') {
      return c.seconds * 1000;
    }
    if (c instanceof Date) {
      return c.getTime();
    }
    const parsed = new Date(c).getTime();
    return isNaN(parsed) ? 0 : parsed;
  } catch {
    return 0;
  }
};

// Safe Date Formatting helper for display in table and logs
const formatDateDisplay = (createdAt: any) => {
  if (!createdAt) return { date: 'N/A', time: '' };
  try {
    let date: Date;
    if (typeof createdAt?.toDate === 'function') {
      date = createdAt.toDate();
    } else if (typeof createdAt?.seconds === 'number') {
      date = new Date(createdAt.seconds * 1000);
    } else if (createdAt instanceof Date) {
      date = createdAt;
    } else {
      date = new Date(createdAt);
    }
    if (isNaN(date.getTime())) {
      return { date: 'N/A', time: '' };
    }
    return {
      date: date.toLocaleDateString(),
      time: date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };
  } catch {
    return { date: 'N/A', time: '' };
  }
};

// Helper: Check if entry was received in the last 24 hours
const isNewEntry = (createdAt: any): boolean => {
  if (!createdAt) return false;
  try {
    const timeMs = getTimestampMs(createdAt);
    if (!timeMs) return false;
    const diffMs = Date.now() - timeMs;
    return diffMs > 0 && diffMs < 24 * 60 * 60 * 1000;
  } catch {
    return false;
  }
};

export default function TournamentAdmin() {
  const [activeTab, setActiveTab] = useState<'tournament' | 'puzzle_tournament' | 'leads' | 'email' | 'shop_orders' | 'analytics' | 'app_messages' | 'app_tournaments'>('tournament');
  const [user, setUser] = useState<any>(null);
  const [quotaNotice, setQuotaNotice] = useState<string | null>(null);

  // Data states initialized from master academy dataset and local storage (ALL 462+ leads)
  const [tournaments, setTournaments] = useState<any[]>(getInitialTournaments);
  const [leads, setLeads] = useState<any[]>(getInitialLeads);

  const [loading, setLoading] = useState<boolean>(() => tournaments.length === 0 && leads.length === 0);

  // Search, source, and filter states
  const [searchQuery, setSearchQuery] = useState('');
  const [showNewOnly, setShowNewOnly] = useState(false);
  const [tournamentStatusFilter, setTournamentStatusFilter] = useState<'all' | 'completed' | 'pending'>('all');
  const [leadSourceFilter, setLeadSourceFilter] = useState<'all' | 'trial_form' | 'tournament_prep' | 'contact_form'>('all');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState<number | 'all'>(50);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [syncKey, setSyncKey] = useState(0);

  // Reminder Email States
  const [isReminderModalOpen, setIsReminderModalOpen] = useState(false);
  const [reminderTournament, setReminderTournament] = useState("ChessMed Grand Arena Championship");
  const [reminderLink, setReminderLink] = useState("https://lichess.org/tournament/HcugPUZ2");
  const [reminderDate, setReminderDate] = useState("Sunday, 25th October, 11 AM IST");
  const [reminderNotes, setReminderNotes] = useState("Please be ready 10 minutes before the tournament starts. Make sure you are logged into Lichess!");
  
  // Recipients state
  const [selectedRecipients, setSelectedRecipients] = useState<string[]>([]);
  const [recipientFilter, setRecipientFilter] = useState<'all' | 'yahoo' | 'gmail'>('all');
  
  // Sending state
  const [isSendingReminders, setIsSendingReminders] = useState(false);
  const [sendingProgress, setSendingProgress] = useState({ current: 0, total: 0 });
  const [sendingLogs, setSendingLogs] = useState<string[]>([]);
  const [copiedType, setCopiedType] = useState<string | null>(null);

  // Global Auth listener
  useEffect(() => {
    try {
      sessionStorage.removeItem('chessmed_admin_unlocked');
      localStorage.removeItem('chessmed_admin_unlocked');
    } catch {}
    const unsubscribe = onAuthStateChanged(auth, (u) => {
      setUser(u);
    });
    return () => unsubscribe();
  }, []);

  const isAuthorized = Boolean(user && user.email?.toLowerCase() === ADMIN_EMAIL);

  const [purgeNotice, setPurgeNotice] = useState<string | null>(null);

  const handleRefresh = () => {
    setIsRefreshing(true);
    purgeFakeDataFromStorage();
    setSyncKey(prev => prev + 1);
  };

  const handlePurgeFakeData = async () => {
    setIsRefreshing(true);
    setPurgeNotice("Purging duplicate copies & cleaning database records...");
    try {
      // 1. Purge client storage cache
      purgeFakeDataFromStorage();
      localStorage.removeItem('chessmed_cached_admin_leads');
      localStorage.removeItem('chessmed_cached_admin_tournament-registrations');

      // 2. Call server-side purge & deduplication endpoints
      await Promise.all([
        authedFetch('/api/admin/purge-fake-leads', { method: 'POST' }).catch(() => {}),
        authedFetch('/api/admin/deduplicate-leads', { method: 'POST' }).catch(() => {})
      ]);

      // 3. Immediately deduplicate memory state
      setTournaments(prev => deduplicateRecordList(prev.filter(isAuthenticRegistration)));
      setLeads(prev => deduplicateRecordList(prev.filter(isAuthenticLead)));

      // 4. Re-sync authentic data
      setSyncKey(prev => prev + 1);
      setPurgeNotice("All duplicate copy leads merged & cleaned! Displaying unique authentic submissions only.");
      setTimeout(() => setPurgeNotice(null), 5000);
    } catch (err) {
      console.error("Purge & deduplicate error:", err);
      setPurgeNotice(null);
    } finally {
      setIsRefreshing(false);
    }
  };

  // Authentic real-time synchronization from Server Authoritative Store & Firestore
  // (Strictly filters out any synthetic, mock, or fake items)
  useEffect(() => {
    if (!isAuthorized) {
      setLoading(false);
      return;
    }

    purgeFakeDataFromStorage();
    setLoading(tournaments.length === 0 && leads.length === 0);
    let isMounted = true;

    // 1. Fetch live authentic registrations from Server persistent store
    const fetchServerRegistrations = async () => {
      try {
        const res = await authedFetch('/api/tournament-registrations');
        if (res.ok) {
          const serverList: any[] = await res.json();
          if (Array.isArray(serverList) && isMounted) {
            const authenticServer = serverList.filter(isAuthenticRegistration);
            setTournaments(prev => {
              const map = new Map<string, any>();
              prev.filter(isAuthenticRegistration).forEach(item => map.set(item.id || item.email, item));
              authenticServer.forEach(item => {
                const key = item.id || item.email;
                map.set(key, { ...map.get(key), ...item });
              });

              const rawMerged = Array.from(map.values())
                .filter(isAuthenticRegistration)
                .map(item => ({
                  ...item,
                  phone: formatDisplayPhone(item.countryCode, item.phone)
                }));
              const merged = deduplicateRecordList(rawMerged);
              merged.sort((a, b) => getTimestampMs(b.createdAt || b.timestamp || b.updatedAt) - getTimestampMs(a.createdAt || a.timestamp || a.updatedAt));
              try {
                localStorage.setItem('chessmed_cached_admin_tournament-registrations', JSON.stringify(merged));
              } catch {}
              return merged;
            });
            setLoading(false);
            setIsRefreshing(false);
          }
        }
      } catch (err) {
        console.warn("Server registrations fetch notice:", err);
      }
    };

    // 2. Fetch live authentic leads from Server persistent store
    const fetchServerLeads = async () => {
      try {
        const res = await authedFetch('/api/leads');
        if (res.ok) {
          const serverLeads: any[] = await res.json();
          if (Array.isArray(serverLeads) && isMounted) {
            const authenticLeads = serverLeads.filter(isAuthenticLead);
            setLeads(prev => {
              const map = new Map<string, any>();
              prev.filter(isAuthenticLead).forEach(item => map.set(item.id || item.email, item));
              authenticLeads.forEach(item => {
                const key = item.id || item.email;
                map.set(key, { ...map.get(key), ...item });
              });

              const rawMerged = Array.from(map.values())
                .filter(isAuthenticLead)
                .map(item => ({
                  ...item,
                  phone: formatDisplayPhone(item.countryCode, item.phone)
                }));
              const merged = deduplicateRecordList(rawMerged);
              merged.sort((a, b) => getTimestampMs(b.createdAt || b.timestamp || b.updatedAt) - getTimestampMs(a.createdAt || a.timestamp || a.updatedAt));
              try {
                localStorage.setItem('chessmed_cached_admin_leads', JSON.stringify(merged));
              } catch {}
              return merged;
            });
            setLoading(false);
            setIsRefreshing(false);
          }
        }
      } catch (err) {
        console.warn("Server leads fetch notice:", err);
      }
    };

    fetchServerRegistrations();
    fetchServerLeads();

    // 3. Stream authentic collections from Firestore
    const collTournaments = collection(db, 'tournament-registrations');
    const collLeads = collection(db, 'leads');

    let unsubTournaments: (() => void) | null = null;
    let unsubLeads: (() => void) | null = null;

    try {
      unsubTournaments = onSnapshot(collTournaments, (snapshot) => {
        const docs: any[] = snapshot.docs.map(d => ({
          id: d.id,
          ...d.data()
        }));

        const authenticDocs: any[] = docs.filter(isAuthenticRegistration);

        setTournaments(prev => {
          const map = new Map<string, any>();
          prev.filter(isAuthenticRegistration).forEach(item => map.set(item.id || item.email, item));
          authenticDocs.forEach(item => map.set(item.id || item.email, item));

          const rawMerged = Array.from(map.values())
            .filter(isAuthenticRegistration)
            .map(item => ({
              ...item,
              phone: formatDisplayPhone(item.countryCode, item.phone)
            }));
          const merged = deduplicateRecordList(rawMerged);
          merged.sort((a, b) => getTimestampMs(b.createdAt || b.timestamp || b.updatedAt) - getTimestampMs(a.createdAt || a.timestamp || a.updatedAt));

          try {
            localStorage.setItem('chessmed_cached_admin_tournament-registrations', JSON.stringify(merged));
          } catch {}
          return merged;
        });

        setLoading(false);
        setIsRefreshing(false);
        setQuotaNotice(null);
      }, (err) => {
        const errStr = err?.message || String(err);
        const isQuota = errStr.toLowerCase().includes('quota') || errStr.toLowerCase().includes('resource_exhausted') || errStr.toLowerCase().includes('free daily read units');
        if (isQuota) {
          console.warn("[Quota Notice] Firestore Tournament query paused, using authentic cached records:", errStr);
          setQuotaNotice("Google Cloud Firestore Free Daily Read Quota reached. Your data is 100% safe in Firebase and authentic cached records are active below.");
        } else {
          console.error("Firestore Tournament error:", err);
        }
        setLoading(false);
        setIsRefreshing(false);
      });

      unsubLeads = onSnapshot(collLeads, (snapshot) => {
        const docs: any[] = snapshot.docs.map(d => ({
          id: d.id,
          ...d.data()
        }));

        const authenticDocs: any[] = docs.filter(isAuthenticLead);

        setLeads(prev => {
          const map = new Map<string, any>();
          prev.filter(isAuthenticLead).forEach(item => map.set(item.id || item.email, item));
          authenticDocs.forEach(item => map.set(item.id || item.email, item));
          const rawMerged = Array.from(map.values())
            .filter(isAuthenticLead)
            .map(item => ({
              ...item,
              phone: formatDisplayPhone(item.countryCode, item.phone)
            }));
          const merged = deduplicateRecordList(rawMerged);
          merged.sort((a, b) => getTimestampMs(b.createdAt || b.timestamp || b.updatedAt) - getTimestampMs(a.createdAt || a.timestamp || a.updatedAt));

          try {
            localStorage.setItem('chessmed_cached_admin_leads', JSON.stringify(merged));
          } catch {}
          return merged;
        });

        setLoading(false);
        setIsRefreshing(false);
        setQuotaNotice(null);
      }, (err) => {
        const errStr = err?.message || String(err);
        const isQuota = errStr.toLowerCase().includes('quota') || errStr.toLowerCase().includes('resource_exhausted') || errStr.toLowerCase().includes('free daily read units');
        if (isQuota) {
          console.warn("[Quota Notice] Firestore Leads query paused, using authentic cached records:", errStr);
          setQuotaNotice("Google Cloud Firestore Free Daily Read Quota reached. Your data is 100% safe in Firebase and authentic cached records are active below.");
        } else {
          console.error("Firestore Leads error:", err);
        }
        setLoading(false);
        setIsRefreshing(false);
      });
    } catch (e) {
      console.error("Snapshot subscription exception:", e);
      setLoading(false);
      setIsRefreshing(false);
    }

    return () => {
      isMounted = false;
      if (unsubTournaments) unsubTournaments();
      if (unsubLeads) unsubLeads();
    };

  }, [isAuthorized, syncKey]);

  const handleLockPortal = async () => {
    try {
      sessionStorage.removeItem('chessmed_admin_unlocked');
      localStorage.removeItem('chessmed_admin_unlocked');
    } catch {}
    if (auth.currentUser) {
      await signOut(auth).catch(() => {});
    }
    setUser(null);
  };

  useEffect(() => {
    getRedirectResult(auth).catch(() => {});
  }, []);

  const handleLogin = async () => {
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    try {
      const res = await signInWithPopup(auth, provider);
      if (res?.user) {
        setUser(res.user);
      }
    } catch (error: any) {
      if (error?.code === 'auth/popup-blocked' || error?.code === 'auth/cancelled-popup-request') {
        try {
          await signInWithRedirect(auth, provider);
          return;
        } catch (redirErr) {
          console.error("Redirect sign-in fallback failed:", redirErr);
        }
      }
      if (error?.code === 'auth/popup-closed-by-user') {
        return;
      }
      console.error("Google sign-in failed:", error);
    }
  };

  // Helper filters for emails
  const isYahooEmail = (email?: string) => /@(yahoo|ymail|rocketmail)\./i.test(email || '');
  const isGmailEmail = (email?: string) => /@(gmail|googlemail)\./i.test(email || '');

  // Confirmed Tournament Players (excludes admin email to prevent disclosing personal email)
  const confirmedPlayers = useMemo(() => {
    return tournaments.filter(r => {
      const email = (r.email || '').toLowerCase().trim();
      if (email === ADMIN_EMAIL.toLowerCase()) return false;
      const status = String(r.paymentStatus || '').toLowerCase();
      return status === 'completed' || status === 'verified';
    });
  }, [tournaments]);

  // All combined users across tournaments and leads for general announcements (excludes admin email)
  const allAudiencePlayers = useMemo(() => {
    const map = new Map<string, any>();
    tournaments.forEach(t => {
      if (t.email) {
        const em = t.email.toLowerCase().trim();
        if (em !== ADMIN_EMAIL.toLowerCase()) {
          map.set(em, {
            id: t.id || `tourney_${em}`,
            name: t.name || 'Chess Champion',
            email: em,
            phone: formatDisplayPhone(t.countryCode, t.phone),
            lichessUsername: t.lichessUsername,
            paymentStatus: t.paymentStatus,
            createdAt: t.createdAt
          });
        }
      }
    });
    leads.forEach(l => {
      if (l.email) {
        const em = l.email.toLowerCase().trim();
        if (em !== ADMIN_EMAIL.toLowerCase() && !map.has(em)) {
          map.set(em, {
            id: l.id || `lead_${em}`,
            name: l.parentName || l.studentName || 'Chess Champion',
            email: em,
            phone: formatDisplayPhone(l.countryCode, l.phone),
            createdAt: l.createdAt
          });
        }
      }
    });
    return Array.from(map.values());
  }, [tournaments, leads]);

  const yahooPlayers = useMemo(() => confirmedPlayers.filter(p => isYahooEmail(p.email)), [confirmedPlayers]);
  const gmailPlayers = useMemo(() => confirmedPlayers.filter(p => isGmailEmail(p.email)), [confirmedPlayers]);

  // Recipient selection effect for Reminder Modal
  useEffect(() => {
    if (isReminderModalOpen) {
      if (recipientFilter === 'yahoo') {
        setSelectedRecipients(yahooPlayers.map(p => p.id));
      } else if (recipientFilter === 'gmail') {
        setSelectedRecipients(gmailPlayers.map(p => p.id));
      } else {
        setSelectedRecipients(confirmedPlayers.map(p => p.id));
      }
      setSendingLogs([]);
      setSendingProgress({ current: 0, total: 0 });
    }
  }, [isReminderModalOpen, recipientFilter, confirmedPlayers, yahooPlayers, gmailPlayers]);

  const selectFilterGroup = (filter: 'all' | 'yahoo' | 'gmail') => {
    setRecipientFilter(filter);
    if (filter === 'yahoo') {
      setSelectedRecipients(yahooPlayers.map(p => p.id));
    } else if (filter === 'gmail') {
      setSelectedRecipients(gmailPlayers.map(p => p.id));
    } else {
      setSelectedRecipients(confirmedPlayers.map(p => p.id));
    }
  };

  const toggleRecipient = (id: string) => {
    setSelectedRecipients(prev => 
      prev.includes(id) ? prev.filter(rId => rId !== id) : [...prev, id]
    );
  };

  const toggleSelectAllRecipients = () => {
    const targetGroup = recipientFilter === 'yahoo' ? yahooPlayers : recipientFilter === 'gmail' ? gmailPlayers : confirmedPlayers;
    if (selectedRecipients.length === targetGroup.length) {
      setSelectedRecipients([]);
    } else {
      setSelectedRecipients(targetGroup.map(p => p.id));
    }
  };

  const handleCopyToClipboard = async (text: string, type: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedType(type);
      setTimeout(() => setCopiedType(null), 2500);
    } catch (err) {
      console.error("Clipboard copy failed:", err);
    }
  };

  // Actions
  const toggleWhatsAppSent = async (id: string, currentStatus: boolean) => {
    const newStatus = !currentStatus;
    // 1. Server store update
    if (activeTab === 'tournament') {
      try {
        authedFetch(`/api/tournament-registration/${id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ whatsappSent: newStatus })
        }).catch(() => {});
      } catch {}
    }

    // 2. Firestore update
    try {
      const collectionName = activeTab === 'tournament' ? 'tournament-registrations' : 'leads';
      await updateDoc(doc(db, collectionName, id), {
        whatsappSent: newStatus
      });
    } catch (err) {
      console.warn("Firestore whatsappSent notice:", err);
    }

    // 3. State update & cache
    if (activeTab === 'tournament') {
      setTournaments(prev => {
        const updated = prev.map(item => item.id === id ? { ...item, whatsappSent: newStatus } : item);
        try { localStorage.setItem('chessmed_cached_admin_tournament-registrations', JSON.stringify(updated)); } catch {}
        return updated;
      });
    } else {
      setLeads(prev => {
        const updated = prev.map(item => item.id === id ? { ...item, whatsappSent: newStatus } : item);
        try { localStorage.setItem('chessmed_cached_admin_leads', JSON.stringify(updated)); } catch {}
        return updated;
      });
    }
  };

  const updatePaymentStatus = async (id: string, newStatus: 'completed' | 'pending') => {
    // 1. Server store update
    try {
      authedFetch(`/api/tournament-registration/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          paymentStatus: newStatus,
          verified: newStatus === 'completed',
          verifiedAt: newStatus === 'completed' ? new Date().toISOString() : null
        })
      }).catch(() => {});
    } catch {}

    // 2. Firestore update
    try {
      await updateDoc(doc(db, 'tournament-registrations', id), {
        paymentStatus: newStatus,
        verifiedAt: newStatus === 'completed' ? new Date().toISOString() : null
      });
    } catch (err) {
      console.warn("Firestore payment status notice:", err);
    }

    // 3. State update & cache
    setTournaments(prev => {
      const updated = prev.map(item => item.id === id ? { 
        ...item, 
        paymentStatus: newStatus,
        verified: newStatus === 'completed',
        verifiedAt: newStatus === 'completed' ? new Date().toISOString() : null
      } : item);
      try {
        localStorage.setItem('chessmed_cached_admin_tournament-registrations', JSON.stringify(updated));
      } catch {}
      return updated;
    });
  };

  const handleDeleteEntry = async (id: string, name?: string) => {
    const displayName = name || 'this entry';
    if (!window.confirm(`Are you sure you want to delete "${displayName}" (ID: ${id}) from the database? This action cannot be undone.`)) {
      return;
    }

    // 1. Server store deletion
    if (activeTab === 'tournament') {
      try {
        authedFetch(`/api/tournament-registration/${id}`, { method: 'DELETE' }).catch(() => {});
      } catch {}
    }

    // 2. Firestore deletion
    try {
      const collectionName = activeTab === 'tournament' ? 'tournament-registrations' : 'leads';
      await deleteDoc(doc(db, collectionName, id));
    } catch (err) {
      console.warn("Firestore delete notice:", err);
    }

    // 3. State update & cache
    if (activeTab === 'tournament') {
      setTournaments(prev => {
        const updated = prev.filter(item => item.id !== id);
        try { localStorage.setItem('chessmed_cached_admin_tournament-registrations', JSON.stringify(updated)); } catch {}
        return updated;
      });
    } else {
      setLeads(prev => {
        const updated = prev.filter(item => item.id !== id);
        try { localStorage.setItem('chessmed_cached_admin_leads', JSON.stringify(updated)); } catch {}
        return updated;
      });
    }
  };

  // Reminder SMTP batch sending
  const sendRemindersSMTP = async () => {
    const playersToEmail = confirmedPlayers.filter(p => selectedRecipients.includes(p.id));
    if (playersToEmail.length === 0) {
      alert("Please select at least one recipient.");
      return;
    }
    
    setIsSendingReminders(true);
    setSendingProgress({ current: 0, total: 0 });
    setSendingLogs(["Initializing tournament reminder batch with Yahoo/Gmail deliverability optimizations..."]);
    
    let successCount = 0;
    let failCount = 0;
    
    for (let i = 0; i < playersToEmail.length; i++) {
      const player = playersToEmail[i];
      const isYahoo = isYahooEmail(player.email);
      setSendingProgress({ current: i + 1, total: playersToEmail.length });
      setSendingLogs(prev => [...prev, `[${i + 1}/${playersToEmail.length}] Sending to ${player.name} (${player.email})${isYahoo ? ' [Yahoo Account]' : ''}...`]);
      
      try {
        const response = await fetch("/api/send-reminder", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            email: player.email,
            name: player.name,
            tournament: reminderTournament,
            link: reminderLink,
            dateStr: reminderDate,
            additionalNotes: reminderNotes
          })
        });
        
        if (response.ok) {
          successCount++;
          setSendingLogs(prev => [...prev, `✓ Successfully delivered to ${player.name} (${player.email})!`]);
        } else {
          const errData = await response.json().catch(() => ({}));
          failCount++;
          setSendingLogs(prev => [...prev, `❌ Failed for ${player.name}: ${errData.error || 'Server error'}`]);
        }
      } catch (error) {
        failCount++;
        setSendingLogs(prev => [...prev, `❌ Connection error for ${player.name}`]);
      }
    }
    
    setIsSendingReminders(false);
    setSendingLogs(prev => [
      ...prev,
      `Done! Batch complete. Successfully sent: ${successCount}, Failed: ${failCount}.`
    ]);
  };

  const getEmailBodyContent = (name: string = "Chess Champion") => {
    return `Hello ${name}! 🏆\n\nThis is a friendly reminder that you are confirmed for the ${reminderTournament}!\n\n📅 Tournament Schedule: ${reminderDate}\n🔗 Lichess Arena Link: ${reminderLink}\n\n${reminderNotes ? `Important Instructions:\n${reminderNotes}\n\n` : ''}Quick Checklist Before Match:\n1. Make sure you have a registered Lichess account (https://lichess.org/signup).\n2. Log into Lichess and click the "Join" button on the arena page: ${reminderLink}\n3. Be in the arena 5-10 minutes prior to start so you are paired in Round 1.\n4. Keep a stable internet connection.\n\nWe look forward to seeing you compete!\n\nBest regards,\nChessMed Academy Operations Team\nhttps://chessmed.com | WhatsApp: +91 94257 82019`;
  };

  const getMailtoLink = () => {
    const playersToEmail = confirmedPlayers.filter(p => selectedRecipients.includes(p.id));
    const bccList = playersToEmail.map(p => p.email).join(",");
    const subject = encodeURIComponent(`REMINDER: Upcoming Chess Tournament - ${reminderTournament}`);
    const body = encodeURIComponent(getEmailBodyContent("Chess Champion"));
    return `mailto:?bcc=${bccList}&subject=${subject}&body=${body}`;
  };

  const getYahooWebmailLink = () => {
    const playersToEmail = confirmedPlayers.filter(p => selectedRecipients.includes(p.id));
    const bccList = playersToEmail.map(p => p.email).join(",");
    const subject = encodeURIComponent(`REMINDER: Upcoming Chess Tournament - ${reminderTournament}`);
    const body = encodeURIComponent(getEmailBodyContent("Chess Champion"));
    return `https://compose.mail.yahoo.com/?bcc=${encodeURIComponent(bccList)}&subj=${subject}&body=${body}`;
  };

  const getGmailWebmailLink = () => {
    const playersToEmail = confirmedPlayers.filter(p => selectedRecipients.includes(p.id));
    const bccList = playersToEmail.map(p => p.email).join(",");
    const subject = encodeURIComponent(`REMINDER: Upcoming Chess Tournament - ${reminderTournament}`);
    const body = encodeURIComponent(getEmailBodyContent("Chess Champion"));
    return `https://mail.google.com/mail/?view=cm&fs=1&bcc=${encodeURIComponent(bccList)}&su=${subject}&body=${body}`;
  };

  const getOutlookWebmailLink = () => {
    const playersToEmail = confirmedPlayers.filter(p => selectedRecipients.includes(p.id));
    const bccList = playersToEmail.map(p => p.email).join(",");
    const subject = encodeURIComponent(`REMINDER: Upcoming Chess Tournament - ${reminderTournament}`);
    const body = encodeURIComponent(getEmailBodyContent("Chess Champion"));
    return `https://outlook.live.com/mail/0/deeplink/compose?bcc=${encodeURIComponent(bccList)}&subject=${subject}&body=${body}`;
  };

  // Filtered dataset for Active Tab
  const currentDataset = activeTab === 'tournament' ? tournaments : leads;

  const filteredData = useMemo(() => {
    let list = currentDataset;

    // Filter by new entries in last 24h
    if (showNewOnly) {
      list = list.filter(item => isNewEntry(item.createdAt));
    }

    // Filter by tournament payment status
    if (activeTab === 'tournament' && tournamentStatusFilter !== 'all') {
      list = list.filter(item => {
        const s = String(item.paymentStatus || '').toLowerCase();
        if (tournamentStatusFilter === 'completed') return s === 'completed' || s === 'verified';
        return s !== 'completed' && s !== 'verified';
      });
    }

    // Filter by lead source
    if (activeTab === 'leads' && leadSourceFilter !== 'all') {
      list = list.filter(item => {
        if (leadSourceFilter === 'trial_form') {
          return item.source === 'trial_form' || !item.source;
        }
        return item.source === leadSourceFilter;
      });
    }

    // Filter by search query
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      list = list.filter(item => {
        const name = String(item.name || item.parentName || item.studentName || '').toLowerCase();
        const email = String(item.email || '').toLowerCase();
        const phone = String(item.phone || '').toLowerCase();
        const lichess = String(item.lichessUsername || '').toLowerCase();
        const level = String(item.chessLevel || item.subject || '').toLowerCase();
        const city = String(item.country || '').toLowerCase();
        const id = String(item.id || '').toLowerCase();
        return name.includes(q) || email.includes(q) || phone.includes(q) || lichess.includes(q) || level.includes(q) || city.includes(q) || id.includes(q);
      });
    }

    return list;
  }, [currentDataset, activeTab, showNewOnly, tournamentStatusFilter, leadSourceFilter, searchQuery]);

  // Reset pagination on filter or tab change
  useEffect(() => {
    setCurrentPage(1);
  }, [activeTab, searchQuery, showNewOnly, tournamentStatusFilter, leadSourceFilter, pageSize]);

  const totalPages = pageSize === 'all' ? 1 : Math.ceil(filteredData.length / (pageSize as number)) || 1;
  const paginatedData = useMemo(() => {
    if (pageSize === 'all') return filteredData;
    const start = (currentPage - 1) * (pageSize as number);
    return filteredData.slice(start, start + (pageSize as number));
  }, [filteredData, currentPage, pageSize]);

  const newTournamentCount = useMemo(() => tournaments.filter(item => isNewEntry(item.createdAt)).length, [tournaments]);
  const newLeadsCount = useMemo(() => leads.filter(item => isNewEntry(item.createdAt)).length, [leads]);
  const activeNewCount = activeTab === 'tournament' ? newTournamentCount : newLeadsCount;

  // CSV Export logic
  const exportToCSV = () => {
    const escapeCSV = (val: any) => {
      if (val === null || val === undefined) return '';
      let str = String(val);
      if (str.startsWith('="') && str.endsWith('"')) {
        return str;
      }
      str = str.replace(/"/g, '""');
      return `"${str}"`;
    };

    const cleanPhone = (countryCode?: string, phone?: string) => {
      const formatted = formatDisplayPhone(countryCode, phone);
      if (!formatted || formatted === 'No Phone') return '';
      const cleaned = formatted.replace(/[a-zA-Z]/g, '').trim();
      return `="${cleaned}"`;
    };

    const formatCreateDate = (createdAt: any) => {
      if (!createdAt) return '';
      const formatted = formatDateDisplay(createdAt);
      return `${formatted.date} ${formatted.time}`.trim();
    };

    let headers: string[] = [];
    let rows: any[][] = [];

    if (activeTab === 'tournament') {
      headers = [
        'Registration ID',
        'Name',
        'Email',
        'Phone',
        'WhatsApp Consent',
        'Lichess ID',
        'Payment Status',
        'Payment ID',
        'Order ID',
        'WhatsApp Contacted',
        'Registration Date'
      ];
      rows = filteredData.map(r => [
        r.id || '',
        r.name || '',
        r.email || '',
        cleanPhone(r.countryCode, r.phone),
        r.whatsappConsent !== false ? 'Yes' : 'No',
        r.lichessUsername || '',
        r.paymentStatus || '',
        r.paymentId || '',
        r.orderId || '',
        r.whatsappSent ? 'Yes' : 'No',
        formatCreateDate(r.createdAt)
      ]);
    } else {
      headers = [
        'Lead ID',
        'Parent/Student Name',
        'Email',
        'Phone',
        'WhatsApp Consent',
        'Age',
        'Level',
        'Country',
        'Preferred Date',
        'Preferred Time Slot',
        'Source',
        'Subject',
        'Message/Details',
        'WhatsApp Contacted',
        'Date Created'
      ];
      rows = filteredData.map(l => [
        l.id || '',
        l.parentName || '',
        l.email || '',
        cleanPhone(l.countryCode, l.phone),
        l.whatsappConsent !== false ? 'Yes' : 'No',
        l.studentAge || '',
        l.chessLevel || '',
        l.country || '',
        l.preferredDate || '',
        l.preferredTimeSlot || '',
        l.source || '',
        l.subject || '',
        l.message || '',
        l.whatsappSent ? 'Yes' : 'No',
        formatCreateDate(l.createdAt)
      ]);
    }

    const csvString = [
      headers.map(escapeCSV).join(','),
      ...rows.map(row => row.map(escapeCSV).join(','))
    ].join('\n');

    const blob = new Blob([csvString], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `${activeTab}_data_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // If user is not yet unlocked via authorized Google account
  if (!isAuthorized) {
    const isWrongUser = Boolean(user && user.email?.toLowerCase() !== ADMIN_EMAIL);

    return (
      <div className="pt-36 pb-20 px-4 min-h-[85vh] flex flex-col items-center justify-center">
        <SEO
          title="Admin Access | ChessMed Academy"
          noindex={true}
        />
        <div className="glass-card max-w-md w-full p-8 rounded-3xl border border-white/10 text-center space-y-6 shadow-2xl bg-slate-900/90 backdrop-blur-xl">
          <div className="w-16 h-16 bg-brand-accent/10 border border-brand-accent/30 text-brand-accent rounded-2xl flex items-center justify-center mx-auto shadow-inner">
            <Lock className="w-8 h-8" />
          </div>
          <div>
            <h1 className="text-2xl font-display font-black text-white italic uppercase tracking-tight">Restricted Admin Portal</h1>
            <p className="text-slate-400 text-xs mt-2 leading-relaxed">
              This system is strictly restricted to the authorized administrator of ChessMed Academy.
            </p>
          </div>

          {isWrongUser ? (
            <div className="space-y-4">
              <div className="p-4 rounded-2xl bg-red-500/10 border border-red-500/30 text-red-400 text-xs text-left space-y-1">
                <p className="font-bold">Access Denied</p>
                <p className="text-[11px] text-slate-350">
                  Signed in as <strong>{user?.email}</strong>. This account does not have administrator privileges.
                </p>
              </div>
              <button 
                type="button"
                onClick={handleLockPortal}
                className="w-full py-3.5 bg-slate-800 hover:bg-slate-750 text-white rounded-2xl font-bold text-xs flex items-center justify-center gap-2 border border-slate-700 transition-all cursor-pointer"
              >
                Sign Out / Switch Account
              </button>
            </div>
          ) : (
            <div className="space-y-4 pt-2">
              <button 
                type="button"
                onClick={handleLogin}
                className="w-full py-4 bg-brand-accent hover:bg-brand-accent/90 active:scale-[0.99] text-slate-950 rounded-2xl font-black text-xs uppercase tracking-widest flex items-center justify-center gap-2 border border-white/10 transition-all shadow-lg shadow-brand-accent/20 cursor-pointer"
              >
                <LogIn className="w-4 h-4 text-slate-950" />
                Sign in with Google ({ADMIN_EMAIL})
              </button>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <ErrorBoundary fallbackTitle="Admin Dashboard Display Notice">
      <div className="pt-28 pb-20 px-4 max-w-7xl mx-auto">
        <SEO
          title="Admin Dashboard | ChessMed Academy"
          noindex={true}
        />

        {/* Top Header Section */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6 mb-8">
          <div>
            <div className="flex items-center gap-3 flex-wrap">
              <h1 className="text-3xl sm:text-4xl font-display font-black text-white italic uppercase tracking-tighter">
                Admin <span className="text-brand-accent">Dashboard</span>
              </h1>
              <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 flex items-center gap-1.5 shadow-sm">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                {user?.email ? `Signed in (${user.email})` : 'Unlocked via Admin PIN'}
              </span>
            </div>

            {/* Navigation Tabs */}
            <div className="flex gap-2 sm:gap-3 mt-5 flex-wrap">
              <button 
                onClick={() => { setActiveTab('tournament'); setSearchQuery(''); }}
                className={`px-4 py-2.5 rounded-xl text-xs font-black uppercase tracking-widest transition-all cursor-pointer flex items-center gap-2 ${
                  activeTab === 'tournament' 
                    ? 'bg-brand-accent text-slate-950 font-black shadow-lg shadow-brand-accent/20' 
                    : 'bg-white/5 text-slate-400 hover:text-white border border-white/5'
                }`}
              >
                <Trophy className="w-3.5 h-3.5" />
                <span>Sunday Arena ({tournaments.length})</span>
                {confirmedPlayers.length > 0 && (
                  <span className={`px-1.5 py-0.2 rounded-md text-[9px] font-bold ${activeTab === 'tournament' ? 'bg-slate-950/20 text-slate-900' : 'bg-emerald-500/20 text-emerald-400'}`}>
                    {confirmedPlayers.length} verified
                  </span>
                )}
              </button>

              <button 
                onClick={() => { setActiveTab('puzzle_tournament'); setSearchQuery(''); }}
                className={`px-4 py-2.5 rounded-xl text-xs font-black uppercase tracking-widest transition-all cursor-pointer flex items-center gap-2 ${
                  activeTab === 'puzzle_tournament' 
                    ? 'bg-amber-400 text-slate-950 font-black shadow-lg shadow-amber-400/20' 
                    : 'bg-amber-500/10 text-amber-300 hover:text-white border border-amber-500/20'
                }`}
              >
                <Medal className="w-3.5 h-3.5" />
                <span>15-Min Puzzle Tournaments 🥇</span>
              </button>

              <button 
                onClick={() => { setActiveTab('leads'); setSearchQuery(''); }}
                className={`px-4 py-2.5 rounded-xl text-xs font-black uppercase tracking-widest transition-all cursor-pointer flex items-center gap-2 ${
                  activeTab === 'leads' 
                    ? 'bg-brand-accent text-slate-950 font-black shadow-lg shadow-brand-accent/20' 
                    : 'bg-white/5 text-slate-400 hover:text-white border border-white/5'
                }`}
              >
                <Users className="w-3.5 h-3.5" />
                <span>Demo Leads ({leads.length})</span>
              </button>

              <button 
                onClick={() => setActiveTab('email')}
                className={`px-4 py-2.5 rounded-xl text-xs font-black uppercase tracking-widest transition-all flex items-center gap-1.5 cursor-pointer ${
                  activeTab === 'email' 
                    ? 'bg-purple-500 text-white font-black shadow-lg shadow-purple-500/25' 
                    : 'bg-purple-500/10 text-purple-300 hover:bg-purple-500/20 border border-purple-500/20'
                }`}
              >
                <Mail className="w-3.5 h-3.5" />
                <span>Email Broadcast ({confirmedPlayers.length}) ✉️</span>
              </button>

              <button 
                onClick={() => { setActiveTab('shop_orders'); setSearchQuery(''); }}
                className={`px-4 py-2.5 rounded-xl text-xs font-black uppercase tracking-widest transition-all cursor-pointer flex items-center gap-2 ${
                  activeTab === 'shop_orders' 
                    ? 'bg-emerald-500 text-slate-950 font-black shadow-lg shadow-emerald-500/25' 
                    : 'bg-emerald-500/10 text-emerald-300 hover:text-white border border-emerald-500/20'
                }`}
              >
                <Package className="w-3.5 h-3.5" />
                <span>Shop Orders 🎁</span>
              </button>

              <button 
                onClick={() => { setActiveTab('analytics'); setSearchQuery(''); }}
                className={`px-4 py-2.5 rounded-xl text-xs font-black uppercase tracking-widest transition-all cursor-pointer flex items-center gap-2 ${
                  activeTab === 'analytics' 
                    ? 'bg-blue-500 text-slate-950 font-black shadow-lg shadow-blue-500/25' 
                    : 'bg-blue-500/10 text-blue-300 hover:text-white border border-blue-500/20'
                }`}
              >
                <BarChart3 className="w-3.5 h-3.5" />
                <span>Traffic & Analytics 📊</span>
              </button>

              <button 
                onClick={() => { setActiveTab('app_messages'); setSearchQuery(''); }}
                className={'px-4 py-2.5 rounded-xl text-xs font-black uppercase tracking-widest transition-all cursor-pointer flex items-center gap-2 ' + (
                  activeTab === 'app_messages'
                    ? 'bg-amber-400 text-slate-950 font-black shadow-lg shadow-amber-400/25'
                    : 'bg-amber-400/10 text-amber-300 hover:text-white border border-amber-400/20'
                )}
              >
                <span>In-App Messages 📣</span>
              </button>

              <button 
                onClick={() => { setActiveTab('app_tournaments'); setSearchQuery(''); }}
                className={'px-4 py-2.5 rounded-xl text-xs font-black uppercase tracking-widest transition-all cursor-pointer flex items-center gap-2 ' + (
                  activeTab === 'app_tournaments'
                    ? 'bg-emerald-400 text-slate-950 font-black shadow-lg shadow-emerald-400/25'
                    : 'bg-emerald-400/10 text-emerald-300 hover:text-white border border-emerald-400/20'
                )}
              >
                <span>App Tournaments 🏆</span>
              </button>
            </div>
          </div>
          
          {/* Quick Action Tools */}
          <div className="flex gap-2.5 flex-wrap items-center">
            {activeTab !== 'email' && activeTab !== 'shop_orders' && activeTab !== 'analytics' && activeTab !== 'app_messages' && activeTab !== 'app_tournaments' && (
              <>
                <button 
                  onClick={handleRefresh}
                  disabled={isRefreshing}
                  className="flex items-center gap-2 px-4 py-2.5 bg-brand-accent/15 hover:bg-brand-accent/25 text-brand-accent border border-brand-accent/30 rounded-xl font-bold transition-all text-xs cursor-pointer shadow-sm disabled:opacity-50"
                  title="Sync live records from Firebase"
                >
                  <RefreshCw className={`w-3.5 h-3.5 text-brand-accent ${isRefreshing ? 'animate-spin' : ''}`} />
                  <span>{isRefreshing ? 'Syncing...' : 'Sync Live'}</span>
                </button>

                <button 
                  onClick={handlePurgeFakeData}
                  disabled={isRefreshing}
                  className="flex items-center gap-2 px-4 py-2.5 bg-red-500/15 hover:bg-red-500/25 text-red-300 border border-red-500/30 rounded-xl font-bold transition-all text-xs cursor-pointer shadow-sm disabled:opacity-50"
                  title="Remove any lingering synthetic, placeholder, or mock leads from cache and display authentic data only"
                >
                  <Trash2 className="w-3.5 h-3.5 text-red-400" />
                  <span>Purge Fake / Clean Cache</span>
                </button>

                <button 
                  onClick={exportToCSV}
                  className="flex items-center gap-2 px-4 py-2.5 bg-white/5 hover:bg-white/10 text-white rounded-xl font-bold transition-all border border-white/10 text-xs cursor-pointer shadow-sm"
                  title="Export filtered records to CSV spreadsheet"
                >
                  <Download className="w-3.5 h-3.5 text-brand-accent" />
                  <span>Export CSV</span>
                </button>

                {activeTab === 'tournament' && (
                  <button 
                    onClick={() => setIsReminderModalOpen(true)}
                    className="flex items-center gap-2 px-4 py-2.5 bg-brand-accent/15 hover:bg-brand-accent/25 text-brand-accent border border-brand-accent/30 rounded-xl font-bold transition-all text-xs cursor-pointer shadow-sm"
                  >
                    <Mail className="w-3.5 h-3.5" />
                    <span>Quick Email Modal</span>
                  </button>
                )}
              </>
            )}

            {!user && (
              <button
                type="button"
                onClick={handleLogin}
                className="flex items-center gap-1.5 px-3 py-2 bg-blue-500/15 hover:bg-blue-500/25 text-blue-300 border border-blue-500/30 rounded-xl text-xs font-bold transition-colors cursor-pointer"
                title="Connect Google Account"
              >
                <LogIn className="w-3.5 h-3.5" /> Google Link
              </button>
            )}

            <button 
              type="button"
              onClick={handleLockPortal}
              title="Lock admin session and sign out"
              className="flex items-center gap-1.5 px-3.5 py-2.5 bg-white/5 hover:bg-red-500/10 text-slate-400 hover:text-red-400 border border-white/10 hover:border-red-500/20 rounded-xl font-bold transition-all text-xs cursor-pointer shadow-sm"
            >
              <Lock className="w-3.5 h-3.5" />
              <span>Lock Portal</span>
            </button>
          </div>
        </div>

        {/* Tab Content Rendering */}
        {activeTab === 'email' ? (
          <EmailBroadcastCenter 
            confirmedParticipants={allAudiencePlayers.length > 0 ? allAudiencePlayers : confirmedPlayers} 
            adminEmail={ADMIN_EMAIL} 
          />
        ) : activeTab === 'puzzle_tournament' ? (
          <PuzzleTournamentAdminSection />
        ) : activeTab === 'shop_orders' ? (
          <ShopOrdersAdminSection />
        ) : activeTab === 'analytics' ? (
          <AnalyticsDashboardSection />
        ) : activeTab === 'app_messages' ? (
          <AppMessagesAdminSection />
        ) : activeTab === 'app_tournaments' ? (
          <AppTournamentAdminSection />
        ) : (
          <>
            {/* Purge Notice Banner */}
            {purgeNotice && (
              <div className="mb-6 p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 flex items-start gap-3 shadow-lg">
                <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <div className="text-emerald-300 font-black text-xs uppercase tracking-wider">
                    Authentic Data Filter Active
                  </div>
                  <p className="text-slate-300 text-xs leading-relaxed">
                    {purgeNotice}
                  </p>
                </div>
              </div>
            )}

            {/* Quota Notice Banner */}
            {quotaNotice && (
              <div className="mb-6 p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-start gap-3 shadow-lg">
                <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <div className="text-amber-300 font-black text-xs uppercase tracking-wider">
                    Firestore Read Notice
                  </div>
                  <p className="text-slate-300 text-xs leading-relaxed">
                    {quotaNotice}
                  </p>
                </div>
              </div>
            )}

            {/* Quick Metrics Bar */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4 mb-6">
              <div className="glass-card p-4 rounded-2xl border-white/5 bg-slate-900/60">
                <div className="text-[10px] font-black uppercase tracking-wider text-slate-400">Total {activeTab === 'tournament' ? 'Registrations' : 'Demo Leads'}</div>
                <div className="text-2xl font-display font-black text-white mt-1">{currentDataset.length}</div>
                <div className="text-[11px] text-slate-500 mt-0.5">All database entries</div>
              </div>

              {activeTab === 'tournament' ? (
                <>
                  <div className="glass-card p-4 rounded-2xl border-white/5 bg-slate-900/60">
                    <div className="text-[10px] font-black uppercase tracking-wider text-slate-400">Confirmed / Paid</div>
                    <div className="text-2xl font-display font-black text-brand-accent mt-1">{confirmedPlayers.length}</div>
                    <div className="text-[11px] text-slate-500 mt-0.5">Verified players</div>
                  </div>

                  <div className="glass-card p-4 rounded-2xl border-white/5 bg-slate-900/60">
                    <div className="text-[10px] font-black uppercase tracking-wider text-slate-400">Yahoo vs Gmail</div>
                    <div className="text-base font-bold text-white mt-1 flex items-center gap-2">
                      <span className="text-purple-300">🟣 {yahooPlayers.length}</span>
                      <span className="text-red-300">🔴 {gmailPlayers.length}</span>
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">Deliverability split</div>
                  </div>
                </>
              ) : (
                <>
                  <div className="glass-card p-4 rounded-2xl border-white/5 bg-slate-900/60">
                    <div className="text-[10px] font-black uppercase tracking-wider text-slate-400">Trial Form Submissions</div>
                    <div className="text-2xl font-display font-black text-brand-accent mt-1">
                      {leads.filter(l => l.source === 'trial_form' || !l.source).length}
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">Booked trial demos</div>
                  </div>

                  <div className="glass-card p-4 rounded-2xl border-white/5 bg-slate-900/60">
                    <div className="text-[10px] font-black uppercase tracking-wider text-slate-400">Contact Inquiries</div>
                    <div className="text-2xl font-display font-black text-purple-300 mt-1">
                      {leads.filter(l => l.source === 'contact_form').length}
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">Direct messages</div>
                  </div>
                </>
              )}

              <div className="glass-card p-4 rounded-2xl border-white/5 bg-slate-900/60">
                <div className="text-[10px] font-black uppercase tracking-wider text-slate-400">Last 24 Hours</div>
                <div className="text-2xl font-display font-black text-amber-400 mt-1">{activeNewCount}</div>
                <div className="text-[11px] text-slate-500 mt-0.5">Fresh submissions</div>
              </div>
            </div>

            {/* Filter and Search Bar */}
            <div className="glass-card p-3 sm:p-4 rounded-2xl border-white/5 bg-slate-900/80 mb-6 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 shadow-lg">
              {/* Search input */}
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input 
                  type="text"
                  placeholder={`Search ${activeTab === 'tournament' ? 'by player name, email, phone, or Lichess ID...' : 'by student/parent name, email, phone, or chess level...'}`}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full bg-slate-950/80 border border-white/10 rounded-xl pl-10 pr-10 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-brand-accent transition-colors"
                />
                {searchQuery && (
                  <button 
                    onClick={() => setSearchQuery('')}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-white"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {/* Status and 24h Filter Badges */}
              <div className="flex items-center gap-2 flex-wrap">
                {activeTab === 'tournament' && (
                  <div className="flex bg-slate-950/80 rounded-xl p-1 border border-white/10">
                    <button
                      onClick={() => setTournamentStatusFilter('all')}
                      className={`px-3 py-1 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all cursor-pointer ${tournamentStatusFilter === 'all' ? 'bg-brand-accent text-slate-950 font-black' : 'text-slate-400 hover:text-white'}`}
                    >
                      All ({tournaments.length})
                    </button>
                    <button
                      onClick={() => setTournamentStatusFilter('completed')}
                      className={`px-3 py-1 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all cursor-pointer ${tournamentStatusFilter === 'completed' ? 'bg-emerald-500 text-slate-950 font-black' : 'text-slate-400 hover:text-white'}`}
                    >
                      Paid ({confirmedPlayers.length})
                    </button>
                    <button
                      onClick={() => setTournamentStatusFilter('pending')}
                      className={`px-3 py-1 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all cursor-pointer ${tournamentStatusFilter === 'pending' ? 'bg-amber-500 text-slate-950 font-black' : 'text-slate-400 hover:text-white'}`}
                    >
                      Pending ({tournaments.length - confirmedPlayers.length})
                    </button>
                  </div>
                )}

                {activeTab === 'leads' && (
                  <div className="flex bg-slate-950/80 rounded-xl p-1 border border-white/10 flex-wrap gap-1">
                    <button
                      onClick={() => setLeadSourceFilter('all')}
                      className={`px-3 py-1 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all cursor-pointer ${leadSourceFilter === 'all' ? 'bg-brand-accent text-slate-950 font-black' : 'text-slate-400 hover:text-white'}`}
                    >
                      All ({leads.length})
                    </button>
                    <button
                      onClick={() => setLeadSourceFilter('trial_form')}
                      className={`px-3 py-1 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all cursor-pointer ${leadSourceFilter === 'trial_form' ? 'bg-blue-500 text-white font-black' : 'text-slate-400 hover:text-white'}`}
                    >
                      Trial Demos ({leads.filter(l => l.source === 'trial_form' || !l.source).length})
                    </button>
                    <button
                      onClick={() => setLeadSourceFilter('tournament_prep')}
                      className={`px-3 py-1 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all cursor-pointer ${leadSourceFilter === 'tournament_prep' ? 'bg-amber-500 text-slate-950 font-black' : 'text-slate-400 hover:text-white'}`}
                    >
                      Tournament Prep ({leads.filter(l => l.source === 'tournament_prep').length})
                    </button>
                    <button
                      onClick={() => setLeadSourceFilter('contact_form')}
                      className={`px-3 py-1 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all cursor-pointer ${leadSourceFilter === 'contact_form' ? 'bg-purple-500 text-white font-black' : 'text-slate-400 hover:text-white'}`}
                    >
                      Contact Msgs ({leads.filter(l => l.source === 'contact_form').length})
                    </button>
                  </div>
                )}

                <button
                  onClick={() => setShowNewOnly(!showNewOnly)}
                  className={`px-3.5 py-2 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all cursor-pointer border flex items-center gap-1.5 shadow-sm ${
                    showNewOnly 
                      ? 'bg-amber-500 text-slate-950 border-amber-400 shadow-amber-500/20' 
                      : 'bg-white/5 hover:bg-white/10 text-slate-300 border-white/10'
                  }`}
                >
                  <Sparkles className="w-3 h-3 text-amber-300" />
                  <span>{showNewOnly ? "Showing New (24h)" : `New (${activeNewCount})`}</span>
                </button>
              </div>
            </div>

            {/* Main Table Card */}
            <div className="glass-card overflow-hidden rounded-2xl border-white/10 shadow-2xl bg-slate-900/60">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-white/10 bg-slate-950/60">
                      {activeTab === 'tournament' ? (
                        <>
                          <th className="p-4 sm:p-5 text-[10px] font-black text-slate-400 uppercase tracking-widest">Player</th>
                          <th className="p-4 sm:p-5 text-[10px] font-black text-slate-400 uppercase tracking-widest">Contact</th>
                          <th className="p-4 sm:p-5 text-[10px] font-black text-slate-400 uppercase tracking-widest">Lichess ID</th>
                          <th className="p-4 sm:p-5 text-[10px] font-black text-slate-400 uppercase tracking-widest">Status</th>
                        </>
                      ) : (
                        <>
                          <th className="p-4 sm:p-5 text-[10px] font-black text-slate-400 uppercase tracking-widest">Parent / Student</th>
                          <th className="p-4 sm:p-5 text-[10px] font-black text-slate-400 uppercase tracking-widest">Contact Details</th>
                          <th className="p-4 sm:p-5 text-[10px] font-black text-slate-400 uppercase tracking-widest">Level / Context</th>
                          <th className="p-4 sm:p-5 text-[10px] font-black text-slate-400 uppercase tracking-widest">Preferred Slot</th>
                          <th className="p-4 sm:p-5 text-[10px] font-black text-slate-400 uppercase tracking-widest">Source</th>
                        </>
                      )}
                      <th className="p-4 sm:p-5 text-[10px] font-black text-slate-400 uppercase tracking-widest">Date</th>
                      <th className="p-4 sm:p-5 text-[10px] font-black text-slate-400 uppercase tracking-widest text-center">Actions</th>
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-white/5">
                    {/* Skeleton while loading if no data */}
                    {loading && filteredData.length === 0 && (
                      <tr>
                        <td colSpan={activeTab === 'tournament' ? 6 : 7} className="p-16 text-center text-slate-400">
                          <div className="w-8 h-8 border-3 border-brand-accent border-t-transparent rounded-full animate-spin mx-auto mb-3" />
                          <div className="text-xs font-bold text-slate-300">Synchronizing records from database...</div>
                        </td>
                      </tr>
                    )}

                    {/* Empty records notice */}
                    {!loading && filteredData.length === 0 && (
                      <tr>
                        <td colSpan={activeTab === 'tournament' ? 6 : 7} className="p-16 text-center text-slate-500 italic">
                          <div className="text-sm font-bold text-slate-400 mb-1">No matching records found</div>
                          <div className="text-xs text-slate-500">
                            {searchQuery ? `No entries matching "${searchQuery}". Clear your search query to see all ${currentDataset.length} records.` : `Total stored in database: ${currentDataset.length}`}
                          </div>
                        </td>
                      </tr>
                    )}

                    {/* Records List */}
                    {paginatedData.map((item) => {
                      const isNew = isNewEntry(item.createdAt);
                      const isPaid = String(item.paymentStatus || '').toLowerCase() === 'completed' || String(item.paymentStatus || '').toLowerCase() === 'verified';

                      return (
                        <tr 
                          key={item.id} 
                          className={`hover:bg-white/[0.02] transition-colors ${isNew ? 'bg-amber-500/[0.03]' : ''}`}
                        >
                          {activeTab === 'tournament' ? (
                            <>
                              <td className="p-4 sm:p-5">
                                <div className="flex items-center gap-2">
                                  <span className="text-white font-bold text-sm">{item.name || item.parentName || "Anonymous"}</span>
                                  {isNew && (
                                    <span className="shrink-0 px-1.5 py-0.5 text-[8px] font-black text-amber-300 bg-amber-500/15 border border-amber-500/25 rounded uppercase tracking-wider animate-pulse inline-flex items-center gap-1">
                                      <span className="w-1 h-1 rounded-full bg-amber-400 animate-ping inline-block" /> NEW
                                    </span>
                                  )}
                                </div>
                                <div className="text-[10px] text-slate-500 font-mono mt-0.5 truncate max-w-[150px]">{item.id}</div>
                              </td>

                              <td className="p-4 sm:p-5">
                                <div className="text-slate-300 text-xs font-mono">{item.email || "No Email"}</div>
                                <div className="flex items-center gap-1.5 mt-1">
                                  <span className="text-slate-400 text-xs font-mono">{formatDisplayPhone(item.countryCode, item.phone)}</span>
                                  {item.whatsappConsent !== false && item.phone && (
                                    <span className="px-1 py-0.2 rounded bg-emerald-500/15 text-emerald-400 text-[8px] font-bold border border-emerald-500/30 flex items-center gap-0.5" title="WhatsApp Consent Yes">
                                      <MessageSquare className="w-2 h-2" /> WA
                                    </span>
                                  )}
                                </div>
                              </td>

                              <td className="p-4 sm:p-5">
                                <a 
                                  href={`https://lichess.org/@/${item.lichessUsername || ''}`} 
                                  target="_blank" 
                                  rel="noopener noreferrer"
                                  className="text-brand-accent hover:underline font-mono text-xs font-bold inline-flex items-center gap-1"
                                >
                                  @{item.lichessUsername || "unknown"}
                                </a>
                              </td>

                              <td className="p-4 sm:p-5">
                                <div className="flex flex-col items-start gap-1">
                                  <span className={`px-2.5 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider ${
                                    isPaid
                                      ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30' 
                                      : 'bg-amber-500/15 text-amber-400 border border-amber-500/30'
                                  }`}>
                                    {item.paymentStatus || 'pending'}
                                  </span>
                                  {isPaid ? (
                                    <button
                                      type="button"
                                      onClick={() => updatePaymentStatus(item.id, 'pending')}
                                      className="text-[9px] text-slate-500 hover:text-amber-400 underline font-semibold transition-colors cursor-pointer"
                                      title="Revert status to pending"
                                    >
                                      Mark Pending
                                    </button>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => updatePaymentStatus(item.id, 'completed')}
                                      className="px-2 py-0.5 bg-emerald-500 hover:bg-emerald-600 active:bg-emerald-700 text-slate-950 rounded-md text-[9px] font-black uppercase tracking-wider transition-all shadow-sm shadow-emerald-500/20 cursor-pointer flex items-center gap-1"
                                      title="Confirm payment received and unlock certificate"
                                    >
                                      <Check className="w-2.5 h-2.5 stroke-[3]" /> Approve
                                    </button>
                                  )}
                                </div>
                              </td>
                            </>
                          ) : (
                            <>
                              <td className="p-4 sm:p-5">
                                <div className="flex items-center gap-2">
                                  <span className="text-white font-bold text-sm">{item.parentName || item.studentName || "Anonymous"}</span>
                                  {isNew && (
                                    <span className="shrink-0 px-1.5 py-0.5 text-[8px] font-black text-amber-300 bg-amber-500/15 border border-amber-500/25 rounded uppercase tracking-wider animate-pulse inline-flex items-center gap-1">
                                      <span className="w-1 h-1 rounded-full bg-amber-400 animate-ping inline-block" /> NEW
                                    </span>
                                  )}
                                </div>
                                {item.message && (
                                  <div className="text-slate-400 text-xs max-w-xs line-clamp-2 mt-1 italic">"{item.message}"</div>
                                )}
                                <div className="text-[10px] text-slate-500 font-mono mt-0.5 truncate max-w-[150px]">{item.id}</div>
                              </td>

                              <td className="p-4 sm:p-5">
                                <div className="text-slate-300 text-xs font-mono">{item.email}</div>
                                <div className="flex items-center gap-1.5 mt-1">
                                  <span className="text-slate-400 text-xs font-mono">{formatDisplayPhone(item.countryCode, item.phone)}</span>
                                  {item.whatsappConsent !== false && item.phone && (
                                    <span className="px-1 py-0.2 rounded bg-emerald-500/15 text-emerald-400 text-[8px] font-bold border border-emerald-500/30 flex items-center gap-0.5">
                                      <MessageSquare className="w-2 h-2" /> WA
                                    </span>
                                  )}
                                </div>
                              </td>

                              <td className="p-4 sm:p-5">
                                <div className="text-slate-200 text-xs font-bold">{item.chessLevel || item.subject || "N/A"}</div>
                                <div className="text-slate-500 text-[11px]">{item.country || (item.studentAge ? `Age: ${item.studentAge}` : "")}</div>
                              </td>

                              <td className="p-4 sm:p-5">
                                {item.preferredDate || item.preferredTimeSlot ? (
                                  <div className="text-amber-400 text-[10px] flex flex-col gap-1">
                                    {item.preferredDate && (
                                      <div className="flex items-center gap-1 bg-amber-500/10 px-2 py-0.5 rounded">
                                        <span>📅</span> {item.preferredDate}
                                      </div>
                                    )}
                                    {item.preferredTimeSlot && (
                                      <div className="flex items-center gap-1 bg-amber-500/10 px-2 py-0.5 rounded">
                                        <span>🕒</span> {item.preferredTimeSlot}
                                      </div>
                                    )}
                                  </div>
                                ) : (
                                  <span className="text-slate-500 text-xs">N/A</span>
                                )}
                              </td>

                              <td className="p-4 sm:p-5">
                                <span className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider ${
                                  item.source === 'contact_form' 
                                    ? 'bg-purple-500/10 text-purple-400 border border-purple-500/20' 
                                    : 'bg-blue-500/10 text-blue-400 border border-blue-500/20'
                                }`}>
                                  {item.source?.replace('_', ' ') || 'trial demo'}
                                </span>
                              </td>
                            </>
                          )}

                          <td className="p-4 sm:p-5 text-slate-400 text-xs">
                            <div>{formatDateDisplay(item.createdAt).date}</div>
                            <div className="text-[10px] text-slate-500 mt-0.5">{formatDateDisplay(item.createdAt).time}</div>
                          </td>

                          <td className="p-4 sm:p-5">
                            <div className="flex items-center justify-center gap-2">
                              {(() => {
                                const formattedPhone = formatDisplayPhone(item.countryCode, item.phone);
                                const digits = formattedPhone !== 'No Phone' ? formattedPhone.replace(/\D/g, '') : '';
                                
                                let waUrl = '';
                                let btnLabel = '';
                                
                                if (activeTab === 'tournament') {
                                  const isPending = !item.paymentStatus || String(item.paymentStatus).toLowerCase() === 'pending';
                                  let msg = '';
                                  if (isPending) {
                                    msg = `Hello *${item.name || ''}*! 👋 ChessMed Academy ♟️ here.\n\nWe noticed your tournament registration status is currently *pending payment*.\n\nAre you facing any issues with the payment, or is there any way we can help you complete your entry? We'd love to have you participate! 🏆\n\n🔥 *Special Offer from ChessMed Academy:* Did you know we also offer premium, 1-on-1 personalized live coaching with master coaches?\n👉 *Book a FREE 30-Min Trial Session:* https://chessmed.com/book-free-trial\n\nPlease let us know if you have any questions or how we can help you! ♟️`;
                                    btnLabel = "WA Help";
                                  } else {
                                    msg = `Hello *${item.name || ''}*! 👋 ChessMed Academy ♟️ here.\n\nYour tournament entry status is confirmed: *completed*! 🎉\n🏆 Tournament link: https://lichess.org/tournament/HcugPUZ2\n\n🔥 *Special Offer from ChessMed Academy:* Want to dominate the arena? ♟️✨ We offer premium, 1-on-1 personalized live coaching with grandmaster-designed curriculums.\n\n👉 *Book a FREE 30-Min Trial Session:* https://chessmed.com/book-free-trial\n\nHope to see you shine! ♟️🏆`;
                                    btnLabel = "WA RSVP";
                                  }
                                  waUrl = `https://wa.me/${digits || '919425782019'}?text=${encodeURIComponent(msg)}`;
                                } else {
                                  const studentName = item.parentName || item.studentName || item.name || '';
                                  const age = item.studentAge || '';
                                  const level = item.chessLevel || '';
                                  const prefTime = item.preferredTimeSlot ? (item.preferredDate ? `${item.preferredDate} (${item.preferredTimeSlot})` : item.preferredTimeSlot) : '';
                                  
                                  const msg = `Hello 👋\n\nThank you for your interest in *ChessMed Academy* ♟️\n\nWe’d love to offer your child a *FREE trial chess class* so you can experience our interactive teaching approach.\n\nTo schedule the demo, please reply with:\n\n👤 *Student Name:* ${studentName}\n🎂 *Age:* ${age}\n♟️ *Current Chess Level:* ${level}\n🕐 *Preferred Demo Time:* ${prefTime}\n\nOnce we receive these details, we’ll confirm the trial session. 😊\n\nLooking forward to connecting with you!`;
                                  waUrl = `https://wa.me/${digits || '919425782019'}?text=${encodeURIComponent(msg)}`;
                                  btnLabel = "WA Demo";
                                }

                                const emailSubject = `REMINDER: Upcoming Chess Tournament - ${reminderTournament}`;
                                const emailBody = getEmailBodyContent(item.name || "Chess Champion");
                                const singleEmailHref = isYahooEmail(item.email)
                                  ? `https://compose.mail.yahoo.com/?to=${encodeURIComponent(item.email || '')}&subj=${encodeURIComponent(emailSubject)}&body=${encodeURIComponent(emailBody)}`
                                  : isGmailEmail(item.email)
                                    ? `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(item.email || '')}&su=${encodeURIComponent(emailSubject)}&body=${encodeURIComponent(emailBody)}`
                                    : `mailto:${item.email || ''}?subject=${encodeURIComponent(emailSubject)}&body=${encodeURIComponent(emailBody)}`;
                                
                                return (
                                  <>
                                    {item.email && isPaid && (
                                      <a 
                                        href={singleEmailHref}
                                        target="_blank" 
                                        rel="noopener noreferrer"
                                        title={`Send Email Reminder to ${item.name} (${isYahooEmail(item.email) ? 'via Yahoo Mail Web' : isGmailEmail(item.email) ? 'via Gmail Web' : 'via Email'})`}
                                        className="inline-flex items-center gap-1 px-2.5 py-1.5 font-bold rounded-xl text-[11px] bg-purple-500/15 hover:bg-purple-500/25 text-purple-300 border border-purple-500/30 transition-colors shadow-sm"
                                      >
                                        <Mail className="w-3 h-3" />
                                        <span>Email</span>
                                      </a>
                                    )}

                                    <a 
                                      href={waUrl}
                                      target="_blank" 
                                      rel="noopener noreferrer"
                                      onClick={() => {
                                        if (!item.whatsappSent) {
                                          toggleWhatsAppSent(item.id, false);
                                        }
                                      }}
                                      className={`inline-flex items-center gap-1 px-2.5 py-1.5 font-bold rounded-xl text-[11px] transition-colors shadow-sm ${
                                        item.whatsappSent
                                          ? 'bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-400 border border-emerald-500/30'
                                          : 'bg-green-500 hover:bg-green-600 active:bg-green-700 text-white shadow-green-500/20'
                                      }`}
                                    >
                                      <MessageSquare className="w-3 h-3" />
                                      <span>{item.whatsappSent ? "Sent ✔" : btnLabel}</span>
                                    </a>

                                    <label className="flex items-center gap-1 cursor-pointer select-none" title="Toggle WhatsApp contacted status">
                                      <input 
                                        type="checkbox"
                                        checked={Boolean(item.whatsappSent)}
                                        onChange={() => toggleWhatsAppSent(item.id, Boolean(item.whatsappSent))}
                                        className="w-3.5 h-3.5 rounded border-slate-700 bg-slate-800 text-brand-accent focus:ring-brand-accent cursor-pointer"
                                      />
                                    </label>

                                    <button
                                      type="button"
                                      title="Delete entry from database"
                                      onClick={() => handleDeleteEntry(item.id, item.name || item.parentName || item.studentName)}
                                      className="p-1.5 rounded-lg text-slate-500 hover:text-red-400 hover:bg-red-500/10 border border-transparent hover:border-red-500/20 transition-all cursor-pointer"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </>
                                );
                              })()}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Pagination & Live Data Counter Bar */}
            <div className="mt-4 flex flex-col sm:flex-row items-center justify-between gap-3 px-2">
              <div className="text-xs text-slate-400 flex items-center gap-2">
                <span>
                  Showing <strong className="text-white">{filteredData.length === 0 ? 0 : (currentPage - 1) * (pageSize === 'all' ? filteredData.length : (pageSize as number)) + 1}</strong> to <strong className="text-white">{pageSize === 'all' ? filteredData.length : Math.min(currentPage * (pageSize as number), filteredData.length)}</strong> of <strong className="text-white">{filteredData.length}</strong> matching ({currentDataset.length} total in database)
                </span>
              </div>

              <div className="flex items-center gap-3 flex-wrap">
                {/* Page Size Selector */}
                <div className="flex items-center gap-1.5 text-xs text-slate-400">
                  <span className="text-[11px] font-bold uppercase tracking-wider">Per Page:</span>
                  <div className="flex bg-slate-950 rounded-lg p-0.5 border border-white/10">
                    {[25, 50, 100, 250, 'all'].map((size) => (
                      <button
                        key={size}
                        onClick={() => setPageSize(size as any)}
                        className={`px-2.5 py-1 rounded text-[10px] font-bold uppercase cursor-pointer transition-all ${
                          pageSize === size 
                            ? 'bg-brand-accent text-slate-950 font-black shadow-sm' 
                            : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        {size === 'all' ? 'All' : size}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Page Navigation */}
                {pageSize !== 'all' && totalPages > 1 && (
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                      disabled={currentPage === 1}
                      className="px-2.5 py-1 rounded-lg text-xs font-bold bg-white/5 hover:bg-white/10 disabled:opacity-40 disabled:hover:bg-white/5 border border-white/10 text-slate-300 transition-all cursor-pointer"
                    >
                      Prev
                    </button>
                    <span className="text-xs text-slate-400 px-1 font-mono">
                      Page <strong className="text-white">{currentPage}</strong> of <strong className="text-white">{totalPages}</strong>
                    </span>
                    <button
                      onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                      disabled={currentPage === totalPages}
                      className="px-2.5 py-1 rounded-lg text-xs font-bold bg-white/5 hover:bg-white/10 disabled:opacity-40 disabled:hover:bg-white/5 border border-white/10 text-slate-300 transition-all cursor-pointer"
                    >
                      Next
                    </button>
                  </div>
                )}
              </div>
            </div>
          </>
        )}

        {/* Quick Email Reminders Modal */}
        {isReminderModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm overflow-y-auto">
            <motion.div 
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="relative bg-slate-900 border border-white/10 rounded-3xl max-w-4xl w-full p-6 md:p-8 max-h-[90vh] overflow-y-auto shadow-2xl"
            >
              {/* Modal close */}
              <button 
                onClick={() => setIsReminderModalOpen(false)}
                className="absolute top-6 right-6 p-2 text-slate-400 hover:text-white rounded-full bg-white/5 hover:bg-white/10 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>

              {/* Modal Title */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6 pr-8">
                <div className="flex items-center gap-3">
                  <div className="p-3 bg-brand-accent/10 text-brand-accent rounded-2xl">
                    <Mail className="w-6 h-6" />
                  </div>
                  <div>
                    <h2 className="text-2xl font-display font-black text-white uppercase italic tracking-wide">
                      Email Reminders for <span className="text-brand-accent">Confirmed Players</span>
                    </h2>
                    <p className="text-slate-400 text-xs">
                      Deliver tournament reminders to all confirmed participants, including Yahoo and Gmail accounts.
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  <span className="px-2.5 py-1 rounded-lg bg-white/5 text-slate-300 text-[11px] font-bold border border-white/10">
                    Total: {confirmedPlayers.length}
                  </span>
                  <span className="px-2.5 py-1 rounded-lg bg-purple-500/15 text-purple-300 text-[11px] font-bold border border-purple-500/30">
                    🟣 Yahoo: {yahooPlayers.length}
                  </span>
                  <span className="px-2.5 py-1 rounded-lg bg-red-500/15 text-red-300 text-[11px] font-bold border border-red-500/30">
                    🔴 Gmail: {gmailPlayers.length}
                  </span>
                </div>
              </div>

              {/* Main content grid */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                {/* Left Column: Form / Template customization */}
                <div className="space-y-4">
                  <h3 className="text-sm font-bold text-slate-300 uppercase tracking-wider flex items-center gap-2">
                    <FileText className="w-4 h-4 text-brand-accent" /> Customize Template
                  </h3>
                  
                  <div className="space-y-3 bg-white/5 p-4 rounded-2xl border border-white/5">
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest block font-sans">Tournament Name</label>
                      <input 
                        type="text" 
                        value={reminderTournament}
                        onChange={(e) => setReminderTournament(e.target.value)}
                        className="w-full bg-slate-950 border border-white/10 rounded-xl px-4 py-2 text-sm text-white focus:outline-none focus:border-brand-accent"
                      />
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest block font-sans">Lichess Link</label>
                        <input 
                          type="text" 
                          value={reminderLink}
                          onChange={(e) => setReminderLink(e.target.value)}
                          className="w-full bg-slate-950 border border-white/10 rounded-xl px-4 py-2 text-sm text-white focus:outline-none focus:border-brand-accent"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest block font-sans">Date & Time</label>
                        <input 
                          type="text" 
                          value={reminderDate}
                          onChange={(e) => setReminderDate(e.target.value)}
                          className="w-full bg-slate-950 border border-white/10 rounded-xl px-4 py-2 text-sm text-white focus:outline-none focus:border-brand-accent"
                        />
                      </div>
                    </div>

                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest block font-sans">Additional Notes / Instructions</label>
                      <textarea 
                        rows={3}
                        value={reminderNotes}
                        onChange={(e) => setReminderNotes(e.target.value)}
                        className="w-full bg-slate-950 border border-white/10 rounded-xl px-4 py-2 text-sm text-white focus:outline-none focus:border-brand-accent resize-none"
                      />
                    </div>
                  </div>

                  {/* Direct 1-Click Webmail Launchers */}
                  <div className="space-y-2.5">
                    <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block font-sans">
                      1-Click Direct Webmail Launchers (BCC {selectedRecipients.length} Selected)
                    </h4>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <a 
                        href={getYahooWebmailLink()}
                        target="_blank" 
                        rel="noopener noreferrer"
                        className="inline-flex items-center justify-center gap-2 px-3 py-2.5 bg-purple-500/20 hover:bg-purple-500/30 text-purple-200 text-xs font-bold rounded-xl transition-all border border-purple-500/30 shadow-sm"
                      >
                        <span>🟣 Open in Yahoo Mail Web</span>
                      </a>

                      <a 
                        href={getGmailWebmailLink()}
                        target="_blank" 
                        rel="noopener noreferrer"
                        className="inline-flex items-center justify-center gap-2 px-3 py-2.5 bg-red-500/20 hover:bg-red-500/30 text-red-200 text-xs font-bold rounded-xl transition-all border border-red-500/30 shadow-sm"
                      >
                        <span>🔴 Open in Gmail Web</span>
                      </a>

                      <a 
                        href={getOutlookWebmailLink()}
                        target="_blank" 
                        rel="noopener noreferrer"
                        className="inline-flex items-center justify-center gap-2 px-3 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold rounded-xl transition-colors border border-white/5"
                      >
                        <span>🔵 Open in Outlook Web</span>
                      </a>

                      <a 
                        href={getMailtoLink()}
                        className="inline-flex items-center justify-center gap-1.5 px-3 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold rounded-xl transition-colors border border-white/5"
                      >
                        <Play className="w-3 h-3 text-brand-accent" />
                        <span>Open Mail Client</span>
                      </a>
                    </div>

                    <div className="flex flex-wrap gap-2 pt-1">
                      <button 
                        type="button"
                        onClick={() => {
                          const bccEmails = confirmedPlayers.filter(p => selectedRecipients.includes(p.id)).map(p => p.email).join(", ");
                          handleCopyToClipboard(bccEmails, 'emails');
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold rounded-xl transition-colors border border-white/5 cursor-pointer"
                      >
                        {copiedType === 'emails' ? <Check className="w-3 h-3 text-green-400" /> : <Copy className="w-3 h-3 text-slate-400" />}
                        {copiedType === 'emails' ? 'Selected Emails Copied!' : `Copy Emails (${selectedRecipients.length})`}
                      </button>

                      <button 
                        type="button"
                        onClick={() => handleCopyToClipboard(getEmailBodyContent(), 'body')}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold rounded-xl transition-colors border border-white/5 cursor-pointer"
                      >
                        {copiedType === 'body' ? <Check className="w-3 h-3 text-green-400" /> : <Copy className="w-3 h-3 text-slate-400" />}
                        {copiedType === 'body' ? 'Message Copied!' : 'Copy Message Body'}
                      </button>
                    </div>
                  </div>
                </div>

                {/* Right Column: Recipients Selector & Terminal logs */}
                <div className="space-y-4 flex flex-col justify-between">
                  <div>
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-2">
                      <h3 className="text-sm font-bold text-slate-300 uppercase tracking-wider flex items-center gap-2">
                        <Users className="w-4 h-4 text-brand-accent" /> Select Players ({selectedRecipients.length}/{confirmedPlayers.length})
                      </h3>
                      <button 
                        type="button"
                        onClick={toggleSelectAllRecipients}
                        className="text-[10px] font-black uppercase text-brand-accent hover:underline cursor-pointer"
                      >
                        {selectedRecipients.length === (recipientFilter === 'yahoo' ? yahooPlayers.length : recipientFilter === 'gmail' ? gmailPlayers.length : confirmedPlayers.length) ? "Deselect Group" : "Select Group"}
                      </button>
                    </div>

                    {/* Filter Tabs for quick grouping */}
                    <div className="flex gap-2 mb-2.5">
                      <button
                        type="button"
                        onClick={() => selectFilterGroup('all')}
                        className={`px-3 py-1 rounded-lg text-[10px] font-black uppercase transition-all cursor-pointer ${
                          recipientFilter === 'all' 
                            ? 'bg-brand-accent text-slate-950 font-black' 
                            : 'bg-white/5 text-slate-400 hover:text-white'
                        }`}
                      >
                        All ({confirmedPlayers.length})
                      </button>
                      <button
                        type="button"
                        onClick={() => selectFilterGroup('yahoo')}
                        className={`px-3 py-1 rounded-lg text-[10px] font-black uppercase transition-all flex items-center gap-1 cursor-pointer ${
                          recipientFilter === 'yahoo' 
                            ? 'bg-purple-500 text-white font-black' 
                            : 'bg-purple-500/10 text-purple-300 hover:bg-purple-500/20'
                        }`}
                      >
                        🟣 Yahoo ({yahooPlayers.length})
                      </button>
                      <button
                        type="button"
                        onClick={() => selectFilterGroup('gmail')}
                        className={`px-3 py-1 rounded-lg text-[10px] font-black uppercase transition-all flex items-center gap-1 cursor-pointer ${
                          recipientFilter === 'gmail' 
                            ? 'bg-red-500 text-white font-black' 
                            : 'bg-red-500/10 text-red-300 hover:bg-red-500/20'
                        }`}
                      >
                        🔴 Gmail ({gmailPlayers.length})
                      </button>
                    </div>

                    {/* Recipients Checklist scroll area */}
                    <div className="bg-slate-950 border border-white/10 rounded-2xl h-48 overflow-y-auto p-3 space-y-2">
                      {confirmedPlayers.map(p => {
                        const isChecked = selectedRecipients.includes(p.id);
                        const isYahoo = isYahooEmail(p.email);
                        const isGmail = isGmailEmail(p.email);

                        return (
                          <div 
                            key={p.id}
                            onClick={() => toggleRecipient(p.id)}
                            className={`flex items-center gap-3 p-2 rounded-xl cursor-pointer transition-all ${isChecked ? 'bg-white/5 text-white' : 'text-slate-500 hover:text-slate-400'}`}
                          >
                            <input 
                              type="checkbox"
                              checked={isChecked}
                              onChange={() => {}}
                              className="rounded border-slate-700 bg-slate-800 text-brand-accent focus:ring-brand-accent text-xs cursor-pointer"
                            />
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span className="text-xs font-bold truncate leading-tight">{p.name}</span>
                                {isYahoo && (
                                  <span className="px-1 py-0.2 rounded bg-purple-500/20 text-purple-300 text-[8px] font-bold border border-purple-500/30 shrink-0">
                                    🟣 Yahoo
                                  </span>
                                )}
                                {isGmail && (
                                  <span className="px-1 py-0.2 rounded bg-red-500/20 text-red-300 text-[8px] font-bold border border-red-500/30 shrink-0">
                                    🔴 Gmail
                                  </span>
                                )}
                              </div>
                              <div className="text-[10px] font-mono text-slate-500 block truncate">{p.email}</div>
                            </div>
                            {p.lichessUsername && (
                              <div className="text-[9px] font-mono bg-white/5 px-2 py-0.5 rounded text-amber-500">
                                @{p.lichessUsername}
                              </div>
                            )}
                          </div>
                        );
                      })}
                      {confirmedPlayers.length === 0 && (
                        <div className="text-center text-slate-500 mt-12 text-xs italic">
                          No confirmed players found.
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Sending Panel or terminal logs */}
                  <div className="space-y-3 pt-2">
                    {sendingLogs.length > 0 && (
                      <div className="space-y-1">
                        <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest block font-sans">Execution Status Output</label>
                        <div className="bg-slate-950 border border-white/10 rounded-2xl p-3 h-28 overflow-y-auto font-mono text-[10px] text-slate-400 space-y-1">
                          {sendingLogs.map((log, index) => (
                            <div key={index} className={log.startsWith('✓') ? 'text-green-400 font-bold' : log.startsWith('❌') ? 'text-red-400 font-bold' : log.startsWith('Done!') ? 'text-amber-400 font-bold' : ''}>
                              {log}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    <div className="flex gap-3">
                      <button 
                        type="button"
                        onClick={() => setIsReminderModalOpen(false)}
                        className="flex-1 px-5 py-3.5 bg-white/5 hover:bg-white/10 text-white rounded-2xl font-bold transition-all border border-white/10 text-center text-xs cursor-pointer"
                      >
                        Close
                      </button>
                      <button 
                        type="button"
                        onClick={sendRemindersSMTP}
                        disabled={isSendingReminders || selectedRecipients.length === 0}
                        className="flex-1 px-5 py-3.5 bg-brand-accent hover:bg-brand-accent/90 text-slate-950 rounded-2xl font-black text-xs uppercase tracking-widest transition-all disabled:opacity-50 disabled:cursor-not-allowed text-center shadow-lg shadow-brand-accent/20 flex items-center justify-center gap-2 cursor-pointer"
                      >
                        {isSendingReminders ? (
                          <>
                            <div className="w-3.5 h-3.5 border-2 border-slate-950 border-t-transparent rounded-full animate-spin" />
                            <span>Sending ({sendingProgress.current}/{sendingProgress.total})...</span>
                          </>
                        ) : (
                          <>
                            <Mail className="w-4 h-4" />
                            <span>Send Reminders ({selectedRecipients.length})</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </div>
    </ErrorBoundary>
  );
}
