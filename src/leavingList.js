// Pure part of leaving.js, so the tests can read it.
export const LEAVE_MS = 420; // as long as the `leave` animation in styles.css

// before: the rows of the last time. A row that left stays behind the row that was above it, until its time is over.
export function keepLeaving(before, list, keyOf, now) {
  const here = new Set(list.map(keyOf));
  const rows = list.map((item) => ({ item }));
  before.forEach((row, i) => {
    if (here.has(keyOf(row.item))) return;
    const leaving = row.leaving || now;
    if (now - leaving >= LEAVE_MS) return;
    const above = i ? keyOf(before[i - 1].item) : null;
    const at = i ? rows.findIndex((r) => keyOf(r.item) === above) + 1 : 0;
    rows.splice(at || (i ? rows.length : 0), 0, { item: row.item, leaving });
  });
  return rows;
}
