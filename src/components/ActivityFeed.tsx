import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  Calendar,
  CalendarClock,
  Camera,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Circle,
  Image as ImageIcon,
  Paperclip,
  Plus,
  RotateCcw,
  Trash2,
  User,
  X,
} from 'lucide-react-native';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';

import { useActivities } from '../context/ActivityContext';
import { useTheme } from '../context/ThemeContext';
import { radius, spacing, type ThemeColors } from '../theme/tokens';
import type {
  ActivityAttachment,
  ActivityAttachmentDraft,
  ServiceActivity,
} from '../types/activity';
import { getLocalDateString } from '../types/attendance';

type FeedFilter = 'all' | 'pending' | 'scheduled' | 'completed';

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
  const { setActivityStatus } = useActivities();
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [filter, setFilter] = useState<FeedFilter>('all');
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const [busyId, setBusyId] = useState<string | null>(null);

  // Proof-of-completion modal state (required when completing a task without photos)
  const [completingTask, setCompletingTask] = useState<ServiceActivity | null>(null);
  const [proofPhotos, setProofPhotos] = useState<ActivityAttachmentDraft[]>([]);
  const [proofError, setProofError] = useState<string | null>(null);
  const [savingCompletion, setSavingCompletion] = useState(false);

  const [lightbox, setLightbox] = useState<{
    items: ActivityAttachment[];
    index: number;
    title: string;
  } | null>(null);

  const filteredActivities = useMemo(() => {
    if (filter === 'pending') {
      return activities.filter((a) => (a.status ?? 'pending') !== 'completed');
    }
    if (filter === 'scheduled') {
      return activities.filter((a) => Boolean(a.scheduled_for));
    }
    if (filter === 'completed') {
      return activities.filter((a) => a.status === 'completed');
    }
    return activities;
  }, [activities, filter]);

  const groupedDays = useMemo(() => {
    const map = new Map<string, ServiceActivity[]>();
    for (const act of filteredActivities) {
      const dayKey =
        (act.scheduled_for || act.activity_time || '').slice(0, 10) || getLocalDateString();
      const list = map.get(dayKey) ?? [];
      list.push(act);
      map.set(dayKey, list);
    }
    return Array.from(map.entries()).sort((a, b) => b[0].localeCompare(a[0]));
  }, [filteredActivities]);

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

  async function handleMarkCompleteTap(act: ServiceActivity) {
    const existingPhotos = getAttachments(act);
    if (existingPhotos.length > 0) {
      setBusyId(String(act.activity_id));
      try {
        await setActivityStatus(act.activity_id, 'completed');
      } finally {
        setBusyId(null);
      }
      return;
    }

    // No attachment yet -> require at least 1 photo attachment before completing
    setCompletingTask(act);
    setProofPhotos([]);
    setProofError(null);
  }

  async function handleReopenTap(act: ServiceActivity) {
    setBusyId(String(act.activity_id));
    try {
      await setActivityStatus(act.activity_id, 'pending');
    } finally {
      setBusyId(null);
    }
  }

  async function pickProofFromGallery() {
    setProofError(null);
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      setProofError('Photo library permission is required.');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsMultipleSelection: true,
      selectionLimit: 10,
      quality: 0.75,
    });
    if (!result.canceled && result.assets.length > 0) {
      const picked: ActivityAttachmentDraft[] = result.assets.map((asset, i) => ({
        uri: asset.uri,
        fileName: asset.fileName ?? `proof_${Date.now()}_${i + 1}.jpg`,
        mimeType: asset.mimeType ?? 'image/jpeg',
      }));
      setProofPhotos((prev) => [...prev, ...picked].slice(0, 10));
    }
  }

  async function captureProofFromCamera() {
    setProofError(null);
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) {
      setProofError('Camera permission is required.');
      return;
    }
    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ['images'],
      allowsEditing: false,
      quality: 0.75,
    });
    if (!result.canceled && result.assets[0]) {
      const asset = result.assets[0];
      setProofPhotos((prev) =>
        [
          ...prev,
          {
            uri: asset.uri,
            fileName: asset.fileName ?? `proof_cam_${Date.now()}.jpg`,
            mimeType: asset.mimeType ?? 'image/jpeg',
          },
        ].slice(0, 10)
      );
    }
  }

  async function handleConfirmCompleteWithProof() {
    if (!completingTask || savingCompletion) return;
    if (proofPhotos.length === 0) {
      setProofError('Attach at least one photo to mark this task as complete.');
      return;
    }

    setSavingCompletion(true);
    setProofError(null);
    try {
      const res = await setActivityStatus(completingTask.activity_id, 'completed', proofPhotos);
      if (!res.ok) {
        setProofError(res.message);
        return;
      }
      setCompletingTask(null);
      setProofPhotos([]);
    } finally {
      setSavingCompletion(false);
    }
  }

  return (
    <View style={styles.section}>
      {/* Section Header */}
      <View style={styles.sectionHeader}>
        <View style={styles.sectionLeft}>
          <Text style={styles.sectionTitle}>Tasks & Activities</Text>
          <View style={styles.countPill}>
            <Text style={styles.countText}>{activities.length}</Text>
          </View>
        </View>

        <Pressable
          onPress={() => router.replace('/create')}
          style={({ pressed }) => [styles.addChip, pressed && styles.addChipPressed]}
          accessibilityRole="button"
          accessibilityLabel="Add new task"
        >
          <Plus size={13} color={colors.accent} strokeWidth={2.5} />
          <Text style={styles.addChipText}>Add</Text>
        </Pressable>
      </View>

      {/* Filter Bar */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.filterRow}
      >
        {(
          [
            { id: 'all', label: 'All' },
            { id: 'pending', label: 'Pending' },
            { id: 'scheduled', label: 'Scheduled' },
            { id: 'completed', label: 'Completed' },
          ] as { id: FeedFilter; label: string }[]
        ).map((item) => {
          const active = filter === item.id;
          return (
            <Pressable
              key={item.id}
              onPress={() => setFilter(item.id)}
              style={[styles.filterChip, active && styles.filterChipActive]}
            >
              <Text style={[styles.filterChipText, active && styles.filterChipTextActive]}>
                {item.label}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {/* Activities Grouped Per Day */}
      {groupedDays.length === 0 ? (
        <View style={styles.emptyFilterBox}>
          <Text style={styles.emptyFilterText}>No {filter} tasks yet.</Text>
        </View>
      ) : (
        <View style={styles.daysStack}>
          {groupedDays.map(([dateKey, dayItems]) => (
            <View key={dateKey} style={styles.dayGroup}>
              <View style={styles.dayHeader}>
                <Calendar size={12} color={colors.accent} strokeWidth={2} />
                <Text style={styles.dayHeaderText}>{formatDayGroupLabel(dateKey)}</Text>
                <Text style={styles.dayHeaderCount}>
                  {dayItems.length} {dayItems.length === 1 ? 'task' : 'tasks'}
                </Text>
              </View>

              <View style={styles.cardsStack}>
                {dayItems.map((act) => {
                  const id = String(act.activity_id);
                  const isExpanded = Boolean(expandedIds[id]);
                  const isCompleted = act.status === 'completed';
                  const isBusy = busyId === id;
                  const photos = getAttachments(act);

                  return (
                    <Pressable
                      key={id}
                      onPress={() => toggleExpand(id)}
                      style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}
                    >
                      {/* Title + Task Status Pill */}
                      <View style={styles.cardTop}>
                        <Text
                          style={[styles.cardTitle, isCompleted && styles.cardTitleDone]}
                          numberOfLines={isExpanded ? undefined : 2}
                        >
                          {act.name}
                        </Text>
                        <View
                          style={[
                            styles.statusBadge,
                            isCompleted ? styles.statusBadgeDone : styles.statusBadgePending,
                          ]}
                        >
                          {isCompleted ? (
                            <CheckCircle2 size={11} color={colors.success} strokeWidth={2.4} />
                          ) : (
                            <Circle size={11} color={colors.accent} strokeWidth={2.4} />
                          )}
                          <Text
                            style={[
                              styles.statusText,
                              { color: isCompleted ? colors.success : colors.accent },
                            ]}
                          >
                            {isCompleted ? 'Completed' : 'Pending'}
                          </Text>
                        </View>
                      </View>

                      {/* Scheduled Date Pill (if scheduled) */}
                      {Boolean(act.scheduled_for) && (
                        <View style={styles.scheduleRow}>
                          <CalendarClock size={12} color={colors.accent} strokeWidth={2} />
                          <Text style={styles.scheduleText}>Scheduled · {act.scheduled_for}</Text>
                        </View>
                      )}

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

                      {/* Action Footer: Mark Complete (requires attachment) / Reopen */}
                      <View style={styles.cardActions}>
                        <Text style={styles.syncLabel}>{act.synced ? 'Synced' : 'Local'}</Text>

                        {isCompleted ? (
                          <Pressable
                            onPress={() => handleReopenTap(act)}
                            disabled={isBusy}
                            style={({ pressed }) => [
                              styles.reopenBtn,
                              pressed && { opacity: 0.8 },
                            ]}
                          >
                            {isBusy ? (
                              <ActivityIndicator size="small" color={colors.inkSecondary} />
                            ) : (
                              <>
                                <RotateCcw size={12} color={colors.inkSecondary} strokeWidth={2} />
                                <Text style={styles.reopenBtnText}>Mark Pending</Text>
                              </>
                            )}
                          </Pressable>
                        ) : (
                          <Pressable
                            onPress={() => handleMarkCompleteTap(act)}
                            disabled={isBusy}
                            style={({ pressed }) => [
                              styles.completeBtn,
                              pressed && { opacity: 0.85 },
                            ]}
                          >
                            {isBusy ? (
                              <ActivityIndicator size="small" color={colors.ground} />
                            ) : (
                              <>
                                <CheckCircle2 size={13} color={colors.ground} strokeWidth={2.4} />
                                <Text style={styles.completeBtnText}>
                                  {photos.length > 0 ? 'Mark Complete' : 'Attach & Complete'}
                                </Text>
                              </>
                            )}
                          </Pressable>
                        )}
                      </View>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          ))}
        </View>
      )}

      {/* Mandatory Attachment Modal to Complete a Task */}
      {completingTask && (
        <Modal
          transparent
          visible
          animationType="fade"
          onRequestClose={() => setCompletingTask(null)}
          statusBarTranslucent
        >
          <View style={styles.modalOverlay}>
            <View style={styles.modalCard}>
              <View style={styles.modalTop}>
                <Text style={styles.modalTitle}>Complete Task</Text>
                <Pressable
                  onPress={() => setCompletingTask(null)}
                  hitSlop={10}
                  style={styles.modalClose}
                >
                  <X size={18} color={colors.inkSecondary} strokeWidth={2} />
                </Pressable>
              </View>

              <Text style={styles.modalTaskName} numberOfLines={2}>
                {completingTask.name}
              </Text>
              <Text style={styles.modalSubtitle}>
                Attach at least one photo as proof to mark this task as completed.
              </Text>

              {proofPhotos.length > 0 && (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.proofThumbRow}
                >
                  {proofPhotos.map((p, idx) => (
                    <View key={`${p.uri}-${idx}`} style={styles.proofThumbWrap}>
                      <Image source={{ uri: p.uri }} style={styles.thumbImg} />
                      <Pressable
                        onPress={() =>
                          setProofPhotos((prev) => prev.filter((_, i) => i !== idx))
                        }
                        style={styles.proofRemoveBtn}
                      >
                        <Trash2 size={12} color={colors.inkOnBrand} strokeWidth={2.2} />
                      </Pressable>
                    </View>
                  ))}
                </ScrollView>
              )}

              <View style={styles.proofPickRow}>
                {Platform.OS !== 'web' && (
                  <Pressable onPress={captureProofFromCamera} style={styles.proofPickBtn}>
                    <Camera size={16} color={colors.ink} strokeWidth={2} />
                    <Text style={styles.proofPickText}>Camera</Text>
                  </Pressable>
                )}
                <Pressable onPress={pickProofFromGallery} style={styles.proofPickBtn}>
                  <ImageIcon size={16} color={colors.ink} strokeWidth={2} />
                  <Text style={styles.proofPickText}>
                    {proofPhotos.length > 0 ? 'Add More' : 'Choose Photos'}
                  </Text>
                </Pressable>
              </View>

              {proofError && <Text style={styles.proofErrorText}>{proofError}</Text>}

              <Pressable
                onPress={handleConfirmCompleteWithProof}
                disabled={savingCompletion || proofPhotos.length === 0}
                style={({ pressed }) => [
                  styles.confirmCompleteBtn,
                  (savingCompletion || proofPhotos.length === 0) && { opacity: 0.45 },
                  pressed && proofPhotos.length > 0 && { opacity: 0.9 },
                ]}
              >
                {savingCompletion ? (
                  <ActivityIndicator size="small" color={colors.ground} />
                ) : (
                  <>
                    <CheckCircle2 size={16} color={colors.ground} strokeWidth={2.4} />
                    <Text style={styles.confirmCompleteText}>Confirm Complete</Text>
                  </>
                )}
              </Pressable>
            </View>
          </View>
        </Modal>
      )}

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

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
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
  filterRow: {
    gap: 8,
  },
  filterChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  filterChipActive: {
    backgroundColor: colors.ink,
    borderColor: colors.ink,
  },
  filterChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.inkSecondary,
  },
  filterChipTextActive: {
    color: colors.ground,
    fontWeight: '700',
  },
  emptyFilterBox: {
    padding: spacing.lg,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
  },
  emptyFilterText: {
    fontSize: 13,
    color: colors.inkMuted,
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
  cardTitleDone: {
    opacity: 0.78,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: radius.sm,
    borderWidth: 1,
  },
  statusBadgeDone: {
    backgroundColor: colors.successTint,
    borderColor: 'rgba(52, 211, 153, 0.28)',
  },
  statusBadgePending: {
    backgroundColor: colors.accentTint,
    borderColor: colors.accentBorder,
  },
  statusText: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.4,
  },
  scheduleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  scheduleText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.accent,
    fontVariant: ['tabular-nums'],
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
    color: colors.ink,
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
  cardActions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  syncLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.inkMuted,
  },
  completeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: radius.sm,
    backgroundColor: colors.ink,
  },
  completeBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.ground,
  },
  reopenBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: radius.sm,
    backgroundColor: colors.surfaceInput,
    borderWidth: 1,
    borderColor: colors.border,
  },
  reopenBtnText: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.inkSecondary,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(4, 11, 22, 0.78)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.lg,
  },
  modalCard: {
    width: '100%',
    maxWidth: 380,
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    padding: spacing.xl,
    gap: spacing.md,
  },
  modalTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.ink,
  },
  modalClose: {
    width: 32,
    height: 32,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalTaskName: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.accent,
  },
  modalSubtitle: {
    fontSize: 13,
    lineHeight: 19,
    color: colors.inkSecondary,
  },
  proofThumbRow: {
    gap: 8,
    paddingVertical: 4,
  },
  proofThumbWrap: {
    width: 72,
    height: 72,
    borderRadius: radius.md,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.borderStrong,
    position: 'relative',
  },
  proofRemoveBtn: {
    position: 'absolute',
    top: 4,
    right: 4,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: 'rgba(185, 28, 28, 0.9)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  proofPickRow: {
    flexDirection: 'row',
    gap: 10,
  },
  proofPickBtn: {
    flex: 1,
    height: 44,
    borderRadius: radius.md,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.borderStrong,
    backgroundColor: colors.surfaceInput,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  proofPickText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.ink,
  },
  proofErrorText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.danger,
  },
  confirmCompleteBtn: {
    height: 48,
    borderRadius: radius.md,
    backgroundColor: colors.ink,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 4,
  },
  confirmCompleteText: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.ground,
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
