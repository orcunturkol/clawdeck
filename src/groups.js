// Groups of tabs, as in a browser. Pure, so the tests can read it.
// A group: { id, name, color, folded, ids }, with the ids of its chats.
export const COLORS = [
  ['Blue', '#a8bdff'], ['Purple', '#cf9dff'], ['Pink', '#ff9fdc'], ['Red', '#ff9a94'], ['Orange', '#ffb57e'],
  ['Yellow', '#ffdf7d'], ['Green', '#8fe88a'], ['Cyan', '#8de5ec'], ['Gray', '#dde1e8'],
];
const chipOf = (g) => `group:${g.id}`;
export const groupOf = (groups, id) => groups.find((g) => g.ids.includes(id));

// What the strip shows from left to right: { key, group } for the name of a group and { key, tab, group } for a tab.
// The tabs of a group stand together at the place of its first one. A folded group shows only the open tab.
export function strip(tabs, groups, activeId) {
  const out = [], done = new Set();
  for (const tab of tabs) {
    const group = groupOf(groups, tab.id);
    if (!group) { out.push({ key: tab.id, tab }); continue; }
    if (done.has(group.id)) continue;
    done.add(group.id);
    const mine = tabs.filter((t) => group.ids.includes(t.id));
    out.push({ key: chipOf(group), group, count: mine.length, state: ['wait', 'busy'].find((s) => mine.some((t) => t.state === s)) });
    for (const t of mine) if (!group.folded || t.id === activeId) out.push({ key: t.id, tab: t, group });
  }
  return out;
}

// Puts a chat into a group, or out of all groups with no group id. A group without a chat goes away.
export function regroup(groups, id, groupId) {
  return groups.map((g) => ({ ...g, ids: g.id === groupId ? [...g.ids.filter((x) => x !== id), id] : g.ids.filter((x) => x !== id) })).filter((g) => g.ids.length);
}

// A tab was dropped at another place of the strip. It joins a group when it lands inside of it, or directly after its name.
export function dropTab(items, from, to) {
  const list = [...items], [held] = list.splice(from, 1);
  list.splice(to, 0, held);
  const prev = list[to - 1], next = list[to + 1], before = prev?.group, after = next?.tab && next.group;
  const joins = before && (!prev.tab || before.id === after?.id || before.id === held.group?.id) ? before.id
    : after && after.id === held.group?.id ? after.id : null;
  return { order: list.filter((x) => x.tab).map((x) => x.tab.id), groupId: joins };
}
