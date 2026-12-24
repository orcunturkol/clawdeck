import { useSyncExternalStore } from 'react';
import { call } from './api.js';
import { choiceOf, DEFAULTS, mayPlay, soundFor } from './sound.js';
import { ANY_SONG, drawSample, evenGain, SAMPLES, SONGS } from './samples.js';
import { pickOther } from './pet.js';

// Plays the sounds and keeps their settings. The settings live in the main process with the other app state.
let settings = null; // null until they are loaded: a muted app must not make a sound first
const subs = new Set();
let timer = null;

export function loadSound(saved) {
  settings = { ...DEFAULTS, ...saved };
  subs.forEach((f) => f());
}
function save() {
  timer = null;
  call('app:setSound', settings).catch(() => {});
}
window.addEventListener('beforeunload', () => { if (timer) { clearTimeout(timer); save(); } });

export function setSound(patch) {
  settings = { ...(settings || DEFAULTS), ...patch };
  if (settings.muted) stop();
  subs.forEach((f) => f());
  clearTimeout(timer);
  timer = setTimeout(save, 300);
}
export const setChoice = (key, patch) => setSound({ events: { ...settings.events, [key]: { ...choiceOf(settings, key), ...patch } } });
const subscribe = (f) => { subs.add(f); return () => subs.delete(f); };
export const useSound = () => useSyncExternalStore(subscribe, () => settings) || DEFAULTS;

const LONGEST = 8; // seconds; some files of the packs are whole tunes
const buffers = new Map(); // id -> { buffer, even }
let lastSong = null;
let ctx = null, now = null, loading = false, turn = 0;

async function load(id) {
  if (buffers.has(id)) return buffers.get(id);
  let buffer;
  if (SAMPLES[id]) buffer = await drawSample(id);
  else {
    const bytes = await call('app:soundFile', { id });
    buffer = await ctx.decodeAudioData(new Uint8Array(bytes).buffer);
  }
  const channels = Array.from({ length: buffer.numberOfChannels }, (_, i) => buffer.getChannelData(i));
  const out = { buffer, even: evenGain(channels, buffer.sampleRate) };
  if (buffers.size > 40) buffers.delete(buffers.keys().next().value);
  buffers.set(id, out);
  return out;
}

export function stop() {
  turn++;
  loading = false;
  now?.stop();
  now = null;
}

// Plays one sound; the sound before it stops. volume: 0 to 1, as on the slider.
export async function play(id, volume) {
  stop();
  const mine = turn;
  if (!(volume > 0)) return;
  if (id === ANY_SONG) id = lastSong = pickOther(SONGS, lastSong);
  ctx = ctx || new AudioContext();
  loading = true;
  let sound;
  try {
    sound = await load(id);
    await ctx.resume();
  } finally {
    if (mine === turn) loading = false;
  }
  if (mine !== turn) return; // a newer sound, or a mute, came while this one loaded
  const { buffer, even } = sound;
  const src = ctx.createBufferSource(), gain = ctx.createGain();
  const level = even * volume * volume; // the ear hears level as a curve; the square makes half sound like half
  gain.gain.value = level;
  if (buffer.duration > LONGEST) {
    gain.gain.setValueAtTime(level, ctx.currentTime + LONGEST - 0.5);
    gain.gain.linearRampToValueAtTime(0, ctx.currentTime + LONGEST);
  }
  src.buffer = buffer;
  src.connect(gain).connect(ctx.destination);
  // With no sound to play, the audio device can sleep.
  src.onended = () => { if (now === src) { now = null; ctx.suspend(); } };
  now = src;
  src.start(0, 0, LONGEST);
}

export const playChoice = (key) => {
  const c = choiceOf(settings || DEFAULTS, key);
  return play(c.sound, (settings || DEFAULTS).volume * c.volume);
};

let last = null;
export function hear(event) {
  const key = settings && !settings.muted && soundFor(event);
  if (!key || !choiceOf(settings, key).on) return;
  const at = Date.now();
  if (!mayPlay(key, at, last, loading || Boolean(now))) return;
  last = { key, at };
  playChoice(key).catch(() => {}); // a file that is gone makes no sound; the panel says so
}
