import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';

import { useActivities } from '../../context/ActivityContext';
import { useAttendance } from '../../context/AttendanceContext';
import { useAuth } from '../../context/AuthContext';
import { colors, radius, spacing } from '../../theme/tokens';
import { formatTimeDisplay, getLocalDateString } from '../../types/attendance';
import { getUserFullName } from '../../types/user';

function formatLiveClock(date: Date): string {
  const h = date.getHours();
  const m = String(date.getMinutes()).padStart(2, '0');
  const s = String(date.getSeconds()).padStart(2, '0');
  const suffix = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${String(h12).padStart(2, '0')}:${m}:${s} ${suffix}`;
}

export default function HomeTabScreen() {
  const { session } = useAuth();
  const { activities } = useActivities();
  const {
    todayLog,
    isTimedIn,
    isCompletedToday,
    isLoading,
    isPunching,
    gpsActive,
    gpsWarning,
    actionError,
    currentCoords,
    movementTrail,
    totalDistanceMeters,
    refreshToday,
    timeIn,
    timeOut,
    retryGps,
  } = useAttendance();

  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  if (!session) return null;

  const { user } = session;
  const fullName = getUserFullName(user);
  const todayDate = getLocalDateString(now);

  const shiftLabel = isTimedIn
    ? 'ON DUTY · GPS ACTIVE'
    : isCompletedToday
      ? 'SHIFT COMPLETED'
      : 'NOT TIMED IN';

  return (
    <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
      {/* Employee Header Strip */}
      <View style={styles.greetingRow}>
        <View style={styles.greetingText}>
          <Text style={styles.kicker}>EMPLOYEE</Text>
          <Text style={styles.name}>{fullName}</Text>
          <Text style={styles.meta}>
            {user.user_position || user.role} · ID #{user.user_id}
          </Text>
        </View>
        <Pressable
          onPress={refreshToday}
          disabled={isLoading}
          style={({ pressed }) => [styles.refreshBtn, pressed && styles.refreshBtnPressed]}
          accessibilityLabel="Refresh attendance"
        >
          {isLoading ? (
            <ActivityIndicator size="small" color={colors.brand} />
          ) : (
            <Ionicons name="refresh-outline" size={18} color={colors.inkSecondary} />
          )}
        </Pressable>
      </View>

      {/* Main Attendance Card */}
      <View style={styles.card}>
        <View style={styles.cardTopRow}>
          <View>
            <Text style={styles.dateLabel}>{todayDate}</Text>
            <Text style={styles.liveClock}>{formatLiveClock(now)}</Text>
          </View>
          <View
            style={[
              styles.statusPill,
              isTimedIn && styles.statusPillActive,
              isCompletedToday && styles.statusPillDone,
            ]}
          >
            <View
              style={[
                styles.statusDot,
                isTimedIn && { backgroundColor: colors.success },
                isCompletedToday && { backgroundColor: colors.inkMuted },
              ]}
            />
            <Text
              style={[
                styles.statusPillText,
                isTimedIn && { color: colors.brand },
              ]}
            >
              {shiftLabel}
            </Text>
          </View>
        </View>

        {/* Time In / Time Out Readout */}
        <View style={styles.punchGrid}>
          <View style={styles.punchCell}>
            <Text style={styles.punchLabel}>TIME IN</Text>
            <Text style={styles.punchValue}>{formatTimeDisplay(todayLog?.time_in)}</Text>
          </View>
          <View style={styles.punchDivider} />
          <View style={styles.punchCell}>
            <Text style={styles.punchLabel}>TIME OUT</Text>
            <Text style={styles.punchValue}>{formatTimeDisplay(todayLog?.time_out)}</Text>
          </View>
        </View>

        {/* GPS Requirement / Warning Banner */}
        {gpsWarning && (
          <View style={styles.warningBox}>
            <Ionicons name="location-outline" size={18} color={colors.danger} />
            <View style={styles.warningBody}>
              <Text style={styles.warningTitle}>GPS Required</Text>
              <Text style={styles.warningText}>{gpsWarning}</Text>
            </View>
            <Pressable onPress={retryGps} style={styles.retryChip}>
              <Text style={styles.retryChipText}>Check GPS</Text>
            </Pressable>
          </View>
        )}

        {actionError && (
          <View style={styles.warningBox}>
            <Ionicons name="alert-circle-outline" size={18} color={colors.danger} />
            <View style={styles.warningBody}>
              <Text style={styles.warningTitle}>Sync Error</Text>
              <Text style={styles.warningText}>{actionError}</Text>
            </View>
          </View>
        )}

        {/* Primary Action Button */}
        {!isTimedIn && !isCompletedToday && (
          <View style={styles.actionBlock}>
            <Pressable
              onPress={timeIn}
              disabled={isPunching}
              style={({ pressed }) => [
                styles.primaryBtn,
                pressed && !isPunching && styles.primaryBtnPressed,
                isPunching && styles.btnDisabled,
              ]}
              accessibilityRole="button"
              accessibilityLabel="Time In"
            >
              {isPunching ? (
                <ActivityIndicator size="small" color={colors.inkOnBrand} />
              ) : (
                <>
                  <Ionicons name="locate-outline" size={19} color={colors.inkOnBrand} />
                  <Text style={styles.primaryBtnText}>Time In</Text>
                </>
              )}
            </Pressable>
            <Text style={styles.gpsNotice}>
              GPS must be turned ON to Time In and will remain active to track movements until Time Out.
            </Text>
          </View>
        )}

        {isTimedIn && (
          <View style={styles.actionBlock}>
            <Pressable
              onPress={timeOut}
              disabled={isPunching}
              style={({ pressed }) => [
                styles.timeOutBtn,
                pressed && !isPunching && styles.timeOutBtnPressed,
                isPunching && styles.btnDisabled,
              ]}
              accessibilityRole="button"
              accessibilityLabel="Time Out"
            >
              {isPunching ? (
                <ActivityIndicator size="small" color={colors.surface} />
              ) : (
                <>
                  <Ionicons name="log-out-outline" size={19} color={colors.surface} />
                  <Text style={styles.timeOutBtnText}>Time Out</Text>
                </>
              )}
            </Pressable>
          </View>
        )}

        {isCompletedToday && todayLog && (
          <View style={styles.completedBar}>
            <Ionicons name="checkmark-circle-outline" size={18} color={colors.brand} />
            <Text style={styles.completedText}>
              Attendance logged ({todayLog.status} · {todayLog.approve_status})
            </Text>
          </View>
        )}
      </View>

      {/* Live GPS Movement Status Card (visible when timed in or has points today) */}
      {(isTimedIn || movementTrail.length > 0) && (
        <Pressable
          onPress={() => router.replace('/monitor')}
          style={({ pressed }) => [styles.gpsCard, pressed && styles.gpsCardPressed]}
        >
          <View style={styles.gpsHeader}>
            <View style={styles.gpsTitleRow}>
              <View
                style={[
                  styles.gpsLiveDot,
                  { backgroundColor: gpsActive ? colors.success : colors.inkMuted },
                ]}
              />
              <Text style={styles.gpsTitle}>
                {gpsActive ? 'Live GPS Tracking Active' : 'Today’s GPS Trail'}
              </Text>
            </View>
            <View style={styles.gpsViewLink}>
              <Text style={styles.gpsViewText}>Trail</Text>
              <Ionicons name="chevron-forward" size={14} color={colors.brand} />
            </View>
          </View>

          <View style={styles.gpsStatsRow}>
            <View style={styles.gpsStat}>
              <Text style={styles.gpsStatLabel}>POINTS</Text>
              <Text style={styles.gpsStatValue}>{movementTrail.length}</Text>
            </View>
            <View style={styles.gpsStat}>
              <Text style={styles.gpsStatLabel}>MOVEMENT</Text>
              <Text style={styles.gpsStatValue}>
                {totalDistanceMeters >= 1000
                  ? `${(totalDistanceMeters / 1000).toFixed(2)} km`
                  : `${totalDistanceMeters} m`}
              </Text>
            </View>
            <View style={styles.gpsStat}>
              <Text style={styles.gpsStatLabel}>ACCURACY</Text>
              <Text style={styles.gpsStatValue}>
                {currentCoords?.accuracy ? `±${Math.round(currentCoords.accuracy)}m` : '—'}
              </Text>
            </View>
          </View>

          {currentCoords && (
            <Text style={styles.coordsLine}>
              {currentCoords.latitude.toFixed(6)}, {currentCoords.longitude.toFixed(6)}
            </Text>
          )}
        </Pressable>
      )}

      {/* Logged Activities (only real user-submitted activities) */}
      {activities.length > 0 && (
        <View style={styles.activitiesSection}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Logged Activities</Text>
            <Text style={styles.sectionCount}>{activities.length}</Text>
          </View>
          <View style={styles.activitiesCard}>
            {activities.map((act, idx) => (
              <View
                key={String(act.activity_id)}
                style={[
                  styles.activityRow,
                  idx < activities.length - 1 && styles.activityRowBorder,
                ]}
              >
                <View style={styles.activityTop}>
                  <Text style={styles.activityName}>{act.name}</Text>
                  <Text style={styles.activityTime}>{act.activity_time}</Text>
                </View>
                <Text style={styles.activityReq}>Requested by {act.requested_by}</Text>
                {Boolean(act.description) && (
                  <Text style={styles.activityDesc} numberOfLines={2}>
                    {act.description}
                  </Text>
                )}
                <View style={styles.activityMetaRow}>
                  {act.latitude !== null && act.longitude !== null && (
                    <Text style={styles.activityMeta}>
                      {act.latitude.toFixed(5)}, {act.longitude.toFixed(5)}
                    </Text>
                  )}
                  {act.attachment_name && (
                    <Text style={styles.activityAttach}> · {act.attachment_name}</Text>
                  )}
                </View>
              </View>
            ))}
          </View>
        </View>
      )}
    </ScrollView>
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
  greetingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  greetingText: {
    flex: 1,
  },
  kicker: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1.1,
    color: colors.inkMuted,
  },
  name: {
    fontSize: 20,
    fontWeight: '700',
    letterSpacing: -0.4,
    color: colors.ink,
    marginTop: 2,
  },
  meta: {
    fontSize: 12,
    color: colors.inkSecondary,
    marginTop: 2,
    fontVariant: ['tabular-nums'],
  },
  refreshBtn: {
    width: 38,
    height: 38,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  refreshBtnPressed: {
    backgroundColor: colors.surfaceSubtle,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    gap: spacing.lg,
  },
  cardTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  dateLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.8,
    color: colors.inkMuted,
    fontVariant: ['tabular-nums'],
  },
  liveClock: {
    fontSize: 26,
    fontWeight: '800',
    letterSpacing: -0.8,
    color: colors.ink,
    marginTop: 2,
    fontVariant: ['tabular-nums'],
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: radius.sm,
    backgroundColor: colors.surfaceSubtle,
  },
  statusPillActive: {
    backgroundColor: colors.brandTint,
  },
  statusPillDone: {
    backgroundColor: colors.surfaceSubtle,
  },
  statusDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: colors.inkMuted,
  },
  statusPillText: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.6,
    color: colors.inkSecondary,
  },
  punchGrid: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.ground,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingVertical: 14,
  },
  punchCell: {
    flex: 1,
    alignItems: 'center',
    gap: 4,
  },
  punchDivider: {
    width: 1,
    height: 30,
    backgroundColor: colors.border,
  },
  punchLabel: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1,
    color: colors.inkMuted,
  },
  punchValue: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.ink,
    fontVariant: ['tabular-nums'],
  },
  warningBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    padding: 12,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.dangerBorder,
    backgroundColor: colors.dangerTint,
  },
  warningBody: {
    flex: 1,
  },
  warningTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.danger,
  },
  warningText: {
    fontSize: 12,
    lineHeight: 17,
    color: colors.inkSecondary,
    marginTop: 2,
  },
  retryChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radius.sm,
    backgroundColor: colors.danger,
    alignSelf: 'center',
  },
  retryChipText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.surface,
  },
  actionBlock: {
    gap: 10,
  },
  primaryBtn: {
    height: 50,
    borderRadius: radius.md,
    backgroundColor: colors.brand,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  primaryBtnPressed: {
    backgroundColor: colors.brandPressed,
    transform: [{ scale: 0.99 }],
  },
  primaryBtnText: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.inkOnBrand,
  },
  timeOutBtn: {
    height: 50,
    borderRadius: radius.md,
    backgroundColor: colors.danger,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  timeOutBtnPressed: {
    opacity: 0.9,
    transform: [{ scale: 0.99 }],
  },
  timeOutBtnText: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.surface,
  },
  btnDisabled: {
    opacity: 0.65,
  },
  gpsNotice: {
    fontSize: 12,
    lineHeight: 17,
    color: colors.inkMuted,
    textAlign: 'center',
  },
  completedBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 11,
    borderRadius: radius.md,
    backgroundColor: colors.brandTint,
  },
  completedText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.brand,
  },
  gpsCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    gap: spacing.md,
  },
  gpsCardPressed: {
    backgroundColor: colors.ground,
  },
  gpsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  gpsTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  gpsLiveDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  gpsTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.ink,
  },
  gpsViewLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  gpsViewText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.brand,
  },
  gpsStatsRow: {
    flexDirection: 'row',
    gap: 12,
  },
  gpsStat: {
    flex: 1,
    backgroundColor: colors.ground,
    borderRadius: radius.sm,
    padding: 10,
    borderWidth: 1,
    borderColor: colors.border,
  },
  gpsStatLabel: {
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 0.9,
    color: colors.inkMuted,
  },
  gpsStatValue: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.ink,
    marginTop: 3,
    fontVariant: ['tabular-nums'],
  },
  coordsLine: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.inkMuted,
    fontVariant: ['tabular-nums'],
  },
  activitiesSection: {
    gap: spacing.sm,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.ink,
  },
  sectionCount: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.inkMuted,
    fontVariant: ['tabular-nums'],
  },
  activitiesCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  activityRow: {
    padding: spacing.md,
    gap: 3,
  },
  activityRowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  activityTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  activityName: {
    flex: 1,
    fontSize: 14,
    fontWeight: '700',
    color: colors.ink,
  },
  activityTime: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.inkMuted,
    fontVariant: ['tabular-nums'],
  },
  activityReq: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.brand,
  },
  activityDesc: {
    fontSize: 12,
    lineHeight: 17,
    color: colors.inkSecondary,
    marginTop: 2,
  },
  activityMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
  },
  activityMeta: {
    fontSize: 11,
    color: colors.inkMuted,
    fontVariant: ['tabular-nums'],
  },
  activityAttach: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.inkSecondary,
  },
});
