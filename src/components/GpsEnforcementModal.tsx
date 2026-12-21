import React, { useMemo } from 'react';
import {
  ActivityIndicator,
  Linking,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { LocateOff, RefreshCw, Settings } from 'lucide-react-native';

import { useAttendance } from '../context/AttendanceContext';
import { useTheme } from '../context/ThemeContext';
import { cardElevation, radius, spacing, textFont, type ThemeColors } from '../theme/tokens';

export function GpsEnforcementModal() {
  const { gpsViolationLocked, gpsWarning, isCheckingGps, retryGps } = useAttendance();
  const { colors, isDark } = useTheme();
  const styles = useMemo(() => createStyles(colors, isDark), [colors, isDark]);

  if (!gpsViolationLocked) return null;

  async function openLocationSettings() {
    try {
      if (Platform.OS === 'android') {
        await Linking.sendIntent('android.settings.LOCATION_SOURCE_SETTINGS');
      } else if (Platform.OS === 'ios') {
        await Linking.openSettings();
      }
    } catch {
      await Linking.openSettings().catch(() => {});
    }
  }

  return (
    <Modal
      visible
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={() => {
        // Non-dismissible while timed in without active GPS
      }}
    >
      <View style={styles.overlay}>
        <View style={styles.card}>
          <View style={styles.iconWrap}>
            <LocateOff size={28} color={colors.danger} strokeWidth={2} />
          </View>

          <Text style={styles.title}>Location must stay ON</Text>
          <Text style={styles.message}>
            {gpsWarning ||
              'You are currently timed in. Turn Location Services back ON to continue using the app.'}
          </Text>

          <View style={styles.noticeBox}>
            <Text style={styles.noticeText}>
              Turning off GPS while on duty is automatically logged in your shift monitoring
              report.
            </Text>
          </View>

          <View style={styles.actions}>
            {Platform.OS !== 'web' && (
              <Pressable
                onPress={openLocationSettings}
                style={({ pressed }) => [styles.primaryBtn, pressed && { opacity: 0.88 }]}
                accessibilityRole="button"
                accessibilityLabel="Open Location Settings"
              >
                <Settings size={17} color={colors.inkOnBrand} strokeWidth={2} />
                <Text style={styles.primaryBtnText}>Open Location Settings</Text>
              </Pressable>
            )}

            <Pressable
              onPress={retryGps}
              disabled={isCheckingGps}
              style={({ pressed }) => [
                Platform.OS === 'web' ? styles.primaryBtn : styles.secondaryBtn,
                pressed && !isCheckingGps && { opacity: 0.85 },
                isCheckingGps && { opacity: 0.65 },
              ]}
              accessibilityRole="button"
              accessibilityLabel="Verify GPS and resume"
            >
              {isCheckingGps ? (
                <ActivityIndicator
                  size="small"
                  color={Platform.OS === 'web' ? colors.inkOnBrand : colors.ink}
                />
              ) : (
                <>
                  <RefreshCw
                    size={16}
                    color={Platform.OS === 'web' ? colors.inkOnBrand : colors.ink}
                    strokeWidth={2}
                  />
                  <Text
                    style={
                      Platform.OS === 'web'
                        ? styles.primaryBtnText
                        : styles.secondaryBtnText
                    }
                  >
                    Verify GPS & Resume
                  </Text>
                </>
              )}
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const createStyles = (colors: ThemeColors, isDark: boolean) =>
  StyleSheet.create({
    overlay: {
      flex: 1,
      backgroundColor: isDark ? 'rgba(3, 9, 18, 0.92)' : 'rgba(15, 23, 42, 0.72)',
      alignItems: 'center',
      justifyContent: 'center',
      padding: spacing.xl,
    },
    card: {
      width: '100%',
      maxWidth: 360,
      backgroundColor: colors.surface,
      borderRadius: radius.xl,
      padding: 24,
      alignItems: 'center',
      gap: 12,
      ...cardElevation(isDark),
    },
    iconWrap: {
      width: 58,
      height: 58,
      borderRadius: radius.pill,
      backgroundColor: colors.dangerTint,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 4,
    },
    title: {
      fontSize: 19,
      ...textFont('semibold'),
      color: colors.ink,
      textAlign: 'center',
    },
    message: {
      fontSize: 14,
      lineHeight: 20,
      color: colors.inkSecondary,
      textAlign: 'center',
    },
    noticeBox: {
      width: '100%',
      paddingHorizontal: 12,
      paddingVertical: 10,
      borderRadius: radius.md,
      backgroundColor: colors.dangerTint,
      marginTop: 2,
    },
    noticeText: {
      fontSize: 12,
      lineHeight: 17,
      ...textFont('medium'),
      color: colors.danger,
      textAlign: 'center',
    },
    actions: {
      width: '100%',
      gap: 10,
      marginTop: 8,
    },
    primaryBtn: {
      height: 48,
      borderRadius: radius.md,
      backgroundColor: isDark ? colors.brandMuted : colors.brand,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
    },
    primaryBtnText: {
      fontSize: 14,
      ...textFont('semibold'),
      color: colors.inkOnBrand,
    },
    secondaryBtn: {
      height: 46,
      borderRadius: radius.md,
      backgroundColor: colors.surfaceSubtle,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
    },
    secondaryBtnText: {
      fontSize: 14,
      ...textFont('semibold'),
      color: colors.ink,
    },
  });
