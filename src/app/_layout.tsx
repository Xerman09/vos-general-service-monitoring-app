import React from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { ActivityProvider } from '../context/ActivityContext';
import { AttendanceProvider } from '../context/AttendanceContext';
import { AuthProvider } from '../context/AuthContext';
import { colors } from '../theme/tokens';

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <AttendanceProvider>
          <ActivityProvider>
            <StatusBar style="light" />
            <Stack
              screenOptions={{
                headerShown: false,
                contentStyle: { backgroundColor: colors.ground },
                animation: 'fade',
              }}
            />
          </ActivityProvider>
        </AttendanceProvider>
      </AuthProvider>
    </SafeAreaProvider>
  );
}
