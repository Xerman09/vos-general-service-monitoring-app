import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { AppState } from 'react-native';

import {
  recordHeartbeatAndDetectGap,
  startBackgroundGpsService,
  stopBackgroundGpsService,
} from '../tasks/backgroundLocationTask';

import {
  fetchAttendanceHistory,
  fetchTodayAttendance,
  punchAttendance,
  recordGpsMovementBatch,
  type GpsBatchPoint,
} from '../services/attendanceService';
import {
  isGpsEnabled,
  requireActiveGpsFix,
  startGpsWatcher,
  type WatchHandle,
} from '../services/locationService';
import {
  enqueueSyncItem,
  loadCachedAttendance,
  loadCachedAttendanceHistory,
  saveCachedAttendance,
  saveCachedAttendanceHistory,
} from '../services/offlineStore';
import {
  ATTENDANCE_SOURCE,
  classifyMovementMode,
  extractLatLng,
  getLocalDateString,
  getLocalDateTimeString,
  haversineMeters,
  type AttendanceGeotag,
  type AttendanceLog,
  type GpsCoordinate,
  type MovementMode,
  type MovementPoint,
  type TrackingGapEvent,
} from '../types/attendance';
import { useAuth } from './AuthContext';
import { useOffline } from './OfflineContext';

// Optimization tuning constants (Strava-style vehicle + walking support)
const MIN_MOVEMENT_METERS = 8;
const MAX_ACCEPTED_ACCURACY_METERS = 65; // Reliable inside cars/vans while rejecting indoor drift
const MAX_REALISTIC_SPEED_MPS = 55; // ~198 km/h cap
const MIN_POINT_INTERVAL_MS = 2000; // 2s cadence for smooth vehicle cornering
const BATCH_FLUSH_SIZE = 6;
const BATCH_FLUSH_INTERVAL_MS = 30000;
const HEARTBEAT_INTERVAL_MS = 2 * 60 * 1000; // 2-minute local heartbeat while timed in

interface QueuedPoint extends GpsBatchPoint {
  tempId: string;
}

interface AttendanceContextValue {
  todayLog: AttendanceLog | null;
  attendanceHistory: AttendanceLog[];
  isTimedIn: boolean;
  isCompletedToday: boolean;
  isLoading: boolean;
  isPunching: boolean;
  gpsActive: boolean;
  gpsWarning: string | null;
  gpsViolationLocked: boolean;
  isCheckingGps: boolean;
  actionError: string | null;
  currentCoords: GpsCoordinate | null;
  currentSpeedKmh: number;
  currentMode: MovementMode;
  maxSpeedKmh: number;
  vehicleDistanceMeters: number;
  walkingDistanceMeters: number;
  movementTrail: MovementPoint[];
  trackingGaps: TrackingGapEvent[];
  totalDistanceMeters: number;
  pendingSyncCount: number;
  refreshToday: () => Promise<void>;
  timeIn: () => Promise<boolean>;
  timeOut: () => Promise<boolean>;
  retryGps: () => Promise<void>;
}

const AttendanceContext = createContext<AttendanceContextValue | null>(null);

function buildTrailFromGeotags(geotags: AttendanceGeotag[]): MovementPoint[] {
  const points: MovementPoint[] = [];
  let prev: { latitude: number; longitude: number; timeMs: number } | null = null;

  geotags.forEach((tag, index) => {
    const coords = extractLatLng(tag);
    if (!coords) return;

    const timeMs = new Date(tag.captured_at.replace(' ', 'T')).getTime();
    const dist = prev
      ? haversineMeters(prev.latitude, prev.longitude, coords.latitude, coords.longitude)
      : 0;
    const elapsedSec =
      prev && !Number.isNaN(timeMs) && !Number.isNaN(prev.timeMs) && timeMs > prev.timeMs
        ? (timeMs - prev.timeMs) / 1000
        : 0;
    const speedKmh =
      elapsedSec > 0 ? Math.min(200, Math.round((dist / elapsedSec) * 3.6 * 10) / 10) : 0;
    const mode = classifyMovementMode(speedKmh);

    let kind: MovementPoint['kind'] = 'MOVE';
    if (tag.kind === 'TIME_OUT') {
      kind = 'TIME_OUT';
    } else if (index === 0) {
      kind = 'TIME_IN';
    }

    points.push({
      id: tag.geotag_id ? `geo-${tag.geotag_id}` : `geo-idx-${index}`,
      geotagId: tag.geotag_id,
      logId: tag.log_id,
      kind,
      latitude: coords.latitude,
      longitude: coords.longitude,
      accuracy: null,
      speedKmh,
      mode,
      capturedAt: tag.captured_at,
      distanceFromPrevMeters: Math.round(dist),
      synced: true,
    });

    prev = { ...coords, timeMs };
  });

  return points;
}

export function AttendanceProvider({ children }: { children: React.ReactNode }) {
  const { session } = useAuth();
  const { isOnline, isServerReachable, syncVersion, refreshPendingCount, triggerSync } = useOffline();

  const [todayLog, setTodayLog] = useState<AttendanceLog | null>(null);
  const [rawHistory, setRawHistory] = useState<AttendanceLog[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isPunching, setIsPunching] = useState(false);
  const [gpsActive, setGpsActive] = useState(false);
  const [gpsWarning, setGpsWarning] = useState<string | null>(null);
  const [isCheckingGps, setIsCheckingGps] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [currentCoords, setCurrentCoords] = useState<GpsCoordinate | null>(null);
  const [movementTrail, setMovementTrail] = useState<MovementPoint[]>([]);
  const [trackingGaps, setTrackingGaps] = useState<TrackingGapEvent[]>([]);
  const [pendingSyncCount, setPendingSyncCount] = useState(0);

  const watcherRef = useRef<WatchHandle | null>(null);
  const flushTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const pendingQueueRef = useRef<QueuedPoint[]>([]);
  const isFlushingRef = useRef(false);
  const lastTrackedRef = useRef<{ lat: number; lng: number; time: number } | null>(null);
  const gpsOffStartedAtRef = useRef<number | null>(null);
  const isOnlineRef = useRef(isOnline);

  useEffect(() => {
    isOnlineRef.current = isOnline && isServerReachable;
  }, [isOnline, isServerReachable]);

  const isTimedIn = Boolean(todayLog?.time_in && !todayLog?.time_out);
  const isCompletedToday = Boolean(todayLog?.time_in && todayLog?.time_out);
  const gpsViolationLocked = isTimedIn && Boolean(gpsWarning);

  const recordGpsRestoredIfNeeded = useCallback(
    (logId: number | undefined) => {
      if (!gpsOffStartedAtRef.current || !logId) return;
      const startedMs = gpsOffStartedAtRef.current;
      gpsOffStartedAtRef.current = null;
      const nowMs = Date.now();
      const durationMinutes = Math.max(1, Math.round((nowMs - startedMs) / 60000));
      const violation: TrackingGapEvent = {
        id: `gps-off-${startedMs}-${nowMs}`,
        logId,
        startedAt: getLocalDateTimeString(new Date(startedMs)),
        resumedAt: getLocalDateTimeString(new Date(nowMs)),
        durationMinutes,
        reason: 'GPS_DISABLED_DURING_SHIFT',
      };
      setTrackingGaps((prev) => [...prev, violation]);
    },
    []
  );

  // Persist local snapshot whenever todayLog, movementTrail, or trackingGaps changes
  useEffect(() => {
    if (!session) return;
    if (!todayLog && movementTrail.length === 0) return;
    const today = getLocalDateString();
    loadCachedAttendance(session.user.user_id, today).then((existing) => {
      saveCachedAttendance(session.user.user_id, today, {
        log: todayLog,
        trail: movementTrail,
        gaps: trackingGaps,
        lastHeartbeatAt: existing?.lastHeartbeatAt ?? (isTimedIn ? Date.now() : null),
        updatedAt: Date.now(),
      });
    });
  }, [session, todayLog, movementTrail, trackingGaps, isTimedIn]);

  const flushPendingQueue = useCallback(async () => {
    if (!session || isFlushingRef.current || pendingQueueRef.current.length === 0) {
      return;
    }

    isFlushingRef.current = true;
    const batch = [...pendingQueueRef.current];
    const today = getLocalDateString();

    try {
      // If offline OR the log_id is still a temporary negative offline ID, persist to durable queue
      const hasTempLogId = batch.some((b) => b.logId < 0);
      if (!isOnlineRef.current || hasTempLogId) {
        await enqueueSyncItem({
          id: `gps-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          type: 'GPS_BATCH',
          createdAt: Date.now(),
          payload: {
            userId: session.user.user_id,
            logDate: today,
            points: batch,
          },
        });
        pendingQueueRef.current = [];
        setPendingSyncCount(0);
        await refreshPendingCount();
        return;
      }

      const res = await recordGpsMovementBatch(
        batch.map(({ logId, latitude, longitude, capturedAt }) => ({
          logId,
          latitude,
          longitude,
          capturedAt,
        }))
      );

      if (res.ok) {
        const flushedIds = new Set(batch.map((b) => b.tempId));
        pendingQueueRef.current = pendingQueueRef.current.filter(
          (item) => !flushedIds.has(item.tempId)
        );
        setPendingSyncCount(pendingQueueRef.current.length);

        setMovementTrail((old) =>
          old.map((point) => {
            const batchIdx = batch.findIndex((b) => b.tempId === point.id);
            if (batchIdx === -1) return point;
            const saved = res.geotags[batchIdx];
            return {
              ...point,
              geotagId: saved?.geotag_id ?? point.geotagId,
              synced: true,
            };
          })
        );
      } else {
        // Persist failed batch to durable AsyncStorage queue so it survives app restarts
        await enqueueSyncItem({
          id: `gps-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          type: 'GPS_BATCH',
          createdAt: Date.now(),
          payload: {
            userId: session.user.user_id,
            logDate: today,
            points: batch,
          },
        });
        pendingQueueRef.current = [];
        setPendingSyncCount(0);
        await refreshPendingCount();
      }
    } finally {
      isFlushingRef.current = false;
    }
  }, [session, refreshPendingCount]);

  // Immediately flush any in-memory GPS buffer when VOS server becomes reachable again
  useEffect(() => {
    if (isOnline && isServerReachable && pendingQueueRef.current.length > 0) {
      flushPendingQueue();
    }
  }, [isOnline, isServerReachable, flushPendingQueue]);

  const stopTracking = useCallback(() => {
    if (watcherRef.current) {
      watcherRef.current.stop();
      watcherRef.current = null;
    }
    if (flushTimerRef.current) {
      clearInterval(flushTimerRef.current);
      flushTimerRef.current = null;
    }
    setGpsActive(false);
  }, []);

  const refreshToday = useCallback(async () => {
    if (!session) {
      setTodayLog(null);
      setRawHistory([]);
      setMovementTrail([]);
      setTrackingGaps([]);
      return;
    }

    const today = getLocalDateString();

    // 1. Offline-first: immediately hydrate from local cache
    const [cached, cachedHistory] = await Promise.all([
      loadCachedAttendance(session.user.user_id, today),
      loadCachedAttendanceHistory(session.user.user_id),
    ]);
    if (cachedHistory.length > 0) {
      setRawHistory(cachedHistory);
    }
    if (cached) {
      setTodayLog(cached.log);
      setMovementTrail(cached.trail);
      setTrackingGaps(Array.isArray(cached.gaps) ? cached.gaps : []);
      if (cached.log?.time_in && !cached.log?.time_out) {
        const { gaps } = await recordHeartbeatAndDetectGap(
          session.user.user_id,
          today,
          cached.log.log_id
        );
        setTrackingGaps(gaps);
      }
      const last = cached.trail[cached.trail.length - 1];
      if (last) {
        lastTrackedRef.current = {
          lat: last.latitude,
          lng: last.longitude,
          time: Date.now(),
        };
      }
    }

    if (!isOnlineRef.current) {
      return;
    }

    // 2. Refresh from server when online (preserving any unsynced local points)
    setIsLoading(true);
    setActionError(null);
    try {
      const [res, histRes] = await Promise.all([
        fetchTodayAttendance(session.user.user_id, today),
        fetchAttendanceHistory(session.user.user_id, 30),
      ]);
      if (histRes.ok) {
        setRawHistory(histRes.items);
        await saveCachedAttendanceHistory(session.user.user_id, histRes.items);
      }
      if (res.ok) {
        if (res.log) {
          setTodayLog(res.log);
          const remoteTrail = buildTrailFromGeotags(res.geotags);
          const unsyncedLocal = (cached?.trail ?? []).filter((p) => !p.synced);
          const mergedTrail = [...remoteTrail, ...unsyncedLocal];
          setMovementTrail(mergedTrail);
          const last = mergedTrail[mergedTrail.length - 1];
          if (last) {
            lastTrackedRef.current = {
              lat: last.latitude,
              lng: last.longitude,
              time: Date.now(),
            };
          }
        } else if (!cached?.log) {
          setTodayLog(null);
          setMovementTrail([]);
        }
      }
    } finally {
      setIsLoading(false);
    }
  }, [session]);

  useEffect(() => {
    if (!session) {
      stopTracking();
      stopBackgroundGpsService();
      pendingQueueRef.current = [];
      setPendingSyncCount(0);
      setTodayLog(null);
      setRawHistory([]);
      setMovementTrail([]);
      setTrackingGaps([]);
      setCurrentCoords(null);
      setGpsWarning(null);
      setActionError(null);
      return;
    }
    refreshToday();
  }, [session, syncVersion, refreshToday, stopTracking]);

  // Reload trail & check for shutdown/offline gaps when returning from locked screen / reboot
  useEffect(() => {
    if (!session || !isTimedIn || !todayLog) return;
    const today = todayLog.log_date || getLocalDateString();

    const runHeartbeat = async () => {
      const { gaps } = await recordHeartbeatAndDetectGap(
        session.user.user_id,
        today,
        todayLog.log_id
      );
      setTrackingGaps(gaps);
    };

    // Periodic 2-minute heartbeat while app is open & timed in
    const hbTimer = setInterval(runHeartbeat, HEARTBEAT_INTERVAL_MS);

    const sub = AppState.addEventListener('change', async (nextState) => {
      if (nextState === 'active') {
        await runHeartbeat();
        const cached = await loadCachedAttendance(session.user.user_id, today);
        if (cached) {
          if (cached.trail.length > 0) {
            setMovementTrail(cached.trail);
            const last = cached.trail[cached.trail.length - 1];
            if (last) {
              lastTrackedRef.current = {
                lat: last.latitude,
                lng: last.longitude,
                time: Date.now(),
              };
            }
          }
          if (Array.isArray(cached.gaps)) {
            setTrackingGaps(cached.gaps);
          }
        }
        refreshPendingCount();
      }
    });
    return () => {
      clearInterval(hbTimer);
      sub.remove();
    };
  }, [session, isTimedIn, todayLog, refreshPendingCount]);

  const startTrackingForLog = useCallback(
    async (logId: number) => {
      stopTracking();
      setGpsWarning(null);

      flushTimerRef.current = setInterval(() => {
        flushPendingQueue();
      }, BATCH_FLUSH_INTERVAL_MS);

      const handle = await startGpsWatcher(
        (coords) => {
          setCurrentCoords(coords);
          setGpsActive(true);
          setGpsWarning(null);
          recordGpsRestoredIfNeeded(logId);

          if (coords.accuracy !== null && coords.accuracy > MAX_ACCEPTED_ACCURACY_METERS) {
            return;
          }

          const prev = lastTrackedRef.current;
          const now = Date.now();
          const elapsedMs = prev ? now - prev.time : MIN_POINT_INTERVAL_MS + 1;
          if (elapsedMs < MIN_POINT_INTERVAL_MS) {
            return;
          }

          const dist = prev
            ? haversineMeters(prev.lat, prev.lng, coords.latitude, coords.longitude)
            : MIN_MOVEMENT_METERS + 1;

          const adaptiveThreshold = Math.max(
            MIN_MOVEMENT_METERS,
            Math.min((coords.accuracy ?? MIN_MOVEMENT_METERS) * 0.7, 22)
          );
          if (dist < adaptiveThreshold) {
            return;
          }

          const impliedSpeedMps =
            prev && elapsedMs > 0 ? dist / (elapsedMs / 1000) : 0;
          if (impliedSpeedMps > MAX_REALISTIC_SPEED_MPS) {
            return;
          }

          const resolvedSpeedMps =
            typeof coords.speed === 'number' && coords.speed >= 0
              ? coords.speed
              : impliedSpeedMps;
          const speedKmh = Math.round(resolvedSpeedMps * 3.6 * 10) / 10;
          const mode = classifyMovementMode(speedKmh);

          lastTrackedRef.current = {
            lat: coords.latitude,
            lng: coords.longitude,
            time: now,
          };

          const capturedAt = getLocalDateTimeString(new Date(coords.timestamp));
          const tempId = `move-${now}`;

          setMovementTrail((old) => [
            ...old,
            {
              id: tempId,
              logId,
              kind: 'MOVE',
              latitude: coords.latitude,
              longitude: coords.longitude,
              accuracy: coords.accuracy,
              speedKmh,
              mode,
              capturedAt,
              distanceFromPrevMeters: Math.round(prev ? dist : 0),
              synced: false,
            },
          ]);

          pendingQueueRef.current.push({
            tempId,
            logId,
            latitude: coords.latitude,
            longitude: coords.longitude,
            capturedAt,
          });
          setPendingSyncCount(pendingQueueRef.current.length);

          if (pendingQueueRef.current.length >= BATCH_FLUSH_SIZE) {
            flushPendingQueue();
          }
        },
        (_reason, message) => {
          setGpsActive(false);
          if (!gpsOffStartedAtRef.current) {
            gpsOffStartedAtRef.current = Date.now();
          }
          setGpsWarning(message);
        }
      );

      if (handle) {
        watcherRef.current = handle;
        setGpsActive(true);
      }
    },
    [stopTracking, flushPendingQueue, recordGpsRestoredIfNeeded]
  );

  useEffect(() => {
    if (isTimedIn && todayLog?.log_id && session) {
      startTrackingForLog(todayLog.log_id);
      startBackgroundGpsService({
        userId: session.user.user_id,
        logId: todayLog.log_id,
        logDate: todayLog.log_date || getLocalDateString(),
        lastLat: lastTrackedRef.current?.lat ?? null,
        lastLng: lastTrackedRef.current?.lng ?? null,
        lastTime: lastTrackedRef.current?.time ?? null,
      }).catch(() => {});
    } else {
      stopTracking();
      stopBackgroundGpsService();
    }
    return () => {
      stopTracking();
    };
  }, [isTimedIn, todayLog?.log_id, todayLog?.log_date, session, startTrackingForLog, stopTracking]);

  const timeIn = useCallback(async (): Promise<boolean> => {
    if (!session || isPunching) return false;
    setActionError(null);
    setGpsWarning(null);
    setIsPunching(true);

    try {
      const gpsCheck = await requireActiveGpsFix();
      if (!gpsCheck.ok) {
        setGpsWarning(gpsCheck.message);
        return false;
      }

      setCurrentCoords(gpsCheck.coords);
      // Use verified GPS satellite timestamp so phone clock manipulation cannot falsify Time In
      const gpsDate = new Date(gpsCheck.coords.timestamp || Date.now());
      const logDate = getLocalDateString(gpsDate);
      const timestamp = getLocalDateTimeString(gpsDate);
      const departmentId = session.user.user_department ?? 1;

      // Try online sync first if online
      if (isOnlineRef.current) {
        const res = await punchAttendance({
          action: 'TIME_IN',
          userId: session.user.user_id,
          departmentId,
          logDate,
          timestamp,
          latitude: gpsCheck.coords.latitude,
          longitude: gpsCheck.coords.longitude,
        });

        if (res.ok) {
          setTodayLog(res.log);
          lastTrackedRef.current = {
            lat: gpsCheck.coords.latitude,
            lng: gpsCheck.coords.longitude,
            time: Date.now(),
          };
          setMovementTrail((old) => [
            ...old,
            {
              id: res.geotag?.geotag_id ? `geo-${res.geotag.geotag_id}` : `timein-${Date.now()}`,
              geotagId: res.geotag?.geotag_id,
              logId: res.log.log_id,
              kind: 'TIME_IN',
              latitude: gpsCheck.coords.latitude,
              longitude: gpsCheck.coords.longitude,
              accuracy: gpsCheck.coords.accuracy,
              capturedAt: timestamp,
              distanceFromPrevMeters: 0,
              synced: Boolean(res.geotag),
            },
          ]);
          return true;
        }
      }

      // Offline-first fallback: create local shift immediately & enqueue for auto-sync
      const tempLogId = -Date.now();
      const offlineLog: AttendanceLog = {
        log_id: tempLogId,
        user_id: session.user.user_id,
        department_id: departmentId,
        log_date: logDate,
        time_in: timestamp,
        lunch_start: null,
        lunch_end: null,
        break_start: null,
        break_end: null,
        time_out: null,
        image_time_in: null,
        image_time_out: null,
        status: 'On Time',
        approve_status: 'pending',
        source: ATTENDANCE_SOURCE,
      };

      await enqueueSyncItem({
        id: `punch-in-${Date.now()}`,
        type: 'PUNCH',
        createdAt: Date.now(),
        payload: {
          action: 'TIME_IN',
          userId: session.user.user_id,
          departmentId,
          logDate,
          timestamp,
          latitude: gpsCheck.coords.latitude,
          longitude: gpsCheck.coords.longitude,
          tempLogId,
        },
      });
      await refreshPendingCount();

      setTodayLog(offlineLog);
      lastTrackedRef.current = {
        lat: gpsCheck.coords.latitude,
        lng: gpsCheck.coords.longitude,
        time: Date.now(),
      };
      setMovementTrail((old) => [
        ...old,
        {
          id: `timein-local-${Date.now()}`,
          logId: tempLogId,
          kind: 'TIME_IN',
          latitude: gpsCheck.coords.latitude,
          longitude: gpsCheck.coords.longitude,
          accuracy: gpsCheck.coords.accuracy,
          capturedAt: timestamp,
          distanceFromPrevMeters: 0,
          synced: false,
        },
      ]);

      return true;
    } finally {
      setIsPunching(false);
    }
  }, [session, isPunching, refreshPendingCount]);

  const timeOut = useCallback(async (): Promise<boolean> => {
    if (!session || !todayLog || isPunching) return false;
    setActionError(null);
    setIsPunching(true);

    try {
      await flushPendingQueue();

      const gpsCheck = await requireActiveGpsFix();
      const coords = gpsCheck.ok ? gpsCheck.coords : currentCoords;

      if (!coords) {
        setGpsWarning(
          !gpsCheck.ok
            ? gpsCheck.message
            : 'GPS location is required to record your Time Out.'
        );
        return false;
      }

      const gpsDate = new Date(coords.timestamp || Date.now());
      const logDate = getLocalDateString(gpsDate);
      const timestamp = getLocalDateTimeString(gpsDate);
      const departmentId = session.user.user_department ?? 1;
      const prev = lastTrackedRef.current;
      const dist = prev
        ? haversineMeters(prev.lat, prev.lng, coords.latitude, coords.longitude)
        : 0;

      // Try online sync directly if online and we already have a real server log_id
      if (isOnlineRef.current && todayLog.log_id > 0) {
        const res = await punchAttendance({
          action: 'TIME_OUT',
          userId: session.user.user_id,
          departmentId,
          logDate,
          timestamp,
          latitude: coords.latitude,
          longitude: coords.longitude,
          logId: todayLog.log_id,
        });

        if (res.ok) {
          stopTracking();
          await stopBackgroundGpsService();
          setTodayLog(res.log);
          setGpsWarning(null);
          setMovementTrail((old) => [
            ...old,
            {
              id: res.geotag?.geotag_id ? `geo-${res.geotag.geotag_id}` : `timeout-${Date.now()}`,
              geotagId: res.geotag?.geotag_id,
              logId: res.log.log_id,
              kind: 'TIME_OUT',
              latitude: coords.latitude,
              longitude: coords.longitude,
              accuracy: coords.accuracy,
              capturedAt: timestamp,
              distanceFromPrevMeters: Math.round(dist),
              synced: Boolean(res.geotag),
            },
          ]);
          return true;
        }
      }

      // Offline-first fallback: close shift locally & enqueue TIME_OUT for auto-sync
      await enqueueSyncItem({
        id: `punch-out-${Date.now()}`,
        type: 'PUNCH',
        createdAt: Date.now(),
        payload: {
          action: 'TIME_OUT',
          userId: session.user.user_id,
          departmentId,
          logDate,
          timestamp,
          latitude: coords.latitude,
          longitude: coords.longitude,
          tempLogId: todayLog.log_id,
        },
      });
      await refreshPendingCount();

      stopTracking();
      await stopBackgroundGpsService();
      setTodayLog({ ...todayLog, time_out: timestamp });
      setGpsWarning(null);
      setMovementTrail((old) => [
        ...old,
        {
          id: `timeout-local-${Date.now()}`,
          logId: todayLog.log_id,
          kind: 'TIME_OUT',
          latitude: coords.latitude,
          longitude: coords.longitude,
          accuracy: coords.accuracy,
          capturedAt: timestamp,
          distanceFromPrevMeters: Math.round(dist),
          synced: false,
        },
      ]);

      if (isOnlineRef.current) {
        triggerSync();
      }

      return true;
    } finally {
      setIsPunching(false);
    }
  }, [
    session,
    todayLog,
    isPunching,
    currentCoords,
    stopTracking,
    flushPendingQueue,
    refreshPendingCount,
    triggerSync,
  ]);

  const retryGps = useCallback(async () => {
    setIsCheckingGps(true);
    try {
      const check = await requireActiveGpsFix();
      if (!check.ok) {
        if (isTimedIn && !gpsOffStartedAtRef.current) {
          gpsOffStartedAtRef.current = Date.now();
        }
        setGpsActive(false);
        setGpsWarning(check.message);
        return;
      }
      setGpsWarning(null);
      setCurrentCoords(check.coords);
      recordGpsRestoredIfNeeded(todayLog?.log_id);
      if (isTimedIn && todayLog?.log_id) {
        await startTrackingForLog(todayLog.log_id);
      }
    } finally {
      setIsCheckingGps(false);
    }
  }, [isTimedIn, todayLog?.log_id, startTrackingForLog, recordGpsRestoredIfNeeded]);

  // Enforce GPS immediately when returning to the app while timed in, and auto-unlock once re-enabled
  useEffect(() => {
    if (!isTimedIn) {
      gpsOffStartedAtRef.current = null;
      return;
    }

    const checkGpsNow = async () => {
      const enabled = await isGpsEnabled();
      if (!enabled) {
        setGpsActive(false);
        if (!gpsOffStartedAtRef.current) {
          gpsOffStartedAtRef.current = Date.now();
        }
        setGpsWarning(
          'Location Services are turned OFF. Turn GPS back ON to continue your shift.'
        );
      } else if (gpsWarning) {
        await retryGps();
      }
    };

    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        checkGpsNow();
      }
    });

    const lockPoll = gpsWarning ? setInterval(checkGpsNow, 2500) : null;

    return () => {
      sub.remove();
      if (lockPoll) clearInterval(lockPoll);
    };
  }, [isTimedIn, gpsWarning, retryGps]);

  const { totalDistanceMeters, vehicleDistanceMeters, walkingDistanceMeters, maxSpeedKmh } =
    useMemo(() => {
      let total = 0;
      let vehicle = 0;
      let walking = 0;
      let maxSpd = 0;

      for (const p of movementTrail) {
        total += p.distanceFromPrevMeters;
        const spd = p.speedKmh ?? 0;
        if (spd > maxSpd) maxSpd = spd;
        if (p.mode === 'VEHICLE') {
          vehicle += p.distanceFromPrevMeters;
        } else {
          walking += p.distanceFromPrevMeters;
        }
      }

      return {
        totalDistanceMeters: total,
        vehicleDistanceMeters: vehicle,
        walkingDistanceMeters: walking,
        maxSpeedKmh: Math.round(maxSpd * 10) / 10,
      };
    }, [movementTrail]);

  const currentSpeedKmh = useMemo(() => {
    if (!isTimedIn) return 0;
    if (currentCoords && typeof currentCoords.speed === 'number' && currentCoords.speed >= 0) {
      return Math.round(currentCoords.speed * 3.6 * 10) / 10;
    }
    const latest = movementTrail[movementTrail.length - 1];
    return latest?.speedKmh ?? 0;
  }, [isTimedIn, currentCoords, movementTrail]);

  const currentMode = useMemo<MovementMode>(() => {
    if (!isTimedIn) return 'STATIONARY';
    return classifyMovementMode(currentSpeedKmh);
  }, [isTimedIn, currentSpeedKmh]);

  // Merge today's live/offline log cleanly at the top of attendanceHistory
  const attendanceHistory = useMemo(() => {
    if (!todayLog) return rawHistory;
    const filtered = rawHistory.filter((item) => item.log_date !== todayLog.log_date);
    return [todayLog, ...filtered].sort((a, b) => b.log_date.localeCompare(a.log_date));
  }, [todayLog, rawHistory]);

  const value = useMemo(
    () => ({
      todayLog,
      attendanceHistory,
      isTimedIn,
      isCompletedToday,
      isLoading,
      isPunching,
      gpsActive,
      gpsWarning,
      gpsViolationLocked,
      isCheckingGps,
      actionError,
      currentCoords,
      currentSpeedKmh,
      currentMode,
      maxSpeedKmh,
      vehicleDistanceMeters,
      walkingDistanceMeters,
      movementTrail,
      trackingGaps,
      totalDistanceMeters,
      pendingSyncCount,
      refreshToday,
      timeIn,
      timeOut,
      retryGps,
    }),
    [
      todayLog,
      attendanceHistory,
      isTimedIn,
      isCompletedToday,
      isLoading,
      isPunching,
      gpsActive,
      gpsWarning,
      gpsViolationLocked,
      isCheckingGps,
      actionError,
      currentCoords,
      currentSpeedKmh,
      currentMode,
      maxSpeedKmh,
      vehicleDistanceMeters,
      walkingDistanceMeters,
      movementTrail,
      trackingGaps,
      totalDistanceMeters,
      pendingSyncCount,
      refreshToday,
      timeIn,
      timeOut,
      retryGps,
    ]
  );

  return <AttendanceContext.Provider value={value}>{children}</AttendanceContext.Provider>;
}

export function useAttendance(): AttendanceContextValue {
  const ctx = useContext(AttendanceContext);
  if (!ctx) {
    throw new Error('useAttendance must be used inside AttendanceProvider');
  }
  return ctx;
}
