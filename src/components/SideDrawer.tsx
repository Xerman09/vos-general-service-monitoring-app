import React, { useEffect, useRef } from 'react';
import {
  Animated,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router, usePathname } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';

import { env } from '../config/env';
import { useAuth } from '../context/AuthContext';
import { colors, radius, spacing } from '../theme/tokens';
import { getUserFullName, getUserInitials } from '../types/user';
import { VosLogo } from './VosLogo';

interface SideDrawerProps {
  visible: boolean;
  onClose: () => void;
}

interface DrawerNavItem {
  label: string;
  href: '/' | '/monitor' | '/create' | '/alerts' | '/profile';
  icon: keyof typeof Ionicons.glyphMap;
}

const NAV_ITEMS: DrawerNavItem[] = [
  { label: 'Home', href: '/', icon: 'home-outline' },
  { label: 'Monitoring', href: '/monitor', icon: 'pulse-outline' },
  { label: 'New Entry', href: '/create', icon: 'add-circle-outline' },
  { label: 'Alerts', href: '/alerts', icon: 'notifications-outline' },
  { label: 'Profile', href: '/profile', icon: 'person-outline' },
];

const DRAWER_WIDTH = 292;

export function SideDrawer({ visible, onClose }: SideDrawerProps) {
  const { session, signOut } = useAuth();
  const pathname = usePathname();
  const translateX = useRef(new Animated.Value(-DRAWER_WIDTH)).current;
  const backdropOpacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (visible) {
      Animated.parallel([
        Animated.timing(translateX, {
          toValue: 0,
          duration: 210,
          useNativeDriver: true,
        }),
        Animated.timing(backdropOpacity, {
          toValue: 1,
          duration: 210,
          useNativeDriver: true,
        }),
      ]).start();
    } else {
      translateX.setValue(-DRAWER_WIDTH);
      backdropOpacity.setValue(0);
    }
  }, [visible, translateX, backdropOpacity]);

  if (!visible || !session) return null;

  const { user } = session;
  const fullName = getUserFullName(user);
  const initials = getUserInitials(user);
  const hostLabel = env.apiBaseUrl.replace(/^https?:\/\//, '');

  function handleNavigate(href: DrawerNavItem['href']) {
    onClose();
    router.replace(href);
  }

  async function handleSignOut() {
    onClose();
    await signOut();
    router.replace('/login');
  }

  return (
    <Modal
      transparent
      visible={visible}
      animationType="none"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <View style={styles.root}>
        {/* Dimmed Backdrop */}
        <Animated.View style={[styles.backdrop, { opacity: backdropOpacity }]}>
          <Pressable style={styles.backdropPress} onPress={onClose} />
        </Animated.View>

        {/* Drawer Panel */}
        <Animated.View style={[styles.panel, { transform: [{ translateX }] }]}>
          <SafeAreaView style={styles.panelSafe} edges={['top', 'bottom']}>
            {/* Brand Header */}
            <View style={styles.brandRow}>
              <VosLogo size={32} variant="lockup" />
              <Pressable
                onPress={onClose}
                hitSlop={10}
                style={({ pressed }) => [styles.closeBtn, pressed && styles.closeBtnPressed]}
                accessibilityLabel="Close menu"
              >
                <Ionicons name="close" size={20} color={colors.inkSecondary} />
              </Pressable>
            </View>

            {/* Signed-in Employee Summary */}
            <View style={styles.userCard}>
              <View style={styles.avatar}>
                <Text style={styles.avatarText}>{initials}</Text>
              </View>
              <View style={styles.userInfo}>
                <Text style={styles.userName} numberOfLines={1}>
                  {fullName}
                </Text>
                <Text style={styles.userPosition} numberOfLines={1}>
                  {user.user_position || user.role}
                </Text>
                <Text style={styles.userMeta}>ID #{user.user_id}</Text>
              </View>
            </View>

            {/* Navigation Links */}
            <View style={styles.navSection}>
              <Text style={styles.navHeading}>NAVIGATION</Text>
              {NAV_ITEMS.map((item) => {
                const isActive =
                  item.href === '/'
                    ? pathname === '/' || pathname === '/index'
                    : pathname === item.href;

                return (
                  <Pressable
                    key={item.href}
                    onPress={() => handleNavigate(item.href)}
                    style={({ pressed }) => [
                      styles.navItem,
                      isActive && styles.navItemActive,
                      pressed && !isActive && styles.navItemPressed,
                    ]}
                  >
                    <Ionicons
                      name={item.icon}
                      size={19}
                      color={isActive ? colors.brand : colors.inkSecondary}
                    />
                    <Text style={[styles.navLabel, isActive && styles.navLabelActive]}>
                      {item.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {/* Bottom Footer */}
            <View style={styles.footer}>
              <View style={styles.serverRow}>
                <View style={styles.serverDot} />
                <Text style={styles.serverText}>{hostLabel}</Text>
              </View>

              <Pressable
                onPress={handleSignOut}
                style={({ pressed }) => [styles.signOutBtn, pressed && styles.signOutBtnPressed]}
              >
                <Ionicons name="log-out-outline" size={18} color={colors.danger} />
                <Text style={styles.signOutText}>Sign out</Text>
              </Pressable>
            </View>
          </SafeAreaView>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    flexDirection: 'row',
  },
  backdrop: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(20, 23, 26, 0.42)',
  },
  backdropPress: {
    flex: 1,
  },
  panel: {
    width: DRAWER_WIDTH,
    height: '100%',
    backgroundColor: colors.surface,
    borderRightWidth: 1,
    borderRightColor: colors.border,
  },
  panelSafe: {
    flex: 1,
    justifyContent: 'space-between',
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeBtnPressed: {
    backgroundColor: colors.surfaceSubtle,
  },
  userCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    margin: spacing.lg,
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.ground,
    borderWidth: 1,
    borderColor: colors.border,
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: radius.sm,
    backgroundColor: colors.brand,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.inkOnBrand,
  },
  userInfo: {
    flex: 1,
  },
  userName: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.ink,
  },
  userPosition: {
    fontSize: 12,
    color: colors.inkSecondary,
    marginTop: 1,
  },
  userMeta: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.inkMuted,
    marginTop: 2,
    fontVariant: ['tabular-nums'],
  },
  navSection: {
    flex: 1,
    paddingHorizontal: spacing.md,
    gap: 4,
  },
  navHeading: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1.1,
    color: colors.inkMuted,
    paddingHorizontal: spacing.sm,
    marginBottom: 4,
  },
  navItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: spacing.md,
    paddingVertical: 11,
    borderRadius: radius.md,
  },
  navItemActive: {
    backgroundColor: colors.brandTint,
  },
  navItemPressed: {
    backgroundColor: colors.ground,
  },
  navLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.inkSecondary,
  },
  navLabelActive: {
    color: colors.brand,
    fontWeight: '700',
  },
  footer: {
    padding: spacing.lg,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    gap: spacing.md,
  },
  serverRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  serverDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: colors.brandMuted,
  },
  serverText: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.inkMuted,
    fontVariant: ['tabular-nums'],
  },
  signOutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 10,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.dangerBorder,
    backgroundColor: colors.dangerTint,
  },
  signOutBtnPressed: {
    opacity: 0.85,
  },
  signOutText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.danger,
  },
});
