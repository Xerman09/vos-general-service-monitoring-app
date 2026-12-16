import React, { useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Redirect, Tabs, router, usePathname } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppHeader } from '../../components/AppHeader';
import { SideDrawer } from '../../components/SideDrawer';
import { VosLogo } from '../../components/VosLogo';
import { useAttendance } from '../../context/AttendanceContext';
import { useAuth } from '../../context/AuthContext';
import { colors, radius, spacing } from '../../theme/tokens';

type TabRoute = '/' | '/monitor' | '/create' | '/alerts' | '/profile';

interface BottomTabConfig {
  name: string;
  href: TabRoute;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  activeIcon: keyof typeof Ionicons.glyphMap;
  isCenterAction?: boolean;
}

const BOTTOM_TABS: BottomTabConfig[] = [
  {
    name: 'index',
    href: '/',
    label: 'Home',
    icon: 'home-outline',
    activeIcon: 'home',
  },
  {
    name: 'monitor',
    href: '/monitor',
    label: 'Monitor',
    icon: 'pulse-outline',
    activeIcon: 'pulse',
  },
  {
    name: 'create',
    href: '/create',
    label: 'Add',
    icon: 'add',
    activeIcon: 'add',
    isCenterAction: true,
  },
  {
    name: 'alerts',
    href: '/alerts',
    label: 'Alerts',
    icon: 'notifications-outline',
    activeIcon: 'notifications',
  },
  {
    name: 'profile',
    href: '/profile',
    label: 'Me',
    icon: 'person-outline',
    activeIcon: 'person',
  },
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
  const { isTimedIn, gpsWarning, retryGps } = useAttendance();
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
        <StatusBar style="light" />
        <AppHeader title={getScreenTitle(pathname)} onOpenDrawer={() => setDrawerOpen(true)} />

        {isTimedIn && gpsWarning && (
          <View style={styles.gpsAlertBar}>
            <Ionicons name="warning-outline" size={16} color={colors.danger} />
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
          {BOTTOM_TABS.map((tab) => {
            const isActive =
              tab.href === '/'
                ? pathname === '/' || pathname === '/index'
                : pathname === tab.href;

            if (tab.isCenterAction) {
              return (
                <Pressable
                  key={tab.name}
                  onPress={() => router.replace(tab.href)}
                  style={({ pressed }) => [
                    styles.centerSlot,
                    pressed && { transform: [{ scale: 0.94 }] },
                  ]}
                  accessibilityRole="tab"
                  accessibilityLabel="Add new activity"
                  accessibilityState={{ selected: isActive }}
                >
                  <View style={[styles.centerButton, isActive && styles.centerButtonActive]}>
                    <Ionicons name="add" size={24} color={colors.inkOnBrand} />
                  </View>
                </Pressable>
              );
            }

            return (
              <Pressable
                key={tab.name}
                onPress={() => router.replace(tab.href)}
                style={styles.tabSlot}
                accessibilityRole="tab"
                accessibilityLabel={tab.label}
                accessibilityState={{ selected: isActive }}
              >
                {isActive && <View style={styles.activeIndicator} />}
                <Ionicons
                  name={isActive ? tab.activeIcon : tab.icon}
                  size={21}
                  color={isActive ? colors.ink : colors.inkMuted}
                />
                <Text style={[styles.tabLabel, isActive && styles.tabLabelActive]}>
                  {tab.label}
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

const styles = StyleSheet.create({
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
    width: 50,
    height: 38,
    borderRadius: radius.md,
    backgroundColor: colors.brandMuted,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(147, 197, 253, 0.35)',
  },
  centerButtonActive: {
    backgroundColor: colors.brandPressed,
    borderColor: colors.accent,
  },
});
