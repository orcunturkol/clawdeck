import { test } from 'node:test';
import assert from 'node:assert/strict';
import { announcement } from '../src/announce.js';

test('announces what needs the user, and names a chat in the background', () => {
  assert.equal(announcement({ type: 'permission', toolName: 'Edit' }), 'Claude waits for your approval to use Edit');
  assert.equal(announcement({ type: 'permission', toolName: 'AskUserQuestion' }, 'Cart bug'), 'Cart bug: Claude has a question for you');
  assert.equal(announcement({ type: 'sdk', msg: { type: 'result' } }), 'Claude finished');
  assert.equal(announcement({ type: 'sdk', msg: { type: 'result', is_error: true } }), 'Claude stopped with an error');
});

test('says nothing for streamed text', () => {
  assert.equal(announcement({ type: 'sdk', msg: { type: 'stream_event' } }, 'x'), '');
});
