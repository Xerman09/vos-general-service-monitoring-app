import React, { useState } from 'react';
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
  ArrowRight,
  Briefcase,
  CalendarClock,
  Camera,
  CheckCircle2,
  Circle,
  Image as ImageIcon,
  Trash2,
  User,
} from 'lucide-react-native';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';

import { useActivities } from '../../context/ActivityContext';
import { useAttendance } from '../../context/AttendanceContext';
import { useAuth } from '../../context/AuthContext';
import { requireActiveGpsFix } from '../../services/locationService';
import { colors, radius, spacing } from '../../theme/tokens';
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

  const [name, setName] = useState('');
  const [requestedBy, setRequestedBy] = useState('');
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState<ActivityStatus>('pending');
  const [schedulePreset, setSchedulePreset] = useState<SchedulePreset>('none');
  const [scheduledFor, setScheduledFor] = useState('');
  const [attachments, setAttachments] = useState<ActivityAttachmentDraft[]>([]);
  const [focusedField, setFocusedField] = useState<
    'name' | 'requestedBy' | 'description' | 'schedule' | null
  >(null);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [successNote, setSuccessNote] = useState<string | null>(null);

  function selectSchedulePreset(preset: SchedulePreset) {
    setSchedulePreset(preset);
    setFormError(null);
    if (preset === 'none') {
      setScheduledFor('');
    } else if (preset === 'today' || preset === 'tomorrow') {
      setScheduledFor(buildPresetSchedule(preset));
      setStatus('pending');
    } else if (!scheduledFor) {
      setScheduledFor(buildPresetSchedule('today'));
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
      setFormError('Task / Activity name is required.');
      return;
    }
    if (!requestedBy.trim()) {
      setFormError('Requested by is required.');
      return;
    }
    if (status === 'completed' && attachments.length === 0) {
      setFormError('At least one photo attachment is required to mark a task complete.');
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
      setAttachments([]);
      setSuccessNote(
        schedulePreset !== 'none'
          ? 'Task scheduled.'
          : status === 'completed'
            ? 'Task logged as completed.'
            : 'Task saved as pending.'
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
        <View style={styles.headerBlock}>
          <Text style={styles.kicker}>TASKS & ACTIVITIES</Text>
          <Text style={styles.title}>New Task</Text>
          <Text style={styles.subtitle}>
            Log or schedule a service task. Attach proof photos to mark it complete.
          </Text>
        </View>

        {successNote && (
          <View style={styles.successBanner}>
            <CheckCircle2 size={18} color={colors.success} strokeWidth={2} />
            <Text style={styles.successText}>{successNote}</Text>
            <Pressable onPress={() => router.replace('/')} style={styles.viewBtn}>
              <Text style={styles.viewBtnText}>View</Text>
            </Pressable>
          </View>
        )}

        <View style={styles.card}>
          {/* 1. Task / Activity Name */}
          <View style={styles.fieldGroup}>
            <Text style={styles.label}>TASK / ACTIVITY NAME</Text>
            <View
              style={[
                styles.inputShell,
                focusedField === 'name' && styles.inputShellFocused,
              ]}
            >
              <Briefcase
                size={16}
                color={focusedField === 'name' ? colors.borderFocus : colors.inkMuted}
                strokeWidth={2}
              />
              <TextInput
                style={styles.inputInner}
                value={name}
                onChangeText={(t) => {
                  setName(t);
                  if (formError) setFormError(null);
                }}
                placeholder="e.g. Generator oil inspection"
                placeholderTextColor={colors.inkMuted}
                onFocus={() => setFocusedField('name')}
                onBlur={() => setFocusedField(null)}
                editable={!submitting}
              />
            </View>
          </View>

          {/* 2. Requested By */}
          <View style={styles.fieldGroup}>
            <Text style={styles.label}>REQUESTED BY</Text>
            <View
              style={[
                styles.inputShell,
                focusedField === 'requestedBy' && styles.inputShellFocused,
              ]}
            >
              <User
                size={16}
                color={focusedField === 'requestedBy' ? colors.borderFocus : colors.inkMuted}
                strokeWidth={2}
              />
              <TextInput
                style={styles.inputInner}
                value={requestedBy}
                onChangeText={(t) => {
                  setRequestedBy(t);
                  if (formError) setFormError(null);
                }}
                placeholder="Name or department"
                placeholderTextColor={colors.inkMuted}
                onFocus={() => setFocusedField('requestedBy')}
                onBlur={() => setFocusedField(null)}
                editable={!submitting}
              />
            </View>
          </View>

          {/* 3. Schedule (Optional) */}
          <View style={styles.fieldGroup}>
            <Text style={styles.label}>SCHEDULE (OPTIONAL)</Text>
            <View style={styles.chipRow}>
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
                    style={[styles.chip, active && styles.chipActive]}
                  >
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>
                      {opt.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {schedulePreset !== 'none' && (
              <View
                style={[
                  styles.inputShell,
                  focusedField === 'schedule' && styles.inputShellFocused,
                ]}
              >
                <CalendarClock
                  size={16}
                  color={focusedField === 'schedule' ? colors.borderFocus : colors.accent}
                  strokeWidth={2}
                />
                <TextInput
                  style={[styles.inputInner, styles.tabular]}
                  value={scheduledFor}
                  onChangeText={setScheduledFor}
                  placeholder="YYYY-MM-DD HH:mm"
                  placeholderTextColor={colors.inkMuted}
                  onFocus={() => setFocusedField('schedule')}
                  onBlur={() => setFocusedField(null)}
                  editable={!submitting}
                />
              </View>
            )}
          </View>

          {/* 4. Description */}
          <View style={styles.fieldGroup}>
            <Text style={styles.label}>DESCRIPTION</Text>
            <View
              style={[
                styles.textAreaShell,
                focusedField === 'description' && styles.inputShellFocused,
              ]}
            >
              <TextInput
                style={styles.textAreaInner}
                value={description}
                onChangeText={setDescription}
                placeholder="Work details, instructions, or remarks..."
                placeholderTextColor={colors.inkMuted}
                multiline
                numberOfLines={3}
                textAlignVertical="top"
                onFocus={() => setFocusedField('description')}
                onBlur={() => setFocusedField(null)}
                editable={!submitting}
              />
            </View>
          </View>

          {/* 5. Initial Task Status */}
          <View style={styles.fieldGroup}>
            <Text style={styles.label}>STATUS</Text>
            <View style={styles.statusRow}>
              <Pressable
                onPress={() => {
                  setStatus('pending');
                  setFormError(null);
                }}
                style={[styles.statusOption, status === 'pending' && styles.statusOptionPending]}
              >
                <Circle
                  size={15}
                  color={status === 'pending' ? colors.accent : colors.inkMuted}
                  strokeWidth={2.2}
                />
                <Text
                  style={[
                    styles.statusOptionText,
                    status === 'pending' && { color: colors.accent },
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
                style={[
                  styles.statusOption,
                  status === 'completed' && styles.statusOptionDone,
                ]}
              >
                <CheckCircle2
                  size={15}
                  color={status === 'completed' ? colors.success : colors.inkMuted}
                  strokeWidth={2.2}
                />
                <Text
                  style={[
                    styles.statusOptionText,
                    status === 'completed' && { color: colors.success },
                  ]}
                >
                  Completed
                </Text>
              </Pressable>
            </View>
            {status === 'completed' && attachments.length === 0 && (
              <Text style={styles.proofHint}>
                Photo attachment is required to mark this task as completed.
              </Text>
            )}
          </View>

          {/* 6. Multiple Attachments */}
          <View style={styles.fieldGroup}>
            <View style={styles.labelRow}>
              <Text style={styles.label}>
                ATTACHMENTS {status === 'completed' ? '(REQUIRED)' : '(OPTIONAL)'}
              </Text>
              {attachments.length > 0 && (
                <Text style={styles.attachCount}>{attachments.length} selected</Text>
              )}
            </View>

            {attachments.length > 0 && (
              <View style={styles.attachmentList}>
                {attachments.map((item, index) => (
                  <View key={`${item.uri}-${index}`} style={styles.attachmentPreview}>
                    <Image source={{ uri: item.uri }} style={styles.thumb} />
                    <View style={styles.attachmentMeta}>
                      <Text style={styles.attachmentName} numberOfLines={1}>
                        {item.fileName}
                      </Text>
                      <Text style={styles.attachmentSub}>Photo #{index + 1}</Text>
                    </View>
                    <Pressable
                      onPress={() => removeAttachment(index)}
                      hitSlop={10}
                      style={styles.removeBtn}
                      accessibilityLabel={`Remove ${item.fileName}`}
                    >
                      <Trash2 size={16} color={colors.danger} strokeWidth={2} />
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
                    style={({ pressed }) => [styles.attachBtn, pressed && styles.attachBtnPressed]}
                  >
                    <Camera size={17} color={colors.ink} strokeWidth={2} />
                    <Text style={styles.attachBtnText}>Camera</Text>
                  </Pressable>
                )}
                <Pressable
                  onPress={pickFromGallery}
                  style={({ pressed }) => [styles.attachBtn, pressed && styles.attachBtnPressed]}
                >
                  <ImageIcon size={17} color={colors.ink} strokeWidth={2} />
                  <Text style={styles.attachBtnText}>
                    {attachments.length > 0 ? 'Add More Photos' : 'Choose Photos'}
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

          {/* Submit Button */}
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
              <>
                <Text style={styles.submitBtnText}>
                  {schedulePreset !== 'none' ? 'Schedule Task' : 'Save Task'}
                </Text>
                <ArrowRight size={17} color={colors.inkOnBrand} strokeWidth={2.2} />
              </>
            )}
          </Pressable>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  container: {
    padding: spacing.lg,
    paddingBottom: spacing.xl,
    gap: spacing.lg,
  },
  headerBlock: {
    gap: 3,
  },
  kicker: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1.4,
    color: colors.accent,
  },
  title: {
    fontSize: 24,
    fontWeight: '800',
    letterSpacing: -0.6,
    color: colors.ink,
  },
  subtitle: {
    fontSize: 13,
    lineHeight: 19,
    color: colors.inkSecondary,
    marginTop: 2,
  },
  successBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: 'rgba(52, 211, 153, 0.35)',
    backgroundColor: colors.successTint,
  },
  successText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
    color: colors.success,
  },
  viewBtn: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: radius.sm,
    backgroundColor: colors.surfaceElevated,
    borderWidth: 1,
    borderColor: colors.borderStrong,
  },
  viewBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.ink,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    gap: spacing.lg,
  },
  fieldGroup: {
    gap: 8,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  label: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1.2,
    color: colors.inkSecondary,
  },
  attachCount: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.accent,
    fontVariant: ['tabular-nums'],
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: radius.sm,
    backgroundColor: colors.surfaceInput,
    borderWidth: 1,
    borderColor: colors.border,
  },
  chipActive: {
    backgroundColor: colors.accentTint,
    borderColor: colors.accentBorder,
  },
  chipText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.inkSecondary,
  },
  chipTextActive: {
    color: colors.accent,
    fontWeight: '700',
  },
  statusRow: {
    flexDirection: 'row',
    gap: 10,
  },
  statusOption: {
    flex: 1,
    height: 44,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceInput,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  statusOptionPending: {
    borderColor: colors.accentBorder,
    backgroundColor: colors.accentTint,
  },
  statusOptionDone: {
    borderColor: 'rgba(52, 211, 153, 0.35)',
    backgroundColor: colors.successTint,
  },
  statusOptionText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.inkSecondary,
  },
  proofHint: {
    fontSize: 11,
    color: colors.accent,
  },
  inputShell: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    height: 48,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceInput,
    paddingHorizontal: 14,
  },
  inputShellFocused: {
    borderColor: colors.borderFocus,
    backgroundColor: '#0A1B33',
  },
  inputInner: {
    flex: 1,
    fontSize: 14,
    color: colors.ink,
    paddingVertical: 0,
  },
  tabular: {
    fontVariant: ['tabular-nums'],
  },
  textAreaShell: {
    minHeight: 88,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceInput,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  textAreaInner: {
    flex: 1,
    minHeight: 64,
    fontSize: 14,
    lineHeight: 20,
    color: colors.ink,
  },
  attachmentList: {
    gap: 8,
  },
  attachButtonsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  attachBtn: {
    flex: 1,
    height: 48,
    borderRadius: radius.md,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.borderStrong,
    backgroundColor: colors.surfaceInput,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  attachBtnPressed: {
    backgroundColor: colors.surfaceElevated,
  },
  attachBtnText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.ink,
  },
  attachmentPreview: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 10,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceInput,
  },
  thumb: {
    width: 48,
    height: 48,
    borderRadius: radius.sm,
    backgroundColor: colors.surfaceSubtle,
  },
  attachmentMeta: {
    flex: 1,
  },
  attachmentName: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.ink,
  },
  attachmentSub: {
    fontSize: 11,
    color: colors.success,
    marginTop: 2,
  },
  removeBtn: {
    padding: 6,
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.dangerBorder,
    backgroundColor: colors.dangerTint,
  },
  errorText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
    color: colors.danger,
  },
  submitBtn: {
    height: 50,
    borderRadius: radius.md,
    backgroundColor: colors.brandMuted,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 2,
  },
  submitBtnPressed: {
    backgroundColor: colors.brandPressed,
    transform: [{ scale: 0.99 }],
  },
  submitBtnDisabled: {
    opacity: 0.65,
  },
  submitBtnText: {
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: 0.2,
    color: colors.inkOnBrand,
  },
});
