// Draws the small robot of the message box: src/assets/pet.png, one frame next to the other.
// The frame names and their order are in src/pet.js; ART below says how each one looks. Needs the pixel-creator skill; run it only to change the art.
import path from 'node:path';
import os from 'node:os';
import { mkdirSync } from 'node:fs';
import { FRAMES } from '../src/pet.js';

const { Pix, savePng } = await import(path.join(os.homedir(), '.claude/skills/pixel-creator/scripts/pix.mjs'));
const W = 20, H = 20; // art pixels of one frame
const LINE = '#33414a', LIGHT = '#fbf3df', BODY = '#e6d9bd', SHADE = '#b9ab92', FACE = '#1d2b33', EYE = '#ffb52e', LAMP = '#7be0c3', OFF = '#5f8f86', RED = '#f0705a', FOOT = '#7d8a90';

// dy: the body moves up (-) or down (+); feet: the feet leave the ground (-); arms: [left, right], 0 down, 1 forward, 2 up.
function robot({ dy = 0, eyes = 'open', arms = [0, 0], lamp = OFF, feet = 0, lean = 0, tap = 0, view = 'front', prop }) {
  const p = new Pix(W, H);
  const head = 6 + dy, body = head + 8, ground = H - 2 + feet;
  // feet
  for (const x of [6, 11]) if (ground - body - 2 - (x === 11 ? tap : 0) > 0) p.rect(x, body + 3, 3, ground - body - 2 - (x === 11 ? tap : 0), FOOT);
  // body and arms
  p.rect(6, body, 8, 3, BODY); p.hline(6, 13, body, SHADE); p.vline(13, body, body + 2, SHADE);
  arms.forEach((h, i) => {
    const at = (x, y, w, t) => p.rect(i ? W - x - w : x, y, w, t, SHADE);
    if (h === 0) at(4, body + 1, 2, 2);
    if (h === 1) at(3, body + 1, 3, 1);
    if (h === 2) { at(3, body, 3, 1); at(1, body - 3, 2, 4); }
  });
  // head; lean moves it to one side
  const hx = 4 + lean;
  p.rect(hx, head, 12, 8, BODY);
  p.hline(hx + 1, hx + 10, head, LIGHT); p.vline(hx, head + 1, head + 6, LIGHT); p.hline(hx + 1, hx + 10, head + 7, SHADE);
  for (const [cx, cy] of [[0, 0], [11, 0], [0, 7], [11, 7]]) p.px(hx + cx, head + cy, null);
  if (view === 'front') p.rect(hx + 2, head + 2, 8, 4, FACE);
  if (view === 'right') p.rect(hx + 6, head + 2, 5, 4, FACE);
  if (view === 'left') p.rect(hx + 1, head + 2, 5, 4, FACE);
  if (view === 'back') { for (const yy of [2, 4]) p.hline(hx + 3, hx + 8, head + yy, SHADE); }
  // antenna
  p.vline(hx + 6, head - 1, head - 1, LINE); p.vline(hx + 5, head - 1, head - 1, LINE); p.rect(hx + 5, head - 3, 2, 2, lamp);
  // eyes, in the 8 x 4 face
  const e = (x, y, c = EYE) => p.px(hx + 2 + x, head + 2 + y, c);
  const eye = (x, y) => { e(x, y); e(x + 1, y); e(x, y + 1); e(x + 1, y + 1); };
  if (view === 'right') eye(6, 1);
  else if (view === 'left') eye(0, 1);
  else if (view === 'front') {
    const gaze = { open: [1, 1], left: [0, 2], right: [2, 2], up: [1, 0], down: [1, 2], l: [0, 1], r: [2, 1], ul: [0, 0], ur: [2, 0] }[eyes];
    if (gaze) { eye(gaze[0], gaze[1]); eye(gaze[0] + 4, gaze[1]); }
    if (eyes === 'blink') { e(1, 2); e(2, 2); e(5, 2); e(6, 2); }
    if (eyes === 'happy') { e(0, 2); e(1, 1); e(2, 2); e(5, 2); e(6, 1); e(7, 2); }
    if (eyes === 'sad') { e(1, 2, RED); e(2, 2, RED); e(2, 1, RED); e(5, 2, RED); e(6, 2, RED); e(5, 1, RED); }
    if (eyes === 'wide') for (const x of [0, 5]) for (let i = 0; i < 9; i++) if (i !== 4) e(x + (i % 3), Math.floor(i / 3));
    if (eyes === 'cross') for (const x of [0, 5]) for (const [i, j] of [[0, 0], [2, 0], [1, 1], [0, 2], [2, 2]]) e(x + i, j);
  }
  p.outline(LINE);
  prop?.(p);
  return p;
}

// A small picture from text: one letter is one pixel, a dot is empty. `line` draws the dark edge around it.
const INK = { k: LINE, w: '#fbf7ea', g: '#c3ccc9', y: EYE, r: RED, t: LAMP, b: '#5b8fc7', B: '#3d6a9c', s: SHADE, o: BODY, f: FACE, c: '#cfeaf0', n: '#6fb36a', m: FOOT };
function stamp(p, x, y, rows, line = false) {
  const q = new Pix(W, H);
  rows.forEach((r, j) => [...r].forEach((ch, i) => { if (INK[ch] && x + i >= 0 && x + i < W && y + j >= 0 && y + j < H) q.px(x + i, y + j, INK[ch]); }));
  if (line) q.outline(LINE);
  p.blit(q, 0, 0);
}
const keys = (hand, a, b) => (p) => {
  stamp(p, 3, 15, ['kkkkkkkkkkkkkk', `k${a}k`, `k${b}k`, 'kkkkkkkkkkkkkk']);
  stamp(p, hand ? 12 : 5, 14, ['ss', 'ss', 'ss']); stamp(p, hand ? 5 : 12, 13, ['ss', 'ss']);
};
const book = (page) => (p) => {
  stamp(p, 2, 12, ['.kkkkkkkkkkkkkk.', 'kwwwwwwwwwwwwwwk', 'kbbbbbbBBbbbbbbk', 'kbyybbbBBbbbbbbk', 'kbbbbbbBBbbbbbbk', 'kbbbbbbBBbbbbbbk', '.kkkkkkkkkkkkkk.']);
  stamp(p, 2, 15, ['s', 's']); stamp(p, 17, 15, ['s', 's']);
  if (page) stamp(p, page, 10, ['kkk', 'kwk', 'kwk', 'kwk']);
};
const lens = (left) => (p) => {
  const rows = ['..kkkk..', '.kcccck.', 'kccyyyck', 'kccyyyck', 'kccyyyck', '.kcccck.', '..kkkk..'];
  stamp(p, left ? 3 : 10, 6, rows);
  stamp(p, left ? 1 : 16, 12, left ? ['..yy', '.yyy', 'yyy.', 'yy..'] : ['yy..', 'yyy.', '.yyy', '..yy']);
};
const globe = (land) => (p) => stamp(p, 13, 3, ['..kkk..', '.kLLLk.', 'kLLLLLk', 'kLLLLLk', 'kLLLLLk', '.kLLLk.', '..kkk..'].map((r, j) => [...r].map((c, i) => (c === 'L' ? land[j][i] : c)).join('')));
const SEA = [
  ['.......', '..nbb..', '.nnbbn.', '.nnbnn.', '.bnbbn.', '..bbb..', '.......'],
  ['.......', '..bnb..', '.bnnbb.', '.bnnbn.', '.bbnbb.', '..nbb..', '.......'],
  ['.......', '..bbn..', '.bbnnb.', '.nbnnb.', '.bbbnb.', '..bnb..', '.......'],
];
const paper = (x, lines) => (p) => {
  stamp(p, 2, 13, ['kkkkkkkkkk', ...[0, 1, 2].map((i) => `kw${lines[i] || 'wwwwww'}wk`), 'kwwwwwwwwk', 'kkkkkkkkkk']);
  stamp(p, x + 1, 10, ['...kk.', '..kyyk', '.kyyk.', 'kwyk..', 'kkk...']); stamp(p, x + 5, 12, ['ss', 'ss']); // pencil and hand
};
const bubble = (n) => (p) => stamp(p, 11, 0, ['.kkkkkkk.', 'kwwwwwwwk', `kw${['fwwww', 'fwfww', 'fwfwf'][n]}wk`, 'kwwwwwwwk', '.kwkkkkk.', '.kk......']);
const zed = (x, y, big) => (p) => stamp(p, x, y, big ? ['tttt', '..t.', '.t..', 'tttt'] : ['tt.', '.t.', '.tt'], true);
const heart = (y) => (p) => stamp(p, 14, y, ['rr.rr', 'rrrrr', '.rrr.', '..r..'], true);
const bang = (p) => stamp(p, 17, 1, ['yy', 'yy', 'yy', '..', 'yy'], true);
const bits = (list) => (p) => { for (const [x, y, c] of list) stamp(p, x, y, [c]); };
const page = (p) => stamp(p, 5, 0, ['kkkkkkkk..', 'kwwwwwkk..', 'kwbbbwwkk.', 'kwwwwwwwk.', 'kwbbbbbwk.', 'kwwwwwwwk.', 'kkkkkkkkk.']);
const mini = (y) => (p) => stamp(p, 14, y, ['..tt..', '.kkkk.', 'kooook', 'kyffyk', 'kooook', '.kssk.', '.k..k.']);

const party = [
  [[1, 1, 'r'], [4, 0, 'y'], [15, 1, 'b'], [18, 3, 't'], [0, 5, 'b'], [16, 5, 'y']],
  [[0, 3, 'r'], [3, 2, 'y'], [2, 7, 't'], [16, 3, 'b'], [19, 5, 't'], [17, 8, 'r'], [14, 0, 'y']],
  [[1, 6, 'r'], [2, 4, 'y'], [0, 9, 't'], [17, 6, 'b'], [19, 9, 'r'], [16, 1, 't']],
].map(bits);


const ART = {
  still: {}, blink: { eyes: 'blink' },
  look: { eyes: 'left' }, lookRight: { eyes: 'right' },
  crouch: { dy: 1, eyes: 'happy' }, jump: { dy: -3, feet: -2, eyes: 'happy', arms: [2, 2], lamp: LAMP },
  think1: { eyes: 'up', lamp: OFF }, think2: { eyes: 'up', lamp: LAMP },
  work1: { eyes: 'down', arms: [], lamp: LAMP, prop: keys(0, 'gtgggygggggg', 'ggggtggggrgg') }, work2: { eyes: 'down', arms: [], lamp: LAMP, prop: keys(1, 'ggggggggtggg', 'gygggggtgggg') },
  wave1: { arms: [2, 0], lamp: EYE }, wave2: { arms: [1, 0], lamp: OFF },
  happy: { eyes: 'happy', arms: [2, 2], lamp: LAMP },
  sad: { eyes: 'sad', dy: 1, lamp: RED },
  gazeL: { eyes: 'l' }, gazeR: { eyes: 'r' }, gazeUL: { eyes: 'ul' }, gazeUR: { eyes: 'ur' }, gazeD: { eyes: 'down' },
  edit1: { eyes: 'left', arms: [], lamp: LAMP, prop: paper(6, ['bbwwww']) }, edit2: { eyes: 'down', arms: [], lamp: LAMP, prop: paper(9, ['bbbbbw', 'bbbwww']) }, edit3: { eyes: 'left', arms: [], lamp: LAMP, prop: paper(7, ['bbbbbw', 'bbbbww', 'bbwwww']) },
  read1: { eyes: 'left', arms: [], prop: book() }, read2: { eyes: 'right', arms: [], prop: book() }, read3: { eyes: 'down', arms: [], prop: book(10) },
  search1: { eyes: 'r', arms: [], lamp: LAMP, prop: lens(false) }, search2: { eyes: 'l', arms: [], lamp: LAMP, prop: lens(true) },
  web1: { eyes: 'ur', arms: [0, 2], lamp: LAMP, prop: globe(SEA[0]) }, web2: { eyes: 'ur', arms: [0, 2], lamp: LAMP, prop: globe(SEA[1]) }, web3: { eyes: 'ur', arms: [0, 2], lamp: OFF, prop: globe(SEA[2]) },
  agent1: { eyes: 'r', arms: [0, 0], lamp: LAMP, lean: 0, shift: -3, mini: 12 }, agent2: { eyes: 'r', arms: [2, 0], lamp: OFF, shift: -3, mini: 13 },
  talk1: { lamp: LAMP, prop: bubble(0) }, talk2: { lamp: LAMP, prop: bubble(1) }, talk3: { eyes: 'happy', lamp: LAMP, prop: bubble(2) },
  squeeze1: { dy: 1, eyes: 'blink', arms: [0, 0] }, squeeze2: { dy: 2, eyes: 'blink', arms: [0, 0], lamp: LAMP },
  sleep1: { dy: 1, eyes: 'blink' }, sleep2: { dy: 1, eyes: 'blink', prop: zed(16, 5) }, sleep3: { dy: 2, eyes: 'blink', prop: zed(15, 1, true) },
  wake: { dy: -2, feet: -1, eyes: 'wide', arms: [1, 1], lamp: EYE, prop: bang },
  hi1: { eyes: 'happy', arms: [0, 2], lamp: LAMP }, hi2: { eyes: 'happy', arms: [0, 1], lamp: LAMP },
  love1: { eyes: 'happy', lamp: RED, prop: heart(3) }, love2: { eyes: 'happy', dy: -1, feet: 0, lamp: RED, prop: heart(1) },
  dance1: { eyes: 'happy', lean: -2, arms: [2, 0], lamp: LAMP, tap: 1 }, dance2: { eyes: 'happy', lean: 2, arms: [0, 2], lamp: EYE },
  turnR: { view: 'right', arms: [0, 0] }, back: { view: 'back', arms: [0, 0] }, turnL: { view: 'left', arms: [0, 0] },
  dizzy1: { eyes: 'cross', lean: -1, prop: bits([[1, 3, 'y'], [16, 1, 'y'], [18, 6, 'y']]) }, dizzy2: { eyes: 'cross', lean: 1, prop: bits([[3, 1, 'y'], [0, 6, 'y'], [18, 3, 'y']]) },
  party1: { dy: -2, feet: -1, eyes: 'happy', arms: [2, 2], lamp: LAMP, prop: party[0] }, party2: { eyes: 'happy', arms: [2, 2], lamp: EYE, prop: party[1] }, party3: { eyes: 'happy', arms: [2, 2], lamp: LAMP, prop: party[2] },
  stretch: { dy: -1, eyes: 'blink', arms: [2, 2] }, tap: { eyes: 'down', tap: 1 }, spark: { eyes: 'up', lamp: EYE },
  catch1: { eyes: 'up', arms: [2, 2], lamp: LAMP }, catch2: { dy: -1, eyes: 'up', arms: [2, 2], lamp: EYE }, hold: { dy: 1, eyes: 'up', arms: [2, 2], prop: page },
};
// The flip is the jump picture, turned by a quarter each time.
function turned(src, times) {
  let p = src;
  for (let n = 0; n < times; n++) { const q = new Pix(W, H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const c = p.get(x, y); if (c) q.px(H - 1 - y, x, c); } p = q; }
  return p;
}
function draw(name) {
  if (/^flip\d$/.test(name)) return turned(robot({ dy: -2, feet: -2, eyes: 'happy', lamp: LAMP }), Number(name[4]));
  const a = ART[name], r = robot(a);
  if (!a.shift) return r;
  const p = new Pix(W, H); p.blit(r, a.shift, 0); mini(a.mini)(p); return p;
}
const sheet = new Pix(W * FRAMES.length, H);
FRAMES.forEach((name, i) => sheet.blit(draw(name), i * W, 0));
const out = process.argv[2] || 'src/assets';
mkdirSync(out, { recursive: true });
savePng(path.join(out, 'pet.png'), sheet);
