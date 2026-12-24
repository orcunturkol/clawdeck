import { useSyncExternalStore } from 'react';
import { call } from '../api.js';

// Which sections stay in the panel. The others are small buttons in the bar at its bottom (Dock.jsx), and one of them can be open.
export const ORDER = ['session', 'accounts', 'usage', 'mcp', 'plugins', 'skills', 'commands', 'agents', 'hooks', 'memory', 'git', 'claudecode', 'appearance', 'sound'];
const PINNED = ['session', 'accounts', 'usage'];

let dock = { pinned: PINNED, open: null, drawer: null, infos: {} };
const subs = new Set();
const set = (patch) => { dock = { ...dock, ...patch }; subs.forEach((f) => f()); };
const subscribe = (f) => { subs.add(f); return () => subs.delete(f); };
export const useDock = () => useSyncExternalStore(subscribe, () => dock);

export const loadDock = (pinned) => set({ pinned: Array.isArray(pinned) ? pinned : PINNED });
export const setDrawer = (drawer) => set({ drawer });
export const openDock = (id) => set({ open: id });

// What the button of a section says: { title, icon, summary, badge, alert }.
export function tellDock(id, info) {
  const old = dock.infos[id];
  if (old && Object.keys(info).every((k) => old[k] === info[k])) return;
  set({ infos: { ...dock.infos, [id]: info } });
}

export function pin(id, on) {
  const pinned = on ? [...dock.pinned.filter((x) => x !== id), id] : dock.pinned.filter((x) => x !== id);
  set({ pinned, open: dock.open === id ? null : dock.open });
  call('app:setLayout', { pinned }).catch(() => {});
}
