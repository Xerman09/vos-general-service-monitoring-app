import { Platform } from 'react-native';
import * as Location from 'expo-location';

import type { GpsCoordinate } from '../types/attendance';

export type GpsCheckResult =
  | { ok: true; coords: GpsCoordinate }
  | { ok: false; reason: 'SERVICES_DISABLED' | 'PERMISSION_DENIED' | 'UNAVAILABLE'; message: string };

/**
 * Verifies that GPS is enabled and permission is granted, then returns a live GPS fix.
 * Blocks Time In if GPS is turned off or denied.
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
          resolve({
            ok: true,
            coords: {
              latitude: pos.coords.latitude,
              longitude: pos.coords.longitude,
              accuracy: pos.coords.accuracy ?? null,
              speed: pos.coords.speed ?? null,
              timestamp: pos.timestamp || Date.now(),
            },
          });
        },
        (err) => {
          if (err.code === err.PERMISSION_DENIED) {
            resolve({
              ok: false,
              reason: 'PERMISSION_DENIED',
              message: 'Location permission is required. Allow GPS access in your browser/device settings to Time In.',
            });
          } else {
            resolve({
              ok: false,
              reason: 'SERVICES_DISABLED',
              message: 'Unable to acquire GPS signal. Ensure device location services are turned ON.',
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
      message: 'Location permission was denied. Grant GPS permission to Time In and track movements.',
    };
  }

  try {
    const position = await Location.getCurrentPositionAsync({
      accuracy: Location.Accuracy.High,
    });
    return {
      ok: true,
      coords: {
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
        accuracy: position.coords.accuracy ?? null,
        speed: position.coords.speed ?? null,
        timestamp: position.timestamp || Date.now(),
      },
    };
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
 */
export async function startGpsWatcher(
  onUpdate: (coords: GpsCoordinate) => void,
  onError: (reason: 'SERVICES_DISABLED' | 'PERMISSION_DENIED' | 'UNAVAILABLE', message: string) => void
): Promise<WatchHandle | null> {
  if (Platform.OS === 'web') {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      onError('UNAVAILABLE', 'Browser geolocation is unavailable.');
      return null;
    }

    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        onUpdate({
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
          accuracy: pos.coords.accuracy ?? null,
          speed: pos.coords.speed ?? null,
          timestamp: pos.timestamp || Date.now(),
        });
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
    onError('SERVICES_DISABLED', 'GPS is turned OFF. Turn on Location Services immediately while timed in.');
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
      accuracy: Location.Accuracy.High,
      distanceInterval: 10, // battery-smart: wake every 10 meters moved
      timeInterval: 15000, // or at most every 15 seconds
    },
    (pos) => {
      onUpdate({
        latitude: pos.coords.latitude,
        longitude: pos.coords.longitude,
        accuracy: pos.coords.accuracy ?? null,
        speed: pos.coords.speed ?? null,
        timestamp: pos.timestamp || Date.now(),
      });
    }
  );

  // Periodic health check on native to detect if user toggled GPS OFF in quick settings
  const healthInterval = setInterval(async () => {
    const stillOn = await Location.hasServicesEnabledAsync().catch(() => false);
    if (!stillOn) {
      onError('SERVICES_DISABLED', 'GPS was turned OFF. Location must remain ON while timed in.');
    }
  }, 8000);

  return {
    stop: () => {
      clearInterval(healthInterval);
      sub.remove();
    },
  };
}
