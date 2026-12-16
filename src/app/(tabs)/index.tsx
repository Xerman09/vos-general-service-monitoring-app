import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { EmptyState } from '../../components/EmptyState';
import { useAuth } from '../../context/AuthContext';
import { colors, radius, spacing } from '../../theme/tokens';
import { getUserFullName } from '../../types/user';

export default function HomeTabScreen() {
  const { session } = useAuth();
  if (!session) return null;

  const { user } = session;
  const fullName = getUserFullName(user);

  return (
    <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
      <View style={styles.greetingCard}>
        <Text style={styles.kicker}>SIGNED IN AS</Text>
        <Text style={styles.name}>{fullName}</Text>
        <Text style={styles.meta}>
          {user.user_position || user.role} · ID #{user.user_id}
        </Text>
      </View>

      <EmptyState
        icon="grid-outline"
        title="No overview data yet"
        description="Connect your General Service Monitoring tables to display live activity and summaries here."
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: spacing.lg,
    gap: spacing.lg,
    maxWidth: 640,
    width: '100%',
    alignSelf: 'center',
  },
  greetingCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
  },
  kicker: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1.1,
    color: colors.inkMuted,
  },
  name: {
    fontSize: 20,
    fontWeight: '700',
    letterSpacing: -0.4,
    color: colors.ink,
    marginTop: 4,
  },
  meta: {
    fontSize: 13,
    color: colors.inkSecondary,
    marginTop: 2,
    fontVariant: ['tabular-nums'],
  },
});
