import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';

import {
  enqueueSyncItem,
  loadCachedAttendance,
  saveCachedAttendance,
} from '../services/offlineStore';
import { runOfflineSync } from '../services/syncEngine';
import {
  classifyMovementMode,
  getLocalDateTimeString,
  haversineMeters,
  type MovementPoint,
  type TrackingGapEvent,
} from '../types/attendance';

export const BACKGROUND_GPS_TASK = 'VOS_BACKGROUND_GPS_TRACKING';
const ACTIVE_SHIFT_META_KEY = 'vos_active_shift_meta_v1';

const MIN_MOVEMENT_METERS = 8;
const MAX_ACCEPTED_ACCURACY_METERS = 65; // Allows fixes inside metal-roofed cars/vans while still blocking indoor cell-tower drift
const MAX_REALISTIC_SPEED_MPS = 55; // ~198 km/h cap (covers all road vehicles, blocks GPS teleports)
const MIN_POINT_INTERVAL_MS = 2000;
export const GAP_THRESHOLD_MS = 10 * 60 * 1000; // 10 minutes without heartbeat => shutdown/offline gap

export interface ActiveShiftMeta {
  userId: number;
  logId: number;
  logDate: string;
  lastLat: number | null;
  lastLng: number | null;
  lastTime: number | null;
}

export async function saveActiveShiftMeta(meta: ActiveShiftMeta): Promise<void> {
  try {
    await AsyncStorage.setItem(ACTIVE_SHIFT_META_KEY, JSON.stringify(meta));
  } catch {
    // Ignore storage errors
  }
}

export async function loadActiveShiftMeta(): Promise<ActiveShiftMeta | null> {
  try {
    const raw = await AsyncStorage.getItem(ACTIVE_SHIFT_META_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as ActiveShiftMeta;
  } catch {
    return null;
  }
}

export async function clearActiveShiftMeta(): Promise<void> {
  try {
    await AsyncStorage.removeItem(ACTIVE_SHIFT_META_KEY);
  } catch {
    // Ignore storage errors
  }
}

/**
 * Records a lightweight local heartbeat while timed in and detects any gap >= 10 minutes
 * (caused by phone shutdown, dead battery, or app force-stop).
 */
export async function recordHeartbeatAndDetectGap(
  userId: number,
  logDate: string,
  logId: number,
  nowMs = Date.now()
): Promise<{ gaps: TrackingGapEvent[]; newGap: TrackingGapEvent | null }> {
  const cached = await loadCachedAttendance(userId, logDate);
  if (!cached?.log || cached.log.time_out) {
    return { gaps: cached?.gaps ?? [], newGap: null };
  }

  const existingGaps = Array.isArray(cached.gaps) ? cached.gaps : [];
  const prevHeartbeat = cached.lastHeartbeatAt ?? null;
  let newGap: TrackingGapEvent | null = null;
  let updatedGaps = existingGaps;

  if (prevHeartbeat && nowMs - prevHeartbeat >= GAP_THRESHOLD_MS) {
    const durationMinutes = Math.max(1, Math.round((nowMs - prevHeartbeat) / 60000));
    newGap = {
      id: `gap-${prevHeartbeat}-${nowMs}`,
      logId,
      startedAt: getLocalDateTimeString(new Date(prevHeartbeat)),
      resumedAt: getLocalDateTimeString(new Date(nowMs)),
      durationMinutes,
      reason: 'DEVICE_OFFLINE_OR_SHUTDOWN',
    };
    updatedGaps = [...existingGaps, newGap];
  }

  await saveCachedAttendance(userId, logDate, {
    ...cached,
    gaps: updatedGaps,
    lastHeartbeatAt: nowMs,
    updatedAt: nowMs,
  });

  return { gaps: updatedGaps, newGap };
}

/**
 * Global background task registered at app startup.
 * Runs even when the phone screen is locked or the app is in the background.
 */
if (Platform.OS !== 'web' && !TaskManager.isTaskDefined(BACKGROUND_GPS_TASK)) {
  TaskManager.defineTask(BACKGROUND_GPS_TASK, async ({ data, error }) => {
    if (error || !data) return;

    const { locations } = data as { locations?: Location.LocationObject[] };
    if (!Array.isArray(locations) || locations.length === 0) return;

    const meta = await loadActiveShiftMeta();
    if (!meta) return;

    const cached = await loadCachedAttendance(meta.userId, meta.logDate);
    if (!cached?.log || cached.log.time_out) {
      // Shift already ended — stop background service cleanly
      await clearActiveShiftMeta();
      await Location.stopLocationUpdatesAsync(BACKGROUND_GPS_TASK).catch(() => {});
      return;
    }

    const activeLogId = cached.log.log_id;
    // Update heartbeat and detect any prior shutdown/offline gap
    const { gaps: updatedGaps } = await recordHeartbeatAndDetectGap(
      meta.userId,
      meta.logDate,
      activeLogId
    );

    let lastLat = meta.lastLat;
    let lastLng = meta.lastLng;
    let lastTime = meta.lastTime;

    const newTrailPoints: MovementPoint[] = [];
    const batchPoints: {
      tempId: string;
      logId: number;
      latitude: number;
      longitude: number;
      capturedAt: string;
    }[] = [];

    for (const loc of locations) {
      // Reject Mock / Fake GPS locations in background tracking
      if (loc.mocked === true) {
        continue;
      }

      const { latitude, longitude, accuracy, speed } = loc.coords;
      if (Math.abs(latitude) < 0.0001 && Math.abs(longitude) < 0.0001) {
        continue;
      }
      const timestamp = loc.timestamp || Date.now();

      // 1. Reject low-accuracy indoor drift spikes
      if (accuracy !== null && accuracy > MAX_ACCEPTED_ACCURACY_METERS) {
        continue;
      }

      const elapsedMs = lastTime ? timestamp - lastTime : MIN_POINT_INTERVAL_MS + 1;
      if (elapsedMs < MIN_POINT_INTERVAL_MS) {
        continue;
      }

      const dist =
        lastLat !== null && lastLng !== null
          ? haversineMeters(lastLat, lastLng, latitude, longitude)
          : MIN_MOVEMENT_METERS + 1;

      const adaptiveThreshold = Math.max(
        MIN_MOVEMENT_METERS,
        Math.min((accuracy ?? MIN_MOVEMENT_METERS) * 0.7, 22)
      );
      if (dist < adaptiveThreshold) {
        continue;
      }

      const impliedSpeedMps =
        lastTime && elapsedMs > 0 ? dist / (elapsedMs / 1000) : 0;
      if (impliedSpeedMps > MAX_REALISTIC_SPEED_MPS) {
        continue;
      }

      const resolvedSpeedMps =
        typeof speed === 'number' && speed >= 0 ? speed : impliedSpeedMps;
      const speedKmh = Math.round(resolvedSpeedMps * 3.6 * 10) / 10;
      const mode = classifyMovementMode(speedKmh);

      const capturedAt = getLocalDateTimeString(new Date(timestamp));
      const tempId = `bg-${timestamp}-${Math.random().toString(36).slice(2, 6)}`;

      newTrailPoints.push({
        id: tempId,
        logId: activeLogId,
        kind: 'MOVE',
        latitude,
        longitude,
        accuracy: accuracy ?? null,
        speedKmh,
        mode,
        capturedAt,
        distanceFromPrevMeters: Math.round(lastLat !== null ? dist : 0),
        synced: false,
      });

      batchPoints.push({
        tempId,
        logId: activeLogId,
        latitude,
        longitude,
        capturedAt,
      });

      lastLat = latitude;
      lastLng = longitude;
      lastTime = timestamp;
    }

    if (batchPoints.length === 0) return;

    await saveActiveShiftMeta({
      ...meta,
      logId: activeLogId,
      lastLat,
      lastLng,
      lastTime,
    });

    await saveCachedAttendance(meta.userId, meta.logDate, {
      log: cached.log,
      trail: [...cached.trail, ...newTrailPoints],
      gaps: updatedGaps,
      lastHeartbeatAt: Date.now(),
      updatedAt: Date.now(),
    });

    await enqueueSyncItem({
      id: `bg-gps-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      type: 'GPS_BATCH',
      createdAt: Date.now(),
      payload: {
        userId: meta.userId,
        logDate: meta.logDate,
        points: batchPoints,
      },
    });

    // Opportunistically flush to server if online (silently stays queued if offline)
    await runOfflineSync().catch(() => {});
  });
}

export async function startBackgroundGpsService(meta: ActiveShiftMeta): Promise<boolean> {
  if (Platform.OS === 'web') return false;

  await saveActiveShiftMeta(meta);

  const fg = await Location.getForegroundPermissionsAsync();
  if (fg.status !== 'granted') {
    const reqFg = await Location.requestForegroundPermissionsAsync();
    if (reqFg.status !== 'granted') return false;
  }

  const bg = await Location.getBackgroundPermissionsAsync();
  if (bg.status !== 'granted') {
    const reqBg = await Location.requestBackgroundPermissionsAsync();
    if (reqBg.status !== 'granted') {
      // Foreground tracking will still work, even if user declined "Allow all the time"
      return false;
    }
  }

  const alreadyRunning = await Location.hasStartedLocationUpdatesAsync(BACKGROUND_GPS_TASK).catch(
    () => false
  );
  if (alreadyRunning) return true;

  await Location.startLocationUpdatesAsync(BACKGROUND_GPS_TASK, {
    accuracy: Location.Accuracy.BestForNavigation,
    distanceInterval: 8,
    timeInterval: 2500,
    deferredUpdatesInterval: 10000,
    deferredUpdatesDistance: 10,
    showsBackgroundLocationIndicator: true,
    pausesUpdatesAutomatically: false,
    foregroundService: {
      notificationTitle: 'VOS GPS Monitoring Active',
      notificationBody: 'Recording field movements while you are timed in.',
      notificationColor: '#0B1F3A',
    },
  });

  return true;
}

export async function stopBackgroundGpsService(): Promise<void> {
  if (Platform.OS === 'web') return;
  await clearActiveShiftMeta();
  const running = await Location.hasStartedLocationUpdatesAsync(BACKGROUND_GPS_TASK).catch(
    () => false
  );
  if (running) {
    await Location.stopLocationUpdatesAsync(BACKGROUND_GPS_TASK).catch(() => {});
  }
}
