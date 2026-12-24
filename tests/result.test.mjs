import { test } from 'node:test';
import assert from 'node:assert/strict';
import { applyMessage, emptyTranscript, fromHistory } from '../src/transcript.js';
import { announcement } from '../src/announce.js';
import { outcome } from '../src/activity.js';
import { errorText } from '../src/result.js';

const DIAG = '[ede_diagnostic] result_type=user last_content_type=n/a stop_reason=null';
// What Claude Code sends after Stop.
const STOP = { type: 'result', subtype: 'error_during_execution', is_error: true, errors: [DIAG], terminal_reason: 'aborted_streaming' };

test('Stop is not an error', () => {
  const t = applyMessage({ ...emptyTranscript(), running: true }, STOP);
  assert.equal(t.items.at(-1).stopped, true);
  assert.equal(outcome(t), 'idle');
  assert.equal(announcement({ type: 'sdk', msg: STOP }), 'You stopped Claude');
  const old = fromHistory([{ type: 'user', message: { content: [{ type: 'text', text: '[Request interrupted by user for tool use]' }] } }]);
  assert.deepEqual([old.items[0].kind, old.items[0].text], ['notice', 'You stopped Claude.']);
});

test('an error has words for the user and never the diagnostic line', () => {
  assert.equal(errorText({ errors: [DIAG, 'The disk is full'] }), 'The disk is full');
  assert.match(errorText({ subtype: 'error_during_execution', errors: [DIAG] }), /before it finished/);
  assert.match(errorText({ subtype: 'error_max_turns' }), /limit of steps/);
  assert.match(errorText({ terminal_reason: 'prompt_too_long', errors: [DIAG] }), /compact/);
  assert.equal(errorText({ result: 'API Error: 400 bad request' }), 'API Error: 400 bad request');
});
