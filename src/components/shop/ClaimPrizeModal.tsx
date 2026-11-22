import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  X, 
  Sparkles, 
  Package, 
  MapPin, 
  Phone, 
  User, 
  CheckCircle2, 
  AlertCircle, 
  Loader2, 
  MessageSquare,
  ShieldCheck,
  Truck
} from 'lucide-react';
import { ShopItem, ShippingAddress, ShopOrder } from '../../data/xpShopData';
import { formatDisplayPhone } from '../../data/tournamentAdminData';
import { createShopOrder } from '../../lib/chessFirebase';
import { cleanPhone as limitPhone, phoneError as checkPhone, phoneMaxLen, storedPhone } from '../../lib/phone';
import { trackCustomEvent } from '../AnalyticsTracker';

interface ClaimPrizeModalProps {
  item: ShopItem | null;
  userProfile: any;
  user: any;
  isOpen: boolean;
  onClose: () => void;
  onOrderSuccess: (order: ShopOrder, newBalance: number) => void;
}

const COACH_WHATSAPP_PHONE = '919425782019';

export default function ClaimPrizeModal({
  item,
  userProfile,
  user,
  isOpen,
  onClose,
  onOrderSuccess
}: ClaimPrizeModalProps) {
  const currentPoints = userProfile?.points ?? 0;

  // Form states
  const [fullName, setFullName] = useState(userProfile?.fullName || userProfile?.username || user?.displayName || '');
  const [countryCode, setCountryCode] = useState(userProfile?.countryCode || '+91');
  const [parentPhone, setParentPhone] = useState(storedPhone(userProfile?.phone, userProfile?.countryCode || '+91'));
  const [addressLine1, setAddressLine1] = useState('');
  const [addressLine2, setAddressLine2] = useState('');
  const [city, setCity] = useState('');
  const [state, setState] = useState('');
  const [postalCode, setPostalCode] = useState('');
  const [country, setCountry] = useState('India');
  const [deliveryNotes, setDeliveryNotes] = useState('');

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [completedOrder, setCompletedOrder] = useState<ShopOrder | null>(null);

  if (!isOpen || !item) return null;

  const canAfford = currentPoints >= item.xpCost;
  const remainingPoints = Math.max(0, currentPoints - item.xpCost);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!user || !user.uid) {
      setError("Please sign in to your PlayZone account to claim prizes.");
      return;
    }

    if (!canAfford) {
      setError(`Insufficient XP balance. You need ${item.xpCost.toLocaleString()} XP to claim this reward.`);
      return;
    }

    if (!fullName.trim()) {
      setError("Please enter the recipient student's full name.");
      return;
    }

    const phoneMsg = checkPhone(parentPhone, countryCode);
    if (phoneMsg) {
      setError(phoneMsg);
      return;
    }

    if (!addressLine1.trim() || !city.trim() || !state.trim() || !postalCode.trim()) {
      setError("Please fill out complete postal shipping details (Street, City, State, Pincode).");
      return;
    }

    setIsSubmitting(true);

    try {
      // Clean phone number with single country code
      const cleanPhone = formatDisplayPhone(countryCode, parentPhone.trim());

      const shipping: ShippingAddress = {
        fullName: fullName.trim(),
        parentPhone: cleanPhone,
        countryCode: countryCode.trim(),
        addressLine1: addressLine1.trim(),
        addressLine2: addressLine2.trim() || undefined,
        city: city.trim(),
        state: state.trim(),
        postalCode: postalCode.trim(),
        country: country.trim(),
        deliveryNotes: deliveryNotes.trim() || undefined
      };

      const order = await createShopOrder({
        userId: user.uid,
        userEmail: user.email || userProfile?.email || 'player@chessmed.com',
        studentName: fullName.trim(),
        itemId: item.id,
        itemTitle: item.title,
        itemCategory: item.category,
        xpSpent: item.xpCost,
        shippingAddress: shipping
      });

      setCompletedOrder(order as ShopOrder);
      trackCustomEvent('prize_claimed', {
        itemId: item.id,
        itemTitle: item.title,
        xpSpent: item.xpCost,
        city: shipping.city,
        country: shipping.country
      });
      onOrderSuccess(order as ShopOrder, remainingPoints);
    } catch (err: any) {
      console.error("Order submission error:", err);
      setError(err?.message || "Failed to process reward claim. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const getWhatsAppConfirmationUrl = () => {
    if (!completedOrder) return '';
    const cleanPhone = completedOrder.shippingAddress.parentPhone;
    const msg = `Hello ChessMed Team! 👋\n\nI just claimed the *${completedOrder.itemTitle}* from the *ChessMed PlayZone XP Shop*! 🎁♟️\n\n📦 *Order ID:* ${completedOrder.orderNumber}\n👤 *Student:* ${completedOrder.studentName}\n⭐ *XP Redeemed:* ${completedOrder.xpSpent.toLocaleString()} XP\n📍 *Delivery City:* ${completedOrder.shippingAddress.city}, ${completedOrder.shippingAddress.state} (${completedOrder.shippingAddress.postalCode})\n📱 *Contact Phone:* ${cleanPhone}\n\nPlease let me know once this physical prize is dispatched. Thank you! 🏆`;
    return `https://wa.me/${COACH_WHATSAPP_PHONE}?text=${encodeURIComponent(msg)}`;
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 select-none">
      {/* Backdrop */}
      <motion.div 
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="absolute inset-0 bg-slate-950/85 backdrop-blur-md cursor-pointer"
        onClick={!isSubmitting ? onClose : undefined}
      />

      {/* Modal Dialog */}
      <motion.div 
        initial={{ opacity: 0, scale: 0.95, y: 15 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 15 }}
        className="relative w-full max-w-xl overflow-hidden rounded-3xl border border-white/10 bg-slate-900 shadow-2xl z-10 max-h-[92vh] flex flex-col"
      >
        {/* Close Button */}
        {!isSubmitting && (
          <button
            type="button"
            onClick={onClose}
            className="absolute top-4 right-4 p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition-all z-30 cursor-pointer"
            aria-label="Close modal"
          >
            <X className="h-5 w-5" />
          </button>
        )}

        {/* Ambient Glow */}
        <div className="absolute -right-20 -top-20 h-40 w-40 rounded-full bg-amber-500/10 blur-3xl pointer-events-none" />
        <div className="absolute -left-20 -bottom-20 h-40 w-40 rounded-full bg-emerald-500/10 blur-3xl pointer-events-none" />

        {/* Modal Header */}
        <div className="p-6 border-b border-white/5 shrink-0 bg-slate-950/40">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-400 shrink-0">
              <Package className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded bg-amber-500/10 text-amber-300 border border-amber-500/20">
                {item.badge}
              </span>
              <h2 className="text-lg font-display font-black text-white mt-1 leading-snug">
                {completedOrder ? 'Prize Claim Confirmed!' : `Claim ${item.title}`}
              </h2>
            </div>
          </div>
        </div>

        {/* Modal Body */}
        <div className="p-6 overflow-y-auto space-y-6">
          {completedOrder ? (
            /* Success State */
            <div className="space-y-6 py-2 text-center">
              <div className="w-16 h-16 mx-auto rounded-3xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shadow-lg shadow-emerald-500/20">
                <CheckCircle2 className="w-8 h-8" />
              </div>

              <div>
                <span className="text-xs font-mono font-bold text-amber-400 uppercase tracking-wider bg-amber-500/10 px-3 py-1 rounded-full border border-amber-500/20">
                  Order #{completedOrder.orderNumber}
                </span>
                <h3 className="text-2xl font-display font-black text-white mt-3">
                  Physical Reward Claimed!
                </h3>
                <p className="text-slate-300 text-xs sm:text-sm max-w-md mx-auto mt-2 leading-relaxed">
                  Congratulations! We have deducted <strong className="text-amber-400">{completedOrder.xpSpent.toLocaleString()} XP</strong>. Our academy team will prepare your <strong>{completedOrder.itemTitle}</strong> for dispatch.
                </p>
              </div>

              {/* Order Summary Glass Card */}
              <div className="glass-card p-4 rounded-2xl border-white/5 bg-slate-950/60 text-left text-xs space-y-2">
                <div className="flex justify-between items-center py-1 border-b border-white/5">
                  <span className="text-slate-400">Recipient:</span>
                  <span className="text-white font-bold">{completedOrder.studentName}</span>
                </div>
                <div className="flex justify-between items-center py-1 border-b border-white/5">
                  <span className="text-slate-400">Shipping To:</span>
                  <span className="text-slate-200 text-right truncate max-w-[240px]">
                    {completedOrder.shippingAddress.city}, {completedOrder.shippingAddress.state} ({completedOrder.shippingAddress.postalCode})
                  </span>
                </div>
                <div className="flex justify-between items-center py-1 border-b border-white/5">
                  <span className="text-slate-400">Delivery Status:</span>
                  <span className="text-amber-400 font-bold uppercase tracking-wider text-[10px] bg-amber-500/10 px-2 py-0.5 rounded border border-amber-500/20">
                    Pending Dispatch
                  </span>
                </div>
                <div className="flex justify-between items-center pt-1">
                  <span className="text-slate-400">Remaining Balance:</span>
                  <span className="text-emerald-400 font-mono font-bold">{remainingPoints.toLocaleString()} XP</span>
                </div>
              </div>

              {/* WhatsApp Notification Button */}
              <div className="pt-2 space-y-3">
                <a
                  href={getWhatsAppConfirmationUrl()}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full py-3.5 px-4 rounded-2xl bg-emerald-500 hover:bg-emerald-600 text-slate-950 font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-lg shadow-emerald-500/20 active:scale-[0.98] transition-all cursor-pointer"
                >
                  <MessageSquare className="w-4 h-4 fill-slate-950" />
                  <span>Notify ChessMed on WhatsApp</span>
                </a>

                <button
                  type="button"
                  onClick={onClose}
                  className="w-full py-3 px-4 rounded-2xl bg-white/5 hover:bg-white/10 text-slate-300 font-bold text-xs transition-colors cursor-pointer"
                >
                  Close & Back to PlayZone
                </button>
              </div>
            </div>
          ) : (
            /* Claim Form State */
            <form onSubmit={handleSubmit} className="space-y-5">
              {/* Cost & Balance Banner */}
              <div className="p-4 rounded-2xl bg-gradient-to-r from-amber-500/15 via-yellow-500/10 to-amber-500/5 border border-amber-500/25 flex items-center justify-between">
                <div>
                  <div className="text-[10px] font-black uppercase tracking-wider text-amber-300">Reward Cost</div>
                  <div className="text-xl font-display font-black text-white mt-0.5">
                    {item.xpCost.toLocaleString()} <span className="text-xs text-amber-400 font-mono">XP</span>
                  </div>
                </div>

                <div className="text-right">
                  <div className="text-[10px] font-black uppercase tracking-wider text-slate-400">Your Current Balance</div>
                  <div className="text-base font-display font-bold text-slate-200 mt-0.5">
                    {currentPoints.toLocaleString()} XP
                  </div>
                </div>
              </div>

              {error && (
                <div className="p-3.5 rounded-xl bg-red-500/10 border border-red-500/30 flex items-start gap-2.5 text-xs text-red-300">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-400" />
                  <span>{error}</span>
                </div>
              )}

              {/* Delivery Details */}
              <div className="space-y-4">
                <div className="text-xs font-bold text-slate-300 uppercase tracking-wider flex items-center gap-2">
                  <MapPin className="w-3.5 h-3.5 text-brand-accent" />
                  <span>Postal Shipping Information</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-300 uppercase tracking-wider mb-1">
                      Student Full Name *
                    </label>
                    <input
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="e.g. Aarav Sharma"
                      className="w-full bg-slate-950/80 border border-white/10 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-brand-accent"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-300 uppercase tracking-wider mb-1">
                      Contact / WhatsApp Phone *
                    </label>
                    <div className="flex gap-2">
                      <select
                        value={countryCode}
                        onChange={(e) => { setCountryCode(e.target.value); setParentPhone((p) => limitPhone(p, e.target.value)); }}
                        className="bg-slate-950/80 border border-white/10 rounded-xl px-2.5 py-2.5 text-xs text-white focus:outline-none focus:border-brand-accent shrink-0"
                      >
                        <option value="+91">🇮🇳 +91</option>
                        <option value="+1">🇺🇸 +1</option>
                        <option value="+44">🇬🇧 +44</option>
                        <option value="+971">🇦🇪 +971</option>
                        <option value="+65">🇸🇬 +65</option>
                        <option value="+61">🇦🇺 +61</option>
                      </select>
                      <input
                        type="tel"
                        required
                        value={parentPhone}
                        onChange={(e) => setParentPhone(limitPhone(e.target.value, countryCode))}
                        maxLength={phoneMaxLen(countryCode)}
                        inputMode="numeric"
                        placeholder="10-digit mobile number"
                        className="w-full bg-slate-950/80 border border-white/10 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-brand-accent"
                      />
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-300 uppercase tracking-wider mb-1">
                    Street Address / House No. / Apartment *
                  </label>
                  <input
                    type="text"
                    required
                    value={addressLine1}
                    onChange={(e) => setAddressLine1(e.target.value)}
                    placeholder="e.g. Flat 402, Royal Palms, MG Road"
                    className="w-full bg-slate-950/80 border border-white/10 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-brand-accent"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-300 uppercase tracking-wider mb-1">
                      City *
                    </label>
                    <input
                      type="text"
                      required
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      placeholder="e.g. Pune"
                      className="w-full bg-slate-950/80 border border-white/10 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-brand-accent"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-300 uppercase tracking-wider mb-1">
                      State / Province *
                    </label>
                    <input
                      type="text"
                      required
                      value={state}
                      onChange={(e) => setState(e.target.value)}
                      placeholder="e.g. Maharashtra"
                      className="w-full bg-slate-950/80 border border-white/10 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-brand-accent"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-300 uppercase tracking-wider mb-1">
                      Pincode / Zip Code *
                    </label>
                    <input
                      type="text"
                      required
                      value={postalCode}
                      onChange={(e) => setPostalCode(e.target.value)}
                      placeholder="e.g. 411001"
                      className="w-full bg-slate-950/80 border border-white/10 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-brand-accent"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-300 uppercase tracking-wider mb-1">
                    Delivery Notes / Landmark (Optional)
                  </label>
                  <input
                    type="text"
                    value={deliveryNotes}
                    onChange={(e) => setDeliveryNotes(e.target.value)}
                    placeholder="Near City Mall, or call before delivery"
                    className="w-full bg-slate-950/80 border border-white/10 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-brand-accent"
                  />
                </div>
              </div>

              {/* Delivery Guarantee Notice */}
              <div className="p-3 rounded-xl bg-white/5 border border-white/5 flex items-center gap-2.5 text-[11px] text-slate-400">
                <Truck className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>Estimated dispatch in {item.deliveryTimeDays}. Real physical package delivered straight to your door.</span>
              </div>

              {/* Submit CTA */}
              <div className="pt-2">
                <button
                  type="submit"
                  disabled={isSubmitting || !canAfford}
                  className="w-full py-3.5 px-6 rounded-2xl bg-gradient-to-r from-amber-500 to-yellow-500 hover:from-amber-400 hover:to-yellow-400 text-slate-950 font-black text-xs uppercase tracking-wider transition-all shadow-lg shadow-amber-500/20 active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 cursor-pointer"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Processing Reward Claim...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4" />
                      <span>Confirm & Deduct {item.xpCost.toLocaleString()} XP</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          )}
        </div>
      </motion.div>
    </div>
  );
}
