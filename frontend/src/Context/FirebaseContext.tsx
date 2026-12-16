/* eslint-disable react-refresh/only-export-components */
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { onAuthStateChanged, type User } from "firebase/auth";
import { auth } from "../lib/firebase";
import {
  checkIsFirebaseAdmin,
  clearFirestoreSessionCaches,
  ensureUserProfile,
} from "../lib/firestoreService";

interface FirebaseContextValue {
  firebaseUser: User | null;
  firebaseAuthReady: boolean;
  isFirebaseAdmin: boolean;
}

const FirebaseContext = createContext<FirebaseContextValue>({
  firebaseUser: null,
  firebaseAuthReady: false,
  isFirebaseAdmin: false,
});

export function FirebaseProvider({ children }: { children: ReactNode }) {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [firebaseAuthReady, setFirebaseAuthReady] = useState(false);
  const [isFirebaseAdmin, setIsFirebaseAdmin] = useState(false);

  useEffect(() => {
    let active = true;
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (!active) return;
      setFirebaseUser(user);

      if (!user) {
        clearFirestoreSessionCaches();
        setIsFirebaseAdmin(false);
        setFirebaseAuthReady(true);
        return;
      }

      if (user.emailVerified) {
        try {
          await ensureUserProfile(user);
        } catch {
          // Non-fatal: structured error already logged by handleFirestoreError
        }
        try {
          const adminFlag = await checkIsFirebaseAdmin(user);
          if (active) setIsFirebaseAdmin(adminFlag);
        } catch {
          if (active) setIsFirebaseAdmin(false);
        }
      } else {
        setIsFirebaseAdmin(false);
      }

      if (active) {
        setFirebaseAuthReady(true);
      }
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  return (
    <FirebaseContext.Provider value={{ firebaseUser, firebaseAuthReady, isFirebaseAdmin }}>
      {children}
    </FirebaseContext.Provider>
  );
}

export function useFirebase(): FirebaseContextValue {
  return useContext(FirebaseContext);
}
