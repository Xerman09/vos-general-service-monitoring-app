import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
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
import { SideDrawer } from '../../components/SideDrawer';
import { VosLogo } from '../../components/VosLogo';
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
  if (pathname === '/monitor') return 'GPS Monitor';
  if (pathname === '/create') return 'Add Activity';
  if (pathname === '/alerts') return 'Alerts';
  if (pathname === '/profile') return 'Profile';
  return 'VOS Monitoring';
}

export default function TabsLayout() {
  const { session, isHydrating } = useAuth();
  const { isOnline, isServerReachable, isSyncing, pendingCount, forceSync } = useOffline();
  const { isTimedIn, gpsWarning, retryGps } = useAttendance();
  const { colors, isDark } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const pathname = usePathname();
  const { width } = useWindowDimensions();

  const isWideWeb = Platform.OS === 'web' && width > 560;

  if (isHydrating) {
    return (
      <View style={styles.splashContainer}>
        <VosLogo size={54} variant="mark" tone="dark" />
        <ActivityIndicator size="small" color={colors.accent} style={styles.splashSpinner} />
      </View>
    );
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
              <WifiOff size={14} color={colors.accent} strokeWidth={2} />
            ) : (
              <CloudUpload size={14} color={colors.ink} strokeWidth={2} />
            )}
            <Text style={styles.syncBarText} numberOfLines={1}>
              {!isOnline
                ? pendingCount > 0
                  ? `Offline · ${pendingCount} queued for auto-sync`
                  : 'Offline · Saving locally'
                : !isServerReachable
                  ? pendingCount > 0
                    ? `Waiting for VOS server · ${pendingCount} queued`
                    : 'VOS server unreachable · Saving locally'
                  : isSyncing
                    ? `Connected · Auto-syncing ${pendingCount} item${pendingCount === 1 ? '' : 's'}...`
                    : `Connected · ${pendingCount} item${pendingCount === 1 ? '' : 's'} queued`}
            </Text>
            {!isSyncing && (
              <Pressable onPress={forceSync} style={styles.syncNowBtn}>
                <Text style={styles.syncNowText}>Force Sync</Text>
              </Pressable>
            )}
          </View>
        )}

        {isTimedIn && gpsWarning && (
          <View style={styles.gpsAlertBar}>
            <AlertTriangle size={15} color={colors.danger} strokeWidth={2} />
            <Text style={styles.gpsAlertText} numberOfLines={2}>
              {gpsWarning}
            </Text>
            <Pressable onPress={retryGps} style={styles.gpsRetryBtn}>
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
            <Tabs.Screen name="monitor" />
            <Tabs.Screen name="create" />
            <Tabs.Screen name="alerts" />
            <Tabs.Screen name="profile" />
          </Tabs>
        </View>

        {/* 5-Button TikTok / Shopee-style Bottom Navigation Dock */}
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
                  accessibilityLabel="Add new activity"
                  accessibilityState={{ selected: isActive }}
                >
                  <View style={[styles.centerButton, isActive && styles.centerButtonActive]}>
                    <Plus size={22} color={colors.ground} strokeWidth={2.6} />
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
                {isActive && <View style={styles.activeIndicator} />}
                <Icon
                  size={20}
                  color={isActive ? colors.ink : colors.inkMuted}
                  strokeWidth={isActive ? 2.2 : 1.8}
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

const createStyles = (colors: ThemeColors) =>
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
    maxWidth: 440,
    maxHeight: 900,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    overflow: 'hidden',
  },
  splashContainer: {
    flex: 1,
    backgroundColor: colors.ground,
    alignItems: 'center',
    justifyContent: 'center',
  },
  splashSpinner: {
    marginTop: spacing.lg,
  },
  contentWrap: {
    flex: 1,
    backgroundColor: colors.ground,
  },
  syncBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: spacing.md,
    paddingVertical: 7,
    backgroundColor: colors.brandTint,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  syncBarOffline: {
    backgroundColor: colors.accentTint,
    borderBottomColor: colors.accentBorder,
  },
  syncBarText: {
    flex: 1,
    fontSize: 11,
    fontWeight: '700',
    color: colors.ink,
    fontVariant: ['tabular-nums'],
  },
  syncNowBtn: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: radius.sm,
    backgroundColor: colors.brandMuted,
  },
  syncNowText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.inkOnBrand,
  },
  gpsAlertBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: spacing.md,
    paddingVertical: 9,
    backgroundColor: colors.dangerTint,
    borderBottomWidth: 1,
    borderBottomColor: colors.dangerBorder,
  },
  gpsAlertText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
    color: colors.danger,
  },
  gpsRetryBtn: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radius.sm,
    backgroundColor: colors.dangerSolid,
  },
  gpsRetryText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.inkOnBrand,
  },
  bottomBar: {
    height: 70,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingHorizontal: spacing.sm,
    paddingBottom: 6,
    paddingTop: 4,
  },
  tabSlot: {
    flex: 1,
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    position: 'relative',
  },
  tabLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.inkMuted,
    letterSpacing: 0.2,
    lineHeight: 14,
  },
  tabLabelActive: {
    color: colors.ink,
    fontWeight: '700',
  },
  activeIndicator: {
    position: 'absolute',
    top: -4,
    width: 24,
    height: 2.5,
    borderRadius: 2,
    backgroundColor: colors.accent,
  },
  centerSlot: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerButton: {
    width: 48,
    height: 36,
    borderRadius: 11,
    backgroundColor: colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerButtonActive: {
    backgroundColor: colors.accent,
  },
});
