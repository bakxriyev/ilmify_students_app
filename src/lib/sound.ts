import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import { getPref } from './prefs';

/** Short effects. They follow the phone's silent switch and never stop the person's own music. */
const FILES = {
  intro: require('@/assets/sounds/intro.wav'),
  pick: require('@/assets/sounds/pick.wav'),
  correct: require('@/assets/sounds/correct.wav'),
  wrong: require('@/assets/sounds/wrong.wav'),
  complete: require('@/assets/sounds/complete.wav'),
  coin: require('@/assets/sounds/coin.wav'),
} as const;
export type Sfx = keyof typeof FILES;

const LEVEL: Record<Sfx, number> = { intro: 0.8, pick: 0.5, correct: 0.7, wrong: 0.55, complete: 0.8, coin: 0.7 };
const players: Partial<Record<Sfx, AudioPlayer>> = {};
let mode: Promise<void> | null = null;

function player(k: Sfx) {
  let p = players[k];
  if (!p) {
    p = createAudioPlayer(FILES[k]);
    p.volume = LEVEL[k];
    players[k] = p;
  }
  return p;
}

function ready() {
  mode ??= setAudioModeAsync({ playsInSilentMode: false, interruptionMode: 'mixWithOthers', shouldPlayInBackground: false }).catch(() => {});
  return mode;
}

/** Loads effects ahead of time, so the first one is not late. */
export function warmSounds(...keys: Sfx[]) {
  if (!getPref('sound')) return;
  try {
    ready();
    keys.forEach(player);
  } catch {
    /* no audio on this device: the app works silently */
  }
}

export function play(k: Sfx) {
  if (!getPref('sound')) return;
  try {
    ready();
    const p = player(k);
    // Rewind first: a finished player stays at its end.
    if (p.currentTime > 0) p.seekTo(0).then(() => p.play()).catch(() => {});
    else p.play();
  } catch {
    /* a missing sound must never stop the action it goes with */
  }
}
