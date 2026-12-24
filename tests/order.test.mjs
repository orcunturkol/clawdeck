import { test } from 'node:test';
import assert from 'node:assert/strict';
import { arrange, move, slotAt, swing } from '../src/order.js';

const key = (x) => x;

test('the order of the user wins, new rows come first, and without an order nothing changes', () => {
  assert.deepEqual(arrange(['a', 'b', 'c'], ['c', 'a', 'b'], key), ['c', 'a', 'b']);
  assert.deepEqual(arrange(['new1', 'a', 'new2', 'b'], ['b', 'gone', 'a'], key), ['new1', 'new2', 'b', 'a']);
  assert.deepEqual(arrange(['new', 'a', 'b'], ['b', 'a'], key, true), ['b', 'a', 'new']);
  assert.deepEqual(arrange(['a', 'b'], null, key), ['a', 'b']);
  assert.deepEqual(arrange(['a', 'b'], [], key), ['a', 'b']);
});

test('a row moves up, down, and stays', () => {
  assert.deepEqual(move(['a', 'b', 'c'], 0, 2), ['b', 'c', 'a']);
  assert.deepEqual(move(['a', 'b', 'c'], 2, 0), ['c', 'a', 'b']);
  assert.deepEqual(move(['a', 'b', 'c'], 1, 1), ['a', 'b', 'c']);
});

test('the open place follows the held row, also with a tall row', () => {
  const boxes = [{ top: 0, height: 40 }, { top: 40, height: 100 }, { top: 140, height: 40 }];
  assert.equal(slotAt(boxes, 0, 0), 0);
  assert.equal(slotAt(boxes, 0, 45), 0); // its lower edge is at 85, above the middle of the tall row
  assert.equal(slotAt(boxes, 0, 55), 1);
  assert.equal(slotAt(boxes, 0, 500), 2);
  assert.equal(slotAt(boxes, 2, 85), 1);
  assert.equal(slotAt(boxes, 2, -50), 0);
});

test('the held row swings past its rest and then is still', () => {
  let s = { angle: 0, turn: 0 };
  for (let i = 0; i < 12; i += 1) s = swing(s, 2, 16);
  assert.ok(s.angle > 1);
  let low = 0, high = 0;
  for (let i = 0; i < 200; i += 1) { s = swing(s, 0, 16); low = Math.min(low, s.angle); high = Math.max(high, Math.abs(s.angle)); }
  assert.ok(low < -0.5, 'it swings to the other side');
  assert.ok(high < 12, 'it never turns far');
  assert.ok(Math.abs(s.angle) < 0.01, 'it comes to rest');
});
