import Section from './Section.jsx';
import Switch from './Switch.jsx';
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

export default function AppearanceSection() {
  const look = useLook();
  const now = PRESETS.find((p) => p.hue === look.hue && p.tint === look.tint);
  return (
    <Section id="appearance" title="Appearance" icon="spark" summary={now?.name || 'Your color'} defaultOpen>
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
