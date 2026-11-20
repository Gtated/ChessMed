import React, { useState, useEffect, useCallback } from 'react';
import { 
  BarChart3, Users, Eye, Clock, Smartphone, Monitor, Globe, 
  ArrowUpRight, RefreshCw, Sparkles, CheckCircle2, AlertCircle, 
  Share2, Shield, Activity, Zap, ExternalLink, Compass, Calendar
} from 'lucide-react';

interface DailyTrend {
  date: string;
  label: string;
  pageviews: number;
  visitors: number;
  sessions: number;
}

interface TopPage {
  path: string;
  title: string;
  views: number;
  percentage: number;
}

interface TopReferrer {
  name: string;
  count: number;
}

interface RecentEvent {
  id: string;
  path: string;
  title: string;
  eventType: string;
  deviceType: string;
  timezone: string;
  timestamp: string;
  referrer: string;
}

interface DeviceBreakdown {
  mobile: number;
  desktop: number;
  tablet: number;
  mobilePct: number;
  desktopPct: number;
  tabletPct: number;
}

interface AnalyticsStats {
  totalVisitors: number;
  totalPageviews: number;
  totalSessions: number;
  todayVisitors: number;
  todayPageviews: number;
  todaySessions: number;
  yesterdayVisitors: number;
  yesterdayPageviews: number;
  activeNowVisitors: number;
  dailyTrends: DailyTrend[];
  topPages: TopPage[];
  deviceBreakdown: DeviceBreakdown;
  topReferrers: TopReferrer[];
  recentEvents: RecentEvent[];
  gaConfig: {
    gaMeasurementId: string;
  };
}

export default function AnalyticsDashboardSection() {
  const [stats, setStats] = useState<AnalyticsStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [gaInput, setGaInput] = useState('');
  const [isSavingGa, setIsSavingGa] = useState(false);
  const [gaSaveNotice, setGaSaveNotice] = useState<string | null>(null);
  const [testHitNotice, setTestHitNotice] = useState<string | null>(null);
  const [isSendingTestHit, setIsSendingTestHit] = useState(false);

  const fetchStats = useCallback(async (isSilent = false) => {
    if (!isSilent) setRefreshing(true);
    try {
      const res = await fetch('/api/analytics/stats');
      if (res.ok) {
        const data = await res.json();
        setStats(data);
        if (data.gaConfig?.gaMeasurementId) {
          setGaInput(data.gaConfig.gaMeasurementId);
        }
      }
    } catch (err) {
      console.warn('[ANALYTICS] Fetch stats error:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchStats();
    // Auto refresh every 45 seconds while viewing dashboard
    const interval = setInterval(() => {
      fetchStats(true);
    }, 45000);
    return () => clearInterval(interval);
  }, [fetchStats]);

  const handleSaveGaTag = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSavingGa(true);
    setGaSaveNotice(null);
    try {
      const res = await fetch('/api/analytics/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ gaMeasurementId: gaInput.trim() })
      });
      if (res.ok) {
        setGaSaveNotice(
          gaInput.trim() 
            ? `Google Analytics ID ${gaInput.trim()} saved! Events will now stream to Google Analytics 4.`
            : 'Google Analytics ID cleared. Self-hosted tracker remains active.'
        );
        fetchStats(true);
      } else {
        setGaSaveNotice('Failed to update Google Analytics settings.');
      }
    } catch {
      setGaSaveNotice('Network error saving Google Analytics configuration.');
    } finally {
      setIsSavingGa(false);
      setTimeout(() => setGaSaveNotice(null), 6000);
    }
  };

  const handleSendTestHit = async () => {
    setIsSendingTestHit(true);
    setTestHitNotice(null);
    try {
      const res = await fetch('/api/analytics/test-event', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ path: '/play-zone/shop', label: 'Admin Live Verification' })
      });
      if (res.ok) {
        setTestHitNotice('Live test visit verified! Added to recent events feed.');
        await fetchStats(true);
      }
    } catch {
      setTestHitNotice('Failed to record test visit.');
    } finally {
      setIsSendingTestHit(false);
      setTimeout(() => setTestHitNotice(null), 4000);
    }
  };

  const formatRelativeTime = (isoString?: string) => {
    if (!isoString) return 'Just now';
    try {
      const diffMs = Date.now() - new Date(isoString).getTime();
      const mins = Math.floor(diffMs / 60000);
      if (mins < 1) return 'Just now';
      if (mins === 1) return '1 min ago';
      if (mins < 60) return `${mins} mins ago`;
      const hours = Math.floor(mins / 60);
      if (hours === 1) return '1 hr ago';
      if (hours < 24) return `${hours} hrs ago`;
      const days = Math.floor(hours / 24);
      return `${days}d ago`;
    } catch {
      return 'Recently';
    }
  };

  const maxDailyViews = Math.max(
    ...(stats?.dailyTrends?.map(d => Math.max(d.pageviews, d.visitors)) || [10]),
    1
  );

  return (
    <div className="space-y-8 animate-fadeIn">
      {/* Top Banner & Quick Actions */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 bg-gradient-to-r from-slate-900 via-slate-900/90 to-indigo-950/40 p-6 rounded-3xl border border-white/10 shadow-2xl">
        <div>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-brand-accent/20 border border-brand-accent/40 flex items-center justify-center text-brand-accent shadow-inner">
              <BarChart3 className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-xl sm:text-2xl font-display font-black text-white italic uppercase tracking-tight">
                Live Visitor & Traffic <span className="text-brand-accent">Analytics</span>
              </h2>
              <p className="text-slate-400 text-xs mt-0.5">
                Real-time tracking of daily active students, page journeys, device splits, and GA4 integration
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            onClick={handleSendTestHit}
            disabled={isSendingTestHit}
            className="px-3.5 py-2.5 rounded-xl bg-purple-500/15 hover:bg-purple-500/25 text-purple-300 border border-purple-500/30 text-xs font-bold flex items-center gap-2 transition-all cursor-pointer shadow-sm disabled:opacity-50"
            title="Simulate a real-time visitor event to confirm the pipeline"
          >
            <Zap className={`w-3.5 h-3.5 ${isSendingTestHit ? 'animate-bounce text-purple-400' : 'text-purple-300'}`} />
            <span>{isSendingTestHit ? 'Sending Test...' : 'Test Tracking Hit'}</span>
          </button>

          <button
            onClick={() => fetchStats(false)}
            disabled={refreshing}
            className="px-3.5 py-2.5 rounded-xl bg-brand-accent/15 hover:bg-brand-accent/25 text-brand-accent border border-brand-accent/30 text-xs font-bold flex items-center gap-2 transition-all cursor-pointer shadow-sm disabled:opacity-50"
            title="Refresh statistics now"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            <span>{refreshing ? 'Refreshing...' : 'Refresh Stats'}</span>
          </button>
        </div>
      </div>

      {/* Notifications */}
      {testHitNotice && (
        <div className="p-4 rounded-2xl bg-purple-500/15 border border-purple-500/30 flex items-center gap-3 text-purple-200 text-xs shadow-lg animate-fadeIn">
          <CheckCircle2 className="w-4 h-4 text-purple-400 shrink-0" />
          <span>{testHitNotice}</span>
        </div>
      )}

      {gaSaveNotice && (
        <div className="p-4 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 flex items-center gap-3 text-emerald-200 text-xs shadow-lg animate-fadeIn">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{gaSaveNotice}</span>
        </div>
      )}

      {/* Primary KPI Metric Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {/* Today's Unique Visitors */}
        <div className="glass-card p-5 rounded-3xl border-white/10 bg-slate-900/80 shadow-xl relative overflow-hidden">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-[11px] font-black uppercase tracking-wider">Today's Visitors</span>
            <span className="p-2 rounded-xl bg-brand-accent/10 text-brand-accent">
              <Users className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl sm:text-4xl font-display font-black text-white">
              {loading ? '...' : (stats?.todayVisitors || 0)}
            </span>
            <span className="text-xs text-slate-400">unique humans</span>
          </div>
          <div className="mt-2 text-[11px] text-slate-400 flex items-center gap-1.5">
            <span className="text-slate-500">Yesterday:</span>
            <span className="font-bold text-slate-300">{stats?.yesterdayVisitors || 0}</span>
          </div>
        </div>

        {/* Today's Pageviews */}
        <div className="glass-card p-5 rounded-3xl border-white/10 bg-slate-900/80 shadow-xl relative overflow-hidden">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-[11px] font-black uppercase tracking-wider">Today's Pageviews</span>
            <span className="p-2 rounded-xl bg-blue-500/10 text-blue-400">
              <Eye className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl sm:text-4xl font-display font-black text-white">
              {loading ? '...' : (stats?.todayPageviews || 0)}
            </span>
            <span className="text-xs text-slate-400">screens viewed</span>
          </div>
          <div className="mt-2 text-[11px] text-slate-400 flex items-center gap-1.5">
            <span className="text-slate-500">Yesterday:</span>
            <span className="font-bold text-slate-300">{stats?.yesterdayPageviews || 0}</span>
          </div>
        </div>

        {/* Active Now (Last 30 Mins) */}
        <div className="glass-card p-5 rounded-3xl border-white/10 bg-slate-900/80 shadow-xl relative overflow-hidden">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-[11px] font-black uppercase tracking-wider">Active Now</span>
            <span className="p-2 rounded-xl bg-emerald-500/10 text-emerald-400">
              <Activity className="w-4 h-4 animate-pulse" />
            </span>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl sm:text-4xl font-display font-black text-emerald-400">
              {loading ? '...' : (stats?.activeNowVisitors || 0)}
            </span>
            <span className="text-xs text-emerald-400/80 font-bold">online (30m)</span>
          </div>
          <div className="mt-2 text-[11px] text-slate-400">
            Live students currently exploring
          </div>
        </div>

        {/* Total Historical Volume */}
        <div className="glass-card p-5 rounded-3xl border-white/10 bg-slate-900/80 shadow-xl relative overflow-hidden">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-[11px] font-black uppercase tracking-wider">All-Time Pageviews</span>
            <span className="p-2 rounded-xl bg-purple-500/10 text-purple-400">
              <Sparkles className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl sm:text-4xl font-display font-black text-white">
              {loading ? '...' : (stats?.totalPageviews || 0)}
            </span>
            <span className="text-xs text-slate-400">total views</span>
          </div>
          <div className="mt-2 text-[11px] text-slate-400">
            Across {stats?.totalVisitors || 0} unique visitors
          </div>
        </div>
      </div>

      {/* 7-Day Activity & Engagement Trend Chart */}
      <div className="glass-card p-6 rounded-3xl border-white/10 bg-slate-900/80 shadow-2xl">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 mb-6">
          <div>
            <h3 className="text-lg font-display font-black text-white italic uppercase tracking-tight flex items-center gap-2">
              <Calendar className="w-4 h-4 text-brand-accent" />
              Daily Active Engagement Trend (Last 7 Days)
            </h3>
            <p className="text-slate-400 text-xs mt-0.5">
              Comparison between daily unique visitors and total page interactions
            </p>
          </div>
          <div className="flex items-center gap-4 text-xs font-bold">
            <div className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-md bg-blue-500 inline-block" />
              <span className="text-slate-300">Pageviews</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-md bg-brand-accent inline-block" />
              <span className="text-slate-300">Unique Visitors</span>
            </div>
          </div>
        </div>

        {/* Visual Bar Chart */}
        <div className="grid grid-cols-7 gap-2 sm:gap-4 items-end min-h-[180px] pt-6 pb-2 border-b border-white/5">
          {stats?.dailyTrends?.map((day, idx) => {
            const pageviewHeight = Math.max(Math.round((day.pageviews / maxDailyViews) * 100), day.pageviews > 0 ? 8 : 2);
            const visitorHeight = Math.max(Math.round((day.visitors / maxDailyViews) * 100), day.visitors > 0 ? 8 : 2);

            return (
              <div key={day.date || idx} className="flex flex-col items-center gap-2 group h-full justify-end">
                <div className="flex items-end gap-1 sm:gap-1.5 w-full justify-center max-w-[48px] h-[130px]">
                  {/* Pageviews Bar */}
                  <div 
                    style={{ height: `${pageviewHeight}%` }}
                    className="w-1/2 bg-blue-500/80 hover:bg-blue-400 rounded-t-md transition-all duration-300 relative group/bar"
                    title={`${day.label}: ${day.pageviews} pageviews`}
                  >
                    <div className="opacity-0 group-hover/bar:opacity-100 absolute -top-7 left-1/2 -translate-x-1/2 bg-slate-950 text-blue-300 text-[10px] px-1.5 py-0.5 rounded shadow pointer-events-none transition-opacity whitespace-nowrap z-10 border border-white/10">
                      {day.pageviews} views
                    </div>
                  </div>

                  {/* Unique Visitors Bar */}
                  <div 
                    style={{ height: `${visitorHeight}%` }}
                    className="w-1/2 bg-brand-accent/90 hover:bg-brand-accent rounded-t-md transition-all duration-300 relative group/bar"
                    title={`${day.label}: ${day.visitors} unique visitors`}
                  >
                    <div className="opacity-0 group-hover/bar:opacity-100 absolute -top-7 left-1/2 -translate-x-1/2 bg-slate-950 text-amber-300 text-[10px] px-1.5 py-0.5 rounded shadow pointer-events-none transition-opacity whitespace-nowrap z-10 border border-white/10">
                      {day.visitors} users
                    </div>
                  </div>
                </div>

                {/* Day Label */}
                <div className="text-center">
                  <div className="text-[11px] font-bold text-slate-300">{day.label}</div>
                  <div className="text-[10px] text-slate-500">{day.visitors}v / {day.pageviews}p</div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Evaluation Summary for Coach */}
        <div className="mt-5 p-4 rounded-2xl bg-brand-accent/5 border border-brand-accent/20 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2.5 text-slate-300">
            <Sparkles className="w-4 h-4 text-brand-accent shrink-0" />
            <span>
              <strong>Engagement Insight:</strong> Each visiting user explores an average of{' '}
              <strong className="text-white">
                {stats?.totalVisitors && stats?.totalVisitors > 0
                  ? (stats.totalPageviews / stats.totalVisitors).toFixed(1)
                  : '1.0'}
              </strong>{' '}
              pages per session.
            </span>
          </div>
          <span className="text-[11px] text-slate-400 bg-white/5 px-2.5 py-1 rounded-lg border border-white/5">
            Auto-refreshes every 45s
          </span>
        </div>
      </div>

      {/* Two Column Grid: Top Explored Pages & Device / Referrer Split */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Top Explored Pages */}
        <div className="glass-card p-6 rounded-3xl border-white/10 bg-slate-900/80 shadow-2xl">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h3 className="text-lg font-display font-black text-white italic uppercase tracking-tight flex items-center gap-2">
                <Compass className="w-4 h-4 text-brand-accent" />
                Top Explored Pages
              </h3>
              <p className="text-slate-400 text-xs mt-0.5">Which features students visit most</p>
            </div>
            <span className="text-xs text-slate-400 font-bold">Views</span>
          </div>

          <div className="space-y-3.5">
            {stats?.topPages && stats.topPages.length > 0 ? (
              stats.topPages.map((page, index) => (
                <div key={page.path} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2 truncate max-w-[70%]">
                      <span className="w-5 h-5 rounded-md bg-white/5 text-slate-400 flex items-center justify-center text-[10px] font-bold shrink-0">
                        {index + 1}
                      </span>
                      <span className="font-mono text-slate-200 font-bold truncate" title={page.path}>
                        {page.path}
                      </span>
                      {page.path === '/play/shop' && (
                        <span className="px-1.5 py-0.2 rounded text-[9px] font-bold bg-emerald-500/20 text-emerald-400">
                          Shop 🎁
                        </span>
                      )}
                      {page.path === '/tournament-registration' && (
                        <span className="px-1.5 py-0.2 rounded text-[9px] font-bold bg-amber-500/20 text-amber-400">
                          Arena 🏆
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-white">{page.views}</span>
                      <span className="text-[11px] text-slate-500 w-10 text-right">{page.percentage}%</span>
                    </div>
                  </div>
                  {/* Progress Bar */}
                  <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-brand-accent to-amber-500 rounded-full transition-all duration-500"
                      style={{ width: `${Math.max(page.percentage, 4)}%` }}
                    />
                  </div>
                </div>
              ))
            ) : (
              <div className="py-12 text-center text-slate-500 text-xs">
                No pageview data recorded yet. Browse any page to log the first visit!
              </div>
            )}
          </div>
        </div>

        {/* Device Types & Traffic Sources */}
        <div className="space-y-6">
          {/* Device Split Card */}
          <div className="glass-card p-6 rounded-3xl border-white/10 bg-slate-900/80 shadow-2xl">
            <h3 className="text-lg font-display font-black text-white italic uppercase tracking-tight flex items-center gap-2 mb-1">
              <Smartphone className="w-4 h-4 text-brand-accent" />
              Device Distribution
            </h3>
            <p className="text-slate-400 text-xs mb-5">Mobile phones vs. Desktop laptops vs. Tablets</p>

            <div className="grid grid-cols-3 gap-3 text-center">
              {/* Desktop */}
              <div className="p-3.5 rounded-2xl bg-white/5 border border-white/5 space-y-1">
                <Monitor className="w-5 h-5 text-blue-400 mx-auto" />
                <div className="text-xl font-display font-black text-white">
                  {stats?.deviceBreakdown?.desktopPct || 0}%
                </div>
                <div className="text-[10px] text-slate-400 uppercase tracking-wider font-bold">Desktop</div>
                <div className="text-[10px] text-slate-500">{stats?.deviceBreakdown?.desktop || 0} hits</div>
              </div>

              {/* Mobile */}
              <div className="p-3.5 rounded-2xl bg-white/5 border border-white/5 space-y-1">
                <Smartphone className="w-5 h-5 text-emerald-400 mx-auto" />
                <div className="text-xl font-display font-black text-white">
                  {stats?.deviceBreakdown?.mobilePct || 0}%
                </div>
                <div className="text-[10px] text-slate-400 uppercase tracking-wider font-bold">Mobile</div>
                <div className="text-[10px] text-slate-500">{stats?.deviceBreakdown?.mobile || 0} hits</div>
              </div>

              {/* Tablet */}
              <div className="p-3.5 rounded-2xl bg-white/5 border border-white/5 space-y-1">
                <Globe className="w-5 h-5 text-purple-400 mx-auto" />
                <div className="text-xl font-display font-black text-white">
                  {stats?.deviceBreakdown?.tabletPct || 0}%
                </div>
                <div className="text-[10px] text-slate-400 uppercase tracking-wider font-bold">Tablet</div>
                <div className="text-[10px] text-slate-500">{stats?.deviceBreakdown?.tablet || 0} hits</div>
              </div>
            </div>
          </div>

          {/* Traffic Sources / Referrers */}
          <div className="glass-card p-6 rounded-3xl border-white/10 bg-slate-900/80 shadow-2xl">
            <h3 className="text-lg font-display font-black text-white italic uppercase tracking-tight flex items-center gap-2 mb-1">
              <Share2 className="w-4 h-4 text-brand-accent" />
              Traffic Sources & Referrers
            </h3>
            <p className="text-slate-400 text-xs mb-4">Where incoming visitors arrive from</p>

            <div className="space-y-2.5">
              {stats?.topReferrers && stats.topReferrers.length > 0 ? (
                stats.topReferrers.map(ref => (
                  <div key={ref.name} className="flex items-center justify-between p-2.5 rounded-xl bg-white/5 border border-white/5 text-xs">
                    <span className="text-slate-200 font-bold truncate">{ref.name}</span>
                    <span className="px-2 py-0.5 rounded-md bg-white/10 text-slate-300 font-bold text-[11px]">
                      {ref.count} hits
                    </span>
                  </div>
                ))
              ) : (
                <div className="py-6 text-center text-slate-500 text-xs">
                  Direct visits and bookmarks recorded.
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Live Visitor Stream Feed (Latest 25 Events) */}
      <div className="glass-card p-6 rounded-3xl border-white/10 bg-slate-900/80 shadow-2xl">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-lg font-display font-black text-white italic uppercase tracking-tight flex items-center gap-2">
              <Activity className="w-4 h-4 text-emerald-400" />
              Live Activity Stream (Real-Time Log)
            </h3>
            <p className="text-slate-400 text-xs mt-0.5">Most recent page hits and student interactions</p>
          </div>
          <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
            Live Ingestion
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-white/10 text-slate-400 font-bold uppercase tracking-wider text-[10px]">
                <th className="py-3 px-3">Time</th>
                <th className="py-3 px-3">Page / Path</th>
                <th className="py-3 px-3">Device</th>
                <th className="py-3 px-3">Event</th>
                <th className="py-3 px-3">Timezone</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {stats?.recentEvents && stats.recentEvents.length > 0 ? (
                stats.recentEvents.map((evt, idx) => (
                  <tr key={evt.id || idx} className="hover:bg-white/[0.02] transition-colors">
                    <td className="py-2.5 px-3 whitespace-nowrap text-slate-400 text-[11px]">
                      {formatRelativeTime(evt.timestamp)}
                    </td>
                    <td className="py-2.5 px-3 font-mono font-bold text-slate-200">
                      {evt.path}
                    </td>
                    <td className="py-2.5 px-3">
                      <span className="capitalize px-2 py-0.5 rounded text-[10px] font-bold bg-white/5 text-slate-300 border border-white/5">
                        {evt.deviceType || 'Desktop'}
                      </span>
                    </td>
                    <td className="py-2.5 px-3">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                        evt.eventType === 'test_verification' 
                          ? 'bg-purple-500/20 text-purple-300 border border-purple-500/30'
                          : evt.eventType === 'pageview'
                          ? 'bg-blue-500/15 text-blue-300 border border-blue-500/20'
                          : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                      }`}>
                        {evt.eventType}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-slate-500 text-[11px]">
                      {evt.timezone || 'UTC'}
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-slate-500 text-xs">
                    No recent events yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Google Analytics 4 (GA4) Dual-Track Integration Box */}
      <div className="glass-card p-6 rounded-3xl border-brand-accent/20 bg-gradient-to-br from-slate-900 via-slate-900 to-indigo-950/30 shadow-2xl">
        <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-6">
          <div className="space-y-2 max-w-xl">
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-1 rounded-md text-[10px] font-bold uppercase tracking-wider bg-brand-accent/20 text-brand-accent border border-brand-accent/40">
                Google Analytics 4 (GA4)
              </span>
              {stats?.gaConfig?.gaMeasurementId ? (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                  Dual-Stream Active
                </span>
              ) : (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-800 text-slate-400 border border-white/5">
                  Self-Hosted Only
                </span>
              )}
            </div>

            <h3 className="text-lg font-display font-black text-white italic uppercase tracking-tight">
              Optional Google Analytics 4 Measurement ID
            </h3>
            <p className="text-slate-400 text-xs leading-relaxed">
              In addition to our built-in offline-safe server logs, you can stream all pageviews directly into your official Google Analytics account. Simply enter your <code className="text-brand-accent font-bold">G-XXXXXXXXXX</code> ID below.
            </p>
          </div>

          {/* Form */}
          <form onSubmit={handleSaveGaTag} className="flex flex-col sm:flex-row gap-2.5 w-full lg:w-auto">
            <input
              type="text"
              value={gaInput}
              onChange={(e) => setGaInput(e.target.value)}
              placeholder="e.g. G-ABC123XYZ"
              className="px-4 py-2.5 rounded-xl bg-slate-950/90 border border-white/10 text-white text-xs font-mono placeholder:text-slate-600 focus:outline-none focus:border-brand-accent min-w-[220px]"
            />
            <button
              type="submit"
              disabled={isSavingGa}
              className="px-5 py-2.5 rounded-xl bg-brand-accent hover:bg-brand-accent/90 text-slate-950 font-black text-xs uppercase tracking-wider transition-all cursor-pointer shadow-lg shadow-brand-accent/20 disabled:opacity-50 flex items-center justify-center gap-2"
            >
              <Shield className="w-3.5 h-3.5" />
              <span>{isSavingGa ? 'Saving...' : 'Save & Activate'}</span>
            </button>
          </form>
        </div>

        {/* Step-by-step guidance for Academy Admin */}
        <div className="mt-5 pt-4 border-t border-white/5 grid grid-cols-1 md:grid-cols-3 gap-4 text-xs text-slate-400">
          <div className="flex items-start gap-2">
            <span className="w-5 h-5 rounded-full bg-white/10 text-white text-[10px] font-bold flex items-center justify-center shrink-0 mt-0.5">1</span>
            <span>Go to <a href="https://analytics.google.com" target="_blank" rel="noopener noreferrer" className="text-brand-accent underline">analytics.google.com</a> and create a free Web property.</span>
          </div>
          <div className="flex items-start gap-2">
            <span className="w-5 h-5 rounded-full bg-white/10 text-white text-[10px] font-bold flex items-center justify-center shrink-0 mt-0.5">2</span>
            <span>Copy the Measurement ID (format: <strong>G-XXXXXXXXXX</strong>) from your Web Data Stream.</span>
          </div>
          <div className="flex items-start gap-2">
            <span className="w-5 h-5 rounded-full bg-white/10 text-white text-[10px] font-bold flex items-center justify-center shrink-0 mt-0.5">3</span>
            <span>Paste it above. The app will immediately inject the Google tag into every page automatically.</span>
          </div>
        </div>
      </div>
    </div>
  );
}
