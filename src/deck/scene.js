// The deck: a small lit room where a robot does what the chat does. pixelcore (src/vendor/pixelcore) computes
// the light, so nothing here paints a shadow or a glow. One art pixel = 2 CSS pixels.
import { createRenderer } from '../vendor/pixelcore/gfx/renderer.js';
import { buildPalette, hexToLinear, mixRamps, rampFrom, registerPalette } from '../vendor/pixelcore/gfx/palette.js';
import { Z } from '../vendor/pixelcore/gfx/depth.js';
import { bakeScene } from '../vendor/pixelcore/world/bake.js';
import { setFrame } from '../vendor/pixelcore/core/scale.js';
import { oklchHex } from '../color.js';

export const DECK_W = 410, DECK_H = 32;
const FLOOR = 27; // first row of the floor
const TICK = 1 / 20; // held steps, like hand-made pixel animation
const SLEEP_AFTER = 25; // seconds without work

const num = (hex) => parseInt(hex.slice(1), 16);
const HULL = rampFrom([0x4a3d33, 0x8f7c68, 0xcdb99b, 0xf4e8d0], 6);
const STEEL = rampFrom([0x15181c, 0x3a4148, 0x737d86, 0xb4bcc2], 6);
const AMBER = 0xffc060, GREEN = 0x8dee9a, RED = 0xff6a5c, INK = 0x101418;
const BOOKS = [0xb85c4a, 0xd09a44, 0x5f9a6c, 0x5a86b8, 0x9a6cae, 0xc8bca0];
const LIN = Object.fromEntries(Object.entries({ amber: 0xffb050, green: 0x70f088, red: 0xff5040, white: 0xfff0d8, spark: 0xffd890 }).map(([k, v]) => [k, hexToLinear(v)]));

// Where the robot stands for each kind of work.
const DOCK = 30, SHELF = 98, DESK = 168, COGS = 238, BENCH = 306, RADAR = 374;
const PLACE = { sleep: DOCK, read: SHELF - 27, search: SHELF - 27, write: DESK, command: DESK, tool: DESK, think: COGS, compact: COGS, edit: BENCH, web: RADAR, agent: RADAR };

function paintRoom(P, M) {
  const wall = (x, y, w, h, c) => { P.brush({ z: Z.WALL, occ: 0, emis: 0, nx: 0, ny: 0 }); P.rect(x, y, w, h, c); };
  const prop = (x, y, w, h, c, emis = 0) => { P.brush({ z: Z.PROP, occ: 0, emis, nx: 0, ny: 0 }); P.rect(x, y, w, h, c); };
  // wall plates with a seam and rivets, a dado rail, a pipe under the ceiling
  wall(0, 0, DECK_W, FLOOR, M[6]);
  for (let x = 0, i = 0; x < DECK_W; i++) {
    const w = 22 + hash(i) * 14 | 0;
    if (i % 3 === 1) wall(x, 0, w, FLOOR, M[7]);
    wall(x, 0, 1, FLOOR, M[4]);
    wall(x + 2, 8, 1, 1, M[9]); wall(x + 2, 18, 1, 1, M[9]);
    x += w;
  }
  wall(0, 20, DECK_W, 1, M[4]); wall(0, 21, DECK_W, FLOOR - 21, M[5]);
  P.brush({ z: Z.WALL - 0.02, occ: 0, ny: -0.6 }); P.rect(0, 3, DECK_W, 1, M[9]);
  P.brush({ z: Z.WALL - 0.02, occ: 0, ny: 0.6 }); P.rect(0, 4, DECK_W, 1, M[5]);
  for (let x = 16; x < DECK_W; x += 47) prop(x, 2, 2, 4, M[8]);
  // floor: a lit lip, planks
  P.brush({ z: Z.SURFACE, occ: 255, emis: 0, nx: 0, ny: -0.7 }); P.rect(0, FLOOR, DECK_W, 1, M[9]);
  P.brush({ z: Z.SURFACE, occ: 255, nx: 0, ny: 0 }); P.rect(0, FLOOR + 1, DECK_W, DECK_H - FLOOR - 1, M[5]);
  for (let x = 9; x < DECK_W; x += 19) P.rect(x, FLOOR + 1, 1, 4, M[3]);

  // dock: a charging bay
  prop(DOCK - 12, 9, 2, 18, STEEL[2]); prop(DOCK + 10, 9, 2, 18, STEEL[2]); prop(DOCK - 12, 8, 24, 2, STEEL[3]);
  wall(DOCK - 10, 10, 20, 17, M[3]); prop(DOCK - 9, 25, 18, 2, STEEL[1]);
  prop(DOCK - 17, 13, 3, 8, STEEL[2]); prop(DOCK - 16, 12, 1, 1, STEEL[3]); for (let i = 0; i < 3; i++) prop(DOCK - 16, 14 + i * 2, 1, 1, GREEN, 60);
  // shelf: two boards of books and a lamp
  prop(SHELF - 18, 6, 1, 21, STEEL[2]); prop(SHELF + 17, 6, 1, 21, STEEL[2]); wall(SHELF - 17, 7, 34, 20, M[3]);
  for (const y of [12, 19, 26]) prop(SHELF - 18, y, 36, 1, STEEL[3]);
  for (let r = 0; r < 3; r++) for (let x = SHELF - 16, i = 0; x < SHELF + 15; i++) {
    const w = 2 + (hash(i + r * 9) * 2 | 0), h = 3 + (hash(i + r * 17 + 5) * 3 | 0);
    if (hash(i + r * 31) > 0.14) prop(x, 12 + r * 7 - h, w, h, BOOKS[(hash(i * 3 + r) * 6) | 0]);
    x += w + (hash(i + r) > 0.8 ? 1 : 0);
  }
  // desk with a big screen (its text is drawn live)
  prop(DESK + 8, 8, 24, 14, STEEL[2]); prop(DESK + 9, 9, 22, 12, INK); prop(DESK + 18, 22, 4, 2, STEEL[1]);
  prop(DESK + 5, 24, 30, 1, STEEL[4]); prop(DESK + 7, 25, 2, 2, STEEL[1]); prop(DESK + 31, 25, 2, 2, STEEL[1]);
  prop(DESK + 9, 23, 7, 1, STEEL[5]);
  // cog wall: a dark opening (the cogs turn live)
  wall(COGS + 10, 5, 34, 18, M[2]); prop(COGS + 9, 4, 36, 1, STEEL[3]); prop(COGS + 9, 23, 36, 1, STEEL[3]);
  // bench with a vise
  prop(BENCH + 7, 20, 26, 2, STEEL[4]); prop(BENCH + 9, 22, 2, 5, STEEL[2]); prop(BENCH + 29, 22, 2, 5, STEEL[2]);
  prop(BENCH + 11, 16, 3, 4, STEEL[3]); prop(BENCH + 20, 16, 3, 4, STEEL[3]);
  for (let i = 0; i < 4; i++) prop(BENCH + 9 + i * 6, 8, 1, 4 + (i & 1), STEEL[4]);
  prop(BENCH + 7, 7, 24, 1, STEEL[2]);
  // radar: a round screen on a stand (the sweep is live)
  P.brush({ z: Z.PROP, occ: 0 }); P.disc(RADAR + 20, 13, 9.5, STEEL[2]); P.disc(RADAR + 20, 13, 8, INK);
  prop(RADAR + 18, 22, 4, 5, STEEL[1]); prop(RADAR + 14, 26, 12, 1, STEEL[2]);
}

const hash = (n) => { const x = Math.sin(n * 127.1 + 3.7) * 43758.5453; return x - Math.floor(x); };

export function createDeck(canvas) {
  setFrame(DECK_W, DECK_H);
  const r = createRenderer(canvas, { width: DECK_W, height: DECK_H, quality: 'med', nopasses: 'shafts', subpixel: false, profile: false, autoResize: false });
  let M = [], screen = 0xffffff, screenLin = [1, 1, 1], ENV = null, baked = null;

  // The hue lights the room: the plates, the screens and the fill all come from it.
  function setLook({ hue, tint }) {
    M = Array.from({ length: 14 }, (_, i) => num(oklchHex(0.1 + i * 0.045, (0.02 + i * 0.0045) * tint, hue)));
    screen = num(oklchHex(0.86, 0.11 * tint, hue));
    screenLin = hexToLinear(num(oklchHex(0.78, 0.13 * tint, hue)));
    const lit = mixRamps([M.slice(3, 11), HULL], [LIN.amber, screenLin, LIN.white].map((c) => c.map((v) => v * 1.4)), { fill: [0.3, 0.3, 0.3], steps: 6 });
    const name = `deck-${hue}-${tint}`;
    registerPalette(name, buildPalette({ ramps: [M, HULL, STEEL, ...lit], colors: [AMBER, GREEN, RED, INK, screen, 0xffffff, ...BOOKS, ...BOOKS.map((b) => rampFrom([b], 3)[0])] }));
    const fill = hexToLinear(num(oklchHex(0.72, 0.05 * tint, hue)));
    ENV = {
      palette: name,
      ambient: { near: fill.map((v) => v * 0.62), far: fill.map((v) => v * 0.62) },
      sun: { dir: [0.3, 0.95], color: fill, intensity: 0.7, shadowLength: 6, maxDist: 5, cast: { dist: 6, floor: 0.5 } },
      gi: { sky: [0.02, 0.02, 0.02], emissiveGain: 1.6 },
      bloom: { threshold: 0.95, intensity: 1.1, radius: 3, halo: 0, glow: { gain: 0.8, radius: 4, window: 5 } },
      lights: { wobble: 0.15, dither: 0.02 }, litClamp: 0.85, emissiveGain: 0.5, grade: { dither: 0.02 },
    };
    baked = bakeScene({ seed: 1, view: [DECK_W, DECK_H], size: [DECK_W, DECK_H], layers: [{ name: 'surface', z: Z.SURFACE, parallax: 1 }], stages: [{ name: 'room', paint: (c) => paintRoom(c.layers.surface, M) }] });
    r.setEnvironment(ENV);
    r.preloadPalette(name);
    r.setLayers(baked.layers);
  }
  r.onContextRestored = () => baked && r.setLayers(baked.layers);

  // ---- the robot and what it does
  let mode = 'idle', t = 0, since = 0, x = DESK - 26, face = 1, walk = 0, hop = 0, poke = 0, pokes = 0;
  let cheer = 0, pointer = null, blinkAt = 2;
  const bits = []; // sparks, hearts, confetti: { x, y, vx, vy, life, color, g }
  const burst = (n, bx, by, colors, v = 30, g = 70) => {
    for (let i = 0; i < n && bits.length < 60; i++) {
      const a = -Math.PI * Math.random(); // decoration: it does not have to repeat
      bits.push({ x: bx, y: by, vx: Math.cos(a) * v * (0.4 + Math.random()), vy: Math.sin(a) * v * (0.5 + Math.random()), life: 0.4 + Math.random() * 0.6, color: colors[i % colors.length], g });
    }
  };

  function setMode(next) {
    if (next === mode) return;
    if (next === 'done') { cheer = 2.2; hop = 1; burst(22, x, FLOOR - 18, [AMBER, GREEN, screen, RED], 42); }
    if (next === 'wait') hop = 1;
    mode = next; since = 0;
  }

  const asleep = () => mode === 'idle' && since > SLEEP_AFTER;
  // The cheer and the smoke end by themselves.
  const settleDown = () => { if ((mode === 'done' && since > 3) || (mode === 'error' && since > 10)) setMode('idle'); };
  // Nothing moves any more: the caller can stop the clock.
  const still = () => asleep() && since > SLEEP_AFTER + 8 && !bits.length;

  function step() {
    t += TICK; since += TICK;
    settleDown();
    const goal = asleep() ? DOCK : cheer > 0 ? x : mode === 'idle' || mode === 'done' ? (pointer ? Math.min(DECK_W - 12, Math.max(12, pointer.x)) : x) : PLACE[mode] ?? x;
    const d = goal - x, far = Math.abs(d);
    const near = pointer && (mode === 'idle' || mode === 'done') && !asleep() ? 14 : 0.5; // it stops beside the pointer
    if (far > near) {
      const v = Math.min(far, (far > 60 ? 95 : 46) * TICK);
      x += Math.sign(d) * v; face = Math.sign(d); walk += v;
    } else {
      walk = 0;
      if (PLACE[mode] && !asleep()) face = 1;
      else if (pointer && Math.abs(pointer.x - x) > 3) face = Math.sign(pointer.x - x);
    }
    if (hop > 0) hop = Math.max(0, hop - TICK * 2.6);
    if (cheer > 0) { cheer -= TICK; if (hop === 0) hop = 1; }
    if (poke > 0) poke -= TICK; else pokes = 0;
    if (t > blinkAt + 0.12) blinkAt = t + 1.5 + Math.random() * 3;
    if (mode === 'edit' && !walk && t % 1.6 < 0.9 && Math.random() < 0.55) burst(2, x + 17, 17, [AMBER, 0xffffff], 34, 110);
    if (mode === 'error' && Math.random() < 0.25) bits.push({ x: x + Math.random() * 6 - 3, y: FLOOR - 17, vx: 3, vy: -9, life: 1, color: STEEL[3], g: 0 });
    for (let i = bits.length - 1; i >= 0; i--) {
      const b = bits[i];
      b.life -= TICK; b.vy += b.g * TICK; b.x += b.vx * TICK; b.y += b.vy * TICK;
      if (b.y > FLOOR - 1 && b.g) { b.y = FLOOR - 1; b.vy *= -0.3; b.vx *= 0.6; }
      if (b.life <= 0) bits.splice(i, 1);
    }
  }

  function drawStations(b) {
    const at = (m) => mode === m && !walk;
    const glow = (z, e) => b.style({ z, occ: 0, emis: e, outline: null, shade: 'flat', emisGI: null });
    // terminal: lines of code scroll while it works
    const typing = !walk && (mode === 'write' || mode === 'command' || mode === 'tool');
    glow(Z.PROP - 0.01, typing ? 95 : 26);
    const roll = typing ? Math.floor(t * (mode === 'command' ? 9 : 4)) : 0;
    for (let i = 0; i < 5; i++) {
      const n = roll + i, ind = [0, 2, 4, 2][n % 4], last = i === 4 && typing;
      const w = last ? 1 + (t * 14 | 0) % 12 : 4 + (hash(n) * 11 | 0);
      b.rect(DESK + 11 + ind, 10 + i * 2, Math.min(w, 17 - ind), 1, hash(n + 9) > 0.75 ? AMBER : screen);
    }
    if (typing) r.addLight({ x: DESK + 17, y: 15, color: screenLin, intensity: 1.1, radius: 30, kind: 'point', soft: true });
    // cogs
    const turn = at('think') || at('compact') ? t * (mode === 'compact' ? 2.4 : 1.1) : 0;
    for (const [cx, cy, R, dir, c] of [[COGS + 20, 14, 6, 1, STEEL[4]], [COGS + 31, 11, 4, -1.5, HULL[2]], [COGS + 38, 17, 4, 1.5, STEEL[3]]]) {
      b.style({ z: Z.PROP - 0.01, occ: 0, emis: 0, outline: null, shade: 'round', emisGI: null });
      b.circle(cx, cy, R, c);
      b.style({ shade: 'flat' });
      for (let i = 0; i < 8; i++) { const a = Math.round((turn * dir + i * Math.PI / 4) * 12) / 12; b.rect(Math.round(cx + Math.cos(a) * R) - 1, Math.round(cy + Math.sin(a) * R) - 1, 2, 2, c); }
      b.rect(cx - 1, cy - 1, 2, 2, INK);
    }
    // radar sweep
    const web = at('web') || at('agent'), cx = RADAR + 20, cy = 13;
    glow(Z.PROP - 0.01, web ? 80 : 22);
    b.rect(cx - 7, cy, 15, 1, web ? GREEN : M[7]); b.rect(cx, cy - 7, 1, 15, web ? GREEN : M[7]);
    if (web) {
      const a = Math.floor(t * 12) / 12 * 3;
      glow(Z.PROP - 0.02, 120); b.line(cx, cy, cx + Math.cos(a) * 7, cy + Math.sin(a) * 7, 1, GREEN);
      for (let i = 0; i < 3; i++) if ((t * 0.8 + i * 0.33) % 1 < 0.6) b.rect(cx - 5 + (hash(i + (t * 0.8 + i * 0.33 | 0)) * 10 | 0), cy - 4 + (hash(i * 7) * 8 | 0), 2, 1, AMBER);
      r.addLight({ x: cx - 4, y: cy, color: LIN.green, intensity: 0.8, radius: 26, kind: 'point', soft: true });
    }
    // the work piece in the vise
    b.style({ z: Z.PROP - 0.01, occ: 0, emis: at('edit') && t % 1.6 < 0.9 ? 110 : 0, outline: null, shade: 'flat', emisGI: null });
    b.rect(BENCH + 14, 17, 6, 2, at('edit') && t % 1.6 < 0.9 ? AMBER : STEEL[5]);
    if (at('edit') && t % 1.6 < 0.9) r.addLight({ x: BENCH + 17, y: 15, color: LIN.spark, intensity: 1.2 + hash(Math.floor(t * 20)) * 0.9, radius: 34, kind: 'point' });
    // dock light
    glow(Z.PROP - 0.01, 90); b.rect(DOCK - 1, 8, 2, 1, asleep() && t % 2 < 1 ? GREEN : M[8]);
  }

  function drawRobot(b) {
    const X = Math.round(x), moving = walk > 0, sleep = asleep() && !moving;
    const jump = hop > 0 ? Math.round(Math.sin(hop * Math.PI) * 5) : 0;
    const gait = moving ? Math.floor(walk / 4) % 4 : 0;
    const breath = !moving && !sleep && t % 2.4 > 1.5 ? 1 : 0;
    const squat = sleep ? 2 : 0;
    const y = FLOOR - jump, top = y - 17 + (moving ? gait & 1 : 0) + squat + (breath ? 1 : 0);
    const busy = !['idle', 'done', 'error', 'wait'].includes(mode);
    const solid = (c, z = Z.HERO) => b.style({ z, occ: 0, emis: 0, outline: c, shade: 'flat', emisGI: null });

    // legs
    solid(null);
    if (!sleep) {
      b.rect(X - 4, y - 4 - (gait === 1 ? 1 : 0), 3, 4, STEEL[2]); b.rect(X + 1, y - 4 - (gait === 3 ? 1 : 0), 3, 4, STEEL[2]);
      b.rect(X - 4 + (face > 0 ? 0 : -1), y - 1 - (gait === 1 ? 1 : 0), 4, 1, STEEL[4]); b.rect(X + 1 + (face > 0 ? 0 : -1), y - 1 - (gait === 3 ? 1 : 0), 4, 1, STEEL[4]);
    }
    // hull: a round barrel, one tone up on the key's side
    b.rect(X - 6, top + 1, 12, 11, HULL[3]); b.rect(X - 5, top, 10, 13, HULL[3]);
    b.rect(X - 5, top, 9, 2, HULL[5]); b.rect(X - 6, top + 2, 2, 7, HULL[4]); b.rect(X + 4, top + 2, 2, 9, HULL[2]); b.rect(X - 5, top + 11, 10, 2, HULL[1]);
    b.rect(X - 3, top + 10, 6, 1, STEEL[2]);
    // visor and eyes: the eyes say the most
    const look = moving ? face * 2 : pointer && !busy ? Math.max(-2, Math.min(2, Math.round((pointer.x - x) / 12))) : mode === 'think' ? 1 : face;
    b.rect(X - 4, top + 3, 9, 5, INK);
    const eye = mode === 'error' ? RED : mode === 'done' || cheer > 0 ? GREEN : AMBER;
    b.style({ z: Z.HERO - 0.01, occ: 0, emis: 40, outline: null, shade: 'flat', emisGI: 0, mat: { unlit: true } });
    const ex = X + look, up = mode === 'think' && !moving ? -1 : 0;
    const blink = t > blinkAt;
    for (const k of [-3, 1]) {
      if (sleep || blink) b.rect(ex + k, top + 6, 2, 1, eye);
      else if (cheer > 0 || poke > 0.4) { b.rect(ex + k, top + 5, 2, 1, eye); b.pixel(ex + k - (k < 0 ? 1 : 0), top + 6, eye); b.pixel(ex + k + (k < 0 ? 1 : 2), top + 6, eye); }
      else if (mode === 'error') { b.rect(ex + k, top + 4, 1, 1, eye); b.rect(ex + k + 1, top + 5, 1, 1, eye); b.rect(ex + k, top + 6, 1, 1, eye); }
      else b.rect(ex + k, top + 4 + up, 2, 3, eye);
    }
    b.style({ mat: null });
    // antenna: the same light as the status dots
    const tip = mode === 'error' ? RED : busy || mode === 'wait' ? AMBER : GREEN;
    const on = mode === 'wait' ? t % 0.6 < 0.35 : busy ? t % 1 < 0.6 : !sleep;
    solid(null); b.rect(X, top - 3, 1, 3, STEEL[3]);
    b.style({ z: Z.HERO, occ: 0, emis: on ? 130 : 10, outline: null, shade: 'flat', emisGI: null }); b.rect(X - 1, top - 5, 3, 2, on ? tip : STEEL[2]);
    if (on) r.addLight({ x: X, y: top - 4, color: tip === RED ? LIN.red : tip === GREEN ? LIN.green : LIN.amber, intensity: mode === 'wait' ? 1.5 : 0.5, radius: mode === 'wait' ? 40 : 16, kind: 'point', soft: true });

    // arms end in a claw. hand = where the claw is
    const beat = Math.floor(t * 9) & 1;
    let near = [X + face * 8, top + 10 + (moving ? (gait & 1) : 0)], other = [X - face * 8, top + 10];
    if (!moving) {
      if (mode === 'write' || mode === 'command' || mode === 'tool') { near = [X + 11, top + 6 + beat]; other = [X + 9, top + 7 - beat]; }
      else if (mode === 'edit') near = [X + 12, top + 7 - (t % 1.6 < 0.9 ? 0 : 2 + beat)];
      else if (mode === 'read') { near = [X + 8, top + 8]; other = [X + 3, top + 9]; }
      else if (mode === 'search') near = [X + 9 + Math.round(Math.sin(t * 2) * 3), top + 2 + Math.round(Math.cos(t * 1.4) * 3)];
      else if (mode === 'think' || mode === 'compact') near = [X + 5, top + 9 - beat * (t % 3 < 0.6 ? 1 : 0)];
      else if (mode === 'web' || mode === 'agent') near = [X + 10, top + 4 + (t % 1 < 0.5 ? 1 : 0)];
      else if (mode === 'wait' || cheer > 0) { near = [X + 8 + beat, top - 3 + beat]; other = cheer > 0 ? [X - 8 - beat, top - 3 + beat] : other; }
      else if (sleep) { near = [X + 6, top + 12]; other = [X - 6, top + 12]; }
      else if (poke > 0) near = [X + face * 9, top - 1 + beat];
    }
    solid(null, Z.HERO - 0.01);
    for (const [hx, hy, sx] of [[...other, Math.sign(other[0] - X) || 1], [...near, Math.sign(near[0] - X) || 1]]) {
      b.line(X + sx * 5, top + 7, hx, hy, 1, STEEL[4]); b.line(X + sx * 5, top + 8, hx, hy + 1, 1, STEEL[2]);
      b.rect(hx, hy - 1, 2, 1, HULL[4]); b.rect(hx, hy + 1, 2, 1, HULL[4]); b.rect(hx, hy, 1, 1, STEEL[4]);
    }
    if (mode === 'read' && !moving) {
      const page = t % 2.4 < 0.25;
      b.rect(X + 4, top + 7, 4, 4, 0xc8bca0); b.rect(X + 9, top + 7, 4, 4, page ? 0xffffff : 0xc8bca0); b.rect(X + 8, top + 6, 1, 6, BOOKS[0]); b.rect(X + 4, top + 11, 9, 1, BOOKS[0]);
      r.addLight({ x: X + 8, y: 6, color: LIN.white, intensity: 0.45, radius: 24, kind: 'point', soft: true });
    }
    if (mode === 'search' && !moving) {
      b.style({ z: Z.HERO - 0.02, occ: 0, emis: 130, outline: null, shade: 'flat', emisGI: null }); b.rect(near[0] + 2, near[1] - 1, 2, 3, 0xffffff);
      r.addLight({ x: near[0] + 8, y: near[1], color: LIN.white, intensity: 0.8, radius: 28, kind: 'point', soft: true });
    }
    // what floats over its head
    b.style({ z: Z.FRONT ?? 0.3, occ: 0, emis: 60, outline: null, shade: 'flat', emisGI: 0, mat: { unlit: true } });
    if (sleep) for (let i = 0; i < 2; i++) {
      const p = (t * 0.4 + i * 0.5) % 1, zx = X + 9 + Math.round(p * 6), zy = Math.round(top - 1 - p * 8), s = p > 0.5 ? 4 : 3;
      b.rect(zx, zy, s, 1, screen); b.line(zx + s - 1, zy + 1, zx, zy + s - 2, 1, screen); b.rect(zx, zy + s - 1, s, 1, screen);
    }
    if (mode === 'think' && !moving) for (let i = 0; i < 3; i++) if ((t * 2 | 0) % 4 > i) b.rect(X - 14 + i * -4 + 8, top - 2 - i, 2, 2, 0xffffff);
    if (mode === 'wait') { b.rect(X - 11, top - 4, 2, 5, AMBER); b.rect(X - 11, top + 2, 2, 2, AMBER); }
    if (mode === 'agent') for (const k of [0, 1]) {
      const a = t * 2.2 + k * Math.PI, dx = Math.round(X + Math.cos(a) * 15), dy = Math.round(top + 1 + Math.sin(a) * 4);
      b.rect(dx - 2, dy, 5, 3, HULL[4]); b.rect(dx - 1, dy + 1, 3, 1, INK); b.pixel(dx, dy + 1, AMBER); b.rect(dx - 3 + (t * 20 & 1), dy - 1, 5, 1, STEEL[4]);
    }
    b.style({ mat: null });
  }

  function draw() {
    r.begin({ x: 0, y: 0 }, t);
    const b = r.batch;
    // ceiling lamps; they dim when the robot sleeps
    const power = asleep() ? 0.2 : 0.5;
    for (let lx = 63; lx < DECK_W; lx += 70) {
      b.style({ z: Z.PROP, occ: 0, emis: asleep() ? 30 : 100, outline: null, shade: 'flat', emisGI: 0 }); b.rect(lx - 4, 1, 8, 1, 0xfff0d0);
      r.addLight({ x: lx, y: 2, color: LIN.white, intensity: power, radius: 70, aspect: 0.7, kind: 'point', soft: true });
    }
    drawStations(b);
    drawRobot(b);
    b.style({ z: Z.HERO - 0.03, occ: 0, emis: 110, outline: null, shade: 'flat', emisGI: 0 });
    for (const p of bits) b.pixel(p.x, p.y, p.color);
    if (pointer) r.addLight({ x: pointer.x, y: Math.min(FLOOR - 1, pointer.y), color: LIN.amber, intensity: 1, radius: 30, kind: 'point', soft: true });
    r.end();
  }

  return {
    renderer: r, setLook, setMode, step, draw, still, tick: TICK,
    get x() { return x; },
    // One still picture of the state: used when motion is off.
    settle() { x = PLACE[mode] ?? x; walk = 0; hop = 0; cheer = 0; poke = 0; pointer = null; bits.length = 0; },
    setPointer(p) { if (p && asleep()) since = 0; pointer = p; },
    poke() {
      since = 0; hop = 1; poke = 1.4; pokes++;
      burst(pokes >= 4 ? 24 : 7, x, FLOOR - 18, pokes >= 4 ? [AMBER, GREEN, screen, RED] : [RED, 0xff9a8c], pokes >= 4 ? 46 : 26, 40);
    },
    dispose: () => r.dispose(),
  };
}
