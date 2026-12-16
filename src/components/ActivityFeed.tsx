import React, { useMemo, useState } from 'react';
import {
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  Paperclip,
  Plus,
  User,
  X,
} from 'lucide-react-native';
import { router } from 'expo-router';

import { colors, radius, spacing } from '../theme/tokens';
import type { ActivityAttachment, ServiceActivity } from '../types/activity';
import { getLocalDateString } from '../types/attendance';

function formatDayGroupLabel(dateStr: string): string {
  const today = getLocalDateString();
  const yesterdayDate = new Date();
  yesterdayDate.setDate(yesterdayDate.getDate() - 1);
  const yesterday = getLocalDateString(yesterdayDate);

  if (dateStr === today) return 'Today';
  if (dateStr === yesterday) return 'Yesterday';

  const parts = dateStr.split('-').map(Number);
  if (parts.length !== 3) return dateStr;
  const d = new Date(parts[0], parts[1] - 1, parts[2]);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

interface ActivityFeedProps {
  activities: ServiceActivity[];
}

export function ActivityFeed({ activities }: ActivityFeedProps) {
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const [lightbox, setLightbox] = useState<{
    items: ActivityAttachment[];
    index: number;
    title: string;
  } | null>(null);

  const groupedDays = useMemo(() => {
    const map = new Map<string, ServiceActivity[]>();
    for (const act of activities) {
      const dayKey = (act.activity_time || '').slice(0, 10) || getLocalDateString();
      const list = map.get(dayKey) ?? [];
      list.push(act);
      map.set(dayKey, list);
    }
    return Array.from(map.entries()).sort((a, b) => b[0].localeCompare(a[0]));
  }, [activities]);

  if (activities.length === 0) return null;

  function toggleExpand(id: string) {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  }

  function getAttachments(act: ServiceActivity): ActivityAttachment[] {
    if (Array.isArray(act.attachments) && act.attachments.length > 0) {
      return act.attachments;
    }
    if (act.attachment_uri) {
      return [
        {
          id: act.attachment_id,
          uri: act.attachment_uri,
          name: act.attachment_name ?? 'Attachment',
        },
      ];
    }
    return [];
  }

  return (
    <View style={styles.section}>
      {/* Section Header */}
      <View style={styles.sectionHeader}>
        <View style={styles.sectionLeft}>
          <Text style={styles.sectionTitle}>Logged Activities</Text>
          <View style={styles.countPill}>
            <Text style={styles.countText}>{activities.length}</Text>
          </View>
        </View>

        <Pressable
          onPress={() => router.replace('/create')}
          style={({ pressed }) => [styles.addChip, pressed && styles.addChipPressed]}
          accessibilityRole="button"
          accessibilityLabel="Add new activity"
        >
          <Plus size={13} color={colors.accent} strokeWidth={2.5} />
          <Text style={styles.addChipText}>Add</Text>
        </Pressable>
      </View>

      {/* Activities Grouped Per Day */}
      <View style={styles.daysStack}>
        {groupedDays.map(([dateKey, dayItems]) => (
          <View key={dateKey} style={styles.dayGroup}>
            <View style={styles.dayHeader}>
              <Calendar size={12} color={colors.accent} strokeWidth={2} />
              <Text style={styles.dayHeaderText}>{formatDayGroupLabel(dateKey)}</Text>
              <Text style={styles.dayHeaderCount}>
                {dayItems.length} {dayItems.length === 1 ? 'activity' : 'activities'}
              </Text>
            </View>

            <View style={styles.cardsStack}>
              {dayItems.map((act) => {
                const id = String(act.activity_id);
                const isExpanded = Boolean(expandedIds[id]);
                const photos = getAttachments(act);

                return (
                  <Pressable
                    key={id}
                    onPress={() => toggleExpand(id)}
                    style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}
                  >
                    {/* Title + Sync Status */}
                    <View style={styles.cardTop}>
                      <Text style={styles.cardTitle} numberOfLines={isExpanded ? undefined : 2}>
                        {act.name}
                      </Text>
                      <View
                        style={[
                          styles.syncBadge,
                          act.synced ? styles.syncBadgeOk : styles.syncBadgePending,
                        ]}
                      >
                        <View
                          style={[
                            styles.syncDot,
                            { backgroundColor: act.synced ? colors.success : colors.accent },
                          ]}
                        />
                        <Text
                          style={[
                            styles.syncText,
                            { color: act.synced ? colors.success : colors.accent },
                          ]}
                        >
                          {act.synced ? 'Synced' : 'Local'}
                        </Text>
                      </View>
                    </View>

                    {/* Requested By Row */}
                    <View style={styles.requesterRow}>
                      <User size={13} color={colors.inkMuted} strokeWidth={2} />
                      <Text style={styles.requesterLabel}>Requested by</Text>
                      <Text style={styles.requesterValue} numberOfLines={1}>
                        {act.requested_by}
                      </Text>
                    </View>

                    {/* Description */}
                    {Boolean(act.description) && (
                      <Text
                        style={styles.description}
                        numberOfLines={isExpanded ? undefined : 3}
                      >
                        {act.description}
                      </Text>
                    )}

                    {/* Photo Thumbnails Strip */}
                    {photos.length > 0 && (
                      <View style={styles.attachmentsBlock}>
                        <View style={styles.attachmentsHeader}>
                          <Paperclip size={12} color={colors.inkMuted} strokeWidth={2} />
                          <Text style={styles.attachmentsLabel}>
                            {photos.length} {photos.length === 1 ? 'Photo' : 'Photos'}
                          </Text>
                        </View>
                        <ScrollView
                          horizontal
                          showsHorizontalScrollIndicator={false}
                          contentContainerStyle={styles.thumbRow}
                        >
                          {photos.map((photo, idx) => (
                            <Pressable
                              key={`${photo.uri}-${idx}`}
                              onPress={() =>
                                setLightbox({
                                  items: photos,
                                  index: idx,
                                  title: act.name,
                                })
                              }
                              style={({ pressed }) => [
                                styles.thumbWrap,
                                pressed && { opacity: 0.8 },
                              ]}
                            >
                              <Image source={{ uri: photo.uri }} style={styles.thumbImg} />
                            </Pressable>
                          ))}
                        </ScrollView>
                      </View>
                    )}
                  </Pressable>
                );
              })}
            </View>
          </View>
        ))}
      </View>

      {/* Full-Screen Photo Lightbox Modal */}
      {lightbox && (
        <Modal
          transparent
          visible
          animationType="fade"
          onRequestClose={() => setLightbox(null)}
          statusBarTranslucent
        >
          <View style={styles.lightboxOverlay}>
            <View style={styles.lightboxTop}>
              <View style={styles.lightboxTitleWrap}>
                <Text style={styles.lightboxTitle} numberOfLines={1}>
                  {lightbox.title}
                </Text>
                <Text style={styles.lightboxCounter}>
                  {lightbox.index + 1} / {lightbox.items.length}
                </Text>
              </View>
              <Pressable
                onPress={() => setLightbox(null)}
                hitSlop={10}
                style={styles.lightboxClose}
                accessibilityLabel="Close photo preview"
              >
                <X size={20} color={colors.inkOnBrand} strokeWidth={2} />
              </Pressable>
            </View>

            <View style={styles.lightboxImageWrap}>
              <Image
                source={{ uri: lightbox.items[lightbox.index].uri }}
                style={styles.lightboxImage}
                resizeMode="contain"
              />
            </View>

            {lightbox.items.length > 1 && (
              <View style={styles.lightboxNav}>
                <Pressable
                  onPress={() =>
                    setLightbox((prev) =>
                      prev
                        ? {
                            ...prev,
                            index:
                              (prev.index - 1 + prev.items.length) % prev.items.length,
                          }
                        : null
                    )
                  }
                  style={styles.navCircle}
                >
                  <ChevronLeft size={20} color={colors.inkOnBrand} strokeWidth={2.2} />
                </Pressable>

                <Text style={styles.lightboxFileName} numberOfLines={1}>
                  {lightbox.items[lightbox.index].name}
                </Text>

                <Pressable
                  onPress={() =>
                    setLightbox((prev) =>
                      prev
                        ? { ...prev, index: (prev.index + 1) % prev.items.length }
                        : null
                    )
                  }
                  style={styles.navCircle}
                >
                  <ChevronRight size={20} color={colors.inkOnBrand} strokeWidth={2.2} />
                </Pressable>
              </View>
            )}
          </View>
        </Modal>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: spacing.md,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: -0.2,
    color: colors.ink,
  },
  countPill: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceElevated,
    borderWidth: 1,
    borderColor: colors.border,
  },
  countText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.inkSecondary,
    fontVariant: ['tabular-nums'],
  },
  addChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radius.sm,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  addChipPressed: {
    backgroundColor: colors.surfaceElevated,
  },
  addChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.ink,
  },
  daysStack: {
    gap: spacing.lg,
  },
  dayGroup: {
    gap: spacing.sm,
  },
  dayHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 2,
  },
  dayHeaderText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.ink,
    flex: 1,
  },
  dayHeaderCount: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.inkMuted,
    fontVariant: ['tabular-nums'],
  },
  cardsStack: {
    gap: spacing.md,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    gap: 10,
  },
  cardPressed: {
    backgroundColor: colors.surfaceElevated,
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  cardTitle: {
    flex: 1,
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: -0.2,
    color: colors.ink,
    lineHeight: 21,
  },
  syncBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: radius.sm,
    borderWidth: 1,
  },
  syncBadgeOk: {
    backgroundColor: colors.successTint,
    borderColor: 'rgba(52, 211, 153, 0.25)',
  },
  syncBadgePending: {
    backgroundColor: colors.accentTint,
    borderColor: colors.accentBorder,
  },
  syncDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  syncText: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.4,
  },
  requesterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  requesterLabel: {
    fontSize: 12,
    color: colors.inkMuted,
  },
  requesterValue: {
    flex: 1,
    fontSize: 12,
    fontWeight: '700',
    color: colors.accent,
  },
  description: {
    fontSize: 13,
    lineHeight: 19,
    color: colors.inkSecondary,
  },
  attachmentsBlock: {
    gap: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  attachmentsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  attachmentsLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.inkMuted,
  },
  thumbRow: {
    gap: 8,
  },
  thumbWrap: {
    width: 68,
    height: 68,
    borderRadius: radius.md,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surfaceInput,
  },
  thumbImg: {
    width: '100%',
    height: '100%',
  },
  lightboxOverlay: {
    flex: 1,
    backgroundColor: 'rgba(4, 11, 22, 0.94)',
    justifyContent: 'space-between',
    paddingVertical: 44,
    paddingHorizontal: spacing.lg,
  },
  lightboxTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  lightboxTitleWrap: {
    flex: 1,
  },
  lightboxTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.inkOnBrand,
  },
  lightboxCounter: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.inkOnBrandMuted,
    marginTop: 2,
    fontVariant: ['tabular-nums'],
  },
  lightboxClose: {
    width: 38,
    height: 38,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceElevated,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  lightboxImageWrap: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    marginVertical: spacing.lg,
  },
  lightboxImage: {
    width: '100%',
    height: '100%',
    borderRadius: radius.md,
  },
  lightboxNav: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  navCircle: {
    width: 42,
    height: 42,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceElevated,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  lightboxFileName: {
    flex: 1,
    fontSize: 12,
    color: colors.inkOnBrandMuted,
    textAlign: 'center',
  },
});
