import React from 'react';
import { ScrollView, StyleSheet } from 'react-native';

import { EmptyState } from '../../components/EmptyState';
import { spacing } from '../../theme/tokens';

export default function MonitorTabScreen() {
  return (
    <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
      <EmptyState
        icon="pulse-outline"
        title="No monitoring records"
        description="Live facility, fleet, and utility monitoring items will appear here once connected to your backend."
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: spacing.lg,
    maxWidth: 640,
    width: '100%',
    alignSelf: 'center',
  },
});
