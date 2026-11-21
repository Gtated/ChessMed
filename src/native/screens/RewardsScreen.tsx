import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Zap, Gift, Lock, CheckCircle2, ChevronRight, Package, Truck, Medal, Watch, Crown } from 'lucide-react';
import { usePlayAuth } from '../../context/PlayAuthContext';
import PlayAuthModal from '../../components/PlayAuthModal';
import ClaimPrizeModal from '../../components/shop/ClaimPrizeModal';
import { PHYSICAL_SHOP_ITEMS, ShopItem, ShopOrder } from '../../data/xpShopData';
import { haptics } from '../../lib/haptics';
import { ScreenHeader, Skeleton } from '../ui';
import { prizeProgress } from '../progress';

const ITEM_ICON: Record<ShopItem['imageType'], { icon: typeof Gift; tone: string }> = {
  wristband: { icon: Watch, tone: 'text-amber-300 bg-amber-400/10' },
  silver_medal: { icon: Medal, tone: 'text-slate-200 bg-slate-400/10' },
  gold_medal: { icon: Medal, tone: 'text-yellow-300 bg-yellow-400/10' },
  chess_set: { icon: Crown, tone: 'text-emerald-300 bg-emerald-400/10' },
};

const STATUS: Record<ShopOrder['status'], { label: string; tone: string; icon: typeof Package }> = {
  pending_dispatch: { label: 'Preparing', tone: 'text-amber-300 bg-amber-400/10', icon: Package },
  dispatched: { label: 'On the way', tone: 'text-sky-300 bg-sky-400/10', icon: Truck },
  delivered: { label: 'Delivered', tone: 'text-emerald-300 bg-emerald-400/10', icon: CheckCircle2 },
};

/**
 * Rewards tab: XP balance, progress to the next 25,000 XP prize, the physical prizes and past orders.
 * Claiming uses the existing ClaimPrizeModal (same createShopOrder flow as the website's XPShopPage).
 * There is intentionally no way to buy XP here.
 */
export default function RewardsScreen() {
  const navigate = useNavigate();
  const { user, userProfile, loading, refreshProfile } = usePlayAuth();
  const [authOpen, setAuthOpen] = useState(false);
  const [claimItem, setClaimItem] = useState<ShopItem | null>(null);
  const [orders, setOrders] = useState<ShopOrder[] | null>(null);

  // Same source as XPShopPage: the server's order list, filtered to this user.
  useEffect(() => {
    if (!user?.uid) { setOrders([]); return; }
    let alive = true;
    setOrders(null);
    (async () => {
      try {
        const res = await fetch('/api/shop/orders');
        const all: ShopOrder[] = res.ok ? await res.json() : [];
        const mine = Array.isArray(all) ? all.filter((o) => o.userId === user.uid || (!!user.email && o.userEmail === user.email)) : [];
        mine.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
        if (alive) setOrders(mine);
      } catch {
        if (alive) setOrders([]);
      }
    })();
    return () => { alive = false; };
  }, [user?.uid]);

  if (loading && !userProfile) {
    return (
      <div className="px-4 pt-6 space-y-4" aria-busy="true">
        <Skeleton className="h-8 w-1/2" /><Skeleton className="h-36" /><Skeleton className="h-24" /><Skeleton className="h-24" />
      </div>
    );
  }

  const signedIn = !!user && !!userProfile;
  const points = userProfile?.points ?? 0;
  const prog = prizeProgress(points);
  const items = [...PHYSICAL_SHOP_ITEMS].sort((a, b) => a.xpCost - b.xpCost);

  const claim = (item: ShopItem) => {
    haptics.light();
    if (!signedIn) { setAuthOpen(true); return; }
    setClaimItem(item);
  };

  return (
    <div className="pb-8">
      <ScreenHeader title="Rewards" subtitle="Turn your XP into real prizes" />

      {/* Balance + milestone progress */}
      <div className="mx-4 rounded-2xl p-4 bg-gradient-to-br from-amber-500/15 to-slate-900 border border-amber-500/30">
        {signedIn ? (
          <>
            <p className="text-xs text-slate-400">Your XP</p>
            <p className="flex items-center gap-2 text-3xl font-extrabold text-white">
              <Zap className="w-6 h-6 text-amber-400" /> {points.toLocaleString()}
            </p>
            <div className="mt-4 flex justify-between text-xs">
              <span className="text-slate-300">Next prize milestone: <b className="text-white">{(prog.next / 1000).toLocaleString()}k XP</b></span>
              <span className="text-amber-300 font-semibold">{prog.left.toLocaleString()} to go</span>
            </div>
            <div className="mt-1.5 h-2.5 rounded-full bg-slate-950/70 overflow-hidden">
              <div className="h-full rounded-full bg-gradient-to-r from-amber-500 to-yellow-300 transition-all duration-500" style={{ width: `${prog.pct}%` }} />
            </div>
            <p className="mt-2 text-xs text-slate-400">Every 25,000 XP unlocks a physical prize milestone.</p>
          </>
        ) : (
          <>
            <p className="font-semibold text-white">Earn XP, win real prizes</p>
            <p className="text-sm text-slate-400 mt-1">Sign in to see your XP balance and claim medals, wristbands and chess sets.</p>
            <button onClick={() => { haptics.light(); setAuthOpen(true); }} className="native-press mt-3 w-full py-3 rounded-xl bg-amber-400 text-slate-950 font-bold">
              Sign in / Play as guest
            </button>
          </>
        )}
      </div>

      {/* Prizes */}
      <h2 className="px-4 mt-6 mb-2 text-sm font-semibold text-slate-300">Prizes</h2>
      <ul className="px-4 space-y-3">
        {items.map((item) => {
          const unlocked = signedIn && points >= item.xpCost;
          const pct = Math.min(100, (points / item.xpCost) * 100);
          const { icon: Icon, tone } = ITEM_ICON[item.imageType] || ITEM_ICON.wristband;
          return (
            <li key={item.id} className={`rounded-2xl border p-4 bg-slate-900/80 ${unlocked ? 'border-amber-400/40' : 'border-slate-800'}`}>
              <div className="flex items-start gap-3">
                <span className={`w-12 h-12 shrink-0 rounded-xl flex items-center justify-center ${tone}`}><Icon className="w-6 h-6" /></span>
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-white leading-snug">{item.title}</p>
                  <p className="text-xs text-slate-400 mt-0.5">{item.shortDesc}</p>
                  <p className="mt-1.5 text-sm font-bold text-amber-300">{item.xpCost.toLocaleString()} XP</p>
                </div>
                {unlocked
                  ? <span className="shrink-0 px-2 py-1 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-300">Unlocked</span>
                  : <Lock className="shrink-0 w-4 h-4 text-slate-500 mt-1" aria-label="Locked" />}
              </div>
              {signedIn && !unlocked && (
                <div className="mt-3">
                  <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden"><div className="h-full bg-amber-400/70" style={{ width: `${pct}%` }} /></div>
                  <p className="mt-1 text-xs text-slate-500">{(item.xpCost - points).toLocaleString()} XP more to unlock</p>
                </div>
              )}
              {unlocked && item.inStock && (
                <button onClick={() => claim(item)} className="native-press mt-3 w-full py-2.5 rounded-xl border border-amber-400/60 text-amber-300 font-bold">
                  Claim this prize
                </button>
              )}
              {!item.inStock && <p className="mt-2 text-xs text-slate-500">Out of stock right now</p>}
            </li>
          );
        })}
      </ul>

      <button onClick={() => { haptics.light(); navigate('/shop'); }} className="native-press mx-4 mt-3 w-[calc(100%-2rem)] flex items-center gap-3 px-4 py-3.5 rounded-2xl bg-slate-900/80 border border-slate-800 text-left">
        <Gift className="w-5 h-5 text-amber-400" />
        <span className="flex-1 text-white">Prize details & how delivery works</span>
        <ChevronRight className="w-4 h-4 text-slate-500" />
      </button>

      {/* Orders */}
      {signedIn && (
        <section className="mt-6">
          <h2 className="px-4 mb-2 text-sm font-semibold text-slate-300">Your orders</h2>
          {orders === null ? (
            <div className="px-4 space-y-2"><Skeleton className="h-14" /><Skeleton className="h-14" /></div>
          ) : orders.length === 0 ? (
            <p className="px-4 text-sm text-slate-500">No prizes claimed yet. Your claimed prizes and their delivery status will show here.</p>
          ) : (
            <ul className="mx-4 rounded-2xl bg-slate-900/80 border border-slate-800 divide-y divide-slate-800">
              {orders.map((o) => {
                const s = STATUS[o.status] || STATUS.pending_dispatch;
                const created = o.createdAt ? new Date(o.createdAt) : null;
                return (
                  <li key={o.id || o.orderNumber} className="flex items-center gap-3 px-4 py-3">
                    <div className="flex-1 min-w-0">
                      <p className="text-sm text-white truncate">{o.itemTitle}</p>
                      <p className="text-xs text-slate-500">
                        #{o.orderNumber}{created && !isNaN(created.getTime()) ? ` · ${created.toLocaleDateString()}` : ''} · {o.xpSpent.toLocaleString()} XP
                      </p>
                      {o.trackingNumber && <p className="text-xs text-slate-400 truncate">{o.courierName ? `${o.courierName}: ` : 'Tracking: '}{o.trackingNumber}</p>}
                    </div>
                    <span className={`shrink-0 inline-flex items-center gap-1 px-2 py-1 rounded-full text-[10px] font-bold ${s.tone}`}><s.icon className="w-3 h-3" />{s.label}</span>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}

      <ClaimPrizeModal
        item={claimItem}
        userProfile={userProfile}
        user={user}
        isOpen={!!claimItem}
        onClose={() => setClaimItem(null)}
        onOrderSuccess={(order) => {
          setOrders((prev) => [order, ...(prev || [])]);
          refreshProfile().catch(() => {});
        }}
      />
      <PlayAuthModal isOpen={authOpen} onClose={() => setAuthOpen(false)} />
    </div>
  );
}
