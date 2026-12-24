// The built-in sounds. Each one is a short recipe that Web Audio draws when it is first used, so no sound files ship.
// Note: { t: start, d: length, f: Hz, to: slides to Hz, w: wave, g: level, a: attack }. n: noise through a filter at n Hz.
const C = 523.25, D = 587.33, E = 659.25, G = 783.99, A = 880, B = 987.77, C2 = 1046.5, E2 = 1318.5, G2 = 1568;
const run = (freqs, gap, note) => freqs.map((f, i) => ({ t: i * gap, f, ...note }));
// A struck bell: the note and two weaker, shorter overtones.
const strike = (t, f, d, parts = [[1, 1, 1], [2.76, 0.35, 0.5], [5.4, 0.15, 0.25]]) => parts.map(([k, g, l]) => ({ t, f: f * k, d: d * l, g }));

// A song: notes as 'name:beats', a dot is a rest. beat: seconds. The second voice is softer and plays below.
const STEP = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const hz = (n) => 440 * 2 ** ((STEP[n[0]] + (n[1] === '#' ? 1 : n[1] === 'b' ? -1 : 0) + 12 * Number(n.at(-1)) - 57) / 12);
function voice(line, beat, note) {
  let t = 0;
  return line.split(' ').flatMap((x) => {
    const [name, beats] = x.split(':'), at = t, d = Number(beats) * beat;
    t += d;
    return name === '.' ? [] : [{ t: at, f: hz(name), d: d * 1.15, a: 0.008, ...note }];
  });
}
const song = (name, beat, lead, low, w = 'square') => ({
  name, song: true, notes: [...voice(lead, beat, { w, g: w === 'square' ? 0.45 : 0.9 }), ...voice(low, beat, { w: 'triangle', g: 0.5 })],
});

export const SAMPLES = {
  chime: { name: 'Chime', notes: [...strike(0, G, 0.9), ...strike(0.14, C2, 1.3)] },
  chime3: { name: 'Triple chime', notes: [...strike(0, E, 0.8), ...strike(0.13, G, 0.8), ...strike(0.26, C2, 1.3)] },
  bell: { name: 'Bell', notes: strike(0, 740, 1.8, [[1, 1, 1], [2, 0.6, 0.7], [3.01, 0.4, 0.5], [4.2, 0.25, 0.3]]) },
  glass: { name: 'Glass', notes: strike(0, 1760, 1.1, [[1, 1, 1], [2.32, 0.5, 0.6], [4.25, 0.2, 0.3]]) },
  marimba: { name: 'Marimba', notes: [C, E, G].flatMap((f, i) => strike(i * 0.11, f, 0.4, [[1, 1, 1], [4, 0.25, 0.2]])) },
  harp: { name: 'Harp', notes: run([C, D, E, G, A, C2], 0.07, { d: 0.9, w: 'triangle', g: 0.7 }) },
  success: { name: 'Success', notes: run([C, E, G, C2], 0.09, { d: 0.35, w: 'triangle' }) },
  fanfare: { name: 'Fanfare', notes: [[0, G, 0.12], [0.13, G, 0.12], [0.26, G, 0.12], [0.39, C2, 0.6], [0.39, E2, 0.6]].map(([t, f, d]) => ({ t, f, d, w: 'square', g: 0.5, a: 0.01 })) },
  levelup: { name: 'Level up', notes: run([C, E, G, C2, E2, G2], 0.07, { d: 0.12, w: 'square', g: 0.5 }) },
  coin: { name: 'Coin', notes: [{ t: 0, f: B, d: 0.08, w: 'square', g: 0.6 }, { t: 0.08, f: E2, d: 0.5, w: 'square', g: 0.6 }] },
  powerup: { name: 'Power up', notes: [{ t: 0, f: 220, to: 1100, d: 0.45, w: 'square', g: 0.6 }] },
  powerdown: { name: 'Power down', notes: [{ t: 0, f: 700, to: 90, d: 0.6, w: 'square', g: 0.6 }] },
  question: { name: 'Question', notes: [{ t: 0, f: E, d: 0.16, w: 'triangle' }, { t: 0.17, f: A, to: B, d: 0.45, w: 'triangle' }] },
  alert: { name: 'Alert', notes: run([A, E, A, E], 0.15, { d: 0.14, w: 'square', g: 0.5 }) },
  sonar: { name: 'Sonar', notes: [{ t: 0, f: 1200, d: 0.9 }, { t: 0.45, f: 1200, d: 0.8, g: 0.25 }] },
  knock: { name: 'Knock', notes: [0, 0.16].flatMap((t) => [{ t, f: 190, to: 110, d: 0.12 }, { t, n: 900, d: 0.05, g: 0.8 }]) },
  thud: { name: 'Thud', notes: [{ t: 0, f: 160, to: 55, d: 0.28 }, { t: 0, n: 400, d: 0.08, g: 0.5 }] },
  fail: { name: 'Fail', notes: [{ t: 0, f: 392, d: 0.22, w: 'triangle' }, { t: 0.2, f: 330, d: 0.22, w: 'triangle' }, { t: 0.4, f: 262, to: 233, d: 0.6, w: 'triangle' }] },
  buzz: { name: 'Buzz', notes: [0, 0.14].map((t) => ({ t, f: 140, d: 0.12, w: 'sawtooth', a: 0.01 })) },
  blip: { name: 'Blip', notes: [{ t: 0, f: 880, to: 1320, d: 0.1, w: 'square', g: 0.6 }] },
  pop: { name: 'Pop', notes: [{ t: 0, f: 300, to: 900, d: 0.09 }] },
  droplet: { name: 'Droplet', notes: [{ t: 0, f: 1400, to: 600, d: 0.07 }, { t: 0.08, f: 700, to: 1700, d: 0.14 }] },
  tick: { name: 'Tick', notes: [{ t: 0, n: 3500, d: 0.03 }, { t: 0, f: 2000, d: 0.03, g: 0.5 }] },
  whoosh: { name: 'Whoosh', notes: [{ t: 0, n: 500, to: 2600, d: 0.45, a: 0.2 }] },
  // Short songs for a prompt that goes out. Each one is about a second.
  hop: song('Little hop', 0.1, 'C5:1 E5:1 G5:1 E5:1 A5:1 G5:1 C6:3', 'C4:2 G4:2 F4:2 C4:3'),
  paper: song('Paper plane', 0.11, 'G5:1 A5:1 B5:1 D6:2 B5:1 G6:3', 'G4:3 D4:3 G4:3', 'triangle'),
  robot: song('Robot waltz', 0.12, 'E5:1 G5:1 G5:1 F5:1 A5:1 A5:1 G5:3', 'C4:1 E4:1 E4:1 F4:1 A4:1 A4:1 C4:3'),
  bubbles: song('Bubbles', 0.09, 'C6:1 .:1 E6:1 G5:1 .:1 C6:1 D6:1 E6:1 G6:3', 'C5:3 G4:3 C5:5', 'sine'),
  rocket: song('Rocket', 0.08, 'C5:1 C5:1 G5:1 G5:1 C6:1 G5:1 C6:1 E6:1 G6:4', 'C4:2 E4:2 G4:2 C5:6'),
  cat: song('Cat steps', 0.12, 'D5:1 .:1 F5:1 A5:1 G#5:1 A5:1 D6:2', 'D4:2 A4:2 F4:2 D4:2', 'triangle'),
  sunrise: song('Sunrise', 0.13, 'F5:1 A5:1 C6:1 A5:1 D6:1 C6:3', 'F4:2 C5:2 Bb4:1 F4:3', 'sine'),
  arcade: song('Arcade start', 0.08, 'A5:1 E5:1 A5:1 C6:1 .:1 B5:1 G5:1 B5:1 E6:4', 'A4:4 .:1 G4:3 E4:4'),
  snail: song('Happy snail', 0.14, 'G5:1.5 E5:0.5 C5:1 D5:1 E5:1 C5:2', 'C4:2 G4:1 G4:1 C4:3', 'triangle'),
  musicbox: song('Music box', 0.12, 'E6:1 B5:1 G5:1 B5:1 C6:1 D6:1 E6:3', 'E5:2 G4:2 A4:1 B4:1 E4:3', 'sine'),
};
export const SONGS = Object.keys(SAMPLES).filter((id) => SAMPLES[id].song);
export const ANY_SONG = 'song'; // the choice that plays another song each time

export function drawSample(id) {
  const { notes } = SAMPLES[id], rate = 44100;
  const ctx = new OfflineAudioContext(1, Math.ceil(rate * (Math.max(...notes.map((x) => x.t + x.d)) + 0.05)), rate);
  for (const x of notes) {
    const end = x.t + x.d, g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, x.t);
    g.gain.exponentialRampToValueAtTime(x.g || 1, x.t + (x.a || 0.004));
    g.gain.exponentialRampToValueAtTime(0.0001, end);
    g.connect(ctx.destination);
    let src, pitch;
    if (x.n) {
      const buf = ctx.createBuffer(1, Math.ceil(rate * x.d), rate), data = buf.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      const band = ctx.createBiquadFilter();
      band.type = 'bandpass'; band.Q.value = 1.2;
      src = ctx.createBufferSource(); src.buffer = buf;
      src.connect(band).connect(g);
      pitch = band.frequency;
    } else {
      src = ctx.createOscillator(); src.type = x.w || 'sine';
      src.connect(g);
      pitch = src.frequency;
    }
    pitch.setValueAtTime(x.n || x.f, x.t);
    if (x.to) pitch.exponentialRampToValueAtTime(x.to, end);
    src.start(x.t); src.stop(end);
  }
  return ctx.startRendering();
}

// Files and samples have very different levels. This gain brings the loudest 50 ms of each to the same level, with no clipping.
export function evenGain(channels, rate) {
  const win = Math.max(1, Math.round(rate * 0.05));
  let peak = 0, loud = 0;
  for (const data of channels) {
    for (let i = 0; i < data.length; i += win) {
      let sum = 0;
      const end = Math.min(i + win, data.length);
      for (let k = i; k < end; k++) { sum += data[k] * data[k]; peak = Math.max(peak, Math.abs(data[k])); }
      loud = Math.max(loud, Math.sqrt(sum / win));
    }
  }
  return loud ? Math.min(0.25 / loud, 0.95 / peak) : 0;
}
