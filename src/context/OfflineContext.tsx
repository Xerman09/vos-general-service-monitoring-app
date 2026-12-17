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

import { env } from '../config/env';
import { loadSyncQueue } from '../services/offlineStore';
import { runOfflineSync } from '../services/syncEngine';

const SERVER_PING_TIMEOUT_MS = 3500;
const AUTO_SYNC_POLL_MS = 10000; // Retry failed syncs / probe server every 10s

async function pingVosServer(): Promise<boolean> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), SERVER_PING_TIMEOUT_MS);

  try {
    if (Platform.OS === 'web') {
      const res = await fetch('/api/health', { signal: controller.signal });
      if (!res.ok) return false;
      const data = (await res.json().catch(() => null)) as { reachable?: boolean } | null;
      return Boolean(data?.reachable);
    }

    const base = (env.directusBaseUrl || env.apiBaseUrl || 'http://vtc:8093').replace(/\/$/, '');
    const res = await fetch(`${base}/server/ping`, {
      method: 'GET',
      signal: controller.signal,
    });
    return res.ok;
  } catch {
    return false;
  } finally {
    clearTimeout(timeout);
  }
}

interface OfflineContextValue {
  isOnline: boolean;
  isServerReachable: boolean;
  isSyncing: boolean;
  pendingCount: number;
  lastSyncedAt: number | null;
  syncVersion: number;
  triggerSync: () => Promise<void>;
  forceSync: () => Promise<void>;
  refreshPendingCount: () => Promise<void>;
}

const OfflineContext = createContext<OfflineContextValue | null>(null);

export function OfflineProvider({ children }: { children: React.ReactNode }) {
  const [isOnline, setIsOnline] = useState(true);
  const [isServerReachable, setIsServerReachable] = useState(true);
  const [isSyncing, setIsSyncing] = useState(false);
  const [pendingCount, setPendingCount] = useState(0);
  const [lastSyncedAt, setLastSyncedAt] = useState<number | null>(null);
  const [syncVersion, setSyncVersion] = useState(0);

  const wasServerReachableRef = useRef(false);
  const isOnlineRef = useRef(true);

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
      if (result.hadErrors) {
        setIsServerReachable(false);
        wasServerReachableRef.current = false;
      }
    } finally {
      setIsSyncing(false);
    }
  }, []);

  /**
   * Manual Force Sync: unconditionally re-probes the VOS server, attempts to flush
   * every queued item immediately, and triggers a fresh reload of Attendance, Tasks, and SOS.
   */
  const forceSync = useCallback(async () => {
    setIsSyncing(true);
    try {
      const reachable = await pingVosServer();
      wasServerReachableRef.current = reachable;
      setIsServerReachable(reachable);
      if (reachable) {
        setIsOnline(true);
        isOnlineRef.current = true;
      }

      const result = await runOfflineSync();
      setPendingCount(result.remainingCount);
      if (result.syncedCount > 0 || reachable) {
        setLastSyncedAt(Date.now());
        setSyncVersion((v) => v + 1);
      }
      if (result.hadErrors && !reachable) {
        setIsServerReachable(false);
        wasServerReachableRef.current = false;
      }
    } finally {
      setIsSyncing(false);
    }
  }, []);

  /**
   * Checks real connectivity to the VOS server (`http://vtc:8093`) and
   * automatically flushes the offline queue the instant the server is reachable.
   */
  const checkServerAndAutoSync = useCallback(async () => {
    if (!isOnlineRef.current) {
      setIsServerReachable(false);
      wasServerReachableRef.current = false;
      return;
    }

    const reachable = await pingVosServer();
    const prevReachable = wasServerReachableRef.current;
    wasServerReachableRef.current = reachable;
    setIsServerReachable(reachable);

    if (reachable) {
      const queue = await loadSyncQueue();
      setPendingCount(queue.length);
      if (queue.length > 0 || !prevReachable) {
        await triggerSync();
      }
    }
  }, [triggerSync]);

  // Initial hydrate & server probe
  useEffect(() => {
    refreshPendingCount();
    checkServerAndAutoSync();
  }, [refreshPendingCount, checkServerAndAutoSync]);

  // Listen to ALL network changes (including Wi-Fi <-> Cellular interface switches)
  useEffect(() => {
    const unsubscribe = NetInfo.addEventListener((state) => {
      const connected = Boolean(state.isConnected);
      isOnlineRef.current = connected;
      setIsOnline(connected);

      if (connected) {
        checkServerAndAutoSync();
      } else {
        setIsServerReachable(false);
        wasServerReachableRef.current = false;
      }
    });

    let onWebOnline: (() => void) | null = null;
    let onWebOffline: (() => void) | null = null;
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      isOnlineRef.current = window.navigator.onLine;
      setIsOnline(window.navigator.onLine);
      onWebOnline = () => {
        isOnlineRef.current = true;
        setIsOnline(true);
        checkServerAndAutoSync();
      };
      onWebOffline = () => {
        isOnlineRef.current = false;
        setIsOnline(false);
        setIsServerReachable(false);
        wasServerReachableRef.current = false;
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
  }, [checkServerAndAutoSync]);

  // Probe server & auto-sync whenever the app returns to the foreground
  useEffect(() => {
    const sub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        checkServerAndAutoSync();
      }
    });
    return () => sub.remove();
  }, [checkServerAndAutoSync]);

  // Whenever server is unreachable OR items remain queued, probe & auto-resync every 10s
  useEffect(() => {
    if (isServerReachable && pendingCount === 0) return;
    const timer = setInterval(() => {
      checkServerAndAutoSync();
    }, AUTO_SYNC_POLL_MS);
    return () => clearInterval(timer);
  }, [isServerReachable, pendingCount, checkServerAndAutoSync]);

  const value = useMemo(
    () => ({
      isOnline,
      isServerReachable,
      isSyncing,
      pendingCount,
      lastSyncedAt,
      syncVersion,
      triggerSync,
      forceSync,
      refreshPendingCount,
    }),
    [
      isOnline,
      isServerReachable,
      isSyncing,
      pendingCount,
      lastSyncedAt,
      syncVersion,
      triggerSync,
      forceSync,
      refreshPendingCount,
    ]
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
