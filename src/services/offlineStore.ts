import AsyncStorage from '@react-native-async-storage/async-storage';

import type {
  CreateActivityInput,
  ServiceActivity,
  UpdateActivityStatusInput,
} from '../types/activity';
import type { AttendanceLog, MovementPoint, TrackingGapEvent } from '../types/attendance';
import type { CreateSosInput, SosAlert } from '../types/sos';

const QUEUE_KEY = 'vos_offline_sync_queue_v1';
const ATTENDANCE_CACHE_PREFIX = 'vos_attendance_cache_v1_';
const ATTENDANCE_HISTORY_PREFIX = 'vos_attendance_history_v1_';
const ACTIVITIES_CACHE_PREFIX = 'vos_activities_cache_v1_';
const SOS_CACHE_PREFIX = 'vos_sos_cache_v1_';

export type OfflineQueueItem =
  | {
      id: string;
      type: 'PUNCH';
      createdAt: number;
      payload: {
        action: 'TIME_IN' | 'TIME_OUT';
        userId: number;
        departmentId: number;
        logDate: string;
        timestamp: string;
        latitude: number;
        longitude: number;
        tempLogId: number; // negative number when created offline, positive when real
      };
    }
  | {
      id: string;
      type: 'GPS_BATCH';
      createdAt: number;
      payload: {
        userId: number;
        logDate: string;
        points: {
          tempId: string;
          logId: number;
          latitude: number;
          longitude: number;
          capturedAt: string;
        }[];
      };
    }
  | {
      id: string;
      type: 'ACTIVITY';
      createdAt: number;
      payload: {
        localActivityId: string;
        input: CreateActivityInput;
      };
    }
  | {
      id: string;
      type: 'ACTIVITY_UPDATE';
      createdAt: number;
      payload: {
        input: UpdateActivityStatusInput;
      };
    }
  | {
      id: string;
      type: 'SOS';
      createdAt: number;
      payload: {
        localSosId: string;
        input: CreateSosInput;
      };
    };

export interface CachedAttendanceState {
  log: AttendanceLog | null;
  trail: MovementPoint[];
  gaps?: TrackingGapEvent[];
  lastHeartbeatAt?: number | null;
  updatedAt: number;
}

export async function loadSyncQueue(): Promise<OfflineQueueItem[]> {
  try {
    const raw = await AsyncStorage.getItem(QUEUE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as OfflineQueueItem[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function saveSyncQueue(items: OfflineQueueItem[]): Promise<void> {
  try {
    await AsyncStorage.setItem(QUEUE_KEY, JSON.stringify(items));
  } catch {
    // Ignore storage quota errors
  }
}

export async function enqueueSyncItem(
  item: OfflineQueueItem,
  options?: { highPriority?: boolean }
): Promise<OfflineQueueItem[]> {
  const queue = await loadSyncQueue();
  const next = options?.highPriority ? [item, ...queue] : [...queue, item];
  await saveSyncQueue(next);
  return next;
}

export async function loadCachedAttendance(
  userId: number,
  logDate: string
): Promise<CachedAttendanceState | null> {
  try {
    const raw = await AsyncStorage.getItem(`${ATTENDANCE_CACHE_PREFIX}${userId}_${logDate}`);
    if (!raw) return null;
    return JSON.parse(raw) as CachedAttendanceState;
  } catch {
    return null;
  }
}

export async function saveCachedAttendance(
  userId: number,
  logDate: string,
  state: CachedAttendanceState
): Promise<void> {
  try {
    await AsyncStorage.setItem(
      `${ATTENDANCE_CACHE_PREFIX}${userId}_${logDate}`,
      JSON.stringify(state)
    );
  } catch {
    // Ignore storage errors
  }
}

export async function loadCachedAttendanceHistory(userId: number): Promise<AttendanceLog[]> {
  try {
    const raw = await AsyncStorage.getItem(`${ATTENDANCE_HISTORY_PREFIX}${userId}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as AttendanceLog[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function saveCachedAttendanceHistory(
  userId: number,
  items: AttendanceLog[]
): Promise<void> {
  try {
    await AsyncStorage.setItem(
      `${ATTENDANCE_HISTORY_PREFIX}${userId}`,
      JSON.stringify(items.slice(0, 60))
    );
  } catch {
    // Ignore storage errors
  }
}

export async function loadCachedActivities(userId: number): Promise<ServiceActivity[]> {
  try {
    const raw = await AsyncStorage.getItem(`${ACTIVITIES_CACHE_PREFIX}${userId}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as ServiceActivity[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function saveCachedActivities(
  userId: number,
  items: ServiceActivity[]
): Promise<void> {
  try {
    await AsyncStorage.setItem(
      `${ACTIVITIES_CACHE_PREFIX}${userId}`,
      JSON.stringify(items.slice(0, 100))
    );
  } catch {
    // Ignore storage errors
  }
}

export async function loadCachedSosAlerts(userId: number): Promise<SosAlert[]> {
  try {
    const raw = await AsyncStorage.getItem(`${SOS_CACHE_PREFIX}${userId}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as SosAlert[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function saveCachedSosAlerts(userId: number, items: SosAlert[]): Promise<void> {
  try {
    await AsyncStorage.setItem(
      `${SOS_CACHE_PREFIX}${userId}`,
      JSON.stringify(items.slice(0, 50))
    );
  } catch {
    // Ignore storage errors
  }
}

/**
 * Replaces a temporary negative offline `log_id` with the real server `log_id`
 * across all pending queue items and the cached attendance state.
 */
export function remapLogIdInQueue(
  queue: OfflineQueueItem[],
  tempLogId: number,
  realLogId: number
): OfflineQueueItem[] {
  return queue.map((item) => {
    if (item.type === 'PUNCH' && item.payload.tempLogId === tempLogId) {
      return { ...item, payload: { ...item.payload, tempLogId: realLogId } };
    }
    if (item.type === 'GPS_BATCH') {
      return {
        ...item,
        payload: {
          ...item.payload,
          points: item.payload.points.map((p) =>
            p.logId === tempLogId ? { ...p, logId: realLogId } : p
          ),
        },
      };
    }
    if (item.type === 'ACTIVITY' && item.payload.input.log_id === tempLogId) {
      return {
        ...item,
        payload: {
          ...item.payload,
          input: { ...item.payload.input, log_id: realLogId },
        },
      };
    }
    return item;
  });
}
