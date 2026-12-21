import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import {
  CheckCircle2,
  MessageSquare,
  PhoneCall,
  ShieldAlert,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react-native';

import { useAttendance } from '../context/AttendanceContext';
import { useAuth } from '../context/AuthContext';
import { useSos } from '../context/SosContext';
import { useTheme } from '../context/ThemeContext';
import { requireActiveGpsFix } from '../services/locationService';
import { radius, spacing, type ThemeColors } from '../theme/tokens';
import { getLocalDateTimeString } from '../types/attendance';
import type { SosAlert, SosCategory } from '../types/sos';
import { getUserFullName } from '../types/user';
import { SosSirenPlayer } from './SosSirenPlayer';

const SOS_CATEGORIES: SosCategory[] = [
  'Medical',
  'Safety',
  'Vehicle Breakdown',
  'Facility Hazard',
  'Other',
];

export function SosModal() {
  const { session } = useAuth();
  const { currentCoords } = useAttendance();
  const { modalOpen, closeSosModal, sendSos } = useSos();
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const [category, setCategory] = useState<SosCategory>('Safety');
  const [note, setNote] = useState('');
  const [sending, setSending] = useState(false);
  const [sirenActive, setSirenActive] = useState(false);
  const [sentResult, setSentResult] = useState<{
    alert: SosAlert;
    synced: boolean;
  } | null>(null);

  if (!modalOpen || !session) return null;

  const { user } = session;
  const emergencyName = user.emergency_contact_name?.trim() || 'Emergency Services';
  const emergencyNumber = user.emergency_contact_number?.trim() || '911';

  function handleClose() {
    setSirenActive(false);
    setSentResult(null);
    setNote('');
    setCategory('Safety');
    closeSosModal();
  }

  async function handleSendSos() {
    if (sending) return;
    setSirenActive(true);
    setSending(true);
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

      const timestamp = getLocalDateTimeString(new Date()).replace('T', ' ');
      const res = await sendSos({
        user_id: user.user_id,
        user_name: getUserFullName(user),
        category,
        note: note.trim(),
        latitude: lat,
        longitude: lng,
        triggered_at: timestamp,
      });

      setSentResult({ alert: res.item, synced: res.syncedImmediately });
    } finally {
      setSending(false);
    }
  }

  async function handleCallEmergency() {
    const cleanPhone = emergencyNumber.replace(/[^\d+]/g, '');
    await Linking.openURL(`tel:${cleanPhone}`).catch(() => {});
  }

  async function handleSmsEmergency() {
    const alert = sentResult?.alert;
    const lat = alert?.latitude ?? currentCoords?.latitude ?? null;
    const lng = alert?.longitude ?? currentCoords?.longitude ?? null;
    const mapsLink =
      lat !== null && lng !== null
        ? ` https://maps.google.com/?q=${lat.toFixed(6)},${lng.toFixed(6)}`
        : '';
    const body = `SOS (${category}) from ${getUserFullName(user)}${
      note.trim() ? `: ${note.trim()}` : ''
    }${mapsLink}`;
    const cleanPhone = emergencyNumber.replace(/[^\d+]/g, '');
    const sep = Platform.OS === 'ios' ? '&' : '?';
    await Linking.openURL(`sms:${cleanPhone}${sep}body=${encodeURIComponent(body)}`).catch(() => {});
  }

  return (
    <Modal
      transparent
      visible={modalOpen}
      animationType="fade"
      onRequestClose={handleClose}
      statusBarTranslucent
    >
      <SosSirenPlayer active={sirenActive} />
      <View style={styles.overlay}>
        <View style={styles.card}>
          {/* Header */}
          <View style={styles.topRow}>
            <View style={styles.badge}>
              <ShieldAlert size={14} color={colors.danger} strokeWidth={2.2} />
              <Text style={styles.badgeText}>EMERGENCY SOS</Text>
            </View>
            <Pressable
              onPress={handleClose}
              hitSlop={10}
              style={({ pressed }) => [styles.closeBtn, pressed && styles.closeBtnPressed]}
              accessibilityLabel="Close SOS modal"
            >
              <X size={18} color={colors.inkSecondary} strokeWidth={2} />
            </Pressable>
          </View>

          {sentResult ? (
            /* Confirmation View */
            <View style={styles.sentBlock}>
              <View style={styles.sentIconWrap}>
                <CheckCircle2 size={28} color={colors.danger} strokeWidth={2} />
              </View>
              <Text style={styles.sentTitle}>SOS Alert Triggered</Text>
              <Text style={styles.sentSub}>
                {sentResult.synced
                  ? 'Your emergency alert and GPS location have been sent to VOS.'
                  : 'Saved with priority — will auto-sync the moment VOS server is reachable. Use Call or SMS below for immediate cellular dispatch.'}
              </Text>

              <View style={styles.quickContactRow}>
                <Pressable
                  onPress={() => setSirenActive((prev) => !prev)}
                  style={({ pressed }) => [
                    styles.sirenToggleBtn,
                    sirenActive && styles.sirenToggleBtnActive,
                    pressed && { opacity: 0.9 },
                  ]}
                >
                  {sirenActive ? (
                    <VolumeX size={16} color={colors.danger} strokeWidth={2.2} />
                  ) : (
                    <Volume2 size={16} color={colors.ink} strokeWidth={2.2} />
                  )}
                  <Text
                    style={[
                      styles.sirenToggleText,
                      sirenActive && { color: colors.danger },
                    ]}
                  >
                    {sirenActive ? 'Silence Alarm Siren' : 'Sound Alarm Siren'}
                  </Text>
                </Pressable>

                <Pressable
                  onPress={handleCallEmergency}
                  style={({ pressed }) => [styles.callBtn, pressed && { opacity: 0.9 }]}
                >
                  <PhoneCall size={16} color={colors.inkOnBrand} strokeWidth={2.2} />
                  <Text style={styles.callBtnText}>Call {emergencyName}</Text>
                </Pressable>

                <Pressable
                  onPress={handleSmsEmergency}
                  style={({ pressed }) => [styles.smsBtn, pressed && { opacity: 0.9 }]}
                >
                  <MessageSquare size={16} color={colors.ink} strokeWidth={2} />
                  <Text style={styles.smsBtnText}>SMS with GPS</Text>
                </Pressable>
              </View>

              <Pressable onPress={handleClose} style={styles.doneBtn}>
                <Text style={styles.doneBtnText}>Close</Text>
              </Pressable>
            </View>
          ) : (
            /* SOS Trigger Form */
            <ScrollView
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.formBody}
            >
              <Text style={styles.title}>Request Immediate Assistance</Text>
              <Text style={styles.subtitle}>
                Select the emergency type and confirm to send your alert and live location.
              </Text>

              {/* Category Chips */}
              <View style={styles.chipGrid}>
                {SOS_CATEGORIES.map((item) => {
                  const active = category === item;
                  return (
                    <Pressable
                      key={item}
                      onPress={() => setCategory(item)}
                      style={[styles.chip, active && styles.chipActive]}
                    >
                      <Text style={[styles.chipText, active && styles.chipTextActive]}>
                        {item}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              {/* Optional Note */}
              <View style={styles.inputShell}>
                <TextInput
                  style={styles.input}
                  value={note}
                  onChangeText={setNote}
                  placeholder="Optional details (location landmark, injury, issue)..."
                  placeholderTextColor={colors.inkMuted}
                  multiline
                  numberOfLines={3}
                  textAlignVertical="top"
                  editable={!sending}
                />
              </View>

              {/* Primary SOS Trigger */}
              <Pressable
                onPress={handleSendSos}
                disabled={sending}
                style={({ pressed }) => [
                  styles.sosTriggerBtn,
                  pressed && !sending && { opacity: 0.92, transform: [{ scale: 0.99 }] },
                  sending && { opacity: 0.7 },
                ]}
              >
                {sending ? (
                  <ActivityIndicator size="small" color={colors.inkOnBrand} />
                ) : (
                  <>
                    <ShieldAlert size={18} color={colors.inkOnBrand} strokeWidth={2.2} />
                    <Text style={styles.sosTriggerText}>Send SOS Alert Now</Text>
                  </>
                )}
              </Pressable>

              {/* Direct Cellular Call / SMS Row */}
              <View style={styles.contactFooter}>
                <Text style={styles.contactLabel}>
                  EMERGENCY CONTACT · {emergencyName.toUpperCase()} ({emergencyNumber})
                </Text>
                <View style={styles.contactActions}>
                  <Pressable onPress={handleCallEmergency} style={styles.contactMiniBtn}>
                    <PhoneCall size={14} color={colors.ink} strokeWidth={2} />
                    <Text style={styles.contactMiniText}>Call</Text>
                  </Pressable>
                  <Pressable onPress={handleSmsEmergency} style={styles.contactMiniBtn}>
                    <MessageSquare size={14} color={colors.ink} strokeWidth={2} />
                    <Text style={styles.contactMiniText}>SMS GPS</Text>
                  </Pressable>
                </View>
              </View>
            </ScrollView>
          )}
        </View>
      </View>
    </Modal>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(4, 11, 22, 0.78)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.lg,
  },
  card: {
    width: '100%',
    maxWidth: 400,
    maxHeight: '88%',
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.dangerBorder,
    padding: spacing.xl,
    gap: spacing.md,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radius.sm,
    backgroundColor: colors.dangerTint,
    borderWidth: 1,
    borderColor: colors.dangerBorder,
  },
  badgeText: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1,
    color: colors.danger,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeBtnPressed: {
    backgroundColor: colors.surfaceElevated,
  },
  formBody: {
    gap: spacing.md,
  },
  title: {
    fontSize: 19,
    fontWeight: '800',
    letterSpacing: -0.4,
    color: colors.ink,
  },
  subtitle: {
    fontSize: 13,
    lineHeight: 19,
    color: colors.inkSecondary,
  },
  chipGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: radius.sm,
    backgroundColor: colors.surfaceInput,
    borderWidth: 1,
    borderColor: colors.border,
  },
  chipActive: {
    backgroundColor: colors.dangerTint,
    borderColor: colors.danger,
  },
  chipText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.inkSecondary,
  },
  chipTextActive: {
    color: colors.danger,
    fontWeight: '700',
  },
  inputShell: {
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceInput,
    paddingHorizontal: 12,
    paddingVertical: 10,
    minHeight: 80,
  },
  input: {
    fontSize: 13,
    color: colors.ink,
    minHeight: 60,
  },
  sosTriggerBtn: {
    height: 50,
    borderRadius: radius.md,
    backgroundColor: colors.dangerSolid,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 2,
  },
  sosTriggerText: {
    fontSize: 15,
    fontWeight: '800',
    color: colors.inkOnBrand,
  },
  contactFooter: {
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    gap: 8,
  },
  contactLabel: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.8,
    color: colors.inkMuted,
  },
  contactActions: {
    flexDirection: 'row',
    gap: 8,
  },
  contactMiniBtn: {
    flex: 1,
    height: 38,
    borderRadius: radius.sm,
    backgroundColor: colors.surfaceInput,
    borderWidth: 1,
    borderColor: colors.border,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  contactMiniText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.ink,
  },
  sentBlock: {
    alignItems: 'center',
    gap: 12,
    paddingTop: 6,
  },
  sentIconWrap: {
    width: 54,
    height: 54,
    borderRadius: radius.pill,
    backgroundColor: colors.dangerTint,
    borderWidth: 1,
    borderColor: colors.dangerBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sentTitle: {
    fontSize: 19,
    fontWeight: '800',
    color: colors.ink,
  },
  sentSub: {
    fontSize: 13,
    lineHeight: 19,
    color: colors.inkSecondary,
    textAlign: 'center',
  },
  quickContactRow: {
    width: '100%',
    gap: 8,
    marginTop: 4,
  },
  callBtn: {
    height: 46,
    borderRadius: radius.md,
    backgroundColor: colors.dangerSolid,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  callBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.inkOnBrand,
  },
  smsBtn: {
    height: 44,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceElevated,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  smsBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.ink,
  },
  doneBtn: {
    width: '100%',
    height: 42,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceInput,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  doneBtnText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.inkSecondary,
  },
  sirenToggleBtn: {
    height: 44,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceElevated,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  sirenToggleBtnActive: {
    backgroundColor: colors.dangerTint,
    borderColor: colors.dangerBorder,
  },
  sirenToggleText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.ink,
  },
});
