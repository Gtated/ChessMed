/** App-only: the signed-in player's claimed prizes ("Your orders") and their delivery status. */
import React, { useEffect, useState } from 'react';
import { Package, Truck, CheckCircle2, Gift } from 'lucide-react';
import type { ShopOrder } from '../data/xpShopData';
import { usePlayAuth } from '../context/PlayAuthContext';

export const ORDER_STATUS: Record<ShopOrder['status'], { label: string; tone: string; icon: typeof Package; step: number }> = {
  pending_dispatch: { label: 'Preparing', tone: 'text-green-400 bg-green-500/10', icon: Package, step: 0 },
  dispatched: { label: 'On the way', tone: 'text-sky-300 bg-sky-400/10', icon: Truck, step: 1 },
  delivered: { label: 'Delivered', tone: 'text-emerald-300 bg-emerald-400/10', icon: CheckCircle2, step: 2 },
};

/** Same source as the website's XPShopPage: the server's order list, filtered to this player. null = loading. */
export function useMyOrders(): [ShopOrder[] | null, React.Dispatch<React.SetStateAction<ShopOrder[] | null>>] {
  const { user } = usePlayAuth();
  const [orders, setOrders] = useState<ShopOrder[] | null>(null);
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
  }, [user?.uid, user?.email]);
  return [orders, setOrders];
}

const dateOf = (s?: string) => {
  const d = s ? new Date(s) : null;
  return d && !isNaN(d.getTime()) ? d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : '';
};

/** Compact row (Rewards tab). */
export function OrderRow({ o }: { o: ShopOrder; key?: React.Key }) {
  const s = ORDER_STATUS[o.status] || ORDER_STATUS.pending_dispatch;
  return (
    <li className="flex items-center gap-3 px-4 py-3">
      <div className="flex-1 min-w-0">
        <p className="text-sm text-white truncate">{o.itemTitle}</p>
        <p className="text-xs text-slate-500">#{o.orderNumber}{dateOf(o.createdAt) ? ` · ${dateOf(o.createdAt)}` : ''} · {o.xpSpent.toLocaleString()} XP</p>
        {o.trackingNumber && <p className="text-xs text-slate-400 truncate">{o.courierName ? `${o.courierName}: ` : 'Tracking: '}{o.trackingNumber}</p>}
      </div>
      <span className={`shrink-0 inline-flex items-center gap-1 px-2 py-1 rounded-full text-[10px] font-bold ${s.tone}`}><s.icon className="w-3 h-3" />{s.label}</span>
    </li>
  );
}

const STEPS = ['Claimed', 'Dispatched', 'Delivered'];

/** Full card with a 3-step delivery tracker (Your orders screen). */
export function OrderCard({ o }: { o: ShopOrder; key?: React.Key }) {
  const s = ORDER_STATUS[o.status] || ORDER_STATUS.pending_dispatch;
  return (
    <li className="rounded-2xl bg-slate-900/80 border border-slate-800 p-4">
      <div className="flex items-start gap-3">
        <span className="w-11 h-11 shrink-0 rounded-xl bg-green-500/10 text-green-400 flex items-center justify-center"><Gift className="w-5 h-5" /></span>
        <div className="flex-1 min-w-0">
          <p className="font-bold text-white leading-tight">{o.itemTitle}</p>
          <p className="mt-0.5 text-xs text-slate-500">Order #{o.orderNumber}{dateOf(o.createdAt) ? ` · ${dateOf(o.createdAt)}` : ''}</p>
          <p className="text-xs text-slate-500">{o.xpSpent.toLocaleString()} XP</p>
        </div>
        <span className={`shrink-0 inline-flex items-center gap-1 px-2 py-1 rounded-full text-[10px] font-bold ${s.tone}`}><s.icon className="w-3 h-3" />{s.label}</span>
      </div>

      {/* Tracker */}
      <div className="mt-4 flex items-center">
        {STEPS.map((label, i) => (
          <React.Fragment key={label}>
            {i > 0 && <span className={`flex-1 h-0.5 ${i <= s.step ? 'bg-green-500' : 'bg-slate-700'}`} />}
            <span className={`w-3 h-3 rounded-full ${i <= s.step ? 'bg-green-500' : 'bg-slate-700'}`} />
          </React.Fragment>
        ))}
      </div>
      <div className="mt-1.5 flex justify-between text-[10px] font-semibold">
        {STEPS.map((label, i) => <span key={label} className={i <= s.step ? 'text-green-400' : 'text-slate-500'}>{label}</span>)}
      </div>

      {(o.courierName || o.trackingNumber) && (
        <p className="mt-3 rounded-lg bg-slate-950/60 px-3 py-2 text-xs text-slate-300">
          <Truck className="inline w-3.5 h-3.5 mr-1 text-sky-300" />
          {o.courierName || 'Courier'}{o.trackingNumber ? ` · Tracking ${o.trackingNumber}` : ''}
        </p>
      )}
    </li>
  );
}
