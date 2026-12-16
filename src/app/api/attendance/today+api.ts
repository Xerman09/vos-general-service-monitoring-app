import type { AttendanceGeotag, AttendanceLog } from '../../../types/attendance';

function getDirectusConfig() {
  const baseUrl = (
    process.env.NEXT_PUBLIC_API_BASE_URL ??
    process.env.DIRECTUS_BASE_URL ??
    'http://vtc:8093'
  ).replace(/\/$/, '');
  const token = process.env.DIRECTUS_STATIC_TOKEN ?? '';
  return { baseUrl, token };
}

export async function GET(request: Request): Promise<Response> {
  try {
    const url = new URL(request.url);
    const userId = url.searchParams.get('user_id');
    const logDate = url.searchParams.get('log_date');

    if (!userId || !logDate) {
      return Response.json(
        { ok: false, message: 'user_id and log_date query parameters are required.' },
        { status: 400 }
      );
    }

    const { baseUrl, token } = getDirectusConfig();
    const query = new URLSearchParams({
      'filter[user_id][_eq]': userId,
      'filter[log_date][_eq]': logDate,
      limit: '1',
    });

    const logRes = await fetch(`${baseUrl}/items/attendance_log?${query.toString()}`, {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/json',
      },
    });

    if (!logRes.ok) {
      return Response.json(
        { ok: false, message: `Directus returned HTTP ${logRes.status}.` },
        { status: 502 }
      );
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
      const geoRes = await fetch(`${baseUrl}/items/attendance_log_geotag?${geoQuery.toString()}`, {
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: 'application/json',
        },
      });
      if (geoRes.ok) {
        const geoPayload = (await geoRes.json()) as { data?: AttendanceGeotag[] };
        geotags = Array.isArray(geoPayload.data) ? geoPayload.data : [];
      }
    }

    return Response.json({ ok: true, log, geotags }, { status: 200 });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to load attendance.';
    return Response.json({ ok: false, message }, { status: 502 });
  }
}
