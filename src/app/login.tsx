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
import { StatusBar } from 'expo-status-bar';
import { SafeAreaView } from 'react-native-safe-area-context';

import { VosLogo } from '../components/VosLogo';
import { env } from '../config/env';
import { useAuth } from '../context/AuthContext';
import { colors, radius, spacing } from '../theme/tokens';
import type { AuthErrorCode } from '../types/user';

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

  const hostLabel = env.apiBaseUrl.replace(/^https?:\/\//, '');
  const errorMeta = errorState ? getErrorMeta(errorState.code) : null;

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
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
          {/* Executive Navy Architectural Hero Band */}
          <View style={styles.heroBand}>
            <View style={styles.heroInner}>
              <View style={styles.topStrip}>
                <View style={styles.envIndicator}>
                  <View style={styles.statusDot} />
                  <Text style={styles.envStripText}>{hostLabel.toUpperCase()}</Text>
                </View>
                <Text style={styles.topMeta}>VOS · FIELD OPS</Text>
              </View>

              <View style={styles.brandHeader}>
                <VosLogo size={48} variant="lockup" tone="dark" />
              </View>

              <View style={styles.headingBlock}>
                <Text style={styles.heading}>Sign in</Text>
                <Text style={styles.subheading}>
                  Access VOS General Service Monitoring with your employee directory account.
                </Text>
              </View>
            </View>
          </View>

          {/* Elevated Crisp White Form Surface */}
          <View style={styles.bodySection}>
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
                    <Ionicons name="arrow-forward" size={17} color={colors.accent} />
                  </>
                )}
              </Pressable>
            </View>

            {/* Footer */}
            <View style={styles.footer}>
              <Text style={styles.footerText}>VOS Employee Directory · {hostLabel}</Text>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.brand,
  },
  flex: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    backgroundColor: colors.ground,
  },
  heroBand: {
    backgroundColor: colors.brand,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.md,
    paddingBottom: 56,
    borderBottomWidth: 1,
    borderBottomColor: colors.brandBorder,
  },
  heroInner: {
    width: '100%',
    maxWidth: 440,
    alignSelf: 'center',
  },
  topStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: spacing.xl,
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
    color: colors.inkOnBrandMuted,
    fontVariant: ['tabular-nums'],
  },
  topMeta: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1.2,
    color: colors.inkOnBrandMuted,
    opacity: 0.8,
  },
  brandHeader: {
    marginBottom: spacing.xl,
  },
  headingBlock: {
    gap: 6,
  },
  heading: {
    fontSize: 30,
    fontWeight: '700',
    letterSpacing: -0.8,
    color: colors.inkOnBrand,
  },
  subheading: {
    fontSize: 14,
    lineHeight: 21,
    color: colors.inkOnBrandMuted,
  },
  bodySection: {
    flex: 1,
    paddingHorizontal: spacing.xl,
    marginTop: -34,
    paddingBottom: spacing.xl,
    width: '100%',
    maxWidth: 488,
    alignSelf: 'center',
    justifyContent: 'space-between',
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
    gap: 7,
  },
  fieldLabel: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1.1,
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
  footer: {
    alignItems: 'center',
    paddingTop: spacing.xl,
  },
  footerText: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.inkMuted,
    fontVariant: ['tabular-nums'],
  },
});
