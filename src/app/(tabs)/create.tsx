import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import {
  AlertCircle,
  CalendarClock,
  Camera,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Image as ImageIcon,
  Trash2,
} from 'lucide-react-native';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';

import {
  ScheduleCalendarPicker,
  formatScheduleSummary,
} from '../../components/ScheduleCalendarPicker';

import { useActivities } from '../../context/ActivityContext';
import { useAttendance } from '../../context/AttendanceContext';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { requireActiveGpsFix } from '../../services/locationService';
import { cardElevation, radius, spacing, type ThemeColors } from '../../theme/tokens';
import type { ActivityAttachmentDraft, ActivityStatus } from '../../types/activity';
import { getLocalDateString, getLocalDateTimeString } from '../../types/attendance';

type SchedulePreset = 'none' | 'today' | 'tomorrow' | 'custom';

function getCurrentTimestamp(): string {
  return getLocalDateTimeString(new Date()).replace('T', ' ');
}

function buildPresetSchedule(preset: 'today' | 'tomorrow'): string {
  const d = new Date();
  if (preset === 'tomorrow') {
    d.setDate(d.getDate() + 1);
    return `${getLocalDateString(d)} 09:00`;
  }
  const nextHour = Math.min(23, d.getHours() + 1);
  return `${getLocalDateString(d)} ${String(nextHour).padStart(2, '0')}:00`;
}

export default function AddActivityScreen() {
  const { session } = useAuth();
  const { todayLog, currentCoords } = useAttendance();
  const { addActivity } = useActivities();
  const { colors, isDark } = useTheme();
  const styles = useMemo(() => createStyles(colors, isDark), [colors, isDark]);

  const [name, setName] = useState('');
  const [requestedBy, setRequestedBy] = useState('');
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState<ActivityStatus>('pending');
  const [schedulePreset, setSchedulePreset] = useState<SchedulePreset>('none');
  const [scheduledFor, setScheduledFor] = useState('');
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [attachments, setAttachments] = useState<ActivityAttachmentDraft[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [successNote, setSuccessNote] = useState<string | null>(null);

  function selectSchedulePreset(preset: SchedulePreset) {
    setSchedulePreset(preset);
    setFormError(null);
    if (preset === 'none') {
      setScheduledFor('');
      setCalendarOpen(false);
    } else if (preset === 'today' || preset === 'tomorrow') {
      setScheduledFor(buildPresetSchedule(preset));
      setStatus('pending');
      setCalendarOpen(false);
    } else {
      if (!scheduledFor) {
        setScheduledFor(buildPresetSchedule('today'));
      }
      setStatus('pending');
      setCalendarOpen(true);
    }
  }

  async function pickFromGallery() {
    setFormError(null);
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      setFormError('Photo library permission is required to attach a file.');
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
        fileName: asset.fileName ?? `activity_${Date.now()}_${i + 1}.jpg`,
        mimeType: asset.mimeType ?? 'image/jpeg',
      }));
      setAttachments((prev) => [...prev, ...picked].slice(0, 10));
    }
  }

  async function captureFromCamera() {
    setFormError(null);
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) {
      setFormError('Camera permission is required to capture a photo.');
      return;
    }

    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ['images'],
      allowsEditing: false,
      quality: 0.75,
    });

    if (!result.canceled && result.assets[0]) {
      const asset = result.assets[0];
      const captured: ActivityAttachmentDraft = {
        uri: asset.uri,
        fileName: asset.fileName ?? `activity_cam_${Date.now()}.jpg`,
        mimeType: asset.mimeType ?? 'image/jpeg',
      };
      setAttachments((prev) => [...prev, captured].slice(0, 10));
    }
  }

  function removeAttachment(index: number) {
    setAttachments((prev) => prev.filter((_, i) => i !== index));
  }

  async function handleSubmit() {
    if (!session || submitting) return;
    setFormError(null);
    setSuccessNote(null);

    if (!name.trim()) {
      setFormError('Task name is required.');
      return;
    }
    if (!requestedBy.trim()) {
      setFormError('Requested by is required.');
      return;
    }
    if (status === 'completed' && attachments.length === 0) {
      setFormError('Attach at least one photo to mark a task complete.');
      return;
    }

    setSubmitting(true);
    try {
      let lat = currentCoords?.latitude ?? null;
      let lng = currentCoords?.longitude ?? null;
      if (lat === null || lng === null) {
        const gps = await requireActiveGpsFix();
        if (gps.ok) {
          lat = gps.coords.latitude;
          lng = gps.coords.longitude;
        }
      }

      const nowStr = getCurrentTimestamp();
      const res = await addActivity({
        user_id: session.user.user_id,
        log_id: todayLog?.log_id ?? null,
        name: name.trim(),
        requested_by: requestedBy.trim(),
        description: description.trim(),
        status,
        scheduled_for: schedulePreset !== 'none' && scheduledFor.trim() ? scheduledFor.trim() : null,
        completed_at: status === 'completed' ? nowStr : null,
        attachments,
        latitude: lat,
        longitude: lng,
        activity_time: nowStr,
      });

      if (!res.ok) {
        setFormError(res.message);
        return;
      }

      setName('');
      setRequestedBy('');
      setDescription('');
      setStatus('pending');
      setSchedulePreset('none');
      setScheduledFor('');
      setCalendarOpen(false);
      setAttachments([]);
      setSuccessNote(
        schedulePreset !== 'none'
          ? 'Task scheduled.'
          : status === 'completed'
            ? 'Task logged as completed.'
            : 'Task saved.'
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        contentContainerStyle={styles.container}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {successNote && (
          <View style={styles.successBanner}>
            <CheckCircle2 size={17} color={colors.success} strokeWidth={2} />
            <Text style={styles.successText}>{successNote}</Text>
            <Pressable onPress={() => router.replace('/tasks')} hitSlop={8}>
              <Text style={styles.viewBtnText}>View</Text>
            </Pressable>
          </View>
        )}

        {/* Primary Grouped Input Sheet */}
        <View style={styles.groupedSheet}>
          <View style={styles.sheetField}>
            <Text style={styles.fieldLabel}>Task name</Text>
            <TextInput
              style={styles.sheetInput}
              value={name}
              onChangeText={(t) => {
                setName(t);
                if (formError) setFormError(null);
              }}
              placeholder="e.g. Generator oil inspection"
              placeholderTextColor={colors.inkMuted}
              editable={!submitting}
            />
          </View>

          <View style={styles.sheetDivider} />

          <View style={styles.sheetField}>
            <Text style={styles.fieldLabel}>Requested by</Text>
            <TextInput
              style={styles.sheetInput}
              value={requestedBy}
              onChangeText={(t) => {
                setRequestedBy(t);
                if (formError) setFormError(null);
              }}
              placeholder="Name or department"
              placeholderTextColor={colors.inkMuted}
              editable={!submitting}
            />
          </View>

          <View style={styles.sheetDivider} />

          <View style={styles.sheetField}>
            <Text style={styles.fieldLabel}>Notes</Text>
            <TextInput
              style={styles.sheetTextArea}
              value={description}
              onChangeText={setDescription}
              placeholder="Work details, observations, or remarks..."
              placeholderTextColor={colors.inkMuted}
              multiline
              numberOfLines={3}
              textAlignVertical="top"
              editable={!submitting}
            />
          </View>
        </View>

        {/* Schedule — Native Segmented Control */}
        <View style={styles.sectionBlock}>
          <Text style={styles.sectionLabel}>Schedule</Text>
          <View style={styles.segmentedTrack}>
            {(
              [
                { id: 'none', label: 'None' },
                { id: 'today', label: 'Today' },
                { id: 'tomorrow', label: 'Tomorrow' },
                { id: 'custom', label: 'Custom' },
              ] as { id: SchedulePreset; label: string }[]
            ).map((opt) => {
              const active = schedulePreset === opt.id;
              return (
                <Pressable
                  key={opt.id}
                  onPress={() => selectSchedulePreset(opt.id)}
                  style={[styles.segment, active && styles.segmentActive]}
                >
                  <Text style={[styles.segmentText, active && styles.segmentTextActive]}>
                    {opt.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {schedulePreset !== 'none' && (
            <>
              <Pressable
                onPress={() => setCalendarOpen((prev) => !prev)}
                style={({ pressed }) => [
                  styles.scheduleSummaryRow,
                  pressed && { opacity: 0.85 },
                ]}
                accessibilityRole="button"
                accessibilityLabel="Open schedule calendar"
              >
                <CalendarClock size={17} color={colors.accent} strokeWidth={1.9} />
                <Text style={styles.scheduleSummaryText}>
                  {formatScheduleSummary(scheduledFor)}
                </Text>
                {calendarOpen ? (
                  <ChevronUp size={17} color={colors.inkMuted} strokeWidth={1.9} />
                ) : (
                  <ChevronDown size={17} color={colors.inkMuted} strokeWidth={1.9} />
                )}
              </Pressable>

              {calendarOpen && (
                <ScheduleCalendarPicker
                  value={scheduledFor}
                  onChange={(next) => {
                    setScheduledFor(next);
                    if (schedulePreset !== 'custom') setSchedulePreset('custom');
                  }}
                />
              )}
            </>
          )}
        </View>

        {/* Status — Native Segmented Control */}
        <View style={styles.sectionBlock}>
          <Text style={styles.sectionLabel}>Status</Text>
          <View style={styles.segmentedTrack}>
            <Pressable
              onPress={() => {
                setStatus('pending');
                setFormError(null);
              }}
              style={[styles.segment, status === 'pending' && styles.segmentActive]}
            >
              <Text
                style={[
                  styles.segmentText,
                  status === 'pending' && styles.segmentTextActive,
                ]}
              >
                Pending
              </Text>
            </Pressable>

            <Pressable
              onPress={() => {
                setStatus('completed');
                setFormError(null);
              }}
              style={[styles.segment, status === 'completed' && styles.segmentActive]}
            >
              <Text
                style={[
                  styles.segmentText,
                  status === 'completed' && styles.segmentTextActive,
                ]}
              >
                Completed
              </Text>
            </Pressable>
          </View>
          {status === 'completed' && attachments.length === 0 && (
            <Text style={styles.proofHint}>
              At least one photo is required to mark this task completed.
            </Text>
          )}
        </View>

        {/* Photos */}
        <View style={styles.sectionBlock}>
          <View style={styles.labelRow}>
            <Text style={styles.sectionLabel}>
              Photos {status === 'completed' ? '· Required' : ''}
            </Text>
            {attachments.length > 0 && (
              <Text style={styles.attachCount}>{attachments.length} selected</Text>
            )}
          </View>

          {attachments.length > 0 && (
            <View style={styles.attachmentSheet}>
              {attachments.map((item, index) => (
                <View
                  key={`${item.uri}-${index}`}
                  style={[
                    styles.attachmentRow,
                    index < attachments.length - 1 && styles.sheetDividerBottom,
                  ]}
                >
                  <Image source={{ uri: item.uri }} style={styles.thumb} />
                  <View style={styles.attachmentMeta}>
                    <Text style={styles.attachmentName} numberOfLines={1}>
                      {item.fileName}
                    </Text>
                    <Text style={styles.attachmentSub}>Photo {index + 1}</Text>
                  </View>
                  <Pressable
                    onPress={() => removeAttachment(index)}
                    hitSlop={10}
                    style={styles.removeBtn}
                    accessibilityLabel={`Remove ${item.fileName}`}
                  >
                    <Trash2 size={16} color={colors.danger} strokeWidth={1.9} />
                  </Pressable>
                </View>
              ))}
            </View>
          )}

          {attachments.length < 10 && (
            <View style={styles.attachButtonsRow}>
              {Platform.OS !== 'web' && (
                <Pressable
                  onPress={captureFromCamera}
                  style={({ pressed }) => [styles.attachBtn, pressed && { opacity: 0.8 }]}
                >
                  <Camera size={17} color={colors.accent} strokeWidth={1.9} />
                  <Text style={styles.attachBtnText}>Camera</Text>
                </Pressable>
              )}
              <Pressable
                onPress={pickFromGallery}
                style={({ pressed }) => [styles.attachBtn, pressed && { opacity: 0.8 }]}
              >
                <ImageIcon size={17} color={colors.accent} strokeWidth={1.9} />
                <Text style={styles.attachBtnText}>
                  {attachments.length > 0 ? 'Add more photos' : 'Choose photos'}
                </Text>
              </Pressable>
            </View>
          )}
        </View>

        {formError && (
          <View style={styles.errorBox}>
            <AlertCircle size={16} color={colors.danger} strokeWidth={2} />
            <Text style={styles.errorText}>{formError}</Text>
          </View>
        )}

        <Pressable
          onPress={handleSubmit}
          disabled={submitting}
          style={({ pressed }) => [
            styles.submitBtn,
            pressed && !submitting && styles.submitBtnPressed,
            submitting && styles.submitBtnDisabled,
          ]}
        >
          {submitting ? (
            <ActivityIndicator size="small" color={colors.inkOnBrand} />
          ) : (
            <Text style={styles.submitBtnText}>
              {schedulePreset !== 'none' ? 'Schedule task' : 'Save task'}
            </Text>
          )}
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const createStyles = (colors: ThemeColors, isDark: boolean) =>
  StyleSheet.create({
    flex: {
      flex: 1,
    },
    container: {
      paddingHorizontal: spacing.lg,
      paddingTop: spacing.xs,
      paddingBottom: spacing.xl,
      gap: 20,
      maxWidth: 640,
      width: '100%',
      alignSelf: 'center',
    },
    successBanner: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      paddingHorizontal: 14,
      paddingVertical: 12,
      borderRadius: radius.md,
      backgroundColor: colors.successTint,
    },
    successText: {
      flex: 1,
      fontSize: 13,
      fontWeight: '500',
      color: colors.success,
    },
    viewBtnText: {
      fontSize: 13,
      fontWeight: '600',
      color: colors.accent,
    },
    groupedSheet: {
      backgroundColor: colors.surface,
      borderRadius: radius.xl,
      overflow: 'hidden',
      ...cardElevation(isDark),
    },
    sheetField: {
      paddingHorizontal: 16,
      paddingVertical: 12,
      gap: 4,
    },
    sheetDivider: {
      height: StyleSheet.hairlineWidth,
      backgroundColor: colors.borderStrong,
      marginLeft: 16,
    },
    sheetDividerBottom: {
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: colors.borderStrong,
    },
    fieldLabel: {
      fontSize: 12,
      fontWeight: '500',
      color: colors.inkMuted,
    },
    sheetInput: {
      flex: 1,
      fontSize: 15,
      color: colors.ink,
      paddingVertical: 4,
    },
    sheetTextArea: {
      minHeight: 68,
      fontSize: 15,
      lineHeight: 21,
      color: colors.ink,
      paddingVertical: 4,
    },
    sectionBlock: {
      gap: 8,
    },
    labelRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    sectionLabel: {
      fontSize: 13,
      fontWeight: '600',
      color: colors.inkSecondary,
      paddingHorizontal: 2,
    },
    attachCount: {
      fontSize: 12,
      fontWeight: '500',
      color: colors.inkMuted,
      fontVariant: ['tabular-nums'],
    },
    segmentedTrack: {
      flexDirection: 'row',
      backgroundColor: colors.surfaceSubtle,
      borderRadius: radius.md,
      padding: 3,
    },
    segment: {
      flex: 1,
      paddingVertical: 8,
      borderRadius: 9,
      alignItems: 'center',
      justifyContent: 'center',
    },
    segmentActive: {
      backgroundColor: colors.surface,
      ...cardElevation(isDark),
    },
    segmentText: {
      fontSize: 13,
      fontWeight: '500',
      color: colors.inkSecondary,
    },
    segmentTextActive: {
      color: colors.ink,
      fontWeight: '600',
    },
    scheduleSummaryRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      height: 48,
      borderRadius: radius.md,
      backgroundColor: colors.surface,
      paddingHorizontal: 14,
      ...cardElevation(isDark),
    },
    scheduleSummaryText: {
      flex: 1,
      fontSize: 14,
      fontWeight: '600',
      color: colors.ink,
      fontVariant: ['tabular-nums'],
    },
    proofHint: {
      fontSize: 12,
      color: colors.inkMuted,
      paddingHorizontal: 2,
    },
    attachmentSheet: {
      backgroundColor: colors.surface,
      borderRadius: radius.lg,
      overflow: 'hidden',
      ...cardElevation(isDark),
    },
    attachmentRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      padding: 10,
    },
    thumb: {
      width: 44,
      height: 44,
      borderRadius: radius.sm,
      backgroundColor: colors.surfaceSubtle,
    },
    attachmentMeta: {
      flex: 1,
    },
    attachmentName: {
      fontSize: 13,
      fontWeight: '500',
      color: colors.ink,
    },
    attachmentSub: {
      fontSize: 11,
      color: colors.inkMuted,
      marginTop: 2,
    },
    removeBtn: {
      padding: 6,
    },
    attachButtonsRow: {
      flexDirection: 'row',
      gap: 10,
    },
    attachBtn: {
      flex: 1,
      height: 46,
      borderRadius: radius.md,
      backgroundColor: colors.surface,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      ...cardElevation(isDark),
    },
    attachBtnText: {
      fontSize: 13,
      fontWeight: '600',
      color: colors.accent,
    },
    errorBox: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      padding: 12,
      borderRadius: radius.md,
      backgroundColor: colors.dangerTint,
    },
    errorText: {
      flex: 1,
      fontSize: 13,
      fontWeight: '500',
      color: colors.danger,
    },
    submitBtn: {
      height: 52,
      borderRadius: radius.md,
      backgroundColor: isDark ? colors.brandMuted : colors.brand,
      alignItems: 'center',
      justifyContent: 'center',
      marginTop: 4,
    },
    submitBtnPressed: {
      opacity: 0.88,
      transform: [{ scale: 0.99 }],
    },
    submitBtnDisabled: {
      opacity: 0.6,
    },
    submitBtnText: {
      fontSize: 15,
      fontWeight: '600',
      color: colors.inkOnBrand,
    },
  });
