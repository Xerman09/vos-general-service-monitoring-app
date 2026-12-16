import type { AttendanceLog } from '../../../types/attendance';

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
    const limit = url.searchParams.get('limit') ?? '30';

    if (!userId) {
      return Response.json(
        { ok: false, message: 'user_id query parameter is required.' },
        { status: 400 }
      );
    }

    const { baseUrl, token } = getDirectusConfig();
    const query = new URLSearchParams({
      'filter[user_id][_eq]': userId,
      sort: '-log_date',
      limit,
    });

    const res = await fetch(`${baseUrl}/items/attendance_log?${query.toString()}`, {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/json',
      },
    });

    if (!res.ok) {
      return Response.json(
        { ok: false, message: `Directus returned HTTP ${res.status}.` },
        { status: 502 }
      );
    }

    const payload = (await res.json()) as { data?: AttendanceLog[] };
    const items = Array.isArray(payload.data) ? payload.data : [];
    return Response.json({ ok: true, items }, { status: 200 });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to load attendance history.';
    return Response.json({ ok: false, message }, { status: 502 });
  }
}
