import React from 'react';
import { ScrollView, StyleSheet } from 'react-native';

import { EmptyState } from '../../components/EmptyState';
import { spacing } from '../../theme/tokens';

export default function CreateTabScreen() {
  return (
    <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
      <EmptyState
        icon="add-circle-outline"
        title="New Monitoring Entry"
        description="This action screen is ready for your service log or inspection submission form."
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
