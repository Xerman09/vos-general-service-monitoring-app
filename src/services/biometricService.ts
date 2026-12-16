import { Platform } from 'react-native';
import * as LocalAuthentication from 'expo-local-authentication';
import * as SecureStore from 'expo-secure-store';

import type { SafeVosUser } from '../types/user';

const BIOMETRIC_CRED_KEY = 'vos_biometric_enrolled_v1';

export interface BiometricEnrolledRecord {
  email: string;
  password: string;
  user: SafeVosUser;
  enrolledAt: string;
}

export interface BiometricCapability {
  available: boolean;
  label: string; // 'Face ID' | 'Fingerprint' | 'Biometrics'
}

export async function getBiometricCapability(): Promise<BiometricCapability> {
  if (Platform.OS === 'web') {
    return { available: false, label: 'Biometrics' };
  }

  try {
    const hasHardware = await LocalAuthentication.hasHardwareAsync();
    if (!hasHardware) return { available: false, label: 'Biometrics' };

    const isEnrolled = await LocalAuthentication.isEnrolledAsync();
    if (!isEnrolled) return { available: false, label: 'Biometrics' };

    const types = await LocalAuthentication.supportedAuthenticationTypesAsync();
    let label = 'Biometrics';
    if (types.includes(LocalAuthentication.AuthenticationType.FACIAL_RECOGNITION)) {
      label = Platform.OS === 'ios' ? 'Face ID' : 'Face Unlock';
    } else if (types.includes(LocalAuthentication.AuthenticationType.FINGERPRINT)) {
      label = 'Fingerprint';
    }

    return { available: true, label };
  } catch {
    return { available: false, label: 'Biometrics' };
  }
}

export async function loadBiometricEnrollment(): Promise<BiometricEnrolledRecord | null> {
  if (Platform.OS === 'web') return null;
  try {
    const raw = await SecureStore.getItemAsync(BIOMETRIC_CRED_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as BiometricEnrolledRecord;
    if (parsed?.email && parsed?.password && parsed?.user?.user_id) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export async function saveBiometricEnrollment(record: BiometricEnrolledRecord): Promise<void> {
  if (Platform.OS === 'web') return;
  await SecureStore.setItemAsync(BIOMETRIC_CRED_KEY, JSON.stringify(record));
}

export async function clearBiometricEnrollment(): Promise<void> {
  if (Platform.OS === 'web') return;
  await SecureStore.deleteItemAsync(BIOMETRIC_CRED_KEY).catch(() => {});
}

export async function authenticateWithBiometrics(promptLabel: string): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  try {
    const result = await LocalAuthentication.authenticateAsync({
      promptMessage: `Sign in with ${promptLabel}`,
      cancelLabel: 'Use Password',
      disableDeviceFallback: false,
    });
    return result.success;
  } catch {
    return false;
  }
}
