import { env } from '../config/env';
import { MOCK_VOS_USERS } from '../data/mockUsers';
import {
  isTruthyFlag,
  type AuthSession,
  type AuthSource,
  type LoginFailure,
  type LoginResult,
  type SafeVosUser,
  type VosUser,
} from '../types/user';

const REQUEST_TIMEOUT_MS = 4500;

function sanitizeUser(user: VosUser): SafeVosUser {
  const {
    user_password: _p,
    hash_password: _h,
    reset_token_hash: _r,
    iris_biometric_template: _i,
    ...safe
  } = user;
  return safe;
}

function validateUserAccountState(user: VosUser): LoginFailure | null {
  if (isTruthyFlag(user.is_deleted) || isTruthyFlag(user.isDeleted)) {
    return {
      ok: false,
      code: 'ACCOUNT_INACTIVE',
      message: 'This employee account has been deactivated. Contact HR or IT Support.',
    };
  }

  if (user.separation_date) {
    return {
      ok: false,
      code: 'ACCOUNT_INACTIVE',
      message: `Employment record shows separation effective ${user.separation_date}. Access is disabled.`,
    };
  }

  if (isTruthyFlag(user.is_blocked)) {
    return {
      ok: false,
      code: 'ACCOUNT_BLOCKED',
      message: 'This account is currently blocked due to security policy. Contact your administrator.',
    };
  }

  if (user.lock_until) {
    const lockTime = new Date(user.lock_until).getTime();
    if (!Number.isNaN(lockTime) && lockTime > Date.now()) {
      const minutesLeft = Math.max(1, Math.ceil((lockTime - Date.now()) / 60000));
      return {
        ok: false,
        code: 'ACCOUNT_LOCKED',
        message: `Account temporarily locked after repeated failed attempts. Try again in ${minutesLeft} min.`,
        lockUntil: user.lock_until,
        failedAttempts: user.failed_attempts,
      };
    }
  }

  return null;
}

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
 * Attempt authentication against the configured Spring/Java API (`SPRING_API_BASE_URL` / `NEXT_PUBLIC_API_BASE_URL`).
 */
async function trySpringApiLogin(email: string, password: string): Promise<LoginResult | null> {
  const baseUrls = Array.from(new Set([env.apiBaseUrl, env.springApiBaseUrl].filter(Boolean)));

  for (const baseUrl of baseUrls) {
    try {
      const response = await fetchWithTimeout(`${baseUrl.replace(/\/$/, '')}/api/auth/login`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          user_email: email,
          email,
          user_password: password,
          password,
        }),
      });

      if (response.status === 401 || response.status === 403) {
        const body = await response.json().catch(() => null);
        return {
          ok: false,
          code: 'INVALID_CREDENTIALS',
          message: body?.message ?? 'Invalid email address or password.',
        };
      }

      if (!response.ok) {
        continue;
      }

      const payload = await response.json();
      const rawUser: VosUser | undefined = payload?.user ?? payload?.data?.user ?? (payload?.user_id ? payload : undefined);
      if (!rawUser) {
        continue;
      }

      const stateError = validateUserAccountState(rawUser);
      if (stateError) return stateError;

      const session: AuthSession = {
        user: sanitizeUser(rawUser),
        token: payload?.token ?? payload?.accessToken ?? `vos-api-${rawUser.user_id}-${Date.now()}`,
        source: 'spring-api',
        signedInAt: new Date().toISOString(),
      };

      return {
        ok: true,
        session,
        requiresPasswordReset: isTruthyFlag(rawUser.force_password_reset),
      };
    } catch {
      // Server unreachable or endpoint mismatch — fall through to Directus / Demo.
    }
  }

  return null;
}

/**
 * Attempt lookup against Directus (`DIRECTUS_BASE_URL/items/user`) using `DIRECTUS_STATIC_TOKEN`.
 */
async function tryDirectusLogin(email: string, password: string): Promise<LoginResult | null> {
  if (!env.directusBaseUrl || !env.directusStaticToken) {
    return null;
  }

  try {
    const query = new URLSearchParams({
      'filter[user_email][_eq]': email,
      limit: '1',
    });

    const response = await fetchWithTimeout(
      `${env.directusBaseUrl.replace(/\/$/, '')}/items/user?${query.toString()}`,
      {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${env.directusStaticToken}`,
          Accept: 'application/json',
        },
      }
    );

    if (!response.ok) {
      return null;
    }

    const payload = await response.json();
    const records: VosUser[] = Array.isArray(payload?.data) ? payload.data : [];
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

    // Validate password against `user_password` (plaintext/legacy) when Directus is queried directly.
    const storedPassword = user.user_password ?? '';
    if (!storedPassword || storedPassword !== password) {
      return {
        ok: false,
        code: 'INVALID_CREDENTIALS',
        message: 'Incorrect password. Please verify your credentials and try again.',
        failedAttempts: (user.failed_attempts ?? 0) + 1,
      };
    }

    const session: AuthSession = {
      user: sanitizeUser(user),
      token: env.directusStaticToken,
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
function authenticateDemoUser(email: string, password: string, source: AuthSource = 'demo-offline'): LoginResult {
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

  if (user.user_password !== password) {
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
    const defaultUser = MOCK_VOS_USERS[0];
    return {
      ok: true,
      session: {
        user: sanitizeUser(defaultUser),
        token: 'vos-auth-disabled-dev-token',
        source: 'auth-disabled',
        signedInAt: new Date().toISOString(),
      },
    };
  }

  if (options?.forceDemo) {
    await new Promise((resolve) => setTimeout(resolve, 350));
    return authenticateDemoUser(email, password, 'demo-offline');
  }

  // 1. Try Spring / Ace Solar Java API
  const springResult = await trySpringApiLogin(email, password);
  if (springResult) return springResult;

  // 2. Try Directus `items/user`
  const directusResult = await tryDirectusLogin(email, password);
  if (directusResult) return directusResult;

  // 3. If VTC servers are unreachable (off-network dev), allow local dummy accounts seamlessly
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
