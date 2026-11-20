import React, { useState, useEffect, useMemo } from 'react';
import { 
  Package, 
  Truck, 
  CheckCircle2, 
  Search, 
  RefreshCw, 
  Download, 
  Copy, 
  Check, 
  MessageSquare, 
  ExternalLink,
  MapPin,
  Clock,
  Sparkles,
  AlertTriangle,
  X,
  Send
} from 'lucide-react';
import { ShopOrder } from '../../data/xpShopData';
import { formatDisplayPhone } from '../../data/tournamentAdminData';
import { updateShopOrderStatus } from '../../lib/chessFirebase';

export default function ShopOrdersAdminSection() {
  const [orders, setOrders] = useState<ShopOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending_dispatch' | 'dispatched' | 'delivered'>('all');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Dispatch modal state
  const [dispatchModalOrder, setDispatchModalOrder] = useState<ShopOrder | null>(null);
  const [courierName, setCourierName] = useState('Delhivery');
  const [trackingNumber, setTrackingNumber] = useState('');
  const [adminNotes, setAdminNotes] = useState('');
  const [isUpdating, setIsUpdating] = useState(false);

  const fetchOrders = async () => {
    setIsRefreshing(true);
    try {
      const res = await fetch('/api/shop/orders');
      if (res.ok) {
        const list: ShopOrder[] = await res.json();
        if (Array.isArray(list)) {
          list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
          setOrders(list);
        }
      }
    } catch (err) {
      console.warn("Could not fetch shop orders:", err);
    } finally {
      setLoading(false);
      setIsRefreshing(false);
    }
  };

  useEffect(() => {
    fetchOrders();
  }, []);

  const handleCopyAddress = (order: ShopOrder) => {
    const addr = order.shippingAddress;
    const cleanPhone = formatDisplayPhone(addr.countryCode, addr.parentPhone);
    const text = [
      `Recipient: ${order.studentName}`,
      `Phone: ${cleanPhone}`,
      `Address: ${addr.addressLine1}${addr.addressLine2 ? `, ${addr.addressLine2}` : ''}`,
      `City: ${addr.city}, ${addr.state} - ${addr.postalCode}`,
      `Country: ${addr.country}`,
      addr.deliveryNotes ? `Notes: ${addr.deliveryNotes}` : ''
    ].filter(Boolean).join('\n');

    navigator.clipboard.writeText(text);
    setCopiedId(order.id);
    setTimeout(() => setCopiedId(null), 2500);
  };

  const handleOpenDispatchModal = (order: ShopOrder) => {
    setDispatchModalOrder(order);
    setCourierName(order.courierName || 'Delhivery');
    setTrackingNumber(order.trackingNumber || '');
    setAdminNotes(order.adminNotes || '');
  };

  const handleConfirmDispatch = async () => {
    if (!dispatchModalOrder) return;
    setIsUpdating(true);
    try {
      const updates = {
        status: 'dispatched' as const,
        courierName: courierName.trim() || 'Courier',
        trackingNumber: trackingNumber.trim(),
        adminNotes: adminNotes.trim()
      };

      await updateShopOrderStatus(dispatchModalOrder.id, updates);

      setOrders(prev => prev.map(o => o.id === dispatchModalOrder.id ? { ...o, ...updates, dispatchedAt: new Date().toISOString() } : o));
      setDispatchModalOrder(null);
    } catch (err) {
      console.error("Dispatch status update error:", err);
    } finally {
      setIsUpdating(false);
    }
  };

  const handleMarkDelivered = async (orderId: string) => {
    try {
      const updates = {
        status: 'delivered' as const,
        adminNotes: 'Marked delivered by admin'
      };
      await updateShopOrderStatus(orderId, updates);
      setOrders(prev => prev.map(o => o.id === orderId ? { ...o, ...updates, deliveredAt: new Date().toISOString() } : o));
    } catch (err) {
      console.error("Mark delivered error:", err);
    }
  };

  // Metrics
  const totalOrders = orders.length;
  const pendingOrders = orders.filter(o => o.status === 'pending_dispatch').length;
  const dispatchedOrders = orders.filter(o => o.status === 'dispatched').length;
  const totalXpSpent = orders.reduce((acc, curr) => acc + (curr.xpSpent || 0), 0);

  // Filtered dataset
  const filteredOrders = useMemo(() => {
    return orders.filter(o => {
      if (statusFilter !== 'all' && o.status !== statusFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const num = (o.orderNumber || '').toLowerCase();
        const name = (o.studentName || '').toLowerCase();
        const email = (o.userEmail || '').toLowerCase();
        const city = (o.shippingAddress?.city || '').toLowerCase();
        const phone = (o.shippingAddress?.parentPhone || '').toLowerCase();
        const item = (o.itemTitle || '').toLowerCase();
        return num.includes(q) || name.includes(q) || email.includes(q) || city.includes(q) || phone.includes(q) || item.includes(q);
      }
      return true;
    });
  }, [orders, statusFilter, searchQuery]);

  // Export to CSV for courier shipping labels
  const exportToCSV = () => {
    const headers = [
      "Order Number",
      "Order Date",
      "Student Name",
      "Account Email",
      "Prize Item",
      "XP Spent",
      "Status",
      "Courier Name",
      "Tracking Number",
      "Recipient Phone",
      "Address Line 1",
      "Address Line 2",
      "City",
      "State",
      "Pincode",
      "Country",
      "Delivery Notes"
    ];

    const escape = (val: any) => `"${String(val || '').replace(/"/g, '""')}"`;

    const rows = filteredOrders.map(o => [
      escape(o.orderNumber),
      escape(new Date(o.createdAt).toLocaleString()),
      escape(o.studentName),
      escape(o.userEmail),
      escape(o.itemTitle),
      escape(o.xpSpent),
      escape(o.status),
      escape(o.courierName || ''),
      escape(o.trackingNumber || ''),
      escape(formatDisplayPhone(o.shippingAddress?.countryCode, o.shippingAddress?.parentPhone)),
      escape(o.shippingAddress?.addressLine1 || ''),
      escape(o.shippingAddress?.addressLine2 || ''),
      escape(o.shippingAddress?.city || ''),
      escape(o.shippingAddress?.state || ''),
      escape(o.shippingAddress?.postalCode || ''),
      escape(o.shippingAddress?.country || ''),
      escape(o.shippingAddress?.deliveryNotes || '')
    ]);

    const csvContent = [headers.join(","), ...rows.map(r => r.join(","))].join("\n");
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `chessmed_shop_orders_${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const getWhatsAppMessageUrl = (order: ShopOrder) => {
    const cleanPhone = formatDisplayPhone(order.shippingAddress?.countryCode, order.shippingAddress?.parentPhone);
    const digits = cleanPhone.replace(/\D/g, '');
    let msg = '';

    if (order.status === 'dispatched') {
      msg = `Hello *${order.studentName}*! 👋 ChessMed Academy ♟️ here.\n\nGreat news! Your physical prize *${order.itemTitle}* has been dispatched via *${order.courierName || 'Courier'}*! 📦🚀\n\n🔎 *Tracking Number:* ${order.trackingNumber || 'Available on request'}\n📍 *Destination:* ${order.shippingAddress?.city}, ${order.shippingAddress?.state}\n\nKeep solving daily puzzles and earning XP on ChessMed PlayZone! 🏆♟️`;
    } else {
      msg = `Hello *${order.studentName}*! 👋 ChessMed Academy ♟️ here.\n\nWe received your PlayZone XP reward claim for the *${order.itemTitle}* (Order #${order.orderNumber})! 🎁\n\nOur team is currently preparing your physical prize packaging. We'll send your courier tracking number here as soon as it ships. Thank you! ♟️✨`;
    }

    return `https://wa.me/${digits || '919425782019'}?text=${encodeURIComponent(msg)}`;
  };

  return (
    <div className="space-y-6">
      {/* Top Metrics Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
        <div className="glass-card p-4 rounded-2xl border-white/5 bg-slate-900/60">
          <div className="text-[10px] font-black uppercase tracking-wider text-slate-400">Total Claims</div>
          <div className="text-2xl font-display font-black text-white mt-1">{totalOrders}</div>
          <div className="text-[11px] text-slate-500 mt-0.5">Physical prizes redeemed</div>
        </div>

        <div className="glass-card p-4 rounded-2xl border-white/5 bg-slate-900/60">
          <div className="text-[10px] font-black uppercase tracking-wider text-amber-400">Pending Dispatch</div>
          <div className="text-2xl font-display font-black text-amber-400 mt-1">{pendingOrders}</div>
          <div className="text-[11px] text-slate-500 mt-0.5">Awaiting courier pickup</div>
        </div>

        <div className="glass-card p-4 rounded-2xl border-white/5 bg-slate-900/60">
          <div className="text-[10px] font-black uppercase tracking-wider text-blue-400">In Transit</div>
          <div className="text-2xl font-display font-black text-blue-400 mt-1">{dispatchedOrders}</div>
          <div className="text-[11px] text-slate-500 mt-0.5">Dispatched packages</div>
        </div>

        <div className="glass-card p-4 rounded-2xl border-white/5 bg-slate-900/60">
          <div className="text-[10px] font-black uppercase tracking-wider text-emerald-400">XP Redeemed</div>
          <div className="text-2xl font-display font-black text-emerald-400 mt-1">{totalXpSpent.toLocaleString()}</div>
          <div className="text-[11px] text-slate-500 mt-0.5">Total student points used</div>
        </div>
      </div>

      {/* Action Bar (Search, Status Filter, Refresh, Export CSV) */}
      <div className="glass-card p-4 rounded-2xl border-white/5 bg-slate-900/60 space-y-4">
        <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
          {/* Search Box */}
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by order #, student name, city, phone, prize..."
              className="w-full pl-10 pr-4 py-2 bg-slate-950/80 border border-white/10 rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:border-brand-accent"
            />
          </div>

          {/* Action buttons */}
          <div className="flex items-center gap-2 flex-wrap">
            <button
              onClick={fetchOrders}
              disabled={isRefreshing}
              className="flex items-center gap-1.5 px-3 py-2 bg-brand-accent/15 hover:bg-brand-accent/25 text-brand-accent border border-brand-accent/30 rounded-xl text-xs font-bold transition-all cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
              <span>{isRefreshing ? 'Syncing...' : 'Sync Orders'}</span>
            </button>

            <button
              onClick={exportToCSV}
              disabled={filteredOrders.length === 0}
              className="flex items-center gap-1.5 px-3 py-2 bg-white/5 hover:bg-white/10 text-white border border-white/10 rounded-xl text-xs font-bold transition-all cursor-pointer disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5 text-brand-accent" />
              <span>Export CSV</span>
            </button>
          </div>
        </div>

        {/* Status Filter Tabs */}
        <div className="flex gap-1.5 flex-wrap border-t border-white/5 pt-3">
          <button
            onClick={() => setStatusFilter('all')}
            className={`px-3 py-1 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all cursor-pointer ${
              statusFilter === 'all' ? 'bg-brand-accent text-slate-950' : 'text-slate-400 hover:text-white'
            }`}
          >
            All Orders ({orders.length})
          </button>
          <button
            onClick={() => setStatusFilter('pending_dispatch')}
            className={`px-3 py-1 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all cursor-pointer ${
              statusFilter === 'pending_dispatch' ? 'bg-amber-500 text-slate-950' : 'text-slate-400 hover:text-white'
            }`}
          >
            Pending Dispatch ({pendingOrders})
          </button>
          <button
            onClick={() => setStatusFilter('dispatched')}
            className={`px-3 py-1 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all cursor-pointer ${
              statusFilter === 'dispatched' ? 'bg-blue-500 text-slate-950' : 'text-slate-400 hover:text-white'
            }`}
          >
            Dispatched ({dispatchedOrders})
          </button>
          <button
            onClick={() => setStatusFilter('delivered')}
            className={`px-3 py-1 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all cursor-pointer ${
              statusFilter === 'delivered' ? 'bg-emerald-500 text-slate-950' : 'text-slate-400 hover:text-white'
            }`}
          >
            Delivered ({orders.filter(o => o.status === 'delivered').length})
          </button>
        </div>
      </div>

      {/* Orders Table */}
      <div className="glass-card rounded-2xl border-white/5 bg-slate-900/60 overflow-hidden shadow-xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-300">
            <thead className="bg-slate-950/80 text-[10px] uppercase font-bold text-slate-400 border-b border-white/5">
              <tr>
                <th className="p-4 sm:p-5">Order # / Date</th>
                <th className="p-4 sm:p-5">Student / Contact</th>
                <th className="p-4 sm:p-5">Prize Claimed</th>
                <th className="p-4 sm:p-5">Postal Shipping Address</th>
                <th className="p-4 sm:p-5">Status & Courier</th>
                <th className="p-4 sm:p-5 text-center">Fulfillment Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {loading && orders.length === 0 && (
                <tr>
                  <td colSpan={6} className="p-16 text-center text-slate-500">
                    <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-brand-accent" />
                    <p className="text-xs">Loading prize redemption orders...</p>
                  </td>
                </tr>
              )}

              {!loading && filteredOrders.length === 0 && (
                <tr>
                  <td colSpan={6} className="p-16 text-center text-slate-500 italic">
                    <Package className="w-8 h-8 mx-auto mb-2 text-slate-600" />
                    <div className="text-sm font-bold text-slate-400 mb-1">No prize redemption orders found</div>
                    <div className="text-xs text-slate-500">
                      {searchQuery ? `No orders matching "${searchQuery}"` : "When students redeem their XP for physical medals or wristbands, orders will appear here in real-time."}
                    </div>
                  </td>
                </tr>
              )}

              {filteredOrders.map((order) => {
                const addr = order.shippingAddress;
                const cleanPhone = formatDisplayPhone(addr?.countryCode, addr?.parentPhone);
                const isPending = order.status === 'pending_dispatch';
                const isDispatched = order.status === 'dispatched';
                const isDelivered = order.status === 'delivered';

                return (
                  <tr key={order.id} className="hover:bg-white/[0.02] transition-colors">
                    {/* Order # and Date */}
                    <td className="p-4 sm:p-5">
                      <div className="font-mono font-bold text-amber-400 text-xs">
                        {order.orderNumber}
                      </div>
                      <div className="text-[10px] text-slate-500 mt-1">
                        {new Date(order.createdAt).toLocaleDateString('en-IN', {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric'
                        })}
                      </div>
                      <div className="text-[9px] text-slate-600 font-mono">
                        {new Date(order.createdAt).toLocaleTimeString('en-IN', {
                          hour: '2-digit',
                          minute: '2-digit'
                        })}
                      </div>
                    </td>

                    {/* Student & Phone */}
                    <td className="p-4 sm:p-5">
                      <div className="text-white font-bold text-sm">
                        {order.studentName}
                      </div>
                      <div className="text-slate-400 text-xs font-mono mt-0.5">
                        {order.userEmail}
                      </div>
                      <div className="text-slate-300 text-xs font-mono mt-1 font-bold">
                        {cleanPhone}
                      </div>
                    </td>

                    {/* Prize Item & XP */}
                    <td className="p-4 sm:p-5">
                      <div className="text-white font-bold text-xs flex items-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                        <span>{order.itemTitle}</span>
                      </div>
                      <div className="text-[11px] font-mono text-amber-400 font-black mt-1">
                        {order.xpSpent.toLocaleString()} XP
                      </div>
                    </td>

                    {/* Postal Address with Copy Button */}
                    <td className="p-4 sm:p-5 max-w-xs">
                      <div className="text-slate-300 text-xs leading-relaxed">
                        <div>{addr?.addressLine1}{addr?.addressLine2 ? `, ${addr?.addressLine2}` : ''}</div>
                        <div className="font-bold text-white mt-0.5">
                          {addr?.city}, {addr?.state} - <span className="font-mono">{addr?.postalCode}</span>
                        </div>
                        <div className="text-[10px] text-slate-500">{addr?.country}</div>
                      </div>

                      {addr?.deliveryNotes && (
                        <div className="text-[10px] text-amber-400/90 italic mt-1 bg-amber-500/10 px-2 py-0.5 rounded border border-amber-500/20 truncate">
                          Note: "{addr.deliveryNotes}"
                        </div>
                      )}

                      <button
                        type="button"
                        onClick={() => handleCopyAddress(order)}
                        className="mt-2 text-[10px] text-brand-accent hover:underline flex items-center gap-1 font-bold cursor-pointer"
                      >
                        {copiedId === order.id ? (
                          <>
                            <Check className="w-3 h-3 text-emerald-400" />
                            <span className="text-emerald-400">Copied to Clipboard!</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3 h-3" />
                            <span>Copy Full Address</span>
                          </>
                        )}
                      </button>
                    </td>

                    {/* Status & Tracking */}
                    <td className="p-4 sm:p-5">
                      <span className={`px-2.5 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider ${
                        isDelivered
                          ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                          : isDispatched
                          ? 'bg-blue-500/15 text-blue-400 border border-blue-500/30'
                          : 'bg-amber-500/15 text-amber-400 border border-amber-500/30'
                      }`}>
                        {order.status?.replace('_', ' ') || 'Pending'}
                      </span>

                      {order.trackingNumber && (
                        <div className="text-[11px] font-mono text-emerald-400 mt-1.5 font-bold">
                          {order.courierName}: {order.trackingNumber}
                        </div>
                      )}
                    </td>

                    {/* Actions */}
                    <td className="p-4 sm:p-5 text-center">
                      <div className="flex flex-col items-center gap-2">
                        {isPending && (
                          <button
                            type="button"
                            onClick={() => handleOpenDispatchModal(order)}
                            className="px-3 py-1 rounded-xl bg-blue-500 hover:bg-blue-600 text-white text-[10px] font-black uppercase tracking-wider transition-all shadow-sm shadow-blue-500/20 cursor-pointer flex items-center gap-1.5"
                          >
                            <Truck className="w-3 h-3" />
                            <span>Dispatch</span>
                          </button>
                        )}

                        {isDispatched && (
                          <button
                            type="button"
                            onClick={() => handleMarkDelivered(order.id)}
                            className="px-3 py-1 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-slate-950 text-[10px] font-black uppercase tracking-wider transition-all shadow-sm shadow-emerald-500/20 cursor-pointer flex items-center gap-1.5"
                          >
                            <Check className="w-3 h-3 stroke-[3]" />
                            <span>Delivered</span>
                          </button>
                        )}

                        <a
                          href={getWhatsAppMessageUrl(order)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-3 py-1 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-400 border border-emerald-500/30 text-[10px] font-black uppercase tracking-wider transition-all cursor-pointer flex items-center gap-1.5"
                        >
                          <MessageSquare className="w-3 h-3" />
                          <span>WhatsApp</span>
                        </a>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Dispatch Modal */}
      {dispatchModalOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div 
            className="absolute inset-0 bg-slate-950/80 backdrop-blur-sm"
            onClick={() => setDispatchModalOrder(null)}
          />

          <div className="relative w-full max-w-md bg-slate-900 border border-white/10 rounded-3xl p-6 shadow-2xl z-10 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-white/5">
              <div className="flex items-center gap-2">
                <Truck className="w-5 h-5 text-blue-400" />
                <h3 className="text-base font-display font-black text-white">
                  Dispatch #{dispatchModalOrder.orderNumber}
                </h3>
              </div>
              <button
                onClick={() => setDispatchModalOrder(null)}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-[11px] font-bold text-slate-300 uppercase tracking-wider mb-1">
                  Courier Partner Name
                </label>
                <input
                  type="text"
                  value={courierName}
                  onChange={(e) => setCourierName(e.target.value)}
                  placeholder="e.g. Delhivery, DTDC, BlueDart, India Post"
                  className="w-full bg-slate-950 border border-white/10 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-brand-accent"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-300 uppercase tracking-wider mb-1">
                  AWB / Tracking Number
                </label>
                <input
                  type="text"
                  value={trackingNumber}
                  onChange={(e) => setTrackingNumber(e.target.value)}
                  placeholder="e.g. DEL1234567890"
                  className="w-full bg-slate-950 border border-white/10 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-brand-accent font-mono"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-300 uppercase tracking-wider mb-1">
                  Internal Notes (Optional)
                </label>
                <input
                  type="text"
                  value={adminNotes}
                  onChange={(e) => setAdminNotes(e.target.value)}
                  placeholder="e.g. Picked up on Friday morning"
                  className="w-full bg-slate-950 border border-white/10 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-brand-accent"
                />
              </div>
            </div>

            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => setDispatchModalOrder(null)}
                className="flex-1 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 text-slate-300 font-bold text-xs"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isUpdating}
                onClick={handleConfirmDispatch}
                className="flex-1 py-2.5 rounded-xl bg-blue-500 hover:bg-blue-600 text-white font-black text-xs uppercase tracking-wider transition-all disabled:opacity-50"
              >
                {isUpdating ? 'Saving...' : 'Confirm Dispatch'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
