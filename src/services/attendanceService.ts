import { Platform } from 'react-native';

import { env } from '../config/env';
import {
  ATTENDANCE_SOURCE,
  type AttendanceGeotag,
  type AttendanceLog,
} from '../types/attendance';

function getDirectusHeaders() {
  return {
    Authorization: `Bearer ${env.directusStaticToken}`,
    'Content-Type': 'application/json',
    Accept: 'application/json',
  };
}

function getDirectusBase() {
  return (env.directusBaseUrl || env.apiBaseUrl || 'http://vtc:8093').replace(/\/$/, '');
}

export async function fetchTodayAttendance(
  userId: number,
  logDate: string
): Promise<{ ok: true; log: AttendanceLog | null; geotags: AttendanceGeotag[] } | { ok: false; message: string }> {
  try {
    if (Platform.OS === 'web') {
      const qs = new URLSearchParams({ user_id: String(userId), log_date: logDate });
      const res = await fetch(`/api/attendance/today?${qs.toString()}`);
      const data = await res.json();
      if (!res.ok || !data.ok) {
        return { ok: false, message: data?.message ?? `HTTP ${res.status}` };
      }
      return { ok: true, log: data.log ?? null, geotags: data.geotags ?? [] };
    }

    const base = getDirectusBase();
    const headers = getDirectusHeaders();
    const query = new URLSearchParams({
      'filter[user_id][_eq]': String(userId),
      'filter[log_date][_eq]': logDate,
      limit: '1',
    });

    const logRes = await fetch(`${base}/items/attendance_log?${query.toString()}`, { headers });
    if (!logRes.ok) {
      return { ok: false, message: `Directus returned HTTP ${logRes.status}` };
    }
    const logPayload = (await logRes.json()) as { data?: AttendanceLog[] };
    const log = Array.isArray(logPayload.data) ? logPayload.data[0] ?? null : null;

    let geotags: AttendanceGeotag[] = [];
    if (log) {
      const geoQuery = new URLSearchParams({
        'filter[log_id][_eq]': String(log.log_id),
        sort: 'captured_at',
        limit: '500',
      });
      const geoRes = await fetch(`${base}/items/attendance_log_geotag?${geoQuery.toString()}`, {
        headers,
      });
      if (geoRes.ok) {
        const geoPayload = (await geoRes.json()) as { data?: AttendanceGeotag[] };
        geotags = Array.isArray(geoPayload.data) ? geoPayload.data : [];
      }
    }

    return { ok: true, log, geotags };
  } catch (error) {
    return {
      ok: false,
      message: error instanceof Error ? error.message : 'Unable to load attendance.',
    };
  }
}

export async function fetchAttendanceHistory(
  userId: number,
  limit = 30
): Promise<{ ok: true; items: AttendanceLog[] } | { ok: false; message: string }> {
  try {
    if (Platform.OS === 'web') {
      const qs = new URLSearchParams({ user_id: String(userId), limit: String(limit) });
      const res = await fetch(`/api/attendance/history?${qs.toString()}`);
      const data = await res.json();
      if (!res.ok || !data.ok) {
        return { ok: false, message: data?.message ?? `HTTP ${res.status}` };
      }
      return { ok: true, items: Array.isArray(data.items) ? data.items : [] };
    }

    const base = getDirectusBase();
    const query = new URLSearchParams({
      'filter[user_id][_eq]': String(userId),
      sort: '-log_date',
      limit: String(limit),
    });
    const res = await fetch(`${base}/items/attendance_log?${query.toString()}`, {
      headers: getDirectusHeaders(),
    });
    if (!res.ok) {
      return { ok: false, message: `Directus returned HTTP ${res.status}` };
    }
    const payload = (await res.json()) as { data?: AttendanceLog[] };
    return { ok: true, items: Array.isArray(payload.data) ? payload.data : [] };
  } catch (error) {
    return {
      ok: false,
      message: error instanceof Error ? error.message : 'Unable to load attendance history.',
    };
  }
}

export async function punchAttendance(params: {
  action: 'TIME_IN' | 'TIME_OUT';
  userId: number;
  departmentId: number;
  logDate: string;
  timestamp: string;
  latitude: number;
  longitude: number;
  logId?: number;
}): Promise<
  | { ok: true; log: AttendanceLog; geotag: AttendanceGeotag | null }
  | { ok: false; message: string }
> {
  try {
    if (Platform.OS === 'web') {
      const res = await fetch('/api/attendance/punch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          action: params.action,
          user_id: params.userId,
          department_id: params.departmentId,
          log_date: params.logDate,
          timestamp: params.timestamp,
          latitude: params.latitude,
          longitude: params.longitude,
          log_id: params.logId,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        return { ok: false, message: data?.message ?? `HTTP ${res.status}` };
      }
      return { ok: true, log: data.log, geotag: data.geotag ?? null };
    }

    const base = getDirectusBase();
    const headers = getDirectusHeaders();
    let savedLog: AttendanceLog;

    if (params.action === 'TIME_IN') {
      const existingQuery = new URLSearchParams({
        'filter[user_id][_eq]': String(params.userId),
        'filter[log_date][_eq]': params.logDate,
        limit: '1',
      });
      const existingRes = await fetch(
        `${base}/items/attendance_log?${existingQuery.toString()}`,
        { headers }
      );
      const existingPayload = (await existingRes.json().catch(() => ({}))) as {
        data?: AttendanceLog[];
      };
      const existing = existingPayload.data?.[0];

      if (existing) {
        if (existing.time_in && existing.time_out) {
          return {
            ok: false,
            message: 'Attendance for today is already completed and cannot be overwritten.',
          };
        }
        if (existing.time_in && !existing.time_out) {
          return { ok: true, log: existing, geotag: null };
        }
        const patchRes = await fetch(`${base}/items/attendance_log/${existing.log_id}`, {
          method: 'PATCH',
          headers,
          body: JSON.stringify({
            time_in: existing.time_in ?? params.timestamp,
            status: 'On Time',
            source: ATTENDANCE_SOURCE,
          }),
        });
        if (!patchRes.ok) {
          return { ok: false, message: `Failed to update attendance_log (HTTP ${patchRes.status})` };
        }
        savedLog = ((await patchRes.json()) as { data: AttendanceLog }).data;
      } else {
        const createRes = await fetch(`${base}/items/attendance_log`, {
          method: 'POST',
          headers,
          body: JSON.stringify({
            user_id: params.userId,
            department_id: params.departmentId || 1,
            log_date: params.logDate,
            time_in: params.timestamp,
            status: 'On Time',
            approve_status: 'pending',
            source: ATTENDANCE_SOURCE,
          }),
        });
        if (!createRes.ok) {
          return { ok: false, message: `Failed to create attendance_log (HTTP ${createRes.status})` };
        }
        savedLog = ((await createRes.json()) as { data: AttendanceLog }).data;
      }
    } else {
      if (!params.logId) {
        return { ok: false, message: 'No active Time In record found for today.' };
      }
      const patchRes = await fetch(`${base}/items/attendance_log/${params.logId}`, {
        method: 'PATCH',
        headers,
        body: JSON.stringify({ time_out: params.timestamp }),
      });
      if (!patchRes.ok) {
        return { ok: false, message: `Failed to record Time Out (HTTP ${patchRes.status})` };
      }
      savedLog = ((await patchRes.json()) as { data: AttendanceLog }).data;
    }

    let geotag: AttendanceGeotag | null = null;
    try {
      const geoRes = await fetch(`${base}/items/attendance_log_geotag`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          log_id: savedLog.log_id,
          kind: params.action,
          captured_at: params.timestamp,
          latitude: params.latitude,
          longitude: params.longitude,
          position: {
            type: 'Point',
            coordinates: [params.longitude, params.latitude],
          },
        }),
      });
      if (geoRes.ok) {
        geotag = ((await geoRes.json()) as { data: AttendanceGeotag }).data;
      }
    } catch {
      // Non-fatal
    }

    return { ok: true, log: savedLog, geotag };
  } catch (error) {
    return {
      ok: false,
      message: error instanceof Error ? error.message : 'Attendance request failed.',
    };
  }
}

export interface GpsBatchPoint {
  logId: number;
  latitude: number;
  longitude: number;
  capturedAt: string;
}

/**
 * Sends a batch of GPS movement points in a single HTTP request.
 */
export async function recordGpsMovementBatch(
  points: GpsBatchPoint[]
): Promise<{ ok: true; geotags: AttendanceGeotag[] } | { ok: false; message: string }> {
  if (points.length === 0) {
    return { ok: true, geotags: [] };
  }

  try {
    if (Platform.OS === 'web') {
      const res = await fetch('/api/attendance/track', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          points: points.map((p) => ({
            log_id: p.logId,
            latitude: p.latitude,
            longitude: p.longitude,
            captured_at: p.capturedAt,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        return { ok: false, message: data?.message ?? `HTTP ${res.status}` };
      }
      return { ok: true, geotags: Array.isArray(data.geotags) ? data.geotags : [] };
    }

    const base = getDirectusBase();
    const payload = points.map((p) => ({
      log_id: p.logId,
      kind: 'TIME_IN' as const,
      captured_at: p.capturedAt,
      latitude: Number(p.latitude.toFixed(6)),
      longitude: Number(p.longitude.toFixed(6)),
      position: {
        type: 'Point' as const,
        coordinates: [Number(p.longitude.toFixed(6)), Number(p.latitude.toFixed(6))],
      },
    }));

    const res = await fetch(`${base}/items/attendance_log_geotag`, {
      method: 'POST',
      headers: getDirectusHeaders(),
      body: JSON.stringify(payload.length === 1 ? payload[0] : payload),
    });

    if (!res.ok) {
      return { ok: false, message: `HTTP ${res.status}` };
    }
    const json = (await res.json()) as { data: AttendanceGeotag | AttendanceGeotag[] };
    const geotags = Array.isArray(json.data) ? json.data : [json.data];
    return { ok: true, geotags };
  } catch (error) {
    return {
      ok: false,
      message: error instanceof Error ? error.message : 'Failed to sync GPS batch.',
    };
  }
}
