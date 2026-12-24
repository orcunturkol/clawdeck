import { useRef, useState } from 'react';
import { call } from '../api.js';
import { ago, baseName, folderPath, since, tidyPaths } from '../format.js';
import { descriptionFor } from '../titles.js';
import Icon from './Icon.jsx';
import { useLeaving } from '../leaving.js';
import { dragRow } from '../drag.js';
import { arrange, move } from '../order.js';
import { updateLabel } from './TopBar.jsx';

const STATUS = {
  busy: ['Working', 'busy'],
  shell: ['Running a command', 'busy'],
  waiting: ['Waiting for you', 'wait'],
  needs_input: ['Waiting for you', 'wait'],
  idle: ['Idle', 'idle'],
};

const PLACE_ICON = { 'this window': 'window', terminal: 'terminal' };

export function where(r) {
  if (r.mine) return 'this window';
  if (r.entrypoint === 'cli') return 'terminal';
  if (r.entrypoint?.startsWith('sdk')) return 'app';
  return r.entrypoint || 'unknown';
}

// The title as a text box: Enter or a click elsewhere keeps the new name, Escape keeps the old one.
export function TitleEdit({ value, className, onDone }) {
  // Enter and Escape return the focus to the row; a click elsewhere keeps the focus where it went.
  const [text, setText] = useState(value);
  const ended = useRef(false);
  const done = (save, byKey) => {
    if (ended.current) return;
    ended.current = true;
    const name = text.trim();
    onDone(save && name && name !== value ? name : null, byKey);
  };
  return (
    <input
      className={`title-edit ${className}`} value={text} aria-label="Session name" autoFocus onFocus={(e) => e.target.select()}
      onChange={(e) => setText(e.target.value)} onBlur={() => done(true)}
      onKeyDown={(e) => {
        if (e.key === 'Enter') done(true, true);
        if (e.key === 'Escape') done(false, true);
      }}
    />
  );
}

// While a name is typed, rows keep their places: a moved row takes the focus from the text box.
function useSteady(list, editing) {
  const order = useRef(null);
  if (!editing) { order.current = null; return list; }
  if (!order.current) order.current = list.map((r) => r.sessionId);
  const at = new Map(order.current.map((id, i) => [id, i]));
  const place = (r) => at.get(r.sessionId) ?? order.current.length;
  return [...list].sort((a, b) => place(a) - place(b));
}

const focusRename = (id) => requestAnimationFrame(() => document.querySelector(`[data-rename="${id}"]`)?.focus());

function RenameButton({ id, onClick }) {
  return (
    <button className="run-close row-rename" data-rename={id} aria-label="Rename this session" title="Rename this session" onClick={onClick}>
      <svg viewBox="0 0 12 12" aria-hidden="true"><path d="M2 10l.6-2.4L8 2.2 9.8 4 4.4 9.4zM7 3.2L8.8 5" /></svg>
    </button>
  );
}

function Shells({ shells, onStop, tools }) {
  const rows = useLeaving(shells, (sh) => sh.pid);
  if (!rows.length) return null;
  return (
    <ul className="run-shells">
      {rows.map(({ item, leaving }) => <Shell key={item.pid} sh={item} leaving={leaving} onStop={onStop} tools={tools} />)}
    </ul>
  );
}

function Shell({ sh, leaving, onStop, tools }) {
  const title = descriptionFor(sh.command, tools);
  return (
    <li className={`shell ${leaving ? 'leaving' : ''}`} inert={Boolean(leaving)}>
      <span className="shell-line">
        <Icon name="shell" />
        {title
          ? <span className="shell-cmd shell-title" data-testid="running-title" title={tidyPaths(sh.command)}>{title}</span>
          : <code className="shell-cmd" data-testid="running-title" title={sh.command}>{tidyPaths(sh.command.split('\n')[0])}</code>}
      </span>
      <span className="shell-meta">
        {sh.ports.length > 0 && <span className="shell-ports">{sh.ports.map((p) => `:${p}`).join(' ')}</span>}
        <span>{since(sh.startedAt)}</span>
        <button className="small" onClick={() => onStop(sh)}>Stop</button>
      </span>
    </li>
  );
}

const TO_QUESTS = { id: 'quests', label: 'Move to side quests' };
const TO_WORK = { id: 'work', label: 'Move back to work' };
const openMenu = (e, items) => { e.preventDefault(); return call('win:menu', { items, x: e.clientX, y: e.clientY }); };

// The rows of the Running tab and of the Quests tab. Drag a row to give it another place, or drop it on the other tab.
// Alt+Up, Alt+Down and the right-click menu do the same.
function RunList({ running, quests, activeId, onView, onStop, onClose, onRename, toolsOf, onOrder, onQuest, announce }) {
  const [editing, setEditing] = useState(null);
  const [held, setHeld] = useState(null); // the list as it was when the drag began
  const [moved, setMoved] = useState(false);
  const steady = useSteady(running, editing);
  const rows = useLeaving(held || steady, (r) => r.sessionId);
  const list = held || steady;
  const ids = list.map((r) => r.sessionId);
  const sort = (from, to) => { setMoved(true); onOrder(move(ids, from, to)); };
  const step = (r, by) => {
    const from = ids.indexOf(r.sessionId), to = from + by;
    if (to < 0 || to >= ids.length) return;
    sort(from, to);
    announce(`${r.title || r.name || 'Chat'}: place ${to + 1} of ${ids.length}`);
  };
  const menu = async (e, r) => {
    const i = ids.indexOf(r.sessionId);
    const pick = await openMenu(e, [
      { id: 'up', label: 'Move up', enabled: i > 0 }, { id: 'down', label: 'Move down', enabled: i < ids.length - 1 },
      quests ? TO_WORK : TO_QUESTS, { id: 'rename', label: 'Rename' },
    ]);
    if (pick === 'up' || pick === 'down') step(r, pick === 'up' ? -1 : 1);
    else if (pick === 'rename') setEditing(r.sessionId);
    else if (pick) onQuest(r, pick === 'quests');
  };
  const drag = (e, r) => dragRow(e, {
    row: e.currentTarget, sort: true, accepts: [quests ? 'work' : 'quests'],
    onStart: () => setHeld(steady), onEnd: () => setHeld(null), onSort: sort, onDrop: (tab) => onQuest(r, tab === 'quests'),
  });
  // The closed row takes the focus with it, so the keyboard goes to the row next to it.
  const close = (e, r) => {
    const li = e.currentTarget.closest('li'), next = li.nextElementSibling || li.previousElementSibling;
    if (onClose(r) !== false) next?.querySelector('.run-main')?.focus();
  };
  return (
    <section className="running" aria-label={quests ? 'Side quests' : 'Running Claude Code sessions'}>
      {rows.length === 0 && <p className="muted pad">{quests ? 'No side quests. Start one here, or drag a chat onto this tab.' : 'No Claude Code session is running.'}</p>}
      <ul className={`run-list ${moved ? 'moved' : ''}`}>
        {rows.map(({ item: r, leaving }) => {
          const [label, tone] = r.past ? [ago(r.lastAnswer), 'past'] : STATUS[r.status] || [r.status, 'busy'];
          const meta = <span className="run-meta">{baseName(r.cwd)}, {r.past ? '' : `${where(r)}, `}{label.toLowerCase()}</span>;
          const open = r.sessionId === activeId; // known at once; the list itself refreshes every 2 s
          return (
            <li
              key={r.sessionId} className={`run ${tone} ${open ? 'active' : ''} ${leaving ? 'leaving' : ''}`} inert={Boolean(leaving)}
              onPointerDown={(e) => drag(e, r)} onContextMenu={(e) => menu(e, r)}
              onKeyDown={(e) => { if (e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown') && editing !== r.sessionId) { e.preventDefault(); step(r, e.key === 'ArrowUp' ? -1 : 1); } }}
            >
              <div className="run-row">
                {editing === r.sessionId ? (
                  <div className="run-main">
                    <span className="led" />
                    <Icon name={PLACE_ICON[where(r)] || 'app'} className="run-icon" />
                    <TitleEdit value={r.title || r.name} className="run-title" onDone={(name, byKey) => { setEditing(null); if (byKey) focusRename(r.sessionId); if (name) onRename(r.sessionId, r.cwd, name); }} />
                    {meta}
                  </div>
                ) : (
                  <button className="run-main" onClick={() => onView(r)} title={`${r.title || r.name}\n${folderPath(r.cwd)}${r.pid ? `\nProcess ${r.pid}` : ''}\nDrag to move it, or right-click`}>
                    <span className="led" />
                    <Icon name={PLACE_ICON[where(r)] || 'app'} className="run-icon" />
                    <span className="run-title">{r.title || r.name}</span>
                    {meta}
                  </button>
                )}
                {editing !== r.sessionId && <RenameButton id={r.sessionId} onClick={() => setEditing(r.sessionId)} />}
                {r.mine && !open && (
                  <button className="run-close" aria-label="Close this chat" title="Close this chat (its history stays)" onClick={(e) => close(e, r)}>
                    <svg viewBox="0 0 12 12" aria-hidden="true"><path d="M3 3l6 6M9 3l-6 6" /></svg>
                  </button>
                )}
              </div>
              <Shells shells={r.shells} onStop={onStop} tools={toolsOf(r.sessionId)} />
            </li>
          );
        })}
      </ul>
    </section>
  );
}

const CHECKED = {
  newest: 'You have the newest version.',
  offline: 'GitHub did not answer. Try again later.',
  none: 'This copy of Clawdeck cannot update itself.',
};

// The version, a check for a new one, and a restart. With a new version, the check button installs it.
function Version({ version, update, onUpdate, onRestart }) {
  const [checked, setChecked] = useState(''); // '', 'busy' or an answer of the check
  const [label, ready] = update ? updateLabel(update) : [checked === 'busy' ? 'Checking' : 'Check for updates', checked !== 'busy'];
  const check = () => {
    setChecked('busy');
    call('app:checkUpdate').then(setChecked, () => setChecked('offline'));
  };
  return (
    <div className="rail-foot">
      <span>Clawdeck {version}</span>
      <div className="rail-foot-actions">
        <button className="small" data-testid="app-update" onClick={update ? onUpdate : check} disabled={!ready}>{label}</button>
        <button className="small" data-testid="app-restart" onClick={onRestart} disabled={update?.step === 'installing'} title="Close Clawdeck and open it again">Restart</button>
      </div>
      <span role="status" data-testid="app-checked">{!update && CHECKED[checked]}</span>
    </div>
  );
}

export default function Sessions({ quests, isQuest, order, onOrder, onQuest, onNewQuest, announce, cwd, recent, sessions, activeId, running, onNew, onOpen, onView, onStopShell, onCloseChat, onRename, onPickDir, onDir, tab, setTab, version, update, onUpdate, onRestart, toolsOf }) {
  const live = new Map((running || []).map((r) => [r.sessionId, r]));
  const [editing, setEditing] = useState(null);
  const mine = sessions && sessions.filter((s) => !isQuest(s.sessionId));
  const rows = useSteady(mine || [], editing);
  const work = (running || []).filter((r) => !isQuest(r.sessionId));
  const sorted = arrange(work, order, (r) => r.sessionId);
  const lists = { activeId, onView, onStop: onStopShell, onClose: onCloseChat, onRename, toolsOf, onQuest, announce };
  const tabProps = (id) => ({ 'aria-pressed': tab === id, onClick: () => setTab(id) });
  return (
    <aside className="sessions">
      <div className="rail-tabs" role="group" aria-label="Sessions">
        <button {...tabProps('folder')} title="The chats of this folder">Folder</button>
        <button {...tabProps('running')} data-drop="work" title="Every Claude Code session that runs on this PC">Running <span className="tab-count" key={work.length}>{work.length}</span></button>
        <button {...tabProps('quests')} data-drop="quests" title="Side quests: chats that are not your work. Drop a chat here.">Quests <span className="tab-count" key={quests.length}>{quests.length}</span></button>
      </div>
      {tab === 'running' && <>
        <RunList key="running" running={sorted} onOrder={onOrder} {...lists} />
        {work.some((r) => order?.includes(r.sessionId)) && <button className="small sort-back" onClick={() => onOrder(null)} title="Forget your own order">Sort by last answer</button>}
      </>}
      {tab === 'quests' && <>
        <button className="new-session new-quest" onClick={onNewQuest}><Icon name="spark" />New side quest</button>
        <RunList key="quests" quests running={quests} onOrder={(ids) => onOrder(ids, true)} {...lists} />
      </>}
      {tab === 'folder' && <>
        <div className="folder">
          <button className="folder-name" onClick={onPickDir} title={`${folderPath(cwd)}\nClick to choose another folder`}>
            <span className="folder-base"><Icon name="folder" />{baseName(cwd)}</span>
            <span className="folder-path">{folderPath(cwd)}</span>
          </button>
          {recent.filter((d) => d !== cwd).length > 0 && (
            <select className="recent" value="" onChange={(e) => e.target.value && onDir(e.target.value)} aria-label="Recent folders">
              <option value="">Recent folders</option>
              {recent.filter((d) => d !== cwd).map((d) => <option key={d} value={d}>{folderPath(d)}</option>)}
            </select>
          )}
        </div>
        <button className="new-session" onClick={onNew}><Icon name="plus" />New session</button>
        <nav className="session-list" aria-label="Sessions in this folder">
          {sessions === null && <p className="muted pad">Loading sessions</p>}
          {mine?.length === 0 && <p className="muted pad">No sessions in this folder yet.</p>}
          {rows.map((s) => {
            const r = live.get(s.sessionId);
            const [label, tone] = r ? STATUS[r.status] || [r.status, 'busy'] : [];
            const cls = `session ${s.sessionId === activeId ? 'on' : ''} ${r ? `live ${tone}` : ''}`;
            const title = s.customTitle || s.summary || 'Untitled session';
            const meta = <span className="session-meta">{r ? `${label.toLowerCase()} in ${where(r)}` : ago(s.lastAnswer || s.lastModified)}{s.gitBranch ? `, ${s.gitBranch}` : ''}</span>;
            return (
              <div
                key={s.sessionId} className="session-row"
                onPointerDown={(e) => dragRow(e, { row: e.currentTarget, accepts: ['quests'], onDrop: () => onQuest({ ...s, cwd: s.cwd || cwd, title }, true) })}
                onContextMenu={async (e) => {
                  const pick = await openMenu(e, [TO_QUESTS, { id: 'rename', label: 'Rename' }]);
                  if (pick === 'rename') setEditing(s.sessionId);
                  else if (pick) onQuest({ ...s, cwd: s.cwd || cwd, title }, true);
                }}
              >
                {editing === s.sessionId ? (
                  <div className={cls}>
                    <TitleEdit value={title} className="session-title" onDone={(name, byKey) => { setEditing(null); if (byKey) focusRename(s.sessionId); if (name) onRename(s.sessionId, s.cwd || cwd, name); }} />
                    {meta}
                  </div>
                ) : (
                  <button className={cls} title={title} onClick={() => (r && !r.mine ? onView(r) : onOpen(s.sessionId))}>
                    <span className="session-title">{r && <span className="led" />}{title}</span>
                    {meta}
                  </button>
                )}
                {editing !== s.sessionId && <RenameButton id={s.sessionId} onClick={() => setEditing(s.sessionId)} />}
              </div>
            );
          })}
        </nav>
      </>}
      {version && <Version version={version} update={update} onUpdate={onUpdate} onRestart={onRestart} />}
    </aside>
  );
}
