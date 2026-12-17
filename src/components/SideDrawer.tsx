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
  href: '/' | '/monitor' | '/create' | '/alerts' | '/profile';
  Icon: LucideIcon;
}

const NAV_ITEMS: DrawerNavItem[] = [
  { label: 'Home', href: '/', Icon: Home },
  { label: 'GPS Monitor', href: '/monitor', Icon: MapPin },
  { label: 'New Task', href: '/create', Icon: PlusCircle },
  { label: 'Alerts', href: '/alerts', Icon: Bell },
  { label: 'Profile', href: '/profile', Icon: User },
];

const DRAWER_WIDTH = 296;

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
            {/* Brand Header */}
            <View style={styles.brandRow}>
              <VosLogo size={32} variant="lockup" tone={isDark ? 'dark' : 'light'} />
              <Pressable
                onPress={onClose}
                hitSlop={10}
                style={({ pressed }) => [styles.closeBtn, pressed && styles.closeBtnPressed]}
                accessibilityLabel="Close menu"
              >
                <X size={19} color={colors.inkSecondary} strokeWidth={2} />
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
                <Text style={styles.userEmail} numberOfLines={1}>
                  {user.user_email}
                </Text>
              </View>
            </View>

            {/* Navigation Links */}
            <View style={styles.navSection}>
              <Text style={styles.navHeading}>NAVIGATION</Text>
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
                    {isActive && <View style={styles.activeRail} />}
                    <Icon
                      size={18}
                      color={isActive ? colors.accent : colors.inkSecondary}
                      strokeWidth={2}
                    />
                    <Text style={[styles.navLabel, isActive && styles.navLabelActive]}>
                      {label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {/* Bottom Footer */}
            <View style={styles.footer}>
              <Pressable
                onPress={toggleTheme}
                style={({ pressed }) => [styles.utilityBtn, pressed && { opacity: 0.85 }]}
              >
                {isDark ? (
                  <Sun size={16} color={colors.accent} strokeWidth={2} />
                ) : (
                  <Moon size={16} color={colors.ink} strokeWidth={2} />
                )}
                <Text style={styles.utilityText}>
                  {isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
                </Text>
              </Pressable>

              <Pressable
                onPress={forceSync}
                disabled={isSyncing}
                style={({ pressed }) => [
                  styles.utilityBtn,
                  pressed && !isSyncing && { opacity: 0.85 },
                  isSyncing && { opacity: 0.7 },
                ]}
              >
                {isSyncing ? (
                  <ActivityIndicator size="small" color={colors.ink} />
                ) : (
                  <RefreshCw size={16} color={colors.ink} strokeWidth={2} />
                )}
                <Text style={styles.utilityText}>
                  {isSyncing
                    ? 'Syncing...'
                    : pendingCount > 0
                      ? `Force Sync (${pendingCount})`
                      : 'Force Sync'}
                </Text>
              </Pressable>

              <Pressable
                onPress={handleSignOut}
                style={({ pressed }) => [styles.signOutBtn, pressed && styles.signOutBtnPressed]}
              >
                <LogOut size={17} color={colors.danger} strokeWidth={2} />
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
      backgroundColor: isDark ? 'rgba(4, 11, 22, 0.62)' : 'rgba(11, 31, 58, 0.35)',
    },
    backdropPress: {
      flex: 1,
    },
    panel: {
      width: DRAWER_WIDTH,
      height: '100%',
      backgroundColor: isDark ? colors.brand : colors.surface,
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
      backgroundColor: colors.surfaceElevated,
    },
    userCard: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      margin: spacing.lg,
      padding: spacing.md,
      borderRadius: radius.md,
      backgroundColor: isDark ? colors.brandElevated : colors.ground,
      borderWidth: 1,
      borderColor: colors.border,
    },
    avatar: {
      width: 40,
      height: 40,
      borderRadius: radius.sm,
      backgroundColor: colors.brand,
      borderWidth: 1,
      borderColor: colors.brandBorder,
      alignItems: 'center',
      justifyContent: 'center',
    },
    avatarText: {
      fontSize: 13,
      fontWeight: '800',
      color: isDark ? colors.accent : colors.inkOnBrand,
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
    userEmail: {
      fontSize: 11,
      color: colors.inkMuted,
      marginTop: 2,
    },
    navSection: {
      flex: 1,
      paddingHorizontal: spacing.md,
      gap: 4,
    },
    navHeading: {
      fontSize: 10,
      fontWeight: '700',
      letterSpacing: 1.2,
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
      position: 'relative',
    },
    navItemActive: {
      backgroundColor: colors.surfaceElevated,
    },
    navItemPressed: {
      backgroundColor: colors.surfaceSubtle,
    },
    activeRail: {
      position: 'absolute',
      left: 0,
      top: 8,
      bottom: 8,
      width: 3,
      borderRadius: 2,
      backgroundColor: colors.accent,
    },
    navLabel: {
      fontSize: 14,
      fontWeight: '600',
      color: colors.inkSecondary,
    },
    navLabelActive: {
      color: colors.ink,
      fontWeight: '700',
    },
    footer: {
      padding: spacing.lg,
      borderTopWidth: 1,
      borderTopColor: colors.border,
      gap: 10,
    },
    utilityBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      paddingVertical: 10,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.borderStrong,
      backgroundColor: colors.surfaceElevated,
    },
    utilityText: {
      fontSize: 13,
      fontWeight: '700',
      color: colors.ink,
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
