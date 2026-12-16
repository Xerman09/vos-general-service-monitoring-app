import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';

import { env } from '../config/env';
import type {
  ActivityAttachmentDraft,
  CreateActivityInput,
  ServiceActivity,
} from '../types/activity';

const LOCAL_ACTIVITIES_KEY_PREFIX = 'vos_gsm_activities_v1_';

function getDirectusBase() {
  return (env.directusBaseUrl || env.apiBaseUrl || 'http://vtc:8093').replace(/\/$/, '');
}

async function loadLocalActivities(userId: number): Promise<ServiceActivity[]> {
  const key = `${LOCAL_ACTIVITIES_KEY_PREFIX}${userId}`;
  try {
    const raw =
      Platform.OS === 'web'
        ? typeof window !== 'undefined'
          ? window.localStorage.getItem(key)
          : null
        : await SecureStore.getItemAsync(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as ServiceActivity[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

async function saveLocalActivities(userId: number, items: ServiceActivity[]): Promise<void> {
  const key = `${LOCAL_ACTIVITIES_KEY_PREFIX}${userId}`;
  const serialized = JSON.stringify(items.slice(0, 50));
  try {
    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined') {
        window.localStorage.setItem(key, serialized);
      }
      return;
    }
    await SecureStore.setItemAsync(key, serialized);
  } catch {
    // Ignore storage quota errors
  }
}

async function uploadAttachment(
  attachment: ActivityAttachmentDraft
): Promise<{ fileId: string | null; fileUrl: string | null }> {
  try {
    const formData = new FormData();

    if (Platform.OS === 'web') {
      const blobRes = await fetch(attachment.uri);
      const blob = await blobRes.blob();
      formData.append('file', blob, attachment.fileName);

      const res = await fetch('/api/activities/upload', {
        method: 'POST',
        body: formData,
      });
      if (!res.ok) return { fileId: null, fileUrl: null };
      const data = (await res.json()) as { ok?: boolean; fileId?: string; fileUrl?: string };
      return {
        fileId: data.ok && data.fileId ? data.fileId : null,
        fileUrl: data.ok && data.fileUrl ? data.fileUrl : null,
      };
    }

    formData.append('file', {
      uri: attachment.uri,
      name: attachment.fileName,
      type: attachment.mimeType || 'image/jpeg',
    } as unknown as Blob);

    const base = getDirectusBase();
    const res = await fetch(`${base}/files`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.directusStaticToken}`,
      },
      body: formData,
    });
    if (!res.ok) return { fileId: null, fileUrl: null };
    const payload = (await res.json()) as { data?: { id?: string } };
    const fileId = payload.data?.id ?? null;
    return {
      fileId,
      fileUrl: fileId ? `${base}/assets/${fileId}` : null,
    };
  } catch {
    return { fileId: null, fileUrl: null };
  }
}

export async function fetchUserActivities(userId: number): Promise<ServiceActivity[]> {
  const localItems = await loadLocalActivities(userId);

  try {
    if (Platform.OS === 'web') {
      const res = await fetch(`/api/activities?user_id=${encodeURIComponent(String(userId))}`);
      if (res.ok) {
        const data = (await res.json()) as {
          ok?: boolean;
          tableMissing?: boolean;
          items?: ServiceActivity[];
        };
        if (data.ok && !data.tableMissing && Array.isArray(data.items)) {
          return mergeActivities(data.items, localItems);
        }
      }
      return localItems;
    }

    const base = getDirectusBase();
    const query = new URLSearchParams({
      'filter[user_id][_eq]': String(userId),
      sort: '-activity_time',
      limit: '50',
    });
    const res = await fetch(`${base}/items/general_service_activity?${query.toString()}`, {
      headers: {
        Authorization: `Bearer ${env.directusStaticToken}`,
        Accept: 'application/json',
      },
    });
    if (res.ok) {
      const payload = (await res.json()) as { data?: ServiceActivity[] };
      const remote = (Array.isArray(payload.data) ? payload.data : []).map((i) => ({
        ...i,
        synced: true,
      }));
      return mergeActivities(remote, localItems);
    }
  } catch {
    // Fall back to local items
  }

  return localItems;
}

function mergeActivities(remote: ServiceActivity[], local: ServiceActivity[]): ServiceActivity[] {
  const unsyncedLocal = local.filter((l) => !l.synced);
  return [...unsyncedLocal, ...remote].sort((a, b) =>
    b.activity_time.localeCompare(a.activity_time)
  );
}

export async function createActivity(
  input: CreateActivityInput
): Promise<{ ok: true; item: ServiceActivity; storedLocally: boolean } | { ok: false; message: string }> {
  let uploadedFileId: string | null = null;
  let uploadedFileUrl: string | null = null;

  if (input.attachment) {
    const uploaded = await uploadAttachment(input.attachment);
    uploadedFileId = uploaded.fileId;
    uploadedFileUrl = uploaded.fileUrl;
  }

  const recordPayload = {
    user_id: input.user_id,
    log_id: input.log_id,
    name: input.name.trim(),
    requested_by: input.requested_by.trim(),
    description: input.description.trim(),
    attachment_id: uploadedFileId,
    attachment_name: input.attachment?.fileName ?? null,
    latitude: input.latitude !== null ? Number(input.latitude.toFixed(6)) : null,
    longitude: input.longitude !== null ? Number(input.longitude.toFixed(6)) : null,
    activity_time: input.activity_time,
  };

  try {
    if (Platform.OS === 'web') {
      const res = await fetch('/api/activities', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(recordPayload),
      });
      const data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        tableMissing?: boolean;
        item?: ServiceActivity;
      } | null;

      if (res.ok && data?.ok && data.item) {
        return {
          ok: true,
          item: {
            ...data.item,
            attachment_uri: uploadedFileUrl ?? input.attachment?.uri ?? null,
            synced: true,
          },
          storedLocally: false,
        };
      }
    } else {
      const base = getDirectusBase();
      const res = await fetch(`${base}/items/general_service_activity`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${env.directusStaticToken}`,
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify(recordPayload),
      });
      if (res.ok) {
        const payload = (await res.json()) as { data: ServiceActivity };
        return {
          ok: true,
          item: {
            ...payload.data,
            attachment_uri: uploadedFileUrl ?? input.attachment?.uri ?? null,
            synced: true,
          },
          storedLocally: false,
        };
      }
    }
  } catch {
    // Fall through to local persistence
  }

  // Persist locally if `general_service_activity` table is not yet created or offline
  const localItem: ServiceActivity = {
    activity_id: `local-${Date.now()}`,
    user_id: input.user_id,
    log_id: input.log_id,
    name: recordPayload.name,
    requested_by: recordPayload.requested_by,
    description: recordPayload.description,
    attachment_id: uploadedFileId,
    attachment_uri: uploadedFileUrl ?? input.attachment?.uri ?? null,
    attachment_name: recordPayload.attachment_name,
    latitude: recordPayload.latitude,
    longitude: recordPayload.longitude,
    activity_time: recordPayload.activity_time,
    created_at: new Date().toISOString(),
    synced: false,
  };

  const existing = await loadLocalActivities(input.user_id);
  await saveLocalActivities(input.user_id, [localItem, ...existing]);

  return { ok: true, item: localItem, storedLocally: true };
}
