import React, { useCallback, useEffect, useState } from 'react';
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

function formatEditableTimestamp(date = new Date()): string {
  return getLocalDateTimeString(date).replace('T', ' ');
}

export default function AddActivityScreen() {
  const { session } = useAuth();
  const { todayLog, currentCoords } = useAttendance();
  const { addActivity } = useActivities();

  const [name, setName] = useState('');
  const [requestedBy, setRequestedBy] = useState('');
  const [description, setDescription] = useState('');
  const [attachment, setAttachment] = useState<ActivityAttachmentDraft | null>(null);
  const [latitude, setLatitude] = useState<number | null>(currentCoords?.latitude ?? null);
  const [longitude, setLongitude] = useState<number | null>(currentCoords?.longitude ?? null);
  const [gpsAccuracy, setGpsAccuracy] = useState<number | null>(currentCoords?.accuracy ?? null);
  const [locating, setLocating] = useState(false);
  const [gpsError, setGpsError] = useState<string | null>(null);
  const [specificTime, setSpecificTime] = useState(() => formatEditableTimestamp());
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [successNote, setSuccessNote] = useState<string | null>(null);

  const captureLocation = useCallback(async () => {
    setLocating(true);
    setGpsError(null);
    try {
      const check = await requireActiveGpsFix();
      if (!check.ok) {
        setGpsError(check.message);
        return;
      }
      setLatitude(check.coords.latitude);
      setLongitude(check.coords.longitude);
      setGpsAccuracy(check.coords.accuracy);
    } finally {
      setLocating(false);
    }
  }, []);

  // Auto-populate live GPS coordinates on mount if available
  useEffect(() => {
    if (currentCoords) {
      setLatitude(currentCoords.latitude);
      setLongitude(currentCoords.longitude);
      setGpsAccuracy(currentCoords.accuracy);
    } else {
      captureLocation();
    }
  }, [currentCoords, captureLocation]);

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
    if (latitude === null || longitude === null) {
      setFormError('Geo location is required. Tap Refresh GPS to capture your coordinates.');
      return;
    }
    if (!specificTime.trim()) {
      setFormError('Specific time is required.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await addActivity({
        user_id: session.user.user_id,
        log_id: todayLog?.log_id ?? null,
        name: name.trim(),
        requested_by: requestedBy.trim(),
        description: description.trim(),
        attachment,
        latitude,
        longitude,
        activity_time: specificTime.trim(),
      });

      if (!res.ok) {
        setFormError(res.message);
        return;
      }

      // Reset form cleanly
      setName('');
      setRequestedBy('');
      setDescription('');
      setAttachment(null);
      setSpecificTime(formatEditableTimestamp());
      setSuccessNote(
        res.storedLocally
          ? 'Activity saved locally (create general_service_activity table to sync to Directus).'
          : 'Activity saved to VOS server.'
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
          <Text style={styles.title}>Add Activity</Text>
          <Text style={styles.subtitle}>
            Log a general service activity with requester, photo attachment, GPS location, and exact time.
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

          {/* 4. Specific Time */}
          <View style={styles.fieldGroup}>
            <View style={styles.labelRow}>
              <Text style={styles.label}>SPECIFIC TIME *</Text>
              <Pressable
                onPress={() => setSpecificTime(formatEditableTimestamp())}
                hitSlop={8}
              >
                <Text style={styles.inlineAction}>Set Now</Text>
              </Pressable>
            </View>
            <View style={styles.inputWithIcon}>
              <Ionicons name="time-outline" size={17} color={colors.inkMuted} />
              <TextInput
                style={styles.flexInput}
                value={specificTime}
                onChangeText={setSpecificTime}
                placeholder="YYYY-MM-DD HH:mm:ss"
                placeholderTextColor={colors.inkMuted}
                editable={!submitting}
              />
            </View>
          </View>

          {/* 5. Geo Location */}
          <View style={styles.fieldGroup}>
            <View style={styles.labelRow}>
              <Text style={styles.label}>GEO LOCATION *</Text>
              <Pressable onPress={captureLocation} disabled={locating} hitSlop={8}>
                <Text style={styles.inlineAction}>
                  {locating ? 'Locating...' : 'Refresh GPS'}
                </Text>
              </Pressable>
            </View>
            <View style={styles.geoBox}>
              <Ionicons
                name="location-outline"
                size={18}
                color={latitude !== null ? colors.brand : colors.inkMuted}
              />
              <View style={styles.geoTextWrap}>
                {locating ? (
                  <Text style={styles.geoPending}>Acquiring GPS coordinates...</Text>
                ) : latitude !== null && longitude !== null ? (
                  <>
                    <Text style={styles.geoCoords}>
                      {latitude.toFixed(6)}, {longitude.toFixed(6)}
                    </Text>
                    <Text style={styles.geoMeta}>
                      {gpsAccuracy ? `Accuracy ±${Math.round(gpsAccuracy)}m` : 'GPS locked'}
                    </Text>
                  </>
                ) : (
                  <Text style={styles.geoErrorText}>
                    {gpsError ?? 'No GPS fix yet. Tap Refresh GPS.'}
                  </Text>
                )}
              </View>
            </View>
          </View>

          {/* 6. Attachment */}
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
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  label: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1,
    color: colors.inkSecondary,
  },
  inlineAction: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.brand,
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
  inputWithIcon: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 46,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.ground,
    paddingHorizontal: 12,
  },
  flexInput: {
    flex: 1,
    fontSize: 14,
    color: colors.ink,
    fontVariant: ['tabular-nums'],
  },
  geoBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.ground,
  },
  geoTextWrap: {
    flex: 1,
  },
  geoCoords: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.ink,
    fontVariant: ['tabular-nums'],
  },
  geoMeta: {
    fontSize: 11,
    color: colors.inkMuted,
    marginTop: 2,
  },
  geoPending: {
    fontSize: 13,
    color: colors.inkSecondary,
  },
  geoErrorText: {
    fontSize: 12,
    color: colors.danger,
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
