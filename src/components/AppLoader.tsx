import React, { useEffect, useMemo, useRef } from 'react';
import { Animated, Easing, Platform, StyleSheet, Text, View, useWindowDimensions } from 'react-native';

import { useTheme } from '../context/ThemeContext';
import { radius, type ThemeColors } from '../theme/tokens';
import { VosLogo } from './VosLogo';

interface AppLoaderProps {
  label?: string;
}

const TRACK_WIDTH = 148;
const BAR_WIDTH = 52;

export function AppLoader({ label = 'Preparing workspace' }: AppLoaderProps) {
  const { colors, isDark } = useTheme();
  const { width } = useWindowDimensions();
  const isWideWeb = Platform.OS === 'web' && width > 560;
  const styles = useMemo(() => createStyles(colors), [colors]);

  const pulseAnim = useRef(new Animated.Value(0)).current;
  const glideAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const pulse = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 1100,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 0,
          duration: 1100,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ])
    );

    const glide = Animated.loop(
      Animated.timing(glideAnim, {
        toValue: 1,
        duration: 1350,
        easing: Easing.inOut(Easing.cubic),
        useNativeDriver: true,
      })
    );

    pulse.start();
    glide.start();

    return () => {
      pulse.stop();
      glide.stop();
    };
  }, [pulseAnim, glideAnim]);

  const logoScale = pulseAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.97, 1.03],
  });

  const logoOpacity = pulseAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.88, 1],
  });

  const translateX = glideAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [-BAR_WIDTH, TRACK_WIDTH],
  });

  return (
    <View style={[styles.outerBackdrop, isWideWeb && styles.outerBackdropWide]}>
      <View style={[styles.container, isWideWeb && styles.mobileFrame]}>
        <Animated.View
          style={[
            styles.logoWrap,
            { transform: [{ scale: logoScale }], opacity: logoOpacity },
          ]}
        >
          <VosLogo size={64} variant="mark" tone={isDark ? 'dark' : 'light'} />
        </Animated.View>

        <Text style={styles.brand}>VOS</Text>
        <Text style={styles.subtitle}>General Service Monitoring</Text>

        {/* Precision Gliding Progress Rail */}
        <View style={styles.track}>
          <Animated.View style={[styles.bar, { transform: [{ translateX }] }]} />
        </View>

        <Text style={styles.status}>{label}</Text>
      </View>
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
    container: {
      flex: 1,
      width: '100%',
      backgroundColor: colors.ground,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: 32,
    },
    mobileFrame: {
      maxWidth: 440,
      maxHeight: 900,
      borderRadius: 24,
      borderWidth: 1,
      borderColor: colors.borderStrong,
      overflow: 'hidden',
    },
    logoWrap: {
      marginBottom: 16,
    },
    brand: {
      fontSize: 20,
      fontWeight: '800',
      letterSpacing: -0.4,
      color: colors.ink,
    },
    subtitle: {
      fontSize: 12,
      fontWeight: '500',
      color: colors.inkMuted,
      marginTop: 2,
      marginBottom: 28,
    },
    track: {
      width: TRACK_WIDTH,
      height: 3,
      borderRadius: radius.pill,
      backgroundColor: colors.surfaceElevated,
      overflow: 'hidden',
    },
    bar: {
      width: BAR_WIDTH,
      height: '100%',
      borderRadius: radius.pill,
      backgroundColor: colors.accent,
    },
    status: {
      marginTop: 14,
      fontSize: 11,
      fontWeight: '600',
      letterSpacing: 0.4,
      color: colors.inkMuted,
    },
  });
