import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';

import { useAuth } from '../../context/AuthContext';
import { colors, radius, spacing } from '../../theme/tokens';
import { getUserFullName, getUserInitials, isTruthyFlag } from '../../types/user';

export default function ProfileTabScreen() {
  const { session, signOut } = useAuth();
  const [signingOut, setSigningOut] = useState(false);

  if (!session) return null;

  const { user } = session;
  const fullName = getUserFullName(user);
  const initials = getUserInitials(user);
  const isAdmin = isTruthyFlag(user.isAdmin);
  const isDeptHead = isTruthyFlag(user.is_department_head);
  const hasIris = isTruthyFlag(user.has_iris_registration);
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
      {/* Employee Identity Card */}
      <View style={styles.profileCard}>
        <View style={styles.profileTop}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{initials}</Text>
          </View>
          <View style={styles.profileMeta}>
            <Text style={styles.profileName}>{fullName}</Text>
            <Text style={styles.profilePosition}>{user.user_position || '—'}</Text>
            <Text style={styles.profileId}>
              ID #{user.user_id}
              {user.external_id ? `  ·  ${user.external_id}` : ''}
            </Text>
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
          {user.user_department !== null && (
            <View style={styles.tagNeutral}>
              <Text style={styles.tagNeutralText}>DEPT {user.user_department}</Text>
            </View>
          )}
        </View>
      </View>

      {/* Real VOS Directory Record */}
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>Directory Record</Text>
        <Text style={styles.sectionSub}>vos_database.user</Text>
      </View>

      <View style={styles.recordCard}>
        <RecordRow label="Email" value={user.user_email} />
        <RecordRow label="Contact" value={user.user_contact || '—'} />
        <RecordRow
          label="Location"
          value={
            [user.user_brgy, user.user_city, user.user_province].filter(Boolean).join(', ') || '—'
          }
        />
        <RecordRow label="Date of Hire" value={user.user_dateOfHire || '—'} />
        <RecordRow
          label="RF / Biometric"
          value={[user.rf_id, user.biometric_id].filter(Boolean).join(' · ') || '—'}
        />
        <RecordRow label="Iris Auth" value={hasIris ? 'Registered' : 'Not registered'} isLast />
      </View>

      {/* Sign Out Button */}
      <Pressable
        onPress={handleSignOut}
        disabled={signingOut}
        style={({ pressed }) => [styles.signOutBtn, pressed && styles.signOutBtnPressed]}
      >
        <Ionicons name="log-out-outline" size={18} color={colors.danger} />
        <Text style={styles.signOutText}>{signingOut ? 'Signing out...' : 'Sign out'}</Text>
      </Pressable>
    </ScrollView>
  );
}

function RecordRow({
  label,
  value,
  isLast = false,
}: {
  label: string;
  value: string;
  isLast?: boolean;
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

const styles = StyleSheet.create({
  container: {
    padding: spacing.lg,
    gap: spacing.lg,
    maxWidth: 640,
    width: '100%',
    alignSelf: 'center',
  },
  profileCard: {
    backgroundColor: colors.brand,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.brandBorder,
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
    borderColor: colors.brandBorder,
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
    color: colors.inkOnBrand,
  },
  profilePosition: {
    fontSize: 13,
    color: colors.inkOnBrandMuted,
    marginTop: 2,
  },
  profileId: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.inkOnBrandMuted,
    opacity: 0.8,
    marginTop: 3,
    fontVariant: ['tabular-nums'],
  },
  tagRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.brandBorder,
  },
  tagPrimary: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radius.sm,
    backgroundColor: colors.brandElevated,
    borderWidth: 1,
    borderColor: colors.brandBorder,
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
    backgroundColor: 'rgba(217, 154, 38, 0.18)',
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
    backgroundColor: colors.brandElevated,
  },
  tagNeutralText: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.7,
    color: colors.inkOnBrandMuted,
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
  sectionSub: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.inkMuted,
    fontVariant: ['tabular-nums'],
  },
  recordCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.lg,
  },
  recordRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    paddingVertical: 12,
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
  signOutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 46,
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
