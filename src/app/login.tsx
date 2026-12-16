import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import {
  AlertCircle,
  ArrowRight,
  Ban,
  CloudOff,
  Eye,
  EyeOff,
  Fingerprint,
  KeyRound,
  Lock,
  Mail,
  ShieldAlert,
  UserX,
  type LucideIcon,
} from 'lucide-react-native';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaView } from 'react-native-safe-area-context';

import { VosLogo } from '../components/VosLogo';
import { env } from '../config/env';
import { useAuth } from '../context/AuthContext';
import { colors, radius, spacing } from '../theme/tokens';
import type { AuthErrorCode } from '../types/user';

function getErrorMeta(code: AuthErrorCode): {
  Icon: LucideIcon;
  title: string;
  tone: 'danger' | 'warning';
} {
  switch (code) {
    case 'ACCOUNT_BLOCKED':
      return { Icon: Ban, title: 'Account Blocked', tone: 'danger' };
    case 'ACCOUNT_LOCKED':
      return { Icon: Lock, title: 'Temporarily Locked', tone: 'warning' };
    case 'ACCOUNT_INACTIVE':
      return { Icon: UserX, title: 'Account Inactive', tone: 'danger' };
    case 'NETWORK_ERROR':
      return { Icon: CloudOff, title: 'Server Unreachable', tone: 'warning' };
    case 'VALIDATION_ERROR':
      return { Icon: AlertCircle, title: 'Check Input', tone: 'warning' };
    default:
      return { Icon: ShieldAlert, title: 'Sign-in Failed', tone: 'danger' };
  }
}

export default function LoginScreen() {
  const {
    session,
    signIn,
    signInWithBiometrics,
    biometricCapability,
    biometricEnrolledEmail,
  } = useAuth();
  const passwordInputRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const { width } = useWindowDimensions();
  const isWideWeb = Platform.OS === 'web' && width > 560;

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [focusedField, setFocusedField] = useState<'email' | 'password' | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [errorState, setErrorState] = useState<{ code: AuthErrorCode; message: string } | null>(null);

  useEffect(() => {
    if (session) {
      router.replace('/');
    }
  }, [session]);

  async function handleSubmit() {
    if (submitting) return;
    setErrorState(null);
    setSubmitting(true);
    try {
      const result = await signIn(email, password);
      if (!result.ok) {
        setErrorState({ code: result.code, message: result.message });
        return;
      }
      router.replace('/');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleBiometricLogin() {
    if (submitting) return;
    setErrorState(null);
    setSubmitting(true);
    try {
      const result = await signInWithBiometrics();
      if (!result.ok) {
        setErrorState({ code: result.code, message: result.message });
        return;
      }
      router.replace('/');
    } finally {
      setSubmitting(false);
    }
  }

  const hostLabel = env.apiBaseUrl.replace(/^https?:\/\//, '');
  const errorMeta = errorState ? getErrorMeta(errorState.code) : null;

  return (
    <View style={[styles.outerBackdrop, isWideWeb && styles.outerBackdropWide]}>
      <SafeAreaView
        style={[styles.shell, isWideWeb && styles.shellMobileFrame]}
        edges={['top', 'bottom']}
      >
        <StatusBar style="light" />
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <ScrollView
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {/* Top Status Strip */}
            <View style={styles.topStrip}>
              <View style={styles.envIndicator}>
                <View style={styles.statusDot} />
                <Text style={styles.envStripText}>{hostLabel.toUpperCase()}</Text>
              </View>
              <Text style={styles.topMeta}>VOS · FIELD OPS</Text>
            </View>

            {/* Brand + Editorial Heading */}
            <View style={styles.mainBlock}>
              <View style={styles.brandHeader}>
                <VosLogo size={48} variant="lockup" tone="dark" />
              </View>

              <View style={styles.headingBlock}>
                <Text style={styles.heading}>Sign in</Text>
                <Text style={styles.subheading}>
                  Enter your VOS employee credentials to continue.
                </Text>
              </View>

              {/* Layered Midnight Navy Form Card */}
              <View style={styles.formCard}>
                <View style={styles.fieldGroup}>
                  <Text style={styles.fieldLabel}>EMPLOYEE EMAIL</Text>
                  <View
                    style={[
                      styles.inputWrapper,
                      focusedField === 'email' && styles.inputWrapperFocused,
                    ]}
                  >
                    <Mail
                      size={17}
                      color={focusedField === 'email' ? colors.borderFocus : colors.inkMuted}
                      strokeWidth={2}
                      style={styles.inputIcon}
                    />
                    <TextInput
                      style={styles.input}
                      value={email}
                      onChangeText={(text) => {
                        setEmail(text);
                        if (errorState) setErrorState(null);
                      }}
                      placeholder="name@company.com"
                      placeholderTextColor={colors.inkMuted}
                      autoCapitalize="none"
                      autoCorrect={false}
                      keyboardType="email-address"
                      textContentType="emailAddress"
                      returnKeyType="next"
                      onFocus={() => setFocusedField('email')}
                      onBlur={() => setFocusedField(null)}
                      onSubmitEditing={() => passwordInputRef.current?.focus()}
                      editable={!submitting}
                    />
                  </View>
                </View>

                <View style={styles.fieldGroup}>
                  <Text style={styles.fieldLabel}>PASSWORD</Text>
                  <View
                    style={[
                      styles.inputWrapper,
                      focusedField === 'password' && styles.inputWrapperFocused,
                    ]}
                  >
                    <KeyRound
                      size={17}
                      color={focusedField === 'password' ? colors.borderFocus : colors.inkMuted}
                      strokeWidth={2}
                      style={styles.inputIcon}
                    />
                    <TextInput
                      ref={passwordInputRef}
                      style={styles.input}
                      value={password}
                      onChangeText={(text) => {
                        setPassword(text);
                        if (errorState) setErrorState(null);
                      }}
                      placeholder="Enter password"
                      placeholderTextColor={colors.inkMuted}
                      secureTextEntry={!showPassword}
                      autoCapitalize="none"
                      autoCorrect={false}
                      textContentType="password"
                      returnKeyType="done"
                      onFocus={() => setFocusedField('password')}
                      onBlur={() => setFocusedField(null)}
                      onSubmitEditing={handleSubmit}
                      editable={!submitting}
                    />
                    <Pressable
                      onPress={() => setShowPassword((prev) => !prev)}
                      hitSlop={10}
                      style={styles.eyeButton}
                      accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
                    >
                      {showPassword ? (
                        <EyeOff size={18} color={colors.inkSecondary} strokeWidth={2} />
                      ) : (
                        <Eye size={18} color={colors.inkSecondary} strokeWidth={2} />
                      )}
                    </Pressable>
                  </View>
                </View>

                {errorState && errorMeta && (
                  <View
                    style={[
                      styles.errorBanner,
                      errorMeta.tone === 'warning' ? styles.errorBannerWarning : styles.errorBannerDanger,
                    ]}
                    accessibilityRole="alert"
                  >
                    <errorMeta.Icon
                      size={17}
                      color={errorMeta.tone === 'warning' ? colors.accent : colors.danger}
                      strokeWidth={2}
                      style={styles.errorIcon}
                    />
                    <View style={styles.errorTextWrap}>
                      <Text
                        style={[
                          styles.errorTitle,
                          { color: errorMeta.tone === 'warning' ? colors.accent : colors.danger },
                        ]}
                      >
                        {errorMeta.title}
                      </Text>
                      <Text style={styles.errorMessage}>{errorState.message}</Text>
                    </View>
                  </View>
                )}

                <Pressable
                  onPress={handleSubmit}
                  disabled={submitting}
                  style={({ pressed }) => [
                    styles.submitButton,
                    pressed && !submitting && styles.submitButtonPressed,
                    submitting && styles.submitButtonDisabled,
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel="Sign in"
                >
                  {submitting ? (
                    <ActivityIndicator size="small" color={colors.inkOnBrand} />
                  ) : (
                    <>
                      <Text style={styles.submitButtonText}>Sign in</Text>
                      <ArrowRight size={17} color={colors.inkOnBrand} strokeWidth={2.2} />
                    </>
                  )}
                </Pressable>

                {biometricCapability.available && biometricEnrolledEmail && (
                  <Pressable
                    onPress={handleBiometricLogin}
                    disabled={submitting}
                    style={({ pressed }) => [
                      styles.biometricBtn,
                      pressed && !submitting && styles.biometricBtnPressed,
                    ]}
                    accessibilityRole="button"
                    accessibilityLabel={`Sign in with ${biometricCapability.label}`}
                  >
                    <Fingerprint size={18} color={colors.accent} strokeWidth={2} />
                    <Text style={styles.biometricBtnText}>
                      Sign in with {biometricCapability.label}
                    </Text>
                  </Pressable>
                )}
              </View>
            </View>

            <View style={styles.footer}>
              <Text style={styles.footerText}>VOS Employee Directory · {hostLabel}</Text>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  outerBackdrop: {
    flex: 1,
    backgroundColor: colors.ground,
  },
  outerBackdropWide: {
    backgroundColor: colors.backdrop,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
  },
  shell: {
    flex: 1,
    width: '100%',
    backgroundColor: colors.ground,
  },
  shellMobileFrame: {
    maxWidth: 440,
    maxHeight: 900,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    overflow: 'hidden',
  },
  flex: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.lg,
    paddingBottom: spacing.xl,
    justifyContent: 'space-between',
  },
  topStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  envIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  statusDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: colors.accent,
  },
  envStripText: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.9,
    color: colors.inkSecondary,
    fontVariant: ['tabular-nums'],
  },
  topMeta: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1.2,
    color: colors.inkMuted,
  },
  mainBlock: {
    paddingVertical: spacing.xl,
  },
  brandHeader: {
    marginBottom: spacing.xxl,
  },
  headingBlock: {
    gap: 6,
    marginBottom: spacing.xl,
  },
  heading: {
    fontSize: 30,
    fontWeight: '800',
    letterSpacing: -0.8,
    color: colors.ink,
  },
  subheading: {
    fontSize: 14,
    lineHeight: 21,
    color: colors.inkSecondary,
  },
  formCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.xl,
    gap: spacing.lg,
  },
  fieldGroup: {
    gap: 8,
  },
  fieldLabel: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1.2,
    color: colors.inkSecondary,
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 48,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceInput,
    paddingHorizontal: 14,
  },
  inputWrapperFocused: {
    borderColor: colors.borderFocus,
    backgroundColor: '#0A1B33',
  },
  inputIcon: {
    marginRight: 10,
  },
  input: {
    flex: 1,
    fontSize: 15,
    color: colors.ink,
    paddingVertical: 0,
  },
  eyeButton: {
    paddingLeft: 8,
    paddingVertical: 4,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    padding: 12,
    borderRadius: radius.md,
    borderWidth: 1,
    gap: 10,
  },
  errorBannerDanger: {
    backgroundColor: colors.dangerTint,
    borderColor: colors.dangerBorder,
  },
  errorBannerWarning: {
    backgroundColor: colors.accentTint,
    borderColor: colors.accentBorder,
  },
  errorIcon: {
    marginTop: 1,
  },
  errorTextWrap: {
    flex: 1,
    gap: 2,
  },
  errorTitle: {
    fontSize: 13,
    fontWeight: '700',
  },
  errorMessage: {
    fontSize: 13,
    lineHeight: 18,
    color: colors.ink,
  },
  submitButton: {
    height: 50,
    borderRadius: radius.md,
    backgroundColor: colors.brandMuted,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 4,
  },
  submitButtonPressed: {
    backgroundColor: colors.brandPressed,
    transform: [{ scale: 0.99 }],
  },
  submitButtonDisabled: {
    opacity: 0.7,
  },
  submitButtonText: {
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: 0.2,
    color: colors.inkOnBrand,
  },
  biometricBtn: {
    height: 46,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceInput,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  biometricBtnPressed: {
    backgroundColor: colors.surfaceElevated,
  },
  biometricBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.ink,
  },
  footer: {
    alignItems: 'center',
    paddingTop: spacing.lg,
  },
  footerText: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.inkMuted,
    fontVariant: ['tabular-nums'],
  },
});
