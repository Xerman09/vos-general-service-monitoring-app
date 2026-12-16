import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

import { loginWithEmailAndPassword } from '../services/authService';
import {
  authenticateWithBiometrics,
  clearBiometricEnrollment,
  getBiometricCapability,
  loadBiometricEnrollment,
  saveBiometricEnrollment,
  type BiometricCapability,
} from '../services/biometricService';
import { clearSessionString, getSessionString, saveSessionString } from '../services/storage';
import type { AuthSession, LoginResult, SafeVosUser } from '../types/user';

interface PendingBiometricOffer {
  email: string;
  password: string;
  user: SafeVosUser;
}

interface AuthContextValue {
  session: AuthSession | null;
  isHydrating: boolean;
  biometricCapability: BiometricCapability;
  biometricEnrolledEmail: string | null;
  pendingBiometricOffer: PendingBiometricOffer | null;
  signIn: (email: string, password: string) => Promise<LoginResult>;
  signInWithBiometrics: () => Promise<LoginResult>;
  acceptBiometricEnrollment: () => Promise<boolean>;
  dismissBiometricOffer: () => void;
  disableBiometricLogin: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [isHydrating, setIsHydrating] = useState(true);
  const [biometricCapability, setBiometricCapability] = useState<BiometricCapability>({
    available: false,
    label: 'Biometrics',
  });
  const [biometricEnrolledEmail, setBiometricEnrolledEmail] = useState<string | null>(null);
  const [pendingBiometricOffer, setPendingBiometricOffer] =
    useState<PendingBiometricOffer | null>(null);

  useEffect(() => {
    let mounted = true;

    async function hydrate() {
      try {
        const [stored, cap, enrolled] = await Promise.all([
          getSessionString(),
          getBiometricCapability(),
          loadBiometricEnrollment(),
        ]);

        if (!mounted) return;
        setBiometricCapability(cap);
        setBiometricEnrolledEmail(enrolled?.email ?? null);

        if (stored) {
          const parsed = JSON.parse(stored) as AuthSession;
          if (parsed?.user?.user_id && parsed?.token) {
            setSession(parsed);
          }
        }
      } catch {
        await clearSessionString();
      } finally {
        if (mounted) setIsHydrating(false);
      }
    }

    hydrate();
    return () => {
      mounted = false;
    };
  }, []);

  const signIn = useCallback(
    async (email: string, password: string): Promise<LoginResult> => {
      const result = await loginWithEmailAndPassword(email, password);
      if (result.ok) {
        setSession(result.session);
        await saveSessionString(JSON.stringify(result.session));

        // After confirming a successful password login, offer biometric enrollment if supported
        const cap = await getBiometricCapability();
        setBiometricCapability(cap);
        if (cap.available) {
          const existing = await loadBiometricEnrollment();
          const normalizedEmail = email.trim().toLowerCase();
          if (existing && existing.email.toLowerCase() === normalizedEmail) {
            // Silently refresh stored password/profile for already-enrolled user
            await saveBiometricEnrollment({
              email: email.trim(),
              password,
              user: result.session.user,
              enrolledAt: existing.enrolledAt,
            });
            setBiometricEnrolledEmail(email.trim());
          } else {
            setPendingBiometricOffer({
              email: email.trim(),
              password,
              user: result.session.user,
            });
          }
        }
      }
      return result;
    },
    []
  );

  const acceptBiometricEnrollment = useCallback(async (): Promise<boolean> => {
    if (!pendingBiometricOffer) return false;
    const verified = await authenticateWithBiometrics(biometricCapability.label);
    if (!verified) return false;

    await saveBiometricEnrollment({
      email: pendingBiometricOffer.email,
      password: pendingBiometricOffer.password,
      user: pendingBiometricOffer.user,
      enrolledAt: new Date().toISOString(),
    });
    setBiometricEnrolledEmail(pendingBiometricOffer.email);
    setPendingBiometricOffer(null);
    return true;
  }, [pendingBiometricOffer, biometricCapability.label]);

  const dismissBiometricOffer = useCallback(() => {
    setPendingBiometricOffer(null);
  }, []);

  const disableBiometricLogin = useCallback(async () => {
    await clearBiometricEnrollment();
    setBiometricEnrolledEmail(null);
  }, []);

  const signInWithBiometrics = useCallback(async (): Promise<LoginResult> => {
    const enrolled = await loadBiometricEnrollment();
    if (!enrolled) {
      return {
        ok: false,
        code: 'VALIDATION_ERROR',
        message: 'Biometric login is not set up. Sign in with your password first.',
      };
    }

    const verified = await authenticateWithBiometrics(biometricCapability.label);
    if (!verified) {
      return {
        ok: false,
        code: 'VALIDATION_ERROR',
        message: 'Biometric authentication was cancelled or failed.',
      };
    }

    // Try live server verification first (checks is_blocked / is_deleted / password)
    const remoteResult = await loginWithEmailAndPassword(enrolled.email, enrolled.password);
    if (remoteResult.ok) {
      setSession(remoteResult.session);
      await saveSessionString(JSON.stringify(remoteResult.session));
      return remoteResult;
    }

    // If explicitly blocked/inactive/wrong password on server, respect server denial
    if (remoteResult.code !== 'NETWORK_ERROR') {
      return remoteResult;
    }

    // Offline-first fallback: restore verified local biometric session when server is unreachable
    const offlineSession: AuthSession = {
      user: enrolled.user,
      token: `vos-biometric-offline-${enrolled.user.user_id}-${Date.now()}`,
      source: 'directus',
      signedInAt: new Date().toISOString(),
    };
    setSession(offlineSession);
    await saveSessionString(JSON.stringify(offlineSession));
    return { ok: true, session: offlineSession };
  }, [biometricCapability.label]);

  const signOut = useCallback(async () => {
    setSession(null);
    setPendingBiometricOffer(null);
    await clearSessionString();
  }, []);

  const value = useMemo(
    () => ({
      session,
      isHydrating,
      biometricCapability,
      biometricEnrolledEmail,
      pendingBiometricOffer,
      signIn,
      signInWithBiometrics,
      acceptBiometricEnrollment,
      dismissBiometricOffer,
      disableBiometricLogin,
      signOut,
    }),
    [
      session,
      isHydrating,
      biometricCapability,
      biometricEnrolledEmail,
      pendingBiometricOffer,
      signIn,
      signInWithBiometrics,
      acceptBiometricEnrollment,
      dismissBiometricOffer,
      disableBiometricLogin,
      signOut,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
