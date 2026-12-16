import type { SosAlert } from '../../types/sos';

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

    const { baseUrl, token } = getDirectusConfig();
    const query = new URLSearchParams({
      sort: '-triggered_at',
      limit: '30',
    });
    if (userId) {
      query.set('filter[user_id][_eq]', userId);
    }

    const res = await fetch(`${baseUrl}/items/general_service_sos?${query.toString()}`, {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/json',
      },
    });

    if (res.status === 403 || res.status === 404) {
      return Response.json({ ok: true, tableMissing: true, items: [] }, { status: 200 });
    }

    if (!res.ok) {
      return Response.json(
        { ok: false, message: `Directus returned HTTP ${res.status}.` },
        { status: 502 }
      );
    }

    const payload = (await res.json()) as { data?: SosAlert[] };
    const items = (Array.isArray(payload.data) ? payload.data : []).map((i) => ({
      ...i,
      synced: true,
    }));
    return Response.json({ ok: true, tableMissing: false, items }, { status: 200 });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to load SOS alerts.';
    return Response.json({ ok: false, message }, { status: 502 });
  }
}

export async function POST(request: Request): Promise<Response> {
  try {
    const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
    if (!body || !body.user_id || !body.category || !body.triggered_at) {
      return Response.json(
        { ok: false, message: 'user_id, category, and triggered_at are required.' },
        { status: 400 }
      );
    }

    const { baseUrl, token } = getDirectusConfig();
    const res = await fetch(`${baseUrl}/items/general_service_sos`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({ ...body, status: 'active' }),
    });

    if (res.status === 403 || res.status === 404) {
      return Response.json(
        { ok: false, tableMissing: true, message: 'SOS table not created yet.' },
        { status: 200 }
      );
    }

    if (!res.ok) {
      const errText = await res.text();
      return Response.json(
        { ok: false, message: `Failed to send SOS alert: ${errText}` },
        { status: 502 }
      );
    }

    const payload = (await res.json()) as { data: SosAlert };
    return Response.json(
      { ok: true, item: { ...payload.data, synced: true } },
      { status: 200 }
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to send SOS alert.';
    return Response.json({ ok: false, message }, { status: 502 });
  }
}
