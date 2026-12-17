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
import { colors } from '../theme/tokens';

export default function RootLayout() {
  // Fix Chrome/Brave bright-white autofill boxes & browser focus outlines on dark inputs
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    const styleId = 'vos-dark-input-autofill-fix';
    if (document.getElementById(styleId)) return;
    const style = document.createElement('style');
    style.id = styleId;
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
        -webkit-box-shadow: 0 0 0 1000px #0E2038 inset !important;
        -webkit-text-fill-color: #F1F5F9 !important;
        caret-color: #F1F5F9 !important;
        transition: background-color 5000s ease-in-out 0s;
      }
    `;
    document.head.appendChild(style);
  }, []);

  return (
    <SafeAreaProvider>
      <AuthProvider>
        <OfflineProvider>
          <AttendanceProvider>
            <ActivityProvider>
              <SosProvider>
                <StatusBar style="light" />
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
    </SafeAreaProvider>
  );
}
