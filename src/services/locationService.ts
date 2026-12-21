import { Platform } from 'react-native';
import * as Location from 'expo-location';

import type { GpsCoordinate } from '../types/attendance';

const MAX_CLOCK_SKEW_MS = 2 * 60 * 1000; // 2 minutes max skew between phone clock & GPS satellite time

export type GpsErrorReason =
  | 'SERVICES_DISABLED'
  | 'PERMISSION_DENIED'
  | 'MOCK_LOCATION'
  | 'CLOCK_TAMPERED'
  | 'UNAVAILABLE';

export type GpsCheckResult =
  | { ok: true; coords: GpsCoordinate }
  | { ok: false; reason: GpsErrorReason; message: string };

function isNullIsland(lat: number, lng: number): boolean {
  return Math.abs(lat) < 0.0001 && Math.abs(lng) < 0.0001;
}

function validatePositionIntegrity(
  position: {
    coords: { latitude: number; longitude: number; accuracy: number | null; speed: number | null };
    timestamp: number;
    mocked?: boolean;
  }
): GpsCheckResult {
  if (position.mocked === true) {
    return {
      ok: false,
      reason: 'MOCK_LOCATION',
      message:
        'Fake / Mock GPS detected. Disable Mock Location apps in Developer Options to record attendance.',
    };
  }

  const { latitude, longitude, accuracy, speed } = position.coords;
  if (
    !Number.isFinite(latitude) ||
    !Number.isFinite(longitude) ||
    isNullIsland(latitude, longitude)
  ) {
    return {
      ok: false,
      reason: 'UNAVAILABLE',
      message: 'Invalid GPS coordinates received. Wait for a real satellite fix and try again.',
    };
  }

  // On native mobile, compare hardware GPS timestamp against device system clock to catch clock tampering
  if (Platform.OS !== 'web' && position.timestamp > 0) {
    const skewMs = Math.abs(Date.now() - position.timestamp);
    if (skewMs > MAX_CLOCK_SKEW_MS) {
      return {
        ok: false,
        reason: 'CLOCK_TAMPERED',
        message:
          'Device clock does not match GPS satellite time. Enable "Automatic date & time" in phone settings.',
      };
    }
  }

  return {
    ok: true,
    coords: {
      latitude,
      longitude,
      accuracy: accuracy ?? null,
      speed: speed ?? null,
      timestamp: position.timestamp || Date.now(),
    },
  };
}

/**
 * Verifies that GPS is enabled, permission is granted, location is NOT mocked,
 * and device clock matches GPS satellite time.
 */
export async function requireActiveGpsFix(): Promise<GpsCheckResult> {
  if (Platform.OS === 'web') {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      return {
        ok: false,
        reason: 'UNAVAILABLE',
        message: 'GPS / Geolocation is not supported in this browser.',
      };
    }

    return new Promise((resolve) => {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          resolve(
            validatePositionIntegrity({
              coords: {
                latitude: pos.coords.latitude,
                longitude: pos.coords.longitude,
                accuracy: pos.coords.accuracy ?? null,
                speed: pos.coords.speed ?? null,
              },
              timestamp: pos.timestamp || Date.now(),
              mocked: false,
            })
          );
        },
        (err) => {
          if (err.code === err.PERMISSION_DENIED) {
            resolve({
              ok: false,
              reason: 'PERMISSION_DENIED',
              message:
                'Location permission is required. Allow GPS access in your browser/device settings to Time In.',
            });
          } else {
            resolve({
              ok: false,
              reason: 'SERVICES_DISABLED',
              message:
                'Unable to acquire GPS signal. Ensure device location services are turned ON.',
            });
          }
        },
        { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 }
      );
    });
  }

  // Native iOS / Android
  const servicesEnabled = await Location.hasServicesEnabledAsync();
  if (!servicesEnabled) {
    return {
      ok: false,
      reason: 'SERVICES_DISABLED',
      message: 'Device GPS is turned OFF. Turn on Location Services before timing in.',
    };
  }

  const { status } = await Location.requestForegroundPermissionsAsync();
  if (status !== 'granted') {
    return {
      ok: false,
      reason: 'PERMISSION_DENIED',
      message:
        'Location permission was denied. Grant GPS permission to Time In and track movements.',
    };
  }

  try {
    const position = await Location.getCurrentPositionAsync({
      accuracy: Location.Accuracy.High,
    });
    return validatePositionIntegrity({
      coords: {
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
        accuracy: position.coords.accuracy ?? null,
        speed: position.coords.speed ?? null,
      },
      timestamp: position.timestamp || Date.now(),
      mocked: position.mocked,
    });
  } catch {
    return {
      ok: false,
      reason: 'UNAVAILABLE',
      message: 'Could not acquire a GPS fix. Move to an open area or check device GPS settings.',
    };
  }
}

export async function isGpsEnabled(): Promise<boolean> {
  if (Platform.OS === 'web') {
    return typeof navigator !== 'undefined' && Boolean(navigator.geolocation);
  }
  const enabled = await Location.hasServicesEnabledAsync();
  if (!enabled) return false;
  const perm = await Location.getForegroundPermissionsAsync();
  return perm.status === 'granted';
}

export interface WatchHandle {
  stop: () => void;
}

/**
 * Starts continuous GPS movement tracking while the user is timed in.
 * Rejects any mocked/spoofed GPS readings and reports tampering immediately.
 */
export async function startGpsWatcher(
  onUpdate: (coords: GpsCoordinate) => void,
  onError: (reason: GpsErrorReason, message: string) => void
): Promise<WatchHandle | null> {
  if (Platform.OS === 'web') {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      onError('UNAVAILABLE', 'Browser geolocation is unavailable.');
      return null;
    }

    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        const checked = validatePositionIntegrity({
          coords: {
            latitude: pos.coords.latitude,
            longitude: pos.coords.longitude,
            accuracy: pos.coords.accuracy ?? null,
            speed: pos.coords.speed ?? null,
          },
          timestamp: pos.timestamp || Date.now(),
          mocked: false,
        });
        if (!checked.ok) {
          onError(checked.reason, checked.message);
          return;
        }
        onUpdate(checked.coords);
      },
      (err) => {
        if (err.code === err.PERMISSION_DENIED) {
          onError('PERMISSION_DENIED', 'GPS permission revoked. Location must stay ON while timed in.');
        } else {
          onError('SERVICES_DISABLED', 'GPS signal lost. Keep Location Services turned ON while timed in.');
        }
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 3000 }
    );

    return {
      stop: () => navigator.geolocation.clearWatch(watchId),
    };
  }

  const servicesEnabled = await Location.hasServicesEnabledAsync();
  if (!servicesEnabled) {
    onError(
      'SERVICES_DISABLED',
      'GPS is turned OFF. Turn on Location Services immediately while timed in.'
    );
    return null;
  }

  const perm = await Location.getForegroundPermissionsAsync();
  if (perm.status !== 'granted') {
    const req = await Location.requestForegroundPermissionsAsync();
    if (req.status !== 'granted') {
      onError('PERMISSION_DENIED', 'GPS permission is required while timed in.');
      return null;
    }
  }

  const sub = await Location.watchPositionAsync(
    {
      accuracy: Location.Accuracy.BestForNavigation,
      distanceInterval: 8,
      timeInterval: 2500,
    },
    (pos) => {
      const checked = validatePositionIntegrity({
        coords: {
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
          accuracy: pos.coords.accuracy ?? null,
          speed: pos.coords.speed ?? null,
        },
        timestamp: pos.timestamp || Date.now(),
        mocked: pos.mocked,
      });
      if (!checked.ok) {
        onError(checked.reason, checked.message);
        return;
      }
      onUpdate(checked.coords);
    }
  );

  const healthInterval = setInterval(async () => {
    const stillOn = await Location.hasServicesEnabledAsync().catch(() => false);
    if (!stillOn) {
      onError('SERVICES_DISABLED', 'GPS was turned OFF. Location must remain ON while timed in.');
      return;
    }
    const fgPerm = await Location.getForegroundPermissionsAsync().catch(() => null);
    if (fgPerm && fgPerm.status !== 'granted') {
      onError('PERMISSION_DENIED', 'Location permission was revoked. Re-enable GPS to continue your shift.');
    }
  }, 2000);

  return {
    stop: () => {
      clearInterval(healthInterval);
      sub.remove();
    },
  };
}
