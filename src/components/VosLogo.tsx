import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Path, Polygon, Rect, Stop } from 'react-native-svg';

import { colors } from '../theme/tokens';

interface VosLogoProps {
  size?: number;
  variant?: 'mark' | 'lockup';
  tone?: 'light' | 'dark';
}

export function VosLogo({ size = 44, variant = 'mark', tone = 'dark' }: VosLogoProps) {
  const isOnDark = tone === 'dark';

  const mark = (
    <Svg width={size} height={size} viewBox="0 0 100 100" accessibilityLabel="VOS Logo">
      <Defs>
        <LinearGradient id="vosTileBg" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0%" stopColor="#132D52" />
          <Stop offset="100%" stopColor="#08172C" />
        </LinearGradient>
      </Defs>

      {/* Precision Navy Squircle Tile */}
      <Rect
        x="2"
        y="2"
        width="96"
        height="96"
        rx="24"
        fill="url(#vosTileBg)"
        stroke="rgba(148, 179, 219, 0.28)"
        strokeWidth="2.5"
      />

      {/* Crisp Architectural Hex Shield */}
      <Polygon
        points="50,15 80,30 80,60 50,85 20,60 20,30"
        fill="none"
        stroke="rgba(248, 250, 252, 0.88)"
        strokeWidth="3.5"
        strokeLinejoin="round"
      />

      {/* Clean Sculpted V Monogram */}
      <Path
        d="M32,36 L50,69 L68,36"
        fill="none"
        stroke="#F8FAFC"
        strokeWidth="7.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Precision Signal Apex Dot */}
      <Circle cx="50" cy="34" r="5" fill={colors.accent} />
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
          <Text style={[styles.brandTitle, !isOnDark && styles.brandTitleLight]}>VOS</Text>
          <View style={styles.dot} />
          <Text style={styles.brandTag}>GSM</Text>
        </View>
        <Text style={styles.brandSubtitle}>GENERAL SERVICE MONITORING</Text>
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
    color: colors.inkOnBrand,
  },
  brandTitleLight: {
    color: colors.brand,
  },
  dot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.accent,
  },
  brandTag: {
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 1.2,
    color: colors.accent,
  },
  brandSubtitle: {
    marginTop: 2,
    fontSize: 10,
    fontWeight: '600',
    letterSpacing: 1.2,
    color: colors.inkOnBrandMuted,
  },
});
