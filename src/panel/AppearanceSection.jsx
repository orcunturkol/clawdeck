import Section from './Section.jsx';
import Switch from './Switch.jsx';
import Icon from '../components/Icon.jsx';
import { motionOn, PRESETS, setLook, swatch, useLook } from '../look.js';

// The new color opens from the swatch that was clicked.
function pick(e, preset) {
  const set = () => setLook({ hue: preset.hue, tint: preset.tint });
  if (!motionOn() || !document.startViewTransition) { set(); return; }
  const r = e.currentTarget.getBoundingClientRect(), root = document.documentElement.style;
  root.setProperty('--from-x', `${r.x + r.width / 2}px`);
  root.setProperty('--from-y', `${r.y + r.height / 2}px`);
  document.startViewTransition(set);
}

const NAVS = [['list', 'window', 'List', 'Your chats in a list on the left, as in a code editor'], ['tabs', 'browser', 'Tabs', 'Your open chats as tabs at the top, as in a browser']];

export default function AppearanceSection({ nav, setNav }) {
  const look = useLook();
  const now = PRESETS.find((p) => p.hue === look.hue && p.tint === look.tint);
  return (
    <Section id="appearance" title="Appearance" icon="palette" summary={now?.name || 'Your color'} defaultOpen>
      <div className="field"><span id="nav-pick">Chats</span>
        <div className="nav-pick" role="group" aria-labelledby="nav-pick">
          {NAVS.map(([id, icon, label, title]) => (
            <button key={id} aria-pressed={nav === id} title={title} onClick={() => setNav(id)}><Icon name={icon} />{label}</button>
          ))}
        </div>
      </div>
      <div className="swatches" role="group" aria-label="Color">
        {PRESETS.map((p) => (
          <button key={p.name} className="swatch" aria-label={p.name} title={p.name} aria-pressed={p === now}
            style={{ '--swatch': swatch(p) }} onClick={(e) => pick(e, p)} />
        ))}
      </div>
      <label className="field"><span>Color</span>
        <input type="range" className="hue" min="0" max="359" value={look.hue} onChange={(e) => setLook({ hue: Number(e.target.value) })} />
      </label>
      <label className="field"><span>Strength</span>
        <input type="range" className="tint" min="0" max="1.5" step="0.01" value={look.tint} aria-valuetext={`${Math.round(look.tint * 100)}%`} onChange={(e) => setLook({ tint: Number(e.target.value) })} />
      </label>
      <div className="switch-line">
        <span>Animations</span>
        <Switch on={look.motion} label="Turn the animations on or off" onChange={(motion) => setLook({ motion })} />
      </div>
    </Section>
  );
}
