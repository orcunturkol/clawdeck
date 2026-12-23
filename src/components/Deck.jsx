import { useEffect, useRef, useState } from 'react';
import { activity, outcome } from '../activity.js';
import { motionOn, useLook } from '../look.js';

const W = 410, H = 32; // art pixels, the same as in src/deck/scene.js
const MIN_BUSY_MS = 400; // a shorter step would only make the robot turn round and back

// A robot that does what the open chat does. It is decoration: the status line says the same in words.
export default function Deck({ t, chatId }) {
  const look = useLook();
  const box = useRef(null), canvas = useRef(null), worker = useRef(null);
  const pos = useRef({ x: W / 2, scale: 2 });
  const [failed, setFailed] = useState(false);
  const motion = motionOn();
  const { mode } = activity(t);

  // Keeps the robot in view when the chat is narrower than the room.
  const place = () => {
    if (!box.current) return;
    const { x, scale } = pos.current, dpr = window.devicePixelRatio || 1, room = box.current.clientWidth;
    const left = Math.min(0, Math.max(room - W * scale, room / 2 - x * scale));
    canvas.current.style.transform = `translateX(${Math.round(left * dpr) / dpr}px)`;
  };

  useEffect(() => {
    // A canvas gives its drawing to a worker only once, so each mount makes its own.
    const el = document.createElement('canvas');
    el.width = W; el.height = H;
    canvas.current = el;
    box.current.append(el);
    let w;
    try {
      const off = el.transferControlToOffscreen();
      w = new Worker(new URL('../deck/worker.js', import.meta.url), { type: 'module' });
      worker.current = w;
      w.onerror = () => setFailed(true);
      w.onmessage = ({ data }) => {
        if (data.failed) setFailed(true);
        if (data.ready) box.current?.classList.add('ready');
        if (data.x !== undefined) { pos.current.x = data.x; place(); }
      };
      w.postMessage({ canvas: off, look: { hue: look.hue, tint: look.tint }, motion, mode }, [off]);
    } catch { setFailed(true); return undefined; }

    // One art pixel is a whole number of screen pixels, so the picture stays sharp at each zoom level.
    const size = () => {
      if (!box.current) return; // the deck failed and went away
      const dpr = window.devicePixelRatio || 1;
      let px = Math.max(1, Math.round(2 * dpr));
      while ((W * px) / dpr < box.current.clientWidth) px++; // the room fills the strip
      pos.current.scale = px / dpr;
      el.style.width = `${W * pos.current.scale}px`;
      el.style.height = `${H * pos.current.scale}px`;
      box.current.style.height = el.style.height;
      place();
    };
    size();
    const ro = new ResizeObserver(size);
    ro.observe(box.current);
    window.addEventListener('resize', size);
    let shown = true;
    const see = () => w.postMessage({ visible: shown && !document.hidden });
    const io = new IntersectionObserver(([e]) => { shown = e.isIntersecting; see(); });
    io.observe(box.current);
    document.addEventListener('visibilitychange', see);
    return () => {
      ro.disconnect(); io.disconnect();
      window.removeEventListener('resize', size);
      document.removeEventListener('visibilitychange', see);
      w.terminate(); el.remove();
    };
  }, []);

  useEffect(() => { worker.current?.postMessage({ motion }); }, [motion]);
  // A drag on the color slider sends many values; the room paints again only when it rests.
  useEffect(() => {
    const id = setTimeout(() => worker.current?.postMessage({ look: { hue: look.hue, tint: look.tint } }), 120);
    return () => clearTimeout(id);
  }, [look.hue, look.tint]);

  // The robot cheers only for a turn that ended while this chat was open.
  const last = useRef({ chatId, mode });
  useEffect(() => {
    const was = last.current;
    last.current = { chatId, mode };
    const next = mode === 'idle' && was.chatId === chatId && was.mode !== 'idle' ? outcome(t) : mode;
    const id = setTimeout(() => worker.current?.postMessage({ mode: next }), next === 'think' ? MIN_BUSY_MS : 0);
    return () => clearTimeout(id);
  }, [mode, chatId]);

  if (failed) return null;
  const move = (e) => {
    const r = canvas.current.getBoundingClientRect();
    worker.current?.postMessage({ pointer: { x: (e.clientX - r.left) / pos.current.scale, y: (e.clientY - r.top) / pos.current.scale } });
  };
  return (
    <div className="deck" ref={box} aria-hidden="true" data-mode={mode}
      onPointerMove={move} onPointerLeave={() => worker.current?.postMessage({ pointer: null })}
      onClick={() => worker.current?.postMessage({ poke: true })} />
  );
}
