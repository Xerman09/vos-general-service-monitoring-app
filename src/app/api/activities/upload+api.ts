function getDirectusConfig() {
  const baseUrl = (
    process.env.NEXT_PUBLIC_API_BASE_URL ??
    process.env.DIRECTUS_BASE_URL ??
    'http://vtc:8093'
  ).replace(/\/$/, '');
  const token = process.env.DIRECTUS_STATIC_TOKEN ?? '';
  return { baseUrl, token };
}

/**
 * Proxies multipart file uploads to Directus `/files` on Web to avoid CORS.
 */
export async function POST(request: Request): Promise<Response> {
  try {
    const incomingForm = (await request.formData()) as unknown as {
      get: (name: string) => Blob | string | null;
    };
    const file = incomingForm.get('file');
    if (!file) {
      return Response.json({ ok: false, message: 'No file provided.' }, { status: 400 });
    }

    const forwardForm = new FormData();
    forwardForm.append('file', file as Blob);

    const { baseUrl, token } = getDirectusConfig();
    const res = await fetch(`${baseUrl}/files`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
      },
      body: forwardForm,
    });

    if (!res.ok) {
      const errText = await res.text();
      return Response.json(
        { ok: false, message: `Directus upload failed (HTTP ${res.status}): ${errText}` },
        { status: 502 }
      );
    }

    const payload = (await res.json()) as { data?: { id?: string; filename_download?: string } };
    const fileId = payload.data?.id ?? null;

    return Response.json(
      {
        ok: true,
        fileId,
        fileUrl: fileId ? `${baseUrl}/assets/${fileId}` : null,
        fileName: payload.data?.filename_download ?? null,
      },
      { status: 200 }
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : 'File upload failed.';
    return Response.json({ ok: false, message }, { status: 502 });
  }
}
