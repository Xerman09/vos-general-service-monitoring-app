import React, { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Menu, Moon, ShieldAlert, Sun } from 'lucide-react-native';

import { useSos } from '../context/SosContext';
import { useTheme } from '../context/ThemeContext';
import { radius, spacing, textFont, type ThemeColors } from '../theme/tokens';

interface AppHeaderProps {
  title: string;
  onOpenDrawer: () => void;
}

export function AppHeader({ title, onOpenDrawer }: AppHeaderProps) {
  const { openSosModal } = useSos();
  const { colors, isDark, toggleTheme } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  return (
    <View style={styles.header}>
      <View style={styles.left}>
        <Pressable
          onPress={onOpenDrawer}
          hitSlop={10}
          style={({ pressed }) => [styles.iconBtn, pressed && styles.iconBtnPressed]}
          accessibilityLabel="Open navigation menu"
          accessibilityRole="button"
        >
          <Menu size={21} color={colors.ink} strokeWidth={1.9} />
        </Pressable>

        <Text style={styles.title} numberOfLines={1}>
          {title}
        </Text>
      </View>

      <View style={styles.right}>
        <Pressable
          onPress={openSosModal}
          hitSlop={8}
          style={({ pressed }) => [styles.sosBtn, pressed && { opacity: 0.78 }]}
          accessibilityLabel="Emergency SOS"
          accessibilityRole="button"
        >
          <ShieldAlert size={14} color={colors.danger} strokeWidth={2.2} />
          <Text style={styles.sosText}>SOS</Text>
        </Pressable>

        <Pressable
          onPress={toggleTheme}
          hitSlop={10}
          style={({ pressed }) => [styles.iconBtn, pressed && styles.iconBtnPressed]}
          accessibilityLabel={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
          accessibilityRole="button"
        >
          {isDark ? (
            <Sun size={19} color={colors.inkSecondary} strokeWidth={1.9} />
          ) : (
            <Moon size={19} color={colors.inkSecondary} strokeWidth={1.9} />
          )}
        </Pressable>
      </View>
    </View>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    header: {
      height: 54,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: spacing.md,
      backgroundColor: colors.ground,
    },
    left: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      flex: 1,
    },
    title: {
      fontSize: 17,
      ...textFont('semibold'),
      letterSpacing: -0.3,
      color: colors.ink,
    },
    right: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
    },
    sosBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      paddingHorizontal: 10,
      paddingVertical: 6,
      borderRadius: radius.pill,
      backgroundColor: colors.dangerTint,
    },
    sosText: {
      fontSize: 12,
      ...textFont('bold'),
      letterSpacing: 0.3,
      color: colors.danger,
    },
    iconBtn: {
      width: 36,
      height: 36,
      borderRadius: radius.pill,
      alignItems: 'center',
      justifyContent: 'center',
    },
    iconBtnPressed: {
      backgroundColor: colors.surfaceSubtle,
    },
  });
