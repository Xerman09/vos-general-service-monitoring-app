import { Platform } from 'react-native';

import { env } from '../config/env';
import type { CreateSosInput, SosAlert } from '../types/sos';
import {
  enqueueSyncItem,
  loadCachedSosAlerts,
  saveCachedSosAlerts,
} from './offlineStore';

function getDirectusBase() {
  return (env.directusBaseUrl || env.apiBaseUrl || 'http://vtc:8093').replace(/\/$/, '');
}

export async function sendSosAlertRemote(
  input: CreateSosInput
): Promise<
  | { ok: true; item: SosAlert }
  | { ok: false; tableMissing?: boolean; message: string }
> {
  const payload = {
    user_id: input.user_id,
    user_name: input.user_name,
    category: input.category,
    note: input.note.trim(),
    latitude: input.latitude !== null ? Number(input.latitude.toFixed(6)) : null,
    longitude: input.longitude !== null ? Number(input.longitude.toFixed(6)) : null,
    triggered_at: input.triggered_at,
    status: 'active' as const,
  };

  try {
    if (Platform.OS === 'web') {
      const res = await fetch('/api/sos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        tableMissing?: boolean;
        item?: SosAlert;
        message?: string;
      } | null;

      if (res.ok && data?.ok && data.item) {
        return { ok: true, item: { ...data.item, synced: true } };
      }
      if (data?.tableMissing) {
        return { ok: false, tableMissing: true, message: 'SOS table not created yet.' };
      }
      return { ok: false, message: data?.message ?? `HTTP ${res.status}` };
    }

    const base = getDirectusBase();
    const res = await fetch(`${base}/items/general_service_sos`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.directusStaticToken}`,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify(payload),
    });

    if (res.status === 403 || res.status === 404) {
      return { ok: false, tableMissing: true, message: 'SOS table not created yet.' };
    }
    if (!res.ok) {
      return { ok: false, message: `HTTP ${res.status}` };
    }

    const json = (await res.json()) as { data: SosAlert };
    return { ok: true, item: { ...json.data, synced: true } };
  } catch (error) {
    return {
      ok: false,
      message: error instanceof Error ? error.message : 'Network error',
    };
  }
}

export async function fetchUserSosAlerts(userId: number): Promise<SosAlert[]> {
  const localItems = await loadCachedSosAlerts(userId);

  try {
    if (Platform.OS === 'web') {
      const res = await fetch(`/api/sos?user_id=${encodeURIComponent(String(userId))}`);
      if (res.ok) {
        const data = (await res.json()) as {
          ok?: boolean;
          tableMissing?: boolean;
          items?: SosAlert[];
        };
        if (data.ok && !data.tableMissing && Array.isArray(data.items)) {
          const merged = mergeSos(data.items, localItems);
          await saveCachedSosAlerts(userId, merged);
          return merged;
        }
      }
      return localItems;
    }

    const base = getDirectusBase();
    const query = new URLSearchParams({
      'filter[user_id][_eq]': String(userId),
      sort: '-triggered_at',
      limit: '30',
    });
    const res = await fetch(`${base}/items/general_service_sos?${query.toString()}`, {
      headers: {
        Authorization: `Bearer ${env.directusStaticToken}`,
        Accept: 'application/json',
      },
    });
    if (res.ok) {
      const json = (await res.json()) as { data?: SosAlert[] };
      const remote = (Array.isArray(json.data) ? json.data : []).map((i) => ({
        ...i,
        synced: true,
      }));
      const merged = mergeSos(remote, localItems);
      await saveCachedSosAlerts(userId, merged);
      return merged;
    }
  } catch {
    // Offline fallback
  }

  return localItems;
}

function mergeSos(remote: SosAlert[], local: SosAlert[]): SosAlert[] {
  const unsynced = local.filter((l) => !l.synced);
  return [...unsynced, ...remote].sort((a, b) =>
    b.triggered_at.localeCompare(a.triggered_at)
  );
}

export async function triggerSosAlert(
  input: CreateSosInput,
  isServerReachable = true
): Promise<{ item: SosAlert; syncedImmediately: boolean }> {
  if (isServerReachable) {
    const remoteRes = await sendSosAlertRemote(input);
    if (remoteRes.ok) {
      const existing = await loadCachedSosAlerts(input.user_id);
      await saveCachedSosAlerts(input.user_id, [remoteRes.item, ...existing]);
      return { item: remoteRes.item, syncedImmediately: true };
    }
    if (remoteRes.tableMissing) {
      const localItem = buildLocalSos(input);
      const existing = await loadCachedSosAlerts(input.user_id);
      await saveCachedSosAlerts(input.user_id, [localItem, ...existing]);
      return { item: localItem, syncedImmediately: false };
    }
  }

  const localItem = buildLocalSos(input);
  const existing = await loadCachedSosAlerts(input.user_id);
  await saveCachedSosAlerts(input.user_id, [localItem, ...existing]);

  // Enqueue at front of offline sync queue (highPriority: true)
  await enqueueSyncItem(
    {
      id: `sos-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      type: 'SOS',
      createdAt: Date.now(),
      payload: {
        localSosId: String(localItem.sos_id),
        input,
      },
    },
    { highPriority: true }
  );

  return { item: localItem, syncedImmediately: false };
}

function buildLocalSos(input: CreateSosInput): SosAlert {
  return {
    sos_id: `sos-local-${Date.now()}`,
    user_id: input.user_id,
    user_name: input.user_name,
    category: input.category,
    note: input.note.trim(),
    latitude: input.latitude !== null ? Number(input.latitude.toFixed(6)) : null,
    longitude: input.longitude !== null ? Number(input.longitude.toFixed(6)) : null,
    triggered_at: input.triggered_at,
    status: 'active',
    synced: false,
  };
}
