import React, { useEffect, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import {
  AlertTriangle,
  Car,
  Footprints,
  LocateFixed,
  PauseCircle,
} from 'lucide-react-native';

import { EmptyState } from '../../components/EmptyState';
import { GpsTrackMap } from '../../components/GpsTrackMap';
import { useAttendance } from '../../context/AttendanceContext';
import { useTheme } from '../../context/ThemeContext';
import { cardElevation, radius, spacing, type ThemeColors } from '../../theme/tokens';
import { formatTimeDisplay } from '../../types/attendance';

function formatDistance(meters: number): string {
  if (meters >= 1000) return `${(meters / 1000).toFixed(2)} km`;
  return `${meters} m`;
}

function formatElapsed(
  timeIn: string | null | undefined,
  timeOut: string | null | undefined,
  nowMs: number
): string {
  if (!timeIn) return '00:00:00';
  const start = new Date(timeIn.replace(' ', 'T')).getTime();
  if (Number.isNaN(start)) return '00:00:00';
  const end = timeOut ? new Date(timeOut.replace(' ', 'T')).getTime() : nowMs;
  const secs = Math.max(0, Math.floor((end - start) / 1000));
  const h = Math.floor(secs / 3600);
  const m = Math.floor((secs % 3600) / 60);
  const s = secs % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export default function MonitorTabScreen() {
  const { colors, isDark } = useTheme();
  const styles = useMemo(() => createStyles(colors, isDark), [colors, isDark]);
  const {
    todayLog,
    isTimedIn,
    gpsActive,
    currentCoords,
    currentSpeedKmh,
    currentMode,
    maxSpeedKmh,
    vehicleDistanceMeters,
    walkingDistanceMeters,
    movementTrail,
    trackingGaps,
    totalDistanceMeters,
    pendingSyncCount,
  } = useAttendance();

  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    if (!isTimedIn) return;
    const t = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(t);
  }, [isTimedIn]);

  const reversedTrail = [...movementTrail].reverse();

  const modeBadge =
    currentMode === 'VEHICLE'
      ? { label: 'In vehicle', color: colors.warning, Icon: Car }
      : currentMode === 'WALKING'
        ? { label: 'Walking', color: colors.accent, Icon: Footprints }
        : { label: 'Stationary', color: colors.inkSecondary, Icon: PauseCircle };

  const totalForRatio = Math.max(1, vehicleDistanceMeters + walkingDistanceMeters);
  const vehiclePct = Math.round((vehicleDistanceMeters / totalForRatio) * 100);
  const walkPct = 100 - vehiclePct;

  return (
    <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
      {movementTrail.length === 0 ? (
        <EmptyState
          Icon={LocateFixed}
          title="No GPS route yet"
          description="Time In from Home with GPS enabled to start live route and movement tracking."
        />
      ) : (
        <>
          <GpsTrackMap
            points={movementTrail}
            currentCoords={currentCoords}
            isLive={isTimedIn && gpsActive}
            height={290}
          />

          {/* Clean Telemetry Sheet — Hairline Dividers, No Nested Boxes */}
          <View style={styles.telemetryCard}>
            <View style={styles.telemetryHeader}>
              <View style={styles.statusRow}>
                <View
                  style={[
                    styles.dot,
                    { backgroundColor: isTimedIn && gpsActive ? colors.success : colors.inkMuted },
                  ]}
                />
                <Text style={styles.telemetryTitle}>
                  {isTimedIn && gpsActive ? 'Live telemetry' : 'Shift summary'}
                </Text>
              </View>

              <View style={styles.modeInline}>
                <modeBadge.Icon size={14} color={modeBadge.color} strokeWidth={2} />
                <Text style={[styles.modeText, { color: modeBadge.color }]}>
                  {modeBadge.label}
                </Text>
              </View>
            </View>

            <View style={styles.hDivider} />

            <View style={styles.gridRow}>
              <View style={styles.metricCell}>
                <Text style={styles.metricValue}>{formatDistance(totalDistanceMeters)}</Text>
                <Text style={styles.metricLabel}>Distance</Text>
              </View>
              <View style={styles.vDivider} />
              <View style={styles.metricCell}>
                <Text style={styles.metricValue}>
                  {formatElapsed(todayLog?.time_in, todayLog?.time_out, nowMs)}
                </Text>
                <Text style={styles.metricLabel}>Elapsed</Text>
              </View>
            </View>

            <View style={styles.hDivider} />

            <View style={styles.gridRow}>
              <View style={styles.metricCell}>
                <Text style={styles.metricValue}>{currentSpeedKmh.toFixed(1)} km/h</Text>
                <Text style={styles.metricLabel}>Current speed</Text>
              </View>
              <View style={styles.vDivider} />
              <View style={styles.metricCell}>
                <Text style={styles.metricValue}>{maxSpeedKmh.toFixed(1)} km/h</Text>
                <Text style={styles.metricLabel}>Max speed</Text>
              </View>
            </View>

            <View style={styles.splitBlock}>
              <View style={styles.splitLabels}>
                <View style={styles.splitItem}>
                  <Car size={13} color={colors.warning} strokeWidth={1.9} />
                  <Text style={styles.splitText}>
                    Vehicle · {formatDistance(vehicleDistanceMeters)}
                  </Text>
                </View>
                <View style={styles.splitItem}>
                  <Footprints size={13} color={colors.accent} strokeWidth={1.9} />
                  <Text style={styles.splitText}>
                    Walking · {formatDistance(walkingDistanceMeters)}
                  </Text>
                </View>
              </View>
              <View style={styles.splitBarTrack}>
                {vehicleDistanceMeters > 0 && (
                  <View
                    style={[
                      styles.splitBarFill,
                      { width: `${vehiclePct}%`, backgroundColor: '#F59E0B' },
                    ]}
                  />
                )}
                {walkingDistanceMeters > 0 && (
                  <View
                    style={[
                      styles.splitBarFill,
                      { width: `${walkPct}%`, backgroundColor: '#2563EB' },
                    ]}
                  />
                )}
              </View>
            </View>

            <Text style={styles.syncFooter}>
              {movementTrail.length} points
              {pendingSyncCount > 0 ? ` · ${pendingSyncCount} queued` : ' · Synced'}
            </Text>
          </View>

          {trackingGaps.length > 0 && (
            <View style={styles.gapCard}>
              <View style={styles.gapHeader}>
                <AlertTriangle size={15} color={colors.warning} strokeWidth={2} />
                <Text style={styles.gapTitle}>
                  GPS / Signal gaps ({trackingGaps.length})
                </Text>
              </View>
              {trackingGaps.map((gap) => (
                <View key={gap.id} style={styles.gapRow}>
                  <Text style={styles.gapTime}>
                    {gap.reason === 'GPS_DISABLED_DURING_SHIFT' ? 'GPS Off · ' : ''}
                    {formatTimeDisplay(gap.startedAt)} – {formatTimeDisplay(gap.resumedAt)}
                  </Text>
                  <Text style={styles.gapDuration}>{gap.durationMinutes} min</Text>
                </View>
              ))}
            </View>
          )}

          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Waypoints</Text>
            <Text style={styles.sectionSub}>{reversedTrail.length} recorded</Text>
          </View>

          <View style={styles.listCard}>
            {reversedTrail.map((point, idx) => {
              const isVeh = point.mode === 'VEHICLE';
              const label =
                point.kind === 'TIME_IN'
                  ? 'Time in'
                  : point.kind === 'TIME_OUT'
                    ? 'Time out'
                    : isVeh
                      ? 'Vehicle'
                      : 'Walking';
              return (
                <View
                  key={point.id}
                  style={[styles.row, idx < reversedTrail.length - 1 && styles.rowBorder]}
                >
                  <View
                    style={[
                      styles.kindDot,
                      point.kind === 'TIME_IN' && { backgroundColor: colors.success },
                      point.kind === 'MOVE' && {
                        backgroundColor: isVeh ? '#F59E0B' : '#2563EB',
                      },
                      point.kind === 'TIME_OUT' && { backgroundColor: colors.danger },
                    ]}
                  />
                  <View style={styles.rowBody}>
                    <View style={styles.rowTop}>
                      <Text style={styles.kindLabel}>
                        {label}
                        {point.kind === 'MOVE' &&
                        typeof point.speedKmh === 'number' &&
                        point.speedKmh > 0
                          ? ` · ${point.speedKmh.toFixed(1)} km/h`
                          : ''}
                      </Text>
                      <Text style={styles.timeText}>{formatTimeDisplay(point.capturedAt)}</Text>
                    </View>
                    <Text style={styles.coordText}>
                      {point.latitude.toFixed(5)}, {point.longitude.toFixed(5)}
                      {point.distanceFromPrevMeters > 0
                        ? ` · +${point.distanceFromPrevMeters}m`
                        : ''}
                    </Text>
                  </View>
                </View>
              );
            })}
          </View>
        </>
      )}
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
    telemetryCard: {
      backgroundColor: colors.surface,
      borderRadius: radius.xl,
      padding: 18,
      gap: 14,
      ...cardElevation(isDark),
    },
    telemetryHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    statusRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    dot: {
      width: 7,
      height: 7,
      borderRadius: 4,
    },
    telemetryTitle: {
      fontSize: 15,
      fontWeight: '600',
      color: colors.ink,
    },
    modeInline: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
    },
    modeText: {
      fontSize: 13,
      fontWeight: '600',
    },
    hDivider: {
      height: StyleSheet.hairlineWidth,
      backgroundColor: colors.borderStrong,
    },
    vDivider: {
      width: StyleSheet.hairlineWidth,
      height: 36,
      backgroundColor: colors.borderStrong,
      marginHorizontal: spacing.md,
    },
    gridRow: {
      flexDirection: 'row',
      alignItems: 'center',
    },
    metricCell: {
      flex: 1,
      gap: 2,
    },
    metricValue: {
      fontSize: 20,
      fontWeight: '600',
      letterSpacing: -0.4,
      color: colors.ink,
      fontVariant: ['tabular-nums'],
    },
    metricLabel: {
      fontSize: 12,
      color: colors.inkMuted,
    },
    splitBlock: {
      gap: 6,
      paddingTop: 2,
    },
    splitLabels: {
      flexDirection: 'row',
      justifyContent: 'space-between',
    },
    splitItem: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
    },
    splitText: {
      fontSize: 12,
      color: colors.inkSecondary,
      fontVariant: ['tabular-nums'],
    },
    splitBarTrack: {
      height: 5,
      borderRadius: 3,
      backgroundColor: colors.surfaceSubtle,
      flexDirection: 'row',
      overflow: 'hidden',
    },
    splitBarFill: {
      height: '100%',
    },
    syncFooter: {
      fontSize: 12,
      color: colors.inkMuted,
      fontVariant: ['tabular-nums'],
    },
    gapCard: {
      backgroundColor: colors.warningTint,
      borderRadius: radius.lg,
      padding: 14,
      gap: 8,
    },
    gapHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 7,
    },
    gapTitle: {
      fontSize: 13,
      fontWeight: '600',
      color: colors.warning,
    },
    gapRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
    },
    gapTime: {
      fontSize: 12,
      color: colors.ink,
      fontVariant: ['tabular-nums'],
    },
    gapDuration: {
      fontSize: 12,
      fontWeight: '600',
      color: colors.warning,
      fontVariant: ['tabular-nums'],
    },
    sectionHeader: {
      flexDirection: 'row',
      alignItems: 'baseline',
      justifyContent: 'space-between',
    },
    sectionTitle: {
      fontSize: 16,
      fontWeight: '600',
      color: colors.ink,
    },
    sectionSub: {
      fontSize: 12,
      color: colors.inkMuted,
    },
    listCard: {
      backgroundColor: colors.surface,
      borderRadius: radius.xl,
      overflow: 'hidden',
      ...cardElevation(isDark),
    },
    row: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      padding: 14,
      gap: 12,
    },
    rowBorder: {
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: colors.borderStrong,
    },
    kindDot: {
      width: 8,
      height: 8,
      borderRadius: 4,
      marginTop: 5,
    },
    rowBody: {
      flex: 1,
      gap: 2,
    },
    rowTop: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
    },
    kindLabel: {
      fontSize: 13,
      fontWeight: '600',
      color: colors.ink,
      fontVariant: ['tabular-nums'],
    },
    timeText: {
      fontSize: 12,
      color: colors.inkMuted,
      fontVariant: ['tabular-nums'],
    },
    coordText: {
      fontSize: 12,
      color: colors.inkSecondary,
      fontVariant: ['tabular-nums'],
    },
  });
