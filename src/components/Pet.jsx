import { useEffect, useRef, useState } from 'react';
import sheet from '../assets/pet.png';
import { activity, outcome } from '../activity.js';
import { motionOn, useLook } from '../look.js';
import { FRAMES, POSES, poseOf } from '../pet.js';

const TYPE_MS = 1500; // it looks at the text this long after the last key
const SETTLE_MS = 400; // between two tools the chat thinks for a moment; the robot does not turn for that

// A small robot that follows the open chat and your prompts. It is decoration: the status line says the same in words.
export default function Pet({ t, chatId, draft, sent }) {
  useLook(); // the animations switch
  const motion = motionOn();
  const el = useRef(null);
  const { mode } = activity(t);
  const [reaction, setReaction] = useState(null);
  const [typing, setTyping] = useState(false);
  const [pose, setPose] = useState('idle');

  // Refs hold the last values, so a reaction plays only for a change in the chat that is open.
  const last = useRef({ chatId, mode, draft, sent });
  useEffect(() => {
    const was = last.current;
    last.current = { chatId, mode, draft, sent };
    if (was.chatId !== chatId) { setReaction(null); setTyping(false); return; }
    if (was.sent !== sent) { setReaction('sent'); setTyping(false); return; }
    if (was.draft !== draft) setTyping(Boolean(draft));
    if (was.mode === mode) return;
    const end = mode === 'idle' ? outcome(t) : 'idle';
    if (end !== 'idle') setReaction(end);
    else if (was.mode === 'idle') setReaction((r) => (r === 'sent' ? r : null)); // a new turn ends the cheer
  }, [chatId, mode, draft, sent]);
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

  const next = reaction || (mode === 'idle' && typing ? 'type' : poseOf(mode));
  useEffect(() => {
    const id = setTimeout(() => setPose(next), next === 'think' && (pose === 'work' || pose === 'read') ? SETTLE_MS : 30); // a reaction comes just after its cause
    return () => clearTimeout(id);
  }, [next]);

  // One timer that wakes up only when the picture changes, so the idle robot costs nothing between two blinks.
  useEffect(() => {
    const { steps, for: once } = POSES[pose];
    // A reaction plays one time. Without animations it shows only its last picture.
    let i = once && !motion ? steps.length - 1 : 0, id;
    const show = () => {
      const [frame, ms] = steps[i];
      el.current.style.setProperty('--frame', FRAMES.indexOf(frame));
      el.current.dataset.frame = frame;
      i += 1;
      if (i === steps.length && !once) i = 0;
      if (motion && steps[i]) id = setTimeout(show, ms);
    };
    show();
    return () => clearTimeout(id);
  }, [pose, motion]);

  return <div className="pet" ref={el} aria-hidden="true" data-pose={pose} style={{ backgroundImage: `url(${sheet})` }} />;
}
