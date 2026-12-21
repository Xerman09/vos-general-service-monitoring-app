import React, { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { AlertTriangle, BellOff, ChevronRight, ShieldAlert } from 'lucide-react-native';

import { EmptyState } from '../../components/EmptyState';
import { useAttendance } from '../../context/AttendanceContext';
import { useSos } from '../../context/SosContext';
import { useTheme } from '../../context/ThemeContext';
import { cardElevation, radius, spacing, type ThemeColors } from '../../theme/tokens';
import { formatTimeDisplay } from '../../types/attendance';

export default function AlertsTabScreen() {
  const { alerts, openSosModal } = useSos();
  const { trackingGaps } = useAttendance();
  const { colors, isDark } = useTheme();
  const styles = useMemo(() => createStyles(colors, isDark), [colors, isDark]);

  const hasAnyAlerts = alerts.length > 0 || trackingGaps.length > 0;

  return (
    <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
      {/* Emergency SOS Action Sheet */}
      <Pressable
        onPress={openSosModal}
        style={({ pressed }) => [styles.sosCard, pressed && { opacity: 0.88 }]}
        accessibilityRole="button"
        accessibilityLabel="Trigger Emergency SOS"
      >
        <View style={styles.sosIconWrap}>
          <ShieldAlert size={20} color={colors.danger} strokeWidth={2} />
        </View>
        <View style={styles.sosTextWrap}>
          <Text style={styles.sosTitle}>Emergency SOS</Text>
          <Text style={styles.sosSub}>
            Send your live location or call your emergency contact immediately.
          </Text>
        </View>
        <ChevronRight size={18} color={colors.inkMuted} strokeWidth={1.8} />
      </Pressable>

      {!hasAnyAlerts ? (
        <EmptyState
          Icon={BellOff}
          title="No alerts yet"
          description="SOS dispatches and device signal gaps will appear here."
        />
      ) : (
        <>
          {trackingGaps.length > 0 && (
            <View style={styles.listSection}>
              <Text style={styles.sectionTitle}>GPS & signal alerts</Text>
              <View style={styles.listSheet}>
                {trackingGaps.map((gap, idx) => {
                  const isGpsOff = gap.reason === 'GPS_DISABLED_DURING_SHIFT';
                  return (
                    <View
                      key={gap.id}
                      style={[
                        styles.row,
                        idx < trackingGaps.length - 1 && styles.rowBorder,
                      ]}
                    >
                      <View style={styles.rowTop}>
                        <View style={styles.inlineTitle}>
                          <AlertTriangle
                            size={14}
                            color={isGpsOff ? colors.danger : colors.warning}
                            strokeWidth={2}
                          />
                          <Text
                            style={[
                              styles.rowTitle,
                              isGpsOff && { color: colors.danger },
                            ]}
                          >
                            {isGpsOff
                              ? 'GPS turned off during shift'
                              : 'Offline / shutdown gap'}
                          </Text>
                        </View>
                        <Text
                          style={[
                            styles.gapDurText,
                            isGpsOff && { color: colors.danger },
                          ]}
                        >
                          {gap.durationMinutes} min
                        </Text>
                      </View>
                      <Text style={styles.rowSub}>
                        {isGpsOff ? 'Location was disabled' : 'Tracking paused'} from{' '}
                        {formatTimeDisplay(gap.startedAt)} to{' '}
                        {formatTimeDisplay(gap.resumedAt)}.
                      </Text>
                    </View>
                  );
                })}
              </View>
            </View>
          )}

          {alerts.length > 0 && (
            <View style={styles.listSection}>
              <Text style={styles.sectionTitle}>SOS history</Text>
              <View style={styles.listSheet}>
                {alerts.map((alert, idx) => (
                  <View
                    key={String(alert.sos_id)}
                    style={[
                      styles.row,
                      idx < alerts.length - 1 && styles.rowBorder,
                    ]}
                  >
                    <View style={styles.rowTop}>
                      <Text style={styles.sosRowTitle}>{alert.category}</Text>
                      <Text
                        style={[
                          styles.syncText,
                          { color: alert.synced ? colors.success : colors.warning },
                        ]}
                      >
                        {alert.synced ? 'Sent' : 'Queued'}
                      </Text>
                    </View>
                    {Boolean(alert.note) && <Text style={styles.rowSub}>{alert.note}</Text>}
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
    sosCard: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 14,
      padding: 16,
      borderRadius: radius.xl,
      backgroundColor: colors.surface,
      ...cardElevation(isDark),
    },
    sosIconWrap: {
      width: 42,
      height: 42,
      borderRadius: radius.pill,
      backgroundColor: colors.dangerTint,
      alignItems: 'center',
      justifyContent: 'center',
    },
    sosTextWrap: {
      flex: 1,
      gap: 2,
    },
    sosTitle: {
      fontSize: 15,
      fontWeight: '600',
      color: colors.danger,
    },
    sosSub: {
      fontSize: 13,
      lineHeight: 18,
      color: colors.inkSecondary,
    },
    listSection: {
      gap: 10,
    },
    sectionTitle: {
      fontSize: 16,
      fontWeight: '600',
      color: colors.ink,
    },
    listSheet: {
      backgroundColor: colors.surface,
      borderRadius: radius.xl,
      overflow: 'hidden',
      ...cardElevation(isDark),
    },
    row: {
      padding: 16,
      gap: 5,
    },
    rowBorder: {
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: colors.borderStrong,
    },
    rowTop: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 8,
    },
    inlineTitle: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    rowTitle: {
      fontSize: 14,
      fontWeight: '600',
      color: colors.ink,
    },
    sosRowTitle: {
      fontSize: 14,
      fontWeight: '600',
      color: colors.danger,
      textTransform: 'capitalize',
    },
    gapDurText: {
      fontSize: 13,
      fontWeight: '600',
      color: colors.warning,
      fontVariant: ['tabular-nums'],
    },
    syncText: {
      fontSize: 12,
      fontWeight: '600',
    },
    rowSub: {
      fontSize: 13,
      lineHeight: 19,
      color: colors.inkSecondary,
    },
    alertTime: {
      fontSize: 12,
      color: colors.inkMuted,
      fontVariant: ['tabular-nums'],
    },
  });
