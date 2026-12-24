import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { router } from 'expo-router';
import { Linking, Platform } from 'react-native';
import { api, request, type Notice } from './api';
import { openRoom } from './chat';
import type { Role } from './config';
import { getPref } from './prefs';
import { storage } from './storage';

/**
 * Notifications with the Ilmify sound.
 * - Server push (app closed or in the background) once the build is linked to EAS and this phone
 *   got a push token.
 * - Without a token, new notices are checked while the app is open and shown the same way.
 */
const native = Platform.OS !== 'web';
const CHANNEL = 'ilmify';
const SOUND = 'ilmify_notify.wav';
const TOKEN = 'ilmify.push';
const ASKED = 'ilmify.push.asked';
const DAY = 86_400_000;

let token: string | null = null;

export type Permission = 'on' | 'ask' | 'blocked' | 'none';

export async function setupNotifications() {
  if (!native) return;
  Notifications.setNotificationHandler({
    handleNotification: async (n) => {
      // A message of the chat on screen is already being read.
      const here = !!openRoom.id && n.request.content.data?.link === `/chat/${openRoom.id}`;
      return { shouldPlaySound: !here && getPref('sound'), shouldSetBadge: !here, shouldShowBanner: !here, shouldShowList: !here };
    },
  });
  // Android asks for the permission only after a channel exists; its sound is fixed at creation.
  if (Platform.OS === 'android')
    await Notifications.setNotificationChannelAsync(CHANNEL, {
      name: 'Ilmify xabarlari',
      importance: AndroidImportance.HIGH,
      sound: SOUND,
      vibrationPattern: [0, 180, 120, 180],
      lightColor: '#2F5BFF',
    }).catch(() => {});
}

export async function permission(): Promise<Permission> {
  if (!native) return 'none';
  const p = await Notifications.getPermissionsAsync();
  return p.granted ? 'on' : p.canAskAgain ? 'ask' : 'blocked';
}

/** The system question; when it can no longer be asked, the phone's settings open instead. */
export async function askPermission(): Promise<Permission> {
  const now = await permission();
  if (now === 'blocked') {
    await Linking.openSettings().catch(() => {});
    return now;
  }
  if (now !== 'ask') return now;
  const p = await Notifications.requestPermissionsAsync({ ios: { allowAlert: true, allowBadge: true, allowSound: true } });
  if (p.granted) await registerPush();
  return p.granted ? 'on' : p.canAskAgain ? 'ask' : 'blocked';
}

/** Our own card goes first; after "Keyinroq" it stays away for three days. */
export async function shouldInvite() {
  if ((await permission()) !== 'ask') return false;
  const at = Number(await storage.get(ASKED).catch(() => null)) || 0;
  return Date.now() - at > 3 * DAY;
}
export const inviteShown = () => storage.set(ASKED, String(Date.now())).catch(() => {});

export async function registerPush() {
  const projectId = Constants.expoConfig?.extra?.eas?.projectId as string | undefined;
  if (!native || !projectId || (await permission()) !== 'on') return;
  try {
    const { data } = await Notifications.getExpoPushTokenAsync({ projectId });
    await request('/push/register', { method: 'POST', body: { token: data, platform: Platform.OS } });
    token = data;
    await storage.set(TOKEN, data);
  } catch {
    /* no push on this phone (no Play services, offline): notices are still checked while the app is open */
  }
}

/** On sign-out this phone must stop getting the account's messages. */
export async function dropPush() {
  if (!native) return;
  const t = token ?? (await storage.get(TOKEN).catch(() => null));
  token = null;
  if (t) {
    await Promise.race([
      request('/push/unregister', { method: 'POST', body: { token: t }, retry: false }).catch(() => {}),
      new Promise((r) => setTimeout(r, 2500)),
    ]);
    await storage.remove(TOKEN).catch(() => {});
  }
  Notifications.setBadgeCountAsync(0).catch(() => {});
  Notifications.dismissAllNotificationsAsync().catch(() => {});
}

/** New notices since the last look, shown with sound. The first look only remembers where to start. */
export async function checkNotices(userId: string, role: Role) {
  if (!native) return;
  const list: Notice[] = await api.notices(userId, role);
  Notifications.setBadgeCountAsync(list.filter((n) => !n.is_read).length).catch(() => {});
  const key = `ilmify.seen.${role}.${userId}`;
  const newest = list.reduce((m, n) => Math.max(m, Number(n.id)), 0);
  const seen = await storage.get(key).catch(() => null);
  if (seen === null || newest > Number(seen)) await storage.set(key, String(newest));
  // A phone with a push token already got these from the server.
  if (seen === null || token || (await permission()) !== 'on') return;
  const fresh = list.filter((n) => Number(n.id) > Number(seen) && !n.is_read).slice(0, 3);
  for (const n of fresh)
    await Notifications.scheduleNotificationAsync({
      content: { title: n.title, body: n.description, sound: SOUND, data: { id: n.id, link: n.link ?? null } },
      trigger: Platform.OS === 'android' ? { channelId: CHANNEL } : null,
    });
}

/** The screens a notice may lead to, or null when it has nothing more to show than its own text. */
export function noticeHref(link: unknown, role: Role | null | undefined): string | null {
  if (typeof link !== 'string') return null;
  if (link === '/attendance') return role === 'student' || role === 'parent' ? `/${role}/attendance` : null;
  const ok = link === '/support' ? role !== 'parent' : link === '/referral' || link === '/rate' ? role === 'student' : link === '/rating' ? role === 'teacher' : /^\/chat\/\d+$/.test(link) ? role !== 'parent' : /^\/exams\/\d+$/.test(link);
  return ok ? link : null;
}

/** Goes there; a tab that is already under the current screens is returned to, not opened twice. */
export function openNotice(href: string) {
  if (/^\/(student|parent)\//.test(href)) router.dismissTo(href as never);
  else router.push(href as never);
}

/** A tapped notification opens its result, or the notices list. */
export function onNotificationTap(role: Role): () => void {
  if (!native) return () => {};
  const open = (r: Notifications.NotificationResponse | null) => {
    if (!r) return;
    const link = r.notification.request.content.data?.link;
    Notifications.clearLastNotificationResponse();
    openNotice(noticeHref(link, role) ?? '/notifications');
  };
  open(Notifications.getLastNotificationResponse());
  const sub = Notifications.addNotificationResponseReceivedListener(open);
  return () => sub.remove();
}
