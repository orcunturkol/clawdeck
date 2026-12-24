import { stoppedByUser } from './result.js';

// Which events of a chat can make a sound. Pure, so the tests can read it; src/player.js plays.

// hook: the name of the event in Claude Code. sound: the first choice, a name from src/samples.js.
export const EVENTS = [
  { key: 'sent', label: 'Prompt sent', hook: 'UserPromptSubmit', sound: 'song', on: true, main: true },
  { key: 'done', label: 'Finished', hook: 'Stop', sound: 'chime', on: true, main: true },
  { key: 'question', label: 'Question for you', hook: 'AskUserQuestion', sound: 'question', on: true, main: true },
  { key: 'approval', label: 'Approval needed', hook: 'PermissionRequest', sound: 'knock', on: true, main: true },
  { key: 'plan', label: 'Plan to approve', hook: 'ExitPlanMode', sound: 'harp', on: true, main: true },
  { key: 'error', label: 'Stopped with an error', hook: 'StopFailure', sound: 'fail', on: true, main: true },
  { key: 'limit', label: 'Usage limit reached', hook: 'StopFailure, rate_limit', sound: 'alert', on: true, main: true },
  { key: 'start', label: 'Work starts', hook: 'UserPromptSubmit', sound: 'blip' },
  { key: 'interrupt', label: 'You press Stop', hook: 'Interrupt', sound: 'thud' },
  { key: 'open', label: 'Chat opens', hook: 'SessionStart', sound: 'powerup' },
  { key: 'end', label: 'Chat ends by itself', hook: 'SessionEnd', sound: 'powerdown' },
  { key: 'toolStart', label: 'Tool starts', hook: 'PreToolUse', sound: 'tick' },
  { key: 'toolDone', label: 'Tool finished', hook: 'PostToolUse', sound: 'pop' },
  { key: 'toolError', label: 'Tool failed', hook: 'PostToolUseFailure', sound: 'buzz' },
  { key: 'denied', label: 'Auto mode denied a tool', hook: 'PermissionDenied', sound: 'buzz' },
  { key: 'agentStart', label: 'Agent starts', hook: 'SubagentStart', sound: 'whoosh' },
  { key: 'agentDone', label: 'Agent finished', hook: 'SubagentStop', sound: 'marimba' },
  { key: 'background', label: 'Background task ends', hook: 'task_notification', sound: 'sonar' },
  { key: 'taskNew', label: 'Task added', hook: 'TaskCreated', sound: 'droplet' },
  { key: 'taskDone', label: 'Task completed', hook: 'TaskCompleted', sound: 'coin' },
  { key: 'compact', label: 'Compacting starts', hook: 'PreCompact', sound: 'whoosh' },
  { key: 'compacted', label: 'Compacting finished', hook: 'PostCompact', sound: 'glass' },
  { key: 'notification', label: 'Other notification', hook: 'Notification', sound: 'bell' },
  { key: 'model', label: 'Model changed', hook: 'PostModelSwitch', sound: 'blip' },
  { key: 'teammate', label: 'Teammate has no work', hook: 'TeammateIdle', sound: 'droplet' },
  { key: 'config', label: 'Settings file changed', hook: 'ConfigChange', sound: 'tick' },
  { key: 'instructions', label: 'CLAUDE.md loaded', hook: 'InstructionsLoaded', sound: 'tick' },
];
const byKey = Object.fromEntries(EVENTS.map((e) => [e.key, e]));

export const DEFAULTS = { muted: false, volume: 0.5, quiet: true, events: {} };
// The choice for one event: what the user saved, else the first choice.
export const choiceOf = (settings, key) => settings.events[key] || { on: Boolean(byKey[key].on), sound: byKey[key].sound, volume: 1 };

// Events that the messages do not show; the main process sends them as { type: 'hook', event }.
const HOOKS = {
  SessionStart: 'open', PermissionDenied: 'denied', SubagentStart: 'agentStart', SubagentStop: 'agentDone',
  TaskCreated: 'taskNew', TaskCompleted: 'taskDone', PreCompact: 'compact', PostCompact: 'compacted', Notification: 'notification',
  PostModelSwitch: 'model', TeammateIdle: 'teammate', ConfigChange: 'config', InstructionsLoaded: 'instructions',
  BackgroundTask: 'background',
};

// The key of the sound event for a deck event, or null.
export function soundFor(e) {
  switch (e.type) {
    case 'sent': return 'sent';
    case 'permission': return { AskUserQuestion: 'question', ExitPlanMode: 'plan' }[e.toolName] || 'approval';
    case 'running': return e.running ? 'start' : null;
    case 'hook': return HOOKS[e.event] || null;
    case 'session-ended': return 'end';
    case 'sdk': return fromMessage(e.msg);
    default: return null;
  }
}

function fromMessage(m) {
  if (m.type === 'result') {
    if (stoppedByUser(m)) return 'interrupt';
    return m.is_error ? 'error' : 'done';
  }
  if (m.parent_tool_use_id) return null; // the tools of an agent
  const blocks = Array.isArray(m.message?.content) ? m.message.content : [];
  if (m.type === 'assistant') {
    if (m.error === 'rate_limit') return 'limit';
    return blocks.some((b) => b.type === 'tool_use' && !['AskUserQuestion', 'ExitPlanMode'].includes(b.name)) ? 'toolStart' : null;
  }
  const result = m.type === 'user' && blocks.find((b) => b.type === 'tool_result');
  return result ? (result.is_error ? 'toolError' : 'toolDone') : null;
}

// Events come close together; the user must still hear the one that matters.
// last: { key, at } of the sound before, playing: it did not end yet.
export function mayPlay(key, now, last, playing) {
  if (!last) return true;
  const age = now - last.at;
  if (key === last.key && age < 1000) return false;
  if (key === 'error' && last.key === 'limit' && age < 5000) return false; // the same stop, told twice
  return Boolean(byKey[key].main) || !playing;
}
