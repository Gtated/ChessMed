import React, { createContext, useContext, useState, useEffect } from 'react';
import { 
  User, 
  signInWithPopup, 
  signInWithRedirect,
  signInWithCredential,
  signInAnonymously,
  getRedirectResult,
  GoogleAuthProvider, 
  signOut, 
  createUserWithEmailAndPassword, 
  signInWithEmailAndPassword, 
  sendPasswordResetEmail,
  updateProfile,
  onAuthStateChanged
} from 'firebase/auth';
import { auth } from '../lib/firebase';
import { UserProfile } from '../types/chessPlay';
import { getOrCreateUserProfile, updateUserProfile } from '../lib/chessFirebase';
import { isNativePlatform, isStandaloneApp } from '../lib/devicePlatform';
import firebaseConfig from '../../firebase-applet-config.json';

interface PlayAuthContextType {
  user: User | null;
  userProfile: UserProfile | null;
  loading: boolean;
  loginWithGoogle: (forceMode?: 'popup' | 'redirect') => Promise<User | null>;
  loginWithGoogleCredential: (idToken: string) => Promise<User | null>;
  loginAsGuest: () => Promise<User | null>;
  registerWithEmail: (
    email: string, 
    pass: string, 
    username: string, 
    fullName?: string, 
    age?: number, 
    phone?: string,
    countryCode?: string
  ) => Promise<void>;
  loginWithEmail: (email: string, pass: string) => Promise<void>;
  sendPasswordReset: (email: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

function createFallbackProfile(user: User, customName?: string): UserProfile {
  const name = customName || user.displayName || (user.email ? user.email.split('@')[0] : 'Player');
  return {
    uid: user.uid,
    username: name,
    fullName: name,
    email: user.email || '',
    photoURL: user.photoURL || `https://api.dicebear.com/7.x/pixel-art/svg?seed=${user.uid}`,
    points: 3000,
    starterXpGranted: true,
    streak: 1,
    quizzesPlayed: 0,
    correctAnswers: 0,
    joinedAt: { toDate: () => new Date(), seconds: Math.floor(Date.now() / 1000), nanoseconds: 0 },
    badges: [],
    rating: 1200,
    peakRating: 1200,
    gamesPlayed: 0,
    wins: 0,
    losses: 0,
    draws: 0,
    monthlyRating: 1200,
    monthlyPeakRating: 1200,
    tournamentRating: 1200,
    tournamentPeakRating: 1200
  };
}

const PlayAuthContext = createContext<PlayAuthContextType | undefined>(undefined);

export function PlayAuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  // Check for redirect result from mobile Google sign-in
  useEffect(() => {
    getRedirectResult(auth).then(async (cred) => {
      if (cred?.user) {
        setUser(cred.user);
        try {
          const profile = await getOrCreateUserProfile({
            uid: cred.user.uid,
            email: cred.user.email || '',
            displayName: cred.user.displayName,
            photoURL: cred.user.photoURL
          });
          setUserProfile(profile);
        } catch (e) {
          console.warn("Profile sync after redirect:", e);
          const fallback = createFallbackProfile(cred.user, cred.user.displayName || (cred.user.email ? cred.user.email.split('@')[0] : 'Player'));
          setUserProfile(fallback);
        }
      }
    }).catch((err) => {
      if (err?.code !== 'auth/popup-closed-by-user') {
        console.debug("Redirect result non-critical check:", err?.message);
      }
    });
  }, []);

  // Sync profile when authentication state changes
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      if (currentUser) {
        try {
          const profile = await getOrCreateUserProfile({
            uid: currentUser.uid,
            email: currentUser.email || '',
            displayName: currentUser.displayName,
            photoURL: currentUser.photoURL
          });
          setUserProfile(profile);
        } catch (e) {
          console.warn("Fallback user profile initialized in Auth context due to connection/quota state:", e);
          setUserProfile({
            uid: currentUser.uid,
            username: currentUser.displayName || (currentUser.email ? currentUser.email.split('@')[0] : 'Player'),
            fullName: currentUser.displayName || '',
            email: currentUser.email || '',
            photoURL: currentUser.photoURL || `https://api.dicebear.com/7.x/pixel-art/svg?seed=${currentUser.uid}`,
            points: 3000,
            starterXpGranted: true,
            streak: 1,
            quizzesPlayed: 0,
            correctAnswers: 0,
            joinedAt: { toDate: () => new Date(), seconds: Math.floor(Date.now() / 1000), nanoseconds: 0 },
            badges: [],
            rating: 1200,
            peakRating: 1200,
            gamesPlayed: 0,
            wins: 0,
            losses: 0,
            draws: 0,
            monthlyRating: 1200,
            monthlyPeakRating: 1200,
            tournamentRating: 1200,
            tournamentPeakRating: 1200
          });
        }
      } else {
        setUserProfile(null);
      }
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const loginWithGoogleCredential = async (idToken: string): Promise<User | null> => {
    setLoading(true);
    try {
      const credential = GoogleAuthProvider.credential(idToken);
      const cred = await signInWithCredential(auth, credential);
      if (cred?.user) {
        setUser(cred.user);
        try {
          const profile = await getOrCreateUserProfile({
            uid: cred.user.uid,
            email: cred.user.email || '',
            displayName: cred.user.displayName,
            photoURL: cred.user.photoURL
          });
          setUserProfile(profile);
        } catch (profileErr) {
          console.warn("Profile sync warning after Google credential:", profileErr);
          const fallback = createFallbackProfile(cred.user, cred.user.displayName || (cred.user.email ? cred.user.email.split('@')[0] : 'Player'));
          setUserProfile(fallback);
        }
        return cred.user;
      }
      return null;
    } catch (e: any) {
      console.error("Google credential sign-in error:", e);
      throw e;
    } finally {
      setLoading(false);
    }
  };

  const loginWithGoogle = async (forceMode?: 'popup' | 'redirect'): Promise<User | null> => {
    // Android app: Google blocks popup/redirect OAuth inside a WebView, so use the native account picker
    // and feed the resulting ID token into the same Firebase session via loginWithGoogleCredential.
    if (isNativePlatform()) {
      const { nativeGoogleIdToken } = await import('../native/nativeAuth');
      const idToken = await nativeGoogleIdToken();
      if (!idToken) return null; // user cancelled
      return loginWithGoogleCredential(idToken);
    }

    setLoading(true);
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });

    // In native app or standalone WebView, signInWithRedirect navigates the app away
    // to Firebase auth handler, breaking the app shell and rendering a blank white page.
    // We therefore NEVER force redirect in native apps.
    const isNativeApp = isNativePlatform() || isStandaloneApp();

    if (forceMode === 'redirect' && !isNativeApp) {
      try {
        await signInWithRedirect(auth, provider);
        return null;
      } catch (redirectErr) {
        console.warn("signInWithRedirect initiation error, falling back to popup:", redirectErr);
      }
    }

    try {
      const cred = await signInWithPopup(auth, provider);
      if (cred?.user) {
        setUser(cred.user);
        try {
          const profile = await getOrCreateUserProfile({
            uid: cred.user.uid,
            email: cred.user.email || '',
            displayName: cred.user.displayName,
            photoURL: cred.user.photoURL
          });
          setUserProfile(profile);
        } catch (profileErr) {
          console.warn("Profile sync warning after Google popup:", profileErr);
          const fallback = createFallbackProfile(cred.user, cred.user.displayName || (cred.user.email ? cred.user.email.split('@')[0] : 'Player'));
          setUserProfile(fallback);
        }
        return cred.user;
      }
      return null;
    } catch (e: any) {
      if (e?.code === 'auth/popup-closed-by-user') {
        return null;
      }

      // If on standard mobile web browser (not native app) and popup was blocked, try redirect
      if (
        !isNativeApp &&
        (e?.code === 'auth/popup-blocked' || e?.code === 'auth/cancelled-popup-request')
      ) {
        try {
          console.warn("Popup blocked on browser, falling back to signInWithRedirect");
          await signInWithRedirect(auth, provider);
          return null;
        } catch (redirErr) {
          console.error("Redirect fallback error:", redirErr);
        }
      }

      console.error("Google sign-in error:", e);
      throw e;
    } finally {
      setLoading(false);
    }
  };

  const loginAsGuest = async (): Promise<User | null> => {
    setLoading(true);
    try {
      const cred = await signInAnonymously(auth);
      if (cred?.user) {
        setUser(cred.user);
        const guestName = `Guest #${Math.floor(1000 + Math.random() * 9000)}`;
        try {
          const profile = await getOrCreateUserProfile({
            uid: cred.user.uid,
            email: `${cred.user.uid}@guest.chessmed.com`,
            displayName: guestName,
            photoURL: `https://api.dicebear.com/7.x/pixel-art/svg?seed=${cred.user.uid}`
          });
          setUserProfile(profile);
        } catch (profileErr) {
          const fallback = createFallbackProfile(cred.user, guestName);
          setUserProfile(fallback);
        }
        return cred.user;
      }
      return null;
    } catch (e: any) {
      console.warn("Firebase anonymous auth failed, creating local guest session:", e);
      const dummyUid = `guest_${Date.now()}`;
      const guestName = `Guest #${Math.floor(1000 + Math.random() * 9000)}`;
      const fallback: UserProfile = {
        uid: dummyUid,
        username: guestName,
        fullName: guestName,
        email: 'guest@chessmed.com',
        photoURL: `https://api.dicebear.com/7.x/pixel-art/svg?seed=${dummyUid}`,
        points: 3000,
        starterXpGranted: true,
        streak: 1,
        quizzesPlayed: 0,
        correctAnswers: 0,
        joinedAt: { toDate: () => new Date(), seconds: Math.floor(Date.now() / 1000), nanoseconds: 0 },
        badges: [],
        rating: 1200,
        peakRating: 1200,
        gamesPlayed: 0,
        wins: 0,
        losses: 0,
        draws: 0,
        monthlyRating: 1200,
        monthlyPeakRating: 1200,
        tournamentRating: 1200,
        tournamentPeakRating: 1200
      };
      setUserProfile(fallback);
      return null;
    } finally {
      setLoading(false);
    }
  };

  const registerWithEmail = async (
    email: string, 
    pass: string, 
    username: string, 
    fullName?: string, 
    age?: number, 
    phone?: string,
    countryCode?: string
  ) => {
    setLoading(true);
    try {
      const userCredential = await createUserWithEmailAndPassword(auth, email.trim(), pass);
      setUser(userCredential.user);
      
      try {
        await updateProfile(userCredential.user, {
          displayName: username.trim()
        });
      } catch (profileUpdateErr) {
        console.warn("Could not set displayName on auth user:", profileUpdateErr);
      }

      // Trigger profile creation with fallback
      try {
        const profile = await getOrCreateUserProfile({
          uid: userCredential.user.uid,
          email: userCredential.user.email || email.trim(),
          displayName: username.trim(),
          fullName: fullName?.trim() || username.trim(),
          age: age || 18,
          phone: phone?.trim() || '',
          countryCode: countryCode?.trim() || '+91'
        });
        setUserProfile(profile);
      } catch (e) {
        console.warn("Using fallback profile on registration:", e);
        const fallback = createFallbackProfile(userCredential.user, username.trim());
        setUserProfile(fallback);
      }
    } catch (e: any) {
      console.error("Email registration failed:", e);
      setLoading(false);
      throw e;
    } finally {
      setLoading(false);
    }
  };

  const loginWithEmail = async (email: string, pass: string) => {
    setLoading(true);
    try {
      const userCredential = await signInWithEmailAndPassword(auth, email.trim(), pass);
      setUser(userCredential.user);
      
      try {
        const profile = await getOrCreateUserProfile({
          uid: userCredential.user.uid,
          email: userCredential.user.email || email.trim(),
          displayName: userCredential.user.displayName,
          photoURL: userCredential.user.photoURL
        });
        setUserProfile(profile);
      } catch (profileErr) {
        console.warn("Using fallback profile on login:", profileErr);
        const fallback = createFallbackProfile(userCredential.user);
        setUserProfile(fallback);
      }
    } catch (e: any) {
      console.error("Email authentication failed:", e);
      setLoading(false);
      throw e;
    } finally {
      setLoading(false);
    }
  };

  const sendPasswordReset = async (emailToReset: string) => {
    try {
      await sendPasswordResetEmail(auth, emailToReset.trim());
    } catch (e) {
      console.error("Password reset failed:", e);
      throw e;
    }
  };

  const logout = async () => {
    setLoading(true);
    try {
      await signOut(auth);
      setUser(null);
      setUserProfile(null);
    } catch (e) {
      console.error("Signout failed:", e);
      setUser(null);
      setUserProfile(null);
    } finally {
      setLoading(false);
    }
  };

  const refreshProfile = async () => {
    if (user) {
      try {
        const profile = await getOrCreateUserProfile({
          uid: user.uid,
          email: user.email || '',
          displayName: user.displayName,
          photoURL: user.photoURL
        });
        setUserProfile(profile);
      } catch (e) {
        console.error("Profile refresh failed:", e);
      }
    }
  };

  return (
    <PlayAuthContext.Provider value={{
      user,
      userProfile,
      loading,
      loginWithGoogle,
      loginWithGoogleCredential,
      loginAsGuest,
      registerWithEmail,
      loginWithEmail,
      sendPasswordReset,
      logout,
      refreshProfile
    }}>
      {children}
    </PlayAuthContext.Provider>
  );
}

export function usePlayAuth() {
  const context = useContext(PlayAuthContext);
  if (!context) {
    throw new Error('usePlayAuth must be used inside a PlayAuthProvider');
  }
  return context;
}
