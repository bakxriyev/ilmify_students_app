import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { api, type Student } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { storage } from '@/lib/storage';

interface ChildValue {
  kids: Student[];
  child: Student | null;
  select: (id: string) => void;
  loading: boolean;
  error: string | null;
  reload: () => Promise<void>;
}

const Ctx = createContext<ChildValue>({
  kids: [],
  child: null,
  select: () => {},
  loading: false,
  error: null,
  reload: async () => {},
});

interface Loaded {
  owner: string;
  kids: Student[];
  error: string | null;
  /** Child chosen last time, remembered across launches. */
  pick?: string | null;
}

const pickKey = (parentId: string) => `ilmify.child.${parentId}`;

/** A parent picks a child once; every tab (home, attendance, payments) follows that choice. */
export function ChildProvider({ children }: { children: ReactNode }) {
  const { role, user } = useAuth();
  const parentId = role === 'parent' && user ? String(user.id) : null;
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [selected, setSelected] = useState<string | null>(null);

  const reload = useCallback(async () => {
    if (!parentId) return;
    try {
      const list = await api.children(parentId);
      setLoaded((cur) => ({ owner: parentId, kids: list, error: null, pick: cur?.pick }));
    } catch (e: any) {
      const error = e?.message ?? 'Xatolik';
      setLoaded((cur) => ({ owner: parentId, kids: cur?.owner === parentId ? cur.kids : [], error }));
    }
  }, [parentId]);

  useEffect(() => {
    if (!parentId) return;
    let alive = true;
    Promise.all([api.children(parentId), storage.get(pickKey(parentId)).catch(() => null)])
      .then(([list, pick]) => alive && setLoaded({ owner: parentId, kids: list, error: null, pick }))
      .catch((e) => alive && setLoaded({ owner: parentId, kids: [], error: e?.message ?? 'Xatolik' }));
    return () => {
      alive = false;
    };
  }, [parentId]);

  const value = useMemo<ChildValue>(() => {
    const mine = parentId && loaded?.owner === parentId ? loaded : null;
    const kids = mine?.kids ?? [];
    const want = selected ?? mine?.pick ?? null;
    const child = kids.find((k) => String(k.id) === want) ?? kids[0] ?? null;
    return {
      kids,
      child,
      select: (id: string) => {
        setSelected(id);
        if (parentId) storage.set(pickKey(parentId), id).catch(() => {});
      },
      loading: !!parentId && !mine,
      error: mine?.error ?? null,
      reload,
    };
  }, [parentId, loaded, selected, reload]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useChild = () => useContext(Ctx);
