import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { 
  Trophy, 
  Sparkles, 
  Package, 
  Gift, 
  Flame, 
  CheckCircle2, 
  ShieldCheck, 
  Truck, 
  Lock, 
  ArrowRight, 
  ExternalLink,
  Clock,
  MapPin,
  ChevronRight,
  Info
} from 'lucide-react';
import { Link } from 'react-router-dom';
import SEO from '../../components/SEO';
import { usePlayAuth } from '../../context/PlayAuthContext';
import { PHYSICAL_SHOP_ITEMS, ShopItem, ShopOrder } from '../../data/xpShopData';
import ClaimPrizeModal from '../../components/shop/ClaimPrizeModal';
import PlayAuthModal from '../../components/PlayAuthModal';

export default function XPShopPage() {
  const { user, userProfile, updatePointsLocally } = usePlayAuth();
  const [selectedItem, setSelectedItem] = useState<ShopItem | null>(null);
  const [isClaimModalOpen, setIsClaimModalOpen] = useState(false);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);

  // User's order history from server / local cache
  const [userOrders, setUserOrders] = useState<ShopOrder[]>([]);
  const [loadingOrders, setLoadingOrders] = useState(false);

  const currentPoints = userProfile?.points ?? 0;
  const userStreak = userProfile?.streak ?? 1;

  // Fetch student's past orders
  useEffect(() => {
    if (!user?.uid) {
      setUserOrders([]);
      return;
    }

    const fetchMyOrders = async () => {
      setLoadingOrders(true);
      try {
        const res = await fetch('/api/shop/orders');
        if (res.ok) {
          const allOrders: ShopOrder[] = await res.json();
          if (Array.isArray(allOrders)) {
            const mine = allOrders.filter(o => o.userId === user.uid || (user.email && o.userEmail === user.email));
            setUserOrders(mine);
          }
        }
      } catch (err) {
        console.warn("Could not fetch user shop orders:", err);
      } finally {
        setLoadingOrders(false);
      }
    };

    fetchMyOrders();
  }, [user]);

  const handleOpenClaim = (item: ShopItem) => {
    if (!user) {
      setIsAuthModalOpen(true);
      return;
    }
    setSelectedItem(item);
    setIsClaimModalOpen(true);
  };

  const handleOrderSuccess = (newOrder: ShopOrder, newBalance: number) => {
    setUserOrders(prev => [newOrder, ...prev]);
    // Instantly update points locally
    if (updatePointsLocally) {
      updatePointsLocally(newBalance);
    }
  };

  const renderItemVisual = (type: string) => {
    switch (type) {
      case 'wristband':
        return (
          <div className="relative w-full h-44 rounded-2xl bg-gradient-to-br from-slate-950 via-slate-900 to-amber-950/20 border border-white/5 flex items-center justify-center overflow-hidden group-hover:border-amber-500/30 transition-all">
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-transparent to-transparent z-10" />
            <div className="relative flex flex-col items-center z-20">
              {/* Illustrated wristband */}
              <div className="w-28 h-12 rounded-full border-4 border-amber-500/80 bg-slate-950 shadow-lg shadow-amber-500/20 flex items-center justify-center px-3 rotate-[-12deg] group-hover:rotate-0 transition-transform">
                <span className="text-[10px] font-black tracking-widest text-amber-400 uppercase font-mono">
                  CHESSMED ♟️
                </span>
              </div>
              <span className="text-[9px] text-slate-400 mt-2 font-mono font-bold tracking-wider">
                DEBOSSED GOLD ACCENT
              </span>
            </div>
          </div>
        );
      case 'silver_medal':
        return (
          <div className="relative w-full h-44 rounded-2xl bg-gradient-to-br from-slate-950 via-slate-900 to-blue-950/20 border border-white/5 flex items-center justify-center overflow-hidden group-hover:border-blue-500/30 transition-all">
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-transparent to-transparent z-10" />
            <div className="relative flex flex-col items-center z-20">
              {/* Ribbon */}
              <div className="w-8 h-10 bg-gradient-to-b from-blue-600 to-blue-800 -mb-2 rounded-t-sm shadow-md" />
              {/* Silver Medal Disc */}
              <div className="w-20 h-20 rounded-full bg-gradient-to-br from-slate-200 via-slate-300 to-slate-400 border-4 border-slate-100 shadow-xl shadow-blue-500/20 flex items-center justify-center">
                <Trophy className="w-9 h-9 text-slate-700" />
              </div>
              <span className="text-[9px] text-slate-400 mt-2 font-mono font-bold tracking-wider">
                SOLID ALLOY • 65G WEIGHT
              </span>
            </div>
          </div>
        );
      case 'gold_medal':
        return (
          <div className="relative w-full h-44 rounded-2xl bg-gradient-to-br from-slate-950 via-slate-900 to-yellow-950/30 border border-white/5 flex items-center justify-center overflow-hidden group-hover:border-amber-500/40 transition-all">
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-transparent to-transparent z-10" />
            <div className="relative flex flex-col items-center z-20">
              {/* Ribbon */}
              <div className="w-8 h-10 bg-gradient-to-b from-red-600 via-amber-600 to-amber-700 -mb-2 rounded-t-sm shadow-md" />
              {/* Gold Medal Disc */}
              <div className="w-22 h-22 rounded-full bg-gradient-to-br from-yellow-300 via-amber-400 to-yellow-600 border-4 border-yellow-200 shadow-xl shadow-amber-500/30 flex items-center justify-center">
                <div className="w-16 h-16 rounded-full border-2 border-amber-600/40 flex items-center justify-center">
                  <Trophy className="w-9 h-9 text-amber-950" />
                </div>
              </div>
              <span className="text-[9px] text-amber-400 mt-2 font-mono font-bold tracking-wider">
                LASER ENGRAVED WITH YOUR NAME
              </span>
            </div>
          </div>
        );
      case 'chess_set':
      default:
        return (
          <div className="relative w-full h-44 rounded-2xl bg-gradient-to-br from-slate-950 via-slate-900 to-emerald-950/20 border border-white/5 flex items-center justify-center overflow-hidden group-hover:border-emerald-500/30 transition-all">
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-transparent to-transparent z-10" />
            <div className="relative flex flex-col items-center z-20">
              {/* Mini checkerboard illustration */}
              <div className="w-28 h-20 rounded-xl bg-slate-950 border-2 border-emerald-500/40 shadow-xl grid grid-cols-4 grid-rows-3 overflow-hidden p-1 gap-0.5">
                {[...Array(12)].map((_, i) => (
                  <div 
                    key={i} 
                    className={`rounded-xs ${((Math.floor(i / 4) + (i % 4)) % 2 === 0) ? 'bg-emerald-600/60' : 'bg-amber-100/30'}`} 
                  />
                ))}
              </div>
              <span className="text-[9px] text-emerald-400 mt-2 font-mono font-bold tracking-wider uppercase">
                17" REGULATION BOARD + WEIGHTED PIECES
              </span>
            </div>
          </div>
        );
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 pt-24 pb-20 px-4 sm:px-6">
      <SEO
        title="Rewards Shop | Redeem XP for Real Physical Prizes - ChessMed PlayZone"
        description="Redeem your earned ChessMed XP for official academy wristbands, solid engraved medals, and tournament chess sets delivered to your doorstep."
      />

      <div className="max-w-7xl mx-auto space-y-10">
        {/* Breadcrumb & Navigation */}
        <div className="flex items-center justify-between flex-wrap gap-4 border-b border-white/5 pb-4">
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <Link to="/play" className="hover:text-brand-accent transition-colors">
              PlayZone
            </Link>
            <ChevronRight className="w-3.5 h-3.5 text-slate-600" />
            <span className="text-white font-bold">XP Rewards Shop</span>
          </div>

          {/* User Balance Card */}
          {user ? (
            <div className="flex items-center gap-3 bg-slate-900/90 border border-white/10 rounded-2xl px-4 py-2 shadow-lg">
              <div className="flex items-center gap-1.5 text-amber-400">
                <Sparkles className="w-4 h-4" />
                <span className="text-xs font-mono font-black">{currentPoints.toLocaleString()}</span>
                <span className="text-[10px] text-slate-400 font-bold uppercase">XP</span>
              </div>
              <div className="h-4 w-px bg-white/10" />
              <div className="flex items-center gap-1 text-emerald-400 text-xs font-bold" title="Daily streak">
                <Flame className="w-3.5 h-3.5 fill-emerald-500" />
                <span>{userStreak} Day Streak</span>
              </div>
            </div>
          ) : (
            <button
              onClick={() => setIsAuthModalOpen(true)}
              className="px-4 py-2 rounded-xl bg-brand-accent text-slate-950 font-black text-xs uppercase tracking-wider hover:bg-brand-accent-light transition-all shadow-md cursor-pointer"
            >
              Sign In to View Balance
            </button>
          )}
        </div>

        {/* Hero Banner */}
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-slate-900 via-slate-900 to-amber-950/30 border border-white/10 p-6 sm:p-10 shadow-2xl">
          <div className="absolute top-0 right-0 w-96 h-96 bg-amber-500/10 rounded-full blur-3xl pointer-events-none" />
          <div className="max-w-2xl relative z-10 space-y-4">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-300 text-[11px] font-black uppercase tracking-wider">
              <Gift className="w-3.5 h-3.5" />
              <span>Real Physical Prizes • Delivered To Your Door</span>
            </div>

            <h1 className="text-3xl sm:text-5xl font-display font-black text-white uppercase italic tracking-tight">
              Play Puzzles. <span className="text-amber-400 not-italic">Earn Real Trophies.</span>
            </h1>

            <p className="text-slate-300 text-sm sm:text-base leading-relaxed">
              Every daily puzzle solved, tournament played, and streak preserved earns you XP. Cash in your dedication for physical medals, official tournament chess boards, and academy gear shipped directly to your home.
            </p>

            <div className="flex items-center gap-6 pt-2 text-xs text-slate-400 flex-wrap">
              <div className="flex items-center gap-2">
                <Truck className="w-4 h-4 text-emerald-400" />
                <span>Free shipping across India</span>
              </div>
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-amber-400" />
                <span>100% authentic physical rewards</span>
              </div>
            </div>
          </div>
        </div>

        {/* Rewards Catalog Grid */}
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-xl sm:text-2xl font-display font-black text-white uppercase tracking-wider flex items-center gap-2">
                <Package className="w-5 h-5 text-amber-400" />
                <span>Available Physical Prizes</span>
              </h2>
              <p className="text-xs text-slate-400 mt-1">
                Select any prize below to review specifications and submit your shipping address.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {PHYSICAL_SHOP_ITEMS.map((item) => {
              const canAfford = currentPoints >= item.xpCost;
              const progressPct = Math.min(100, Math.round((currentPoints / item.xpCost) * 100));
              const neededXp = Math.max(0, item.xpCost - currentPoints);

              return (
                <div
                  key={item.id}
                  className={`group rounded-3xl border bg-slate-900/70 p-5 flex flex-col justify-between transition-all duration-300 hover:shadow-2xl ${
                    canAfford 
                      ? 'border-amber-500/30 hover:border-amber-500/60 hover:shadow-amber-500/10' 
                      : 'border-white/5 hover:border-white/10'
                  }`}
                >
                  <div className="space-y-4">
                    {/* Badge & Category */}
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-amber-500/10 text-amber-300 border border-amber-500/20">
                        {item.badge}
                      </span>
                      <span className="text-[10px] text-slate-500 font-mono">
                        {item.deliveryTimeDays}
                      </span>
                    </div>

                    {/* Illustrated Graphic */}
                    {renderItemVisual(item.imageType)}

                    {/* Title & Short Desc */}
                    <div>
                      <h3 className="text-base font-display font-black text-white group-hover:text-amber-400 transition-colors leading-snug">
                        {item.title}
                      </h3>
                      <p className="text-xs text-slate-400 mt-1 line-clamp-2">
                        {item.shortDesc}
                      </p>
                    </div>

                    {/* Key features */}
                    <ul className="space-y-1.5 pt-1 text-[11px] text-slate-300">
                      {item.features.slice(0, 3).map((feat, i) => (
                        <li key={i} className="flex items-center gap-1.5">
                          <CheckCircle2 className="w-3 h-3 text-emerald-400 shrink-0" />
                          <span className="truncate">{feat}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  {/* Cost & Action Bar */}
                  <div className="pt-6 border-t border-white/5 mt-4 space-y-3">
                    <div className="flex items-baseline justify-between">
                      <span className="text-xs text-slate-400 font-bold uppercase tracking-wider">Price</span>
                      <div className="flex items-baseline gap-1">
                        <span className="text-xl font-display font-black text-amber-400">
                          {item.xpCost.toLocaleString()}
                        </span>
                        <span className="text-xs font-mono font-bold text-slate-400">XP</span>
                      </div>
                    </div>

                    {/* Progress Bar towards goal */}
                    {!canAfford && (
                      <div className="space-y-1">
                        <div className="flex justify-between text-[10px] text-slate-500 font-mono">
                          <span>{currentPoints.toLocaleString()} / {item.xpCost.toLocaleString()} XP</span>
                          <span>{progressPct}%</span>
                        </div>
                        <div className="h-1.5 w-full bg-slate-950 rounded-full overflow-hidden border border-white/5">
                          <div 
                            className="h-full bg-gradient-to-r from-amber-500 to-yellow-400 rounded-full transition-all duration-500"
                            style={{ width: `${progressPct}%` }}
                          />
                        </div>
                        <div className="text-[10px] text-slate-400 text-right">
                          Need <strong className="text-amber-300 font-mono">{neededXp.toLocaleString()} XP</strong> more
                        </div>
                      </div>
                    )}

                    {/* Action Button */}
                    <button
                      type="button"
                      onClick={() => handleOpenClaim(item)}
                      className={`w-full py-3 px-4 rounded-2xl font-black text-xs uppercase tracking-wider transition-all flex items-center justify-center gap-2 cursor-pointer ${
                        canAfford
                          ? 'bg-gradient-to-r from-amber-500 to-yellow-500 hover:from-amber-400 hover:to-yellow-400 text-slate-950 shadow-lg shadow-amber-500/25 active:scale-[0.98]'
                          : 'bg-white/5 hover:bg-white/10 text-slate-300 border border-white/10'
                      }`}
                    >
                      {canAfford ? (
                        <>
                          <Sparkles className="w-4 h-4 fill-slate-950" />
                          <span>Claim Reward</span>
                        </>
                      ) : (
                        <>
                          <Lock className="w-3.5 h-3.5 text-slate-400" />
                          <span>{user ? 'Needs More XP' : 'Sign In to Unlock'}</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* User Past Orders Section (If any) */}
        {user && userOrders.length > 0 && (
          <div className="rounded-3xl border border-white/10 bg-slate-900/50 p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-display font-black text-white uppercase tracking-wider flex items-center gap-2">
                <Truck className="w-4 h-4 text-emerald-400" />
                <span>My Reward Claims ({userOrders.length})</span>
              </h2>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-300">
                <thead className="text-[10px] uppercase font-bold text-slate-400 border-b border-white/5">
                  <tr>
                    <th className="pb-3">Order ID</th>
                    <th className="pb-3">Prize Item</th>
                    <th className="pb-3">XP Spent</th>
                    <th className="pb-3">Delivery City</th>
                    <th className="pb-3">Status</th>
                    <th className="pb-3">Courier / Tracking</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {userOrders.map((ord) => (
                    <tr key={ord.id} className="hover:bg-white/[0.02]">
                      <td className="py-3 font-mono font-bold text-amber-400">{ord.orderNumber}</td>
                      <td className="py-3 font-bold text-white">{ord.itemTitle}</td>
                      <td className="py-3 font-mono text-slate-400">{ord.xpSpent.toLocaleString()} XP</td>
                      <td className="py-3 text-slate-400">{ord.shippingAddress?.city}, {ord.shippingAddress?.state}</td>
                      <td className="py-3">
                        <span className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider ${
                          ord.status === 'delivered'
                            ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                            : ord.status === 'dispatched'
                            ? 'bg-blue-500/15 text-blue-400 border border-blue-500/30'
                            : 'bg-amber-500/15 text-amber-400 border border-amber-500/30'
                        }`}>
                          {ord.status?.replace('_', ' ') || 'Pending'}
                        </span>
                      </td>
                      <td className="py-3 font-mono text-slate-400">
                        {ord.trackingNumber ? (
                          <span className="text-emerald-400 font-bold">
                            {ord.courierName || 'Courier'}: {ord.trackingNumber}
                          </span>
                        ) : (
                          <span className="text-slate-500 italic">Preparing packaging</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* How It Works & FAQs */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-6">
          <div className="glass-card p-6 rounded-3xl border-white/5 bg-slate-900/40 space-y-2">
            <div className="w-10 h-10 rounded-2xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400">
              <Flame className="w-5 h-5 fill-amber-500" />
            </div>
            <h3 className="text-base font-display font-black text-white uppercase mt-2">1. Solve Daily Puzzles</h3>
            <p className="text-xs text-slate-400 leading-relaxed">
              Every correct puzzle move and daily streak adds XP to your account balance. Careful calculation counts!
            </p>
          </div>

          <div className="glass-card p-6 rounded-3xl border-white/5 bg-slate-900/40 space-y-2">
            <div className="w-10 h-10 rounded-2xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center text-blue-400">
              <Gift className="w-5 h-5" />
            </div>
            <h3 className="text-base font-display font-black text-white uppercase mt-2">2. Claim Your Reward</h3>
            <p className="text-xs text-slate-400 leading-relaxed">
              Hit your target XP balance and provide your postal address. Your points are deducted securely upon submission.
            </p>
          </div>

          <div className="glass-card p-6 rounded-3xl border-white/5 bg-slate-900/40 space-y-2">
            <div className="w-10 h-10 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400">
              <Truck className="w-5 h-5" />
            </div>
            <h3 className="text-base font-display font-black text-white uppercase mt-2">3. Doorstep Delivery</h3>
            <p className="text-xs text-slate-400 leading-relaxed">
              ChessMed Academy dispatches your physical medal, chess set, or wristband with full courier tracking to your address.
            </p>
          </div>
        </div>
      </div>

      {/* Claim Prize Modal */}
      <ClaimPrizeModal
        item={selectedItem}
        userProfile={userProfile}
        user={user}
        isOpen={isClaimModalOpen}
        onClose={() => {
          setIsClaimModalOpen(false);
          setSelectedItem(null);
        }}
        onOrderSuccess={handleOrderSuccess}
      />

      {/* Auth Modal */}
      <PlayAuthModal
        isOpen={isAuthModalOpen}
        onClose={() => setIsAuthModalOpen(false)}
      />
    </div>
  );
}
