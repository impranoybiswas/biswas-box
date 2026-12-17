'use client';

import { useEffect, useRef } from 'react';
import { useSearchParams } from 'next/navigation';

interface TabQuerySyncProps<T extends string> {
  paramKey: string;
  validValues: readonly T[];
  onSync: (value: T) => void;
}

/**
 * Syncs URL query parameter changes (?tab= or ?mode=) into a tool page's active tab state
 * without requiring the whole tool page to suspend during prerendering.
 */
export function TabQuerySync<T extends string>({
  paramKey,
  validValues,
  onSync,
}: TabQuerySyncProps<T>) {
  const searchParams = useSearchParams();
  const raw = searchParams.get(paramKey);
  const lastAppliedRef = useRef<string | null>(null);

  useEffect(() => {
    if (!raw || raw === lastAppliedRef.current) return;
    if (!(validValues as readonly string[]).includes(raw)) return;

    lastAppliedRef.current = raw;
    let active = true;
    Promise.resolve().then(() => {
      if (active) onSync(raw as T);
    });
    return () => {
      active = false;
    };
  }, [raw, validValues, onSync]);

  return null;
}
