import React from 'react';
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
