import { test } from 'node:test';
import assert from 'node:assert/strict';
import { activity, outcome } from '../src/activity.js';
import { applyMessage, emptyTranscript } from '../src/transcript.js';

const busy = () => ({ ...emptyTranscript(), running: true });
const say = (t, ...content) => applyMessage(t, { type: 'assistant', message: { content } });
const stream = (t, event) => applyMessage(t, { type: 'stream_event', event });
const mode = (t) => activity(t).mode;

test('a chat that does nothing is idle', () => {
  assert.deepEqual(activity(emptyTranscript()), { mode: 'idle', label: '' });
});

test('a new turn shows Working, then Thinking, then Writing', () => {
  let t = busy();
  assert.equal(activity(t).label, 'Working');
  t = stream(t, { type: 'message_start' });
  t = stream(t, { type: 'content_block_start', index: 0, content_block: { type: 'thinking' } });
  assert.equal(activity(t).label, 'Thinking');
  t = stream(t, { type: 'content_block_start', index: 1, content_block: { type: 'text' } });
  t = stream(t, { type: 'content_block_delta', index: 1, delta: { text: 'Hi' } });
  assert.deepEqual(activity(t), { mode: 'write', label: 'Writing' });
});

test('each kind of tool has its own mode, and it ends with the result', () => {
  for (const [name, want] of [['Bash', 'command'], ['Read', 'read'], ['Grep', 'search'], ['Edit', 'edit'], ['WebFetch', 'web'], ['mcp__clawdeck__browser_click', 'web'], ['Agent', 'agent'], ['mcp__x__y', 'tool']]) {
    let t = say(busy(), { type: 'tool_use', id: 'a', name, input: {} });
    assert.equal(mode(t), want, name);
    t = applyMessage(t, { type: 'user', message: { content: [{ type: 'tool_result', tool_use_id: 'a', content: 'ok' }] } });
    assert.equal(mode(t), 'think', name);
  }
});

test('the tools of an agent do not hide the agent', () => {
  let t = say(busy(), { type: 'tool_use', id: 'a', name: 'Agent', input: {} });
  t = applyMessage(t, { type: 'assistant', parent_tool_use_id: 'a', message: { content: [{ type: 'tool_use', id: 'b', name: 'Read', input: {} }] } });
  assert.equal(mode(t), 'agent');
});

test('an approval comes before everything else', () => {
  const t = { ...say(busy(), { type: 'tool_use', id: 'a', name: 'Bash', input: {} }), permissions: [{ id: 'p' }] };
  assert.deepEqual(activity(t), { mode: 'wait', label: 'Waiting for you' });
});

test('outcome tells how the last turn ended', () => {
  assert.equal(outcome(emptyTranscript()), 'idle');
  assert.equal(outcome(applyMessage(busy(), { type: 'result', subtype: 'success' })), 'done');
  assert.equal(outcome(applyMessage(busy(), { type: 'result', is_error: true, subtype: 'x', result: 'No' })), 'error');
});
