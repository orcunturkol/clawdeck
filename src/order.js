// Pure part of the drag and drop in the session lists, so the tests can read it.

// The list in the order that the user made. A row that the order does not know is new: it comes first, or last.
export function arrange(list, order, keyOf, newLast = false) {
  if (!order?.length) return list;
  const at = new Map(order.map((id, i) => [id, i]));
  const place = (x) => at.get(keyOf(x)) ?? (newLast ? order.length : -1);
  return [...list].sort((a, b) => place(a) - place(b));
}

export function move(list, from, to) {
  const out = [...list];
  out.splice(to, 0, ...out.splice(from, 1));
  return out;
}

// The place of the held row. boxes: { top, height } of all rows at the start; top: where the held row is now.
// A row makes room when the edge of the held one passes its middle, so tall and low rows feel the same.
export function slotAt(boxes, from, top) {
  const bottom = top + boxes[from].height;
  return boxes.filter((b, i) => i !== from && b.top + b.height / 2 < (i < from ? top : bottom)).length;
}

// One step of the spring that makes the held row wobble. speed: px per ms, dt: ms. It swings past its goal and settles.
const STIFF = 240, DAMP = 6, MAX = 6; // degrees
export function swing({ angle, turn }, speed, dt) {
  const goal = Math.max(-MAX, Math.min(MAX, speed * 6));
  const t = Math.min(dt, 32) / 1000;
  const next = turn + ((goal - angle) * STIFF - turn * DAMP) * t;
  return { angle: angle + next * t, turn: next };
}
