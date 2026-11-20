import { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { Sparkles, ArrowRight, Tag, Clock } from 'lucide-react';
import { Link } from 'react-router-dom';

export default function PromotionBanner() {
  const [timeLeft, setTimeLeft] = useState<{ minutes: number; seconds: number } | null>(null);

  useEffect(() => {
    // 1-hour festive countdown
    const storedEndTime = localStorage.getItem('dusshera_banner_end_time');
    let endTime: number;

    if (storedEndTime) {
      endTime = parseInt(storedEndTime);
      if (Date.now() > endTime) {
        endTime = Date.now() + 60 * 60 * 1000;
        localStorage.setItem('dusshera_banner_end_time', endTime.toString());
      }
    } else {
      endTime = Date.now() + 60 * 60 * 1000;
      localStorage.setItem('dusshera_banner_end_time', endTime.toString());
    }

    const timer = setInterval(() => {
      const now = Date.now();
      const difference = endTime - now;

      if (difference <= 0) {
        setTimeLeft({ minutes: 0, seconds: 0 });
        clearInterval(timer);
      } else {
        const minutes = Math.floor((difference / 1000 / 60) % 60);
        const seconds = Math.floor((difference / 1000) % 60);
        setTimeLeft({ minutes, seconds });
      }
    }, 1000);

    return () => clearInterval(timer);
  }, []);

  if (!timeLeft) return null;

  return (
    <Link to="/pricing?coupon=DUSSHERA" className="block relative z-[60] h-[52px]">
      <div className="bg-gradient-to-r from-amber-600 via-orange-600 to-amber-500 h-full flex items-center justify-center px-4 text-center relative overflow-hidden group border-b border-white/10 cursor-pointer">
        <motion.div 
          initial={{ y: -20, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          className="flex items-center justify-center gap-x-4 sm:gap-x-6 text-white font-black uppercase italic tracking-tighter text-[10px] sm:text-xs relative z-10 w-full"
        >
          <div className="flex items-center gap-1.5 sm:gap-2">
            <Sparkles className="w-4 h-4 text-yellow-300 animate-pulse" />
            <span className="hidden sm:inline">Dusshera Special Discount!</span>
            <span className="sm:hidden">Dusshera Special!</span>
          </div>

          <div className="flex items-center gap-2 bg-black/25 px-2.5 sm:px-3 py-1 rounded-full border border-white/10">
            <Clock className="w-3 h-3 text-amber-200 animate-pulse" />
            <span className="font-mono tabular-nums text-amber-200">
              {String(timeLeft.minutes).padStart(2, '0')}:{String(timeLeft.seconds).padStart(2, '0')}
            </span>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2">
            <Tag className="w-3 h-3 text-amber-200" />
            <span className="text-[10px] sm:text-xs">
              Coupon Code: <span className="bg-white text-orange-600 px-1.5 py-0.5 rounded ml-1 not-italic font-black tracking-normal">DUSSHERA</span>
            </span>
          </div>

          <div className="hidden md:flex items-center gap-1 bg-white/20 group-hover:bg-white/40 px-3 py-1 rounded-full transition-all">
            Claim Offer <ArrowRight className="w-3 h-3 group-hover:translate-x-1 transition-transform" />
          </div>
        </motion.div>
        
        {/* Animated Background Element */}
        <div className="absolute inset-0 bg-[url('https://www.transparenttextures.com/patterns/cubes.png')] opacity-10 pointer-events-none" />
      </div>
    </Link>
  );
}
