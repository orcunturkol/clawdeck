import { flushSync } from 'react-dom';
import { motionOn } from './look.js';
import { slotAt, swing } from './order.js';

const START = 5; // px; less is a click
const EDGE = 28; // px from the end of the list where it scrolls
const GLIDE = 'cubic-bezier(0.16, 1, 0.3, 1)';

// The row lands and shakes until it is still.
const wobble = (el) => motionOn() && el?.animate([
  { transform: 'rotate(0)' }, { transform: 'rotate(-2.6deg) scale(1.02, 0.94)' }, { transform: 'rotate(1.8deg) scale(0.99, 1.03)' },
  { transform: 'rotate(-1deg)' }, { transform: 'rotate(0.5deg)' }, { transform: 'none' },
], { duration: 520, easing: 'ease-out' });

// Drags a row of a list with the mouse. A copy follows the pointer, and the row keeps its place open.
// axis: 'y' for a list, 'x' for tabs. The boxes of order.js then hold left and width in place of top and height.
// row: the element. sort: the rows can change places. accepts: names of the [data-drop] targets that take it.
// onStart(), onSort(from, to), onDrop(target), onEnd().
export function dragRow(e, { row, sort, axis = 'y', accepts, onStart, onSort, onDrop, onEnd }) {
  if (e.button !== 0 || e.pointerType === 'touch' || e.target.closest('input, button:not(.run-main):not(.session):not(.tab-main)')) return;
  const flat = axis === 'x', slide = flat ? 'translateX' : 'translateY';
  const x0 = e.clientX, y0 = e.clientY;
  let x = x0, y = y0, held = null;

  const lift = () => {
    onStart?.();
    const box = row.getBoundingClientRect(), list = row.parentElement;
    const rows = sort ? [...list.children].filter((el) => !el.inert) : [row];
    const ghost = document.createElement('div');
    ghost.className = 'held-row';
    ghost.inert = true;
    const copy = row.cloneNode(true);
    copy.querySelectorAll('[data-rename]').forEach((el) => el.removeAttribute('data-rename'));
    ghost.append(copy);
    Object.assign(ghost.style, { left: `${box.left}px`, top: `${box.top}px`, width: `${box.width}px`, transformOrigin: `${x0 - box.left}px ${y0 - box.top}px` });
    row.closest('.sessions, .topbar').append(ghost); // the colors of the frame live there
    row.style.opacity = '0';
    document.documentElement.dataset.dragging = '';
    const targets = [...document.querySelectorAll('[data-drop]')].filter((el) => accepts.includes(el.dataset.drop));
    targets.forEach((el) => { el.dataset.takes = ''; });
    const scroller = sort && list.closest('.running');
    held = {
      ghost, rows, box, targets, scroller, from: rows.indexOf(row), to: rows.indexOf(row), over: null,
      boxes: rows.map((el) => { const b = el.getBoundingClientRect(); return flat ? { top: b.left, height: b.width } : { top: b.top, height: b.height }; }),
      gap: sort ? parseFloat(getComputedStyle(list)[flat ? 'columnGap' : 'rowGap']) || 0 : 0, scroll0: scroller ? scroller.scrollTop : 0,
      spring: { angle: 0, turn: 0 }, last: { x, y, t: performance.now() }, frame: 0,
    };
    held.frame = requestAnimationFrame(tick);
  };

  const tick = (now) => {
    const h = held, dt = Math.max(1, now - h.last.t);
    // Fast to a side or down swings one way, back or up the other way.
    h.spring = motionOn() ? swing(h.spring, ((x - h.last.x) + (y - h.last.y)) / dt, dt) : { angle: 0, turn: 0 };
    h.last = { x, y, t: now };
    h.ghost.style.transform = `translate(${x - x0}px, ${y - y0}px) rotate(${h.spring.angle.toFixed(2)}deg)`;
    const over = document.elementFromPoint(x, y)?.closest('[data-takes]') || null;
    if (over !== h.over) {
      h.over?.removeAttribute('data-over');
      over?.setAttribute('data-over', '');
      h.over = over;
      h.ghost.toggleAttribute('data-small', Boolean(over)); // so that you see the tab
    }
    if (sort) {
      if (h.scroller) {
        const b = h.scroller.getBoundingClientRect();
        if (!over && y < b.top + EDGE) h.scroller.scrollTop -= 6;
        if (y > b.bottom - EDGE) h.scroller.scrollTop += 6;
      }
      const top = (flat ? h.box.left + x - x0 : h.box.top + y - y0) + (h.scroller ? h.scroller.scrollTop - h.scroll0 : 0);
      const to = over ? h.from : slotAt(h.boxes, h.from, top);
      if (to !== h.to) { h.to = to; makeRoom(h); }
    }
    h.frame = requestAnimationFrame(tick);
  };

  const makeRoom = (h) => {
    const size = h.boxes[h.from].height + h.gap;
    h.rows.forEach((el, i) => {
      if (i === h.from) return;
      const dy = i > h.from && i <= h.to ? -size : i < h.from && i >= h.to ? size : 0;
      el.style.transition = motionOn() ? `transform 0.24s ${GLIDE}` : 'none';
      el.style.transform = dy ? `${slide}(${dy}px)` : '';
    });
  };

  // Where the open place is on the screen now.
  const slotTop = (h) => {
    const { boxes, from, to } = h, shift = h.scroller ? h.scroller.scrollTop - h.scroll0 : 0;
    const top = to > from ? boxes[to].top + boxes[to].height - boxes[from].height : boxes[to].top;
    return top - shift;
  };

  const clean = (h) => {
    h.ghost.remove();
    h.rows.forEach((el) => { el.style.transition = ''; el.style.transform = ''; });
    row.style.opacity = '';
    onEnd?.();
  };

  const finish = async (drop) => {
    off();
    if (!held) return;
    const h = held;
    held = null;
    cancelAnimationFrame(h.frame);
    // The click that ends a drag must not open the chat.
    const stop = (ev) => { ev.preventDefault(); ev.stopPropagation(); };
    window.addEventListener('click', stop, { capture: true, once: true });
    setTimeout(() => window.removeEventListener('click', stop, { capture: true }), 0);
    delete document.documentElement.dataset.dragging;
    h.targets.forEach((el) => { el.removeAttribute('data-takes'); el.removeAttribute('data-over'); });
    const target = drop && h.over;
    if (!drop || target) { h.to = h.from; makeRoom(h); }
    if (motionOn()) {
      const b = target ? target.getBoundingClientRect() : null;
      const end = b
        ? { transform: `translate(${b.left + b.width / 2 - x0}px, ${b.top + b.height / 2 - y0}px) scale(0.1)`, opacity: 0.2 }
        : { transform: flat ? `translate(${slotTop(h) - h.box.left}px, 0px) rotate(0deg)` : `translate(0px, ${slotTop(h) - h.box.top}px) rotate(0deg)` };
      await h.ghost.animate([{ transform: h.ghost.style.transform }, end], { duration: b ? 200 : 160, easing: b ? 'ease-in' : GLIDE, fill: 'forwards' }).finished.catch(() => {});
    }
    // The new order and the end of the drag show in one frame.
    flushSync(() => {
      if (target) onDrop(target.dataset.drop);
      else if (drop && h.to !== h.from) onSort(h.from, h.to);
      clean(h);
    });
    wobble(target || row);
  };

  const onMove = (ev) => {
    x = ev.clientX; y = ev.clientY;
    if (!held && Math.hypot(x - x0, y - y0) >= START) lift();
  };
  const onUp = () => finish(true);
  const cancel = () => finish(false);
  const onKey = (ev) => { if (ev.key === 'Escape' && held) { ev.preventDefault(); ev.stopPropagation(); cancel(); } };
  const off = () => {
    window.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerup', onUp);
    window.removeEventListener('pointercancel', cancel);
    window.removeEventListener('blur', cancel);
    window.removeEventListener('keydown', onKey, true);
  };
  window.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', onUp);
  window.addEventListener('pointercancel', cancel);
  window.addEventListener('blur', cancel);
  window.addEventListener('keydown', onKey, true);
}
