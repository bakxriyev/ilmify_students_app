import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { api, session, slimUser, type Session, type User } from './api';
import type { Role } from './config';
import { resetStories } from './feed';
import { resetFeatures } from './lms';
import { ACCENT } from '@/ui/theme';

interface AuthValue {
  ready: boolean;
  session: Session | null;
  role: Role | null;
  user: User | null;
  accent: (typeof ACCENT)[Role];
  signIn: (role: Role, phone: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  setUser: (u: User) => void;
}

const Ctx = createContext<AuthValue | null>(null);

export function AuthProvider({ children, fallbackRole }: { children: ReactNode; fallbackRole: Role }) {
  const [ready, setReady] = useState(false);
  const [s, setS] = useState<Session | null>(null);

  useEffect(() => {
    session.load().then((loaded) => {
      setS(loaded);
      setReady(true);
    });
  }, []);

  const signOut = useCallback(async () => {
    const was = session.get();
    if (was?.role === 'student') api.logoutStudent().catch(() => {});
    await session.save(null);
    resetStories();
    resetFeatures();
    setS(null);
  }, []);

  useEffect(() => {
    session.onExpired(() => {
      session.save(null).then(() => setS(null));
    });
    return () => session.onExpired(null);
  }, []);

  const signIn = useCallback(async (role: Role, phone: string, password: string) => {
    const next = await api.login(role, phone, password);
    await session.save(next);
    resetFeatures();
    setS(next);
  }, []);

  const setUser = useCallback((u: User) => {
    const cur = session.get();
    if (!cur) return;
    const next = { ...cur, user: slimUser({ ...cur.user, ...u, center: (u as any).center ?? (cur.user as any).center }) };
    session.save(next);
    setS(next);
  }, []);

  const value = useMemo<AuthValue>(
    () => ({
      ready,
      session: s,
      role: s?.role ?? null,
      user: s?.user ?? null,
      accent: ACCENT[s?.role ?? fallbackRole],
      signIn,
      signOut,
      setUser,
    }),
    [ready, s, fallbackRole, signIn, signOut, setUser],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useAuth outside AuthProvider');
  return v;
}

/** For screens inside a role's tab group: the session is guaranteed there. */
export function useMe() {
  const a = useAuth();
  if (!a.session) throw new Error('No session');
  return { ...a, session: a.session, user: a.session.user, role: a.session.role, id: a.session.user.id };
}
