// What a screen reader hears for an event of a chat. '' means nothing.
// `chat` is the name of a chat in the background, or '' for the open one.
export function announcement(e, agent, chat = '') {
  let text = '';
  if (e.type === 'permission') {
    if (e.toolName === 'AskUserQuestion') text = `${agent} has a question for you`;
    else if (e.toolName === 'ExitPlanMode') text = `${agent} has a plan for you to approve`;
    else text = `${agent} waits for your approval to use ${e.toolName.replace(/^mcp__.+?__/, '')}`;
  } else if (e.type === 'sdk' && e.msg.type === 'result') {
    text = e.msg.is_error ? `${agent} stopped with an error` : `${agent} finished`;
  } else if (e.type === 'session-ended') {
    text = `${agent} stopped`;
  }
  return text && chat ? `${chat}: ${text}` : text;
}
