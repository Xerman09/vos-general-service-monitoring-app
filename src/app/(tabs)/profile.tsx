import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Fingerprint, LogOut, Moon, Sun } from 'lucide-react-native';
import { router } from 'expo-router';

import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { cardElevation, radius, spacing, type ThemeColors } from '../../theme/tokens';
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
  const styles = useMemo(() => createStyles(colors, isDark), [colors, isDark]);
  const [signingOut, setSigningOut] = useState(false);

  if (!session) return null;

  const { user } = session;
  const fullName = getUserFullName(user);
  const initials = getUserInitials(user);
  const isDeptHead = isTruthyFlag(user.is_department_head);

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
      {/* Centered Identity Header — Direct on Canvas */}
      <View style={styles.identityHeader}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{initials}</Text>
        </View>
        <Text style={styles.profileName}>{fullName}</Text>
        <Text style={styles.profileMeta}>
          {user.user_position || user.role}
          {isDeptHead ? ' · Department Head' : ''}
        </Text>
      </View>

      {/* Details Group */}
      <View style={styles.groupBlock}>
        <Text style={styles.groupTitle}>Details</Text>
        <View style={styles.sheet}>
          <RecordRow label="Email" value={user.user_email} styles={styles} />
          <RecordRow label="Contact" value={user.user_contact || '—'} styles={styles} />
          <RecordRow
            label="Location"
            value={
              [user.user_brgy, user.user_city, user.user_province].filter(Boolean).join(', ') || '—'
            }
            styles={styles}
          />
          <RecordRow label="Date hired" value={user.user_dateOfHire || '—'} isLast styles={styles} />
        </View>
      </View>

      {/* Preferences Group */}
      <View style={styles.groupBlock}>
        <Text style={styles.groupTitle}>Preferences</Text>
        <View style={styles.sheet}>
          <Pressable
            onPress={toggleTheme}
            style={({ pressed }) => [
              styles.settingRow,
              biometricCapability.available && styles.rowBorder,
              pressed && styles.rowPressed,
            ]}
          >
            <View style={styles.settingLeft}>
              {isDark ? (
                <Moon size={18} color={colors.accent} strokeWidth={1.9} />
              ) : (
                <Sun size={18} color={colors.accent} strokeWidth={1.9} />
              )}
              <View>
                <Text style={styles.settingTitle}>Appearance</Text>
                <Text style={styles.settingSub}>
                  {isDark ? 'Dark mode' : 'Light mode'}
                </Text>
              </View>
            </View>
            <Text style={styles.actionLink}>{isDark ? 'Switch to light' : 'Switch to dark'}</Text>
          </Pressable>

          {biometricCapability.available && (
            <View style={styles.settingRow}>
              <View style={styles.settingLeft}>
                <Fingerprint size={18} color={colors.accent} strokeWidth={1.9} />
                <View style={styles.flexOne}>
                  <Text style={styles.settingTitle}>{biometricCapability.label}</Text>
                  <Text style={styles.settingSub}>
                    {biometricEnrolledEmail ? 'Enabled on this device' : 'Not enabled'}
                  </Text>
                </View>
              </View>
              {biometricEnrolledEmail && (
                <Pressable onPress={disableBiometricLogin} hitSlop={8}>
                  <Text style={styles.dangerLink}>Disable</Text>
                </Pressable>
              )}
            </View>
          )}
        </View>
      </View>

      {/* Sign Out */}
      <Pressable
        onPress={handleSignOut}
        disabled={signingOut}
        style={({ pressed }) => [styles.signOutBtn, pressed && { opacity: 0.78 }]}
      >
        <LogOut size={17} color={colors.danger} strokeWidth={1.9} />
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
    <View style={[styles.recordRow, !isLast && styles.rowBorder]}>
      <Text style={styles.recordLabel}>{label}</Text>
      <Text style={styles.recordValue} numberOfLines={2}>
        {value}
      </Text>
    </View>
  );
}

const createStyles = (colors: ThemeColors, isDark: boolean) =>
  StyleSheet.create({
    container: {
      paddingHorizontal: spacing.lg,
      paddingTop: spacing.md,
      paddingBottom: spacing.xl,
      gap: 22,
      maxWidth: 640,
      width: '100%',
      alignSelf: 'center',
    },
    identityHeader: {
      alignItems: 'center',
      gap: 4,
      paddingVertical: spacing.sm,
    },
    avatar: {
      width: 64,
      height: 64,
      borderRadius: radius.pill,
      backgroundColor: isDark ? colors.brandElevated : colors.brand,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 6,
    },
    avatarText: {
      fontSize: 20,
      fontWeight: '700',
      color: colors.inkOnBrand,
    },
    profileName: {
      fontSize: 20,
      fontWeight: '600',
      letterSpacing: -0.3,
      color: colors.ink,
    },
    profileMeta: {
      fontSize: 13,
      color: colors.inkSecondary,
    },
    groupBlock: {
      gap: 8,
    },
    groupTitle: {
      fontSize: 13,
      fontWeight: '600',
      color: colors.inkSecondary,
      paddingHorizontal: 4,
    },
    sheet: {
      backgroundColor: colors.surface,
      borderRadius: radius.xl,
      overflow: 'hidden',
      ...cardElevation(isDark),
    },
    rowBorder: {
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: colors.borderStrong,
    },
    rowPressed: {
      backgroundColor: colors.surfaceSubtle,
    },
    recordRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'flex-start',
      paddingHorizontal: 16,
      paddingVertical: 14,
      gap: 16,
    },
    recordLabel: {
      fontSize: 14,
      color: colors.inkSecondary,
      minWidth: 92,
    },
    recordValue: {
      flex: 1,
      fontSize: 14,
      fontWeight: '500',
      color: colors.ink,
      textAlign: 'right',
      fontVariant: ['tabular-nums'],
    },
    settingRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 16,
      paddingVertical: 14,
      gap: 12,
    },
    settingLeft: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      flex: 1,
    },
    flexOne: {
      flex: 1,
    },
    settingTitle: {
      fontSize: 14,
      fontWeight: '500',
      color: colors.ink,
    },
    settingSub: {
      fontSize: 12,
      color: colors.inkMuted,
      marginTop: 1,
    },
    actionLink: {
      fontSize: 13,
      fontWeight: '600',
      color: colors.accent,
    },
    dangerLink: {
      fontSize: 13,
      fontWeight: '600',
      color: colors.danger,
    },
    signOutBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      height: 48,
      borderRadius: radius.xl,
      backgroundColor: colors.surface,
      ...cardElevation(isDark),
    },
    signOutText: {
      fontSize: 14,
      fontWeight: '600',
      color: colors.danger,
    },
  });
