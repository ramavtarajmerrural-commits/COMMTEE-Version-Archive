import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { User } from 'firebase/auth';
import {
  signInWithGooglePopup,
  signOutFromFirebase,
  subscribeToAuthState,
  mapAuthErrorMessage,
} from '../services/authService';
import {
  usersRepository,
  FirestoreUserProfile,
} from '../repositories/firestoreRepositories';
import {
  testFirestoreConnection,
  FirestoreConnectionState,
  firebaseConfig,
} from '../lib/firebase';

const PENDING_RULES_PROFILE_NOTICE =
  'Signed in with Firebase Auth. Firestore profile setup is pending Phase D security rules deployment.';

interface AuthContextValue {
  user: User | null;
  profile: FirestoreUserProfile | null;
  authLoading: boolean;
  signingIn: boolean;
  authError: string | null;
  profileSyncNote: string | null;
  firestoreStatus: FirestoreConnectionState;
  firestoreDetail: string;
  projectId: string;
  demoPreviewAllowed: boolean;
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
  clearAuthError: () => void;
  enterDemoPreview: () => void;
  exitDemoPreview: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<FirestoreUserProfile | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [profileSyncNote, setProfileSyncNote] = useState<string | null>(null);
  const [firestoreStatus, setFirestoreStatus] = useState<FirestoreConnectionState>('checking');
  const [firestoreDetail, setFirestoreDetail] = useState('Checking Firestore connectivity...');
  const [demoPreviewAllowed, setDemoPreviewAllowed] = useState(true);
  const permissionDeniedUidRef = useRef<string | null>(null);

  // Boot-time Firestore connectivity validation
  useEffect(() => {
    let active = true;
    testFirestoreConnection().then((res) => {
      if (!active) return;
      setFirestoreStatus(res.status);
      setFirestoreDetail(res.detail);
    });
    return () => {
      active = false;
    };
  }, []);

  // Firebase Auth state observer + non-privileged Firestore user profile initialization
  useEffect(() => {
    let active = true;
    const unsubscribe = subscribeToAuthState(
      async (firebaseUser) => {
        if (!active) return;
        setUser(firebaseUser);
        setAuthError(null);

        if (firebaseUser) {
          setDemoPreviewAllowed(false);

          // Avoid retrying a profile read/write that was already denied for this signed-in user
          if (permissionDeniedUidRef.current === firebaseUser.uid) {
            setProfile(null);
            setProfileSyncNote(PENDING_RULES_PROFILE_NOTICE);
            setAuthLoading(false);
            return;
          }

          setProfileSyncNote(null);
          try {
            const result = await usersRepository.initializeProfileIfMissing(firebaseUser);
            if (!active) return;

            if (result.status === 'synced') {
              permissionDeniedUidRef.current = null;
              setProfile(result.profile);
              setProfileSyncNote('User profile synced in Firestore (role: member).');
            } else {
              permissionDeniedUidRef.current = firebaseUser.uid;
              setProfile(null);
              setProfileSyncNote(PENDING_RULES_PROFILE_NOTICE);
            }
          } catch {
            // Unexpected Firestore errors are already logged via handleFirestoreError
            if (!active) return;
            setProfile(null);
            setProfileSyncNote('Signed in with Firebase Auth. Firestore profile sync deferred due to an unexpected error.');
          }
        } else {
          permissionDeniedUidRef.current = null;
          setProfile(null);
          setProfileSyncNote(null);
        }

        if (active) {
          setAuthLoading(false);
        }
      },
      (err) => {
        if (!active) return;
        setAuthError(mapAuthErrorMessage(err));
        setAuthLoading(false);
      }
    );

    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  const signInWithGoogle = useCallback(async () => {
    setSigningIn(true);
    setAuthError(null);
    try {
      await signInWithGooglePopup();
    } catch (error) {
      setAuthError(mapAuthErrorMessage(error));
    } finally {
      setSigningIn(false);
    }
  }, []);

  const signOut = useCallback(async () => {
    setAuthError(null);
    try {
      await signOutFromFirebase();
      permissionDeniedUidRef.current = null;
      setProfile(null);
      setProfileSyncNote(null);
      setDemoPreviewAllowed(false);
    } catch (error) {
      setAuthError(mapAuthErrorMessage(error));
    }
  }, []);

  const clearAuthError = useCallback(() => setAuthError(null), []);
  const enterDemoPreview = useCallback(() => setDemoPreviewAllowed(true), []);
  const exitDemoPreview = useCallback(() => setDemoPreviewAllowed(false), []);

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        authLoading,
        signingIn,
        authError,
        profileSyncNote,
        firestoreStatus,
        firestoreDetail,
        projectId: firebaseConfig.projectId,
        demoPreviewAllowed,
        signInWithGoogle,
        signOut,
        clearAuthError,
        enterDemoPreview,
        exitDemoPreview,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
