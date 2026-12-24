import { useSyncExternalStore } from 'react';
import { AccessibilityInfo } from 'react-native';
import { storage } from './storage';

/** On/off choices kept on this phone: sound effects and winter snow. Both start on. */
type Key = 'sound' | 'snow';
const store: Record<Key, boolean> = { sound: true, snow: true };
const listeners = new Set<() => void>();
const name = (k: Key) => `ilmify.${k}`;

/** Snow falls from December to the end of February. */
export const isWinter = () => [11, 0, 1].includes(new Date().getMonth());

export async function loadPrefs() {
  const [sound, snow, calm] = await Promise.all([
    storage.get(name('sound')).catch(() => null),
    storage.get(name('snow')).catch(() => null),
    AccessibilityInfo.isReduceMotionEnabled().catch(() => false),
  ]);
  store.sound = sound !== '0';
  // Whoever asked the phone for less motion gets snow only by switching it on.
  store.snow = snow === null ? !calm : snow === '1';
  listeners.forEach((fn) => fn());
}

export const getPref = (k: Key) => store[k];

export function setPref(k: Key, on: boolean) {
  store[k] = on;
  storage.set(name(k), on ? '1' : '0').catch(() => {});
  listeners.forEach((fn) => fn());
}

const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
};

export const usePref = (k: Key) => useSyncExternalStore(subscribe, () => store[k], () => store[k]);
