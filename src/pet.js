// The small robot in the Send button: which pose belongs to what the chat does and to what you do.
// The frames of src/assets/pet.png, 20 x 20 pixels each, from left to right.
export const FRAMES = [
  'still', 'blink', 'look', 'lookRight', 'crouch', 'jump', 'think1', 'think2', 'work1', 'work2', 'wave1', 'wave2',
  'happy', 'sad', 'gazeL', 'gazeR', 'gazeUL', 'gazeUR', 'gazeD', 'edit1', 'edit2', 'edit3', 'read1', 'read2',
  'read3', 'search1', 'search2', 'web1', 'web2', 'web3', 'agent1', 'agent2', 'talk1', 'talk2', 'talk3', 'squeeze1',
  'squeeze2', 'sleep1', 'sleep2', 'sleep3', 'wake', 'hi1', 'hi2', 'love1', 'love2', 'dance1', 'dance2', 'turnR',
  'back', 'turnL', 'dizzy1', 'dizzy2', 'party1', 'party2', 'party3', 'stretch', 'tap', 'spark', 'catch1', 'catch2',
  'hold', 'flip1', 'flip2', 'flip3',
];

// A reaction plays one time (`for` is its length), then the chat's own pose comes back.
const once = (...steps) => ({ steps, for: steps.reduce((sum, [, ms]) => sum + ms, 0) });
const loop = (...steps) => ({ steps });
const SPIN = [['turnR', 90], ['back', 90], ['turnL', 90]];
const FLIP = [['crouch', 90], ['jump', 80], ['flip1', 80], ['flip2', 80], ['flip3', 80], ['jump', 80], ['crouch', 90]];

// pose -> [frame, ms] steps.
export const POSES = {
  // What the chat does.
  idle: loop(['still', 5200], ['blink', 140]),
  think: loop(['think1', 600], ['think2', 600]),
  work: loop(['work1', 240], ['work2', 240]),
  edit: loop(['edit1', 320], ['edit2', 320], ['edit3', 320]),
  read: loop(['read1', 700], ['read2', 700], ['read1', 700], ['read2', 700], ['read3', 180]),
  search: loop(['search1', 650], ['search2', 650]),
  web: loop(['web1', 380], ['web2', 380], ['web3', 380]),
  agent: loop(['agent1', 420], ['agent2', 420]),
  write: loop(['talk1', 320], ['talk2', 320], ['talk3', 480]),
  compact: loop(['squeeze1', 420], ['squeeze2', 420]),
  wait: loop(['wave1', 450], ['wave2', 450]),
  // What you do.
  type: loop(['look', 2400], ['blink', 140]),
  menu: loop(['think1', 2400], ['blink', 140]),
  catch: loop(['catch1', 260], ['catch2', 260]),
  sleep: loop(['sleep1', 2000], ['sleep2', 1600], ['sleep3', 2400]),
  // Reactions.
  sent: once(['crouch', 90], ['jump', 200], ['crouch', 90], ['still', 300]),
  sentFlip: once(...FLIP, ['still', 200]),
  sentSpin: once(['crouch', 90], ['jump', 140], ...SPIN, ...SPIN, ['still', 200]),
  done: once(['crouch', 110], ['jump', 160], ['party1', 200], ['party2', 220], ['party3', 220], ['party2', 220], ['party3', 220], ['happy', 800]),
  error: once(['sad', 4000]),
  hi: once(['hi1', 200], ['hi2', 200], ['hi1', 200], ['hi2', 200]),
  dance: once(['dance1', 220], ['dance2', 220], ['dance1', 220], ['dance2', 220], ['happy', 300]),
  flip: once(...FLIP, ['happy', 250]),
  spin: once(...SPIN, ...SPIN, ['happy', 300]),
  love: once(['love1', 280], ['love2', 280], ['love1', 280], ['love2', 420]),
  dizzy: once(['dizzy1', 220], ['dizzy2', 220], ['dizzy1', 220], ['dizzy2', 220], ['dizzy1', 220], ['dizzy2', 220]),
  wake: once(['wake', 520], ['still', 160]),
  eat: once(['hold', 450], ['crouch', 130], ['happy', 520]),
};

// Reactions to the chat win over the ones to the pointer.
export const SENT = ['sent', 'sentFlip', 'sentSpin'];
export const CHAT_REACTIONS = [...SENT, 'done', 'error'];
export const POKES = ['dance', 'flip', 'love', 'spin'];
// One of the list, but not the last one again.
export const pickOther = (list, last, r = Math.random()) => { const rest = list.filter((x) => x !== last); return rest[Math.floor(r * rest.length)]; };

// Now and then the idle robot does something small.
const FIDGETS = [
  [['stretch', 700]],
  [['tap', 150], ['still', 150], ['tap', 150], ['still', 150], ['tap', 150]],
  [['gazeL', 550], ['gazeR', 550]],
  [['spark', 160], ['still', 120], ['spark', 160]],
  SPIN,
];
export const idleSteps = (gaze = 'still', r = Math.random()) => [
  [gaze, 5200], ['blink', 140], [gaze, 4400], ['blink', 140], [gaze, 4800], ['blink', 140], ...FIDGETS[Math.floor(r * FIDGETS.length)],
];

// The frame that looks at a point; dx and dy are the pixels from the robot's eyes to it.
const GAZE = [['gazeUL', 'think1', 'gazeUR'], ['gazeL', 'still', 'gazeR'], ['look', 'gazeD', 'lookRight']];
export function gazeOf(dx, dy) {
  if (Math.hypot(dx, dy) < 16) return 'still';
  const x = Math.abs(dx) < Math.abs(dy) / 2 ? 0 : Math.sign(dx), y = Math.abs(dy) < Math.abs(dx) / 2 ? 0 : Math.sign(dy);
  return GAZE[y + 1][x + 1];
}

// Modes of activity() -> pose.
const POSE = { command: 'work', tool: 'work' };
export const poseOf = (mode) => POSE[mode] || mode;
