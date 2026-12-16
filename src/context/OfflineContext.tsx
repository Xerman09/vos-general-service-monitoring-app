import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { AppState, Platform } from 'react-native';
import NetInfo from '@react-native-community/netinfo';

import { loadSyncQueue } from '../services/offlineStore';
import { runOfflineSync } from '../services/syncEngine';

interface OfflineContextValue {
  isOnline: boolean;
  isSyncing: boolean;
  pendingCount: number;
  lastSyncedAt: number | null;
  syncVersion: number;
  triggerSync: () => Promise<void>;
  refreshPendingCount: () => Promise<void>;
}

const OfflineContext = createContext<OfflineContextValue | null>(null);

export function OfflineProvider({ children }: { children: React.ReactNode }) {
  const [isOnline, setIsOnline] = useState(true);
  const [isSyncing, setIsSyncing] = useState(false);
  const [pendingCount, setPendingCount] = useState(0);
  const [lastSyncedAt, setLastSyncedAt] = useState<number | null>(null);
  const [syncVersion, setSyncVersion] = useState(0);

  const wasOnlineRef = useRef(true);

  const refreshPendingCount = useCallback(async () => {
    const queue = await loadSyncQueue();
    setPendingCount(queue.length);
  }, []);

  const triggerSync = useCallback(async () => {
    setIsSyncing(true);
    try {
      const result = await runOfflineSync();
      setPendingCount(result.remainingCount);
      if (result.syncedCount > 0) {
        setLastSyncedAt(Date.now());
        setSyncVersion((v) => v + 1);
      }
    } finally {
      setIsSyncing(false);
    }
  }, []);

  // Hydrate pending count on mount
  useEffect(() => {
    refreshPendingCount();
  }, [refreshPendingCount]);

  // Monitor network connectivity (Native NetInfo + Web online/offline)
  useEffect(() => {
    const unsubscribe = NetInfo.addEventListener((state) => {
      const connected = Boolean(state.isConnected && state.isInternetReachable !== false);
      const prev = wasOnlineRef.current;
      wasOnlineRef.current = connected;
      setIsOnline(connected);

      if (!prev && connected) {
        triggerSync();
      }
    });

    let onWebOnline: (() => void) | null = null;
    let onWebOffline: (() => void) | null = null;
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      setIsOnline(window.navigator.onLine);
      wasOnlineRef.current = window.navigator.onLine;
      onWebOnline = () => {
        wasOnlineRef.current = true;
        setIsOnline(true);
        triggerSync();
      };
      onWebOffline = () => {
        wasOnlineRef.current = false;
        setIsOnline(false);
      };
      window.addEventListener('online', onWebOnline);
      window.addEventListener('offline', onWebOffline);
    }

    return () => {
      unsubscribe();
      if (Platform.OS === 'web' && typeof window !== 'undefined') {
        if (onWebOnline) window.removeEventListener('online', onWebOnline);
        if (onWebOffline) window.removeEventListener('offline', onWebOffline);
      }
    };
  }, [triggerSync]);

  // Also sync whenever the app returns to foreground while online
  useEffect(() => {
    const sub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active' && wasOnlineRef.current) {
        triggerSync();
      }
    });
    return () => sub.remove();
  }, [triggerSync]);

  // Periodic background retry every 30s if online and queue has pending items
  useEffect(() => {
    if (!isOnline || pendingCount === 0) return;
    const timer = setInterval(() => {
      triggerSync();
    }, 30000);
    return () => clearInterval(timer);
  }, [isOnline, pendingCount, triggerSync]);

  const value = useMemo(
    () => ({
      isOnline,
      isSyncing,
      pendingCount,
      lastSyncedAt,
      syncVersion,
      triggerSync,
      refreshPendingCount,
    }),
    [isOnline, isSyncing, pendingCount, lastSyncedAt, syncVersion, triggerSync, refreshPendingCount]
  );

  return <OfflineContext.Provider value={value}>{children}</OfflineContext.Provider>;
}

export function useOffline(): OfflineContextValue {
  const ctx = useContext(OfflineContext);
  if (!ctx) {
    throw new Error('useOffline must be used inside OfflineProvider');
  }
  return ctx;
}
