import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

import { createActivity, fetchUserActivities } from '../services/activityService';
import type { CreateActivityInput, ServiceActivity } from '../types/activity';
import { useAuth } from './AuthContext';
import { useOffline } from './OfflineContext';

interface ActivityContextValue {
  activities: ServiceActivity[];
  isLoading: boolean;
  refreshActivities: () => Promise<void>;
  addActivity: (
    input: CreateActivityInput
  ) => Promise<{ ok: true; item: ServiceActivity; storedLocally: boolean } | { ok: false; message: string }>;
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
      setActivities(items);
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

  const value = useMemo(
    () => ({ activities, isLoading, refreshActivities, addActivity }),
    [activities, isLoading, refreshActivities, addActivity]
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
