import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dropTab, regroup, strip } from '../src/groups.js';

const tabs = ['a', 'b', 'c', 'd'].map((id) => ({ id, state: id === 'c' ? 'wait' : 'idle' }));
const g = { id: 'g', name: 'Test', color: 'Blue', ids: ['a', 'c'] };
const keys = (items) => items.map((x) => x.key).join(' ');

test('the tabs of a group stand together behind its name; a folded group keeps the open tab', () => {
  assert.equal(keys(strip(tabs, [g], 'd')), 'group:g a c b d');
  assert.equal(keys(strip(tabs, [{ ...g, folded: true }], 'd')), 'group:g b d');
  assert.equal(keys(strip(tabs, [{ ...g, folded: true }], 'c')), 'group:g c b d');
  assert.equal(strip(tabs, [{ ...g, folded: true }], 'd')[0].state, 'wait'); // a chat that waits stays visible in a folded group
  assert.equal(keys(strip(tabs, [], 'a')), 'a b c d');
});

test('a chat is in one group only, and an empty group goes away', () => {
  const two = [g, { id: 'h', ids: ['b'] }];
  assert.deepEqual(regroup(two, 'b', 'g').map((x) => x.ids), [['a', 'c', 'b']]);
  assert.deepEqual(regroup(two, 'a', null).map((x) => x.ids), [['c'], ['b']]);
});

test('a dropped tab joins, stays in, or leaves a group', () => {
  const items = strip(tabs, [g], 'd'); // group a c b d
  assert.deepEqual(dropTab(items, 4, 2), { order: ['a', 'd', 'c', 'b'], groupId: 'g' }); // between two of its tabs
  assert.deepEqual(dropTab(items, 4, 1), { order: ['d', 'a', 'c', 'b'], groupId: 'g' }); // directly after the name
  assert.deepEqual(dropTab(items, 1, 2), { order: ['c', 'a', 'b', 'd'], groupId: 'g' }); // still at its edge
  assert.deepEqual(dropTab(items, 1, 4), { order: ['c', 'b', 'd', 'a'], groupId: null });
  assert.deepEqual(dropTab(items, 3, 4), { order: ['a', 'c', 'd', 'b'], groupId: null });
  assert.deepEqual(dropTab(items, 3, 0), { order: ['b', 'a', 'c', 'd'], groupId: null }); // before the name
});
