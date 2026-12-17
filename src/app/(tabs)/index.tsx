import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  AlertCircle,
  CheckCircle2,
  CheckSquare,
  ChevronRight,
  LocateFixed,
  LogOut,
  MapPin,
  RefreshCw,
} from 'lucide-react-native';
import { router } from 'expo-router';

import { ActivityFeed } from '../../components/ActivityFeed';
import { AttendanceHistory } from '../../components/AttendanceHistory';
import { useActivities } from '../../context/ActivityContext';
import { useAttendance } from '../../context/AttendanceContext';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { cardElevation, radius, spacing, textFont, type ThemeColors } from '../../theme/tokens';
import { formatTimeDisplay, getLocalDateString } from '../../types/attendance';
import { getUserFullName } from '../../types/user';

function formatLiveClock(date: Date): string {
  const h = date.getHours();
  const m = String(date.getMinutes()).padStart(2, '0');
  const s = String(date.getSeconds()).padStart(2, '0');
  const suffix = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${m}:${s} ${suffix}`;
}

function formatFriendlyDate(date: Date): string {
  return date.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
}

export default function HomeTabScreen() {
  const { session } = useAuth();
  const { activities } = useActivities();
  const { colors, isDark } = useTheme();
  const styles = useMemo(() => createStyles(colors, isDark), [colors, isDark]);
  const {
    todayLog,
    attendanceHistory,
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
  const todayStr = getLocalDateString(now);
  const todayTasks = activities.filter((a) => {
    const schedDay = (a.scheduled_for || '').slice(0, 10);
    const loggedDay = (a.activity_time || '').slice(0, 10);
    return schedDay ? schedDay === todayStr : loggedDay === todayStr;
  });
  const todayDone = todayTasks.filter((a) => a.status === 'completed').length;
  const todayPending = todayTasks.length - todayDone;

  const shiftLabel = isTimedIn
    ? 'On duty'
    : isCompletedToday
      ? 'Shift ended'
      : 'Off duty';

  return (
    <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
      {/* Clean Employee Greeting */}
      <View style={styles.greetingRow}>
        <View style={styles.greetingText}>
          <Text style={styles.name}>{fullName}</Text>
          <Text style={styles.meta}>{user.user_position || user.role}</Text>
        </View>
        <Pressable
          onPress={refreshToday}
          disabled={isLoading}
          hitSlop={10}
          style={({ pressed }) => [styles.refreshBtn, pressed && styles.refreshBtnPressed]}
          accessibilityLabel="Refresh attendance"
        >
          {isLoading ? (
            <ActivityIndicator size="small" color={colors.accent} />
          ) : (
            <RefreshCw size={18} color={colors.inkSecondary} strokeWidth={1.85} />
          )}
        </Pressable>
      </View>

      {/* Attendance Sheet — Clean, Borderless Elevation */}
      <View style={styles.heroCard}>
        <View style={styles.cardTopRow}>
          <Text style={styles.dateLabel}>{formatFriendlyDate(now)}</Text>
          <View style={styles.statusInline}>
            <View
              style={[
                styles.statusDot,
                isTimedIn && { backgroundColor: colors.success },
                isCompletedToday && { backgroundColor: colors.inkMuted },
              ]}
            />
            <Text
              style={[
                styles.statusText,
                isTimedIn && { color: colors.success },
              ]}
            >
              {shiftLabel}
            </Text>
          </View>
        </View>

        <Text style={styles.liveClock}>{formatLiveClock(now)}</Text>

        <View style={styles.divider} />

        {/* Clean 2-Column Punch Readout (directly on sheet, no nested box) */}
        <View style={styles.punchRow}>
          <View style={styles.punchCell}>
            <Text style={styles.punchLabel}>Time in</Text>
            <Text style={styles.punchValue}>{formatTimeDisplay(todayLog?.time_in)}</Text>
          </View>
          <View style={styles.punchDivider} />
          <View style={styles.punchCell}>
            <Text style={styles.punchLabel}>Time out</Text>
            <Text style={styles.punchValue}>{formatTimeDisplay(todayLog?.time_out)}</Text>
          </View>
        </View>

        {/* GPS Warning */}
        {gpsWarning && (
          <View style={styles.warningBox}>
            <MapPin size={16} color={colors.danger} strokeWidth={2} />
            <View style={styles.warningBody}>
              <Text style={styles.warningTitle}>GPS required</Text>
              <Text style={styles.warningText}>{gpsWarning}</Text>
            </View>
            <Pressable onPress={retryGps} hitSlop={6} style={styles.retryChip}>
              <Text style={styles.retryChipText}>Retry</Text>
            </Pressable>
          </View>
        )}

        {actionError && (
          <View style={styles.warningBox}>
            <AlertCircle size={16} color={colors.danger} strokeWidth={2} />
            <View style={styles.warningBody}>
              <Text style={styles.warningTitle}>Sync issue</Text>
              <Text style={styles.warningText}>{actionError}</Text>
            </View>
          </View>
        )}

        {/* Primary Action */}
        {!isTimedIn && !isCompletedToday && (
          <View style={styles.actionBlock}>
            <Pressable
              onPress={timeIn}
              disabled={isPunching}
              style={({ pressed }) => [
                styles.primaryBtn,
                pressed && !isPunching && styles.btnPressed,
                isPunching && styles.btnDisabled,
              ]}
              accessibilityRole="button"
              accessibilityLabel="Time In"
            >
              {isPunching ? (
                <ActivityIndicator size="small" color={colors.inkOnBrand} />
              ) : (
                <>
                  <LocateFixed size={18} color={colors.inkOnBrand} strokeWidth={2.1} />
                  <Text style={styles.primaryBtnText}>Time In</Text>
                </>
              )}
            </Pressable>
            <Text style={styles.gpsNotice}>
              Location stays active while you are timed in.
            </Text>
          </View>
        )}

        {isTimedIn && (
          <Pressable
            onPress={timeOut}
            disabled={isPunching}
            style={({ pressed }) => [
              styles.timeOutBtn,
              pressed && !isPunching && styles.btnPressed,
              isPunching && styles.btnDisabled,
            ]}
            accessibilityRole="button"
            accessibilityLabel="Time Out"
          >
            {isPunching ? (
              <ActivityIndicator size="small" color={colors.inkOnBrand} />
            ) : (
              <>
                <LogOut size={17} color={colors.inkOnBrand} strokeWidth={2.1} />
                <Text style={styles.timeOutBtnText}>Time Out</Text>
              </>
            )}
          </Pressable>
        )}

        {isCompletedToday && todayLog && (
          <View style={styles.completedBar}>
            <CheckCircle2 size={16} color={colors.success} strokeWidth={2} />
            <Text style={styles.completedText}>
              Shift completed · {todayLog.status}
            </Text>
          </View>
        )}
      </View>

      {/* Live GPS Strip — Single Elevated Surface, Hairline Dividers */}
      {(isTimedIn || movementTrail.length > 0) && (
        <Pressable
          onPress={() => router.replace('/monitor')}
          style={({ pressed }) => [styles.gpsCard, pressed && { opacity: 0.88 }]}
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
                {gpsActive ? 'Live GPS tracking' : 'Today’s GPS trail'}
              </Text>
            </View>
            <View style={styles.gpsViewLink}>
              <Text style={styles.gpsViewText}>Open map</Text>
              <ChevronRight size={15} color={colors.accent} strokeWidth={2} />
            </View>
          </View>

          <View style={styles.gpsStatsRow}>
            <View style={styles.gpsStat}>
              <Text style={styles.gpsStatValue}>{movementTrail.length}</Text>
              <Text style={styles.gpsStatLabel}>Points</Text>
            </View>
            <View style={styles.statSep} />
            <View style={styles.gpsStat}>
              <Text style={styles.gpsStatValue}>
                {totalDistanceMeters >= 1000
                  ? `${(totalDistanceMeters / 1000).toFixed(2)} km`
                  : `${totalDistanceMeters} m`}
              </Text>
              <Text style={styles.gpsStatLabel}>Distance</Text>
            </View>
            <View style={styles.statSep} />
            <View style={styles.gpsStat}>
              <Text style={styles.gpsStatValue}>
                {currentCoords?.accuracy ? `±${Math.round(currentCoords.accuracy)}m` : '—'}
              </Text>
              <Text style={styles.gpsStatLabel}>Accuracy</Text>
            </View>
          </View>
        </Pressable>
      )}

      {/* Today's Tasks Quick Access Sheet */}
      <Pressable
        onPress={() => router.replace('/tasks')}
        style={({ pressed }) => [styles.todayTasksCard, pressed && { opacity: 0.88 }]}
        accessibilityRole="button"
        accessibilityLabel="View all tasks for today"
      >
        <View style={styles.todayTasksLeft}>
          <View style={styles.todayTasksIcon}>
            <CheckSquare size={18} color={colors.accent} strokeWidth={1.9} />
          </View>
          <View style={styles.todayTasksText}>
            <Text style={styles.todayTasksTitle}>Today’s tasks</Text>
            <Text style={styles.todayTasksSub}>
              {todayTasks.length === 0
                ? 'No tasks scheduled for today'
                : `${todayPending} pending · ${todayDone} completed`}
            </Text>
          </View>
        </View>
        <View style={styles.gpsViewLink}>
          <Text style={styles.gpsViewText}>View</Text>
          <ChevronRight size={15} color={colors.accent} strokeWidth={2} />
        </View>
      </Pressable>

      {/* Logged Tasks & Activities */}
      <ActivityFeed activities={activities} />

      {/* Attendance Log History */}
      <AttendanceHistory logs={attendanceHistory} activities={activities} />
    </ScrollView>
  );
}

const createStyles = (colors: ThemeColors, isDark: boolean) =>
  StyleSheet.create({
    container: {
      paddingHorizontal: spacing.lg,
      paddingTop: spacing.xs,
      paddingBottom: spacing.xl,
      gap: 20,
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
    name: {
      fontSize: 22,
      ...textFont('semibold'),
      letterSpacing: -0.4,
      color: colors.ink,
    },
    meta: {
      fontSize: 13,
      ...textFont('regular'),
      color: colors.inkSecondary,
      marginTop: 2,
    },
    refreshBtn: {
      width: 36,
      height: 36,
      borderRadius: radius.pill,
      alignItems: 'center',
      justifyContent: 'center',
    },
    refreshBtnPressed: {
      backgroundColor: colors.surfaceSubtle,
    },
    heroCard: {
      backgroundColor: colors.surface,
      borderRadius: radius.xl,
      padding: 20,
      gap: 16,
      ...cardElevation(isDark),
    },
    cardTopRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    dateLabel: {
      fontSize: 13,
      fontWeight: '500',
      color: colors.inkSecondary,
    },
    statusInline: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    statusDot: {
      width: 7,
      height: 7,
      borderRadius: 4,
      backgroundColor: colors.inkMuted,
    },
    statusText: {
      fontSize: 13,
      fontWeight: '600',
      color: colors.inkSecondary,
    },
    liveClock: {
      fontSize: 34,
      ...textFont('semibold'),
      letterSpacing: -1,
      color: colors.ink,
      fontVariant: ['tabular-nums'],
      marginTop: -6,
    },
    divider: {
      height: StyleSheet.hairlineWidth,
      backgroundColor: colors.borderStrong,
    },
    punchRow: {
      flexDirection: 'row',
      alignItems: 'center',
    },
    punchCell: {
      flex: 1,
      gap: 3,
    },
    punchDivider: {
      width: StyleSheet.hairlineWidth,
      height: 32,
      backgroundColor: colors.borderStrong,
      marginHorizontal: spacing.lg,
    },
    punchLabel: {
      fontSize: 12,
      ...textFont('medium'),
      color: colors.inkMuted,
    },
    punchValue: {
      fontSize: 16,
      ...textFont('semibold'),
      color: colors.ink,
      fontVariant: ['tabular-nums'],
    },
    warningBox: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: 10,
      padding: 12,
      borderRadius: radius.md,
      backgroundColor: colors.dangerTint,
    },
    warningBody: {
      flex: 1,
    },
    warningTitle: {
      fontSize: 13,
      fontWeight: '600',
      color: colors.danger,
    },
    warningText: {
      fontSize: 12,
      lineHeight: 17,
      color: colors.ink,
      marginTop: 2,
    },
    retryChip: {
      paddingHorizontal: 10,
      paddingVertical: 5,
      borderRadius: radius.pill,
      backgroundColor: colors.dangerSolid,
      alignSelf: 'center',
    },
    retryChipText: {
      fontSize: 12,
      fontWeight: '600',
      color: colors.inkOnBrand,
    },
    actionBlock: {
      gap: 8,
    },
    primaryBtn: {
      height: 50,
      borderRadius: radius.md,
      backgroundColor: isDark ? colors.brandMuted : colors.brand,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
    },
    primaryBtnText: {
      fontSize: 15,
      ...textFont('semibold'),
      color: colors.inkOnBrand,
    },
    timeOutBtn: {
      height: 50,
      borderRadius: radius.md,
      backgroundColor: colors.dangerSolid,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
    },
    timeOutBtnText: {
      fontSize: 15,
      ...textFont('semibold'),
      color: colors.inkOnBrand,
    },
    btnPressed: {
      opacity: 0.88,
      transform: [{ scale: 0.99 }],
    },
    btnDisabled: {
      opacity: 0.6,
    },
    gpsNotice: {
      fontSize: 12,
      color: colors.inkMuted,
      textAlign: 'center',
    },
    completedBar: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 7,
      paddingVertical: 10,
      borderRadius: radius.md,
      backgroundColor: colors.successTint,
    },
    completedText: {
      fontSize: 13,
      fontWeight: '600',
      color: colors.success,
    },
    gpsCard: {
      backgroundColor: colors.surface,
      borderRadius: radius.xl,
      padding: 18,
      gap: 14,
      ...cardElevation(isDark),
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
      width: 7,
      height: 7,
      borderRadius: 4,
    },
    gpsTitle: {
      fontSize: 14,
      fontWeight: '600',
      color: colors.ink,
    },
    gpsViewLink: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 2,
    },
    gpsViewText: {
      fontSize: 13,
      fontWeight: '600',
      color: colors.accent,
    },
    gpsStatsRow: {
      flexDirection: 'row',
      alignItems: 'center',
    },
    gpsStat: {
      flex: 1,
      gap: 2,
    },
    statSep: {
      width: StyleSheet.hairlineWidth,
      height: 28,
      backgroundColor: colors.borderStrong,
      marginHorizontal: spacing.md,
    },
    gpsStatValue: {
      fontSize: 16,
      fontWeight: '600',
      color: colors.ink,
      fontVariant: ['tabular-nums'],
    },
    gpsStatLabel: {
      fontSize: 12,
      color: colors.inkMuted,
    },
    todayTasksCard: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      backgroundColor: colors.surface,
      borderRadius: radius.xl,
      padding: 16,
      gap: 12,
      ...cardElevation(isDark),
    },
    todayTasksLeft: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      flex: 1,
    },
    todayTasksIcon: {
      width: 38,
      height: 38,
      borderRadius: radius.md,
      backgroundColor: colors.accentTint,
      alignItems: 'center',
      justifyContent: 'center',
    },
    todayTasksText: {
      flex: 1,
      gap: 2,
    },
    todayTasksTitle: {
      fontSize: 14,
      ...textFont('semibold'),
      color: colors.ink,
    },
    todayTasksSub: {
      fontSize: 12,
      color: colors.inkSecondary,
      fontVariant: ['tabular-nums'],
    },
  });
