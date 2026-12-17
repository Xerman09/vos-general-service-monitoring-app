import { createActivityRemote, updateActivityStatusRemote } from './activityService';
import { punchAttendance, recordGpsMovementBatch } from './attendanceService';
import {
  loadCachedActivities,
  loadCachedAttendance,
  loadCachedSosAlerts,
  loadSyncQueue,
  remapLogIdInQueue,
  saveCachedActivities,
  saveCachedAttendance,
  saveCachedSosAlerts,
  saveSyncQueue,
  type OfflineQueueItem,
} from './offlineStore';
import { sendSosAlertRemote } from './sosService';

export interface SyncRunResult {
  syncedCount: number;
  remainingCount: number;
  hadErrors: boolean;
  lastError: string | null;
}

let activeSyncPromise: Promise<SyncRunResult> | null = null;

/**
 * Flushes the durable offline queue cleanly:
 * - Maps temporary offline `log_id` values (< 0) to real server `log_id` once TIME_IN syncs.
 * - Avoids head-of-line blocking: one failing item does not stall unrelated items behind it.
 * - Drops already-completed duplicate punches (HTTP 409) so they don't loop forever.
 */
export function runOfflineSync(): Promise<SyncRunResult> {
  if (activeSyncPromise) return activeSyncPromise;

  activeSyncPromise = (async () => {
    let queue = await loadSyncQueue();
    if (queue.length === 0) {
      return { syncedCount: 0, remainingCount: 0, hadErrors: false, lastError: null };
    }

    let syncedCount = 0;
    let hadErrors = false;
    let lastError: string | null = null;
    const remaining: OfflineQueueItem[] = [];
    const failedTempLogIds = new Set<number>();

    for (let i = 0; i < queue.length; i++) {
      const item = queue[i];

      if (item.type === 'PUNCH') {
        const p = item.payload;

        // If this TIME_OUT depends on an unsynced TIME_IN that just failed, keep it queued
        if (p.action === 'TIME_OUT' && p.tempLogId < 0 && failedTempLogIds.has(p.tempLogId)) {
          remaining.push(item);
          continue;
        }

        const res = await punchAttendance({
          action: p.action,
          userId: p.userId,
          departmentId: p.departmentId,
          logDate: p.logDate,
          timestamp: p.timestamp,
          latitude: p.latitude,
          longitude: p.longitude,
          logId: p.tempLogId > 0 ? p.tempLogId : undefined,
        });

        if (!res.ok) {
          // If shift is already completed on the server, don't retry forever
          if (res.message.toLowerCase().includes('already completed')) {
            continue;
          }
          hadErrors = true;
          lastError = res.message;
          if (p.tempLogId < 0) failedTempLogIds.add(p.tempLogId);
          remaining.push(item);
          continue;
        }

        syncedCount++;

        if (p.tempLogId < 0 && res.log.log_id > 0) {
          const rest = remapLogIdInQueue(queue.slice(i + 1), p.tempLogId, res.log.log_id);
          queue = [...queue.slice(0, i + 1), ...rest];

          const cached = await loadCachedAttendance(p.userId, p.logDate);
          if (cached) {
            await saveCachedAttendance(p.userId, p.logDate, {
              ...cached,
              log: res.log,
              trail: cached.trail.map((pt) =>
                pt.logId === p.tempLogId ? { ...pt, logId: res.log.log_id } : pt
              ),
              updatedAt: Date.now(),
            });
          }
        } else {
          const cached = await loadCachedAttendance(p.userId, p.logDate);
          if (cached) {
            await saveCachedAttendance(p.userId, p.logDate, {
              ...cached,
              log: res.log,
              updatedAt: Date.now(),
            });
          }
        }
        continue;
      }

      if (item.type === 'GPS_BATCH') {
        const validPoints = item.payload.points.filter((pt) => pt.logId > 0);
        if (validPoints.length === 0) {
          remaining.push(item);
          continue;
        }

        const res = await recordGpsMovementBatch(
          validPoints.map(({ logId, latitude, longitude, capturedAt }) => ({
            logId,
            latitude,
            longitude,
            capturedAt,
          }))
        );

        if (!res.ok) {
          hadErrors = true;
          lastError = res.message;
          remaining.push(item);
          continue;
        }

        syncedCount++;

        const cached = await loadCachedAttendance(item.payload.userId, item.payload.logDate);
        if (cached) {
          const syncedTempIds = new Set(validPoints.map((pt) => pt.tempId));
          await saveCachedAttendance(item.payload.userId, item.payload.logDate, {
            ...cached,
            trail: cached.trail.map((pt) =>
              syncedTempIds.has(pt.id) ? { ...pt, synced: true } : pt
            ),
            updatedAt: Date.now(),
          });
        }
        continue;
      }

      if (item.type === 'ACTIVITY') {
        const remoteRes = await createActivityRemote(item.payload.input);
        if (remoteRes.ok) {
          syncedCount++;
          const cachedActs = await loadCachedActivities(item.payload.input.user_id);
          await saveCachedActivities(
            item.payload.input.user_id,
            cachedActs.map((a) =>
              String(a.activity_id) === item.payload.localActivityId ? remoteRes.item : a
            )
          );
        } else if (remoteRes.tableMissing) {
          continue;
        } else {
          hadErrors = true;
          lastError = remoteRes.message;
          remaining.push(item);
        }
        continue;
      }

      if (item.type === 'ACTIVITY_UPDATE') {
        const remoteRes = await updateActivityStatusRemote(item.payload.input);
        if (remoteRes.ok) {
          syncedCount++;
          const cachedActs = await loadCachedActivities(item.payload.input.user_id);
          await saveCachedActivities(
            item.payload.input.user_id,
            cachedActs.map((a) =>
              String(a.activity_id) === String(item.payload.input.activity_id)
                ? { ...a, ...remoteRes.item, synced: true }
                : a
            )
          );
        } else if (remoteRes.tableMissing) {
          continue;
        } else {
          hadErrors = true;
          lastError = remoteRes.message;
          remaining.push(item);
        }
        continue;
      }

      if (item.type === 'SOS') {
        const remoteRes = await sendSosAlertRemote(item.payload.input);
        if (remoteRes.ok) {
          syncedCount++;
          const cachedSos = await loadCachedSosAlerts(item.payload.input.user_id);
          await saveCachedSosAlerts(
            item.payload.input.user_id,
            cachedSos.map((s) =>
              String(s.sos_id) === item.payload.localSosId ? remoteRes.item : s
            )
          );
        } else if (remoteRes.tableMissing) {
          continue;
        } else {
          hadErrors = true;
          lastError = remoteRes.message;
          remaining.push(item);
        }
      }
    }

    await saveSyncQueue(remaining);
    return {
      syncedCount,
      remainingCount: remaining.length,
      hadErrors,
      lastError,
    };
  })().finally(() => {
    activeSyncPromise = null;
  });

  return activeSyncPromise;
}
