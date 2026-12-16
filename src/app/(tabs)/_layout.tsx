import React, { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Redirect, Tabs, router, usePathname } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppHeader } from '../../components/AppHeader';
import { SideDrawer } from '../../components/SideDrawer';
import { VosLogo } from '../../components/VosLogo';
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
    label: 'Log',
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
  if (pathname === '/monitor') return 'Monitoring';
  if (pathname === '/create') return 'New Entry';
  if (pathname === '/alerts') return 'Alerts';
  if (pathname === '/profile') return 'Profile';
  return 'General Service';
}

export default function TabsLayout() {
  const { session, isHydrating } = useAuth();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const pathname = usePathname();

  if (isHydrating) {
    return (
      <View style={styles.splashContainer}>
        <VosLogo size={52} variant="mark" />
        <ActivityIndicator size="small" color={colors.brand} style={styles.splashSpinner} />
      </View>
    );
  }

  if (!session) {
    return <Redirect href="/login" />;
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <AppHeader title={getScreenTitle(pathname)} onOpenDrawer={() => setDrawerOpen(true)} />

      <View style={styles.contentWrap}>
        <Tabs
          screenOptions={{
            headerShown: false,
            tabBarStyle: { display: 'none' },
          }}
        >
          <Tabs.Screen name="index" />
          <Tabs.Screen name="monitor" />
          <Tabs.Screen name="create" />
          <Tabs.Screen name="alerts" />
          <Tabs.Screen name="profile" />
        </Tabs>
      </View>

      {/* 5-Button TikTok / Shopee-style Bottom Navigation Bar */}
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
                accessibilityLabel="Create new monitoring entry"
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
              <Ionicons
                name={isActive ? tab.activeIcon : tab.icon}
                size={21}
                color={isActive ? colors.brand : colors.inkMuted}
              />
              <Text style={[styles.tabLabel, isActive && styles.tabLabelActive]}>
                {tab.label}
              </Text>
              {isActive && <View style={styles.activeIndicator} />}
            </Pressable>
          );
        })}
      </View>

      <SideDrawer visible={drawerOpen} onClose={() => setDrawerOpen(false)} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.surface,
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
  bottomBar: {
    height: 62,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingHorizontal: spacing.xs,
  },
  tabSlot: {
    flex: 1,
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    position: 'relative',
  },
  tabLabel: {
    fontSize: 10,
    fontWeight: '600',
    color: colors.inkMuted,
    letterSpacing: 0.2,
  },
  tabLabelActive: {
    color: colors.brand,
    fontWeight: '700',
  },
  activeIndicator: {
    position: 'absolute',
    top: 0,
    width: 22,
    height: 2,
    borderRadius: 1,
    backgroundColor: colors.brand,
  },
  centerSlot: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerButton: {
    width: 46,
    height: 36,
    borderRadius: radius.md,
    backgroundColor: colors.brand,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: colors.brandTint,
  },
  centerButtonActive: {
    backgroundColor: colors.brandPressed,
    borderColor: colors.accent,
  },
});
