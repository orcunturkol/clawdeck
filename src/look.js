import { useSyncExternalStore } from 'react';
import { call } from './api.js';
import { oklchHex } from './color.js';

// The look of the window: hue (degrees), tint (0 = gray, 1 = normal strength) and motion.
// styles.css makes every surface color from --hue and --tint, with a fixed lightness, so the contrast holds.
export const PRESETS = [
  { name: 'Turquoise', hue: 205, tint: 1 },
  { name: 'Ocean', hue: 250, tint: 1.2 },
  { name: 'Violet', hue: 295, tint: 1.2 },
  { name: 'Berry', hue: 350, tint: 1.1 },
  { name: 'Ember', hue: 35, tint: 1 },
  { name: 'Forest', hue: 150, tint: 1 },
  { name: 'Graphite', hue: 250, tint: 0.12 },
];
export const swatch = ({ hue, tint }) => oklchHex(0.5, 0.085 * tint, hue);

// The main process puts the saved look in the address, so the first frame has the right color.
const saved = new URLSearchParams(window.location.search);
const read = (key, fallback) => (saved.has(key) && Number.isFinite(Number(saved.get(key))) ? Number(saved.get(key)) : fallback);
let look = { hue: read('hue', 205), tint: read('tint', 1), motion: read('motion', 1) === 1 };

const subs = new Set();
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
let timer = null;

export function applyLook() {
  const root = document.documentElement;
  root.style.setProperty('--hue', look.hue);
  root.style.setProperty('--tint', look.tint);
  root.dataset.motion = look.motion && !reduced.matches ? 'on' : 'off';
}
reduced.addEventListener('change', () => { applyLook(); look = { ...look }; subs.forEach((f) => f()); });

function save() {
  timer = null;
  // The window shows this color before the page is ready.
  const bg = { dark: oklchHex(0.25, 0.045 * look.tint, look.hue), light: oklchHex(0.955, 0.012 * look.tint, look.hue) };
  call('app:setLook', { ...look, bg }).catch(() => {});
}
window.addEventListener('beforeunload', () => { if (timer) { clearTimeout(timer); save(); } });

export function setLook(patch) {
  look = { ...look, ...patch };
  applyLook();
  subs.forEach((f) => f());
  clearTimeout(timer);
  timer = setTimeout(save, 300);
}

const subscribe = (f) => { subs.add(f); return () => subs.delete(f); };
export const useLook = () => useSyncExternalStore(subscribe, () => look);
export const motionOn = () => document.documentElement.dataset.motion !== 'off';
