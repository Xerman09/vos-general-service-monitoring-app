import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Fingerprint, LogOut, Moon, Sun } from 'lucide-react-native';
import { router } from 'expo-router';

import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { radius, spacing, type ThemeColors } from '../../theme/tokens';
import { getUserFullName, getUserInitials, isTruthyFlag } from '../../types/user';

export default function ProfileTabScreen() {
  const {
    session,
    signOut,
    biometricCapability,
    biometricEnrolledEmail,
    disableBiometricLogin,
  } = useAuth();
  const { colors, isDark, toggleTheme } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [signingOut, setSigningOut] = useState(false);

  if (!session) return null;

  const { user } = session;
  const fullName = getUserFullName(user);
  const initials = getUserInitials(user);
  const isAdmin = isTruthyFlag(user.isAdmin);
  const isDeptHead = isTruthyFlag(user.is_department_head);
  const showSeparateAdminTag = isAdmin && user.role.toUpperCase() !== 'ADMIN';

  async function handleSignOut() {
    if (signingOut) return;
    setSigningOut(true);
    try {
      await signOut();
      router.replace('/login');
    } finally {
      setSigningOut(false);
    }
  }

  return (
    <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
      {/* Employee Identity Card (no database IDs) */}
      <View style={styles.profileCard}>
        <View style={styles.profileTop}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{initials}</Text>
          </View>
          <View style={styles.profileMeta}>
            <Text style={styles.profileName}>{fullName}</Text>
            <Text style={styles.profilePosition}>{user.user_position || '—'}</Text>
          </View>
        </View>

        <View style={styles.tagRow}>
          <View style={styles.tagPrimary}>
            <Text style={styles.tagPrimaryText}>{user.role}</Text>
          </View>
          {showSeparateAdminTag && (
            <View style={styles.tagNeutral}>
              <Text style={styles.tagNeutralText}>ADMIN</Text>
            </View>
          )}
          {isDeptHead && (
            <View style={styles.tagAmber}>
              <Text style={styles.tagAmberText}>DEPT HEAD</Text>
            </View>
          )}
        </View>
      </View>

      {/* Employee Details (no internal database IDs) */}
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>Employee Details</Text>
      </View>

      <View style={styles.recordCard}>
        <RecordRow label="Email" value={user.user_email} styles={styles} />
        <RecordRow label="Contact" value={user.user_contact || '—'} styles={styles} />
        <RecordRow
          label="Location"
          value={
            [user.user_brgy, user.user_city, user.user_province].filter(Boolean).join(', ') || '—'
          }
          styles={styles}
        />
        <RecordRow label="Date of Hire" value={user.user_dateOfHire || '—'} isLast styles={styles} />
      </View>

      {/* Appearance (Light / Dark Mode) */}
      <View style={styles.biometricCard}>
        <View style={styles.biometricLeft}>
          <View style={styles.biometricIcon}>
            {isDark ? (
              <Moon size={18} color={colors.accent} strokeWidth={2} />
            ) : (
              <Sun size={18} color={colors.accent} strokeWidth={2} />
            )}
          </View>
          <View style={styles.biometricInfo}>
            <Text style={styles.biometricTitle}>Appearance</Text>
            <Text style={styles.biometricSub}>
              {isDark ? 'Midnight Navy (Dark Mode)' : 'Executive Light Mode'}
            </Text>
          </View>
        </View>
        <Pressable
          onPress={toggleTheme}
          style={({ pressed }) => [styles.disableBtn, pressed && { opacity: 0.8 }]}
        >
          <Text style={styles.disableText}>{isDark ? 'Light' : 'Dark'}</Text>
        </Pressable>
      </View>

      {/* Biometric Security Status */}
      {biometricCapability.available && (
        <View style={styles.biometricCard}>
          <View style={styles.biometricLeft}>
            <View style={styles.biometricIcon}>
              <Fingerprint size={18} color={colors.accent} strokeWidth={2} />
            </View>
            <View style={styles.biometricInfo}>
              <Text style={styles.biometricTitle}>{biometricCapability.label} Login</Text>
              <Text style={styles.biometricSub}>
                {biometricEnrolledEmail
                  ? 'Enabled for quick sign-in on this device'
                  : 'Sign in with password to enable'}
              </Text>
            </View>
          </View>
          {biometricEnrolledEmail && (
            <Pressable
              onPress={disableBiometricLogin}
              style={({ pressed }) => [styles.disableBtn, pressed && { opacity: 0.8 }]}
            >
              <Text style={styles.disableText}>Disable</Text>
            </Pressable>
          )}
        </View>
      )}

      {/* Sign Out Button */}
      <Pressable
        onPress={handleSignOut}
        disabled={signingOut}
        style={({ pressed }) => [styles.signOutBtn, pressed && styles.signOutBtnPressed]}
      >
        <LogOut size={17} color={colors.danger} strokeWidth={2} />
        <Text style={styles.signOutText}>{signingOut ? 'Signing out...' : 'Sign out'}</Text>
      </Pressable>
    </ScrollView>
  );
}

function RecordRow({
  label,
  value,
  isLast = false,
  styles,
}: {
  label: string;
  value: string;
  isLast?: boolean;
  styles: ReturnType<typeof createStyles>;
}) {
  return (
    <View style={[styles.recordRow, !isLast && styles.recordRowBorder]}>
      <Text style={styles.recordLabel}>{label}</Text>
      <Text style={styles.recordValue} numberOfLines={2}>
        {value}
      </Text>
    </View>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
  container: {
    padding: spacing.lg,
    gap: spacing.lg,
    maxWidth: 640,
    width: '100%',
    alignSelf: 'center',
  },
  profileCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    gap: spacing.md,
  },
  profileTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: radius.md,
    backgroundColor: colors.brandElevated,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.accent,
    letterSpacing: 0.5,
  },
  profileMeta: {
    flex: 1,
  },
  profileName: {
    fontSize: 17,
    fontWeight: '700',
    letterSpacing: -0.3,
    color: colors.ink,
  },
  profilePosition: {
    fontSize: 13,
    color: colors.inkSecondary,
    marginTop: 2,
  },
  tagRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  tagPrimary: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radius.sm,
    backgroundColor: colors.surfaceElevated,
    borderWidth: 1,
    borderColor: colors.border,
  },
  tagPrimaryText: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.7,
    color: colors.accent,
  },
  tagAmber: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radius.sm,
    backgroundColor: colors.accentTint,
  },
  tagAmberText: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.7,
    color: colors.accent,
  },
  tagNeutral: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radius.sm,
    backgroundColor: colors.surfaceElevated,
  },
  tagNeutralText: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.7,
    color: colors.inkSecondary,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: -0.2,
    color: colors.ink,
  },
  recordCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.lg,
  },
  recordRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    paddingVertical: 13,
    gap: 16,
  },
  recordRowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  recordLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.inkMuted,
    minWidth: 96,
  },
  recordValue: {
    flex: 1,
    fontSize: 13,
    fontWeight: '500',
    color: colors.ink,
    textAlign: 'right',
    fontVariant: ['tabular-nums'],
  },
  biometricCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
  },
  biometricLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  biometricIcon: {
    width: 38,
    height: 38,
    borderRadius: radius.md,
    backgroundColor: colors.accentTint,
    borderWidth: 1,
    borderColor: colors.accentBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  biometricInfo: {
    flex: 1,
  },
  biometricTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.ink,
  },
  biometricSub: {
    fontSize: 12,
    color: colors.inkSecondary,
    marginTop: 2,
  },
  disableBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surfaceInput,
  },
  disableText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.inkSecondary,
  },
  signOutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 48,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.dangerBorder,
    backgroundColor: colors.dangerTint,
  },
  signOutBtnPressed: {
    opacity: 0.85,
  },
  signOutText: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.danger,
  },
});
