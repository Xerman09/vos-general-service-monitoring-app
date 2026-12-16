import bcrypt from 'bcryptjs';

import { isTruthyFlag, type LoginFailure, type SafeVosUser, type VosUser } from '../types/user';

export function sanitizeUser(user: VosUser): SafeVosUser {
  const {
    user_password: _p,
    hash_password: _h,
    reset_token_hash: _r,
    iris_biometric_template: _i,
    ...safe
  } = user;
  return safe;
}

export function validateUserAccountState(user: VosUser): LoginFailure | null {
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

export function verifyUserPassword(user: VosUser, candidatePassword: string): boolean {
  if (user.hash_password && /^\$2[aby]\$/.test(user.hash_password)) {
    const normalizedHash = user.hash_password.replace(/^\$2y\$/, '$2a$');
    try {
      if (bcrypt.compareSync(candidatePassword, normalizedHash)) {
        return true;
      }
    } catch {
      // Fall through to plaintext check if hash is malformed
    }
  }

  if (user.user_password && user.user_password === candidatePassword) {
    return true;
  }

  return false;
}
