import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

import { fetchUserSosAlerts, triggerSosAlert } from '../services/sosService';
import type { CreateSosInput, SosAlert } from '../types/sos';
import { useAuth } from './AuthContext';
import { useOffline } from './OfflineContext';

interface SosContextValue {
  alerts: SosAlert[];
  modalOpen: boolean;
  openSosModal: () => void;
  closeSosModal: () => void;
  sendSos: (
    input: CreateSosInput
  ) => Promise<{ item: SosAlert; syncedImmediately: boolean }>;
  refreshAlerts: () => Promise<void>;
}

const SosContext = createContext<SosContextValue | null>(null);

export function SosProvider({ children }: { children: React.ReactNode }) {
  const { session } = useAuth();
  const { isServerReachable, syncVersion, refreshPendingCount } = useOffline();

  const [alerts, setAlerts] = useState<SosAlert[]>([]);
  const [modalOpen, setModalOpen] = useState(false);

  const refreshAlerts = useCallback(async () => {
    if (!session) {
      setAlerts([]);
      return;
    }
    const items = await fetchUserSosAlerts(session.user.user_id);
    setAlerts(items);
  }, [session]);

  useEffect(() => {
    refreshAlerts();
  }, [refreshAlerts, syncVersion]);

  const openSosModal = useCallback(() => setModalOpen(true), []);
  const closeSosModal = useCallback(() => setModalOpen(false), []);

  const sendSos = useCallback(
    async (input: CreateSosInput) => {
      const res = await triggerSosAlert(input, isServerReachable);
      setAlerts((prev) => [res.item, ...prev]);
      await refreshPendingCount();
      return res;
    },
    [isServerReachable, refreshPendingCount]
  );

  const value = useMemo(
    () => ({
      alerts,
      modalOpen,
      openSosModal,
      closeSosModal,
      sendSos,
      refreshAlerts,
    }),
    [alerts, modalOpen, openSosModal, closeSosModal, sendSos, refreshAlerts]
  );

  return <SosContext.Provider value={value}>{children}</SosContext.Provider>;
}

export function useSos(): SosContextValue {
  const ctx = useContext(SosContext);
  if (!ctx) {
    throw new Error('useSos must be used inside SosProvider');
  }
  return ctx;
}
