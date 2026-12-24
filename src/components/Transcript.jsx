import { useEffect, useRef, useState } from 'react';
import Markdown from './Markdown.jsx';
import Tool from './Tool.jsx';
import Prompts from './Prompts.jsx';
import Icon from './Icon.jsx';
import { duration } from '../format.js';
import { activity } from '../activity.js';

function Thinking({ text, live }) {
  const [open, setOpen] = useState(false);
  return (
    <div className={`thinking ${live ? 'live' : ''}`}>
      <button className="tool-row" onClick={() => setOpen(!open)} aria-expanded={open}>
        <Icon name="bubble" />
        <span className="tool-name">{live ? 'Thinking' : 'Thought'}</span>
        <span className="tool-sum">{text.split('\n').find((l) => l.trim())?.slice(0, 140)}</span>
      </button>
      {open && <Markdown text={text} className="md thought" />}
    </div>
  );
}

const NOTICE_LINES = 3;

function Notice({ item }) {
  const [full, setFull] = useState(false);
  const lines = item.text.split('\n');
  const long = lines.length > NOTICE_LINES || item.text.length > 400;
  const shown = long && !full ? lines.slice(0, NOTICE_LINES).join('\n').slice(0, 400) + '…' : item.text;
  return (
    <div className="notice">
      {shown}{item.url && <> <a href={item.url} target="_blank" rel="noreferrer">{item.url}</a></>}
      {long && <> <button className="link" onClick={() => setFull(!full)}>{full ? 'Show less' : 'Show more'}</button></>}
    </div>
  );
}

function Item({ item, tools }) {
  switch (item.kind) {
    case 'user':
      return (
        <div className="user-msg">
          <span className="caret" aria-hidden>›</span>
          <div>
            {item.text && <div className="user-text">{item.text}</div>}
            {item.images > 0 && <div className="user-images">{item.images} image{item.images > 1 ? 's' : ''} attached</div>}
          </div>
        </div>
      );
    case 'text': return <Markdown text={item.text} />;
    case 'thinking': return <Thinking text={item.text} />;
    case 'tool': return tools[item.id] ? <Tool tool={tools[item.id]} tools={tools} /> : null;
    case 'notice': return <Notice item={item} />;
    case 'result':
      if (item.stopped) return <p className="turn-end">You stopped Claude{item.ms ? ` after ${duration(item.ms)}` : ''}.</p>;
      return item.ok
        ? <p className="turn-end">{duration(item.ms)}{item.cost ? `, $${item.cost.toFixed(2)}` : ''}</p>
        : <p className="turn-end err">{item.error}</p>;
    default: return null;
  }
}

export default function Transcript({ t, chatId, answer, empty }) {
  const ref = useRef(null);
  const stick = useRef(true);
  const onScroll = () => {
    const el = ref.current;
    stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
  };
  useEffect(() => {
    if (stick.current && ref.current) ref.current.scrollTop = ref.current.scrollHeight;
  });
  // A smaller window must not hide the newest lines, for example the buttons of an approval.
  useEffect(() => {
    const el = ref.current;
    const seen = new ResizeObserver(() => { if (stick.current) el.scrollTop = el.scrollHeight; });
    seen.observe(el);
    return () => seen.disconnect();
  }, []);
  // A thought has its own row as soon as it has text. Until then only the status line says "Thinking", and never both.
  const live = t.live ? Object.entries(t.live.blocks).sort(([a], [b]) => a - b).filter(([, b]) => b.type !== 'thinking' || b.text.trim()) : [];
  const { label } = activity(t), told = label === 'Thinking' && live.at(-1)?.[1].type === 'thinking';
  return (
    <div className="transcript" ref={ref} onScroll={onScroll}>
      <div className="transcript-inner">
        {t.items.length === 0 && !t.running && empty}
        {t.items.map((item) => <Item key={item.id} item={item} tools={t.tools} />)}
        {live.map(([k, b]) => (b.type === 'thinking' ? <Thinking key={`l${k}`} text={b.text} live /> : <Markdown key={`l${k}`} text={b.text} />))}
        <Prompts key={chatId} permissions={t.permissions} answer={answer} />
        {t.running && !t.permissions.length && !told && <p className="working"><span className="led" /><span key={label} className="working-label">{label}</span><span className="dots" aria-hidden>...</span></p>}
      </div>
    </div>
  );
}
