import { useCallback, useEffect, useRef, useState } from 'react';
import { useFocusEffect } from 'expo-router';

interface Result<T> {
  key: string;
  data?: T;
  error?: string | null;
}

/**
 * Loads data for a screen.
 * - When the inputs change (another month, another child) the screen shows its loading
 *   state instead of the previous answer.
 * - Pull-to-refresh keeps the current data on screen while it reloads.
 * - A slow, stale response never overwrites a newer one.
 * - Refetches quietly when the screen regains focus after `staleMs` (30 s by default).
 */
export function useLoad<T>(fn: () => Promise<T>, deps: unknown[], staleMs = 30_000) {
  const key = JSON.stringify(deps);
  const [res, setRes] = useState<Result<T>>({ key: '\u0000' });
  const [refreshing, setRefreshing] = useState(false);
  const seq = useRef(0);
  const last = useRef(0);
  const fnRef = useRef(fn);
  useEffect(() => {
    fnRef.current = fn;
  });

  const run = useCallback(async (k: string) => {
    const id = ++seq.current;
    try {
      const v = await fnRef.current();
      if (id !== seq.current) return;
      last.current = Date.now();
      setRes({ key: k, data: v, error: null });
    } catch (e: any) {
      if (id !== seq.current) return;
      const message = e?.message || 'Xatolik yuz berdi';
      setRes((r) => ({ key: k, data: r.key === k ? r.data : undefined, error: message }));
    } finally {
      if (id === seq.current) setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    run(key);
  }, [key, run]);

  useFocusEffect(
    useCallback(() => {
      if (last.current && Date.now() - last.current >= staleMs) run(key);
    }, [run, key, staleMs]),
  );

  const current = res.key === key;
  return {
    data: current ? res.data : undefined,
    error: current ? (res.error ?? null) : null,
    loading: !current,
    refreshing,
    refresh: () => {
      setRefreshing(true);
      run(key);
    },
    reload: () => {
      setRes({ key: '\u0000' });
      run(key);
    },
    setData: (data: T) => setRes({ key, data, error: null }),
  };
}
