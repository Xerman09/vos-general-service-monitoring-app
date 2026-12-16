import React from 'react';
import { ScrollView, StyleSheet } from 'react-native';
import { BellOff } from 'lucide-react-native';

import { EmptyState } from '../../components/EmptyState';
import { spacing } from '../../theme/tokens';

export default function AlertsTabScreen() {
  return (
    <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
      <EmptyState
        Icon={BellOff}
        title="No alerts yet"
        description="System notifications and service escalation alerts will appear here when available."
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
