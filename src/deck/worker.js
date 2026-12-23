// The deck runs in its own thread, so its start and its frames never hold up the chat.
import { createDeck } from './scene.js';

let deck = null, motion = true, visible = true, timer = null, sentX = null;

function frame() {
  deck.step();
  deck.draw();
  if (deck.x !== sentX) { sentX = deck.x; self.postMessage({ x: sentX }); }
}
function run() {
  clearTimeout(timer);
  timer = null;
  if (!deck || !visible) return;
  if (!motion) { deck.settle(); deck.draw(); self.postMessage({ x: deck.x }); return; }
  frame();
  if (!deck.still()) timer = setTimeout(run, deck.tick * 1000);
}

self.onmessage = ({ data: m }) => {
  try {
    if (m.canvas) {
      m.canvas.addEventListener('webglcontextlost', () => self.postMessage({ failed: 'context lost' }));
      deck = createDeck(m.canvas);
      deck.setLook(m.look);
      self.postMessage({ ready: true });
    }
    if (!deck) return;
    if (m.look && !m.canvas) deck.setLook(m.look);
    if (m.mode) deck.setMode(m.mode);
    if ('motion' in m) motion = m.motion;
    if ('visible' in m) visible = m.visible;
    if ('pointer' in m) deck.setPointer(m.pointer);
    if (m.poke) deck.poke();
    if (!timer) run();
  } catch (e) {
    // No WebGL2, for example. The page takes the deck away.
    self.postMessage({ failed: String(e?.message || e) });
  }
};
