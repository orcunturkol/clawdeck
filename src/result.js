// How a turn ended, in words for the user. m is the `result` message of Claude Code.

// Stop ends a turn as an "error" too, with a diagnostic line that is only for the makers of Claude Code.
export const stoppedByUser = (m) => /^aborted/.test(m.terminal_reason || '');

const REASONS = {
  max_turns: 'Claude reached the limit of steps for one turn. Send a message to continue.',
  budget_exhausted: 'The budget of this chat is used up.',
  prompt_too_long: 'The chat is too long for the model. Type /compact, or start a new session.',
  image_error: 'Claude cannot read an image in this chat.',
  malformed_tool_use_exhausted: 'Claude could not call a tool correctly. Send the message again.',
  turn_setup_failed: 'Claude Code could not start this turn. Send the message again.',
};
const SUBTYPES = { error_max_turns: REASONS.max_turns, error_max_budget_usd: REASONS.budget_exhausted };

export function errorText(m) {
  const said = [...(m.errors || []), m.errors?.length ? '' : m.result || ''].join('\n')
    .split('\n').filter((l) => !/^\s*\[ede_diagnostic\]/.test(l)).join('\n').trim();
  return said || REASONS[m.terminal_reason] || SUBTYPES[m.subtype] || 'Claude stopped before it finished. Send the message again.';
}
