import React, { useEffect, useMemo, useState } from 'react';
import {
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import {
  AlertTriangle,
  Bell,
  CloudUpload,
  Home,
  MapPin,
  Plus,
  User,
  WifiOff,
  type LucideIcon,
} from 'lucide-react-native';
import { Redirect, Tabs, router, usePathname } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppHeader } from '../../components/AppHeader';
import { AppLoader } from '../../components/AppLoader';
import { SideDrawer } from '../../components/SideDrawer';
import { useAttendance } from '../../context/AttendanceContext';
import { useAuth } from '../../context/AuthContext';
import { useOffline } from '../../context/OfflineContext';
import { useTheme } from '../../context/ThemeContext';
import { radius, spacing, type ThemeColors } from '../../theme/tokens';

type TabRoute = '/' | '/monitor' | '/create' | '/alerts' | '/profile';

interface BottomTabConfig {
  name: string;
  href: TabRoute;
  label: string;
  Icon: LucideIcon;
  isCenterAction?: boolean;
}

const BOTTOM_TABS: BottomTabConfig[] = [
  { name: 'index', href: '/', label: 'Home', Icon: Home },
  { name: 'monitor', href: '/monitor', label: 'Monitor', Icon: MapPin },
  { name: 'create', href: '/create', label: 'Add', Icon: Plus, isCenterAction: true },
  { name: 'alerts', href: '/alerts', label: 'Alerts', Icon: Bell },
  { name: 'profile', href: '/profile', label: 'Me', Icon: User },
];

function getScreenTitle(pathname: string): string {
  if (pathname === '/tasks') return "Today's Tasks";
  if (pathname === '/monitor') return 'GPS Monitor';
  if (pathname === '/create') return 'New Task';
  if (pathname === '/alerts') return 'Alerts';
  if (pathname === '/profile') return 'Profile';
  return 'VOS';
}

export default function TabsLayout() {
  const { session, isHydrating } = useAuth();
  const { isOnline, isServerReachable, isSyncing, pendingCount, forceSync } = useOffline();
  const { isTimedIn, gpsWarning, retryGps } = useAttendance();
  const { colors, isDark } = useTheme();
  const styles = useMemo(() => createStyles(colors, isDark), [colors, isDark]);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [hydrated, setHydrated] = useState(Platform.OS !== 'web');
  const pathname = usePathname();
  const { width } = useWindowDimensions();

  useEffect(() => {
    setHydrated(true);
  }, []);

  const isWideWeb = hydrated && Platform.OS === 'web' && width > 560;

  if (isHydrating) {
    return <AppLoader />;
  }

  if (!session) {
    return <Redirect href="/login" />;
  }

  return (
    <View style={[styles.outerBackdrop, isWideWeb && styles.outerBackdropWide]}>
      <SafeAreaView
        style={[styles.shell, isWideWeb && styles.shellMobileFrame]}
        edges={['top', 'bottom']}
      >
        <StatusBar style={isDark ? 'light' : 'dark'} />
        <AppHeader title={getScreenTitle(pathname)} onOpenDrawer={() => setDrawerOpen(true)} />

        {(!isOnline || !isServerReachable || pendingCount > 0) && (
          <View
            style={[
              styles.syncBar,
              (!isOnline || !isServerReachable) && styles.syncBarOffline,
            ]}
          >
            {!isOnline || !isServerReachable ? (
              <WifiOff size={14} color={colors.warning} strokeWidth={2} />
            ) : (
              <CloudUpload size={14} color={colors.accent} strokeWidth={2} />
            )}
            <Text style={styles.syncBarText} numberOfLines={1}>
              {!isOnline
                ? pendingCount > 0
                  ? `Offline · ${pendingCount} queued`
                  : 'Offline · Saving locally'
                : !isServerReachable
                  ? pendingCount > 0
                    ? `Waiting for server · ${pendingCount} queued`
                    : 'Server unreachable · Saving locally'
                  : isSyncing
                    ? `Syncing ${pendingCount} item${pendingCount === 1 ? '' : 's'}...`
                    : `${pendingCount} item${pendingCount === 1 ? '' : 's'} queued`}
            </Text>
            {!isSyncing && (
              <Pressable onPress={forceSync} hitSlop={8} style={styles.syncNowBtn}>
                <Text style={styles.syncNowText}>Sync</Text>
              </Pressable>
            )}
          </View>
        )}

        {isTimedIn && gpsWarning && (
          <View style={styles.gpsAlertBar}>
            <AlertTriangle size={14} color={colors.danger} strokeWidth={2} />
            <Text style={styles.gpsAlertText} numberOfLines={2}>
              {gpsWarning}
            </Text>
            <Pressable onPress={retryGps} hitSlop={8} style={styles.gpsRetryBtn}>
              <Text style={styles.gpsRetryText}>Retry</Text>
            </Pressable>
          </View>
        )}

        <View style={styles.contentWrap}>
          <Tabs
            screenOptions={{
              headerShown: false,
              tabBarStyle: { display: 'none' },
              sceneStyle: { backgroundColor: colors.ground },
            }}
          >
            <Tabs.Screen name="index" />
            <Tabs.Screen name="tasks" />
            <Tabs.Screen name="monitor" />
            <Tabs.Screen name="create" />
            <Tabs.Screen name="alerts" />
            <Tabs.Screen name="profile" />
          </Tabs>
        </View>

        {/* Clean 5-Button Bottom Navigation Dock */}
        <View style={styles.bottomBar}>
          {BOTTOM_TABS.map(({ name, href, label, Icon, isCenterAction }) => {
            const isActive =
              href === '/'
                ? pathname === '/' || pathname === '/index'
                : pathname === href;

            if (isCenterAction) {
              return (
                <Pressable
                  key={name}
                  onPress={() => router.replace(href)}
                  style={({ pressed }) => [
                    styles.centerSlot,
                    pressed && { transform: [{ scale: 0.94 }] },
                  ]}
                  accessibilityRole="tab"
                  accessibilityLabel="Add new task"
                  accessibilityState={{ selected: isActive }}
                >
                  <View style={[styles.centerButton, isActive && styles.centerButtonActive]}>
                    <Plus size={20} color={colors.inkOnBrand} strokeWidth={2.4} />
                  </View>
                </Pressable>
              );
            }

            return (
              <Pressable
                key={name}
                onPress={() => router.replace(href)}
                style={styles.tabSlot}
                accessibilityRole="tab"
                accessibilityLabel={label}
                accessibilityState={{ selected: isActive }}
              >
                <Icon
                  size={20}
                  color={isActive ? colors.accent : colors.inkMuted}
                  strokeWidth={isActive ? 2.2 : 1.75}
                />
                <Text style={[styles.tabLabel, isActive && styles.tabLabelActive]}>
                  {label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <SideDrawer visible={drawerOpen} onClose={() => setDrawerOpen(false)} />
      </SafeAreaView>
    </View>
  );
}

const createStyles = (colors: ThemeColors, isDark: boolean) =>
  StyleSheet.create({
    outerBackdrop: {
      flex: 1,
      backgroundColor: colors.ground,
    },
    outerBackdropWide: {
      backgroundColor: colors.backdrop,
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: 16,
    },
    shell: {
      flex: 1,
      width: '100%',
      backgroundColor: colors.ground,
    },
    shellMobileFrame: {
      maxWidth: 430,
      maxHeight: 880,
      borderRadius: 28,
      borderWidth: 1,
      borderColor: colors.borderStrong,
      overflow: 'hidden',
    },
    contentWrap: {
      flex: 1,
      backgroundColor: colors.ground,
    },
    syncBar: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      paddingHorizontal: spacing.lg,
      paddingVertical: 8,
      backgroundColor: colors.accentTint,
    },
    syncBarOffline: {
      backgroundColor: colors.warningTint,
    },
    syncBarText: {
      flex: 1,
      fontSize: 12,
      fontWeight: '500',
      color: colors.ink,
      fontVariant: ['tabular-nums'],
    },
    syncNowBtn: {
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: radius.pill,
      backgroundColor: colors.brand,
    },
    syncNowText: {
      fontSize: 11,
      fontWeight: '600',
      color: colors.inkOnBrand,
    },
    gpsAlertBar: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      paddingHorizontal: spacing.lg,
      paddingVertical: 9,
      backgroundColor: colors.dangerTint,
    },
    gpsAlertText: {
      flex: 1,
      fontSize: 12,
      fontWeight: '500',
      color: colors.danger,
    },
    gpsRetryBtn: {
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: radius.pill,
      backgroundColor: colors.dangerSolid,
    },
    gpsRetryText: {
      fontSize: 11,
      fontWeight: '600',
      color: colors.inkOnBrand,
    },
    bottomBar: {
      height: 64,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-around',
      backgroundColor: colors.surface,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: colors.borderStrong,
      paddingHorizontal: spacing.sm,
    },
    tabSlot: {
      flex: 1,
      height: '100%',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 3,
    },
    tabLabel: {
      fontSize: 11,
      fontWeight: '500',
      color: colors.inkMuted,
      lineHeight: 14,
    },
    tabLabelActive: {
      color: colors.accent,
      fontWeight: '600',
    },
    centerSlot: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
    },
    centerButton: {
      width: 44,
      height: 34,
      borderRadius: 12,
      backgroundColor: isDark ? colors.brandMuted : colors.brand,
      alignItems: 'center',
      justifyContent: 'center',
    },
    centerButtonActive: {
      backgroundColor: colors.accent,
    },
  });
