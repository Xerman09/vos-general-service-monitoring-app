import React, { useEffect } from 'react';
import { Platform } from 'react-native';
import {
  PlusJakartaSans_400Regular,
  PlusJakartaSans_500Medium,
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
  useFonts,
} from '@expo-google-fonts/plus-jakarta-sans';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import '../tasks/backgroundLocationTask';
import { BiometricEnrollModal } from '../components/BiometricEnrollModal';
import { GpsEnforcementModal } from '../components/GpsEnforcementModal';
import { SosModal } from '../components/SosModal';
import { UpdateModal } from '../components/UpdateModal';
import { ActivityProvider } from '../context/ActivityContext';
import { AttendanceProvider } from '../context/AttendanceContext';
import { AuthProvider } from '../context/AuthContext';
import { OfflineProvider } from '../context/OfflineContext';
import { SosProvider } from '../context/SosContext';
import { ThemeProvider, useTheme } from '../context/ThemeContext';

SplashScreen.preventAutoHideAsync().catch(() => {});

function ThemedAppShell() {
  const { colors, isDark } = useTheme();
  const [fontsLoaded, fontError] = useFonts({
    PlusJakartaSans_400Regular,
    PlusJakartaSans_500Medium,
    PlusJakartaSans_600SemiBold,
    PlusJakartaSans_700Bold,
  });

  useEffect(() => {
    if (fontsLoaded || fontError) {
      SplashScreen.hideAsync().catch(() => {});
    }
  }, [fontsLoaded, fontError]);

  // Apply crisp Plus Jakarta Sans + smooth font rendering & autofill styling on Web
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;

    const fontLinkId = 'vos-google-font-jakarta';
    if (!document.getElementById(fontLinkId)) {
      const link = document.createElement('link');
      link.id = fontLinkId;
      link.rel = 'stylesheet';
      link.href =
        'https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap';
      document.head.appendChild(link);
    }

    const styleId = 'vos-input-autofill-theme-fix';
    let style = document.getElementById(styleId) as HTMLStyleElement | null;
    if (!style) {
      style = document.createElement('style');
      style.id = styleId;
      document.head.appendChild(style);
    }
    const bg = colors.surface;
    const fg = colors.ink;
    style.textContent = `
      html, body, #root,
      .css-text-146c3p1,
      .css-textHasAncestor-1jxf684,
      .css-textinput-11aywtz,
      input, textarea, button {
        font-family: 'Plus Jakarta Sans', 'PlusJakartaSans_400Regular', -apple-system, BlinkMacSystemFont, sans-serif !important;
        -webkit-font-smoothing: antialiased;
        -moz-osx-font-smoothing: grayscale;
      }
      input, textarea {
        outline: none !important;
        box-shadow: none !important;
        background-color: transparent !important;
      }
      input:-webkit-autofill,
      input:-webkit-autofill:hover,
      input:-webkit-autofill:focus,
      input:-webkit-autofill:active {
        -webkit-box-shadow: 0 0 0 1000px ${bg} inset !important;
        -webkit-text-fill-color: ${fg} !important;
        caret-color: ${fg} !important;
        transition: background-color 5000s ease-in-out 0s;
      }
    `;
  }, [colors.surface, colors.ink]);

  return (
    <AuthProvider>
      <OfflineProvider>
        <AttendanceProvider>
          <ActivityProvider>
            <SosProvider>
              <StatusBar style={isDark ? 'light' : 'dark'} />
              <Stack
                screenOptions={{
                  headerShown: false,
                  contentStyle: { backgroundColor: colors.ground },
                  animation: 'fade',
                }}
              />
              <BiometricEnrollModal />
              <GpsEnforcementModal />
              <SosModal />
              <UpdateModal />
            </SosProvider>
          </ActivityProvider>
        </AttendanceProvider>
      </OfflineProvider>
    </AuthProvider>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <ThemedAppShell />
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
