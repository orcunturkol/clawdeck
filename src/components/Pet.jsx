import { useEffect, useRef, useState } from 'react';
import sheet from '../assets/pet.png';
import { activity, outcome } from '../activity.js';
import { motionOn, useLook } from '../look.js';
import { CHAT_REACTIONS, FRAMES, POKES, POSES, SENT, gazeOf, idleSteps, pickOther, poseOf } from '../pet.js';

const TYPE_MS = 1500; // it looks at the text this long after the last key
const SETTLE_MS = 400; // between two tools the chat thinks for a moment; the robot does not turn for that
const SLEEP_MS = 60_000; // without a key or a move of the pointer
const DIZZY = 4, DIZZY_MS = 2500; // so many pokes in this time

// A small robot that follows the open chat, your prompts and the pointer. It is decoration: the status line says the same in words.
export default function Pet({ t, chatId, draft, sent, dragging, fed, byes }) {
  useLook(); // the animations switch
  const motion = motionOn();
  const el = useRef(null);
  const { mode } = activity(t);
  const [reaction, setReaction] = useState(null);
  const [typing, setTyping] = useState(false);
  const [asleep, setAsleep] = useState(false);
  const [gaze, setGaze] = useState('still');
  const [pose, setPose] = useState('idle');

  // Refs hold the last values, so a reaction plays only for a change in the chat that is open.
  const jump = useRef(null); // the reaction to the last prompt
  const last = useRef({ chatId, mode, draft, sent, fed, byes });
  useEffect(() => {
    const was = last.current;
    last.current = { chatId, mode, draft, sent, fed, byes };
    if (was.chatId !== chatId) { setReaction(null); setTyping(false); return; }
    if (was.sent !== sent) { jump.current = pickOther(SENT, jump.current); setReaction(jump.current); setTyping(false); return; }
    if (was.byes !== byes) setReaction((r) => r || 'hi'); // it waves to a chat that closes
    if (was.fed !== fed) setReaction('eat');
    if (was.draft !== draft) setTyping(Boolean(draft));
    if (was.mode === mode) return;
    const end = mode === 'idle' ? outcome(t) : 'idle';
    if (end !== 'idle') setReaction(end);
    else if (was.mode === 'idle') setReaction((r) => (SENT.includes(r) ? r : null)); // a new turn ends the cheer
  }, [chatId, mode, draft, sent, fed, byes]);
  useEffect(() => {
    if (!reaction) return undefined;
    const id = setTimeout(() => setReaction(null), POSES[reaction].for);
    return () => clearTimeout(id);
  }, [reaction, sent]);
  useEffect(() => {
    if (!typing) return undefined;
    const id = setTimeout(() => setTyping(false), TYPE_MS);
    return () => clearTimeout(id);
  }, [typing, draft]);

  // In a quiet chat it looks at the pointer, says hi, answers a poke, and sleeps when nobody is there.
  const free = motion && mode === 'idle';
  useEffect(() => {
    if (!free) return undefined;
    let seen = Date.now(), over = false, sleeping = false, pokes = [], poked, nap;
    const doze = () => {
      const left = seen + SLEEP_MS - Date.now();
      if (left > 0) nap = setTimeout(doze, left);
      else { sleeping = true; setAsleep(true); }
    };
    const awake = () => {
      seen = Date.now();
      if (!sleeping) return;
      sleeping = false;
      setAsleep(false);
      setReaction((r) => r || 'wake');
      doze();
    };
    const from = (e) => {
      const b = el.current.getBoundingClientRect();
      const dx = e.clientX - b.left - b.width / 2, dy = e.clientY - b.top - b.height / 2;
      return { dx, dy, on: Math.abs(dx) < b.width / 2 && Math.abs(dy) < b.height / 2 };
    };
    const move = (e) => {
      awake();
      const { dx, dy, on } = from(e);
      setGaze(gazeOf(dx, dy)); // the same value does not render again
      if (on && !over) setReaction((r) => r || 'hi');
      over = on;
    };
    const press = (e) => {
      awake();
      // A click on Send only sends. Without a text, the button is off, lets the click through, and it is a poke.
      if (!from(e).on || e.target.closest?.('.pet-button')) return;
      e.preventDefault(); // the message box keeps the keyboard
      const now = Date.now();
      pokes = [...pokes.filter((at) => now - at < DIZZY_MS), now];
      poked = pokes.length >= DIZZY ? 'dizzy' : pickOther(POKES, poked);
      const next = poked;
      setReaction((r) => (CHAT_REACTIONS.includes(r) ? r : next));
    };
    doze();
    window.addEventListener('pointermove', move);
    window.addEventListener('mousedown', press);
    window.addEventListener('keydown', awake);
    window.addEventListener('wheel', awake, { passive: true });
    return () => {
      clearTimeout(nap);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('mousedown', press);
      window.removeEventListener('keydown', awake);
      window.removeEventListener('wheel', awake);
      setAsleep(false);
      setGaze('still');
    };
  }, [free]);

  const quiet = typing ? (/^\/\S*$/.test(draft) ? 'menu' : 'type') : asleep ? 'sleep' : 'idle';
  const next = reaction || (dragging ? 'catch' : mode === 'idle' ? quiet : poseOf(mode));
  const working = !['idle', 'wait', 'think'].includes(mode);
  const busy = useRef(false); // the last pose belonged to a tool or to the answer
  useEffect(() => {
    const id = setTimeout(() => setPose(next), next === 'think' && busy.current ? SETTLE_MS : 30); // a reaction comes just after its cause
    busy.current = working && !reaction;
    return () => clearTimeout(id);
  }, [next]);

  // One timer that wakes up only when the picture changes, so the idle robot costs nothing between two blinks.
  const looks = pose === 'idle' ? gaze : null;
  useEffect(() => {
    const { for: once } = POSES[pose];
    let steps = looks ? idleSteps(looks) : POSES[pose].steps;
    // A reaction plays one time. Without animations it shows only its last picture.
    let i = once && !motion ? steps.length - 1 : 0, id;
    const show = () => {
      const [frame, ms] = steps[i];
      el.current.style.setProperty('--frame', FRAMES.indexOf(frame));
      el.current.dataset.frame = frame;
      i += 1;
      if (i === steps.length && !once) {
        i = 0;
        if (looks) steps = idleSteps(looks); // another small move the next time
      }
      if (motion && steps[i]) id = setTimeout(show, ms);
    };
    show();
    return () => clearTimeout(id);
  }, [pose, motion, looks]);

  return <div className="pet" ref={el} aria-hidden="true" data-pose={pose} style={{ backgroundImage: `url(${sheet})` }} />;
}
