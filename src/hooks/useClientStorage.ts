'use client';

import { useCallback, useSyncExternalStore } from 'react';

const emptySubscribe = () => () => {};

/**
 * Returns false during SSR/prerender and true on the client after hydration,
 * without triggering synchronous setState inside an effect.
 */
export function useMounted(): boolean {
  return useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
}

// --- Shared LocalStorage External Store ---

const storageListeners = new Map<string, Set<() => void>>();
const parsedCache = new Map<string, { raw: string | null; parsed: unknown }>();

function subscribeStorageKey(key: string, listener: () => void): () => void {
  let set = storageListeners.get(key);
  if (!set) {
    set = new Set();
    storageListeners.set(key, set);
  }
  set.add(listener);

  const handleNativeStorage = (e: StorageEvent) => {
    if (e.key === key || e.key === null) {
      parsedCache.delete(key);
      listener();
    }
  };
  window.addEventListener('storage', handleNativeStorage);

  return () => {
    set?.delete(listener);
    if (set && set.size === 0) {
      storageListeners.delete(key);
    }
    window.removeEventListener('storage', handleNativeStorage);
  };
}

function notifyStorageKey(key: string) {
  parsedCache.delete(key);
  const set = storageListeners.get(key);
  if (set) {
    set.forEach((listener) => listener());
  }
}

export function useLocalStorageState<T>(
  key: string,
  defaultValue: T
): [T, (next: T | ((prev: T) => T)) => void] {
  const getSnapshot = useCallback((): T => {
    try {
      const raw = localStorage.getItem(key);
      if (raw === null) return defaultValue;
      const cached = parsedCache.get(key);
      if (cached && cached.raw === raw) {
        return cached.parsed as T;
      }
      const parsed = JSON.parse(raw) as T;
      parsedCache.set(key, { raw, parsed });
      return parsed;
    } catch {
      return defaultValue;
    }
  }, [key, defaultValue]);

  const subscribe = useCallback(
    (listener: () => void) => subscribeStorageKey(key, listener),
    [key]
  );

  const value = useSyncExternalStore(subscribe, getSnapshot, () => defaultValue);

  const setValue = useCallback(
    (next: T | ((prev: T) => T)) => {
      const current = getSnapshot();
      const resolved =
        typeof next === 'function' ? (next as (prev: T) => T)(current) : next;
      try {
        const serialized = JSON.stringify(resolved);
        localStorage.setItem(key, serialized);
        parsedCache.set(key, { raw: serialized, parsed: resolved });
      } catch {
        // Ignore storage quota / privacy errors
      }
      notifyStorageKey(key);
    },
    [key, getSnapshot]
  );

  return [value, setValue];
}

// --- Shared Live Clock External Store (1s resolution) ---

let currentClockSecond = 0;
let clockInterval: ReturnType<typeof setInterval> | null = null;
const clockListeners = new Set<() => void>();

function subscribeClock(listener: () => void): () => void {
  if (currentClockSecond === 0) {
    currentClockSecond = Math.floor(Date.now() / 1000) * 1000;
  }
  clockListeners.add(listener);

  if (!clockInterval) {
    clockInterval = setInterval(() => {
      currentClockSecond = Math.floor(Date.now() / 1000) * 1000;
      clockListeners.forEach((l) => l());
    }, 1000);
  }

  return () => {
    clockListeners.delete(listener);
    if (clockListeners.size === 0 && clockInterval) {
      clearInterval(clockInterval);
      clockInterval = null;
    }
  };
}

export function useLiveClockMs(): number | null {
  return useSyncExternalStore(
    subscribeClock,
    () => {
      if (currentClockSecond === 0) {
        currentClockSecond = Math.floor(Date.now() / 1000) * 1000;
      }
      return currentClockSecond;
    },
    () => null
  );
}

// --- Dark Theme External Store ---

const themeListeners = new Set<() => void>();

function subscribeTheme(listener: () => void): () => void {
  themeListeners.add(listener);
  return () => {
    themeListeners.delete(listener);
  };
}

export function useDarkTheme(): [boolean, () => void] {
  const isDark = useSyncExternalStore(
    subscribeTheme,
    () => document.documentElement.classList.contains('dark'),
    () => false
  );

  const toggleTheme = useCallback(() => {
    const currentlyDark = document.documentElement.classList.contains('dark');
    const nextDark = !currentlyDark;
    document.documentElement.classList.toggle('dark', nextDark);
    try {
      localStorage.setItem('biswas-box-theme', nextDark ? 'dark' : 'light');
    } catch {
      // Ignore storage errors
    }
    themeListeners.forEach((l) => l());
  }, []);

  return [isDark, toggleTheme];
}
