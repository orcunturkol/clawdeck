// What a chat does now, for the status line and the robot in the Send button (src/pet.js): { mode, label }.
const TOOLS = {
  Bash: ['command', 'Running a command'], PowerShell: ['command', 'Running a command'],
  Read: ['read', 'Reading'], Glob: ['search', 'Searching the files'], Grep: ['search', 'Searching the files'], ToolSearch: ['search', 'Looking for a tool'],
  Edit: ['edit', 'Editing'], MultiEdit: ['edit', 'Editing'], NotebookEdit: ['edit', 'Editing'], Write: ['edit', 'Writing a file'],
  WebFetch: ['web', 'Reading a web page'], WebSearch: ['web', 'Searching the web'],
  Agent: ['agent', 'Working with an agent'], Task: ['agent', 'Working with an agent'],
};

export function activity(t) {
  if (t.permissions.length) return { mode: 'wait', label: 'Waiting for you' };
  if (!t.running) return { mode: 'idle', label: '' };
  if (t.status === 'compacting') return { mode: 'compact', label: 'Compacting' };
  // The newest tool that still runs. The tools of an agent show under the agent, so they do not count.
  const tool = Object.values(t.tools).filter((x) => x.status === 'running' && !x.parent).pop();
  if (tool) {
    if (tool.name.startsWith('mcp__clawdeck__')) return { mode: 'web', label: 'Using the browser' };
    const [mode, label] = TOOLS[tool.name] || ['tool', 'Using a tool'];
    return { mode, label };
  }
  const live = Object.values(t.live?.blocks || {}).pop();
  if (live?.type === 'text' && live.text) return { mode: 'write', label: 'Writing' };
  if (live?.type === 'thinking') return { mode: 'think', label: 'Thinking' };
  return { mode: 'think', label: 'Working' };
}

// How the last turn ended: 'done', 'error', or 'idle' when no turn ended or the user stopped it.
export function outcome(t) {
  const last = t.items.at(-1);
  return last?.kind === 'result' && !last.stopped ? (last.ok ? 'done' : 'error') : 'idle';
}
