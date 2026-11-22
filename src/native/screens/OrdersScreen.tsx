import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Gift } from 'lucide-react';
import { usePlayAuth } from '../../context/PlayAuthContext';
import { haptics } from '../../lib/haptics';
import { GameHeader, SignInCard } from '../gameUi';
import { Skeleton } from '../ui';
import { useMyOrders, OrderCard } from '../orders';

/** Profile > Your orders: every prize the player has claimed and where it is (Preparing / On the way / Delivered). */
export default function OrdersScreen() {
  const navigate = useNavigate();
  const { user } = usePlayAuth();
  const [orders] = useMyOrders();

  return (
    <div className="pb-8">
      <GameHeader title="Your orders" subtitle="Prizes you claimed and their delivery status" />

      {!user ? (
        <SignInCard game="ChessMed" blurb="Sign in to see the prizes you claimed and track their delivery." />
      ) : orders === null ? (
        <div className="mx-4 space-y-3" aria-busy="true"><Skeleton className="h-36" /><Skeleton className="h-36" /></div>
      ) : orders.length === 0 ? (
        <div className="mx-4 rounded-2xl bg-slate-900/80 border border-slate-800 p-6 text-center">
          <span className="mx-auto w-14 h-14 rounded-2xl bg-green-500/10 text-green-400 flex items-center justify-center"><Gift className="w-7 h-7" /></span>
          <p className="mt-3 font-bold text-white">No prizes yet</p>
          <p className="mt-1 text-sm text-slate-400">Earn XP in games, then claim a medal, wristband or chess set in Rewards. It will show here with its delivery status.</p>
          <button onClick={() => { haptics.light(); navigate('/rewards'); }} className="native-press mt-4 w-full py-3 rounded-xl bg-green-500 text-slate-950 font-bold">See prizes</button>
        </div>
      ) : (
        <ul className="mx-4 space-y-3 sm:space-y-0 sm:grid sm:grid-cols-2 sm:gap-3">
          {orders.map((o) => <OrderCard key={o.id || o.orderNumber} o={o} />)}
        </ul>
      )}
    </div>
  );
}
