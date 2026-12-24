import { useEffect, useRef } from 'react';
import sheet from '../assets/pet.png';
import { motionOn, useLook } from '../look.js';
import { FRAMES, POSES } from '../pet.js';

const HELLO = [['still', 250], ['crouch', 120], ['jump', 200], ['crouch', 100], ...POSES.hi.steps, ['still', 0]];

// The robot says hello one time in an empty chat, and again when you point at it.
export default function Greeter() {
  useLook();
  const motion = motionOn();
  const el = useRef(null), timer = useRef(0);
  const hello = () => {
    clearTimeout(timer.current);
    let i = 0;
    const show = () => {
      const [frame, ms] = HELLO[i++];
      el.current?.style.setProperty('--frame', FRAMES.indexOf(frame));
      if (ms) timer.current = setTimeout(show, ms);
    };
    show();
  };
  useEffect(() => {
    if (motion) hello();
    return () => { clearTimeout(timer.current); el.current?.style.setProperty('--frame', 0); };
  }, [motion]);
  return <div className="greeter" ref={el} aria-hidden="true" onPointerEnter={motion ? hello : undefined} style={{ backgroundImage: `url(${sheet})` }} />;
}
