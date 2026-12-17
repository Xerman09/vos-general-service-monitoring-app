import React, { useEffect } from 'react';
import { Platform } from 'react-native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import '../tasks/backgroundLocationTask';
import { BiometricEnrollModal } from '../components/BiometricEnrollModal';
import { SosModal } from '../components/SosModal';
import { UpdateModal } from '../components/UpdateModal';
import { ActivityProvider } from '../context/ActivityContext';
import { AttendanceProvider } from '../context/AttendanceContext';
import { AuthProvider } from '../context/AuthContext';
import { OfflineProvider } from '../context/OfflineContext';
import { SosProvider } from '../context/SosContext';
import { ThemeProvider, useTheme } from '../context/ThemeContext';

function ThemedAppShell() {
  const { colors, isDark } = useTheme();

  // Keep browser autofill background & text matched to current Dark / Light mode
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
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
