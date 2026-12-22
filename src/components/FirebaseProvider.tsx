import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut as firebaseSignOut, type User } from 'firebase/auth';
import { auth, googleProvider, testConnection } from '../lib/firebase';
import { clearProfileSyncCache, ensureUserProfile } from '../lib/firestore';
import type { UserAccount } from '../types/verification';
import { deriveDisplayName } from '../utils/auth';

interface FirebaseContextValue {
  firebaseUser: User | null;
  account: UserAccount | null;
  authReady: boolean;
  signInWithGoogle: () => Promise<UserAccount>;
  signOutUser: () => Promise<void>;
}

const FirebaseContext = createContext<FirebaseContextValue | null>(null);

function toUserAccount(user: User): UserAccount {
  return {
    id: user.uid,
    name: deriveDisplayName(user.displayName, user.email),
    email: user.email ?? '',
    photoUrl: user.photoURL ?? undefined,
    providerId: user.providerData?.[0]?.providerId ?? undefined,
    signedInAt: new Date().toISOString(),
  };
}

export function FirebaseProvider({ children }: { children: ReactNode }) {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [account, setAccount] = useState<UserAccount | null>(null);
  const [authReady, setAuthReady] = useState(false);

  useEffect(() => {
    void testConnection();
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setFirebaseUser(nextUser);
      setAccount(nextUser ? toUserAccount(nextUser) : null);
      setAuthReady(true);
      if (nextUser && nextUser.emailVerified) {
        void ensureUserProfile(nextUser).catch((err) => {
          console.error('Failed to synchronize user profile:', err);
        });
      }
    });
    return unsubscribe;
  }, []);

  const signInWithGoogle = async (): Promise<UserAccount> => {
    const credential = await signInWithPopup(auth, googleProvider);
    const signedInUser = credential.user;
    if (signedInUser.emailVerified) {
      await ensureUserProfile(signedInUser);
    }
    const nextAccount = toUserAccount(signedInUser);
    setFirebaseUser(signedInUser);
    setAccount(nextAccount);
    return nextAccount;
  };

  const signOutUser = async (): Promise<void> => {
    const uid = auth.currentUser?.uid;
    await firebaseSignOut(auth);
    clearProfileSyncCache(uid);
    setFirebaseUser(null);
    setAccount(null);
  };

  return (
    <FirebaseContext.Provider
      value={{
        firebaseUser,
        account,
        authReady,
        signInWithGoogle,
        signOutUser,
      }}
    >
      {children}
    </FirebaseContext.Provider>
  );
}

export function useFirebaseAuth(): FirebaseContextValue {
  const ctx = useContext(FirebaseContext);
  if (!ctx) {
    throw new Error('useFirebaseAuth must be used inside FirebaseProvider.');
  }
  return ctx;
}
