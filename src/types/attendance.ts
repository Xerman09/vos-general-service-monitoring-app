/**
 * Mirrors `vos_database.attendance_log`.
 */
export type AttendanceStatus =
  | 'On Time'
  | 'Late'
  | 'Absent'
  | 'Half Day'
  | 'Incomplete'
  | 'Leave'
  | 'Holiday';

export type ApproveStatus = 'pending' | 'approved' | 'rejected' | 'Pending' | 'Approved' | 'Rejected';

export const ATTENDANCE_SOURCE = 'VOS_GSM_MOBILE' as const;

export interface AttendanceLog {
  log_id: number;
  user_id: number;
  department_id: number;
  log_date: string; // YYYY-MM-DD
  time_in: string | null;
  lunch_start: string | null;
  lunch_end: string | null;
  break_start: string | null;
  break_end: string | null;
  time_out: string | null;
  image_time_in: string | null;
  image_time_out: string | null;
  status: AttendanceStatus;
  created_at?: string;
  updated_at?: string;
  approve_status: ApproveStatus;
  source?: string | null;
}

/**
 * Mirrors `vos_database.attendance_log_geotag`.
 */
export interface AttendanceGeotag {
  geotag_id?: number;
  log_id: number;
  kind: 'TIME_IN' | 'TIME_OUT';
  captured_at: string;
  latitude: number | null;
  longitude: number | null;
  position: {
    type: 'Point';
    coordinates: [number, number]; // [longitude, latitude]
  } | null;
  image_path?: string | null;
}

export interface GpsCoordinate {
  latitude: number;
  longitude: number;
  accuracy: number | null;
  speed: number | null;
  timestamp: number;
}

export type MovementMode = 'STATIONARY' | 'WALKING' | 'VEHICLE';

export interface MovementPoint {
  id: string;
  geotagId?: number;
  logId: number;
  kind: 'TIME_IN' | 'MOVE' | 'TIME_OUT';
  latitude: number;
  longitude: number;
  accuracy: number | null;
  speedKmh?: number | null;
  mode?: MovementMode;
  capturedAt: string;
  distanceFromPrevMeters: number;
  synced: boolean;
}

/**
 * Classifies movement mode from speed in km/h.
 * - < 1.8 km/h: STATIONARY
 * - 1.8 to 12.5 km/h: WALKING
 * - >= 12.6 km/h: VEHICLE (e-car, motorcycle, van, car)
 */
export function classifyMovementMode(speedKmh: number): MovementMode {
  if (speedKmh >= 12.6) return 'VEHICLE';
  if (speedKmh >= 1.8) return 'WALKING';
  return 'STATIONARY';
}

export interface TrackingGapEvent {
  id: string;
  logId: number;
  startedAt: string; // YYYY-MM-DDTHH:mm:ss
  resumedAt: string; // YYYY-MM-DDTHH:mm:ss
  durationMinutes: number;
  reason: 'DEVICE_OFFLINE_OR_SHUTDOWN' | 'GPS_DISABLED_DURING_SHIFT';
}

export function getLocalDateString(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getLocalDateTimeString(date = new Date()): string {
  const datePart = getLocalDateString(date);
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  const ss = String(date.getSeconds()).padStart(2, '0');
  return `${datePart}T${hh}:${mm}:${ss}`;
}

export function formatTimeDisplay(isoOrMysql: string | null | undefined): string {
  if (!isoOrMysql) return '—';
  const match = isoOrMysql.match(/(\d{2}):(\d{2})(?::(\d{2}))?/);
  if (!match) return isoOrMysql;
  const hour24 = Number(match[1]);
  const minute = match[2];
  const suffix = hour24 >= 12 ? 'PM' : 'AM';
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
  return `${String(hour12).padStart(2, '0')}:${minute} ${suffix}`;
}

/**
 * Haversine distance in meters between two lat/lng coordinates.
 */
export function haversineMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

export function extractLatLng(tag: AttendanceGeotag): { latitude: number; longitude: number } | null {
  if (typeof tag.latitude === 'number' && typeof tag.longitude === 'number') {
    return { latitude: tag.latitude, longitude: tag.longitude };
  }
  const coords = tag.position?.coordinates;
  if (Array.isArray(coords) && coords.length >= 2) {
    return { latitude: coords[1], longitude: coords[0] };
  }
  return null;
}
