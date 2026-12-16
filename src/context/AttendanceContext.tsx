import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import {
  fetchTodayAttendance,
  punchAttendance,
  recordGpsMovementBatch,
  type GpsBatchPoint,
} from '../services/attendanceService';
import {
  requireActiveGpsFix,
  startGpsWatcher,
  type WatchHandle,
} from '../services/locationService';
import {
  extractLatLng,
  getLocalDateString,
  getLocalDateTimeString,
  haversineMeters,
  type AttendanceGeotag,
  type AttendanceLog,
  type GpsCoordinate,
  type MovementPoint,
} from '../types/attendance';
import { useAuth } from './AuthContext';

// Optimization tuning constants
const MIN_MOVEMENT_METERS = 10;
const MAX_ACCEPTED_ACCURACY_METERS = 35; // Reject indoor Wi-Fi/cell drift spikes
const MAX_REALISTIC_SPEED_MPS = 55; // ~200 km/h cap to discard GPS teleport glitches
const MIN_POINT_INTERVAL_MS = 5000;
const BATCH_FLUSH_SIZE = 5;
const BATCH_FLUSH_INTERVAL_MS = 30000; // Flush queued points every 30s

interface QueuedPoint extends GpsBatchPoint {
  tempId: string;
}

interface AttendanceContextValue {
  todayLog: AttendanceLog | null;
  isTimedIn: boolean;
  isCompletedToday: boolean;
  isLoading: boolean;
  isPunching: boolean;
  gpsActive: boolean;
  gpsWarning: string | null;
  actionError: string | null;
  currentCoords: GpsCoordinate | null;
  movementTrail: MovementPoint[];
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
  let prev: { latitude: number; longitude: number } | null = null;

  geotags.forEach((tag, index) => {
    const coords = extractLatLng(tag);
    if (!coords) return;

    const dist = prev
      ? haversineMeters(prev.latitude, prev.longitude, coords.latitude, coords.longitude)
      : 0;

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
      capturedAt: tag.captured_at,
      distanceFromPrevMeters: Math.round(dist),
      synced: true,
    });

    prev = coords;
  });

  return points;
}

export function AttendanceProvider({ children }: { children: React.ReactNode }) {
  const { session } = useAuth();

  const [todayLog, setTodayLog] = useState<AttendanceLog | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isPunching, setIsPunching] = useState(false);
  const [gpsActive, setGpsActive] = useState(false);
  const [gpsWarning, setGpsWarning] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [currentCoords, setCurrentCoords] = useState<GpsCoordinate | null>(null);
  const [movementTrail, setMovementTrail] = useState<MovementPoint[]>([]);
  const [pendingSyncCount, setPendingSyncCount] = useState(0);

  const watcherRef = useRef<WatchHandle | null>(null);
  const flushTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const pendingQueueRef = useRef<QueuedPoint[]>([]);
  const isFlushingRef = useRef(false);
  const lastTrackedRef = useRef<{ lat: number; lng: number; time: number } | null>(null);

  const isTimedIn = Boolean(todayLog?.time_in && !todayLog?.time_out);
  const isCompletedToday = Boolean(todayLog?.time_in && todayLog?.time_out);

  const flushPendingQueue = useCallback(async () => {
    if (isFlushingRef.current || pendingQueueRef.current.length === 0) {
      return;
    }

    isFlushingRef.current = true;
    const batch = [...pendingQueueRef.current];

    try {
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
      }
    } finally {
      isFlushingRef.current = false;
    }
  }, []);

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
      setMovementTrail([]);
      return;
    }

    setIsLoading(true);
    setActionError(null);
    try {
      const today = getLocalDateString();
      const res = await fetchTodayAttendance(session.user.user_id, today);
      if (res.ok) {
        setTodayLog(res.log);
        const trail = buildTrailFromGeotags(res.geotags);
        setMovementTrail(trail);
        const last = trail[trail.length - 1];
        if (last) {
          lastTrackedRef.current = {
            lat: last.latitude,
            lng: last.longitude,
            time: Date.now(),
          };
        }
      } else {
        setActionError(res.message);
      }
    } finally {
      setIsLoading(false);
    }
  }, [session]);

  useEffect(() => {
    if (!session) {
      stopTracking();
      pendingQueueRef.current = [];
      setPendingSyncCount(0);
      setTodayLog(null);
      setMovementTrail([]);
      setCurrentCoords(null);
      setGpsWarning(null);
      setActionError(null);
      return;
    }
    refreshToday();
  }, [session, refreshToday, stopTracking]);

  const startTrackingForLog = useCallback(
    async (logId: number) => {
      stopTracking();
      setGpsWarning(null);

      // Periodic 30-second batch flush (also retries any offline-queued points)
      flushTimerRef.current = setInterval(() => {
        flushPendingQueue();
      }, BATCH_FLUSH_INTERVAL_MS);

      const handle = await startGpsWatcher(
        (coords) => {
          setCurrentCoords(coords);
          setGpsActive(true);
          setGpsWarning(null);

          // 1. Reject noisy low-accuracy readings (indoor Wi-Fi / cell tower bounce)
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

          // 2. Adaptive movement threshold (scales with GPS accuracy to prevent stationary drift)
          const adaptiveThreshold = Math.max(
            MIN_MOVEMENT_METERS,
            Math.min((coords.accuracy ?? MIN_MOVEMENT_METERS) * 0.75, 25)
          );
          if (dist < adaptiveThreshold) {
            return;
          }

          // 3. Reject impossible GPS teleport spikes
          if (prev && elapsedMs > 0) {
            const impliedSpeedMps = dist / (elapsedMs / 1000);
            if (impliedSpeedMps > MAX_REALISTIC_SPEED_MPS) {
              return;
            }
          }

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

          // 4. Flush immediately once batch size threshold is reached
          if (pendingQueueRef.current.length >= BATCH_FLUSH_SIZE) {
            flushPendingQueue();
          }
        },
        (_reason, message) => {
          setGpsActive(false);
          setGpsWarning(message);
        }
      );

      if (handle) {
        watcherRef.current = handle;
        setGpsActive(true);
      }
    },
    [stopTracking, flushPendingQueue]
  );

  useEffect(() => {
    if (isTimedIn && todayLog?.log_id) {
      startTrackingForLog(todayLog.log_id);
    } else {
      stopTracking();
    }
    return () => {
      stopTracking();
    };
  }, [isTimedIn, todayLog?.log_id, startTrackingForLog, stopTracking]);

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
      const now = new Date();
      const logDate = getLocalDateString(now);
      const timestamp = getLocalDateTimeString(now);

      const res = await punchAttendance({
        action: 'TIME_IN',
        userId: session.user.user_id,
        departmentId: session.user.user_department ?? 1,
        logDate,
        timestamp,
        latitude: gpsCheck.coords.latitude,
        longitude: gpsCheck.coords.longitude,
      });

      if (!res.ok) {
        setActionError(res.message);
        return false;
      }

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
    } finally {
      setIsPunching(false);
    }
  }, [session, isPunching]);

  const timeOut = useCallback(async (): Promise<boolean> => {
    if (!session || !todayLog || isPunching) return false;
    setActionError(null);
    setIsPunching(true);

    try {
      // Flush any buffered GPS movement points before closing the shift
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

      const now = new Date();
      const logDate = getLocalDateString(now);
      const timestamp = getLocalDateTimeString(now);

      const res = await punchAttendance({
        action: 'TIME_OUT',
        userId: session.user.user_id,
        departmentId: session.user.user_department ?? 1,
        logDate,
        timestamp,
        latitude: coords.latitude,
        longitude: coords.longitude,
        logId: todayLog.log_id,
      });

      if (!res.ok) {
        setActionError(res.message);
        return false;
      }

      stopTracking();
      setTodayLog(res.log);
      setGpsWarning(null);

      const prev = lastTrackedRef.current;
      const dist = prev
        ? haversineMeters(prev.lat, prev.lng, coords.latitude, coords.longitude)
        : 0;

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
    } finally {
      setIsPunching(false);
    }
  }, [session, todayLog, isPunching, currentCoords, stopTracking, flushPendingQueue]);

  const retryGps = useCallback(async () => {
    setGpsWarning(null);
    const check = await requireActiveGpsFix();
    if (!check.ok) {
      setGpsWarning(check.message);
      return;
    }
    setCurrentCoords(check.coords);
    if (isTimedIn && todayLog?.log_id) {
      await startTrackingForLog(todayLog.log_id);
    }
  }, [isTimedIn, todayLog?.log_id, startTrackingForLog]);

  const totalDistanceMeters = useMemo(
    () => movementTrail.reduce((sum, p) => sum + p.distanceFromPrevMeters, 0),
    [movementTrail]
  );

  const value = useMemo(
    () => ({
      todayLog,
      isTimedIn,
      isCompletedToday,
      isLoading,
      isPunching,
      gpsActive,
      gpsWarning,
      actionError,
      currentCoords,
      movementTrail,
      totalDistanceMeters,
      pendingSyncCount,
      refreshToday,
      timeIn,
      timeOut,
      retryGps,
    }),
    [
      todayLog,
      isTimedIn,
      isCompletedToday,
      isLoading,
      isPunching,
      gpsActive,
      gpsWarning,
      actionError,
      currentCoords,
      movementTrail,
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
