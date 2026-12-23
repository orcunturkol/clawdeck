import { createRoot } from 'react-dom/client';
import '@fontsource-variable/jetbrains-mono/wght.css';
import '@fontsource-variable/jetbrains-mono/wght-italic.css';
import './styles.css';
import App from './App.jsx';
import { applyLook } from './look.js';

applyLook();

// One art pixel = a whole number of screen pixels, so the icons and the robot stay sharp.
function iconSize() {
  const r = window.devicePixelRatio || 1;
  document.documentElement.style.setProperty('--icon', `${(16 * Math.max(1, Math.round(r))) / r}px`);
  document.documentElement.style.setProperty('--pet-px', `${Math.max(1, Math.round(2 * r)) / r}px`);
}
iconSize();
window.addEventListener('resize', iconSize);

createRoot(document.getElementById('root')).render(<App />);
