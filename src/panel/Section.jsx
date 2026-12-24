import { useEffect } from 'react';
import { createPortal, flushSync } from 'react-dom';
import Icon from '../components/Icon.jsx';
import { openDock, pin, tellDock, useDock } from './dock.js';
import { usePanelOpen } from './panelState.js';

const focusOn = (testid) => document.querySelector(`[data-testid="${testid}"]`)?.focus();

function PinButton({ id, title, pinned, onClick }) {
  const label = pinned ? `Move ${title} to the bar at the bottom` : `Keep ${title} in the panel`;
  return (
    <button className="section-pin" data-testid={`pin-${id}`} aria-label={label} title={label} onClick={onClick}>
      <svg viewBox="0 0 12 12" aria-hidden="true">{pinned ? <path d="M6 2v6M3.2 5.4L6 8.2l2.8-2.8M2.5 10.2h7" /> : <path d="M4 1.8h4M4.6 1.8v3L3 6.8h6L7.4 4.8v-3M6 6.8v3.6" />}</svg>
    </button>
  );
}

// A section of the panel. Pinned, it folds in its place. Not pinned, it is a button in the bar at the bottom and opens above that bar.
// badge: a very short value for the button; alert: words for a state that needs the user.
export default function Section({ id, title, icon, summary, badge = '', alert = '', defaultOpen = false, children }) {
  const [open, setOpen] = usePanelOpen(id, defaultOpen);
  const dock = useDock();
  const pinned = dock.pinned.includes(id);
  useEffect(() => tellDock(id, { title, icon, summary, badge, alert }), [id, title, icon, summary, badge, alert]);

  if (!pinned) {
    if (dock.open !== id || !dock.drawer) return null;
    const close = () => { openDock(null); focusOn(`dock-${id}`); };
    return createPortal(
      <section className="section docked" aria-label={title} onKeyDown={(e) => { if (e.key === 'Escape' && !e.defaultPrevented) close(); }}>
        <div className="section-h">
          <h2 className="docked-title"><Icon name={icon} className="section-icon" /><span className="section-title">{title}</span><span className="section-sum">{summary}</span></h2>
          <PinButton id={id} title={title} onClick={() => { flushSync(() => { setOpen(true); pin(id, true); }); focusOn(`section-${id}`); }} />
          <button className="section-pin" aria-label={`Close ${title}`} title="Close" onClick={close}><svg viewBox="0 0 12 12" aria-hidden="true"><path d="M3 3l6 6M9 3l-6 6" /></svg></button>
        </div>
        <div className="section-body">{children}</div>
      </section>, dock.drawer,
    );
  }
  return (
    <section className={`section ${open ? 'open' : ''}`}>
      <div className="section-h">
        <h2>
          <button className="section-head" data-testid={`section-${id}`} onClick={() => setOpen(!open)} aria-expanded={open}>
            <span className="chev" aria-hidden />
            <Icon name={icon} className="section-icon" />
            <span className="section-title">{title}</span>
            <span className="section-sum">{summary}</span>
          </button>
        </h2>
        <PinButton id={id} title={title} pinned onClick={() => { flushSync(() => pin(id, false)); focusOn(`dock-${id}`); }} />
      </div>
      {open && <div className="section-body">{children}</div>}
    </section>
  );
}
