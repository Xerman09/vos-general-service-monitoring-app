import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AppState,
  Linking,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type AppStateStatus,
} from 'react-native';
import { ArrowRight, ArrowUpCircle, Download, X } from 'lucide-react-native';

import { useTheme } from '../context/ThemeContext';
import { checkForAppUpdate, type AppUpdateInfo } from '../services/updateService';
import { radius, spacing, type ThemeColors } from '../theme/tokens';

/**
 * Checks for a newer GitHub Release on every app launch and whenever the app
 * returns to the foreground (reopen). Closing the modal only dismisses it for
 * the current active session — reopening the app shows the popup again.
 */
export function UpdateModal() {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [updateInfo, setUpdateInfo] = useState<AppUpdateInfo | null>(null);
  const [visible, setVisible] = useState(false);
  const appStateRef = useRef<string>(AppState.currentState ?? 'active');
  const checkingRef = useRef(false);

  const runCheck = useCallback(async () => {
    if (checkingRef.current) return;
    checkingRef.current = true;
    try {
      const info = await checkForAppUpdate();
      if (info) {
        setUpdateInfo(info);
        setVisible(true);
      } else {
        setUpdateInfo(null);
        setVisible(false);
      }
    } finally {
      checkingRef.current = false;
    }
  }, []);

  // Check immediately on cold app launch
  useEffect(() => {
    runCheck();
  }, [runCheck]);

  // Re-check and re-show popup whenever app is reopened from background/inactive
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (nextState) => {
      const prevState = appStateRef.current;
      appStateRef.current = nextState;

      if ((prevState === 'background' || prevState === 'inactive') && nextState === 'active') {
        runCheck();
      }
    });

    // Also handle browser tab visibility reopen on Web
    let handleVisibilityChange: (() => void) | null = null;
    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      handleVisibilityChange = () => {
        if (document.visibilityState === 'visible') {
          runCheck();
        }
      };
      document.addEventListener('visibilitychange', handleVisibilityChange);
    }

    return () => {
      subscription.remove();
      if (handleVisibilityChange && typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', handleVisibilityChange);
      }
    };
  }, [runCheck]);

  if (!visible || !updateInfo) return null;

  function handleClose() {
    // Only dismiss in memory for this session; reopening the app will show it again
    setVisible(false);
  }

  async function handleDownload() {
    if (!updateInfo) return;
    try {
      await Linking.openURL(updateInfo.downloadUrl);
    } catch {
      // Ignore if unable to open URL
    }
  }

  return (
    <Modal
      transparent
      visible={visible}
      animationType="fade"
      onRequestClose={handleClose}
      statusBarTranslucent
    >
      <View style={styles.overlay}>
        <View style={styles.card}>
          {/* Top Header Row */}
          <View style={styles.topRow}>
            <View style={styles.badge}>
              <ArrowUpCircle size={14} color={colors.accent} strokeWidth={2.2} />
              <Text style={styles.badgeText}>UPDATE AVAILABLE</Text>
            </View>
            <Pressable
              onPress={handleClose}
              hitSlop={10}
              style={({ pressed }) => [styles.closeBtn, pressed && styles.closeBtnPressed]}
              accessibilityLabel="Close update notice"
            >
              <X size={18} color={colors.inkSecondary} strokeWidth={2} />
            </Pressable>
          </View>

          {/* Title & Version Pill */}
          <View style={styles.titleBlock}>
            <Text style={styles.title}>New version ready</Text>
            <View style={styles.versionRow}>
              <View style={styles.versionChip}>
                <Text style={styles.versionOld}>v{updateInfo.currentVersion}</Text>
              </View>
              <ArrowRight size={14} color={colors.inkMuted} strokeWidth={2} />
              <View style={styles.versionChipNew}>
                <Text style={styles.versionNew}>v{updateInfo.latestVersion}</Text>
              </View>
            </View>
          </View>

          {/* Release Notes */}
          <ScrollView style={styles.notesScroll} showsVerticalScrollIndicator={false}>
            <Text style={styles.notesText}>{updateInfo.releaseNotes}</Text>
          </ScrollView>

          {/* Action Buttons */}
          <View style={styles.actions}>
            <Pressable
              onPress={handleDownload}
              style={({ pressed }) => [styles.primaryBtn, pressed && styles.primaryBtnPressed]}
              accessibilityRole="button"
              accessibilityLabel="Download Update"
            >
              <Download size={17} color={colors.inkOnBrand} strokeWidth={2.2} />
              <Text style={styles.primaryBtnText}>Download Update</Text>
            </Pressable>

            <Pressable
              onPress={handleClose}
              style={({ pressed }) => [styles.secondaryBtn, pressed && styles.secondaryBtnPressed]}
              accessibilityRole="button"
              accessibilityLabel="Later"
            >
              <Text style={styles.secondaryBtnText}>Later</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(4, 11, 22, 0.72)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
  },
  card: {
    width: '100%',
    maxWidth: 380,
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    padding: spacing.xl,
    gap: spacing.lg,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radius.sm,
    backgroundColor: colors.accentTint,
    borderWidth: 1,
    borderColor: colors.accentBorder,
  },
  badgeText: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1,
    color: colors.accent,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeBtnPressed: {
    backgroundColor: colors.surfaceElevated,
  },
  titleBlock: {
    gap: 10,
  },
  title: {
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: -0.4,
    color: colors.ink,
  },
  versionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  versionChip: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: radius.sm,
    backgroundColor: colors.surfaceInput,
    borderWidth: 1,
    borderColor: colors.border,
  },
  versionOld: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.inkSecondary,
    fontVariant: ['tabular-nums'],
  },
  versionChipNew: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: radius.sm,
    backgroundColor: colors.brandTint,
    borderWidth: 1,
    borderColor: 'rgba(59, 130, 246, 0.4)',
  },
  versionNew: {
    fontSize: 12,
    fontWeight: '800',
    color: colors.ink,
    fontVariant: ['tabular-nums'],
  },
  notesScroll: {
    maxHeight: 130,
  },
  notesText: {
    fontSize: 13,
    lineHeight: 20,
    color: colors.inkSecondary,
  },
  actions: {
    gap: 8,
  },
  primaryBtn: {
    height: 48,
    borderRadius: radius.md,
    backgroundColor: colors.brandMuted,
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
    fontSize: 14,
    fontWeight: '700',
    color: colors.inkOnBrand,
  },
  secondaryBtn: {
    height: 44,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceInput,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryBtnPressed: {
    backgroundColor: colors.surfaceElevated,
  },
  secondaryBtnText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.inkSecondary,
  },
});
