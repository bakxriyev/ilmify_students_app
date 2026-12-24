/*
 * The student's own place for the live map: followed only while they chose to share it, and only
 * while the app is open (never in the background). One copy runs for the whole app, so friends see
 * them move even when they are reading a lesson.
 */
import * as Location from 'expo-location';
import { AppState, Platform } from 'react-native';
import { request } from './api';

const SOURCE = Platform.OS === 'web' ? 'web' : 'app';
const send = (method: string, path: string, body?: unknown) => request<any>(path, { method, body });
const awake = () => AppState.currentState !== 'background';

async function permission(ask: boolean): Promise<Geo> {
  let p = await Location.getForegroundPermissionsAsync().catch(() => null);
  if (!p) return 'unavailable';
  if (!p.granted && p.canAskAgain && ask) p = await Location.requestForegroundPermissionsAsync();
  if (!p.granted) return p.canAskAgain && !ask ? 'off' : 'blocked';
  if (Platform.OS !== 'web' && !(await Location.hasServicesEnabledAsync().catch(() => true))) return 'unavailable';
  return 'on';
}

async function watch(exact: boolean, fix: (f: Fix) => void, fail: (g: Geo) => void) {
  const sub = await Location.watchPositionAsync(
    // Away from the map a rougher, cheaper fix is enough and spares the battery.
    { accuracy: exact ? Location.Accuracy.High : Location.Accuracy.Balanced, timeInterval: exact ? 3_000 : 8_000, distanceInterval: exact ? 4 : 15 },
    ({ coords: c }) => fix({ lat: c.latitude, lng: c.longitude, accuracy: c.accuracy ?? 100, speed: c.speed !== null && c.speed >= 0 ? c.speed : null, heading: c.heading !== null && c.heading >= 0 ? c.heading : null }),
    () => {
      if (!here) fail('unavailable');
    },
  );
  return () => sub.remove();
}

type Geo = 'on' | 'off' | 'blocked' | 'unavailable';
export interface Fix { lat: number; lng: number; accuracy: number; speed: number | null; heading: number | null }
type Event = { t: 'geo'; state: Geo } | ({ t: 'here' } & Fix) | { t: 'share'; sharing: boolean; geo: Geo; error?: boolean };

const MOVE_EVERY = 5_000;
const BEAT = 25_000;
const MOVE_M = 8;

let who: string | null = null;
let sharing = false;
let geo: Geo = 'off';
let here: Fix | null = null;
let hereAt = 0;
let sent: { at: number; fix: Fix } | null = null;
let stopWatch: (() => void) | null = null;
let beat: ReturnType<typeof setInterval> | null = null;
let onMap = false;
let turn = 0;
const listeners = new Set<(e: Event) => void>();
const tell = (e: Event) => listeners.forEach((fn) => fn(e));

const meters = (a: Fix, b: Fix) => Math.hypot((a.lat - b.lat) * 111_320, (a.lng - b.lng) * 111_320 * Math.cos((a.lat * Math.PI) / 180));

function setGeo(next: Geo) {
  if (geo === next) return;
  geo = next;
  tell({ t: 'geo', state: geo });
}

async function post(force = false) {
  if (!here || !sharing || !awake()) return;
  const now = Date.now();
  const quiet = sent && now - sent.at < BEAT - 1000 && (now - sent.at < MOVE_EVERY || meters(sent.fix, here) < MOVE_M);
  if (quiet && !force) return;
  // Devices fall silent when they stop: an old point says nothing about the speed now.
  const fix = now - hereAt > 12_000 ? { ...here, speed: 0 } : here;
  sent = { at: now, fix };
  try {
    const r = await send('POST', '/live-map/position', { ...fix, source: SOURCE });
    // Switched off on another device: this one stops too.
    if (r && r.sharing === false && sharing) {
      sharing = false;
      stop();
      tell({ t: 'share', sharing: false, geo });
    }
  } catch {
    /* no connection: the next point goes when it can */
  }
}

function onFix(fix: Fix) {
  here = fix;
  hereAt = Date.now();
  setGeo('on');
  tell({ t: 'here', ...fix });
  post();
}

function stop() {
  turn++;
  stopWatch?.();
  stopWatch = null;
  if (beat) clearInterval(beat);
  beat = null;
  here = null;
  sent = null;
  setGeo('off');
}

/** Starts following this device. `ask`: the system may put its question to the person now. */
async function start(ask: boolean): Promise<Geo> {
  if (stopWatch) return geo;
  const mine = ++turn;
  const allowed = await permission(ask);
  if (mine !== turn) return geo;
  if (allowed !== 'on') {
    setGeo(allowed);
    return allowed;
  }
  const end = await watch(onMap, onFix, (state) => mine === turn && setGeo(state)).catch(() => null);
  if (!end) {
    if (mine === turn) setGeo('unavailable');
    return 'unavailable';
  }
  if (mine !== turn) {
    end();
    return geo;
  }
  stopWatch = end;
  beat = setInterval(() => post(true), BEAT);
  setGeo('on');
  return 'on';
}

export const liveShare = {
  now: () => ({ sharing, geo, here }),
  on(fn: (e: Event) => void) {
    listeners.add(fn);
    return () => {
      listeners.delete(fn);
    };
  },

  /** A student opened the app: go on sharing if they chose to and this device already allows it. */
  async begin(id: string) {
    if (who === id) return;
    liveShare.end();
    who = id;
    const r = await send('GET', '/live-map/me').catch(() => null);
    if (who !== id || !r) return;
    sharing = !!r.sharing;
    if (sharing) await start(onMap);
  },
  end() {
    who = null;
    sharing = false;
    stop();
  },

  /** The map is on screen: exact points, and the device's question may be asked if sharing is on. */
  async openMap() {
    onMap = true;
    if (stopWatch) {
      // Follow again, now with the precision the map needs.
      turn++;
      stopWatch();
      stopWatch = null;
      if (beat) clearInterval(beat);
    }
    const r = await send('GET', '/live-map/me').catch(() => null);
    if (r) sharing = !!r.sharing;
    if (!onMap) return;
    if (sharing) await start(true);
    if (here) tell({ t: 'here', ...here });
  },
  closeMap() {
    onMap = false;
  },

  /** The switch on the map. */
  async set(on: boolean) {
    let error = false;
    if (on) {
      const got = await start(true);
      // The answer is kept on the server, so the question is not put again.
      const want = got === 'on' || sharing;
      try {
        await send('PUT', '/live-map/me', { sharing: want });
        sharing = want;
      } catch {
        error = true;
      }
      if (!sharing) {
        const state = geo;
        stop();
        if (got !== 'on') setGeo(state);
      } else post(true);
    } else {
      try {
        await send('PUT', '/live-map/me', { sharing: false });
        sharing = false;
        stop();
      } catch {
        error = true;
      }
    }
    tell({ t: 'share', sharing, geo, error });
    if (here) tell({ t: 'here', ...here });
  },

  /** Back to the app or the tab: permission may have changed in the settings meanwhile. */
  async wake() {
    if (!who || !sharing) return;
    if (!stopWatch) await start(false);
    else post(true);
  },
  sleep() {
    // Nothing is followed while the app is in the background.
    turn++;
    stopWatch?.();
    stopWatch = null;
    if (beat) clearInterval(beat);
    beat = null;
  },
};
