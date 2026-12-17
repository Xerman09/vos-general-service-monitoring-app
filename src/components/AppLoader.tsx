import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Platform, StyleSheet, Text, View, useWindowDimensions } from 'react-native';

import { useTheme } from '../context/ThemeContext';
import { radius, textFont } from '../theme/tokens';
import { VosLogo } from './VosLogo';

interface AppLoaderProps {
  label?: string;
}

const TRACK_WIDTH = 148;
const BAR_WIDTH = 52;

export function AppLoader({ label = 'Preparing workspace' }: AppLoaderProps) {
  const { colors, isDark } = useTheme();
  const { width } = useWindowDimensions();
  const [hydrated, setHydrated] = useState(Platform.OS !== 'web');
  const isWideWeb = hydrated && Platform.OS === 'web' && width > 560;

  useEffect(() => {
    setHydrated(true);
  }, []);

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
    <View
      style={[
        styles.outerBackdrop,
        { backgroundColor: isWideWeb ? colors.backdrop : colors.ground },
        isWideWeb && styles.outerBackdropWide,
      ]}
    >
      <View
        style={[
          styles.container,
          { backgroundColor: colors.ground },
          isWideWeb && [styles.mobileFrame, { borderColor: colors.borderStrong }],
        ]}
      >
        <Animated.View
          style={[
            styles.logoWrap,
            { transform: [{ scale: logoScale }], opacity: logoOpacity },
          ]}
        >
          <VosLogo size={64} variant="mark" tone={isDark ? 'dark' : 'light'} />
        </Animated.View>

        <Text style={[styles.brand, { color: colors.ink }]}>VOS</Text>
        <Text style={[styles.subtitle, { color: colors.inkSecondary }]}>
          General Service Monitoring
        </Text>

        {/* Precision Gliding Progress Rail */}
        <View style={[styles.track, { backgroundColor: colors.surfaceElevated }]}>
          <Animated.View
            style={[
              styles.bar,
              { backgroundColor: colors.accent, transform: [{ translateX }] },
            ]}
          />
        </View>

        <Text style={[styles.status, { color: colors.inkMuted }]}>{label}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  outerBackdrop: {
    flex: 1,
  },
  outerBackdropWide: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
  },
  container: {
    flex: 1,
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
  },
  mobileFrame: {
    maxWidth: 430,
    maxHeight: 880,
    borderRadius: 28,
    borderWidth: 1,
    overflow: 'hidden',
  },
  logoWrap: {
    marginBottom: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brand: {
    fontSize: 20,
    ...textFont('bold'),
    letterSpacing: -0.4,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 13,
    ...textFont('medium'),
    marginTop: 3,
    marginBottom: 28,
    textAlign: 'center',
  },
  track: {
    width: TRACK_WIDTH,
    height: 3,
    borderRadius: radius.pill,
    overflow: 'hidden',
  },
  bar: {
    width: BAR_WIDTH,
    height: '100%',
    borderRadius: radius.pill,
  },
  status: {
    marginTop: 14,
    fontSize: 12,
    ...textFont('medium'),
    textAlign: 'center',
  },
});
