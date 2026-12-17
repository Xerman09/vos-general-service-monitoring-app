import React, { useEffect, useMemo, useRef, useState } from 'react';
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
  Ban,
  CloudOff,
  Eye,
  EyeOff,
  Fingerprint,
  Lock,
  Moon,
  ShieldAlert,
  Sun,
  UserX,
  type LucideIcon,
} from 'lucide-react-native';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaView } from 'react-native-safe-area-context';

import { VosLogo } from '../components/VosLogo';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { cardElevation, radius, textFont, type ThemeColors } from '../theme/tokens';
import type { AuthErrorCode } from '../types/user';

function getErrorMeta(code: AuthErrorCode): {
  Icon: LucideIcon;
  title: string;
  tone: 'danger' | 'warning';
} {
  switch (code) {
    case 'ACCOUNT_BLOCKED':
      return { Icon: Ban, title: 'Account blocked', tone: 'danger' };
    case 'ACCOUNT_LOCKED':
      return { Icon: Lock, title: 'Temporarily locked', tone: 'warning' };
    case 'ACCOUNT_INACTIVE':
      return { Icon: UserX, title: 'Account inactive', tone: 'danger' };
    case 'NETWORK_ERROR':
      return { Icon: CloudOff, title: 'Server unreachable', tone: 'warning' };
    case 'VALIDATION_ERROR':
      return { Icon: AlertCircle, title: 'Check your details', tone: 'warning' };
    default:
      return { Icon: ShieldAlert, title: 'Unable to sign in', tone: 'danger' };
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
  const [hydrated, setHydrated] = useState(Platform.OS !== 'web');
  const isWideWeb = hydrated && Platform.OS === 'web' && width > 560;
  const { colors, isDark, toggleTheme } = useTheme();
  const styles = useMemo(() => createStyles(colors, isDark), [colors, isDark]);

  useEffect(() => {
    setHydrated(true);
  }, []);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [focusedField, setFocusedField] = useState<'email' | 'password' | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [errorState, setErrorState] = useState<{ code: AuthErrorCode; message: string } | null>(
    null
  );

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
        <StatusBar style={isDark ? 'light' : 'dark'} />

        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <ScrollView
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {/* Quiet Top-Right Theme Switch */}
            <View style={styles.topUtilityRow}>
              <Pressable
                onPress={toggleTheme}
                hitSlop={10}
                style={({ pressed }) => [styles.themeBtn, pressed && { opacity: 0.7 }]}
                accessibilityLabel={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
              >
                {isDark ? (
                  <Sun size={19} color={colors.inkSecondary} strokeWidth={1.85} />
                ) : (
                  <Moon size={19} color={colors.inkSecondary} strokeWidth={1.85} />
                )}
              </Pressable>
            </View>

            {/* Centered Brand Mark */}
            <View style={styles.brandRow}>
              <VosLogo size={46} variant="mark" tone="dark" />
              <Text style={styles.brandName}>VOS</Text>
              <Text style={styles.brandSub}>General Service Monitoring</Text>
            </View>

            {/* Direct-on-Canvas Form (No Card Wrapper) */}
            <View style={styles.formArea}>
              <View style={styles.headingBlock}>
                <Text style={styles.heading}>Sign in</Text>
                <Text style={styles.subheading}>
                  Use your employee email and password.
                </Text>
              </View>

              <View style={styles.fieldGroup}>
                <Text style={styles.label}>Email</Text>
                <View
                  style={[
                    styles.inputRow,
                    focusedField === 'email' && styles.inputRowFocused,
                  ]}
                >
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
                <Text style={styles.label}>Password</Text>
                <View
                  style={[
                    styles.inputRow,
                    focusedField === 'password' && styles.inputRowFocused,
                  ]}
                >
                  <TextInput
                    ref={passwordInputRef}
                    style={styles.input}
                    value={password}
                    onChangeText={(text) => {
                      setPassword(text);
                      if (errorState) setErrorState(null);
                    }}
                    placeholder="••••••••"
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
                    style={styles.eyeBtn}
                    accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? (
                      <EyeOff size={18} color={colors.inkSecondary} strokeWidth={1.8} />
                    ) : (
                      <Eye size={18} color={colors.inkMuted} strokeWidth={1.8} />
                    )}
                  </Pressable>
                </View>
              </View>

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
                    size={16}
                    color={errorMeta.tone === 'warning' ? colors.warning : colors.danger}
                    strokeWidth={2}
                    style={styles.errorIcon}
                  />
                  <View style={styles.errorTextWrap}>
                    <Text
                      style={[
                        styles.errorTitle,
                        { color: errorMeta.tone === 'warning' ? colors.warning : colors.danger },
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
                  styles.submitBtn,
                  pressed && !submitting && styles.submitBtnPressed,
                  submitting && styles.submitBtnDisabled,
                ]}
                accessibilityRole="button"
                accessibilityLabel="Sign in"
              >
                {submitting ? (
                  <ActivityIndicator size="small" color={colors.inkOnBrand} />
                ) : (
                  <Text style={styles.submitBtnText}>Sign in</Text>
                )}
              </Pressable>

              {showBiometrics && (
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
                  <Fingerprint size={18} color={colors.ink} strokeWidth={1.8} />
                  <Text style={styles.biometricText}>
                    Use {biometricCapability.label}
                  </Text>
                </Pressable>
              )}
            </View>

            <Text style={styles.footer}>VOS Field Operations · v{appVersion}</Text>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </View>
  );
}

const createStyles = (colors: ThemeColors, isDark: boolean) =>
  StyleSheet.create({
    topUtilityRow: {
      alignItems: 'flex-end',
      marginBottom: -12,
    },
    themeBtn: {
      width: 36,
      height: 36,
      borderRadius: radius.pill,
      alignItems: 'center',
      justifyContent: 'center',
    },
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
      maxWidth: 430,
      maxHeight: 880,
      borderRadius: 28,
      borderWidth: 1,
      borderColor: colors.borderStrong,
      overflow: 'hidden',
    },
    flex: {
      flex: 1,
    },
    scrollContent: {
      flexGrow: 1,
      paddingHorizontal: 28,
      paddingTop: 24,
      paddingBottom: 24,
      justifyContent: 'space-between',
    },
    brandRow: {
      alignItems: 'center',
      gap: 4,
    },
    brandName: {
      fontSize: 18,
      ...textFont('bold'),
      letterSpacing: -0.3,
      color: colors.ink,
      marginTop: 4,
    },
    brandSub: {
      fontSize: 12,
      ...textFont('regular'),
      color: colors.inkMuted,
    },
    formArea: {
      paddingVertical: 16,
      gap: 16,
    },
    headingBlock: {
      alignItems: 'center',
      gap: 6,
      marginBottom: 8,
    },
    heading: {
      fontSize: 30,
      ...textFont('semibold'),
      letterSpacing: -0.8,
      color: colors.ink,
      textAlign: 'center',
    },
    subheading: {
      fontSize: 14,
      ...textFont('regular'),
      lineHeight: 20,
      color: colors.inkSecondary,
      textAlign: 'center',
    },
    fieldGroup: {
      gap: 6,
    },
    label: {
      fontSize: 13,
      fontWeight: '500',
      color: colors.inkSecondary,
    },
    inputRow: {
      flexDirection: 'row',
      alignItems: 'center',
      height: 50,
      borderRadius: radius.md,
      backgroundColor: colors.surface,
      paddingHorizontal: 14,
      ...cardElevation(isDark),
    },
    inputRowFocused: {
      borderWidth: 1.5,
      borderColor: colors.accent,
    },
    input: {
      flex: 1,
      fontSize: 15,
      color: colors.ink,
      paddingVertical: 0,
    },
    eyeBtn: {
      paddingLeft: 10,
      paddingVertical: 6,
    },
    errorBanner: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      padding: 12,
      borderRadius: radius.md,
      gap: 10,
    },
    errorBannerDanger: {
      backgroundColor: colors.dangerTint,
    },
    errorBannerWarning: {
      backgroundColor: colors.warningTint,
    },
    errorIcon: {
      marginTop: 2,
    },
    errorTextWrap: {
      flex: 1,
      gap: 2,
    },
    errorTitle: {
      fontSize: 13,
      fontWeight: '600',
    },
    errorMessage: {
      fontSize: 13,
      lineHeight: 18,
      color: colors.ink,
    },
    submitBtn: {
      height: 52,
      borderRadius: radius.md,
      backgroundColor: isDark ? colors.brandMuted : colors.brand,
      alignItems: 'center',
      justifyContent: 'center',
      marginTop: 6,
    },
    submitBtnPressed: {
      opacity: 0.88,
      transform: [{ scale: 0.99 }],
    },
    submitBtnDisabled: {
      opacity: 0.6,
    },
    submitBtnText: {
      fontSize: 15,
      ...textFont('semibold'),
      color: colors.inkOnBrand,
    },
    biometricBtn: {
      height: 48,
      borderRadius: radius.md,
      backgroundColor: colors.surface,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      ...cardElevation(isDark),
    },
    biometricBtnPressed: {
      opacity: 0.85,
    },
    biometricText: {
      fontSize: 14,
      fontWeight: '600',
      color: colors.ink,
    },
    footer: {
      fontSize: 12,
      color: colors.inkMuted,
      textAlign: 'center',
      fontVariant: ['tabular-nums'],
    },
  });
