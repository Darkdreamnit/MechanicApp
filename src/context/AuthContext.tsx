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
  fetchMyModeratorPermissions,
  seedStarterCatalogIfNeeded,
  updateOwnUserProfile,
} from '../services/firestoreService';
import { recordSignupCompleted } from '../services/signupEventsService';
import {
  type AccountType,
  DEFAULT_MODERATOR_PERMISSIONS,
  type ModeratorPermissions,
  type UserPrivateInfo,
  type UserPublicProfile,
} from '../types/repair';

export interface SignupProfilePrefs {
  accountType: AccountType;
  certification: string;
}

interface AuthContextValue {
  firebaseUser: User | null;
  profile: UserPublicProfile | null;
  privateInfo: UserPrivateInfo | null;
  isAdmin: boolean;
  isModerator: boolean;
  moderatorPermissions: ModeratorPermissions;
  authReady: boolean;
  catalogSyncedTick: number;
  justSignedUp: boolean;
  dismissWelcomeTour: () => void;
  signInWithGoogle: (prefs?: SignupProfilePrefs) => Promise<void>;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  signUpWithEmail: (
    email: string,
    password: string,
    username: string,
    prefs?: SignupProfilePrefs,
  ) => Promise<void>;
  sendResetEmail: (email: string) => Promise<void>;
  resendVerification: () => Promise<void>;
  refreshUserSession: () => Promise<void>;
  signOutUser: () => Promise<void>;
  updateProfileDetails: (updates: {
    username: string;
    photoUrl: string;
    bio: string;
    accountType: AccountType;
    certification: string;
    dmPrivacy?: 'everyone' | 'verified_only' | 'off';
    contactLinks?: {
      youtube?: string;
      instagram?: string;
      website?: string;
      forumHandle?: string;
    };
    localHelpEnabled?: boolean;
    localRegion?: string;
  }) => Promise<void>;
  reloadProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserPublicProfile | null>(null);
  const [privateInfo, setPrivateInfo] = useState<UserPrivateInfo | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [isModerator, setIsModerator] = useState(false);
  const [moderatorPermissions, setModeratorPermissions] = useState<ModeratorPermissions>(
    DEFAULT_MODERATOR_PERMISSIONS,
  );
  const [authReady, setAuthReady] = useState(false);
  const [catalogSyncedTick, setCatalogSyncedTick] = useState(0);
  const [justSignedUp, setJustSignedUp] = useState(false);

  const inFlightSyncRef = useRef<{ uid: string; promise: Promise<void> } | null>(null);
  const pendingSignupPrefsRef = useRef<{
    username?: string;
    accountType?: AccountType;
    certification?: string;
    method?: 'email' | 'google';
  } | undefined>(undefined);

  const syncUserState = useCallback(async (user: User | null) => {
    if (!user) {
      inFlightSyncRef.current = null;
      setFirebaseUser(null);
      setProfile(null);
      setPrivateInfo(null);
      setIsAdmin(false);
      setIsModerator(false);
      setModeratorPermissions(DEFAULT_MODERATOR_PERMISSIONS);
      setJustSignedUp(false);
      setAuthReady(true);
      return;
    }

    if (inFlightSyncRef.current && inFlightSyncRef.current.uid === user.uid) {
      return inFlightSyncRef.current.promise;
    }

    const syncPromise = (async () => {
      setFirebaseUser(user);
      try {
        const [{ publicProfile, privateInfo: priv, isNewUser }, adminStatus, modStatus] =
          await Promise.all([
            ensureUserProfile(user, pendingSignupPrefsRef.current),
            checkIsAdmin(user),
            checkIsModerator(user),
          ]);
        const effectiveMod = modStatus && !publicProfile.isSuspended;
        const modPerms = adminStatus
          ? { ...DEFAULT_MODERATOR_PERMISSIONS }
          : effectiveMod
            ? await fetchMyModeratorPermissions(user.uid)
            : { ...DEFAULT_MODERATOR_PERMISSIONS };
        const pendingPrefsSnapshot = pendingSignupPrefsRef.current;
        pendingSignupPrefsRef.current = undefined;
        setProfile(publicProfile);
        setPrivateInfo(priv);
        setIsAdmin(adminStatus);
        setIsModerator(effectiveMod);
        setModeratorPermissions(modPerms);
        if (isNewUser) {
          const providerId = user.providerData?.[0]?.providerId || '';
          const inferredMethod =
            pendingPrefsSnapshot?.method ||
            (providerId === 'google.com'
              ? 'google'
              : providerId === 'password'
                ? 'email'
                : 'unknown');
          void recordSignupCompleted({
            userId: user.uid,
            displayName: publicProfile.username,
            method: inferredMethod,
            accountType: publicProfile.accountType,
            hasCertification: Boolean(publicProfile.certification),
          });
          try {
            const seenUser = window.localStorage.getItem(`torquebay_tour_seen_${user.uid}`);
            const seenGuest = window.localStorage.getItem('torquebay_guest_tour_seen_v1');
            if (!seenUser && (!seenGuest || !user.emailVerified)) {
              setJustSignedUp(true);
            }
          } catch {
            setJustSignedUp(true);
          }
        }
        if (adminStatus) {
          const seededNow = await seedStarterCatalogIfNeeded(user.uid);
          if (seededNow) {
            const refreshed = await ensureUserProfile(user);
            setProfile(refreshed.publicProfile);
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

  const signInWithGoogle = useCallback(
    async (prefs?: SignupProfilePrefs) => {
      pendingSignupPrefsRef.current = {
        accountType: prefs?.accountType,
        certification: prefs?.certification,
        method: 'google',
      };
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });
      const cred = await signInWithPopup(auth, provider);
      await syncUserState(cred.user);
    },
    [syncUserState],
  );

  const signInWithEmail = useCallback(
    async (email: string, password: string) => {
      const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
      await syncUserState(cred.user);
    },
    [syncUserState],
  );

  const signUpWithEmail = useCallback(
    async (email: string, password: string, username: string, prefs?: SignupProfilePrefs) => {
      const cleanName = username.trim();
      pendingSignupPrefsRef.current = {
        username: cleanName,
        accountType: prefs?.accountType ?? 'DIYer',
        certification: prefs?.certification ?? '',
        method: 'email',
      };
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
    async (updates: {
      username: string;
      photoUrl: string;
      bio: string;
      accountType: AccountType;
      certification: string;
      dmPrivacy?: 'everyone' | 'verified_only' | 'off';
      contactLinks?: {
        youtube?: string;
        instagram?: string;
        website?: string;
        forumHandle?: string;
      };
      localHelpEnabled?: boolean;
      localRegion?: string;
    }) => {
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

  const dismissWelcomeTour = useCallback(() => {
    setJustSignedUp(false);
    try {
      window.localStorage.setItem('torquebay_guest_tour_seen_v1', '1');
      if (firebaseUser) {
        window.localStorage.setItem(`torquebay_tour_seen_${firebaseUser.uid}`, '1');
      }
    } catch {
      // Ignore storage errors
    }
  }, [firebaseUser]);

  return (
    <AuthContext.Provider
      value={{
        firebaseUser,
        profile,
        privateInfo,
        isAdmin,
        isModerator,
        moderatorPermissions,
        authReady,
        catalogSyncedTick,
        justSignedUp,
        dismissWelcomeTour,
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
