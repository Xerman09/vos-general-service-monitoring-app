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
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';

import { VosLogo } from '../components/VosLogo';
import { env } from '../config/env';
import { useAuth } from '../context/AuthContext';
import { colors, radius, spacing } from '../theme/tokens';
import type { AuthErrorCode } from '../types/user';

interface DemoProfile {
  label: string;
  role: string;
  email: string;
  password: string;
  status?: 'active' | 'blocked';
}

const DEMO_PROFILES: DemoProfile[] = [
  {
    label: 'Marco Santos',
    role: 'General Services Supervisor · Admin',
    email: 'm.santos@vos.local',
    password: 'password123',
    status: 'active',
  },
  {
    label: 'Rhea Villanueva',
    role: 'Field Maintenance Inspector · User',
    email: 'r.villanueva@vos.local',
    password: 'password123',
    status: 'active',
  },
  {
    label: 'Carlos Mendoza Jr.',
    role: 'Utility Technician · Blocked State',
    email: 'blocked@vos.local',
    password: 'password123',
    status: 'blocked',
  },
];

function getErrorMeta(code: AuthErrorCode): {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  tone: 'danger' | 'warning';
} {
  switch (code) {
    case 'ACCOUNT_BLOCKED':
      return { icon: 'ban-outline', title: 'Account Blocked', tone: 'danger' };
    case 'ACCOUNT_LOCKED':
      return { icon: 'lock-closed-outline', title: 'Temporarily Locked', tone: 'warning' };
    case 'ACCOUNT_INACTIVE':
      return { icon: 'person-remove-outline', title: 'Account Inactive', tone: 'danger' };
    case 'NETWORK_ERROR':
      return { icon: 'cloud-offline-outline', title: 'Server Unreachable', tone: 'warning' };
    case 'VALIDATION_ERROR':
      return { icon: 'alert-circle-outline', title: 'Check Input', tone: 'warning' };
    default:
      return { icon: 'shield-outline', title: 'Sign-in Failed', tone: 'danger' };
  }
}

export default function LoginScreen() {
  const { session, signIn } = useAuth();
  const passwordInputRef = useRef<React.ComponentRef<typeof TextInput>>(null);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [focusedField, setFocusedField] = useState<'email' | 'password' | null>(null);
  const [useDemoMode, setUseDemoMode] = useState(false);
  const [showDemoPicker, setShowDemoPicker] = useState(false);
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
      const result = await signIn(email, password, { forceDemo: useDemoMode });
      if (!result.ok) {
        setErrorState({ code: result.code, message: result.message });
        return;
      }
      router.replace('/');
    } finally {
      setSubmitting(false);
    }
  }

  function applyDemoProfile(profile: DemoProfile) {
    setEmail(profile.email);
    setPassword(profile.password);
    setUseDemoMode(true);
    setErrorState(null);
    setShowDemoPicker(false);
  }

  const hostLabel = env.apiBaseUrl.replace(/^https?:\/\//, '');
  const directusHost = env.directusBaseUrl.replace(/^https?:\/\//, '');
  const errorMeta = errorState ? getErrorMeta(errorState.code) : null;

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Top Utility Strip */}
          <View style={styles.topStrip}>
            <View style={styles.envIndicator}>
              <View
                style={[
                  styles.statusDot,
                  { backgroundColor: useDemoMode ? colors.accent : colors.brandMuted },
                ]}
              />
              <Text style={styles.envStripText}>
                {useDemoMode ? 'OFFLINE DEMO' : hostLabel.toUpperCase()}
              </Text>
            </View>

            <Pressable
              onPress={() => {
                setUseDemoMode((prev) => !prev);
                setErrorState(null);
              }}
              style={({ pressed }) => [styles.modeToggle, pressed && styles.modeTogglePressed]}
              accessibilityRole="switch"
              accessibilityState={{ checked: useDemoMode }}
            >
              <Text style={styles.modeToggleText}>
                {useDemoMode ? 'Use VTC Server' : 'Demo Mode'}
              </Text>
            </Pressable>
          </View>

          {/* Main Centered Column */}
          <View style={styles.mainColumn}>
            {/* Brand Lockup */}
            <View style={styles.brandHeader}>
              <VosLogo size={48} variant="lockup" />
            </View>

            {/* Editorial Headline */}
            <View style={styles.headingBlock}>
              <Text style={styles.heading}>Sign in</Text>
              <Text style={styles.subheading}>
                Enter your VOS employee credentials to access General Service Monitoring.
              </Text>
            </View>

            {/* Structured Form Card */}
            <View style={styles.formCard}>
              {/* Email Field */}
              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>EMPLOYEE EMAIL</Text>
                <View
                  style={[
                    styles.inputWrapper,
                    focusedField === 'email' && styles.inputWrapperFocused,
                  ]}
                >
                  <Ionicons
                    name="mail-outline"
                    size={18}
                    color={focusedField === 'email' ? colors.brand : colors.inkMuted}
                    style={styles.inputIcon}
                  />
                  <TextInput
                    style={styles.input}
                    value={email}
                    onChangeText={(text) => {
                      setEmail(text);
                      if (errorState) setErrorState(null);
                    }}
                    placeholder="name@vos.local"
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

              {/* Password Field */}
              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>PASSWORD</Text>
                <View
                  style={[
                    styles.inputWrapper,
                    focusedField === 'password' && styles.inputWrapperFocused,
                  ]}
                >
                  <Ionicons
                    name="key-outline"
                    size={18}
                    color={focusedField === 'password' ? colors.brand : colors.inkMuted}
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
                    <Ionicons
                      name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                      size={19}
                      color={colors.inkSecondary}
                    />
                  </Pressable>
                </View>
              </View>

              {/* Inline Structured Error Banner */}
              {errorState && errorMeta && (
                <View
                  style={[
                    styles.errorBanner,
                    errorMeta.tone === 'warning' ? styles.errorBannerWarning : styles.errorBannerDanger,
                  ]}
                  accessibilityRole="alert"
                >
                  <Ionicons
                    name={errorMeta.icon}
                    size={18}
                    color={errorMeta.tone === 'warning' ? colors.accent : colors.danger}
                    style={styles.errorIcon}
                  />
                  <View style={styles.errorTextWrap}>
                    <Text
                      style={[
                        styles.errorTitle,
                        { color: errorMeta.tone === 'warning' ? '#92400E' : colors.danger },
                      ]}
                    >
                      {errorMeta.title}
                    </Text>
                    <Text style={styles.errorMessage}>{errorState.message}</Text>
                  </View>
                </View>
              )}

              {/* Primary Submit Button */}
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
                    <Ionicons name="arrow-forward" size={17} color={colors.inkOnBrand} />
                  </>
                )}
              </Pressable>
            </View>

            {/* Discreet Demo Credentials Section */}
            <View style={styles.demoSection}>
              <Pressable
                onPress={() => setShowDemoPicker((prev) => !prev)}
                style={styles.demoTrigger}
              >
                <View style={styles.demoTriggerLeft}>
                  <Ionicons name="flask-outline" size={15} color={colors.inkSecondary} />
                  <Text style={styles.demoTriggerText}>Dummy VOS accounts for testing</Text>
                </View>
                <Ionicons
                  name={showDemoPicker ? 'chevron-up' : 'chevron-down'}
                  size={16}
                  color={colors.inkMuted}
                />
              </Pressable>

              {showDemoPicker && (
                <View style={styles.demoList}>
                  {DEMO_PROFILES.map((profile, idx) => (
                    <Pressable
                      key={profile.email}
                      onPress={() => applyDemoProfile(profile)}
                      style={({ pressed }) => [
                        styles.demoRow,
                        idx < DEMO_PROFILES.length - 1 && styles.demoRowBorder,
                        pressed && styles.demoRowPressed,
                      ]}
                    >
                      <View style={styles.demoRowInfo}>
                        <Text style={styles.demoName}>{profile.label}</Text>
                        <Text style={styles.demoRole}>{profile.role}</Text>
                        <Text style={styles.demoEmail}>{profile.email}</Text>
                      </View>
                      <View
                        style={[
                          styles.demoBadge,
                          profile.status === 'blocked' ? styles.demoBadgeBlocked : styles.demoBadgeActive,
                        ]}
                      >
                        <Text
                          style={[
                            styles.demoBadgeText,
                            profile.status === 'blocked'
                              ? styles.demoBadgeTextBlocked
                              : styles.demoBadgeTextActive,
                          ]}
                        >
                          {profile.status === 'blocked' ? 'BLOCKED' : 'FILL'}
                        </Text>
                      </View>
                    </Pressable>
                  ))}
                </View>
              )}
            </View>
          </View>

          {/* Footer Environment Metadata */}
          <View style={styles.footer}>
            <Text style={styles.footerText}>
              API {hostLabel}  ·  Directus {directusHost}
            </Text>
            <Text style={styles.footerSubtext}>
              Protected by VOS Employee Directory (`vos_database.user`)
            </Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.ground,
  },
  flex: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.md,
    paddingBottom: spacing.xl,
    justifyContent: 'space-between',
  },
  topStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: spacing.lg,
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
  },
  envStripText: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.9,
    color: colors.inkSecondary,
    fontVariant: ['tabular-nums'],
  },
  modeToggle: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  modeTogglePressed: {
    backgroundColor: colors.surfaceSubtle,
  },
  modeToggleText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.inkSecondary,
  },
  mainColumn: {
    width: '100%',
    maxWidth: 440,
    alignSelf: 'center',
    paddingVertical: spacing.lg,
  },
  brandHeader: {
    marginBottom: spacing.xxl,
  },
  headingBlock: {
    marginBottom: spacing.xl,
  },
  heading: {
    fontSize: 30,
    fontWeight: '700',
    letterSpacing: -0.8,
    color: colors.ink,
    marginBottom: 6,
  },
  subheading: {
    fontSize: 15,
    lineHeight: 22,
    color: colors.inkSecondary,
  },
  formCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.xl,
    gap: spacing.lg,
  },
  fieldGroup: {
    gap: 7,
  },
  fieldLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1,
    color: colors.inkSecondary,
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 48,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.ground,
    paddingHorizontal: 12,
  },
  inputWrapperFocused: {
    borderColor: colors.brand,
    backgroundColor: colors.surface,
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
    color: colors.inkSecondary,
  },
  submitButton: {
    height: 50,
    borderRadius: radius.md,
    backgroundColor: colors.brand,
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
    opacity: 0.72,
  },
  submitButtonText: {
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: 0.2,
    color: colors.inkOnBrand,
  },
  demoSection: {
    marginTop: spacing.lg,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    overflow: 'hidden',
  },
  demoTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  demoTriggerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  demoTriggerText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.inkSecondary,
  },
  demoList: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  demoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  demoRowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  demoRowPressed: {
    backgroundColor: colors.ground,
  },
  demoRowInfo: {
    flex: 1,
    paddingRight: 10,
  },
  demoName: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.ink,
  },
  demoRole: {
    fontSize: 12,
    color: colors.inkSecondary,
    marginTop: 1,
  },
  demoEmail: {
    fontSize: 11,
    color: colors.inkMuted,
    marginTop: 2,
    fontVariant: ['tabular-nums'],
  },
  demoBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: radius.sm,
  },
  demoBadgeActive: {
    backgroundColor: colors.brandTint,
  },
  demoBadgeBlocked: {
    backgroundColor: colors.dangerTint,
  },
  demoBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.7,
  },
  demoBadgeTextActive: {
    color: colors.brand,
  },
  demoBadgeTextBlocked: {
    color: colors.danger,
  },
  footer: {
    alignItems: 'center',
    paddingTop: spacing.xl,
    gap: 3,
  },
  footerText: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.inkMuted,
    fontVariant: ['tabular-nums'],
  },
  footerSubtext: {
    fontSize: 11,
    color: colors.inkMuted,
  },
});
