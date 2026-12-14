import { useCallback, useEffect, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';

/** Unread notification count for the bell badge; refreshed whenever a screen regains focus. */
export function useUnread() {
  const { user, role } = useAuth();
  const [n, setN] = useState(0);
  const load = useCallback(() => {
    if (!user || !role) return;
    api
      .notices(user.id, role)
      .then((list) => setN(list.filter((x) => !x.is_read).length))
      .catch(() => {});
  }, [user, role]);
  useEffect(load, [load]);
  useFocusEffect(load);
  return n;
}
