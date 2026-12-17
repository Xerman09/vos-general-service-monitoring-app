import React, { useMemo, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { Fingerprint, X } from 'lucide-react-native';

import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { radius, spacing, type ThemeColors } from '../theme/tokens';

/**
 * Shown once right after a successful password login on devices with enrolled biometrics.
 */
export function BiometricEnrollModal() {
  const {
    biometricCapability,
    pendingBiometricOffer,
    acceptBiometricEnrollment,
    dismissBiometricOffer,
  } = useAuth();
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [enabling, setEnabling] = useState(false);

  if (!pendingBiometricOffer || !biometricCapability.available) {
    return null;
  }

  async function handleEnable() {
    if (enabling) return;
    setEnabling(true);
    try {
      await acceptBiometricEnrollment();
    } finally {
      setEnabling(false);
    }
  }

  return (
    <Modal
      transparent
      visible
      animationType="fade"
      onRequestClose={dismissBiometricOffer}
      statusBarTranslucent
    >
      <View style={styles.overlay}>
        <View style={styles.card}>
          <View style={styles.topRow}>
            <View style={styles.iconBadge}>
              <Fingerprint size={22} color={colors.accent} strokeWidth={2} />
            </View>
            <Pressable
              onPress={dismissBiometricOffer}
              hitSlop={10}
              style={styles.closeBtn}
              accessibilityLabel="Not now"
            >
              <X size={18} color={colors.inkSecondary} strokeWidth={2} />
            </Pressable>
          </View>

          <View style={styles.textBlock}>
            <Text style={styles.title}>Enable {biometricCapability.label}?</Text>
            <Text style={styles.subtitle}>
              Use {biometricCapability.label} on this device for fast, secure sign-in without typing
              your password next time.
            </Text>
          </View>

          <View style={styles.actions}>
            <Pressable
              onPress={handleEnable}
              disabled={enabling}
              style={({ pressed }) => [
                styles.primaryBtn,
                pressed && !enabling && { opacity: 0.9 },
                enabling && { opacity: 0.7 },
              ]}
            >
              {enabling ? (
                <ActivityIndicator size="small" color={colors.inkOnBrand} />
              ) : (
                <>
                  <Fingerprint size={17} color={colors.inkOnBrand} strokeWidth={2.2} />
                  <Text style={styles.primaryText}>Enable {biometricCapability.label}</Text>
                </>
              )}
            </Pressable>

            <Pressable onPress={dismissBiometricOffer} style={styles.secondaryBtn}>
              <Text style={styles.secondaryText}>Not now</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(4, 11, 22, 0.74)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
  },
  card: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    padding: spacing.xl,
    gap: spacing.lg,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  iconBadge: {
    width: 44,
    height: 44,
    borderRadius: radius.md,
    backgroundColor: colors.accentTint,
    borderWidth: 1,
    borderColor: colors.accentBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textBlock: {
    gap: 6,
  },
  title: {
    fontSize: 19,
    fontWeight: '800',
    letterSpacing: -0.3,
    color: colors.ink,
  },
  subtitle: {
    fontSize: 13,
    lineHeight: 19,
    color: colors.inkSecondary,
  },
  actions: {
    gap: 8,
  },
  primaryBtn: {
    height: 48,
    borderRadius: radius.md,
    backgroundColor: colors.brandMuted,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  primaryText: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.inkOnBrand,
  },
  secondaryBtn: {
    height: 42,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceInput,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.inkSecondary,
  },
});
