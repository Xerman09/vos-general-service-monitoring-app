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
  X,
} from 'lucide-react-native';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';

import { useActivities } from '../context/ActivityContext';
import { useTheme } from '../context/ThemeContext';
import { cardElevation, radius, spacing, type ThemeColors } from '../theme/tokens';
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
  });
}

interface ActivityFeedProps {
  activities: ServiceActivity[];
}

export function ActivityFeed({ activities }: ActivityFeedProps) {
  const { setActivityStatus } = useActivities();
  const { colors, isDark } = useTheme();
  const styles = useMemo(() => createStyles(colors, isDark), [colors, isDark]);
  const [filter, setFilter] = useState<FeedFilter>('all');
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const [busyId, setBusyId] = useState<string | null>(null);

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
        <Text style={styles.sectionTitle}>Tasks</Text>
        <Pressable
          onPress={() => router.replace('/create')}
          hitSlop={8}
          style={({ pressed }) => [styles.addLink, pressed && { opacity: 0.7 }]}
          accessibilityRole="button"
          accessibilityLabel="Add new task"
        >
          <Plus size={15} color={colors.accent} strokeWidth={2.2} />
          <Text style={styles.addLinkText}>New task</Text>
        </Pressable>
      </View>

      {/* Segmented Filter Control */}
      <View style={styles.segmentedTrack}>
        {(
          [
            { id: 'all', label: 'All' },
            { id: 'pending', label: 'Pending' },
            { id: 'scheduled', label: 'Scheduled' },
            { id: 'completed', label: 'Done' },
          ] as { id: FeedFilter; label: string }[]
        ).map((item) => {
          const active = filter === item.id;
          return (
            <Pressable
              key={item.id}
              onPress={() => setFilter(item.id)}
              style={[styles.segment, active && styles.segmentActive]}
            >
              <Text style={[styles.segmentText, active && styles.segmentTextActive]}>
                {item.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {/* Tasks Grouped Per Day */}
      {groupedDays.length === 0 ? (
        <Text style={styles.emptyFilterText}>No {filter} tasks yet.</Text>
      ) : (
        <View style={styles.daysStack}>
          {groupedDays.map(([dateKey, dayItems]) => (
            <View key={dateKey} style={styles.dayGroup}>
              <View style={styles.dayHeader}>
                <Text style={styles.dayHeaderText}>{formatDayGroupLabel(dateKey)}</Text>
                <Text style={styles.dayHeaderCount}>{dayItems.length}</Text>
              </View>

              <View style={styles.listSheet}>
                {dayItems.map((act, idx) => {
                  const id = String(act.activity_id);
                  const isExpanded = Boolean(expandedIds[id]);
                  const isCompleted = act.status === 'completed';
                  const isBusy = busyId === id;
                  const photos = getAttachments(act);

                  return (
                    <Pressable
                      key={id}
                      onPress={() => toggleExpand(id)}
                      style={({ pressed }) => [
                        styles.row,
                        idx < dayItems.length - 1 && styles.rowBorder,
                        pressed && styles.rowPressed,
                      ]}
                    >
                      <View style={styles.rowTop}>
                        <Text
                          style={[styles.cardTitle, isCompleted && styles.cardTitleDone]}
                          numberOfLines={isExpanded ? undefined : 2}
                        >
                          {act.name}
                        </Text>
                        <View style={styles.statusInline}>
                          {isCompleted ? (
                            <CheckCircle2 size={14} color={colors.success} strokeWidth={2.1} />
                          ) : (
                            <Circle size={13} color={colors.inkMuted} strokeWidth={2} />
                          )}
                          <Text
                            style={[
                              styles.statusText,
                              { color: isCompleted ? colors.success : colors.inkSecondary },
                            ]}
                          >
                            {isCompleted ? 'Done' : 'Pending'}
                          </Text>
                        </View>
                      </View>

                      <Text style={styles.requesterLine} numberOfLines={1}>
                        Requested by {act.requested_by}
                      </Text>

                      {Boolean(act.scheduled_for) && (
                        <View style={styles.scheduleRow}>
                          <CalendarClock size={13} color={colors.accent} strokeWidth={1.9} />
                          <Text style={styles.scheduleText}>{act.scheduled_for}</Text>
                        </View>
                      )}

                      {Boolean(act.description) && (
                        <Text
                          style={styles.description}
                          numberOfLines={isExpanded ? undefined : 2}
                        >
                          {act.description}
                        </Text>
                      )}

                      {photos.length > 0 && (
                        <ScrollView
                          horizontal
                          showsHorizontalScrollIndicator={false}
                          contentContainerStyle={styles.thumbRow}
                        >
                          {photos.map((photo, pIdx) => (
                            <Pressable
                              key={`${photo.uri}-${pIdx}`}
                              onPress={() =>
                                setLightbox({
                                  items: photos,
                                  index: pIdx,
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
                      )}

                      <View style={styles.cardActions}>
                        <View style={styles.metaFooterLeft}>
                          {photos.length > 0 && (
                            <View style={styles.photoCountInline}>
                              <Paperclip size={12} color={colors.inkMuted} strokeWidth={1.9} />
                              <Text style={styles.syncLabel}>{photos.length}</Text>
                            </View>
                          )}
                          <Text style={styles.syncLabel}>
                            {act.synced ? 'Synced' : 'Local'}
                          </Text>
                        </View>

                        {isCompleted ? (
                          <Pressable
                            onPress={() => handleReopenTap(act)}
                            disabled={isBusy}
                            hitSlop={6}
                            style={({ pressed }) => [
                              styles.reopenBtn,
                              pressed && { opacity: 0.7 },
                            ]}
                          >
                            {isBusy ? (
                              <ActivityIndicator size="small" color={colors.inkSecondary} />
                            ) : (
                              <>
                                <RotateCcw size={12} color={colors.inkSecondary} strokeWidth={2} />
                                <Text style={styles.reopenBtnText}>Reopen</Text>
                              </>
                            )}
                          </Pressable>
                        ) : (
                          <Pressable
                            onPress={() => handleMarkCompleteTap(act)}
                            disabled={isBusy}
                            hitSlop={6}
                            style={({ pressed }) => [
                              styles.completeBtn,
                              pressed && { opacity: 0.85 },
                            ]}
                          >
                            {isBusy ? (
                              <ActivityIndicator size="small" color={colors.inkOnBrand} />
                            ) : (
                              <Text style={styles.completeBtnText}>
                                {photos.length > 0 ? 'Mark done' : 'Attach & complete'}
                              </Text>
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
                <Text style={styles.modalTitle}>Complete task</Text>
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
                Attach at least one photo as proof to mark this task completed.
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
                    <Camera size={16} color={colors.ink} strokeWidth={1.9} />
                    <Text style={styles.proofPickText}>Camera</Text>
                  </Pressable>
                )}
                <Pressable onPress={pickProofFromGallery} style={styles.proofPickBtn}>
                  <ImageIcon size={16} color={colors.ink} strokeWidth={1.9} />
                  <Text style={styles.proofPickText}>
                    {proofPhotos.length > 0 ? 'Add more' : 'Choose photos'}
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
                  <ActivityIndicator size="small" color={colors.inkOnBrand} />
                ) : (
                  <Text style={styles.confirmCompleteText}>Confirm complete</Text>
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

const createStyles = (colors: ThemeColors, isDark: boolean) =>
  StyleSheet.create({
    section: {
      gap: 12,
    },
    sectionHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    sectionTitle: {
      fontSize: 16,
      fontWeight: '600',
      letterSpacing: -0.2,
      color: colors.ink,
    },
    addLink: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
    },
    addLinkText: {
      fontSize: 13,
      fontWeight: '600',
      color: colors.accent,
    },
    segmentedTrack: {
      flexDirection: 'row',
      backgroundColor: colors.surfaceSubtle,
      borderRadius: radius.md,
      padding: 3,
    },
    segment: {
      flex: 1,
      paddingVertical: 7,
      borderRadius: 9,
      alignItems: 'center',
      justifyContent: 'center',
    },
    segmentActive: {
      backgroundColor: colors.surface,
      ...cardElevation(isDark),
    },
    segmentText: {
      fontSize: 12,
      fontWeight: '500',
      color: colors.inkSecondary,
    },
    segmentTextActive: {
      color: colors.ink,
      fontWeight: '600',
    },
    emptyFilterText: {
      fontSize: 13,
      color: colors.inkMuted,
      textAlign: 'center',
      paddingVertical: spacing.lg,
    },
    daysStack: {
      gap: 16,
    },
    dayGroup: {
      gap: 8,
    },
    dayHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 2,
    },
    dayHeaderText: {
      fontSize: 13,
      fontWeight: '600',
      color: colors.inkSecondary,
    },
    dayHeaderCount: {
      fontSize: 12,
      fontWeight: '500',
      color: colors.inkMuted,
      fontVariant: ['tabular-nums'],
    },
    listSheet: {
      backgroundColor: colors.surface,
      borderRadius: radius.xl,
      overflow: 'hidden',
      ...cardElevation(isDark),
    },
    row: {
      padding: 16,
      gap: 8,
    },
    rowBorder: {
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: colors.borderStrong,
    },
    rowPressed: {
      backgroundColor: colors.surfaceSubtle,
    },
    rowTop: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      justifyContent: 'space-between',
      gap: 12,
    },
    cardTitle: {
      flex: 1,
      fontSize: 15,
      fontWeight: '600',
      color: colors.ink,
      lineHeight: 20,
    },
    cardTitleDone: {
      color: colors.inkSecondary,
    },
    statusInline: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      marginTop: 2,
    },
    statusText: {
      fontSize: 12,
      fontWeight: '500',
    },
    requesterLine: {
      fontSize: 13,
      color: colors.inkSecondary,
    },
    scheduleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
    },
    scheduleText: {
      fontSize: 12,
      fontWeight: '500',
      color: colors.accent,
      fontVariant: ['tabular-nums'],
    },
    description: {
      fontSize: 13,
      lineHeight: 19,
      color: colors.inkSecondary,
    },
    thumbRow: {
      gap: 8,
      paddingTop: 2,
    },
    thumbWrap: {
      width: 64,
      height: 64,
      borderRadius: radius.md,
      overflow: 'hidden',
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
      paddingTop: 4,
    },
    metaFooterLeft: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
    },
    photoCountInline: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
    },
    syncLabel: {
      fontSize: 12,
      color: colors.inkMuted,
    },
    completeBtn: {
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: radius.pill,
      backgroundColor: isDark ? colors.brandMuted : colors.brand,
    },
    completeBtnText: {
      fontSize: 12,
      fontWeight: '600',
      color: colors.inkOnBrand,
    },
    reopenBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      paddingHorizontal: 10,
      paddingVertical: 5,
      borderRadius: radius.pill,
      backgroundColor: colors.surfaceSubtle,
    },
    reopenBtnText: {
      fontSize: 12,
      fontWeight: '500',
      color: colors.inkSecondary,
    },
    modalOverlay: {
      flex: 1,
      backgroundColor: 'rgba(3, 9, 18, 0.72)',
      alignItems: 'center',
      justifyContent: 'center',
      padding: spacing.lg,
    },
    modalCard: {
      width: '100%',
      maxWidth: 380,
      backgroundColor: colors.surface,
      borderRadius: radius.xl,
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
      fontWeight: '600',
      color: colors.ink,
    },
    modalClose: {
      width: 32,
      height: 32,
      borderRadius: radius.pill,
      alignItems: 'center',
      justifyContent: 'center',
    },
    modalTaskName: {
      fontSize: 15,
      fontWeight: '600',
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
      position: 'relative',
    },
    proofRemoveBtn: {
      position: 'absolute',
      top: 4,
      right: 4,
      width: 22,
      height: 22,
      borderRadius: 11,
      backgroundColor: 'rgba(220, 38, 38, 0.9)',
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
      backgroundColor: colors.surfaceInput,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 7,
    },
    proofPickText: {
      fontSize: 13,
      fontWeight: '600',
      color: colors.ink,
    },
    proofErrorText: {
      fontSize: 12,
      fontWeight: '500',
      color: colors.danger,
    },
    confirmCompleteBtn: {
      height: 48,
      borderRadius: radius.md,
      backgroundColor: isDark ? colors.brandMuted : colors.brand,
      alignItems: 'center',
      justifyContent: 'center',
      marginTop: 4,
    },
    confirmCompleteText: {
      fontSize: 14,
      fontWeight: '600',
      color: colors.inkOnBrand,
    },
    lightboxOverlay: {
      flex: 1,
      backgroundColor: 'rgba(3, 9, 18, 0.94)',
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
      fontWeight: '600',
      color: colors.inkOnBrand,
    },
    lightboxCounter: {
      fontSize: 12,
      color: colors.inkOnBrandMuted,
      marginTop: 2,
      fontVariant: ['tabular-nums'],
    },
    lightboxClose: {
      width: 38,
      height: 38,
      borderRadius: radius.pill,
      backgroundColor: 'rgba(255, 255, 255, 0.12)',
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
      backgroundColor: 'rgba(255, 255, 255, 0.12)',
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
