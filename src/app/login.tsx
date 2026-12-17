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
import Constants from 'expo-constants';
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
  ShieldCheck,
  UserX,
  X,
  type LucideIcon,
} from 'lucide-react-native';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Circle, Line } from 'react-native-svg';

import { VosLogo } from '../components/VosLogo';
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
      return { Icon: CloudOff, title: 'Connection Issue', tone: 'warning' };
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

  const appVersion = Constants.expoConfig?.version ?? '1.0.2';
  const errorMeta = errorState ? getErrorMeta(errorState.code) : null;
  const showBiometrics = biometricCapability.available && Boolean(biometricEnrolledEmail);

  return (
    <View style={[styles.outerBackdrop, isWideWeb && styles.outerBackdropWide]}>
      <SafeAreaView
        style={[styles.shell, isWideWeb && styles.shellMobileFrame]}
        edges={['top', 'bottom']}
      >
        <StatusBar style="light" />

        {/* Subtle Architectural Precision Hairline Backdrop */}
        <View style={styles.bgDecor} pointerEvents="none">
          <Svg width="100%" height="260" viewBox="0 0 440 260">
            <Circle
              cx="220"
              cy="92"
              r="140"
              fill="none"
              stroke="rgba(148, 179, 219, 0.06)"
              strokeWidth="1"
            />
            <Circle
              cx="220"
              cy="92"
              r="205"
              fill="none"
              stroke="rgba(148, 179, 219, 0.04)"
              strokeWidth="1"
            />
            <Line
              x1="0"
              y1="92"
              x2="440"
              y2="92"
              stroke="rgba(148, 179, 219, 0.045)"
              strokeWidth="1"
            />
            <Line
              x1="220"
              y1="0"
              x2="220"
              y2="240"
              stroke="rgba(148, 179, 219, 0.045)"
              strokeWidth="1"
            />
          </Svg>
        </View>

        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <ScrollView
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {/* Centered Architectural Brand Hero */}
            <View style={styles.brandHero}>
              <View style={styles.logoHalo}>
                <VosLogo size={58} variant="mark" tone="dark" />
              </View>

              <View style={styles.wordmarkRow}>
                <Text style={styles.wordmark}>VOS</Text>
                <View style={styles.goldDot} />
                <Text style={styles.wordmarkTag}>MONITORING</Text>
              </View>
              <Text style={styles.tagline}>General Service Operations</Text>
            </View>

            {/* Sculpted Form Card */}
            <View style={styles.formCard}>
              <View style={styles.cardAccentLine} />

              <View style={styles.cardBody}>
                <View style={styles.cardHeader}>
                  <Text style={styles.cardTitle}>Welcome back</Text>
                  <Text style={styles.cardSubtitle}>
                    Sign in with your VOS employee credentials
                  </Text>
                </View>

                {/* Email Input */}
                <View style={styles.fieldGroup}>
                  <Text style={styles.fieldLabel}>EMAIL ADDRESS</Text>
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
                    {email.length > 0 && !submitting && (
                      <Pressable
                        onPress={() => setEmail('')}
                        hitSlop={10}
                        style={styles.trailingBtn}
                        accessibilityLabel="Clear email"
                      >
                        <X size={15} color={colors.inkMuted} strokeWidth={2} />
                      </Pressable>
                    )}
                  </View>
                </View>

                {/* Password Input */}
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
                      placeholder="Enter your password"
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
                      style={styles.trailingBtn}
                      accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
                    >
                      {showPassword ? (
                        <EyeOff size={17} color={colors.inkSecondary} strokeWidth={2} />
                      ) : (
                        <Eye size={17} color={colors.inkSecondary} strokeWidth={2} />
                      )}
                    </Pressable>
                  </View>
                </View>

                {/* Inline Structured Error Banner */}
                {errorState && errorMeta && (
                  <View
                    style={[
                      styles.errorBanner,
                      errorMeta.tone === 'warning'
                        ? styles.errorBannerWarning
                        : styles.errorBannerDanger,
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

                {/* Primary Sign In Button */}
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

                {/* Biometric Login Divider + Button */}
                {showBiometrics && (
                  <>
                    <View style={styles.orRow}>
                      <View style={styles.orLine} />
                      <Text style={styles.orText}>OR</Text>
                      <View style={styles.orLine} />
                    </View>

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
                        Continue with {biometricCapability.label}
                      </Text>
                    </Pressable>
                  </>
                )}
              </View>
            </View>

            {/* Clean Enterprise Security Footer */}
            <View style={styles.footer}>
              <View style={styles.footerBadge}>
                <ShieldCheck size={13} color={colors.accent} strokeWidth={2} />
                <Text style={styles.footerText}>Protected by VOS Employee Directory</Text>
              </View>
              <Text style={styles.versionText}>v{appVersion}</Text>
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
    position: 'relative',
  },
  shellMobileFrame: {
    maxWidth: 440,
    maxHeight: 900,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    overflow: 'hidden',
  },
  bgDecor: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 260,
  },
  flex: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: spacing.xl,
    paddingTop: 42,
    paddingBottom: spacing.xl,
    justifyContent: 'space-between',
    gap: spacing.xl,
  },
  brandHero: {
    alignItems: 'center',
    gap: 8,
  },
  logoHalo: {
    padding: 6,
    borderRadius: 20,
    backgroundColor: 'rgba(14, 32, 56, 0.85)',
    borderWidth: 1,
    borderColor: 'rgba(229, 169, 60, 0.25)',
    marginBottom: 4,
  },
  wordmarkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  wordmark: {
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: -0.4,
    color: colors.ink,
  },
  goldDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.accent,
  },
  wordmarkTag: {
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 1.6,
    color: colors.accent,
  },
  tagline: {
    fontSize: 12,
    fontWeight: '500',
    letterSpacing: 0.4,
    color: colors.inkSecondary,
  },
  formCard: {
    backgroundColor: colors.surface,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    overflow: 'hidden',
  },
  cardAccentLine: {
    height: 2,
    width: '100%',
    backgroundColor: colors.brandMuted,
    opacity: 0.85,
  },
  cardBody: {
    padding: spacing.xl,
    gap: spacing.lg,
  },
  cardHeader: {
    gap: 4,
    marginBottom: 2,
  },
  cardTitle: {
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: -0.5,
    color: colors.ink,
  },
  cardSubtitle: {
    fontSize: 13,
    lineHeight: 19,
    color: colors.inkSecondary,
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
    height: 52,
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
  trailingBtn: {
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
    fontSize: 12,
    fontWeight: '700',
  },
  errorMessage: {
    fontSize: 12,
    lineHeight: 17,
    color: colors.ink,
  },
  submitButton: {
    height: 52,
    borderRadius: radius.md,
    backgroundColor: colors.brandMuted,
    borderWidth: 1,
    borderColor: 'rgba(147, 197, 253, 0.25)',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 2,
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
  orRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  orLine: {
    flex: 1,
    height: 1,
    backgroundColor: colors.border,
  },
  orText: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1,
    color: colors.inkMuted,
  },
  biometricBtn: {
    height: 48,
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
    gap: 4,
    paddingTop: spacing.sm,
  },
  footerBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  footerText: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.inkMuted,
  },
  versionText: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.inkMuted,
    opacity: 0.65,
    fontVariant: ['tabular-nums'],
  },
});
