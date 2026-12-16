import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Path, Polygon, Rect } from 'react-native-svg';

import { colors } from '../theme/tokens';

interface VosLogoProps {
  size?: number;
  variant?: 'mark' | 'lockup';
  tone?: 'light' | 'dark'; // 'dark' = light text for dark navy backgrounds
}

export function VosLogo({ size = 44, variant = 'mark', tone = 'light' }: VosLogoProps) {
  const isOnDark = tone === 'dark';

  const mark = (
    <Svg width={size} height={size} viewBox="0 0 100 100" accessibilityLabel="VOS Logo">
      {/* Executive Navy Tile */}
      <Rect
        x="0"
        y="0"
        width="100"
        height="100"
        rx="22"
        fill={isOnDark ? colors.brandElevated : colors.brand}
        stroke={isOnDark ? colors.brandBorder : 'none'}
        strokeWidth={isOnDark ? '2' : '0'}
      />

      {/* Architectural Shield Outline */}
      <Polygon
        points="50,14 81,28 81,59 71,74 50,86 29,74 19,59 19,28"
        fill="none"
        stroke={colors.inkOnBrand}
        strokeWidth="2.8"
        strokeLinejoin="miter"
      />

      {/* Geometric V Monogram */}
      <Path d="M29,34 L40,34 L46,48.5 L35.5,48.5 Z" fill={colors.inkOnBrand} />
      <Path d="M60,34 L71,34 L64.5,48.5 L54,48.5 Z" fill={colors.inkOnBrand} />
      <Path
        d="M37,53.5 L47.5,53.5 L50,60.5 L52.5,53.5 L63,53.5 L54.5,73 L45.5,73 Z"
        fill={colors.inkOnBrand}
      />

      {/* Horizontal Precision Monitoring Pulse */}
      <Path
        d="M20,51 L44.5,51 L50,38.5 L55.5,51 L80,51"
        fill="none"
        stroke={colors.inkOnBrand}
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Brushed Gold Apex Dot */}
      <Circle cx="50" cy="37.5" r="4.2" fill={colors.accent} />
    </Svg>
  );

  if (variant === 'mark') {
    return mark;
  }

  return (
    <View style={styles.lockup}>
      {mark}
      <View style={styles.wordmarkContainer}>
        <View style={styles.brandRow}>
          <Text style={[styles.brandTitle, isOnDark && styles.brandTitleDark]}>VOS</Text>
          <View style={styles.dot} />
          <Text style={[styles.brandTag, isOnDark && styles.brandTagDark]}>GSM</Text>
        </View>
        <Text style={[styles.brandSubtitle, isOnDark && styles.brandSubtitleDark]}>
          GENERAL SERVICE MONITORING
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  lockup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  wordmarkContainer: {
    justifyContent: 'center',
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  brandTitle: {
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: -0.5,
    color: colors.ink,
  },
  brandTitleDark: {
    color: colors.inkOnBrand,
  },
  dot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.accent,
  },
  brandTag: {
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 1.1,
    color: colors.brand,
  },
  brandTagDark: {
    color: colors.accent,
  },
  brandSubtitle: {
    marginTop: 2,
    fontSize: 10,
    fontWeight: '600',
    letterSpacing: 1.2,
    color: colors.inkMuted,
  },
  brandSubtitleDark: {
    color: colors.inkOnBrandMuted,
  },
});
