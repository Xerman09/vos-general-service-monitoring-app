import type { ServiceActivity } from '../../../types/activity';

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
      sort: '-activity_time',
      limit: '50',
    });
    if (userId) {
      query.set('filter[user_id][_eq]', userId);
    }

    const res = await fetch(`${baseUrl}/items/general_service_activity?${query.toString()}`, {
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

    const payload = (await res.json()) as { data?: ServiceActivity[] };
    const items = (Array.isArray(payload.data) ? payload.data : []).map((item) => ({
      ...item,
      synced: true,
    }));
    return Response.json({ ok: true, tableMissing: false, items }, { status: 200 });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to load activities.';
    return Response.json({ ok: false, message }, { status: 502 });
  }
}

export async function POST(request: Request): Promise<Response> {
  try {
    const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
    if (!body || !body.name || !body.requested_by || !body.activity_time) {
      return Response.json(
        { ok: false, message: 'name, requested_by, and activity_time are required.' },
        { status: 400 }
      );
    }

    const { baseUrl, token } = getDirectusConfig();
    const res = await fetch(`${baseUrl}/items/general_service_activity`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify(body),
    });

    if (res.status === 403 || res.status === 404) {
      return Response.json({ ok: false, tableMissing: true, message: 'Table not created yet.' }, { status: 200 });
    }

    if (!res.ok) {
      const errText = await res.text();
      return Response.json(
        { ok: false, message: `Failed to save activity: ${errText}` },
        { status: 502 }
      );
    }

    const payload = (await res.json()) as { data: ServiceActivity };
    return Response.json(
      { ok: true, item: { ...payload.data, synced: true } },
      { status: 200 }
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to save activity.';
    return Response.json({ ok: false, message }, { status: 502 });
  }
}

export async function PATCH(request: Request): Promise<Response> {
  try {
    const body = (await request.json().catch(() => null)) as
      | (Record<string, unknown> & { activity_id?: string | number })
      | null;
    if (!body || !body.activity_id) {
      return Response.json({ ok: false, message: 'activity_id is required.' }, { status: 400 });
    }

    const { activity_id, ...patchData } = body;
    const { baseUrl, token } = getDirectusConfig();
    const res = await fetch(`${baseUrl}/items/general_service_activity/${activity_id}`, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify(patchData),
    });

    if (res.status === 403 || res.status === 404) {
      return Response.json(
        { ok: false, tableMissing: true, message: 'Table not created yet.' },
        { status: 200 }
      );
    }

    if (!res.ok) {
      const errText = await res.text();
      return Response.json(
        { ok: false, message: `Failed to update activity: ${errText}` },
        { status: 502 }
      );
    }

    const payload = (await res.json()) as { data: ServiceActivity };
    return Response.json(
      { ok: true, item: { ...payload.data, synced: true } },
      { status: 200 }
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to update activity.';
    return Response.json({ ok: false, message }, { status: 502 });
  }
}
