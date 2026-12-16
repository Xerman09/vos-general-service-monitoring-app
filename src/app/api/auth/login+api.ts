import {
  sanitizeUser,
  validateUserAccountState,
  verifyUserPassword,
} from '../../../services/passwordVerify';
import { isTruthyFlag, type LoginResult, type VosUser } from '../../../types/user';

const REQUEST_TIMEOUT_MS = 8000;

export async function POST(request: Request): Promise<Response> {
  try {
    const body = (await request.json().catch(() => ({}))) as {
      email?: string;
      password?: string;
    };

    const email = (body.email ?? '').trim();
    const password = body.password ?? '';

    if (!email || !password) {
      const result: LoginResult = {
        ok: false,
        code: 'VALIDATION_ERROR',
        message: 'Email and password are required.',
      };
      return Response.json(result, { status: 400 });
    }

    const directusBaseUrl = (
      process.env.NEXT_PUBLIC_API_BASE_URL ??
      process.env.DIRECTUS_BASE_URL ??
      'http://vtc:8093'
    ).replace(/\/$/, '');
    const directusToken = process.env.DIRECTUS_STATIC_TOKEN ?? '';

    const query = new URLSearchParams({
      'filter[user_email][_eq]': email,
      limit: '1',
    });

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

    let directusRes: Response;
    try {
      directusRes = await fetch(`${directusBaseUrl}/items/user?${query.toString()}`, {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${directusToken}`,
          Accept: 'application/json',
        },
        signal: controller.signal,
      });
    } finally {
      clearTimeout(timeout);
    }

    if (!directusRes.ok) {
      const result: LoginResult = {
        ok: false,
        code: 'NETWORK_ERROR',
        message: `Directus server returned HTTP ${directusRes.status}.`,
      };
      return Response.json(result, { status: 502 });
    }

    const payload = (await directusRes.json()) as { data?: VosUser[] };
    const user = Array.isArray(payload?.data) ? payload.data[0] : undefined;

    if (!user) {
      const result: LoginResult = {
        ok: false,
        code: 'INVALID_CREDENTIALS',
        message: 'No VOS employee account found for this email address.',
      };
      return Response.json(result, { status: 401 });
    }

    const stateError = validateUserAccountState(user);
    if (stateError) {
      return Response.json(stateError, { status: 403 });
    }

    if (!verifyUserPassword(user, password)) {
      const result: LoginResult = {
        ok: false,
        code: 'INVALID_CREDENTIALS',
        message: 'Incorrect password. Please verify your credentials and try again.',
        failedAttempts: (user.failed_attempts ?? 0) + 1,
      };
      return Response.json(result, { status: 401 });
    }

    const result: LoginResult = {
      ok: true,
      session: {
        user: sanitizeUser(user),
        token: `vos-directus-${user.user_id}-${Date.now()}`,
        source: 'directus',
        signedInAt: new Date().toISOString(),
      },
      requiresPasswordReset: isTruthyFlag(user.force_password_reset),
    };

    return Response.json(result, { status: 200 });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unable to reach VOS server.';
    const result: LoginResult = {
      ok: false,
      code: 'NETWORK_ERROR',
      message: `Could not reach VOS server: ${message}`,
    };
    return Response.json(result, { status: 502 });
  }
}
