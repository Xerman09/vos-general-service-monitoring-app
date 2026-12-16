import { Platform } from 'react-native';

import { env } from '../config/env';
import { MOCK_VOS_USERS } from '../data/mockUsers';
import {
  isTruthyFlag,
  type AuthSession,
  type AuthSource,
  type LoginResult,
  type VosUser,
} from '../types/user';
import {
  sanitizeUser,
  validateUserAccountState,
  verifyUserPassword,
} from './passwordVerify';

const REQUEST_TIMEOUT_MS = 8000;

async function fetchWithTimeout(url: string, init: RequestInit): Promise<Response> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timeout);
  }
}

/**
 * On Web, call the same-origin Expo Router API route (`/api/auth/login`)
 * to avoid browser CORS blocks against `http://vtc:8093`.
 */
async function tryWebProxyLogin(email: string, password: string): Promise<LoginResult | null> {
  try {
    const response = await fetchWithTimeout('/api/auth/login', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({ email, password }),
    });

    const data = (await response.json().catch(() => null)) as LoginResult | null;
    if (data && typeof data.ok === 'boolean') {
      return data;
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Directus lookup (`NEXT_PUBLIC_API_BASE_URL` = `http://vtc:8093/items/user`)
 * used directly on native iOS/Android where CORS does not apply.
 */
async function tryDirectusLogin(email: string, password: string): Promise<LoginResult | null> {
  const baseUrl = (env.directusBaseUrl || env.apiBaseUrl || '').replace(/\/$/, '');
  if (!baseUrl || !env.directusStaticToken) {
    return null;
  }

  try {
    const query = new URLSearchParams({
      'filter[user_email][_eq]': email,
      limit: '1',
    });

    const response = await fetchWithTimeout(`${baseUrl}/items/user?${query.toString()}`, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${env.directusStaticToken}`,
        Accept: 'application/json',
      },
    });

    if (!response.ok) {
      return null;
    }

    const payload = (await response.json()) as { data?: VosUser[] };
    const records = Array.isArray(payload?.data) ? payload.data : [];
    const user = records[0];

    if (!user) {
      return {
        ok: false,
        code: 'INVALID_CREDENTIALS',
        message: 'No VOS employee account found for this email address.',
      };
    }

    const stateError = validateUserAccountState(user);
    if (stateError) return stateError;

    if (!verifyUserPassword(user, password)) {
      return {
        ok: false,
        code: 'INVALID_CREDENTIALS',
        message: 'Incorrect password. Please verify your credentials and try again.',
        failedAttempts: (user.failed_attempts ?? 0) + 1,
      };
    }

    const session: AuthSession = {
      user: sanitizeUser(user),
      token: `vos-directus-${user.user_id}-${Date.now()}`,
      source: 'directus',
      signedInAt: new Date().toISOString(),
    };

    return {
      ok: true,
      session,
      requiresPasswordReset: isTruthyFlag(user.force_password_reset),
    };
  } catch {
    return null;
  }
}

/**
 * Authenticate against local dummy `vos_database.user` records.
 */
function authenticateDemoUser(
  email: string,
  password: string,
  source: AuthSource = 'demo-offline'
): LoginResult {
  const normalizedEmail = email.trim().toLowerCase();
  const user = MOCK_VOS_USERS.find((u) => u.user_email.toLowerCase() === normalizedEmail);

  if (!user) {
    return {
      ok: false,
      code: 'INVALID_CREDENTIALS',
      message: 'Invalid email or password. Use a VOS account or select a demo profile below.',
    };
  }

  const stateError = validateUserAccountState(user);
  if (stateError) return stateError;

  if (!verifyUserPassword(user, password)) {
    return {
      ok: false,
      code: 'INVALID_CREDENTIALS',
      message: 'Incorrect password. Please check your credentials and try again.',
      failedAttempts: (user.failed_attempts ?? 0) + 1,
    };
  }

  return {
    ok: true,
    session: {
      user: sanitizeUser(user),
      token: `vos-demo-${user.user_id}-${Date.now()}`,
      source,
      signedInAt: new Date().toISOString(),
    },
    requiresPasswordReset: isTruthyFlag(user.force_password_reset),
  };
}

export async function loginWithEmailAndPassword(
  rawEmail: string,
  password: string,
  options?: { forceDemo?: boolean }
): Promise<LoginResult> {
  const email = rawEmail.trim();

  if (!email) {
    return {
      ok: false,
      code: 'VALIDATION_ERROR',
      message: 'Enter your VOS employee email address.',
    };
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return {
      ok: false,
      code: 'VALIDATION_ERROR',
      message: 'Enter a valid email address (e.g. name@vos.local).',
    };
  }

  if (!password) {
    return {
      ok: false,
      code: 'VALIDATION_ERROR',
      message: 'Enter your account password.',
    };
  }

  if (env.authDisabled) {
    return {
      ok: true,
      session: getAuthDisabledSession(),
    };
  }

  if (options?.forceDemo) {
    await new Promise((resolve) => setTimeout(resolve, 300));
    return authenticateDemoUser(email, password, 'demo-offline');
  }

  // On Web, use the same-origin Expo Router API proxy to avoid browser CORS blocks
  if (Platform.OS === 'web') {
    const proxyResult = await tryWebProxyLogin(email, password);
    if (proxyResult) {
      if (proxyResult.ok || proxyResult.code !== 'NETWORK_ERROR') {
        return proxyResult;
      }
      const matchesDemo = MOCK_VOS_USERS.some(
        (u) => u.user_email.toLowerCase() === email.toLowerCase()
      );
      if (matchesDemo) return authenticateDemoUser(email, password, 'demo-offline');
      return proxyResult;
    }
  } else {
    // On Native (Android / iOS), call Directus (`http://vtc:8093/items/user`) directly
    const directusResult = await tryDirectusLogin(email, password);
    if (directusResult) return directusResult;
  }

  const matchesDemoEmail = MOCK_VOS_USERS.some(
    (u) => u.user_email.toLowerCase() === email.toLowerCase()
  );
  if (matchesDemoEmail) {
    return authenticateDemoUser(email, password, 'demo-offline');
  }

  return {
    ok: false,
    code: 'NETWORK_ERROR',
    message: `Could not reach VOS server (${env.apiBaseUrl}). Connect to the VTC network or use a Demo account.`,
  };
}

export function getAuthDisabledSession(): AuthSession {
  return {
    user: sanitizeUser(MOCK_VOS_USERS[0]),
    token: 'vos-auth-disabled-dev-token',
    source: 'auth-disabled',
    signedInAt: new Date().toISOString(),
  };
}
