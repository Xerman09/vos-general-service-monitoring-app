import React, { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Menu, Moon, ShieldAlert, Sun } from 'lucide-react-native';
import { router } from 'expo-router';

import { useAuth } from '../context/AuthContext';
import { useSos } from '../context/SosContext';
import { useTheme } from '../context/ThemeContext';
import { radius, spacing, type ThemeColors } from '../theme/tokens';
import { getUserInitials } from '../types/user';
import { VosLogo } from './VosLogo';

interface AppHeaderProps {
  title: string;
  onOpenDrawer: () => void;
}

export function AppHeader({ title, onOpenDrawer }: AppHeaderProps) {
  const { session } = useAuth();
  const { openSosModal } = useSos();
  const { colors, isDark, toggleTheme } = useTheme();
  const styles = useMemo(() => createStyles(colors, isDark), [colors, isDark]);
  const initials = session ? getUserInitials(session.user) : 'VS';

  return (
    <View style={styles.header}>
      <View style={styles.left}>
        <Pressable
          onPress={onOpenDrawer}
          hitSlop={8}
          style={({ pressed }) => [styles.iconBtn, pressed && styles.iconBtnPressed]}
          accessibilityLabel="Open navigation menu"
          accessibilityRole="button"
        >
          <Menu size={21} color={isDark ? colors.inkOnBrand : colors.ink} strokeWidth={2} />
        </Pressable>

        <View style={styles.titleWrap}>
          <VosLogo size={28} variant="mark" tone="dark" />
          <Text style={styles.title} numberOfLines={1}>
            {title}
          </Text>
        </View>
      </View>

      <View style={styles.right}>
        <Pressable
          onPress={openSosModal}
          hitSlop={6}
          style={({ pressed }) => [styles.sosBtn, pressed && { opacity: 0.85 }]}
          accessibilityLabel="Emergency SOS"
          accessibilityRole="button"
        >
          <ShieldAlert size={13} color={colors.danger} strokeWidth={2.4} />
          <Text style={styles.sosText}>SOS</Text>
        </Pressable>

        <Pressable
          onPress={toggleTheme}
          hitSlop={8}
          style={({ pressed }) => [styles.iconBtn, pressed && styles.iconBtnPressed]}
          accessibilityLabel={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
          accessibilityRole="button"
        >
          {isDark ? (
            <Sun size={18} color={colors.accent} strokeWidth={2} />
          ) : (
            <Moon size={18} color={colors.ink} strokeWidth={2} />
          )}
        </Pressable>

        <Pressable
          onPress={() => router.replace('/profile')}
          style={({ pressed }) => [styles.avatarBtn, pressed && { opacity: 0.85 }]}
          accessibilityLabel="Profile"
        >
          <Text style={styles.avatarText}>{initials}</Text>
        </Pressable>
      </View>
    </View>
  );
}

const createStyles = (colors: ThemeColors, isDark: boolean) =>
  StyleSheet.create({
    header: {
      height: 58,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: spacing.md,
      backgroundColor: isDark ? colors.brand : colors.surface,
      borderBottomWidth: 1,
      borderBottomColor: isDark ? colors.brandBorder : colors.border,
    },
    left: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      flex: 1,
    },
    titleWrap: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
    },
    title: {
      fontSize: 16,
      fontWeight: '700',
      letterSpacing: -0.3,
      color: isDark ? colors.inkOnBrand : colors.ink,
    },
    right: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    sosBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      paddingHorizontal: 9,
      paddingVertical: 6,
      borderRadius: radius.sm,
      backgroundColor: colors.dangerTint,
      borderWidth: 1,
      borderColor: colors.dangerBorder,
      marginRight: 2,
    },
    sosText: {
      fontSize: 11,
      fontWeight: '800',
      letterSpacing: 0.8,
      color: colors.danger,
    },
    iconBtn: {
      width: 36,
      height: 36,
      borderRadius: radius.sm,
      alignItems: 'center',
      justifyContent: 'center',
    },
    iconBtnPressed: {
      backgroundColor: isDark ? colors.brandElevated : colors.surfaceSubtle,
    },
    avatarBtn: {
      width: 32,
      height: 32,
      borderRadius: radius.sm,
      backgroundColor: isDark ? colors.brandElevated : colors.brand,
      borderWidth: 1,
      borderColor: isDark ? colors.brandBorder : colors.brand,
      alignItems: 'center',
      justifyContent: 'center',
      marginLeft: 2,
    },
    avatarText: {
      fontSize: 11,
      fontWeight: '800',
      letterSpacing: 0.5,
      color: isDark ? colors.accent : colors.inkOnBrand,
    },
  });
