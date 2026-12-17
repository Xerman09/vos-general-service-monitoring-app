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
import { radius, spacing, type ThemeColors } from '../../theme/tokens';
import { formatTimeDisplay } from '../../types/attendance';

function formatDistance(meters: number): string {
  if (meters >= 1000) return `${(meters / 1000).toFixed(2)} km`;
  return `${meters} m`;
}

function formatElapsed(timeIn: string | null | undefined, timeOut: string | null | undefined, nowMs: number): string {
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
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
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
      ? { label: 'IN VEHICLE', color: colors.accent, bg: colors.accentTint, border: colors.accentBorder, Icon: Car }
      : currentMode === 'WALKING'
        ? { label: 'WALKING', color: '#60A5FA', bg: colors.brandTint, border: 'rgba(59, 130, 246, 0.35)', Icon: Footprints }
        : { label: 'STATIONARY', color: colors.inkSecondary, bg: colors.surfaceElevated, border: colors.border, Icon: PauseCircle };

  const totalForRatio = Math.max(1, vehicleDistanceMeters + walkingDistanceMeters);
  const vehiclePct = Math.round((vehicleDistanceMeters / totalForRatio) * 100);
  const walkPct = 100 - vehiclePct;

  return (
    <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
      {movementTrail.length === 0 ? (
        <EmptyState
          Icon={LocateFixed}
          title="No GPS movement recorded today"
          description="Time In from the Home tab with GPS enabled to start Strava-style route and vehicle tracking."
        />
      ) : (
        <>
          {/* Strava-Style Color-Coded Live GPS Polyline Map */}
          <GpsTrackMap
            points={movementTrail}
            currentCoords={currentCoords}
            isLive={isTimedIn && gpsActive}
            height={300}
          />

          {/* Strava Live Telemetry Card */}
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
                  {isTimedIn && gpsActive ? 'Live Telemetry' : 'Shift Telemetry'}
                </Text>
              </View>

              <View
                style={[
                  styles.modePill,
                  { backgroundColor: modeBadge.bg, borderColor: modeBadge.border },
                ]}
              >
                <modeBadge.Icon size={12} color={modeBadge.color} strokeWidth={2.2} />
                <Text style={[styles.modeText, { color: modeBadge.color }]}>
                  {modeBadge.label}
                </Text>
              </View>
            </View>

            {/* 2x2 Strava Metrics Grid */}
            <View style={styles.gridRow}>
              <View style={styles.metricTile}>
                <Text style={styles.metricLabel}>DISTANCE</Text>
                <Text style={styles.metricValue}>{formatDistance(totalDistanceMeters)}</Text>
              </View>
              <View style={styles.metricTile}>
                <Text style={styles.metricLabel}>ELAPSED TIME</Text>
                <Text style={styles.metricValue}>
                  {formatElapsed(todayLog?.time_in, todayLog?.time_out, nowMs)}
                </Text>
              </View>
            </View>

            <View style={styles.gridRow}>
              <View style={styles.metricTile}>
                <Text style={styles.metricLabel}>CURRENT SPEED</Text>
                <Text style={styles.metricValue}>{currentSpeedKmh.toFixed(1)} km/h</Text>
              </View>
              <View style={styles.metricTile}>
                <Text style={styles.metricLabel}>MAX SPEED</Text>
                <Text style={styles.metricValue}>{maxSpeedKmh.toFixed(1)} km/h</Text>
              </View>
            </View>

            {/* Vehicle vs Walking Distance Split */}
            <View style={styles.splitBlock}>
              <View style={styles.splitLabels}>
                <View style={styles.splitItem}>
                  <Car size={12} color={colors.accent} strokeWidth={2} />
                  <Text style={styles.splitText}>
                    Vehicle {formatDistance(vehicleDistanceMeters)}
                  </Text>
                </View>
                <View style={styles.splitItem}>
                  <Footprints size={12} color="#60A5FA" strokeWidth={2} />
                  <Text style={styles.splitText}>
                    Walking {formatDistance(walkingDistanceMeters)}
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
              {movementTrail.length} route points
              {pendingSyncCount > 0 ? `  ·  ${pendingSyncCount} queued` : '  ·  All synced'}
            </Text>
          </View>

          {/* Detected Shutdown / Offline Gaps */}
          {trackingGaps.length > 0 && (
            <View style={styles.gapCard}>
              <View style={styles.gapHeader}>
                <AlertTriangle size={15} color={colors.accent} strokeWidth={2.2} />
                <Text style={styles.gapTitle}>
                  Device Offline / Shutdown Gaps ({trackingGaps.length})
                </Text>
              </View>
              {trackingGaps.map((gap) => (
                <View key={gap.id} style={styles.gapRow}>
                  <Text style={styles.gapTime}>
                    {formatTimeDisplay(gap.startedAt)} → {formatTimeDisplay(gap.resumedAt)}
                  </Text>
                  <Text style={styles.gapDuration}>{gap.durationMinutes} min gap</Text>
                </View>
              ))}
            </View>
          )}

          {/* Movement Points List */}
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Route Waypoints</Text>
            <Text style={styles.sectionSub}>Live GPS Trail</Text>
          </View>

          <View style={styles.listCard}>
            {reversedTrail.map((point, idx) => {
              const isVeh = point.mode === 'VEHICLE';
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
                        backgroundColor: isVeh ? '#F59E0B' : '#3B82F6',
                      },
                      point.kind === 'TIME_OUT' && { backgroundColor: colors.danger },
                    ]}
                  />
                  <View style={styles.rowBody}>
                    <View style={styles.rowTop}>
                      <View style={styles.rowTitleGroup}>
                        <Text style={styles.kindLabel}>{point.kind.replace('_', ' ')}</Text>
                        {point.kind === 'MOVE' && (
                          <Text
                            style={[
                              styles.pointModeTag,
                              { color: isVeh ? colors.accent : '#60A5FA' },
                            ]}
                          >
                            {isVeh ? 'VEHICLE' : 'WALK'}
                            {typeof point.speedKmh === 'number' && point.speedKmh > 0
                              ? ` · ${point.speedKmh.toFixed(1)} km/h`
                              : ''}
                          </Text>
                        )}
                      </View>
                      <Text style={styles.timeText}>{formatTimeDisplay(point.capturedAt)}</Text>
                    </View>
                    <Text style={styles.coordText}>
                      {point.latitude.toFixed(6)}, {point.longitude.toFixed(6)}
                    </Text>
                    <Text style={styles.metaText}>
                      {point.distanceFromPrevMeters > 0
                        ? `+${point.distanceFromPrevMeters} m moved`
                        : 'Anchor point'}
                      {'  ·  '}
                      {point.synced ? 'Synced' : 'Queued for batch sync'}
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

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
  container: {
    padding: spacing.lg,
    gap: spacing.lg,
    maxWidth: 640,
    width: '100%',
    alignSelf: 'center',
  },
  telemetryCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    gap: spacing.md,
  },
  telemetryHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  telemetryTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.ink,
  },
  modePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: radius.sm,
    borderWidth: 1,
  },
  modeText: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.7,
  },
  gridRow: {
    flexDirection: 'row',
    gap: 10,
  },
  metricTile: {
    flex: 1,
    backgroundColor: colors.surfaceInput,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  metricLabel: {
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 1,
    color: colors.inkMuted,
  },
  metricValue: {
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: -0.4,
    color: colors.ink,
    marginTop: 4,
    fontVariant: ['tabular-nums'],
  },
  splitBlock: {
    gap: 6,
    paddingTop: 2,
  },
  splitLabels: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  splitItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  splitText: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.inkSecondary,
    fontVariant: ['tabular-nums'],
  },
  splitBarTrack: {
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.surfaceInput,
    flexDirection: 'row',
    overflow: 'hidden',
  },
  splitBarFill: {
    height: '100%',
  },
  syncFooter: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.inkMuted,
    fontVariant: ['tabular-nums'],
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
  sectionSub: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.inkMuted,
  },
  gapCard: {
    backgroundColor: colors.accentTint,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.accentBorder,
    padding: spacing.md,
    gap: 8,
  },
  gapHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  gapTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.accent,
  },
  gapRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: 'rgba(229, 169, 60, 0.2)',
  },
  gapTime: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.ink,
    fontVariant: ['tabular-nums'],
  },
  gapDuration: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.accent,
    fontVariant: ['tabular-nums'],
  },
  listCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    padding: spacing.md,
    gap: 12,
  },
  rowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  kindDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginTop: 6,
  },
  rowBody: {
    flex: 1,
  },
  rowTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  rowTitleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  kindLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.7,
    color: colors.ink,
  },
  pointModeTag: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.5,
    fontVariant: ['tabular-nums'],
  },
  timeText: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.inkMuted,
    fontVariant: ['tabular-nums'],
  },
  coordText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.ink,
    marginTop: 3,
    fontVariant: ['tabular-nums'],
  },
  metaText: {
    fontSize: 11,
    color: colors.inkSecondary,
    marginTop: 2,
    fontVariant: ['tabular-nums'],
  },
});
