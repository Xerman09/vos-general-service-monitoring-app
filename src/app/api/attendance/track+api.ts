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

interface TrackPointInput {
  log_id: number;
  latitude: number;
  longitude: number;
  captured_at: string;
}

interface TrackRequestBody {
  points?: TrackPointInput[];
  // Backward-compatible single-point fields
  log_id?: number;
  latitude?: number;
  longitude?: number;
  captured_at?: string;
}

/**
 * Bulk-inserts batched GPS movement coordinates into `attendance_log_geotag`
 * in a single Directus HTTP request to minimize network & DB overhead.
 */
export async function POST(request: Request): Promise<Response> {
  try {
    const body = (await request.json().catch(() => null)) as TrackRequestBody | null;

    const rawPoints: TrackPointInput[] = Array.isArray(body?.points)
      ? body.points
      : body?.log_id &&
          typeof body.latitude === 'number' &&
          typeof body.longitude === 'number' &&
          body.captured_at
        ? [
            {
              log_id: body.log_id,
              latitude: body.latitude,
              longitude: body.longitude,
              captured_at: body.captured_at,
            },
          ]
        : [];

    const validPoints = rawPoints.filter(
      (p) =>
        p.log_id &&
        typeof p.latitude === 'number' &&
        typeof p.longitude === 'number' &&
        Boolean(p.captured_at)
    );

    if (validPoints.length === 0) {
      return Response.json(
        { ok: false, message: 'At least one valid GPS point is required.' },
        { status: 400 }
      );
    }

    const directusPayload = validPoints.map((p) => ({
      log_id: p.log_id,
      kind: 'TIME_IN' as const,
      captured_at: p.captured_at,
      latitude: Number(p.latitude.toFixed(6)),
      longitude: Number(p.longitude.toFixed(6)),
      position: {
        type: 'Point' as const,
        coordinates: [Number(p.longitude.toFixed(6)), Number(p.latitude.toFixed(6))],
      },
    }));

    const { baseUrl, token } = getDirectusConfig();
    const res = await fetch(`${baseUrl}/items/attendance_log_geotag`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify(
        directusPayload.length === 1 ? directusPayload[0] : directusPayload
      ),
    });

    if (!res.ok) {
      const errText = await res.text();
      return Response.json(
        { ok: false, message: `Failed to sync GPS batch: ${errText}` },
        { status: 502 }
      );
    }

    const json = (await res.json()) as { data: AttendanceGeotag | AttendanceGeotag[] };
    const geotags = Array.isArray(json.data) ? json.data : [json.data];

    return Response.json({ ok: true, geotags }, { status: 200 });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to sync GPS batch.';
    return Response.json({ ok: false, message }, { status: 502 });
  }
}
