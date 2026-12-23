import { createRoot } from 'react-dom/client';
import '@fontsource-variable/jetbrains-mono/wght.css';
import '@fontsource-variable/jetbrains-mono/wght-italic.css';
import './styles.css';
import App from './App.jsx';
import { applyLook } from './look.js';

applyLook();

// One icon pixel = a whole number of screen pixels, so the pixel icons stay sharp.
function iconSize() {
  const r = window.devicePixelRatio || 1;
  document.documentElement.style.setProperty('--icon', `${(16 * Math.max(1, Math.round(r))) / r}px`);
}
iconSize();
window.addEventListener('resize', iconSize);

createRoot(document.getElementById('root')).render(<App />);
