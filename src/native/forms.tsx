/** App-only form building blocks (Book a free class, Contact us). */
import React from 'react';
import { Check } from 'lucide-react';

export const INPUT =
  'w-full rounded-xl bg-slate-950 border border-slate-700 px-3.5 py-3 text-base text-white placeholder:text-slate-600 focus:outline-none focus:border-green-500';

export const PHONE_CODES = ['+91', '+1', '+44', '+971', '+61', '+65', '+974', '+966', '+7', '+86'];

export const WHATSAPP_URL = 'https://wa.me/919425782019';
export const SUPPORT_EMAIL = 'support@chessmed.com';

export function Field({ icon, label, children }: { icon?: React.ReactNode; label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="flex items-center gap-1.5 mb-1.5 text-sm font-medium text-slate-300">
        {icon && <span className="text-green-500">{icon}</span>}{label}
      </span>
      {children}
    </label>
  );
}

export function Checkbox({ checked, onChange, children }: { checked: boolean; onChange: (v: boolean) => void; children: React.ReactNode }) {
  return (
    <button type="button" onClick={() => onChange(!checked)} className="native-press w-full flex items-start gap-3 text-left">
      <span className={`mt-0.5 w-5 h-5 shrink-0 rounded-md flex items-center justify-center border ${checked ? 'bg-green-500 border-green-500 text-slate-950' : 'border-slate-600 bg-slate-950'}`}>
        {checked && <Check className="w-3.5 h-3.5 stroke-[3]" />}
      </span>
      <span className="text-sm text-slate-300">{children}</span>
    </button>
  );
}

/** Most digits allowed for a country code (India: exactly 10). */
export const phoneMaxLen = (code: string) => (code === '+91' ? 10 : 15);

/** Keeps only digits and stops at the country's length while typing. */
export const cleanPhone = (raw: string, code: string) => raw.replace(/\D/g, '').slice(0, phoneMaxLen(code));

/** A saved number (may be "+91 98765 43210" or "919876543210") as plain digits for the form. */
export const storedPhone = (raw: string | undefined, code: string) => {
  const d = String(raw || '').replace(/\D/g, '');
  return code === '+91' ? d.slice(-10) : d.slice(0, 15);
};

/** null if OK, otherwise the message to show. */
export function phoneError(digits: string, code: string): string | null {
  if (code === '+91') {
    if (digits.length !== 10) return 'Indian phone numbers must be exactly 10 digits.';
    if (!/^[6-9]/.test(digits)) return 'Indian mobile numbers start with 6, 7, 8 or 9.';
    return null;
  }
  return digits.length >= 6 && digits.length <= 15 ? null : 'Please enter a valid phone number.';
}

export const isEmail =(s: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s.trim());

/**
 * Opens WhatsApp / the mail app (outside the app). In the Capacitor app, navigating to a non-app URL is handed
 * to Android as an intent, so wa.me opens WhatsApp and mailto: opens the mail app; the app itself stays put.
 */
export function openExternal(url: string) {
  window.location.assign(url);
}
