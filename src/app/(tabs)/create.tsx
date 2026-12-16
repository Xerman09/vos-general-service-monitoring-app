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
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';

import { useActivities } from '../../context/ActivityContext';
import { useAttendance } from '../../context/AttendanceContext';
import { useAuth } from '../../context/AuthContext';
import { requireActiveGpsFix } from '../../services/locationService';
import { colors, radius, spacing } from '../../theme/tokens';
import type { ActivityAttachmentDraft } from '../../types/activity';
import { getLocalDateTimeString } from '../../types/attendance';

function getCurrentTimestamp(): string {
  return getLocalDateTimeString(new Date()).replace('T', ' ');
}

export default function AddActivityScreen() {
  const { session } = useAuth();
  const { todayLog, currentCoords } = useAttendance();
  const { addActivity } = useActivities();

  const [name, setName] = useState('');
  const [requestedBy, setRequestedBy] = useState('');
  const [description, setDescription] = useState('');
  const [attachment, setAttachment] = useState<ActivityAttachmentDraft | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [successNote, setSuccessNote] = useState<string | null>(null);

  async function pickFromGallery() {
    setFormError(null);
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      setFormError('Photo library permission is required to attach a file.');
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: false,
      quality: 0.75,
    });

    if (!result.canceled && result.assets[0]) {
      const asset = result.assets[0];
      setAttachment({
        uri: asset.uri,
        fileName: asset.fileName ?? `activity_${Date.now()}.jpg`,
        mimeType: asset.mimeType ?? 'image/jpeg',
      });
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
      setAttachment({
        uri: asset.uri,
        fileName: asset.fileName ?? `activity_cam_${Date.now()}.jpg`,
        mimeType: asset.mimeType ?? 'image/jpeg',
      });
    }
  }

  async function handleSubmit() {
    if (!session || submitting) return;
    setFormError(null);
    setSuccessNote(null);

    if (!name.trim()) {
      setFormError('Activity name is required.');
      return;
    }
    if (!requestedBy.trim()) {
      setFormError('Requested by is required.');
      return;
    }

    setSubmitting(true);
    try {
      // Silently capture current GPS coordinates and exact timestamp in the background
      let lat = currentCoords?.latitude ?? null;
      let lng = currentCoords?.longitude ?? null;
      if (lat === null || lng === null) {
        const gps = await requireActiveGpsFix();
        if (gps.ok) {
          lat = gps.coords.latitude;
          lng = gps.coords.longitude;
        }
      }

      const res = await addActivity({
        user_id: session.user.user_id,
        log_id: todayLog?.log_id ?? null,
        name: name.trim(),
        requested_by: requestedBy.trim(),
        description: description.trim(),
        attachment,
        latitude: lat,
        longitude: lng,
        activity_time: getCurrentTimestamp(),
      });

      if (!res.ok) {
        setFormError(res.message);
        return;
      }

      setName('');
      setRequestedBy('');
      setDescription('');
      setAttachment(null);
      setSuccessNote('Activity saved.');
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
          <Text style={styles.title}>Add Activity</Text>
          <Text style={styles.subtitle}>
            Enter the activity details and optional photo attachment.
          </Text>
        </View>

        {successNote && (
          <View style={styles.successBanner}>
            <Ionicons name="checkmark-circle-outline" size={18} color={colors.brand} />
            <Text style={styles.successText}>{successNote}</Text>
            <Pressable onPress={() => router.replace('/')} style={styles.viewBtn}>
              <Text style={styles.viewBtnText}>View</Text>
            </Pressable>
          </View>
        )}

        <View style={styles.card}>
          {/* 1. Activity Name */}
          <View style={styles.fieldGroup}>
            <Text style={styles.label}>ACTIVITY NAME *</Text>
            <TextInput
              style={styles.input}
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

          {/* 2. Requested By */}
          <View style={styles.fieldGroup}>
            <Text style={styles.label}>REQUESTED BY *</Text>
            <TextInput
              style={styles.input}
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

          {/* 3. Description */}
          <View style={styles.fieldGroup}>
            <Text style={styles.label}>DESCRIPTION</Text>
            <TextInput
              style={[styles.input, styles.textArea]}
              value={description}
              onChangeText={setDescription}
              placeholder="Work performed, observations, or remarks..."
              placeholderTextColor={colors.inkMuted}
              multiline
              numberOfLines={4}
              textAlignVertical="top"
              editable={!submitting}
            />
          </View>

          {/* 4. Attachment */}
          <View style={styles.fieldGroup}>
            <Text style={styles.label}>ATTACHMENT</Text>
            {attachment ? (
              <View style={styles.attachmentPreview}>
                <Image source={{ uri: attachment.uri }} style={styles.thumb} />
                <View style={styles.attachmentMeta}>
                  <Text style={styles.attachmentName} numberOfLines={1}>
                    {attachment.fileName}
                  </Text>
                  <Text style={styles.attachmentSub}>Ready to upload</Text>
                </View>
                <Pressable
                  onPress={() => setAttachment(null)}
                  hitSlop={10}
                  style={styles.removeBtn}
                  accessibilityLabel="Remove attachment"
                >
                  <Ionicons name="trash-outline" size={17} color={colors.danger} />
                </Pressable>
              </View>
            ) : (
              <View style={styles.attachButtonsRow}>
                {Platform.OS !== 'web' && (
                  <Pressable
                    onPress={captureFromCamera}
                    style={({ pressed }) => [styles.attachBtn, pressed && styles.attachBtnPressed]}
                  >
                    <Ionicons name="camera-outline" size={18} color={colors.brand} />
                    <Text style={styles.attachBtnText}>Camera</Text>
                  </Pressable>
                )}
                <Pressable
                  onPress={pickFromGallery}
                  style={({ pressed }) => [styles.attachBtn, pressed && styles.attachBtnPressed]}
                >
                  <Ionicons name="image-outline" size={18} color={colors.brand} />
                  <Text style={styles.attachBtnText}>Choose Photo</Text>
                </Pressable>
              </View>
            )}
          </View>

          {formError && (
            <View style={styles.errorBox}>
              <Ionicons name="alert-circle-outline" size={17} color={colors.danger} />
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
                <Ionicons name="checkmark-outline" size={19} color={colors.inkOnBrand} />
                <Text style={styles.submitBtnText}>Save Activity</Text>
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
    gap: spacing.lg,
    maxWidth: 640,
    width: '100%',
    alignSelf: 'center',
  },
  headerBlock: {
    gap: 4,
  },
  title: {
    fontSize: 22,
    fontWeight: '700',
    letterSpacing: -0.5,
    color: colors.ink,
  },
  subtitle: {
    fontSize: 13,
    lineHeight: 19,
    color: colors.inkSecondary,
  },
  successBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.brandMuted,
    backgroundColor: colors.brandTint,
  },
  successText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
    color: colors.brand,
  },
  viewBtn: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radius.sm,
    backgroundColor: colors.brand,
  },
  viewBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.inkOnBrand,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    gap: spacing.lg,
  },
  fieldGroup: {
    gap: 7,
  },
  label: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1,
    color: colors.inkSecondary,
  },
  input: {
    minHeight: 46,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.ground,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: colors.ink,
  },
  textArea: {
    minHeight: 96,
  },
  attachButtonsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  attachBtn: {
    flex: 1,
    height: 46,
    borderRadius: radius.md,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.borderStrong,
    backgroundColor: colors.ground,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  attachBtnPressed: {
    backgroundColor: colors.surfaceSubtle,
  },
  attachBtnText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.brand,
  },
  attachmentPreview: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 10,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.ground,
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
    color: colors.inkMuted,
    marginTop: 2,
  },
  removeBtn: {
    padding: 6,
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 11,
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
    backgroundColor: colors.brand,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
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
    color: colors.inkOnBrand,
  },
});
