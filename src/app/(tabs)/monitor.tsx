import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { AlertTriangle, LocateFixed } from 'lucide-react-native';

import { EmptyState } from '../../components/EmptyState';
import { GpsTrackMap } from '../../components/GpsTrackMap';
import { useAttendance } from '../../context/AttendanceContext';
import { colors, radius, spacing } from '../../theme/tokens';
import { formatTimeDisplay } from '../../types/attendance';

export default function MonitorTabScreen() {
  const {
    isTimedIn,
    gpsActive,
    currentCoords,
    movementTrail,
    trackingGaps,
    totalDistanceMeters,
    pendingSyncCount,
  } = useAttendance();

  const reversedTrail = [...movementTrail].reverse();

  return (
    <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
      {movementTrail.length === 0 ? (
        <EmptyState
          Icon={LocateFixed}
          title="No GPS movement recorded today"
          description="Time In from the Home tab with GPS enabled to start tracking your live movement trail."
        />
      ) : (
        <>
          {/* E-Car Style Live GPS Route Polyline Map */}
          <GpsTrackMap
            points={movementTrail}
            currentCoords={currentCoords}
            isLive={isTimedIn && gpsActive}
            height={300}
          />

          {/* Live Summary Strip */}
          <View style={styles.summaryCard}>
            <View style={styles.summaryTop}>
              <View style={styles.statusRow}>
                <View
                  style={[
                    styles.dot,
                    { backgroundColor: isTimedIn && gpsActive ? colors.success : colors.inkMuted },
                  ]}
                />
                <Text style={styles.summaryTitle}>
                  {isTimedIn && gpsActive ? 'Tracking Movements Live' : 'Recorded Movement Trail'}
                </Text>
              </View>
              <Text style={styles.summaryCount}>
                {movementTrail.length} pts
                {pendingSyncCount > 0 ? ` · ${pendingSyncCount} queued` : ''}
              </Text>
            </View>

            <View style={styles.metricsRow}>
              <View style={styles.metricBox}>
                <Text style={styles.metricLabel}>TOTAL DISTANCE</Text>
                <Text style={styles.metricValue}>
                  {totalDistanceMeters >= 1000
                    ? `${(totalDistanceMeters / 1000).toFixed(2)} km`
                    : `${totalDistanceMeters} m`}
                </Text>
              </View>
              <View style={styles.metricBox}>
                <Text style={styles.metricLabel}>LATEST COORDS</Text>
                <Text style={styles.metricCoords} numberOfLines={1}>
                  {currentCoords
                    ? `${currentCoords.latitude.toFixed(5)}, ${currentCoords.longitude.toFixed(5)}`
                    : `${reversedTrail[0].latitude.toFixed(5)}, ${reversedTrail[0].longitude.toFixed(5)}`}
                </Text>
              </View>
            </View>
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
            <Text style={styles.sectionTitle}>Movement Coordinates</Text>
            <Text style={styles.sectionSub}>Live GPS Trail</Text>
          </View>

          <View style={styles.listCard}>
            {reversedTrail.map((point, idx) => (
              <View
                key={point.id}
                style={[styles.row, idx < reversedTrail.length - 1 && styles.rowBorder]}
              >
                <View
                  style={[
                    styles.kindDot,
                    point.kind === 'TIME_IN' && { backgroundColor: colors.brand },
                    point.kind === 'MOVE' && { backgroundColor: colors.accent },
                    point.kind === 'TIME_OUT' && { backgroundColor: colors.danger },
                  ]}
                />
                <View style={styles.rowBody}>
                  <View style={styles.rowTop}>
                    <Text style={styles.kindLabel}>{point.kind.replace('_', ' ')}</Text>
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
            ))}
          </View>
        </>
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
  summaryCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    gap: spacing.md,
  },
  summaryTop: {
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
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  summaryTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.ink,
  },
  summaryCount: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.inkMuted,
    fontVariant: ['tabular-nums'],
  },
  metricsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  metricBox: {
    flex: 1,
    backgroundColor: colors.ground,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 10,
  },
  metricLabel: {
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 0.9,
    color: colors.inkMuted,
  },
  metricValue: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.ink,
    marginTop: 3,
    fontVariant: ['tabular-nums'],
  },
  metricCoords: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.ink,
    marginTop: 6,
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
    borderRadius: radius.lg,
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
  },
  kindLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.7,
    color: colors.ink,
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
