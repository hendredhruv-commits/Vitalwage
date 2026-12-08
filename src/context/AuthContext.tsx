import React, { createContext, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import type { AppUser, UserRole } from '../types/domain';
import { useCompanyData } from './CompanyDataContext';
import { auth, googleProvider } from '../services/firebase';
import {
  departmentToExpectedRole,
  fetchFirestoreUserProfile,
  fetchOrBootstrapFirestoreUser,
  recordFirebaseAuditEvent,
  roleToDepartmentLabel,
  type DepartmentPortalKey,
} from '../services/firestoreUserService';

const SESSION_KEY = 'vitalwage_demo_uid';

export type FirebaseDepartmentSignInResult =
  | { ok: true; user: AppUser }
  | { ok: false; error: string; actualRole?: UserRole };

interface AuthContextValue {
  user: AppUser | null;
  isAuthenticated: boolean;
  authSource: 'firebase' | 'demo' | null;
  authLoading: boolean;
  storageMode: 'demo' | 'firebase';
  signInWithFirebaseForDepartment: (
    department: DepartmentPortalKey
  ) => Promise<FirebaseDepartmentSignInResult>;
  loginAsDemoUser: (uid: string) => AppUser | null;
  loginWithEmailDemo: (email: string) => AppUser | null;
  logout: () => Promise<void>;
  getDefaultPortalPath: (role: UserRole) => string;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function getDefaultPortalPath(role: UserRole): string {
  if (role === 'ceo') return '/ceo';
  if (role === 'manager') return '/manager';
  return '/employee';
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const { dataset, storageMode } = useCompanyData();

  const [firebaseUser, setFirebaseUser] = useState<AppUser | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(true);
  const [demoUid, setDemoUid] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    try {
      return window.localStorage.getItem(SESSION_KEY);
    } catch {
      return null;
    }
  });

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      if (!fbUser) {
        setFirebaseUser(null);
        setAuthLoading(false);
        return;
      }

      try {
        const profile = await fetchFirestoreUserProfile(fbUser.uid);
        if (profile && profile.isActive) {
          setFirebaseUser(profile);
        } else {
          setFirebaseUser(null);
        }
      } catch (err) {
        console.error('Unable to restore Firebase user profile:', err);
        setFirebaseUser(null);
      } finally {
        setAuthLoading(false);
      }
    });

    return () => unsubscribe();
  }, []);

  const demoUser = demoUid ? dataset.users.find((u) => u.uid === demoUid) ?? null : null;
  const user = firebaseUser ?? demoUser;
  const authSource: 'firebase' | 'demo' | null = firebaseUser
    ? 'firebase'
    : demoUser
    ? 'demo'
    : null;

  const signInWithFirebaseForDepartment = async (
    department: DepartmentPortalKey
  ): Promise<FirebaseDepartmentSignInResult> => {
    const expectedRole = departmentToExpectedRole(department);

    try {
      const credential = await signInWithPopup(auth, googleProvider);
      const fbUser = credential.user;

      if (!fbUser.emailVerified) {
        await signOut(auth);
        return {
          ok: false,
          error:
            'Your email address must be verified before accessing a VITALWAGE department workspace.',
        };
      }

      const profile = await fetchOrBootstrapFirestoreUser(fbUser);

      if (!profile.isActive) {
        await signOut(auth);
        setFirebaseUser(null);
        return {
          ok: false,
          error:
            'This account is currently deactivated. Contact your VITALWAGE Admin Department for access.',
        };
      }

      // Strict role enforcement: never grant access based on the card clicked alone
      if (profile.role !== expectedRole) {
        await signOut(auth);
        setFirebaseUser(null);
        return {
          ok: false,
          actualRole: profile.role,
          error: `Access denied for ${roleToDepartmentLabel(expectedRole)}. Your verified Firestore role is "${roleToDepartmentLabel(profile.role)}". Please sign in through your assigned department.`,
        };
      }

      // Authorized role match — clear any demo session and activate Firebase session
      setDemoUid(null);
      try {
        window.localStorage.removeItem(SESSION_KEY);
      } catch {
        // Ignore storage failures
      }
      setFirebaseUser(profile);

      void recordFirebaseAuditEvent(
        profile,
        'FIREBASE_DEPARTMENT_SIGN_IN',
        `${profile.displayName} (${profile.email}) signed into ${roleToDepartmentLabel(profile.role)} via Firebase Authentication.`
      );

      return { ok: true, user: profile };
    } catch (err: unknown) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code)
          : '';

      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        return {
          ok: false,
          error: 'Sign-in window was closed before authentication completed. Please try again.',
        };
      }
      if (code === 'auth/popup-blocked') {
        return {
          ok: false,
          error:
            'Your browser blocked the authentication popup. Please allow popups for this site and try again.',
        };
      }
      if (code === 'auth/unauthorized-domain') {
        return {
          ok: false,
          error:
            'This preview domain is not yet authorized in Firebase Authentication settings.',
        };
      }

      const rawMessage = err instanceof Error ? err.message : 'Authentication failed.';
      return {
        ok: false,
        error: rawMessage.startsWith('{')
          ? 'Firestore security rules blocked profile verification. Please verify your assigned role with an administrator.'
          : rawMessage,
      };
    }
  };

  const loginAsDemoUser = (uid: string): AppUser | null => {
    const found = dataset.users.find((u) => u.uid === uid) ?? null;
    if (!found) return null;
    if (auth.currentUser) {
      void signOut(auth);
      setFirebaseUser(null);
    }
    setDemoUid(found.uid);
    try {
      window.localStorage.setItem(SESSION_KEY, found.uid);
    } catch {
      // Ignore storage failures
    }
    return found;
  };

  const loginWithEmailDemo = (email: string): AppUser | null => {
    const normalized = email.trim().toLowerCase();
    const found = dataset.users.find((u) => u.email.toLowerCase() === normalized) ?? null;
    if (!found) return null;
    return loginAsDemoUser(found.uid);
  };

  const logout = async () => {
    if (auth.currentUser) {
      try {
        await signOut(auth);
      } catch (err) {
        console.error('Firebase signOut error:', err);
      }
    }
    setFirebaseUser(null);
    setDemoUid(null);
    try {
      window.localStorage.removeItem(SESSION_KEY);
    } catch {
      // Ignore storage failures
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: Boolean(user),
        authSource,
        authLoading,
        storageMode: authSource === 'firebase' ? 'firebase' : storageMode,
        signInWithFirebaseForDepartment,
        loginAsDemoUser,
        loginWithEmailDemo,
        logout,
        getDefaultPortalPath,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return ctx;
}
