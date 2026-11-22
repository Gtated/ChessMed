import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { initializeFirestore, collection, addDoc, doc, setDoc, updateDoc, deleteDoc, serverTimestamp } from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

// Use Firebase's canonical authDomain so Google OAuth credentials match without origin_mismatch
const app = initializeApp(firebaseConfig);
export const db = initializeFirestore(app, {
  experimentalAutoDetectLongPolling: true,
}, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
  }
}

export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const errStr = error instanceof Error ? error.message : String(error);
  const isQuotaOrOffline = 
    errStr.toLowerCase().includes('quota') ||
    errStr.toLowerCase().includes('resource-exhausted') ||
    errStr.toLowerCase().includes('resource_exhausted') ||
    errStr.toLowerCase().includes('free daily read units') ||
    errStr.toLowerCase().includes('retry after quota limits') ||
    errStr.toLowerCase().includes('exceeded') ||
    errStr.toLowerCase().includes('unavailable') ||
    errStr.toLowerCase().includes('failed to get document') ||
    errStr.toLowerCase().includes('offline');

  const errInfo: FirestoreErrorInfo = {
    error: errStr,
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
    },
    operationType,
    path
  };

  if (isQuotaOrOffline) {
    console.warn(`[Firestore Quota/Offline Notice on ${operationType} ${path}]:`, errStr);
    return;
  }

  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

/** fetch() with the signed-in user's Firebase ID token, so the server knows who is asking. */
export async function authedFetch(input: string, init: RequestInit = {}): Promise<Response> {
  const token = await auth.currentUser?.getIdToken().catch(() => null);
  const headers = new Headers(init.headers || {});
  if (token) headers.set('Authorization', `Bearer ${token}`);
  return fetch(input, { ...init, headers });
}

// Same limits as isValidLead() in firestore.rules, so a long message is trimmed instead of rejected.
const LEAD_LIMITS: Record<string, number> = {
  parentName: 200, email: 200, phone: 50, studentName: 200, studentAge: 20, chessLevel: 100,
  country: 100, countryCode: 20, source: 100, message: 2000, subject: 200,
};

/**
 * Saves a trial booking / contact message. Every submission is its own record (never merged by email),
 * so a contact message can't overwrite someone's trial booking. Anyone may create a lead; only the
 * admin can read them (firestore.rules).
 */
export async function addLead(data: any) {
  const clean: Record<string, any> = {};
  for (const [k, v] of Object.entries(data || {})) {
    if (v === null || v === undefined) continue;
    let val: any = typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean' ? v : String(v);
    if (typeof val === 'string' && LEAD_LIMITS[k]) val = val.slice(0, LEAD_LIMITS[k]);
    clean[k] = val;
  }
  clean.parentName = String(clean.parentName || '').slice(0, 200);
  clean.email = String(clean.email || '').slice(0, 200);

  const email = clean.email.toLowerCase().trim();
  const phone = String(clean.phone || '').replace(/\D/g, '');
  const source = String(clean.source || 'trial_form').replace(/[^a-z0-9_]/gi, '').slice(0, 30) || 'lead';
  const who = email ? email.replace(/[^a-z0-9]/g, '_').slice(0, 50) : (phone ? `p_${phone.slice(-10)}` : 'anon');
  const customId = `lead_${source}_${who}_${Date.now().toString(36)}`;

  let docId = '';
  try {
    await setDoc(doc(db, 'leads', customId), {
      ...clean,
      id: customId,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });
    docId = customId;
  } catch (error) {
    try {
      const docRef = await addDoc(collection(db, 'leads'), {
        ...clean,
        createdAt: serverTimestamp(),
      });
      docId = docRef.id;
    } catch (e) {
      handleFirestoreError(error, OperationType.WRITE, 'leads');
    }
  }

  // Also dual-persist to server-side authoritative store
  try {
    fetch('/api/leads', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...clean,
        id: docId || customId,
        createdAt: new Date().toISOString()
      })
    }).catch(() => {});
  } catch {}

  return docId;
}

export async function addPayment(data: any) {
  try {
    const docRef = await addDoc(collection(db, 'payments'), {
      ...data,
      timestamp: serverTimestamp(),
    });
    return docRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'payments');
  }
}

export async function addTournamentRegistration(data: any) {
  try {
    const docRef = await addDoc(collection(db, 'tournament-registrations'), {
      ...data,
      paymentStatus: data.paymentStatus || 'completed',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return docRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'tournament-registrations');
  }
}

export async function updateTournamentPaymentStatus(registrationId: string, paymentData: { paymentId: string, orderId: string, status: 'completed' }) {
  try {
    const docRef = doc(db, 'tournament-registrations', registrationId);
    await updateDoc(docRef, {
      paymentId: paymentData.paymentId,
      orderId: paymentData.orderId,
      paymentStatus: paymentData.status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `tournament-registrations/${registrationId}`);
  }
}

export async function deleteTournamentRegistration(id: string) {
  try {
    const docRef = doc(db, 'tournament-registrations', id);
    await deleteDoc(docRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `tournament-registrations/${id}`);
  }
}

export async function deleteLead(id: string) {
  try {
    const docRef = doc(db, 'leads', id);
    await deleteDoc(docRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `leads/${id}`);
  }
}

