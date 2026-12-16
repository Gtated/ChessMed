import { useState, useEffect } from 'react';
import { ArrowRight, Tag, Clock } from 'lucide-react';
import { Link } from 'react-router-dom';

export default function PromotionBanner() {
  const [timeLeft, setTimeLeft] = useState<{ minutes: number; seconds: number } | null>(null);

  useEffect(() => {
    const storedEndTime = localStorage.getItem('xmas_banner_end_time');
    let endTime: number;

    if (storedEndTime) {
      endTime = parseInt(storedEndTime, 10);
      if (Number.isNaN(endTime) || Date.now() > endTime) {
        endTime = Date.now() + 60 * 60 * 1000;
        localStorage.setItem('xmas_banner_end_time', endTime.toString());
      }
    } else {
      endTime = Date.now() + 60 * 60 * 1000;
      localStorage.setItem('xmas_banner_end_time', endTime.toString());
    }

    const update = () => {
      const difference = endTime - Date.now();
      if (difference <= 0) {
        setTimeLeft({ minutes: 0, seconds: 0 });
        return false;
      }
      const minutes = Math.floor((difference / 1000 / 60) % 60);
      const seconds = Math.floor((difference / 1000) % 60);
      setTimeLeft({ minutes, seconds });
      return true;
    };

    update();
    const timer = setInterval(() => {
      if (!update()) clearInterval(timer);
    }, 1000);

    return () => clearInterval(timer);
  }, []);

  if (!timeLeft) return null;

  return (
    <Link
      to="/pricing?coupon=XMAS20"
      className="block w-full bg-[#f97316] text-[#0b1220] border-b border-[#c2410c] relative z-[60]"
    >
      <div className="max-w-7xl mx-auto px-3 sm:px-6 py-2.5 flex flex-wrap items-center justify-center gap-x-3 sm:gap-x-5 gap-y-1 text-[11px] sm:text-xs font-extrabold tracking-tight">
        <span className="font-game uppercase tracking-wide text-[#0b1220]">
          <span className="hidden sm:inline">Christmas Offer: Flat 20% Off!</span>
          <span className="sm:hidden">Xmas Offer: 20% Off!</span>
        </span>

        <span className="inline-flex items-center gap-1.5 bg-[#0b1220] text-[#fbbf24] px-2.5 py-0.5 rounded-lg font-mono tabular-nums font-bold">
          <Clock className="w-3 h-3" aria-hidden="true" />
          {String(timeLeft.minutes).padStart(2, '0')}:{String(timeLeft.seconds).padStart(2, '0')}
        </span>

        <span className="inline-flex items-center gap-1.5 font-bold text-[#0b1220]">
          <Tag className="w-3.5 h-3.5 hidden sm:inline" aria-hidden="true" />
          <span>Code:</span>
          <span className="bg-[#0b1220] text-white px-2 py-0.5 rounded-md font-extrabold tracking-wide">
            XMAS20
          </span>
        </span>

        <span className="hidden md:inline-flex items-center gap-1 font-game uppercase text-[#0b1220] underline underline-offset-4">
          Claim Offer <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
        </span>
      </div>
    </Link>
  );
}
