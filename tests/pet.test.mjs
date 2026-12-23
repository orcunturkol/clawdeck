import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CHAT_REACTIONS, FRAMES, POKES, POSES, SENT, gazeOf, idleSteps, pickOther, poseOf } from '../src/pet.js';

test('every pose uses frames that the picture has', () => {
  const png = readFileSync(new URL('../src/assets/pet.png', import.meta.url));
  assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [FRAMES.length * 20, 20]);
  const used = new Set();
  const check = (name, steps) => { for (const [frame, ms] of steps) { assert.ok(FRAMES.includes(frame) && ms > 0, `${name}: ${frame}`); used.add(frame); } };
  for (const [name, p] of Object.entries(POSES)) check(name, p.steps);
  for (let r = 0; r < 1; r += 0.1) check('idle', idleSteps('still', r));
  for (const dx of [-50, 0, 50]) for (const dy of [-50, 0, 50]) check('gaze', [[gazeOf(dx, dy), 1]]);
  assert.deepEqual(FRAMES.filter((f) => !used.has(f)), [], 'the picture has no frame without a use');
});

test('every mode of a chat has a pose, and only reactions end by themselves', () => {
  for (const mode of ['idle', 'wait', 'think', 'compact', 'read', 'search', 'web', 'command', 'edit', 'agent', 'tool', 'write']) assert.equal(POSES[poseOf(mode)].for, undefined, mode);
  for (const pose of ['type', 'menu', 'catch', 'sleep']) assert.equal(POSES[pose].for, undefined, pose);
  for (const r of [...CHAT_REACTIONS, ...POKES, 'hi', 'dizzy', 'wake', 'eat']) assert.ok(POSES[r].for > 0, r);
});

test('the eyes go to the side where the pointer is', () => {
  assert.equal(gazeOf(3, -3), 'still');
  assert.equal(gazeOf(-300, 20), 'gazeL');
  assert.equal(gazeOf(-300, -300), 'gazeUL');
  assert.equal(gazeOf(10, -300), 'think1');
  assert.equal(gazeOf(300, 300), 'lookRight');
});

test('a prompt or a poke never gives the same reaction two times in a row', () => {
  for (const list of [SENT, POKES]) for (const last of list) for (const r of [0, 0.5, 0.999]) {
    const next = pickOther(list, last, r);
    assert.ok(list.includes(next) && next !== last);
  }
});
