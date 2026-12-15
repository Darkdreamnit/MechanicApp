import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import { auth } from '../lib/firebase';
import {
  checkIsAdmin,
  checkIsModerator,
  ensureUserProfile,
  seedStarterCatalogIfNeeded,
  updateOwnUserProfile,
} from '../services/firestoreService';
import type { UserPrivateInfo, UserPublicProfile } from '../types/repair';

interface AuthContextValue {
  firebaseUser: User | null;
  profile: UserPublicProfile | null;
  privateInfo: UserPrivateInfo | null;
  isAdmin: boolean;
  isModerator: boolean;
  authReady: boolean;
  catalogSyncedTick: number;
  signInWithGoogle: () => Promise<void>;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  signUpWithEmail: (email: string, password: string, username: string) => Promise<void>;
  sendResetEmail: (email: string) => Promise<void>;
  resendVerification: () => Promise<void>;
  refreshUserSession: () => Promise<void>;
  signOutUser: () => Promise<void>;
  updateProfileDetails: (updates: { username: string; photoUrl: string; bio: string }) => Promise<void>;
  reloadProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserPublicProfile | null>(null);
  const [privateInfo, setPrivateInfo] = useState<UserPrivateInfo | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [isModerator, setIsModerator] = useState(false);
  const [authReady, setAuthReady] = useState(false);
  const [catalogSyncedTick, setCatalogSyncedTick] = useState(0);

  const inFlightSyncRef = useRef<{ uid: string; promise: Promise<void> } | null>(null);
  const preferredUsernameRef = useRef<string | undefined>(undefined);

  const syncUserState = useCallback(async (user: User | null) => {
    if (!user) {
      inFlightSyncRef.current = null;
      setFirebaseUser(null);
      setProfile(null);
      setPrivateInfo(null);
      setIsAdmin(false);
      setIsModerator(false);
      setAuthReady(true);
      return;
    }

    if (inFlightSyncRef.current && inFlightSyncRef.current.uid === user.uid) {
      return inFlightSyncRef.current.promise;
    }

    const syncPromise = (async () => {
      setFirebaseUser(user);
      try {
        const [{ publicProfile, privateInfo: priv }, adminStatus, modStatus] = await Promise.all([
          ensureUserProfile(user, preferredUsernameRef.current),
          checkIsAdmin(user),
          checkIsModerator(user),
        ]);
        preferredUsernameRef.current = undefined;
        setProfile(publicProfile);
        setPrivateInfo(priv);
        setIsAdmin(adminStatus);
        setIsModerator(modStatus && !publicProfile.isSuspended);
        if (adminStatus) {
          const seededNow = await seedStarterCatalogIfNeeded(user.uid);
          if (seededNow) {
            setCatalogSyncedTick((n) => n + 1);
          }
        }
      } catch (err) {
        console.error('Auth sync error:', err);
      } finally {
        inFlightSyncRef.current = null;
        setAuthReady(true);
      }
    })();

    inFlightSyncRef.current = { uid: user.uid, promise: syncPromise };
    return syncPromise;
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      syncUserState(user);
    });
    return unsubscribe;
  }, [syncUserState]);

  const signInWithGoogle = useCallback(async () => {
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    const cred = await signInWithPopup(auth, provider);
    await syncUserState(cred.user);
  }, [syncUserState]);

  const signInWithEmail = useCallback(
    async (email: string, password: string) => {
      const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
      await syncUserState(cred.user);
    },
    [syncUserState],
  );

  const signUpWithEmail = useCallback(
    async (email: string, password: string, username: string) => {
      const cleanName = username.trim();
      preferredUsernameRef.current = cleanName;
      const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
      if (cleanName) {
        await updateProfile(cred.user, { displayName: cleanName });
      }
      await sendEmailVerification(cred.user);
      await syncUserState(cred.user);
    },
    [syncUserState],
  );

  const sendResetEmail = useCallback(async (email: string) => {
    await sendPasswordResetEmail(auth, email.trim());
  }, []);

  const resendVerification = useCallback(async () => {
    if (auth.currentUser && !auth.currentUser.emailVerified) {
      await sendEmailVerification(auth.currentUser);
    }
  }, []);

  const refreshUserSession = useCallback(async () => {
    if (!auth.currentUser) return;
    await auth.currentUser.reload();
    await auth.currentUser.getIdToken(true);
    inFlightSyncRef.current = null;
    await syncUserState(auth.currentUser);
  }, [syncUserState]);

  const signOutUser = useCallback(async () => {
    await signOut(auth);
  }, []);

  const updateProfileDetails = useCallback(
    async (updates: { username: string; photoUrl: string; bio: string }) => {
      if (!firebaseUser) throw new Error('Not signed in.');
      const updated = await updateOwnUserProfile(firebaseUser.uid, updates);
      setProfile(updated);
    },
    [firebaseUser],
  );

  const reloadProfile = useCallback(async () => {
    if (!firebaseUser) return;
    inFlightSyncRef.current = null;
    await syncUserState(firebaseUser);
  }, [firebaseUser, syncUserState]);

  return (
    <AuthContext.Provider
      value={{
        firebaseUser,
        profile,
        privateInfo,
        isAdmin,
        isModerator,
        authReady,
        catalogSyncedTick,
        signInWithGoogle,
        signInWithEmail,
        signUpWithEmail,
        sendResetEmail,
        resendVerification,
        refreshUserSession,
        signOutUser,
        updateProfileDetails,
        reloadProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
