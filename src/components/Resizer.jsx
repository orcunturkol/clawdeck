import { useEffect, useRef, useState } from 'react';

// The chat column keeps at least this width; the grid in styles.css has the same floor.
const CHAT_MIN = 360;

// A handle on one edge of the chat column. It changes the width of the pane on that side:
// by drag, by the arrow keys, or by double-click (which steps through three widths).
// It writes the CSS variable straight to .app, so the chat does not render again on each move.
const STEP = 24;

export default function Resizer({ edge, prop, min, label, onDone }) {
  const ref = useRef(null);
  const [{ now, max }, setRange] = useState({ now: min, max: min });

  // Start from the width on screen: in a narrow window the grid shows less than the saved width.
  const measure = (el) => {
    const frame = el.closest('.app');
    const chat = el.parentElement.getBoundingClientRect();
    const w0 = Math.round(edge === 'left' ? chat.left - frame.getBoundingClientRect().left : window.innerWidth - chat.right);
    const top = Math.round(Math.max(w0, w0 + chat.width - CHAT_MIN));
    return { frame, w0, top };
  };
  const clamp = (w, top) => Math.round(Math.min(top, Math.max(min, w)));
  // Read again on focus: the window or the other pane can change the range.
  const read = () => { const { w0, top } = measure(ref.current); setRange({ now: w0, max: top }); };

  useEffect(read, []);

  const down = (e) => {
    if (e.button !== 0) return;
    e.preventDefault();
    const el = e.currentTarget;
    const { frame, w0, top } = measure(el);
    const x0 = e.clientX;
    let w = w0;
    const move = (ev) => {
      const d = edge === 'left' ? ev.clientX - x0 : x0 - ev.clientX;
      w = clamp(w0 + d, top);
      frame.style.setProperty(prop, `${w}px`);
    };
    // The capture ends on pointerup, on pointercancel and when the window loses the pointer.
    const end = () => {
      el.removeEventListener('pointermove', move);
      el.removeEventListener('lostpointercapture', end);
      document.body.classList.remove('resizing');
      if (w !== w0) { setRange({ now: w, max: top }); onDone(w); }
    };
    el.setPointerCapture(e.pointerId);
    el.addEventListener('pointermove', move);
    el.addEventListener('lostpointercapture', end);
    document.body.classList.add('resizing');
  };

  const move = (el, to) => {
    const { frame, w0, top } = measure(el);
    const w = clamp(to(w0, top), top);
    if (w === w0) return;
    frame.style.setProperty(prop, `${w}px`);
    setRange({ now: w, max: top });
    onDone(w);
  };

  // An arrow moves the handle the way it points.
  const onKey = (e) => {
    const grow = edge === 'left' ? 'ArrowRight' : 'ArrowLeft';
    const shrink = edge === 'left' ? 'ArrowLeft' : 'ArrowRight';
    const to = { [grow]: (w) => w + STEP, [shrink]: (w) => w - STEP, Home: () => min, End: (w, top) => top }[e.key];
    if (!to) return;
    e.preventDefault();
    move(e.currentTarget, to);
  };

  const cycle = (e) => move(e.currentTarget, (w, top) => {
    const stops = [min, Math.round((min + top) / 2), top];
    return stops.find((s) => s > w + 1) ?? min;
  });

  return (
    <div
      ref={ref} className={`resizer ${edge}`} role="separator" aria-orientation="vertical" aria-label={label}
      aria-valuenow={now} aria-valuemin={min} aria-valuemax={max} tabIndex={0} onFocus={read} title={`${label}: drag, use the arrow keys, or double-click`}
      onPointerDown={down} onKeyDown={onKey} onDoubleClick={cycle}
    />
  );
}
