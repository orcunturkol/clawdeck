import { call } from '../api.js';
import Icon from './Icon.jsx';

// What the update button says at each step; a button without a click is busy.
export function updateLabel(u) {
  if (u.step === 'downloading') return [`Downloading ${u.version}, ${u.percent || 0}%`, false];
  if (u.step === 'installing') return [`Updating to ${u.version}`, false];
  if (u.step === 'ready') return [`Restart to update to ${u.version}`, true];
  return [u.how === 'page' ? `Clawdeck ${u.version} is out` : `Update to ${u.version}`, true];
}

export default function TopBar({ title, side, setSide, maximized, browserBusy, account, onAccount, update, onUpdate, cwd, tabs, railOpen, onRail }) {
  const [label, ready] = update ? updateLabel(update) : [];
  return (
    <header className="topbar">
      <div className={`brand ${tabs ? 'compact' : ''}`}><img src="./icon-16.png" srcSet="./icon-16.png 1x, ./icon-32.png 2x" alt="" className="brand-icon" /><span className="narrow-hide">Clawdeck</span></div>
      {tabs ? <>
        <button className="rail-toggle" aria-pressed={railOpen} aria-label="All chats" title="All chats: this folder, running, side quests (Ctrl+B)" onClick={onRail}><Icon name="window" /></button>
        <h1 className="sr-only">{title}</h1>
        {tabs}
      </> : <h1 className="topbar-title"><span key={title}>{title}</span></h1>}
      <div className="topbar-actions">
        {update && (
          <button className="account-chip update-chip" onClick={onUpdate} disabled={!ready}
            title={update.how === 'page' ? 'Open the release page to download the new version.' : 'Clawdeck updates itself and opens again.'}>
            <Icon name="download" /><span className="narrow-hide">{label}</span>
          </button>
        )}
        {account && (
          <button className={`account-chip ${account.blocked ? 'blocked' : ''}`} onClick={onAccount}
            title="The active Claude account. New prompts use it. Click to see all accounts.">
            <Icon name="person" /><span className="narrow-hide">{account.email || account.name}</span>
            {account.blocked && <span className="chip-note">at its limit</span>}
          </button>
        )}
        {cwd && <button className="account-chip" data-testid="open-vscode" onClick={() => call('editor:open', { dir: cwd }).catch(() => {})} title="Open this project folder in VS Code."><span><span className="narrow-hide">Open in </span>VS Code</span></button>}
        <div className="side-switch" role="group" aria-label="Right side">
          <button aria-pressed={side === 'panel'} onClick={() => setSide('panel')} title="Control panel"><Icon name="panel" /><span className="narrow-hide">Panel</span></button>
          <button aria-pressed={side === 'browser'} onClick={() => setSide('browser')} title="Browser">
            {browserBusy ? <span className="led busy" /> : <Icon name="browser" />}<span className="narrow-hide">Browser</span>
          </button>
        </div>
        <div className="win-buttons">
          <button aria-label="Minimize" onClick={() => call('win:minimize')}><svg viewBox="0 0 12 12"><path d="M2 6.5h8" /></svg></button>
          <button aria-label={maximized ? 'Restore' : 'Maximize'} onClick={() => call('win:maximize')}>
            <svg viewBox="0 0 12 12">{maximized ? <path d="M3.5 4.5h4v4h-4zM4.5 3.5h4v4" /> : <path d="M2.5 2.5h7v7h-7z" />}</svg>
          </button>
          <button aria-label="Close" className="close" onClick={() => call('win:close')}><svg viewBox="0 0 12 12"><path d="M3 3l6 6M9 3l-6 6" /></svg></button>
        </div>
      </div>
    </header>
  );
}
