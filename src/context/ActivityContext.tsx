import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

import {
  createActivity,
  fetchUserActivities,
  updateActivityStatus,
} from '../services/activityService';
import type {
  ActivityAttachmentDraft,
  ActivityStatus,
  CreateActivityInput,
  ServiceActivity,
} from '../types/activity';
import { getLocalDateTimeString } from '../types/attendance';
import { useAuth } from './AuthContext';
import { useOffline } from './OfflineContext';

interface ActivityContextValue {
  activities: ServiceActivity[];
  isLoading: boolean;
  refreshActivities: () => Promise<void>;
  addActivity: (
    input: CreateActivityInput
  ) => Promise<{ ok: true; item: ServiceActivity; storedLocally: boolean } | { ok: false; message: string }>;
  setActivityStatus: (
    activityId: string | number,
    status: ActivityStatus,
    newAttachments?: ActivityAttachmentDraft[]
  ) => Promise<{ ok: true } | { ok: false; message: string }>;
}

const ActivityContext = createContext<ActivityContextValue | null>(null);

export function ActivityProvider({ children }: { children: React.ReactNode }) {
  const { session } = useAuth();
  const { isOnline, syncVersion, refreshPendingCount } = useOffline();
  const [activities, setActivities] = useState<ServiceActivity[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  const refreshActivities = useCallback(async () => {
    if (!session) {
      setActivities([]);
      return;
    }
    setIsLoading(true);
    try {
      const items = await fetchUserActivities(session.user.user_id);
      // Normalize older cached activities that didn't have `status` yet
      setActivities(
        items.map((item) => ({
          ...item,
          status: item.status ?? 'pending',
          scheduled_for: item.scheduled_for ?? null,
          completed_at: item.completed_at ?? null,
        }))
      );
    } finally {
      setIsLoading(false);
    }
  }, [session]);

  useEffect(() => {
    refreshActivities();
  }, [refreshActivities, syncVersion]);

  const addActivity = useCallback(
    async (input: CreateActivityInput) => {
      const res = await createActivity(input, isOnline);
      if (res.ok) {
        setActivities((prev) => [res.item, ...prev]);
        await refreshPendingCount();
      }
      return res;
    },
    [isOnline, refreshPendingCount]
  );

  const setActivityStatus = useCallback(
    async (
      activityId: string | number,
      status: ActivityStatus,
      newAttachments: ActivityAttachmentDraft[] = []
    ): Promise<{ ok: true } | { ok: false; message: string }> => {
      if (!session) return { ok: false, message: 'Not signed in.' };

      const completedAt =
        status === 'completed' ? getLocalDateTimeString(new Date()).replace('T', ' ') : null;

      const res = await updateActivityStatus(
        {
          user_id: session.user.user_id,
          activity_id: activityId,
          status,
          completed_at: completedAt,
          newAttachments,
        },
        isOnline
      );

      if (!res.ok) {
        return { ok: false, message: res.message };
      }

      if (res.updated) {
        setActivities((prev) =>
          prev.map((a) => (String(a.activity_id) === String(activityId) ? res.updated! : a))
        );
      }
      await refreshPendingCount();
      return { ok: true };
    },
    [session, isOnline, refreshPendingCount]
  );

  const value = useMemo(
    () => ({ activities, isLoading, refreshActivities, addActivity, setActivityStatus }),
    [activities, isLoading, refreshActivities, addActivity, setActivityStatus]
  );

  return <ActivityContext.Provider value={value}>{children}</ActivityContext.Provider>;
}

export function useActivities(): ActivityContextValue {
  const ctx = useContext(ActivityContext);
  if (!ctx) {
    throw new Error('useActivities must be used inside ActivityProvider');
  }
  return ctx;
}
