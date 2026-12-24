import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LEAVE_MS, keepLeaving } from '../src/leavingList.js';

const key = (x) => x;
const show = (rows) => rows.map((r) => r.item + (r.leaving ? '-' : '')).join(' ');

test('a closed row stays in its place for its way out, and then it is gone', () => {
  let rows = keepLeaving([], ['a', 'b', 'c'], key, 1000);
  assert.equal(show(rows), 'a b c');
  rows = keepLeaving(rows, ['a', 'c'], key, 2000);
  assert.equal(show(rows), 'a b- c');
  rows = keepLeaving(rows, ['a', 'c'], key, 2100);
  assert.equal(show(rows), 'a b- c');
  assert.equal(show(keepLeaving(rows, ['a', 'c'], key, 2000 + LEAVE_MS)), 'a c');
});

test('the first, the last, neighbors, and a row that comes back', () => {
  const rows = keepLeaving([], ['a', 'b', 'c'], key, 1);
  assert.equal(show(keepLeaving(rows, ['b', 'c'], key, 2)), 'a- b c');
  assert.equal(show(keepLeaving(rows, ['a', 'b'], key, 2)), 'a b c-');
  assert.equal(show(keepLeaving(rows, ['c'], key, 2)), 'a- b- c');
  const gone = keepLeaving(rows, [], key, 2);
  assert.equal(show(gone), 'a- b- c-');
  assert.equal(show(keepLeaving(gone, ['b'], key, 3)), 'a- b c-');
});
