
export interface TournamentRegistrationItem {
  id: string;
  name: string;
  studentName?: string;
  email: string;
  phone?: string;
  countryCode?: string;
  country?: string;
  lichessUsername?: string;
  paymentStatus: 'completed' | 'pending' | 'verified';
  paymentId?: string;
  orderId?: string;
  amount?: number;
  currency?: string;
  whatsappConsent?: boolean;
  whatsappSent?: boolean;
  tournamentName?: string;
  tournamentDate?: string;
  tournamentTime?: string;
  createdAt: string;
  updatedAt?: string;
  verified?: boolean;
  notes?: string;
}

export interface DemoLeadItem {
  id: string;
  parentName: string;
  studentName?: string;
  studentAge?: string | number;
  email: string;
  phone?: string;
  countryCode?: string;
  country?: string;
  chessLevel?: string;
  preferredDate?: string;
  preferredTimeSlot?: string;
  source: 'trial_form' | 'tournament_prep' | 'tournament_prep_demo' | 'contact_form';
  subject?: string;
  message?: string;
  whatsappConsent?: boolean;
  whatsappSent?: boolean;
  createdAt: string;
}

// Strict filter to identify and reject any mock, synthetic, generated, or test placeholder record
export function isFakeLead(item: any): boolean {
  if (!item || typeof item !== 'object') return true;

  const id = String(item.id || '').trim().toLowerCase();
  const name = String(item.name || item.studentName || item.parentName || '').trim();
  const email = String(item.email || '').toLowerCase().trim();
  const phone = String(item.phone || '').trim();

  // Synthetic or placeholder IDs from test scripts and mock generators
  if (
    id.startsWith('reg_player-') ||
    id.startsWith('reg_reg-') ||
    id.startsWith('lead_player-') ||
    id.startsWith('lead_reg-') ||
    id.startsWith('mock_') ||
    id.startsWith('seed_') ||
    id.startsWith('dummy_') ||
    id.startsWith('fake_') ||
    id.startsWith('temp_') ||
    id.includes('player-') ||
    id === 'yqbbo2Z8WBln0Fs53MoI' ||
    id === 'sample'
  ) {
    return true;
  }

  // Artificial player objects from game/puzzle leaderboard mistakenly mapped as leads
  if ('photoURL' in item && typeof item.photoURL === 'string' && item.photoURL.includes('dicebear.com')) {
    return true;
  }
  if ('xp' in item || 'rating' in item || 'streak' in item || 'badges' in item) {
    return true;
  }

  // Known fake/test email patterns
  if (
    /^lead_\d+@gmail\.com$/.test(email) ||
    /^test_\d+@/i.test(email) ||
    email.startsWith('fake_') ||
    email.startsWith('mock_') ||
    email.startsWith('dummy_') ||
    email.endsWith('@example.com') ||
    email.endsWith('@test.com') ||
    email === 'tammanadevi119@gmail.com'
  ) {
    return true;
  }

  // Mock student / parent name placeholders
  if (
    /^Student \d+$/i.test(name) ||
    /^Parent \d+$/i.test(name) ||
    /^Parent of Student/i.test(name) ||
    /^Mock Player/i.test(name) ||
    /^Dummy User/i.test(name) ||
    /^Demo User/i.test(name) ||
    /^Fake User/i.test(name)
  ) {
    return true;
  }

  // Item must have at least an authentic email or phone or name
  if (!name && !email && !phone) {
    return true;
  }

  return false;
}

export function isAuthenticLead(item: any): boolean {
  return !isFakeLead(item);
}

export function isAuthenticRegistration(item: any): boolean {
  return !isFakeLead(item);
}

// Purge any fake records from browser's local storage completely
export function purgeFakeDataFromStorage(): void {
  try {
    const tourneysKey = 'chessmed_cached_admin_tournament-registrations';
    const leadsKey = 'chessmed_cached_admin_leads';

    const rawTourneys = localStorage.getItem(tourneysKey);
    if (rawTourneys) {
      try {
        const parsed = JSON.parse(rawTourneys);
        if (Array.isArray(parsed)) {
          const authenticOnly = parsed.filter(isAuthenticRegistration);
          localStorage.setItem(tourneysKey, JSON.stringify(authenticOnly));
        } else {
          localStorage.removeItem(tourneysKey);
        }
      } catch {
        localStorage.removeItem(tourneysKey);
      }
    }

    const rawLeads = localStorage.getItem(leadsKey);
    if (rawLeads) {
      try {
        const parsed = JSON.parse(rawLeads);
        if (Array.isArray(parsed)) {
          const authenticOnly = parsed.filter(isAuthenticLead);
          localStorage.setItem(leadsKey, JSON.stringify(authenticOnly));
        } else {
          localStorage.removeItem(leadsKey);
        }
      } catch {
        localStorage.removeItem(leadsKey);
      }
    }
  } catch (err) {
    console.warn("Storage purge notice:", err);
  }
}

// Intelligent helper to deduplicate any list of leads or registrations by canonical contact
const LEAD_SOURCES = new Set(['trial_form', 'tournament_prep', 'tournament_prep_demo']);

export function deduplicateRecordList<T extends { email?: string; phone?: string; id?: string; lichessUsername?: string }>(list: T[]): T[] {
  if (!Array.isArray(list)) return [];
  const map = new Map<string, T>();
  
  for (const item of list) {
    if (!item) continue;
    const email = String(item.email || '').toLowerCase().trim();
    const phone = String(item.phone || '').replace(/\D/g, '');
    const lichess = String(item.lichessUsername || '').toLowerCase().trim();
    
    const baseKey = (email && email.includes('@'))
      ? `email:${email}`
      : (phone.length >= 7 ? `phone:${phone.slice(-10)}` : (lichess ? `lichess:${lichess.replace(/^@/, '')}` : `id:${item.id || Math.random()}`));
    // Leads: every contact message is kept; trial / prep bookings only merge with the same kind of booking.
    const source = String((item as any).source || '');
    const key = source === 'contact_form'
      ? `id:${item.id || Math.random()}`
      : (LEAD_SOURCES.has(source) ? `${source}|${baseKey}` : baseKey);
      
    if (!map.has(key)) {
      map.set(key, { ...item });
    } else {
      const existing: any = map.get(key);
      const incoming: any = item;
      const isExistingPaid = existing.paymentStatus === 'completed' || existing.paymentStatus === 'verified';
      const isIncomingPaid = incoming.paymentStatus === 'completed' || incoming.paymentStatus === 'verified';
      
      const merged = {
        ...existing,
        ...incoming,
        paymentStatus: (isExistingPaid || isIncomingPaid) ? 'completed' : (incoming.paymentStatus || existing.paymentStatus),
        verified: Boolean(existing.verified || incoming.verified || isExistingPaid || isIncomingPaid),
        phone: incoming.phone || existing.phone,
        lichessUsername: incoming.lichessUsername || existing.lichessUsername,
        studentName: incoming.studentName || incoming.name || existing.studentName || existing.name,
        submissionCount: (Number(existing.submissionCount) || 1) + 1
      };
      map.set(key, merged);
    }
  }

  return Array.from(map.values());
}

// Helper to get initial authentic tournaments from local cache (scrubbing any fake items and deduplicating copies)
export function getInitialTournaments(): TournamentRegistrationItem[] {
  try {
    purgeFakeDataFromStorage();
    const cached = localStorage.getItem('chessmed_cached_admin_tournament-registrations');
    if (cached) {
      const parsed = JSON.parse(cached);
      if (Array.isArray(parsed)) {
        const authentic = parsed
          .filter(isAuthenticRegistration)
          .map(item => ({
            ...item,
            phone: formatDisplayPhone(item.countryCode, item.phone)
          }));
        return deduplicateRecordList(authentic);
      }
    }
  } catch {}
  return [];
}

// Helper to get initial authentic leads from local cache (scrubbing any fake items and deduplicating copies)
export function getInitialLeads(): DemoLeadItem[] {
  try {
    purgeFakeDataFromStorage();
    const cached = localStorage.getItem('chessmed_cached_admin_leads');
    if (cached) {
      const parsed = JSON.parse(cached);
      if (Array.isArray(parsed)) {
        const authentic = parsed
          .filter(isAuthenticLead)
          .map(item => ({
            ...item,
            phone: formatDisplayPhone(item.countryCode, item.phone)
          }));
        return deduplicateRecordList(authentic);
      }
    }
  } catch {}
  return [];
}


// Helper to format international phone number cleanly with a single country code
export function formatDisplayPhone(countryCode?: string, phone?: string): string {
  if (!phone || String(phone).trim() === '' || phone === 'No Phone') return 'No Phone';
  let clean = String(phone).trim();
  let code = String(countryCode || '').trim();
  if (code && !code.startsWith('+')) code = `+${code}`;

  // 1. Clean multiple leading plus signs (e.g. "++91")
  clean = clean.replace(/^\++/, '+');

  // 2. Remove accidental repeated country code prefixes (e.g. "+91+91", "+91 +91", "+9191")
  if (code) {
    const digits = code.replace(/\D/g, '');
    if (digits) {
      // Matches leading repetitions of +91 or 91
      const doubleRegex = new RegExp(`^(\\+?${digits}[\\s\\-]*)+`);
      clean = clean.replace(doubleRegex, `${code} `).trim();
    }
  } else {
    clean = clean.replace(/^(\+\d{1,3})[\s\-]*\+(\d{1,3})[\s\-]*/, '$1 ');
  }

  // 3. If phone already starts with "+", ensure standard single spacing
  if (clean.startsWith('+')) {
    return clean.replace(/^(\+\d{1,4})\s*/, '$1 ').trim();
  }

  // 4. If phone does not start with "+", check if it already starts with country digits
  if (code) {
    const digits = code.replace(/\D/g, '');
    if (digits && clean.startsWith(digits) && clean.length >= digits.length + 9) {
      return `${code} ${clean.slice(digits.length).trim()}`;
    }
    return `${code} ${clean}`.trim();
  }

  return clean;
}

