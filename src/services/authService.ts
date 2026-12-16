import { Platform } from 'react-native';

import { env } from '../config/env';
import {
  isTruthyFlag,
  type AuthSession,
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
 * which authenticates server-side against `NEXT_PUBLIC_API_BASE_URL` (`http://vtc:8093`).
 */
async function loginViaWebProxy(email: string, password: string): Promise<LoginResult> {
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

    return {
      ok: false,
      code: 'NETWORK_ERROR',
      message: `Unexpected response from VOS server (HTTP ${response.status}).`,
    };
  } catch {
    return {
      ok: false,
      code: 'NETWORK_ERROR',
      message: `Could not reach VOS server (${env.apiBaseUrl}). Please check your network connection.`,
    };
  }
}

/**
 * On Native (Android / iOS), query Directus (`NEXT_PUBLIC_API_BASE_URL/items/user`)
 * directly using `DIRECTUS_STATIC_TOKEN`.
 */
async function loginViaDirectus(email: string, password: string): Promise<LoginResult> {
  const baseUrl = (env.directusBaseUrl || env.apiBaseUrl || '').replace(/\/$/, '');
  if (!baseUrl || !env.directusStaticToken) {
    return {
      ok: false,
      code: 'NETWORK_ERROR',
      message: !env.directusStaticToken
        ? 'Missing DIRECTUS_STATIC_TOKEN in app build config. Add it to GitHub Actions Secrets and rebuild.'
        : 'Missing VOS API base URL in app build config.',
    };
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
      return {
        ok: false,
        code: 'NETWORK_ERROR',
        message: `VOS server returned HTTP ${response.status}.`,
      };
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
    return {
      ok: false,
      code: 'NETWORK_ERROR',
      message: `Could not reach VOS server (${baseUrl}). Please check your network connection.`,
    };
  }
}

export async function loginWithEmailAndPassword(
  rawEmail: string,
  password: string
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
      message: 'Enter a valid email address.',
    };
  }

  if (!password) {
    return {
      ok: false,
      code: 'VALIDATION_ERROR',
      message: 'Enter your account password.',
    };
  }

  if (Platform.OS === 'web') {
    return loginViaWebProxy(email, password);
  }

  return loginViaDirectus(email, password);
}
