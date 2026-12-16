function getDirectusBase() {
  return (
    process.env.NEXT_PUBLIC_API_BASE_URL ??
    process.env.DIRECTUS_BASE_URL ??
    'http://vtc:8093'
  ).replace(/\/$/, '');
}

/**
 * Lightweight VOS server health probe for Web (avoids browser CORS).
 */
export async function GET(): Promise<Response> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 3000);

  try {
    const res = await fetch(`${getDirectusBase()}/server/ping`, {
      method: 'GET',
      signal: controller.signal,
    });
    return Response.json({ reachable: res.ok }, { status: 200 });
  } catch {
    return Response.json({ reachable: false }, { status: 200 });
  } finally {
    clearTimeout(timeout);
  }
}
