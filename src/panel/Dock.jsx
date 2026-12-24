import Icon from '../components/Icon.jsx';
import { ORDER, openDock, setDrawer, useDock } from './dock.js';

// The bottom of the panel: a button for each section that is not pinned, and above it the one that is open.
export default function Dock() {
  const { pinned, open, infos } = useDock();
  const ids = ORDER.filter((id) => infos[id] && !pinned.includes(id));
  return (
    <>
      <div className="drawer" ref={setDrawer} />
      {ids.length > 0 && (
        <nav className="dock" aria-label="More sections" onKeyDown={(e) => { if (e.key === 'Escape') openDock(null); }}>
          {ids.map((id) => {
            const { title, icon, summary, badge, alert } = infos[id];
            return (
              <button key={id} className="dock-item" data-testid={`dock-${id}`} data-name={title} aria-expanded={open === id}
                aria-label={[title, summary, alert].filter(Boolean).join(', ')} onClick={() => openDock(open === id ? null : id)}>
                <Icon name={icon} />{badge && <span className="dock-badge">{badge}</span>}{alert && <span className="dock-alert" />}
              </button>
            );
          })}
        </nav>
      )}
    </>
  );
}
