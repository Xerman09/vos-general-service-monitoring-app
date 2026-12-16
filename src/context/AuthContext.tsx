import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

import { env } from '../config/env';
import { getAuthDisabledSession, loginWithEmailAndPassword } from '../services/authService';
import { clearSessionString, getSessionString, saveSessionString } from '../services/storage';
import type { AuthSession, LoginResult } from '../types/user';

interface AuthContextValue {
  session: AuthSession | null;
  isHydrating: boolean;
  signIn: (email: string, password: string, options?: { forceDemo?: boolean }) => Promise<LoginResult>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [isHydrating, setIsHydrating] = useState(true);

  useEffect(() => {
    let mounted = true;

    async function hydrate() {
      try {
        if (env.authDisabled) {
          if (mounted) setSession(getAuthDisabledSession());
          return;
        }
        const stored = await getSessionString();
        if (stored && mounted) {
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
    async (email: string, password: string, options?: { forceDemo?: boolean }) => {
      const result = await loginWithEmailAndPassword(email, password, options);
      if (result.ok) {
        setSession(result.session);
        await saveSessionString(JSON.stringify(result.session));
      }
      return result;
    },
    []
  );

  const signOut = useCallback(async () => {
    setSession(null);
    await clearSessionString();
  }, []);

  const value = useMemo(
    () => ({ session, isHydrating, signIn, signOut }),
    [session, isHydrating, signIn, signOut]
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
