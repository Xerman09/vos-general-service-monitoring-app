import React, { useEffect, useMemo, useRef } from 'react';
import {
  ActivityIndicator,
  Animated,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  Bell,
  CheckSquare,
  Home,
  LogOut,
  MapPin,
  Moon,
  PlusCircle,
  RefreshCw,
  Sun,
  User,
  X,
  type LucideIcon,
} from 'lucide-react-native';
import { router, usePathname } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAuth } from '../context/AuthContext';
import { useOffline } from '../context/OfflineContext';
import { useTheme } from '../context/ThemeContext';
import { radius, spacing, type ThemeColors } from '../theme/tokens';
import { getUserFullName, getUserInitials } from '../types/user';
import { VosLogo } from './VosLogo';

interface SideDrawerProps {
  visible: boolean;
  onClose: () => void;
}

interface DrawerNavItem {
  label: string;
  href: '/' | '/tasks' | '/monitor' | '/create' | '/alerts' | '/profile';
  Icon: LucideIcon;
}

const NAV_ITEMS: DrawerNavItem[] = [
  { label: 'Home', href: '/', Icon: Home },
  { label: "Today's Tasks", href: '/tasks', Icon: CheckSquare },
  { label: 'GPS Monitor', href: '/monitor', Icon: MapPin },
  { label: 'New Task', href: '/create', Icon: PlusCircle },
  { label: 'Alerts', href: '/alerts', Icon: Bell },
  { label: 'Profile', href: '/profile', Icon: User },
];

const DRAWER_WIDTH = 288;

export function SideDrawer({ visible, onClose }: SideDrawerProps) {
  const { session, signOut } = useAuth();
  const { isSyncing, pendingCount, forceSync } = useOffline();
  const { colors, isDark, toggleTheme } = useTheme();
  const styles = useMemo(() => createStyles(colors, isDark), [colors, isDark]);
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
        <Animated.View style={[styles.backdrop, { opacity: backdropOpacity }]}>
          <Pressable style={styles.backdropPress} onPress={onClose} />
        </Animated.View>

        <Animated.View style={[styles.panel, { transform: [{ translateX }] }]}>
          <SafeAreaView style={styles.panelSafe} edges={['top', 'bottom']}>
            <View>
              {/* Brand Header */}
              <View style={styles.brandRow}>
                <VosLogo size={30} variant="lockup" tone={isDark ? 'dark' : 'light'} />
                <Pressable
                  onPress={onClose}
                  hitSlop={10}
                  style={({ pressed }) => [styles.closeBtn, pressed && styles.closeBtnPressed]}
                  accessibilityLabel="Close menu"
                >
                  <X size={19} color={colors.inkSecondary} strokeWidth={1.9} />
                </Pressable>
              </View>

              {/* Signed-in Employee Summary */}
              <View style={styles.userBlock}>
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
                </View>
              </View>

              {/* Navigation Links */}
              <View style={styles.navSection}>
                {NAV_ITEMS.map(({ label, href, Icon }) => {
                  const isActive =
                    href === '/'
                      ? pathname === '/' || pathname === '/index'
                      : pathname === href;

                  return (
                    <Pressable
                      key={href}
                      onPress={() => handleNavigate(href)}
                      style={({ pressed }) => [
                        styles.navItem,
                        isActive && styles.navItemActive,
                        pressed && !isActive && styles.navItemPressed,
                      ]}
                    >
                      <Icon
                        size={18}
                        color={isActive ? colors.accent : colors.inkSecondary}
                        strokeWidth={isActive ? 2.1 : 1.8}
                      />
                      <Text style={[styles.navLabel, isActive && styles.navLabelActive]}>
                        {label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            {/* Bottom Utility Rows */}
            <View style={styles.footer}>
              <Pressable
                onPress={toggleTheme}
                style={({ pressed }) => [styles.footerRow, pressed && styles.navItemPressed]}
              >
                {isDark ? (
                  <Sun size={17} color={colors.inkSecondary} strokeWidth={1.8} />
                ) : (
                  <Moon size={17} color={colors.inkSecondary} strokeWidth={1.8} />
                )}
                <Text style={styles.footerRowText}>
                  {isDark ? 'Light mode' : 'Dark mode'}
                </Text>
              </Pressable>

              <Pressable
                onPress={forceSync}
                disabled={isSyncing}
                style={({ pressed }) => [
                  styles.footerRow,
                  pressed && !isSyncing && styles.navItemPressed,
                  isSyncing && { opacity: 0.6 },
                ]}
              >
                {isSyncing ? (
                  <ActivityIndicator size="small" color={colors.accent} />
                ) : (
                  <RefreshCw size={17} color={colors.inkSecondary} strokeWidth={1.8} />
                )}
                <Text style={styles.footerRowText}>
                  {isSyncing
                    ? 'Syncing...'
                    : pendingCount > 0
                      ? `Force sync (${pendingCount})`
                      : 'Force sync'}
                </Text>
              </Pressable>

              <View style={styles.footerDivider} />

              <Pressable
                onPress={handleSignOut}
                style={({ pressed }) => [styles.footerRow, pressed && styles.navItemPressed]}
              >
                <LogOut size={17} color={colors.danger} strokeWidth={1.8} />
                <Text style={styles.signOutText}>Sign out</Text>
              </Pressable>
            </View>
          </SafeAreaView>
        </Animated.View>
      </View>
    </Modal>
  );
}

const createStyles = (colors: ThemeColors, isDark: boolean) =>
  StyleSheet.create({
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
      backgroundColor: isDark ? 'rgba(3, 9, 18, 0.65)' : 'rgba(15, 23, 42, 0.32)',
    },
    backdropPress: {
      flex: 1,
    },
    panel: {
      width: DRAWER_WIDTH,
      height: '100%',
      backgroundColor: colors.surface,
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
      paddingTop: spacing.md,
      paddingBottom: spacing.md,
    },
    closeBtn: {
      width: 32,
      height: 32,
      borderRadius: radius.pill,
      alignItems: 'center',
      justifyContent: 'center',
    },
    closeBtnPressed: {
      backgroundColor: colors.surfaceSubtle,
    },
    userBlock: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      paddingHorizontal: spacing.lg,
      paddingVertical: spacing.md,
      marginBottom: spacing.sm,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: colors.borderStrong,
    },
    avatar: {
      width: 40,
      height: 40,
      borderRadius: radius.pill,
      backgroundColor: isDark ? colors.brandElevated : colors.brand,
      alignItems: 'center',
      justifyContent: 'center',
    },
    avatarText: {
      fontSize: 13,
      fontWeight: '700',
      color: colors.inkOnBrand,
    },
    userInfo: {
      flex: 1,
    },
    userName: {
      fontSize: 15,
      fontWeight: '600',
      color: colors.ink,
    },
    userPosition: {
      fontSize: 12,
      color: colors.inkSecondary,
      marginTop: 1,
    },
    navSection: {
      paddingHorizontal: spacing.md,
      paddingTop: spacing.xs,
      gap: 2,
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
      backgroundColor: colors.accentTint,
    },
    navItemPressed: {
      backgroundColor: colors.surfaceSubtle,
    },
    navLabel: {
      fontSize: 14,
      fontWeight: '500',
      color: colors.inkSecondary,
    },
    navLabelActive: {
      color: colors.accent,
      fontWeight: '600',
    },
    footer: {
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.md,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: colors.borderStrong,
      gap: 2,
    },
    footerRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      paddingHorizontal: spacing.md,
      paddingVertical: 11,
      borderRadius: radius.md,
    },
    footerRowText: {
      fontSize: 14,
      fontWeight: '500',
      color: colors.ink,
    },
    footerDivider: {
      height: StyleSheet.hairlineWidth,
      backgroundColor: colors.borderStrong,
      marginVertical: 4,
      marginHorizontal: spacing.md,
    },
    signOutText: {
      fontSize: 14,
      fontWeight: '500',
      color: colors.danger,
    },
  });
