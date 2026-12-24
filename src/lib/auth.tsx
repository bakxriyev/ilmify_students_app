import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';
import { api, session, slimUser, type Session, type User } from './api';
import type { Role } from './config';
import { resetStories } from './feed';
import { resetFeatures } from './lms';
import { dropPush } from './notify';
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
  /** Set right after a successful sign-in, while the entrance plays over the app. */
  welcome: { role: Role; name: string } | null;
  /** The entrance covers the screen: swap the sign-in screen for the app under it. */
  enter: () => void;
  endWelcome: () => void;
}

const Ctx = createContext<AuthValue | null>(null);

export function AuthProvider({ children, fallbackRole }: { children: ReactNode; fallbackRole: Role }) {
  const [ready, setReady] = useState(false);
  const [s, setS] = useState<Session | null>(null);
  const [pending, setPending] = useState<Session | null>(null);

  useEffect(() => {
    session.load().then((loaded) => {
      setS(loaded);
      setReady(true);
    });
  }, []);

  const signOut = useCallback(async () => {
    const was = session.get();
    await dropPush();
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
    // The app itself opens in enter(), once the entrance covers the screen.
    setPending(next);
  }, []);

  const enter = useCallback(() => setS(session.get()), []);
  const endWelcome = useCallback(() => setPending(null), []);

  const setUser = useCallback((u: User) => {
    const cur = session.get();
    if (!cur) return;
    const next = { ...cur, user: slimUser({ ...cur.user, ...u, center: (u as any).center ?? (cur.user as any).center }) };
    session.save(next);
    setS(next);
  }, []);

  // The center may put a photo on the profile or correct a name: seen on the next open, without signing in again.
  const who = s ? `${s.role}:${s.user.id}` : null;
  const seenAt = useRef(0);
  useEffect(() => {
    if (!who) return;
    const look = () => {
      if (Date.now() - seenAt.current < 60_000) return;
      seenAt.current = Date.now();
      const cur = session.get();
      if (!cur || `${cur.role}:${cur.user.id}` !== who) return;
      const { role, user } = cur;
      (role === 'student' ? api.student(user.id) : role === 'teacher' ? api.teacher(user.id) : api.parent(user.id)).then(
        (p) => {
          const now = session.get();
          // Signed out, or changed here meanwhile: that is newer.
          if (!now || `${now.role}:${now.user.id}` !== who || now.user !== user) return;
          const photo = p.photo ?? null;
          if ((user.photo ?? null) === photo && user.first_name === p.first_name && user.last_name === p.last_name) return;
          setUser({ ...user, photo, first_name: p.first_name, last_name: p.last_name } as User);
        },
        () => {},
      );
    };
    seenAt.current = 0;
    look();
    const sub = AppState.addEventListener('change', (st) => st === 'active' && look());
    return () => sub.remove();
  }, [who, setUser]);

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
      welcome: pending ? { role: pending.role, name: pending.user.first_name } : null,
      enter,
      endWelcome,
    }),
    [ready, s, pending, fallbackRole, signIn, signOut, setUser, enter, endWelcome],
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
