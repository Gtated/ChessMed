import { motion, AnimatePresence } from 'motion/react';
import { Check, ShieldCheck, Zap, Trophy, Clock, Tag, X } from 'lucide-react';
import { useState, useEffect } from 'react';
import { addPayment } from '../lib/firebase';
import SEO from '../components/SEO';

declare global {
  interface Window {
    Razorpay: any;
  }
}

const pricingPlans = [
  {
    name: "Focus Session",
    subtitle: "8 sessions / month (2 per week)",
    duration: "25 mins",
    priceINR: "3200",
    priceUSD: "64",
    features: [
      "8 1-on-1 Personalized Sessions",
      "Interactive Digital Board",
      "Tactical Pattern Recognition",
      "Puzzle Solving Techniques",
      "Session Summary Notes",
      "Flexible Scheduling"
    ],
    cta: "Enroll now",
    icon: Clock,
    highlight: false
  },
  {
    name: "Mastery Session",
    subtitle: "8 sessions / month (2 per week)",
    duration: "50 mins",
    priceINR: "6400",
    priceUSD: "120",
    features: [
      "8 1-on-1 Strategic Coaching",
      "Deep Game Analysis",
      "Opening Repertoire Building",
      "Endgame Mastery Techniques",
      "Detailed Performance Roadmap",
      "Post-Session Study Material",
      "Priority Batch Access"
    ],
    cta: "Enroll now",
    icon: Zap,
    highlight: true
  }
];

export default function Pricing() {
  const [currency, setCurrency] = useState<{ symbol: string; code: string; isINR: boolean }>({ symbol: '$', code: 'USD', isINR: false });
  const [couponCode, setCouponCode] = useState('');
  const [couponError, setCouponError] = useState('');
  const [discount, setDiscount] = useState(0);
  const [isCouponApplied, setIsCouponApplied] = useState(false);
  const [processingPlanIdx, setProcessingPlanIdx] = useState<number | null>(null);

  useEffect(() => {
    const detectCurrency = async () => {
      // 1. Core timezone-based detection (fast, local, robust)
      try {
        const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
        const isIndianTz = tz && (tz.includes('Kolkata') || tz.includes('India') || tz === 'Asia/Calcutta');
        if (isIndianTz) {
          setCurrency({ symbol: '₹', code: 'INR', isINR: true });
        }
      } catch (tzError) {
        console.warn("Timezone currency check skipped:", tzError);
      }

      // 2. IP lookup attempt with timeout, isolated in its own try/catch to fail silently
      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 2000); // 2-second timeout

        const response = await fetch('https://ipapi.co/json/', { signal: controller.signal });
        clearTimeout(timeoutId);

        if (response.ok) {
          const data = await response.json();
          if (data.country === 'IN') {
            setCurrency({ symbol: '₹', code: 'INR', isINR: true });
          } else if (data.country) {
            setCurrency({ symbol: '$', code: 'USD', isINR: false });
          }
        }
      } catch (ipError) {
        // Log gracefully as low-importance info to avoid throwing loud alert/red errors in the devtools console
        console.log("IP lookup bypassed (using default/timezone currency preference):", ipError);
      }
    };
    detectCurrency();

    // Auto-detect and apply coupon from URL query param (e.g. from Dusshera promotional banner)
    try {
      const searchParams = new URLSearchParams(window.location.search);
      const urlCoupon = searchParams.get('coupon');
      if (urlCoupon) {
        const cleaned = urlCoupon.toUpperCase().trim();
        setCouponCode(cleaned);
        if (cleaned === 'DUSSHERA' || cleaned === 'DUSSEHRA') {
          setDiscount(0.2); // 20% Festive Discount
          setIsCouponApplied(true);
        } else if (cleaned === 'CAMP20' || cleaned === 'MASTER20') {
          setDiscount(0.2);
          setIsCouponApplied(true);
        } else if (cleaned === 'COACH30') {
          setDiscount(0.3);
          setIsCouponApplied(true);
        } else if (cleaned === 'CHESS10') {
          setDiscount(0.1);
          setIsCouponApplied(true);
        }
      }
    } catch (e) {
      console.warn("Coupon param check bypassed:", e);
    }
  }, []);

  const handleApplyCoupon = (overrideCode?: string) => {
    // Simple demo logic for coupon codes
    setCouponError('');
    const raw = (overrideCode || couponCode).trim();
    if (!raw) {
      setCouponError('Please enter a coupon code.');
      return;
    }
    const code = raw.toUpperCase();
    if (code === 'DUSSHERA' || code === 'DUSSEHRA') {
      setDiscount(0.2);
      setIsCouponApplied(true);
      setCouponCode('DUSSHERA');
    } else if (code === 'CHESS10') {
      setDiscount(0.1);
      setIsCouponApplied(true);
    } else if (code === 'MASTER20' || code === 'CAMP20') {
      setDiscount(0.2);
      setIsCouponApplied(true);
    } else if (code === 'COACH30') {
      setDiscount(0.3);
      setIsCouponApplied(true);
    } else {
      setCouponError("Invalid coupon code! Please try 'DUSSHERA' or 'COACH30'.");
    }
  };

  const removeCoupon = () => {
    setDiscount(0);
    setCouponCode('');
    setIsCouponApplied(false);
    setCouponError('');
  };

  const handlePayment = async (plan: typeof pricingPlans[0], idx: number) => {
    const rawPrice = currency.isINR ? parseInt(plan.priceINR) : parseInt(plan.priceUSD);
    const finalPrice = rawPrice * (1 - discount);

    setProcessingPlanIdx(idx);

    try {
      const response = await fetch('/api/create-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          amount: finalPrice,
          currency: currency.code
        })
      });

      const order = await response.json();

      if (!order.id) {
        throw new Error(order.error || "Failed to create order");
      }

      const options = {
        key: import.meta.env.VITE_RAZORPAY_KEY_ID,
        amount: order.amount,
        currency: order.currency,
        name: "ChessMed Academy",
        description: `${plan.name} - ${plan.duration}`,
        order_id: order.id,
        handler: async function (response: any) {
          try {
            await addPayment({
              orderId: order.id,
              paymentId: response.razorpay_payment_id,
              signature: response.razorpay_signature,
              planName: plan.name,
              amount: finalPrice,
              currency: currency.code,
              status: 'paid'
            });
            alert(`Payment Successful! Order recorded. Payment ID: ${response.razorpay_payment_id}`);
            window.location.href = "/book-free-trial"; 
          } catch (err) {
            console.error("Firestore recording failed", err);
            alert("Payment successful but failed to record in dashboard. Please contact support with Payment ID: " + response.razorpay_payment_id);
          }
        },
        prefill: {
          name: "",
          email: "",
          contact: ""
        },
        theme: {
          color: "#00F0FF"
        }
      };

      const rzp1 = new window.Razorpay(options);
      rzp1.open();
    } catch (error: any) {
      console.error("Payment error:", error);
      alert(error.message || "Payment initiation failed. Please check if Razorpay Key is configured.");
    } finally {
      setProcessingPlanIdx(null);
    }
  };

  return (
    <div className="pt-32 pb-24 relative overflow-hidden text-white">
      <SEO
        title="Chess Coaching Fees & Plans | 1-on-1 Packages | ChessMed Academy"
        description="Affordable and transparent online chess coaching fee plans for kids and adults. 1-on-1 personalized sessions, tactical assessments, and grandmaster curriculum."
        keywords="chess coaching fees, online chess classes cost, chess training pricing, 1 on 1 chess coach price, chess lessons cost per hour, chess academy rates"
        canonical="/pricing"
      />
      {/* Background Orbs */}
      <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-brand-accent/5 rounded-full blur-[100px] pointer-events-none" />
      <div className="absolute bottom-0 left-0 w-[500px] h-[500px] bg-brand-gold/5 rounded-full blur-[100px] pointer-events-none" />

      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10 text-white">
        <div className="text-center mb-20">
          <span className="section-label mb-6 inline-block">Transparent Pricing</span>
          <h1 className="text-5xl lg:text-7xl font-bold mb-6 italic text-white leading-none uppercase tracking-tighter">Your <span className="text-brand-accent italic">Investment</span></h1>
          <p className="text-xl text-gray-400 max-w-2xl mx-auto font-medium">Premium individual coaching. World-class results. Choose the pace that fits your child's journey.</p>
          
          <div className="mt-8 inline-flex flex-col items-center gap-6">
            <div className="flex items-center gap-2 px-4 py-2 bg-slate-800/40 border border-slate-700 rounded-full text-[10px] font-black uppercase tracking-widest text-slate-500">
              <ShieldCheck className="w-3 h-3 text-brand-accent" />
              Secure Payment in {currency.code}
            </div>

            {/* Currency Toggle Component */}
            <div className="flex flex-col items-center gap-2 bg-slate-900/20 p-2 rounded-2xl border border-slate-800/50 backdrop-blur-sm shadow-inner">
              <span className="text-[9px] font-black uppercase tracking-widest text-slate-500 mb-1">Select Currency</span>
              <div className="flex p-1 bg-slate-950/80 border border-slate-800 rounded-xl">
                <button
                  type="button"
                  id="currency-toggle-usd"
                  onClick={() => setCurrency({ symbol: '$', code: 'USD', isINR: false })}
                  className={`px-5 py-2 rounded-lg text-xs font-black uppercase tracking-widest transition-all duration-300 ${
                    !currency.isINR
                      ? 'bg-brand-accent text-white shadow-md shadow-brand-accent/20 scale-[1.02]'
                      : 'text-slate-500 hover:text-slate-300'
                  }`}
                >
                  USD ($)
                </button>
                <button
                  type="button"
                  id="currency-toggle-inr"
                  onClick={() => setCurrency({ symbol: '₹', code: 'INR', isINR: true })}
                  className={`px-5 py-2 rounded-lg text-xs font-black uppercase tracking-widest transition-all duration-300 ${
                    currency.isINR
                      ? 'bg-brand-accent text-white shadow-md shadow-brand-accent/20 scale-[1.02]'
                      : 'text-slate-500 hover:text-slate-300'
                  }`}
                >
                  INR (₹)
                </button>
              </div>
            </div>

            {/* Coupon Section */}
            <div className="relative group w-full max-w-sm">
                <AnimatePresence mode="wait">
                    {!isCouponApplied ? (
                        <motion.div 
                            key="input"
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -10 }}
                            className="flex flex-col gap-2 w-full"
                        >
                            <div className="flex gap-2 w-full">
                                <div className="relative flex-grow">
                                    <Tag className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                                    <input 
                                        type="text" 
                                        value={couponCode}
                                        onChange={(e) => {
                                            setCouponCode(e.target.value);
                                            setCouponError('');
                                        }}
                                        placeholder="Coupon Code" 
                                        className="w-full bg-slate-800/40 border border-slate-700 rounded-xl pl-12 pr-4 py-3 focus:outline-none focus:border-brand-accent transition-all text-sm font-bold uppercase tracking-widest"
                                    />
                                </div>
                                <button 
                                    type="button"
                                    onClick={handleApplyCoupon}
                                    className="px-6 py-3 bg-slate-700 hover:bg-slate-600 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all"
                                >
                                    Apply
                                </button>
                            </div>
                            {couponError && (
                                <p className="text-xs text-rose-500 font-bold text-left pl-2 tracking-wide">
                                    ⚠️ {couponError}
                                </p>
                            )}
                        </motion.div>
                    ) : (
                        <motion.div 
                            key="applied"
                            initial={{ opacity: 0, scale: 0.95 }}
                            animate={{ opacity: 1, scale: 1 }}
                            className="flex items-center justify-between px-6 py-3 bg-brand-accent/10 border border-brand-accent/30 rounded-xl"
                        >
                            <div className="flex items-center gap-3">
                                <Tag className="w-4 h-4 text-brand-accent" />
                                <span className="text-sm font-black text-brand-accent uppercase tracking-widest">{couponCode} Applied</span>
                                <span className="text-xs font-bold text-slate-400">({Math.round(discount * 100)}% OFF)</span>
                            </div>
                            <button onClick={removeCoupon} className="p-1 hover:bg-white/10 rounded-full transition-colors">
                                <X className="w-4 h-4 text-slate-500" />
                            </button>
                        </motion.div>
                    )}
                </AnimatePresence>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-12 lg:gap-16 max-w-4xl mx-auto">
          {pricingPlans.map((plan, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.1 }}
              className={`glass-card p-10 flex flex-col relative transition-all duration-500 hover:scale-[1.02] ${plan.highlight ? 'border-brand-accent bg-brand-accent/5 shadow-2xl shadow-brand-accent/10' : 'border-slate-800 bg-slate-900/40 hover:border-slate-700'}`}
            >
              {plan.highlight && (
                <div className="absolute -top-4 left-1/2 -translate-x-1/2 bg-brand-accent text-white text-[10px] uppercase font-black tracking-widest px-6 py-2 rounded-full shadow-lg">
                  Recommended
                </div>
              )}

              <div className="mb-10">
                <div className={`w-16 h-16 rounded-2xl flex items-center justify-center mb-6 bg-white/5 border border-white/10 ${plan.highlight ? 'text-brand-accent' : 'text-brand-gold'}`}>
                  <plan.icon className="w-8 h-8" />
                </div>
                <div className="flex items-center gap-3 mb-2">
                   <h3 className="text-3xl font-black uppercase italic tracking-tight">{plan.name}</h3>
                   <span className="text-[10px] font-black uppercase tracking-widest px-2 py-1 bg-white/10 rounded-md text-slate-400">{plan.duration}</span>
                </div>
                <p className="text-slate-500 text-sm font-bold uppercase tracking-widest">{plan.subtitle}</p>
              </div>

              <div className="mb-10 flex flex-col gap-2">
                <div className="flex items-baseline gap-2">
                  <span className="text-slate-500 text-2xl font-black italic">{currency.symbol}</span>
                  <span className={`text-7xl font-black tracking-tighter italic ${isCouponApplied ? 'line-through text-slate-700 scale-75 opacity-50' : ''}`}>
                    {currency.isINR ? plan.priceINR : plan.priceUSD}
                  </span>
                  {!isCouponApplied && <span className="text-slate-500 font-bold uppercase tracking-widest text-[10px] ml-2">/ month</span>}
                </div>
                {isCouponApplied && (
                    <motion.div 
                        initial={{ opacity: 0, x: -10 }}
                        animate={{ opacity: 1, x: 0 }}
                        className="flex items-baseline gap-2"
                    >
                        <span className="text-brand-accent text-3xl font-black italic">{currency.symbol}</span>
                        <span className="text-7xl font-black tracking-tighter italic text-brand-accent">
                            {currency.isINR ? Math.round(parseInt(plan.priceINR) * (1 - discount)) : Math.round(parseInt(plan.priceUSD) * (1 - discount))}
                        </span>
                        <span className="text-brand-accent font-bold uppercase tracking-widest text-[10px] ml-2">/ month</span>
                    </motion.div>
                )}
              </div>

              <div className="space-y-5 mb-12 flex-grow">
                {plan.features.map((feat, j) => (
                  <div key={j} className="flex items-start gap-4">
                    <div className="w-5 h-5 rounded-lg bg-brand-accent/20 flex items-center justify-center flex-shrink-0 mt-0.5">
                      <Check className="w-3.5 h-3.5 text-brand-accent" />
                    </div>
                    <span className="text-slate-400 text-sm font-medium leading-tight">{feat}</span>
                  </div>
                ))}
              </div>

              <button 
                onClick={() => handlePayment(plan, i)}
                disabled={processingPlanIdx !== null}
                className={`w-full py-5 rounded-xl font-black uppercase tracking-widest transition-all text-center italic ${processingPlanIdx !== null ? 'opacity-50 cursor-not-allowed' : ''} ${plan.highlight ? 'bg-brand-accent hover:scale-[1.05] text-white shadow-xl shadow-brand-accent/20' : 'bg-slate-800 hover:bg-slate-700 text-white border border-slate-700'}`}
              >
                {processingPlanIdx === i ? 'Processing...' : plan.cta}
              </button>
            </motion.div>
          ))}
        </div>

        {/* Pricing Trust Footer */}
        <div className="mt-24 flex flex-wrap justify-center gap-12 pt-12 border-t border-white/5">
           <div className="flex items-center gap-3 group">
             <div className="w-10 h-10 rounded-full bg-slate-800 flex items-center justify-center text-slate-500 group-hover:bg-brand-accent group-hover:text-white transition-all">
                <ShieldCheck className="w-5 h-5" />
             </div>
             <span className="text-[10px] uppercase font-black tracking-widest text-slate-500 group-hover:text-slate-300 transition-colors">100% Satisfaction Guarantee</span>
           </div>
           <div className="flex items-center gap-3 group">
             <div className="w-10 h-10 rounded-full bg-slate-800 flex items-center justify-center text-slate-500 group-hover:bg-brand-gold group-hover:text-white transition-all">
                <Trophy className="w-5 h-5" />
             </div>
             <span className="text-[10px] uppercase font-black tracking-widest text-slate-500 group-hover:text-slate-300 transition-colors">Elite FIDE Certified Coaches</span>
           </div>
           <div className="flex items-center gap-3 group">
             <div className="w-10 h-10 rounded-full bg-slate-800 flex items-center justify-center text-slate-500 group-hover:bg-brand-accent group-hover:text-white transition-all">
                <Clock className="w-5 h-5" />
             </div>
             <span className="text-[10px] uppercase font-black tracking-widest text-slate-500 group-hover:text-slate-300 transition-colors">Flexible Batch Shifts</span>
           </div>
        </div>
      </div>
    </div>
  );
}

