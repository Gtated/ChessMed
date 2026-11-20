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

export async function addLead(data: any) {
  let docId = '';
  const email = String(data.email || '').toLowerCase().trim();
  const phone = String(data.phone || '').replace(/\D/g, '');
  const cleanKey = email ? email.replace(/[^a-z0-9]/g, '_').slice(0, 60) : (phone ? `p_${phone.slice(-10)}` : `lead_${Date.now()}`);
  const customId = `lead_${cleanKey}`;

  try {
    const docRef = doc(db, 'leads', customId);
    await setDoc(docRef, {
      ...data,
      id: customId,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    }, { merge: true });
    docId = customId;
  } catch (error) {
    try {
      const docRef = await addDoc(collection(db, 'leads'), {
        ...data,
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
        ...data,
        id: docId || `lead_${Date.now()}`,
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

