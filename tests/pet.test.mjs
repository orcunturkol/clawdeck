import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { FRAMES, POSES, poseOf } from '../src/pet.js';

test('every pose uses frames that the picture has', () => {
  const png = readFileSync(new URL('../src/assets/pet.png', import.meta.url));
  assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [FRAMES.length * 20, 20]);
  for (const [name, p] of Object.entries(POSES)) for (const [frame, ms] of p.steps) assert.ok(FRAMES.includes(frame) && ms > 0, `${name}: ${frame}`);
});

test('every mode of a chat has a pose, and only reactions end by themselves', () => {
  for (const mode of ['idle', 'wait', 'think', 'compact', 'read', 'search', 'web', 'command', 'edit', 'agent', 'tool', 'write']) assert.equal(POSES[poseOf(mode)].for, undefined, mode);
  for (const r of ['sent', 'done', 'error']) assert.ok(POSES[r].for > 0, r);
});
