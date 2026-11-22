import React, { useEffect, useState } from 'react';
import { Zap, Gift, Lock, CheckCircle2, ChevronRight, Package, Truck, Medal, Watch, Crown, Info } from 'lucide-react';
import { usePlayAuth } from '../../context/PlayAuthContext';
import PlayAuthModal from '../../components/PlayAuthModal';
import ClaimPrizeModal from '../../components/shop/ClaimPrizeModal';
import { PHYSICAL_SHOP_ITEMS, ShopItem, ShopOrder } from '../../data/xpShopData';
import { haptics } from '../../lib/haptics';
import { ScreenHeader, Skeleton } from '../ui';
import { BottomSheet } from '../gameUi';
import { prizeProgress } from '../progress';

const ITEM_ICON: Record<ShopItem['imageType'], { icon: typeof Gift; tone: string }> = {
  wristband: { icon: Watch, tone: 'text-green-400 bg-green-500/10' },
  silver_medal: { icon: Medal, tone: 'text-slate-200 bg-slate-400/10' },
  gold_medal: { icon: Medal, tone: 'text-yellow-300 bg-yellow-400/10' },
  chess_set: { icon: Crown, tone: 'text-emerald-300 bg-emerald-400/10' },
};

const STATUS: Record<ShopOrder['status'], { label: string; tone: string; icon: typeof Package }> = {
  pending_dispatch: { label: 'Preparing', tone: 'text-green-400 bg-green-500/10', icon: Package },
  dispatched: { label: 'On the way', tone: 'text-sky-300 bg-sky-400/10', icon: Truck },
  delivered: { label: 'Delivered', tone: 'text-emerald-300 bg-emerald-400/10', icon: CheckCircle2 },
};

/**
 * Rewards tab: XP balance, progress to the next 25,000 XP prize, the physical prizes and past orders.
 * Claiming uses the existing ClaimPrizeModal (same createShopOrder flow as the website's XPShopPage).
 * There is intentionally no way to buy XP here.
 */
export default function RewardsScreen() {
  const { user, userProfile, loading, refreshProfile } = usePlayAuth();
  const [authOpen, setAuthOpen] = useState(false);
  const [claimItem, setClaimItem] = useState<ShopItem | null>(null);
  const [orders, setOrders] = useState<ShopOrder[] | null>(null);
  const [info, setInfo] = useState<ShopItem | 'how' | null>(null);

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
      <div className="mx-4 rounded-2xl p-4 bg-gradient-to-br from-green-600/15 to-slate-900 border border-green-600/30">
        {signedIn ? (
          <>
            <p className="text-xs text-slate-400">Your XP</p>
            <p className="flex items-center gap-2 text-3xl font-extrabold text-white">
              <Zap className="w-6 h-6 text-green-500" /> {points.toLocaleString()}
            </p>
            <div className="mt-4 flex justify-between text-xs">
              <span className="text-slate-300">Next prize milestone: <b className="text-white">{(prog.next / 1000).toLocaleString()}k XP</b></span>
              <span className="text-green-400 font-semibold">{prog.left.toLocaleString()} to go</span>
            </div>
            <div className="mt-1.5 h-2.5 rounded-full bg-slate-950/70 overflow-hidden">
              <div className="h-full rounded-full bg-gradient-to-r from-green-600 to-yellow-300 transition-all duration-500" style={{ width: `${prog.pct}%` }} />
            </div>
            <p className="mt-2 text-xs text-slate-400">Every 25,000 XP unlocks a physical prize milestone.</p>
          </>
        ) : (
          <>
            <p className="font-semibold text-white">Earn XP, win real prizes</p>
            <p className="text-sm text-slate-400 mt-1">Sign in to see your XP balance and claim medals, wristbands and chess sets.</p>
            <button onClick={() => { haptics.light(); setAuthOpen(true); }} className="native-press mt-3 w-full py-3 rounded-xl bg-green-500 text-slate-950 font-bold">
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
            <li key={item.id} className={`rounded-2xl border p-4 bg-slate-900/80 ${unlocked ? 'border-green-500/40' : 'border-slate-800'}`}>
              <div className="flex items-start gap-3">
                <span className={`w-12 h-12 shrink-0 rounded-xl flex items-center justify-center ${tone}`}><Icon className="w-6 h-6" /></span>
                <button onClick={() => { haptics.light(); setInfo(item); }} className="flex-1 min-w-0 text-left">
                  <p className="font-semibold text-white leading-snug">{item.title}</p>
                  <p className="text-xs text-slate-400 mt-0.5">{item.shortDesc} <span className="text-green-400/90 font-medium whitespace-nowrap">Details</span></p>
                  <p className="mt-1.5 text-sm font-bold text-green-400">{item.xpCost.toLocaleString()} XP</p>
                </button>
                {unlocked
                  ? <span className="shrink-0 px-2 py-1 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-300">Unlocked</span>
                  : <Lock className="shrink-0 w-4 h-4 text-slate-500 mt-1" aria-label="Locked" />}
              </div>
              {signedIn && !unlocked && (
                <div className="mt-3">
                  <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden"><div className="h-full bg-green-500/70" style={{ width: `${pct}%` }} /></div>
                  <p className="mt-1 text-xs text-slate-500">{(item.xpCost - points).toLocaleString()} XP more to unlock</p>
                </div>
              )}
              {unlocked && item.inStock && (
                <button onClick={() => claim(item)} className="native-press mt-3 w-full py-2.5 rounded-xl border border-green-500/60 text-green-400 font-bold">
                  Claim this prize
                </button>
              )}
              {!item.inStock && <p className="mt-2 text-xs text-slate-500">Out of stock right now</p>}
            </li>
          );
        })}
      </ul>

      <button onClick={() => { haptics.light(); setInfo('how'); }} className="native-press mx-4 mt-3 w-[calc(100%-2rem)] flex items-center gap-3 px-4 py-3.5 rounded-2xl bg-slate-900/80 border border-slate-800 text-left">
        <Info className="w-5 h-5 text-green-500" />
        <span className="flex-1 text-white">How claiming and delivery work</span>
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

      <BottomSheet open={!!info} onClose={() => setInfo(null)}>
        <div className="max-h-[72vh] overflow-y-auto -mx-5 px-5">
          {info === 'how' ? (
            <>
              <p className="text-lg font-bold text-white">How it works</p>
              <ol className="mt-3 space-y-3">
                {[
                  ['Earn XP', 'Play daily puzzles, quizzes and games. Correct answers and daily streaks add XP to your balance.'],
                  ['Claim your prize', 'When you have enough XP, tap Claim and enter your delivery address. The XP is taken when you submit.'],
                  ['Delivered to your door', 'ChessMed sends your medal, chess set or wristband by courier, with tracking shown under Your orders.'],
                ].map(([t, d], i) => (
                  <li key={t} className="flex gap-3">
                    <span className="w-7 h-7 shrink-0 rounded-full bg-green-500 text-slate-950 text-sm font-bold flex items-center justify-center">{i + 1}</span>
                    <div><p className="font-semibold text-white">{t}</p><p className="text-sm text-slate-400">{d}</p></div>
                  </li>
                ))}
              </ol>
              <p className="mt-5 text-sm font-semibold text-slate-300">Delivery times</p>
              <ul className="mt-2 rounded-2xl bg-slate-950/50 border border-slate-800 divide-y divide-slate-800">
                {items.map((it) => (
                  <li key={it.id} className="flex justify-between gap-3 px-4 py-2.5 text-sm">
                    <span className="text-slate-300 min-w-0 truncate">{it.title.replace(/^ChessMed /, '')}</span>
                    <span className="text-white font-medium shrink-0">{it.deliveryTimeDays}</span>
                  </li>
                ))}
              </ul>
            </>
          ) : info ? (
            <>
              <p className="text-xs font-semibold text-green-400">{info.badge}</p>
              <p className="mt-0.5 text-lg font-bold text-white leading-snug">{info.title}</p>
              <p className="mt-1 text-sm font-bold text-green-400">{info.xpCost.toLocaleString()} XP · Delivery {info.deliveryTimeDays}</p>
              <p className="mt-3 text-sm text-slate-300 leading-relaxed">{info.fullDesc}</p>
              <ul className="mt-3 space-y-1.5">
                {info.features.map((f) => (
                  <li key={f} className="flex gap-2 text-sm text-slate-300"><CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />{f}</li>
                ))}
              </ul>
              <ul className="mt-3 rounded-2xl bg-slate-950/50 border border-slate-800 divide-y divide-slate-800">
                {info.specs.map((sp) => <li key={sp} className="px-4 py-2.5 text-sm text-slate-400">{sp}</li>)}
              </ul>
              {signedIn && points >= info.xpCost && info.inStock ? (
                <button onClick={() => { const it = info; setInfo(null); claim(it); }} className="native-press mt-4 w-full py-3.5 rounded-xl bg-green-500 text-slate-950 font-bold">Claim this prize</button>
              ) : (
                <p className="mt-4 text-sm text-slate-500 text-center">{!info.inStock ? 'Out of stock right now' : signedIn ? `${(info.xpCost - points).toLocaleString()} XP more to unlock` : 'Sign in to claim prizes'}</p>
              )}
            </>
          ) : null}
        </div>
      </BottomSheet>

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
