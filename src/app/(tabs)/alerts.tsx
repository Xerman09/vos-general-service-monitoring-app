import React, { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { AlertTriangle, BellOff, ShieldAlert } from 'lucide-react-native';

import { EmptyState } from '../../components/EmptyState';
import { useAttendance } from '../../context/AttendanceContext';
import { useSos } from '../../context/SosContext';
import { useTheme } from '../../context/ThemeContext';
import { radius, spacing, type ThemeColors } from '../../theme/tokens';
import { formatTimeDisplay } from '../../types/attendance';

export default function AlertsTabScreen() {
  const { alerts, openSosModal } = useSos();
  const { trackingGaps } = useAttendance();
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const hasAnyAlerts = alerts.length > 0 || trackingGaps.length > 0;

  return (
    <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
      {/* Emergency SOS Quick Action Card */}
      <Pressable
        onPress={openSosModal}
        style={({ pressed }) => [styles.sosCard, pressed && { opacity: 0.9 }]}
        accessibilityRole="button"
        accessibilityLabel="Trigger Emergency SOS"
      >
        <View style={styles.sosIconWrap}>
          <ShieldAlert size={20} color={colors.danger} strokeWidth={2.2} />
        </View>
        <View style={styles.sosTextWrap}>
          <Text style={styles.sosTitle}>Emergency SOS</Text>
          <Text style={styles.sosSub}>
            Send an immediate emergency alert with your location or call your emergency contact.
          </Text>
        </View>
      </Pressable>

      {!hasAnyAlerts ? (
        <EmptyState
          Icon={BellOff}
          title="No alerts yet"
          description="Emergency SOS dispatches and device offline/shutdown alerts will appear here."
        />
      ) : (
        <>
          {trackingGaps.length > 0 && (
            <View style={styles.listSection}>
              <View style={styles.sectionHeader}>
                <Text style={styles.sectionTitle}>Shutdown / Signal Gaps</Text>
                <Text style={styles.sectionCount}>{trackingGaps.length}</Text>
              </View>
              <View style={styles.listStack}>
                {trackingGaps.map((gap) => (
                  <View key={gap.id} style={styles.gapAlertCard}>
                    <View style={styles.alertTop}>
                      <View style={styles.gapBadge}>
                        <AlertTriangle size={12} color={colors.accent} strokeWidth={2.2} />
                        <Text style={styles.gapBadgeText}>OFFLINE / SHUTDOWN GAP</Text>
                      </View>
                      <Text style={styles.gapDurText}>{gap.durationMinutes} min</Text>
                    </View>
                    <Text style={styles.alertNote}>
                      Tracking paused from {formatTimeDisplay(gap.startedAt)} to{' '}
                      {formatTimeDisplay(gap.resumedAt)} while timed in.
                    </Text>
                  </View>
                ))}
              </View>
            </View>
          )}

          {alerts.length > 0 && (
            <View style={styles.listSection}>
              <View style={styles.sectionHeader}>
                <Text style={styles.sectionTitle}>SOS History</Text>
                <Text style={styles.sectionCount}>{alerts.length}</Text>
              </View>

              <View style={styles.listStack}>
                {alerts.map((alert) => (
                  <View key={String(alert.sos_id)} style={styles.alertCard}>
                    <View style={styles.alertTop}>
                      <View style={styles.catBadge}>
                        <Text style={styles.catText}>{alert.category.toUpperCase()}</Text>
                      </View>
                      <View
                        style={[
                          styles.syncPill,
                          alert.synced ? styles.syncPillOk : styles.syncPillPending,
                        ]}
                      >
                        <Text
                          style={[
                            styles.syncText,
                            { color: alert.synced ? colors.success : colors.accent },
                          ]}
                        >
                          {alert.synced ? 'Sent' : 'Queued'}
                        </Text>
                      </View>
                    </View>

                    {Boolean(alert.note) && <Text style={styles.alertNote}>{alert.note}</Text>}

                    <Text style={styles.alertTime}>{alert.triggered_at}</Text>
                  </View>
                ))}
              </View>
            </View>
          )}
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
  sosCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: spacing.lg,
    borderRadius: radius.xl,
    backgroundColor: colors.dangerTint,
    borderWidth: 1,
    borderColor: colors.dangerBorder,
  },
  sosIconWrap: {
    width: 44,
    height: 44,
    borderRadius: radius.md,
    backgroundColor: 'rgba(220, 38, 38, 0.22)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sosTextWrap: {
    flex: 1,
    gap: 2,
  },
  sosTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: colors.danger,
  },
  sosSub: {
    fontSize: 12,
    lineHeight: 17,
    color: colors.ink,
    opacity: 0.88,
  },
  listSection: {
    gap: spacing.md,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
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
  listStack: {
    gap: spacing.md,
  },
  alertCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    gap: 8,
  },
  alertTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  catBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radius.sm,
    backgroundColor: colors.dangerTint,
    borderWidth: 1,
    borderColor: colors.dangerBorder,
  },
  catText: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.8,
    color: colors.danger,
  },
  syncPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radius.sm,
    borderWidth: 1,
  },
  syncPillOk: {
    backgroundColor: colors.successTint,
    borderColor: 'rgba(52, 211, 153, 0.25)',
  },
  syncPillPending: {
    backgroundColor: colors.accentTint,
    borderColor: colors.accentBorder,
  },
  syncText: {
    fontSize: 10,
    fontWeight: '700',
  },
  alertNote: {
    fontSize: 13,
    lineHeight: 19,
    color: colors.ink,
  },
  alertTime: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.inkMuted,
    fontVariant: ['tabular-nums'],
  },
  gapAlertCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.accentBorder,
    padding: spacing.lg,
    gap: 8,
  },
  gapBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radius.sm,
    backgroundColor: colors.accentTint,
    borderWidth: 1,
    borderColor: colors.accentBorder,
  },
  gapBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.7,
    color: colors.accent,
  },
  gapDurText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.accent,
    fontVariant: ['tabular-nums'],
  },
});
