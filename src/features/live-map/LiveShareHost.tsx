import { useEffect } from 'react';
import { AppState } from 'react-native';
import { useAuth } from '@/lib/auth';
import { liveShare } from '@/lib/live-share';

/** Keeps a sharing student on their group's live map while the app is open. */
export function LiveShareHost() {
  const { session, role, welcome } = useAuth();
  const id = role === 'student' && !welcome ? String(session?.user.id ?? '') : '';
  useEffect(() => {
    if (!id) return;
    liveShare.begin(id);
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') liveShare.wake();
      else if (s === 'background') liveShare.sleep();
    });
    return () => {
      sub.remove();
      liveShare.end();
    };
  }, [id]);
  return null;
}
