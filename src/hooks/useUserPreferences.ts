'use client';

import { useCallback, useEffect, useState } from 'react';
import { useSession } from '@/lib/auth-client';
import { useLocalStorageState } from './useClientStorage';

export interface UserPreferencesState {
  defaultSearchEngine: string;
  pinnedTools: string[];
  isLoading: boolean;
  isSynced: boolean;
  setDefaultSearchEngine: (engineId: string) => void;
  togglePinnedTool: (toolId: string) => void;
}

const LOCAL_ENGINE_KEY = 'biswas-box-search-engine';
const LOCAL_PINNED_KEY = 'biswas-box-pinned-tools';
const EMPTY_TOOLS: string[] = [];

export function useUserPreferences(): UserPreferencesState {
  const { data: session, isPending } = useSession();
  const userId = session?.user?.id ?? null;

  const [localEngine, setLocalEngine] = useLocalStorageState<string>(
    LOCAL_ENGINE_KEY,
    'google'
  );
  const [localPinned, setLocalPinned] = useLocalStorageState<string[]>(
    LOCAL_PINNED_KEY,
    EMPTY_TOOLS
  );

  const [cloudEngine, setCloudEngine] = useState<string | null>(null);
  const [cloudPinned, setCloudPinned] = useState<string[] | null>(null);
  const [fetchingForUserId, setFetchingForUserId] = useState<string | null>(null);

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;

    Promise.resolve()
      .then(() => {
        if (!cancelled) setFetchingForUserId(userId);
        return fetch('/api/preferences', { cache: 'no-store' });
      })
      .then(async (res) => {
        if (!res.ok) return null;
        return (await res.json()) as {
          defaultSearchEngine?: string;
          pinnedTools?: string[];
        };
      })
      .then((data) => {
        if (cancelled || !data) return;
        setCloudEngine(data.defaultSearchEngine || 'google');
        setCloudPinned(Array.isArray(data.pinnedTools) ? data.pinnedTools : []);
      })
      .catch(() => {
        // Keep fallback values on transient error
      })
      .finally(() => {
        if (!cancelled) setFetchingForUserId(null);
      });

    return () => {
      cancelled = true;
    };
  }, [userId]);

  const setDefaultSearchEngine = useCallback(
    (engineId: string) => {
      setLocalEngine(engineId);
      if (!userId) return;

      setCloudEngine(engineId);
      fetch('/api/preferences', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ defaultSearchEngine: engineId }),
      }).catch(() => {});
    },
    [userId, setLocalEngine]
  );

  const togglePinnedTool = useCallback(
    (toolId: string) => {
      const current = userId ? cloudPinned ?? EMPTY_TOOLS : localPinned;
      const exists = current.includes(toolId);
      const next = exists
        ? current.filter((id) => id !== toolId)
        : [...current, toolId];

      setLocalPinned(next);
      if (!userId) return;

      setCloudPinned(next);
      fetch('/api/preferences', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pinnedTools: next }),
      }).catch(() => {});
    },
    [userId, cloudPinned, localPinned, setLocalPinned]
  );

  return {
    defaultSearchEngine: userId ? cloudEngine ?? localEngine : localEngine,
    pinnedTools: userId ? cloudPinned ?? EMPTY_TOOLS : localPinned,
    isLoading: isPending || (Boolean(userId) && fetchingForUserId === userId),
    isSynced: Boolean(userId),
    setDefaultSearchEngine,
    togglePinnedTool,
  };
}
