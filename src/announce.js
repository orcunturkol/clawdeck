import { stoppedByUser } from './result.js';

// What a screen reader hears for an event of a chat. '' means nothing.
// `chat` is the name of a chat in the background, or '' for the open one.
export function announcement(e, chat = '') {
  let text = '';
  if (e.type === 'permission') {
    if (e.toolName === 'AskUserQuestion') text = 'Claude has a question for you';
    else if (e.toolName === 'ExitPlanMode') text = 'Claude has a plan for you to approve';
    else text = `Claude waits for your approval to use ${e.toolName.replace(/^mcp__.+?__/, '')}`;
  } else if (e.type === 'sdk' && e.msg.type === 'result') {
    text = stoppedByUser(e.msg) ? 'You stopped Claude' : e.msg.is_error ? 'Claude stopped with an error' : 'Claude finished';
  } else if (e.type === 'session-ended') {
    text = 'Claude stopped';
  }
  return text && chat ? `${chat}: ${text}` : text;
}
