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
  recordGpsMovement,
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

const MIN_MOVEMENT_METERS = 5;
const MIN_SYNC_INTERVAL_MS = 10000;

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

  const watcherRef = useRef<WatchHandle | null>(null);
  const lastTrackedRef = useRef<{ lat: number; lng: number; time: number } | null>(null);
  const activeLogIdRef = useRef<number | null>(null);

  const isTimedIn = Boolean(todayLog?.time_in && !todayLog?.time_out);
  const isCompletedToday = Boolean(todayLog?.time_in && todayLog?.time_out);

  const stopTracking = useCallback(() => {
    if (watcherRef.current) {
      watcherRef.current.stop();
      watcherRef.current = null;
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

  // Load today's attendance whenever the user signs in / changes
  useEffect(() => {
    if (!session) {
      stopTracking();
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
      activeLogIdRef.current = logId;
      setGpsWarning(null);

      const handle = await startGpsWatcher(
        async (coords) => {
          setCurrentCoords(coords);
          setGpsActive(true);
          setGpsWarning(null);

          const prev = lastTrackedRef.current;
          const now = Date.now();
          const dist = prev
            ? haversineMeters(prev.lat, prev.lng, coords.latitude, coords.longitude)
            : MIN_MOVEMENT_METERS + 1;
          const elapsed = prev ? now - prev.time : MIN_SYNC_INTERVAL_MS + 1;

          // Record every movement >= 5 meters (or after interval if moved)
          if (dist >= MIN_MOVEMENT_METERS && elapsed >= 4000) {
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

            const syncRes = await recordGpsMovement({
              logId,
              latitude: coords.latitude,
              longitude: coords.longitude,
              capturedAt,
            });

            if (syncRes.ok) {
              setMovementTrail((old) =>
                old.map((p) =>
                  p.id === tempId
                    ? { ...p, geotagId: syncRes.geotag.geotag_id, synced: true }
                    : p
                )
              );
            }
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
    [stopTracking]
  );

  // Automatically enforce always-on GPS tracking whenever timed in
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
      // Mandatory GPS check before Time In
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
      const gpsCheck = await requireActiveGpsFix();
      const coords = gpsCheck.ok
        ? gpsCheck.coords
        : currentCoords;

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
  }, [session, todayLog, isPunching, currentCoords, stopTracking]);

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
