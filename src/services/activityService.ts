import { Platform } from 'react-native';

import { env } from '../config/env';
import type {
  ActivityAttachment,
  ActivityAttachmentDraft,
  CreateActivityInput,
  ServiceActivity,
  UpdateActivityStatusInput,
} from '../types/activity';
import {
  enqueueSyncItem,
  loadCachedActivities,
  saveCachedActivities,
} from './offlineStore';

function getDirectusBase() {
  return (env.directusBaseUrl || env.apiBaseUrl || 'http://vtc:8093').replace(/\/$/, '');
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

export async function createActivityRemote(
  input: CreateActivityInput
): Promise<
  | { ok: true; item: ServiceActivity }
  | { ok: false; tableMissing?: boolean; message: string }
> {
  const uploadedAttachments: ActivityAttachment[] = await Promise.all(
    input.attachments.map(async (draft) => {
      const uploaded = await uploadAttachment(draft);
      return {
        id: uploaded.fileId,
        uri: uploaded.fileUrl ?? draft.uri,
        name: draft.fileName,
      };
    })
  );

  const primary = uploadedAttachments[0] ?? null;

  const recordPayload = {
    user_id: input.user_id,
    log_id: input.log_id && input.log_id > 0 ? input.log_id : null,
    name: input.name.trim(),
    requested_by: input.requested_by.trim(),
    description: input.description.trim(),
    status: input.status,
    scheduled_for: input.scheduled_for,
    completed_at: input.completed_at,
    attachment_id: primary?.id ?? null,
    attachment_name:
      uploadedAttachments.length > 0
        ? uploadedAttachments.map((a) => a.name).join(', ')
        : null,
    attachments_json: uploadedAttachments.length > 0 ? JSON.stringify(uploadedAttachments) : null,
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
        message?: string;
      } | null;

      if (res.ok && data?.ok && data.item) {
        return {
          ok: true,
          item: {
            ...data.item,
            attachment_uri: primary?.uri ?? null,
            attachments: uploadedAttachments,
            synced: true,
          },
        };
      }
      if (data?.tableMissing) {
        return { ok: false, tableMissing: true, message: 'Activity table not created yet.' };
      }
      return { ok: false, message: data?.message ?? `HTTP ${res.status}` };
    }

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

    if (res.status === 403 || res.status === 404) {
      return { ok: false, tableMissing: true, message: 'Activity table not created yet.' };
    }

    if (!res.ok) {
      return { ok: false, message: `HTTP ${res.status}` };
    }

    const payload = (await res.json()) as { data: ServiceActivity };
    return {
      ok: true,
      item: {
        ...payload.data,
        attachment_uri: primary?.uri ?? null,
        attachments: uploadedAttachments,
        synced: true,
      },
    };
  } catch (error) {
    return {
      ok: false,
      message: error instanceof Error ? error.message : 'Network error',
    };
  }
}

function mergeActivities(remote: ServiceActivity[], local: ServiceActivity[]): ServiceActivity[] {
  const unsyncedLocal = local.filter((l) => !l.synced);
  return [...unsyncedLocal, ...remote].sort((a, b) =>
    b.activity_time.localeCompare(a.activity_time)
  );
}

export async function fetchUserActivities(userId: number): Promise<ServiceActivity[]> {
  const localItems = await loadCachedActivities(userId);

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
          const merged = mergeActivities(data.items, localItems);
          await saveCachedActivities(userId, merged);
          return merged;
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
      const merged = mergeActivities(remote, localItems);
      await saveCachedActivities(userId, merged);
      return merged;
    }
  } catch {
    // Offline: return cached items immediately
  }

  return localItems;
}

/**
 * Offline-first activity creation:
 * Attempts immediate sync if online; if offline or unreachable, saves immediately
 * to AsyncStorage and enqueues in the durable sync queue.
 */
export async function createActivity(
  input: CreateActivityInput,
  isOnline = true
): Promise<{ ok: true; item: ServiceActivity; storedLocally: boolean } | { ok: false; message: string }> {
  if (isOnline) {
    const remoteRes = await createActivityRemote(input);
    if (remoteRes.ok) {
      const existing = await loadCachedActivities(input.user_id);
      await saveCachedActivities(input.user_id, [remoteRes.item, ...existing]);
      return { ok: true, item: remoteRes.item, storedLocally: false };
    }
    // If table doesn't exist yet, store locally without queueing infinitely
    if (remoteRes.tableMissing) {
      const localItem = buildLocalActivity(input);
      const existing = await loadCachedActivities(input.user_id);
      await saveCachedActivities(input.user_id, [localItem, ...existing]);
      return { ok: true, item: localItem, storedLocally: true };
    }
  }

  // Offline or transient network error: save immediately locally + enqueue for auto-sync
  const localItem = buildLocalActivity(input);
  const existing = await loadCachedActivities(input.user_id);
  await saveCachedActivities(input.user_id, [localItem, ...existing]);

  await enqueueSyncItem({
    id: `act-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    type: 'ACTIVITY',
    createdAt: Date.now(),
    payload: {
      localActivityId: String(localItem.activity_id),
      input,
    },
  });

  return { ok: true, item: localItem, storedLocally: true };
}

function buildLocalActivity(input: CreateActivityInput): ServiceActivity {
  const attachments: ActivityAttachment[] = input.attachments.map((a) => ({
    id: null,
    uri: a.uri,
    name: a.fileName,
  }));
  const primary = attachments[0] ?? null;

  return {
    activity_id: `local-${Date.now()}`,
    user_id: input.user_id,
    log_id: input.log_id,
    name: input.name.trim(),
    requested_by: input.requested_by.trim(),
    description: input.description.trim(),
    status: input.status,
    scheduled_for: input.scheduled_for,
    completed_at: input.completed_at,
    attachment_id: null,
    attachment_uri: primary?.uri ?? null,
    attachment_name:
      attachments.length > 0 ? attachments.map((a) => a.name).join(', ') : null,
    attachments,
    latitude: input.latitude !== null ? Number(input.latitude.toFixed(6)) : null,
    longitude: input.longitude !== null ? Number(input.longitude.toFixed(6)) : null,
    activity_time: input.activity_time,
    created_at: new Date().toISOString(),
    synced: false,
  };
}

export async function updateActivityStatusRemote(
  input: UpdateActivityStatusInput
): Promise<
  | { ok: true; item: Partial<ServiceActivity> }
  | { ok: false; tableMissing?: boolean; message: string }
> {
  const uploadedNew: ActivityAttachment[] = await Promise.all(
    input.newAttachments.map(async (draft) => {
      const uploaded = await uploadAttachment(draft);
      return {
        id: uploaded.fileId,
        uri: uploaded.fileUrl ?? draft.uri,
        name: draft.fileName,
      };
    })
  );

  // If the activity hasn't been assigned a numeric server ID yet, skip remote PATCH
  if (typeof input.activity_id === 'string' && input.activity_id.startsWith('local-')) {
    return {
      ok: true,
      item: {
        status: input.status,
        completed_at: input.completed_at,
      },
    };
  }

  const patchPayload: Record<string, unknown> = {
    status: input.status,
    completed_at: input.completed_at,
  };
  if (uploadedNew.length > 0) {
    patchPayload.attachment_id = uploadedNew[0].id;
    patchPayload.attachment_name = uploadedNew.map((a) => a.name).join(', ');
    patchPayload.attachments_json = JSON.stringify(uploadedNew);
  }

  try {
    if (Platform.OS === 'web') {
      const res = await fetch('/api/activities', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ activity_id: input.activity_id, ...patchPayload }),
      });
      const data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        tableMissing?: boolean;
        item?: ServiceActivity;
        message?: string;
      } | null;

      if (res.ok && data?.ok && data.item) {
        return { ok: true, item: data.item };
      }
      if (data?.tableMissing) {
        return { ok: false, tableMissing: true, message: 'Activity table not created yet.' };
      }
      return { ok: false, message: data?.message ?? `HTTP ${res.status}` };
    }

    const base = getDirectusBase();
    const res = await fetch(`${base}/items/general_service_activity/${input.activity_id}`, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${env.directusStaticToken}`,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify(patchPayload),
    });

    if (res.status === 403 || res.status === 404) {
      return { ok: false, tableMissing: true, message: 'Activity table not created yet.' };
    }
    if (!res.ok) {
      return { ok: false, message: `HTTP ${res.status}` };
    }
    const payload = (await res.json()) as { data: ServiceActivity };
    return { ok: true, item: payload.data };
  } catch (error) {
    return {
      ok: false,
      message: error instanceof Error ? error.message : 'Network error',
    };
  }
}

/**
 * Offline-first task status toggle (Pending <-> Completed) with proof attachment support.
 */
export async function updateActivityStatus(
  input: UpdateActivityStatusInput,
  isOnline = true
): Promise<{ ok: true; updated: ServiceActivity | null } | { ok: false; message: string }> {
  const existing = await loadCachedActivities(input.user_id);
  const target = existing.find((a) => String(a.activity_id) === String(input.activity_id));
  if (!target) {
    return { ok: false, message: 'Activity not found.' };
  }

  const newLocalAttachments: ActivityAttachment[] = input.newAttachments.map((d) => ({
    id: null,
    uri: d.uri,
    name: d.fileName,
  }));
  const combinedAttachments = [...(target.attachments ?? []), ...newLocalAttachments];

  // Enforce: marking a task complete requires at least 1 photo attachment
  if (input.status === 'completed' && combinedAttachments.length === 0 && !target.attachment_uri) {
    return {
      ok: false,
      message: 'Please attach at least one photo to mark this task as complete.',
    };
  }

  const updatedLocal: ServiceActivity = {
    ...target,
    status: input.status,
    completed_at: input.completed_at,
    attachments: combinedAttachments,
    attachment_uri: target.attachment_uri ?? combinedAttachments[0]?.uri ?? null,
    attachment_name:
      combinedAttachments.length > 0
        ? combinedAttachments.map((a) => a.name).join(', ')
        : target.attachment_name,
    synced: false,
  };

  const nextList = existing.map((a) =>
    String(a.activity_id) === String(input.activity_id) ? updatedLocal : a
  );
  await saveCachedActivities(input.user_id, nextList);

  const isLocalOnlyId =
    typeof input.activity_id === 'string' && input.activity_id.startsWith('local-');

  if (!isLocalOnlyId) {
    if (isOnline) {
      const remoteRes = await updateActivityStatusRemote(input);
      if (remoteRes.ok) {
        const syncedItem: ServiceActivity = { ...updatedLocal, synced: true };
        await saveCachedActivities(
          input.user_id,
          nextList.map((a) =>
            String(a.activity_id) === String(input.activity_id) ? syncedItem : a
          )
        );
        return { ok: true, updated: syncedItem };
      }
      if (!remoteRes.tableMissing) {
        await enqueueSyncItem({
          id: `act-upd-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          type: 'ACTIVITY_UPDATE',
          createdAt: Date.now(),
          payload: { input },
        });
      }
    } else {
      await enqueueSyncItem({
        id: `act-upd-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        type: 'ACTIVITY_UPDATE',
        createdAt: Date.now(),
        payload: { input },
      });
    }
  }

  return { ok: true, updated: updatedLocal };
}
