import type { AttendanceGeotag } from '../../../types/attendance';

function getDirectusConfig() {
  const baseUrl = (
    process.env.NEXT_PUBLIC_API_BASE_URL ??
    process.env.DIRECTUS_BASE_URL ??
    'http://vtc:8093'
  ).replace(/\/$/, '');
  const token = process.env.DIRECTUS_STATIC_TOKEN ?? '';
  return { baseUrl, token };
}

interface TrackRequestBody {
  log_id: number;
  latitude: number;
  longitude: number;
  captured_at: string;
}

/**
 * Records continuous GPS movement coordinates into `attendance_log_geotag`
 * while the employee is timed in.
 */
export async function POST(request: Request): Promise<Response> {
  try {
    const body = (await request.json().catch(() => null)) as TrackRequestBody | null;

    if (
      !body ||
      !body.log_id ||
      typeof body.latitude !== 'number' ||
      typeof body.longitude !== 'number' ||
      !body.captured_at
    ) {
      return Response.json(
        { ok: false, message: 'log_id, latitude, longitude, and captured_at are required.' },
        { status: 400 }
      );
    }

    const { baseUrl, token } = getDirectusConfig();
    const res = await fetch(`${baseUrl}/items/attendance_log_geotag`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        log_id: body.log_id,
        kind: 'TIME_IN',
        captured_at: body.captured_at,
        latitude: body.latitude,
        longitude: body.longitude,
        position: {
          type: 'Point',
          coordinates: [body.longitude, body.latitude],
        },
      }),
    });

    if (!res.ok) {
      const errText = await res.text();
      return Response.json(
        { ok: false, message: `Failed to sync GPS movement: ${errText}` },
        { status: 502 }
      );
    }

    const geotag = ((await res.json()) as { data: AttendanceGeotag }).data;
    return Response.json({ ok: true, geotag }, { status: 200 });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to sync GPS movement.';
    return Response.json({ ok: false, message }, { status: 502 });
  }
}
