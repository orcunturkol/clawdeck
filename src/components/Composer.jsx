import { useEffect, useMemo, useRef, useState } from 'react';
import Icon from './Icon.jsx';
import Pet from './Pet.jsx';
import { insertToken, buildSend } from '../composerTokens.js';

export const MODES = [
  { value: 'default', label: 'Ask before edits' },
  { value: 'acceptEdits', label: 'Accept edits' },
  { value: 'auto', label: 'Auto' },
  { value: 'plan', label: 'Plan' },
  { value: 'dontAsk', label: "Don't ask" },
  { value: 'bypassPermissions', label: 'Bypass permissions' },
];
const CYCLE = ['default', 'acceptEdits', 'auto', 'plan'];

function readImage(file) {
  return new Promise((resolve) => {
    const r = new FileReader();
    r.onload = () => resolve({ mediaType: file.type, data: r.result.split(',')[1], url: r.result });
    r.readAsDataURL(file);
  });
}

export default function Composer({ running, disabled, commands, mode, setMode, webSearch, setWebSearch, onSend, onStop, draft, setDraft, lockedText, suggestion, remote, setRemote, provider, modes, petChat, petChatId }) {
  const agy = provider === 'antigravity';
  // Antigravity has fewer permission modes than Claude Code.
  const shownModes = modes ? MODES.filter((m) => modes.includes(m.value)) : MODES;
  const cycle = modes ? CYCLE.filter((m) => modes.includes(m)) : CYCLE;
  // token text -> attachment. Numbers stay stable per draft and reset on send.
  const [attachments, setAttachments] = useState({});
  const counts = useRef({ image: 0, file: 0 });
  const [pick, setPick] = useState(0);
  const [sent, setSent] = useState(0); // the robot jumps for each prompt
  const ref = useRef(null);

  const slash = /^\/\S*$/.test(draft) ? draft.slice(1).toLowerCase() : null;
  const matches = useMemo(() => {
    if (slash == null) return [];
    return commands.filter((c) => c.name.toLowerCase().includes(slash)).sort((a, b) => a.name.toLowerCase().indexOf(slash) - b.name.toLowerCase().indexOf(slash)).slice(0, 8);
  }, [slash, commands]);

  useEffect(() => setPick(0), [slash]);
  useEffect(() => {
    const el = ref.current;
    el.style.height = 'auto';
    el.style.height = Math.min(el.scrollHeight, 320) + 'px';
  }, [draft]);
  useEffect(() => { if (!disabled) ref.current.focus(); }, [disabled]);

  const send = () => {
    if (!draft.trim()) return;
    const out = buildSend(draft, attachments);
    onSend(out.text, out.images);
    setSent((n) => n + 1);
    setDraft('');
    setAttachments({});
    counts.current = { image: 0, file: 0 };
  };

  const choose = (c) => { setDraft(`/${c.name} `); ref.current.focus(); };

  const onKey = (e) => {
    if (matches.length) {
      if (e.key === 'ArrowDown') { e.preventDefault(); setPick((pick + 1) % matches.length); return; }
      if (e.key === 'ArrowUp') { e.preventDefault(); setPick((pick - 1 + matches.length) % matches.length); return; }
      if (e.key === 'Tab' || (e.key === 'Enter' && !e.shiftKey)) { e.preventDefault(); choose(matches[pick]); return; }
      if (e.key === 'Escape') { setDraft(draft + ' '); return; }
    }
    // Tab or Right arrow takes Claude's suggested next prompt into the empty box.
    if (suggestion && !draft && ((e.key === 'Tab' && !e.shiftKey) || e.key === 'ArrowRight')) {
      e.preventDefault();
      setDraft(suggestion);
      return;
    }
    if (e.key === 'Tab' && e.shiftKey) {
      e.preventDefault();
      const i = cycle.indexOf(mode);
      setMode(cycle[(i + 1) % cycle.length]);
      return;
    }
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send(); }
    if (e.key === 'Escape' && running) onStop();
  };

  // Add attachments as tokens at the caret. The caret is read before any await.
  const addTokens = (items) => {
    const el = ref.current;
    let text = el.value;
    let caret = el.selectionStart;
    const added = {};
    for (const [kind, item] of items) {
      const token = `[${kind}${++counts.current[kind]}]`;
      added[token] = { kind, ...item };
      ({ text, caret } = insertToken(text, caret, token));
    }
    setAttachments((prev) => ({ ...prev, ...added }));
    setDraft(text);
    requestAnimationFrame(() => { el.focus(); el.setSelectionRange(caret, caret); });
  };

  const onPaste = async (e) => {
    const files = [...e.clipboardData.files].filter((f) => f.type.startsWith('image/'));
    if (!files.length) return;
    e.preventDefault();
    const el = ref.current;
    const caret = el.selectionStart;
    const read = await Promise.all(files.map(readImage));
    el.setSelectionRange(caret, caret);
    addTokens(read.map(({ mediaType, data }) => ['image', { mediaType, data }]));
  };

  const onDrop = async (e) => {
    const files = [...e.dataTransfer.files];
    if (!files.length) return;
    e.preventDefault();
    const imgs = files.filter((f) => f.type.startsWith('image/'));
    const others = files.filter((f) => !f.type.startsWith('image/'));
    const read = (await Promise.all(imgs.map(readImage))).map(({ mediaType, data }) => ({ mediaType, data }));
    // One batch, so the second call does not read a stale textarea value.
    addTokens([...others.map((f) => ['file', { path: window.deck.pathForFile(f) }]), ...read.map((r) => ['image', r])]);
  };

  return (
    <div className="composer" onDrop={onDrop} onDragOver={(e) => e.preventDefault()}>
      {matches.length > 0 && (
        <ul className="slash-menu" id="slash-menu" role="listbox" aria-label="Skills and commands">
          {matches.map((c, i) => (
            <li key={c.name} id={`slash-${i}`} role="option" aria-selected={i === pick} className={i === pick ? 'on' : ''} onMouseDown={(e) => { e.preventDefault(); choose(c); }}>
              <span className="slash-name">/{c.name}</span>
              <span className="slash-desc">{c.description}</span>
            </li>
          ))}
        </ul>
      )}
      <textarea
        ref={ref} data-testid="composer-input" rows={1}
        aria-label={agy ? 'Message to Antigravity' : 'Message to Claude'} aria-autocomplete="list"
        aria-controls={matches.length ? 'slash-menu' : undefined} aria-activedescendant={matches.length ? `slash-${pick}` : undefined} value={draft} disabled={disabled}
        placeholder={lockedText || (disabled ? `Starting ${agy ? 'Antigravity' : 'Claude Code'}` : suggestion || (agy ? 'Message Antigravity, or type / for commands' : 'Message Claude, or type / for skills and commands'))}
        className={suggestion && !draft ? 'suggesting' : ''}
        onChange={(e) => setDraft(e.target.value)} onKeyDown={onKey} onPaste={onPaste}
      />
      <div className="composer-bar">
        <label className="mode">
          <span className="sr-only">Permission mode</span>
          <select value={mode} onChange={(e) => setMode(e.target.value)} title="Shift+Tab cycles modes">
            {shownModes.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
          </select>
        </label>
        <button className={`web-toggle ${webSearch && !agy ? 'on' : ''}`} aria-pressed={webSearch && !agy} aria-label="Web search" onClick={() => setWebSearch(!webSearch)} disabled={agy}
          title={agy ? 'Not available for Antigravity chats: Antigravity can always search the web.' : webSearch ? 'Claude can search the web and open pages' : 'Claude cannot use the web'}>
          <Icon name="globe" /><span className="label">Web search</span>
        </button>
        <button
          className={`web-toggle ${remote !== 'off' ? 'on' : ''} ${remote === 'connecting' ? 'connecting' : ''}`} aria-pressed={remote !== 'off'} aria-label="Remote control"
          disabled={disabled || agy} onClick={() => setRemote(remote === 'off')}
          title={agy ? 'Not available for Antigravity chats' : { off: 'Continue this chat in the Claude app or on claude.ai/code', connecting: 'Remote control is connecting', on: 'Remote control is on. Click to turn it off.' }[remote]}
        >
          <Icon name="phone" /><span className="label">Remote control</span>
        </button>
        <span className="hint">{suggestion && !draft ? 'Tab or → takes the suggestion, Enter sends' : 'Enter to send, Shift+Enter for a new line'}</span>
        {/* One button, so the robot in it stays when Send becomes Stop. */}
        <button className={`pet-button ${running ? 'stop' : 'primary'}`} aria-label={running ? 'Stop' : 'Send'} onClick={running ? onStop : send} disabled={!running && (disabled || !draft.trim())}>
          <Pet t={petChat} chatId={petChatId} draft={draft} sent={sent} />
          {running && <Icon name="stop" />}
          <span className="label">{running ? 'Stop' : 'Send'}</span>
        </button>
      </div>
    </div>
  );
}
