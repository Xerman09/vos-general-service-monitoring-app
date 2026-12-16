import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Redirect } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';

import { VosLogo } from '../components/VosLogo';
import { useAuth } from '../context/AuthContext';
import { colors, radius, spacing } from '../theme/tokens';
import {
  getUserFullName,
  getUserInitials,
  isTruthyFlag,
  type AuthSource,
} from '../types/user';

type LogCategory = 'All' | 'Facilities' | 'Fleet' | 'Utilities';

interface MonitoringItem {
  id: string;
  code: string;
  title: string;
  location: string;
  category: Exclude<LogCategory, 'All'>;
  status: 'operational' | 'attention' | 'scheduled';
  updatedAt: string;
}

const MONITORING_ITEMS: MonitoringItem[] = [
  {
    id: '1',
    code: 'GSM-2041',
    title: 'Main Generator Preventive Check',
    location: 'Building A · Power Room',
    category: 'Utilities',
    status: 'operational',
    updatedAt: '08:40',
  },
  {
    id: '2',
    code: 'GSM-2042',
    title: 'HVAC Chiller Pressure Inspection',
    location: 'Admin Wing · 3rd Floor',
    category: 'Facilities',
    status: 'attention',
    updatedAt: '09:15',
  },
  {
    id: '3',
    code: 'GSM-2043',
    title: 'Service Van #04 Mileage & Fuel Log',
    location: 'Motorpool Bay 2',
    category: 'Fleet',
    status: 'scheduled',
    updatedAt: '10:00',
  },
  {
    id: '4',
    code: 'GSM-2044',
    title: 'Water Cistern Level & Pump Test',
    location: 'North Annex Utility Deck',
    category: 'Utilities',
    status: 'operational',
    updatedAt: '11:20',
  },
];

const CATEGORIES: LogCategory[] = ['All', 'Facilities', 'Fleet', 'Utilities'];

function formatSourceLabel(source: AuthSource): string {
  switch (source) {
    case 'spring-api':
      return 'VTC API';
    case 'directus':
      return 'DIRECTUS';
    case 'auth-disabled':
      return 'DEV BYPASS';
    default:
      return 'DEMO OFFLINE';
  }
}

export default function MonitoringHomeScreen() {
  const { session, isHydrating, signOut } = useAuth();
  const [selectedCategory, setSelectedCategory] = useState<LogCategory>('All');
  const [signingOut, setSigningOut] = useState(false);

  const filteredItems = useMemo(() => {
    if (selectedCategory === 'All') return MONITORING_ITEMS;
    return MONITORING_ITEMS.filter((item) => item.category === selectedCategory);
  }, [selectedCategory]);

  if (isHydrating) {
    return (
      <View style={styles.splashContainer}>
        <VosLogo size={56} variant="mark" />
        <ActivityIndicator size="small" color={colors.brand} style={styles.splashSpinner} />
      </View>
    );
  }

  if (!session) {
    return <Redirect href="/login" />;
  }

  const { user } = session;
  const fullName = getUserFullName(user);
  const initials = getUserInitials(user);
  const isAdmin = isTruthyFlag(user.isAdmin);
  const isDeptHead = isTruthyFlag(user.is_department_head);
  const hasIris = isTruthyFlag(user.has_iris_registration);

  async function handleSignOut() {
    if (signingOut) return;
    setSigningOut(true);
    try {
      await signOut();
    } finally {
      setSigningOut(false);
    }
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      {/* Top App Bar */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <VosLogo size={34} variant="mark" />
          <View>
            <Text style={styles.headerTitle}>General Service</Text>
            <Text style={styles.headerSub}>MONITORING · {formatSourceLabel(session.source)}</Text>
          </View>
        </View>

        <Pressable
          onPress={handleSignOut}
          disabled={signingOut}
          style={({ pressed }) => [styles.signOutBtn, pressed && styles.signOutBtnPressed]}
          accessibilityRole="button"
          accessibilityLabel="Sign out"
        >
          <Ionicons name="log-out-outline" size={16} color={colors.inkSecondary} />
          <Text style={styles.signOutText}>Sign out</Text>
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Authenticated Employee Identity Card */}
        <View style={styles.profileCard}>
          <View style={styles.profileTop}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>{initials}</Text>
            </View>
            <View style={styles.profileMeta}>
              <Text style={styles.profileName}>{fullName}</Text>
              <Text style={styles.profilePosition}>{user.user_position}</Text>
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
            {isAdmin && (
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

        {/* Operational Metrics Grid */}
        <View style={styles.metricsGrid}>
          <View style={styles.metricTile}>
            <Text style={styles.metricLabel}>ACTIVE CHECKS</Text>
            <Text style={styles.metricValue}>14</Text>
            <Text style={styles.metricFoot}>4 logged today</Text>
          </View>
          <View style={styles.metricTile}>
            <Text style={styles.metricLabel}>ATTENTION</Text>
            <Text style={[styles.metricValue, { color: colors.accent }]}>01</Text>
            <Text style={styles.metricFoot}>HVAC Chiller #2</Text>
          </View>
        </View>

        {/* Monitoring Log Section */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Service Monitoring Log</Text>
          <Text style={styles.sectionCount}>{filteredItems.length} items</Text>
        </View>

        <View style={styles.filterRow}>
          {CATEGORIES.map((category) => {
            const active = selectedCategory === category;
            return (
              <Pressable
                key={category}
                onPress={() => setSelectedCategory(category)}
                style={[styles.filterChip, active && styles.filterChipActive]}
              >
                <Text style={[styles.filterChipText, active && styles.filterChipTextActive]}>
                  {category}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <View style={styles.listCard}>
          {filteredItems.map((item, idx) => (
            <View
              key={item.id}
              style={[styles.listRow, idx < filteredItems.length - 1 && styles.listRowBorder]}
            >
              <View
                style={[
                  styles.itemDot,
                  item.status === 'operational' && { backgroundColor: colors.success },
                  item.status === 'attention' && { backgroundColor: colors.accent },
                  item.status === 'scheduled' && { backgroundColor: colors.inkMuted },
                ]}
              />
              <View style={styles.itemBody}>
                <View style={styles.itemTitleRow}>
                  <Text style={styles.itemCode}>{item.code}</Text>
                  <Text style={styles.itemTime}>{item.updatedAt}</Text>
                </View>
                <Text style={styles.itemTitle}>{item.title}</Text>
                <Text style={styles.itemLocation}>
                  {item.location} · {item.category}
                </Text>
              </View>
            </View>
          ))}
        </View>

        {/* Verified VOS Directory Record Summary */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Directory Record</Text>
          <Text style={styles.sectionCount}>vos_database.user</Text>
        </View>

        <View style={styles.recordCard}>
          <RecordRow label="Email" value={user.user_email} />
          <RecordRow label="Contact" value={user.user_contact || '—'} />
          <RecordRow
            label="Location"
            value={[user.user_brgy, user.user_city, user.user_province].filter(Boolean).join(', ')}
          />
          <RecordRow label="Date of Hire" value={user.user_dateOfHire || '—'} />
          <RecordRow label="RF / Biometric" value={[user.rf_id, user.biometric_id].filter(Boolean).join(' · ') || '—'} />
          <RecordRow label="Iris Auth" value={hasIris ? 'Registered' : 'Not registered'} isLast />
        </View>
      </ScrollView>
    </SafeAreaView>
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
  safeArea: {
    flex: 1,
    backgroundColor: colors.ground,
  },
  splashContainer: {
    flex: 1,
    backgroundColor: colors.ground,
    alignItems: 'center',
    justifyContent: 'center',
  },
  splashSpinner: {
    marginTop: spacing.lg,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    backgroundColor: colors.surface,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: -0.3,
    color: colors.ink,
  },
  headerSub: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.9,
    color: colors.inkMuted,
    marginTop: 1,
  },
  signOutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.ground,
  },
  signOutBtnPressed: {
    backgroundColor: colors.surfaceSubtle,
  },
  signOutText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.inkSecondary,
  },
  scrollContent: {
    padding: spacing.xl,
    gap: spacing.lg,
    maxWidth: 640,
    width: '100%',
    alignSelf: 'center',
  },
  profileCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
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
    backgroundColor: colors.brand,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.inkOnBrand,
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
  profileId: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.inkMuted,
    marginTop: 3,
    fontVariant: ['tabular-nums'],
  },
  tagRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    paddingTop: spacing.xs,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  tagPrimary: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radius.sm,
    backgroundColor: colors.brandTint,
  },
  tagPrimaryText: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.7,
    color: colors.brand,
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
    color: '#92400E',
  },
  tagNeutral: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radius.sm,
    backgroundColor: colors.surfaceSubtle,
  },
  tagNeutralText: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.7,
    color: colors.inkSecondary,
  },
  metricsGrid: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  metricTile: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
  },
  metricLabel: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1,
    color: colors.inkMuted,
  },
  metricValue: {
    fontSize: 28,
    fontWeight: '800',
    letterSpacing: -1,
    color: colors.ink,
    marginTop: 6,
    fontVariant: ['tabular-nums'],
  },
  metricFoot: {
    fontSize: 12,
    color: colors.inkSecondary,
    marginTop: 4,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    marginTop: spacing.xs,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: -0.2,
    color: colors.ink,
  },
  sectionCount: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.inkMuted,
    fontVariant: ['tabular-nums'],
  },
  filterRow: {
    flexDirection: 'row',
    gap: 8,
    flexWrap: 'wrap',
  },
  filterChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  filterChipActive: {
    backgroundColor: colors.brand,
    borderColor: colors.brand,
  },
  filterChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.inkSecondary,
  },
  filterChipTextActive: {
    color: colors.inkOnBrand,
  },
  listCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  listRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    padding: spacing.lg,
    gap: 12,
  },
  listRowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  itemDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginTop: 6,
  },
  itemBody: {
    flex: 1,
  },
  itemTitleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 3,
  },
  itemCode: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.6,
    color: colors.inkMuted,
    fontVariant: ['tabular-nums'],
  },
  itemTime: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.inkMuted,
    fontVariant: ['tabular-nums'],
  },
  itemTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.ink,
  },
  itemLocation: {
    fontSize: 12,
    color: colors.inkSecondary,
    marginTop: 2,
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
});
