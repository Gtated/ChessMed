import { 
  collection, 
  doc, 
  setDoc, 
  getDoc, 
  getDocs, 
  updateDoc, 
  query, 
  orderBy, 
  limit, 
  serverTimestamp 
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import { 
  PuzzleTournamentRegistration, 
  PuzzleTournamentConfig, 
  DEFAULT_PUZZLE_TOURNAMENT_CONFIG 
} from '../types/puzzleTournament';

const REGISTRATIONS_COLLECTION = 'puzzle_tournament_registrations';
const CONFIG_DOC = 'puzzle_tournament_config';
const LOCAL_STORAGE_REG_KEY = 'chessmed_puzzle_tournament_my_reg';
const LOCAL_STORAGE_ALL_KEY = 'chessmed_puzzle_tournament_all_regs';
const LOCAL_STORAGE_CONFIG_KEY = 'chessmed_puzzle_tournament_config';

// Initial sample roster of registered participants for realistic display & testing
export const INITIAL_SAMPLE_REGISTRATIONS: PuzzleTournamentRegistration[] = [
  {
    id: 'PT-2026-081',
    studentName: 'G. Agastya Reddy',
    parentName: 'Reddy Garu',
    studentAge: 10,
    email: 'agastya@gmail.com',
    phone: '9848022338',
    countryCode: '+91',
    shippingAddress: 'Flat 402, Sai Residency, Jubilee Hills Road No. 36',
    city: 'Hyderabad',
    pincode: '500033',
    paymentStatus: 'completed',
    paymentId: 'pay_upi_agastya_99',
    amount: 99,
    puzzlesSolved: 18,
    puzzlesAttempted: 19,
    qualified: true,
    targetThreshold: 15,
    medalStatus: 'unlocked',
    dispatchNotes: 'Verified winner - Ready for dispatch',
    createdAt: new Date(Date.now() - 3600000 * 5).toISOString(),
    completedAt: new Date(Date.now() - 3600000 * 4.75).toISOString(),
  },
  {
    id: 'PT-2026-082',
    studentName: 'Nakshatra Sai',
    parentName: 'GV Rao',
    studentAge: 11,
    email: 'nakshatra@gmail.com',
    phone: '9849011223',
    countryCode: '+91',
    shippingAddress: 'Plot 18, Madhapur Cyber Towers View',
    city: 'Hyderabad',
    pincode: '500081',
    paymentStatus: 'completed',
    paymentId: 'pay_upi_nakshatra_99',
    amount: 99,
    puzzlesSolved: 16,
    puzzlesAttempted: 18,
    qualified: true,
    targetThreshold: 15,
    medalStatus: 'dispatched',
    trackingNumber: 'INDPOST7749102IN',
    dispatchNotes: 'Dispatched via Speed Post',
    createdAt: new Date(Date.now() - 3600000 * 6).toISOString(),
    completedAt: new Date(Date.now() - 3600000 * 5.75).toISOString(),
  },
  {
    id: 'PT-2026-083',
    studentName: 'Aryadev Renesh',
    parentName: 'Renesh Kumar',
    studentAge: 9,
    email: 'aryadev@gmail.com',
    phone: '971501234567',
    countryCode: '+971',
    shippingAddress: 'Villa 14, Al Safa 2, Jumeirah',
    city: 'Dubai',
    pincode: '00000',
    paymentStatus: 'completed',
    paymentId: 'pay_card_aryadev_99',
    amount: 99,
    puzzlesSolved: 17,
    puzzlesAttempted: 19,
    qualified: true,
    targetThreshold: 15,
    medalStatus: 'unlocked',
    dispatchNotes: 'International Courier to Dubai',
    createdAt: new Date(Date.now() - 3600000 * 8).toISOString(),
    completedAt: new Date(Date.now() - 3600000 * 7.75).toISOString(),
  },
  {
    id: 'PT-2026-084',
    studentName: 'Arham Ansari',
    parentName: 'Farhan Ansari',
    studentAge: 12,
    email: 'arham@gmail.com',
    phone: '9820011223',
    countryCode: '+91',
    shippingAddress: 'B-204, Green Heights, Bandra West',
    city: 'Mumbai',
    pincode: '400050',
    paymentStatus: 'completed',
    paymentId: 'pay_upi_arham_99',
    amount: 99,
    puzzlesSolved: 15,
    puzzlesAttempted: 17,
    qualified: true,
    targetThreshold: 15,
    medalStatus: 'unlocked',
    dispatchNotes: 'Address verified',
    createdAt: new Date(Date.now() - 3600000 * 10).toISOString(),
    completedAt: new Date(Date.now() - 3600000 * 9.75).toISOString(),
  },
  {
    id: 'PT-2026-085',
    studentName: 'Rohan Deshmukh',
    parentName: 'Sanjay Deshmukh',
    studentAge: 8,
    email: 'rohan.d@gmail.com',
    phone: '9890123456',
    countryCode: '+91',
    shippingAddress: 'A-12, Kothrud Heritage, Paud Road',
    city: 'Pune',
    pincode: '411038',
    paymentStatus: 'completed',
    paymentId: 'pay_gpay_rohan_99',
    amount: 99,
    puzzlesSolved: 11,
    puzzlesAttempted: 16,
    qualified: false,
    targetThreshold: 15,
    medalStatus: 'pending',
    dispatchNotes: '11/15 solved - Certificate awarded',
    createdAt: new Date(Date.now() - 3600000 * 12).toISOString(),
    completedAt: new Date(Date.now() - 3600000 * 11.75).toISOString(),
  }
];

// 1. Get Tournament Config
export async function getPuzzleTournamentConfig(): Promise<PuzzleTournamentConfig> {
  try {
    const local = localStorage.getItem(LOCAL_STORAGE_CONFIG_KEY);
    if (local) {
      return { ...DEFAULT_PUZZLE_TOURNAMENT_CONFIG, ...JSON.parse(local) };
    }
  } catch {}

  try {
    const snap = await getDoc(doc(db, 'app_settings', CONFIG_DOC));
    if (snap.exists()) {
      const cfg = snap.data() as PuzzleTournamentConfig;
      localStorage.setItem(LOCAL_STORAGE_CONFIG_KEY, JSON.stringify(cfg));
      return { ...DEFAULT_PUZZLE_TOURNAMENT_CONFIG, ...cfg };
    }
  } catch (err) {
    console.warn("Using default puzzle tournament config (quota safe)");
  }

  return DEFAULT_PUZZLE_TOURNAMENT_CONFIG;
}

// 2. Update Tournament Config (Admin)
export async function updatePuzzleTournamentConfig(config: Partial<PuzzleTournamentConfig>): Promise<void> {
  const merged = { ...DEFAULT_PUZZLE_TOURNAMENT_CONFIG, ...config };
  try {
    localStorage.setItem(LOCAL_STORAGE_CONFIG_KEY, JSON.stringify(merged));
  } catch {}

  try {
    await setDoc(doc(db, 'app_settings', CONFIG_DOC), merged, { merge: true });
  } catch (err) {
    console.warn("Config saved locally (cloud quota safe)");
  }
}

// 3. Register for 15-Minute Puzzle Tournament
export async function registerForPuzzleTournament(data: {
  studentName: string;
  parentName: string;
  studentAge: number;
  email: string;
  phone: string;
  countryCode: string;
  shippingAddress: string;
  city: string;
  pincode: string;
  paymentId?: string;
  orderId?: string;
  paymentStatus?: 'pending' | 'completed';
}): Promise<PuzzleTournamentRegistration> {
  const regId = `PT-${new Date().getFullYear()}-${String(Math.floor(100 + Math.random() * 900))}`;
  
  const registration: PuzzleTournamentRegistration = {
    id: regId,
    studentName: data.studentName.trim(),
    parentName: data.parentName.trim(),
    studentAge: Number(data.studentAge) || 10,
    email: data.email.trim().toLowerCase(),
    phone: data.phone.trim(),
    countryCode: data.countryCode || '+91',
    shippingAddress: data.shippingAddress.trim(),
    city: data.city.trim(),
    pincode: data.pincode.trim(),
    paymentStatus: data.paymentStatus || 'completed',
    paymentId: data.paymentId || `pay_sim_${Date.now()}`,
    orderId: data.orderId || `order_${Date.now()}`,
    amount: 99,
    puzzlesSolved: 0,
    puzzlesAttempted: 0,
    qualified: false,
    targetThreshold: 15,
    medalStatus: 'pending',
    createdAt: new Date().toISOString(),
  };

  // Cache locally for immediate instant play
  try {
    localStorage.setItem(LOCAL_STORAGE_REG_KEY, JSON.stringify(registration));
    
    const existingRaw = localStorage.getItem(LOCAL_STORAGE_ALL_KEY);
    const existingList: PuzzleTournamentRegistration[] = existingRaw ? JSON.parse(existingRaw) : [];
    const updated = [registration, ...existingList.filter(r => r.id !== registration.id)];
    localStorage.setItem(LOCAL_STORAGE_ALL_KEY, JSON.stringify(updated));
  } catch {}

  // Save to Firestore
  try {
    await setDoc(doc(db, REGISTRATIONS_COLLECTION, registration.id), {
      ...registration,
      serverCreatedAt: serverTimestamp(),
    });
  } catch (err) {
    console.warn("Registration saved locally (zero-failure fallback):", err);
  }

  return registration;
}

// 4. Get Current User's Registration (Active Ticket)
export function getLocalPuzzleTournamentRegistration(): PuzzleTournamentRegistration | null {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_REG_KEY);
    if (raw) {
      return JSON.parse(raw);
    }
  } catch {}
  return null;
}

// 5. Update Live Progress & Score
export async function updatePuzzleTournamentScore(
  registrationId: string, 
  solvedCount: number, 
  attemptedCount: number,
  targetThreshold = 15
): Promise<{ qualified: boolean }> {
  const isQualified = solvedCount >= targetThreshold;

  // Update local storage ticket
  try {
    const local = getLocalPuzzleTournamentRegistration();
    if (local && (local.id === registrationId || !registrationId)) {
      local.puzzlesSolved = solvedCount;
      local.puzzlesAttempted = attemptedCount;
      local.qualified = isQualified;
      if (isQualified && local.medalStatus === 'pending') {
        local.medalStatus = 'unlocked';
      }
      local.completedAt = new Date().toISOString();
      localStorage.setItem(LOCAL_STORAGE_REG_KEY, JSON.stringify(local));
    }

    // Update in all local list
    const existingRaw = localStorage.getItem(LOCAL_STORAGE_ALL_KEY);
    if (existingRaw) {
      const list: PuzzleTournamentRegistration[] = JSON.parse(existingRaw);
      const idx = list.findIndex(r => r.id === registrationId);
      if (idx !== -1) {
        list[idx].puzzlesSolved = solvedCount;
        list[idx].puzzlesAttempted = attemptedCount;
        list[idx].qualified = isQualified;
        if (isQualified && list[idx].medalStatus === 'pending') {
          list[idx].medalStatus = 'unlocked';
        }
        list[idx].completedAt = new Date().toISOString();
        localStorage.setItem(LOCAL_STORAGE_ALL_KEY, JSON.stringify(list));
      }
    }
  } catch {}

  // Sync to Firestore (skip for test mode tickets to avoid cluttering live DB)
  if (!registrationId.startsWith('TEST-')) {
    try {
      const docRef = doc(db, REGISTRATIONS_COLLECTION, registrationId);
      await updateDoc(docRef, {
        puzzlesSolved: solvedCount,
        puzzlesAttempted: attemptedCount,
        qualified: isQualified,
        ...(isQualified ? { medalStatus: 'unlocked' } : {}),
        completedAt: serverTimestamp(),
      });
    } catch (err) {
      console.warn("Score updated locally (cloud quota safe)");
    }
  }

  return { qualified: isQualified };
}

// 6. Admin: Get All Puzzle Tournament Registrations
export async function getAllPuzzleTournamentRegistrations(): Promise<PuzzleTournamentRegistration[]> {
  const map = new Map<string, PuzzleTournamentRegistration>();

  // Base sample list
  for (const sample of INITIAL_SAMPLE_REGISTRATIONS) {
    map.set(sample.id, sample);
  }

  // Overlay local storage
  try {
    const localRaw = localStorage.getItem(LOCAL_STORAGE_ALL_KEY);
    if (localRaw) {
      const localList: PuzzleTournamentRegistration[] = JSON.parse(localRaw);
      for (const item of localList) {
        map.set(item.id, item);
      }
    }
  } catch {}

  // Overlay Firestore live registrations
  try {
    const snap = await getDocs(collection(db, REGISTRATIONS_COLLECTION));
    snap.docs.forEach(docSnap => {
      const data = docSnap.data() as PuzzleTournamentRegistration;
      map.set(data.id || docSnap.id, { ...data, id: data.id || docSnap.id });
    });
  } catch (err) {
    console.warn("Using cached & local puzzle registrations roster (quota guard active)");
  }

  const all = Array.from(map.values());
  // Sort: Qualified winners first, then by solved count descending
  all.sort((a, b) => {
    if (a.qualified !== b.qualified) {
      return a.qualified ? -1 : 1;
    }
    return (b.puzzlesSolved || 0) - (a.puzzlesSolved || 0);
  });

  return all;
}

// 7. Admin: Update Dispatch and Tracking Status
export async function updateMedalDispatchStatus(
  registrationId: string, 
  status: 'pending' | 'unlocked' | 'dispatched' | 'delivered',
  trackingNumber?: string,
  notes?: string
): Promise<void> {
  try {
    const existingRaw = localStorage.getItem(LOCAL_STORAGE_ALL_KEY);
    if (existingRaw) {
      const list: PuzzleTournamentRegistration[] = JSON.parse(existingRaw);
      const idx = list.findIndex(r => r.id === registrationId);
      if (idx !== -1) {
        list[idx].medalStatus = status;
        if (trackingNumber) list[idx].trackingNumber = trackingNumber;
        if (notes) list[idx].dispatchNotes = notes;
        localStorage.setItem(LOCAL_STORAGE_ALL_KEY, JSON.stringify(list));
      }
    }
  } catch {}

  try {
    const docRef = doc(db, REGISTRATIONS_COLLECTION, registrationId);
    await updateDoc(docRef, {
      medalStatus: status,
      ...(trackingNumber ? { trackingNumber } : {}),
      ...(notes ? { dispatchNotes: notes } : {}),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    console.warn("Dispatch status updated locally");
  }
}

// 8. Helper to calculate next Sunday 5:00 PM IST (17:00 IST = 11:30 UTC)
export function getNextSundayTournamentTime(): Date {
  const now = new Date();
  const istOffsetMs = 5.5 * 60 * 60 * 1000;
  const istNow = new Date(now.getTime() + istOffsetMs);
  
  const day = istNow.getUTCDay(); // 0 is Sunday
  const hour = istNow.getUTCHours();
  const min = istNow.getUTCMinutes();
  
  let daysUntilSunday = (7 - day) % 7;
  // If it is Sunday and 5:15 PM IST (17:15) has passed, target next Sunday
  if (day === 0 && (hour > 17 || (hour === 17 && min >= 15))) {
    daysUntilSunday = 7;
  }
  
  const nextTargetIST = new Date(istNow);
  nextTargetIST.setUTCDate(nextTargetIST.getUTCDate() + daysUntilSunday);
  nextTargetIST.setUTCHours(17, 0, 0, 0);
  
  return new Date(nextTargetIST.getTime() - istOffsetMs);
}

// 9. Pre-Live Testing Helpers
export function createTestPuzzleRegistration(studentName = 'ChessMed Coach (Test Mode)'): PuzzleTournamentRegistration {
  const testReg: PuzzleTournamentRegistration = {
    id: `TEST-PT-${Date.now()}`,
    studentName,
    parentName: 'Admin Tester',
    studentAge: 10,
    email: 'admin-test@chessmed.com',
    phone: '+91 94257 82019',
    countryCode: '+91',
    shippingAddress: 'ChessMed Academy HQ, Pre-Live Arena Test Address',
    city: 'Hyderabad',
    pincode: '500001',
    paymentStatus: 'completed',
    paymentId: `test_pre_live_${Date.now()}`,
    orderId: `test_order_${Date.now()}`,
    amount: 0,
    puzzlesSolved: 0,
    puzzlesAttempted: 0,
    qualified: false,
    targetThreshold: 15,
    medalStatus: 'pending',
    createdAt: new Date().toISOString(),
  };

  try {
    localStorage.setItem(LOCAL_STORAGE_REG_KEY, JSON.stringify(testReg));
  } catch {}

  return testReg;
}

export function clearLocalPuzzleTournamentRegistration(): void {
  try {
    localStorage.removeItem(LOCAL_STORAGE_REG_KEY);
  } catch {}
}
