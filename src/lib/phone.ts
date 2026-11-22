/** Phone number rules shared by the website and the app. India (+91): exactly 10 digits starting 6-9. */

export const isIndiaCode = (code: string | undefined | null) => String(code ?? '').replace(/[^\d]/g, '') === '91';

/** Most digits allowed for a country code (India: 10). */
export const phoneMaxLen = (code: string | undefined | null) => (isIndiaCode(code) ? 10 : 15);

/** Keeps only digits and stops at the country's length while typing. */
export const cleanPhone = (raw: string, code: string | undefined | null) =>
  String(raw ?? '').replace(/\D/g, '').slice(0, phoneMaxLen(code));

/** A saved number (may be "+91 98765 43210" or "919876543210") as plain digits for a form. */
export const storedPhone = (raw: string | undefined | null, code: string | undefined | null) => {
  const d = String(raw ?? '').replace(/\D/g, '');
  return isIndiaCode(code) ? d.slice(-10) : d.slice(0, 15);
};

/** null if the number is OK, otherwise the message to show. */
export function phoneError(raw: string, code: string | undefined | null): string | null {
  const digits = String(raw ?? '').replace(/\D/g, '');
  if (isIndiaCode(code)) {
    if (digits.length !== 10) return 'Indian phone numbers must be exactly 10 digits.';
    if (!/^[6-9]/.test(digits)) return 'Indian mobile numbers start with 6, 7, 8 or 9.';
    return null;
  }
  return digits.length >= 6 && digits.length <= 15 ? null : 'Please enter a valid phone number.';
}
