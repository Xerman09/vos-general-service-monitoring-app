import {
  ATTENDANCE_SOURCE,
  type AttendanceGeotag,
  type AttendanceLog,
} from '../../../types/attendance';

function getDirectusConfig() {
  const baseUrl = (
    process.env.NEXT_PUBLIC_API_BASE_URL ??
    process.env.DIRECTUS_BASE_URL ??
    'http://vtc:8093'
  ).replace(/\/$/, '');
  const token = process.env.DIRECTUS_STATIC_TOKEN ?? '';
  return { baseUrl, token };
}

interface PunchRequestBody {
  action: 'TIME_IN' | 'TIME_OUT';
  user_id: number;
  department_id: number;
  log_date: string;
  timestamp: string;
  latitude: number;
  longitude: number;
  log_id?: number;
}

export async function POST(request: Request): Promise<Response> {
  try {
    const body = (await request.json().catch(() => null)) as PunchRequestBody | null;

    if (
      !body ||
      (body.action !== 'TIME_IN' && body.action !== 'TIME_OUT') ||
      !body.user_id ||
      !body.log_date ||
      !body.timestamp
    ) {
      return Response.json(
        { ok: false, message: 'Invalid attendance punch request payload.' },
        { status: 400 }
      );
    }

    if (
      typeof body.latitude !== 'number' ||
      typeof body.longitude !== 'number' ||
      (Math.abs(body.latitude) < 0.0001 && Math.abs(body.longitude) < 0.0001)
    ) {
      return Response.json(
        { ok: false, message: 'Valid GPS coordinates are required to record attendance.' },
        { status: 400 }
      );
    }

    const { baseUrl, token } = getDirectusConfig();
    const headers = {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      Accept: 'application/json',
    };

    let savedLog: AttendanceLog;

    if (body.action === 'TIME_IN') {
      // Check if a record for (user_id, log_date) already exists due to UNIQUE KEY uq_user_date
      const existingQuery = new URLSearchParams({
        'filter[user_id][_eq]': String(body.user_id),
        'filter[log_date][_eq]': body.log_date,
        limit: '1',
      });
      const existingRes = await fetch(
        `${baseUrl}/items/attendance_log?${existingQuery.toString()}`,
        { headers }
      );
      const existingPayload = (await existingRes.json().catch(() => ({}))) as {
        data?: AttendanceLog[];
      };
      const existing = Array.isArray(existingPayload.data) ? existingPayload.data[0] : undefined;

      if (existing) {
        if (existing.time_in && existing.time_out) {
          return Response.json(
            { ok: false, message: 'Attendance for today is already completed and cannot be overwritten.' },
            { status: 409 }
          );
        }
        if (existing.time_in && !existing.time_out) {
          return Response.json(
            { ok: true, log: existing, alreadyTimedIn: true },
            { status: 200 }
          );
        }
        const patchRes = await fetch(`${baseUrl}/items/attendance_log/${existing.log_id}`, {
          method: 'PATCH',
          headers,
          body: JSON.stringify({
            time_in: existing.time_in ?? body.timestamp,
            status: 'On Time',
            source: ATTENDANCE_SOURCE,
          }),
        });
        if (!patchRes.ok) {
          const errText = await patchRes.text();
          return Response.json(
            { ok: false, message: `Failed to update attendance_log: ${errText}` },
            { status: 502 }
          );
        }
        savedLog = ((await patchRes.json()) as { data: AttendanceLog }).data;
      } else {
        const createRes = await fetch(`${baseUrl}/items/attendance_log`, {
          method: 'POST',
          headers,
          body: JSON.stringify({
            user_id: body.user_id,
            department_id: body.department_id || 1,
            log_date: body.log_date,
            time_in: body.timestamp,
            status: 'On Time',
            approve_status: 'pending',
            source: ATTENDANCE_SOURCE,
          }),
        });
        if (!createRes.ok) {
          const errText = await createRes.text();
          return Response.json(
            { ok: false, message: `Failed to create attendance_log: ${errText}` },
            { status: 502 }
          );
        }
        savedLog = ((await createRes.json()) as { data: AttendanceLog }).data;
      }
    } else {
      // TIME_OUT
      let targetLogId = body.log_id;
      if (!targetLogId) {
        const existingQuery = new URLSearchParams({
          'filter[user_id][_eq]': String(body.user_id),
          'filter[log_date][_eq]': body.log_date,
          limit: '1',
        });
        const existingRes = await fetch(
          `${baseUrl}/items/attendance_log?${existingQuery.toString()}`,
          { headers }
        );
        const existingPayload = (await existingRes.json().catch(() => ({}))) as {
          data?: AttendanceLog[];
        };
        targetLogId = existingPayload.data?.[0]?.log_id;
      }

      if (!targetLogId) {
        return Response.json(
          { ok: false, message: 'No active Time In record found for today.' },
          { status: 404 }
        );
      }

      const patchRes = await fetch(`${baseUrl}/items/attendance_log/${targetLogId}`, {
        method: 'PATCH',
        headers,
        body: JSON.stringify({
          time_out: body.timestamp,
        }),
      });

      if (!patchRes.ok) {
        const errText = await patchRes.text();
        return Response.json(
          { ok: false, message: `Failed to record Time Out: ${errText}` },
          { status: 502 }
        );
      }

      savedLog = ((await patchRes.json()) as { data: AttendanceLog }).data;
    }

    // Record GPS geotag in `attendance_log_geotag`
    let geotag: AttendanceGeotag | null = null;
    try {
      const geoRes = await fetch(`${baseUrl}/items/attendance_log_geotag`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          log_id: savedLog.log_id,
          kind: body.action,
          captured_at: body.timestamp,
          latitude: body.latitude,
          longitude: body.longitude,
          position: {
            type: 'Point',
            coordinates: [body.longitude, body.latitude],
          },
        }),
      });
      if (geoRes.ok) {
        geotag = ((await geoRes.json()) as { data: AttendanceGeotag }).data;
      }
    } catch {
      // Keep attendance_log success even if geotag write fails transiently
    }

    return Response.json({ ok: true, log: savedLog, geotag }, { status: 200 });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Attendance punch failed.';
    return Response.json({ ok: false, message }, { status: 502 });
  }
}
