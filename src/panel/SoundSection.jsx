import { useEffect, useState } from 'react';
import { call } from '../api.js';
import Section from './Section.jsx';
import Switch from './Switch.jsx';
import { choiceOf, EVENTS } from '../sound.js';
import { ANY_SONG, SAMPLES } from '../samples.js';
import { play, playChoice, setChoice, setSound, useSound } from '../player.js';

const MAIN = EVENTS.filter((e) => e.main), MORE = EVENTS.filter((e) => !e.main);
const BELL = [
  ['auto', 'Automatic'], ['terminal_bell', 'Terminal bell'], ['iterm2', 'iTerm2'], ['iterm2_with_bell', 'iTerm2 with bell'],
  ['kitty', 'Kitty'], ['ghostty', 'Ghostty'], ['notifications_disabled', 'Off'],
];
const nice = (s) => { const t = s.replace(/\.\w+$/, '').replace(/[-_]+/g, ' '); return t[0].toUpperCase() + t.slice(1); };
// 'pack:mario/task-complete/yahoo.mp3' -> 'Yahoo'
const nameOf = (id) => (id === ANY_SONG ? 'Surprise song' : SAMPLES[id]?.name || nice(id.split(/[/:]/).pop()));
const percent = (v) => `${Math.round(v * 100)}%`;

function Volume({ label, value, onChange, onDone }) {
  return (
    <label className="field volume"><span>{label}</span>
      <input type="range" min="0" max="1" step="0.01" value={value} style={{ '--at': percent(value) }} aria-valuetext={percent(value)}
        onChange={(e) => onChange(Number(e.target.value))} onPointerUp={onDone} onKeyUp={onDone} />
      <span className="volume-val">{percent(value)}</span>
    </label>
  );
}

function SoundEvent({ ev, files, reload }) {
  const settings = useSound();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState('');
  const [plays, setPlays] = useState(0); // each play moves the Play icon
  const c = choiceOf(settings, ev.key);
  const own = files?.own || [];
  const known = c.sound === ANY_SONG || SAMPLES[c.sound] || !files || own.includes(c.sound) || files.packs.some((p) => p.files.includes(c.sound));
  const test = () => { setError(''); setPlays((n) => n + 1); playChoice(ev.key).catch(() => setError('This sound file does not play. Pick another sound.')); };
  // A change plays the sound once, but not while everything is muted. The Play button always plays.
  const preview = () => { if (!settings.muted) test(); };
  const pick = (sound) => { setChoice(ev.key, { sound }); preview(); };
  const add = async () => {
    try {
      const id = await call('app:addSound');
      if (!id) return;
      await reload();
      pick(id);
    } catch (e) { setError(e.message); }
  };
  const remove = async () => {
    if (!window.confirm(`Remove ${nameOf(c.sound)} from Clawdeck? The file that you picked it from stays.`)) return;
    try {
      await call('app:removeSound', { id: c.sound });
      setChoice(ev.key, { sound: ev.sound });
      await reload();
    } catch (e) { setError(e.message); }
  };
  return (
    <li className={`item sound ${c.on ? '' : 'off'}`} data-testid={`sound-${ev.key}`}>
      <div className="item-row">
        <button className="item-main" onClick={() => setOpen(!open)} aria-expanded={open}>
          <span className="item-name">{ev.label}</span>
          <span className="item-meta">{known ? nameOf(c.sound) : 'File is missing'}</span>
        </button>
        <button className="ghost icon" aria-label={`Play the sound for ${ev.label}`} title="Play" onClick={test}>
          <svg key={plays} className={plays ? 'pop' : ''} viewBox="0 0 12 12" aria-hidden="true"><path d="M3.5 2.5v7L9 6z" /></svg>
        </button>
        <Switch on={c.on} label={`Sound for ${ev.label}`} onChange={(on) => setChoice(ev.key, { on })} />
      </div>
      {open && (
        <div className="item-detail">
          <label className="field"><span>Sound</span>
            <select value={c.sound} onChange={(e) => pick(e.target.value)}>
              {!known && <option value={c.sound}>{nameOf(c.sound)} (missing)</option>}
              {own.length > 0 && <optgroup label="Your files">{own.map((id) => <option key={id} value={id}>{nameOf(id)}</option>)}</optgroup>}
              <optgroup label="Songs">
                <option value={ANY_SONG}>{nameOf(ANY_SONG)}</option>
                {Object.entries(SAMPLES).filter(([, s]) => s.song).map(([id, s]) => <option key={id} value={id}>{s.name}</option>)}
              </optgroup>
              <optgroup label="Clawdeck">{Object.entries(SAMPLES).filter(([, s]) => !s.song).map(([id, s]) => <option key={id} value={id}>{s.name}</option>)}</optgroup>
              {files?.packs.map((p) => (
                <optgroup key={p.name} label={nice(p.name)}>
                  {p.files.map((id) => <option key={id} value={id}>{nameOf(id)}, {id.split('/')[1].replace(/-/g, ' ')}</option>)}
                </optgroup>
              ))}
            </select>
          </label>
          <Volume label="Volume" value={c.volume} onChange={(volume) => setChoice(ev.key, { volume })} onDone={preview} />
          <div className="row-actions">
            <button className="small" onClick={add}>Use your own file</button>
            {own.includes(c.sound) && <button className="small" onClick={remove}>Remove this file</button>}
          </div>
          <p className="muted">Claude Code event: <code>{ev.hook}</code></p>
          {error && <p className="err" role="alert">{error}</p>}
        </div>
      )}
    </li>
  );
}

export default function SoundSection() {
  const settings = useSound();
  const [files, setFiles] = useState(null);
  const [bell, setBell] = useState('auto');
  const [more, setMore] = useState(false);
  const [error, setError] = useState('');
  const reload = () => call('app:sounds').then(setFiles).catch(() => {});
  useEffect(() => {
    reload();
    call('settings:bellGet').then(setBell).catch(() => {});
  }, []);
  const saveBell = (value) => {
    const before = bell;
    setBell(value);
    call('settings:bellSet', { value }).then(() => setError('')).catch((e) => { setBell(before); setError(e.message); });
  };
  const rows = (list) => <ul className="items">{list.map((ev) => <SoundEvent key={ev.key} ev={ev} files={files} reload={reload} />)}</ul>;
  const extra = MORE.filter((e) => choiceOf(settings, e.key).on).length;
  return (
    <Section id="sound" title="Sounds" icon="speaker" summary={settings.muted ? 'Muted' : percent(settings.volume)} defaultOpen>
      <div className="switch-line">
        <span>Mute all sounds</span>
        <Switch on={settings.muted} label="Mute all sounds" onChange={(muted) => setSound({ muted })} />
      </div>
      <Volume label="Volume" value={settings.volume} onChange={(volume) => setSound({ volume })} onDone={() => { if (!settings.muted) play('chime', settings.volume); }} />
      {rows(MAIN)}
      <div className="row-actions">
        <button className="small" aria-expanded={more} onClick={() => setMore(!more)}>{more ? 'Show fewer events' : `Show ${MORE.length} more events`}</button>
        {!more && extra > 0 && <span className="muted">{extra} on</span>}
      </div>
      {more && rows(MORE)}
      {files?.plugin && <>
        <div className="switch-line">
          <span>Turn off the game-sounds plugin here</span>
          <Switch on={settings.quiet} label="Turn off the game-sounds plugin in Clawdeck chats" onChange={(quiet) => setSound({ quiet })} />
        </div>
        <p className="muted">The plugin plays its own sounds, and this volume does not change them. Off means the whole plugin, with its <code>/game-sounds</code> command, but only in Clawdeck. Terminals keep it, and the Plugins section still shows it as on.</p>
      </>}
      <label className="field"><span>In terminals</span>
        <select value={bell} onChange={(e) => saveBell(e.target.value)} title="How Claude Code calls you in a terminal. Saved in ~/.claude/settings.json.">
          {BELL.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
      </label>
      {error && <p className="err" role="alert">{error}</p>}
    </Section>
  );
}
