import { useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { call } from '../api.js';
import { folderPath } from '../format.js';
import { useLeaving } from '../leaving.js';
import { dragRow } from '../drag.js';
import { COLORS, dropTab, regroup, strip } from '../groups.js';
import Icon from './Icon.jsx';
import { TitleEdit } from './Sessions.jsx';

const STATE = { busy: 'working', wait: 'waiting for you', idle: 'idle', asleep: 'closed to save memory, a click opens it again', view: 'read only' };

const nameOf = (g) => (g.name ? `"${g.name}"` : `the ${g.color.toLowerCase()} group`);
const colorOf = (g) => ({ '--group': (COLORS.find(([name]) => name === g.color) || COLORS[0])[1] });

// Name, color and actions of a group. It closes with Escape or a click elsewhere.
function GroupEditor({ group, at, onChange, onNew, onClose, onUngroup, onDone }) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    el.showPopover();
    el.querySelector('input').select();
    const toggled = (e) => { if (e.newState === 'closed') onDone(); };
    el.addEventListener('toggle', toggled);
    return () => el.removeEventListener('toggle', toggled);
  }, []);
  const act = (fn) => () => { ref.current.hidePopover(); fn(); };
  return (
    <div ref={ref} popover="auto" className="group-editor" role="dialog" aria-label="Tab group" style={{ left: Math.min(at, window.innerWidth - 256) }}>
      <input value={group.name} placeholder="Name this group" aria-label="Name of the group" maxLength={40} autoFocus
        onChange={(e) => onChange({ name: e.target.value })} onKeyDown={(e) => { if (e.key === 'Enter') ref.current.hidePopover(); }} />
      <div className="group-colors" role="group" aria-label="Color">
        {COLORS.map(([name, color]) => (
          <button key={name} style={{ '--group': color }} aria-label={name} title={name} aria-pressed={group.color === name} onClick={() => onChange({ color: name })} />
        ))}
      </div>
      <button onClick={act(onNew)}>New chat in this group</button>
      <button onClick={act(onUngroup)}>Ungroup</button>
      <button onClick={act(onClose)}>Close all its chats</button>
    </div>
  );
}

// The open chats as tabs of a browser. Drag to sort, middle click to close, right click for the rest.
export default function Tabs({ tabs, activeId, onOpen, onClose, onNew, onOrder, onRename, onQuest, groups, setGroups, onNewIn, onNewQuest, onShowAll, onList, announce }) {
  const [editing, setEditing] = useState(null);
  const [held, setHeld] = useState(null); // the strip as it was when the drag began
  const [edited, setEdited] = useState(null); // the group with an open editor: { id, at }
  const items = strip(tabs, groups, activeId);
  const list = held || items;
  const rows = useLeaving(list, (x) => x.key);
  const sort = (from, to) => {
    const { order, groupId } = dropTab(list, from, to);
    onOrder(order);
    setGroups(regroup(groups, list[from].key, groupId));
  };
  // Alt+Left and Alt+Right do the same as a drag to the next place.
  const step = (e, t) => {
    const by = { ArrowLeft: -1, ArrowRight: 1 }[e.key], from = list.findIndex((x) => x.key === t.id), to = from + by;
    if (!by || !e.altKey || editing === t.id) return;
    e.preventDefault();
    if (to < 0 || to >= list.length) return;
    const { groupId } = dropTab(list, from, to), g = groups.find((x) => x.id === groupId), el = document.activeElement;
    flushSync(() => sort(from, to));
    el.focus();
    announce(`${t.title}: place ${to + 1} of ${list.length}${g ? `, in ${nameOf(g)}` : ''}`);
  };
  const change = (id, patch) => setGroups(groups.map((g) => (g.id === id ? { ...g, ...patch } : g)));
  const edit = (id) => {
    const chip = document.querySelector(`[data-group="${id}"]`);
    chip?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    if (chip) setEdited({ id, at: chip.getBoundingClientRect().left });
  };
  // Linux sends contextmenu while the button is still down, and its release would close the new popover at once.
  const editFrom = (e, id) => {
    e.preventDefault();
    if (e.buttons) window.addEventListener('pointerup', () => setTimeout(() => edit(id)), { once: true });
    else edit(id);
  };
  const newGroup = (t) => {
    const id = crypto.randomUUID(), used = groups.map((g) => g.color);
    flushSync(() => setGroups([...regroup(groups, t.id, null), { id, name: '', color: (COLORS.find(([name]) => !used.includes(name)) || COLORS[0])[0], folded: false, ids: [t.id] }]));
    edit(id);
  };
  const menu = async (e, t, group) => {
    e.preventDefault();
    const i = list.findIndex((x) => x.key === t.id), view = t.state === 'view', line = { type: 'separator' };
    const pick = await call('win:menu', { x: e.clientX, y: e.clientY, items: [
      { id: 'left', label: 'Move left', enabled: i > 0 }, { id: 'right', label: 'Move right', enabled: i < list.length - 1 }, line,
      { id: 'group', label: 'Add to a new group', enabled: !view },
      ...groups.filter((g) => g !== group).map((g) => ({ id: `to:${g.id}`, label: `Add to ${nameOf(g)}`, enabled: !view })),
      ...(group ? [{ id: 'ungroup', label: 'Remove from the group' }] : []), line,
      { id: 'quest', label: t.quest ? 'Move back to work' : 'Move to side quests', enabled: !view },
      { id: 'rename', label: 'Rename', enabled: !t.fresh && !view }, { id: 'close', label: 'Close' },
    ] });
    if (pick === 'left' || pick === 'right') sort(i, i + (pick === 'left' ? -1 : 1));
    else if (pick === 'group') newGroup(t);
    else if (pick === 'ungroup') setGroups(regroup(groups, t.id, null));
    else if (pick?.startsWith('to:')) setGroups(regroup(groups, t.id, pick.slice(3)));
    else if (pick === 'quest') onQuest(t, !t.quest);
    else if (pick === 'rename') setEditing(t.id);
    else if (pick === 'close') onClose(t);
  };
  // The same functions for a user who does not know the right-click.
  const more = async (e) => {
    const r = e.currentTarget.getBoundingClientRect(), t = tabs.find((x) => x.id === activeId && x.state !== 'view'), line = { type: 'separator' };
    const pick = await call('win:menu', { x: r.left, y: r.bottom, items: [
      { id: 'new', label: 'New chat' }, { id: 'quest', label: 'New side quest' }, line,
      { id: 'group', label: 'Put this chat into a new group', enabled: Boolean(t) }, ...groups.map((g) => ({ id: `edit:${g.id}`, label: `Edit ${nameOf(g)}` })), line,
      { id: 'all', label: 'Show or hide all chats' }, { id: 'list', label: 'Use a list, not tabs' },
    ] });
    if (pick === 'group') newGroup(t);
    else if (pick?.startsWith('edit:')) edit(pick.slice(5));
    else ({ new: onNew, quest: onNewQuest, all: onShowAll, list: onList })[pick]?.();
  };
  // With more tabs than room the strip scrolls; the open tab stays in view.
  const listRef = useRef(null);
  useEffect(() => { listRef.current.querySelector('.tab.on')?.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }, [activeId, tabs.length]);
  const open = edited && groups.find((g) => g.id === edited.id);
  const members = (g) => tabs.filter((t) => g.ids.includes(t.id));
  return (
    <nav className="tabs" aria-label="Open chats">
      <ul className="tab-list" ref={listRef}>
        {rows.map(({ item: { key, tab: t, group, count, state }, leaving }) => (t ? (
          <li key={key} className={`tab ${t.state} ${t.id === activeId ? 'on' : ''} ${group ? 'grouped' : ''} ${leaving ? 'leaving' : ''}`} style={group && colorOf(group)} inert={Boolean(leaving)}
            onPointerDown={(e) => dragRow(e, {
              row: e.currentTarget, sort: true, axis: 'x', accepts: t.state === 'view' ? [] : [t.quest ? 'work' : 'quests'],
              onStart: () => setHeld(items), onEnd: () => setHeld(null), onSort: sort, onDrop: (to) => onQuest(t, to === 'quests'),
            })}
            onContextMenu={(e) => menu(e, t, group)} onKeyDown={(e) => step(e, t)}
            onMouseDown={(e) => { if (e.button === 1) e.preventDefault(); }}
            onAuxClick={(e) => { if (e.button === 1) onClose(t); }}>
            {editing === t.id
              ? <TitleEdit value={t.title} className="tab-edit" onDone={(name) => { setEditing(null); if (name) onRename(t.id, t.cwd, name); }} />
              : (
                <button className="tab-main" aria-current={t.id === activeId ? 'page' : undefined} title={`${t.title}\n${folderPath(t.cwd)}\n${STATE[t.state]}\nDrag to move it, or right-click for groups`} onClick={() => onOpen(t)}>
                  {t.quest ? <Icon name="spark" /> : null}<span className="led" /><span className="tab-title">{t.title}</span><span className="sr-only">, {STATE[t.state]}</span>
                </button>
              )}
            <button className="tab-close" aria-label={`Close ${t.title}`} title="Close (its history stays)" onClick={() => onClose(t)}>
              <svg viewBox="0 0 12 12" aria-hidden="true"><path d="M3 3l6 6M9 3l-6 6" /></svg>
            </button>
          </li>
        ) : (
          <li key={key} className={`group-chip ${leaving ? 'leaving' : ''}`} style={colorOf(group)} inert={Boolean(leaving)}>
            <button data-group={group.id} aria-expanded={!group.folded} title={`${group.name || 'Group without a name'}\nClick to fold or unfold, right-click to edit`}
              aria-label={`${group.name || `${group.color} group`}, ${count} chat${count === 1 ? '' : 's'}${group.folded && state ? `, one is ${STATE[state]}` : ''}`}
              onClick={() => change(group.id, { folded: !group.folded })} onContextMenu={(e) => editFrom(e, group.id)}>
              {group.folded && state && <span className={`led ${state}`} />}{group.name && <span className="group-name">{group.name}</span>}{group.folded && <span>{count}</span>}
            </button>
          </li>
        )))}
      </ul>
      <button className="tab-new" aria-label="New chat" title="New chat in this folder (Ctrl+T)" onClick={onNew}><Icon name="plus" /></button>
      <button className="tab-new tab-more" aria-label="More for tabs" aria-haspopup="menu" title="Side quest, groups, list" onClick={more}>
        <svg viewBox="0 0 12 12" aria-hidden="true"><path d="M2.5 4.5L6 8l3.5-3.5" /></svg>
      </button>
      {open && (
        <GroupEditor key={open.id} group={open} at={edited.at} onDone={() => setEdited(null)} onChange={(patch) => change(open.id, patch)}
          onNew={() => onNewIn(open, members(open).at(-1))} onUngroup={() => setGroups(groups.filter((g) => g.id !== open.id))}
          onClose={() => onClose(...members(open))} />
      )}
    </nav>
  );
}
