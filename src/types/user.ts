/**
 * Mirrors `vos_database.user` table definition.
 */
export interface VosUser {
  user_id: number;
  applicant_id: number | null;
  company_id: number | null;
  user_email: string;
  user_password?: string | null;
  user_fname: string;
  user_mname: string | null;
  user_lname: string;
  user_maiden_name: string | null;
  suffix_name: string | null;
  nickname: string | null;
  user_contact: string;
  personal_email: string | null;
  user_province: string;
  user_city: string;
  user_brgy: string;
  user_department: number | null;
  user_sss: string | null;
  user_philhealth: string | null;
  user_tin: string | null;
  user_bp_number: string | null;
  user_position: string;
  position_id: number | null;
  employment_status_id: number | null;
  user_dateOfHire: string;
  separation_date: string | null;
  separation_cause: string | null;
  user_tags: string | null;
  user_bday: string | null;
  user_birth_place: string | null;
  gender: string | null;
  civil_status: string | null;
  nationality: string | null;
  citizenship: string | null;
  place_of_birth: string | null;
  blood_type: string | null;
  religion: string | null;
  spouse_name: string | null;
  role_id: number | null;
  user_image: string | null;
  updateAt: string | null;
  external_id: string | null;
  is_deleted: number | boolean | null;
  update_at: string | null;
  externalId: string | null;
  isDeleted: number | boolean | null;
  biometric_id: string | null;
  has_iris_registration: number | boolean;
  iris_biometric_template: string | null;
  iris_registered_at: string | null;
  rf_id: string | null;
  isAdmin: number | boolean;
  user_pagibig: string | null;
  signature: string | null;
  emergency_contact_name: string | null;
  emergency_contact_number: string | null;
  role: string;
  hash_password?: string | null;
  failed_attempts: number;
  lock_until: string | null;
  is_blocked: number | boolean;
  force_password_reset: number | boolean;
  reset_token_id: string | null;
  reset_token_hash: string | null;
  reset_token_expiry: string | null;
  otp_code: string | null;
  otp_expiry: string | null;
  otp_verified: number | boolean;
  otp_sent_at: string | null;
  otp_session_token: string | null;
  is_employee: number | boolean;
  is_department_head: number | boolean;
  is_flexible_schedule: number | boolean;
}

/**
 * Sanitized user profile kept in client session (no password/hash fields).
 */
export type SafeVosUser = Omit<
  VosUser,
  'user_password' | 'hash_password' | 'reset_token_hash' | 'iris_biometric_template'
>;

export type AuthSource = 'spring-api' | 'directus' | 'demo-offline' | 'auth-disabled';

export interface AuthSession {
  user: SafeVosUser;
  token: string;
  source: AuthSource;
  signedInAt: string;
}

export type AuthErrorCode =
  | 'INVALID_CREDENTIALS'
  | 'ACCOUNT_BLOCKED'
  | 'ACCOUNT_LOCKED'
  | 'ACCOUNT_INACTIVE'
  | 'FORCE_PASSWORD_RESET'
  | 'NETWORK_ERROR'
  | 'VALIDATION_ERROR';

export interface LoginSuccess {
  ok: true;
  session: AuthSession;
  requiresPasswordReset?: boolean;
}

export interface LoginFailure {
  ok: false;
  code: AuthErrorCode;
  message: string;
  lockUntil?: string | null;
  failedAttempts?: number;
}

export type LoginResult = LoginSuccess | LoginFailure;

export type BitFlag = number | boolean | { type?: string; data?: number[] } | null | undefined;

export function isTruthyFlag(value: BitFlag): boolean {
  if (value === 1 || value === true) return true;
  if (value && typeof value === 'object' && Array.isArray(value.data)) {
    return value.data[0] === 1;
  }
  return false;
}

export function getUserFullName(user: Pick<VosUser, 'user_fname' | 'user_mname' | 'user_lname' | 'suffix_name'>): string {
  const middleInitial = user.user_mname?.trim() ? `${user.user_mname.trim()[0]}.` : '';
  return [user.user_fname, middleInitial, user.user_lname, user.suffix_name]
    .filter((part) => Boolean(part && part.trim()))
    .join(' ');
}

export function getUserInitials(user: Pick<VosUser, 'user_fname' | 'user_lname'>): string {
  const first = user.user_fname?.trim()?.[0] ?? '';
  const last = user.user_lname?.trim()?.[0] ?? '';
  return `${first}${last}`.toUpperCase() || 'VS';
}
