import Dock from './Dock.jsx';
import SessionSection from './SessionSection.jsx';
import AccountsSection from './AccountsSection.jsx';
import UsageSection from './UsageSection.jsx';
import McpSection from './McpSection.jsx';
import PluginsSection from './PluginsSection.jsx';
import MemorySection from './MemorySection.jsx';
import ClaudeCodeSection from './ClaudeCodeSection.jsx';
import AppearanceSection from './AppearanceSection.jsx';
import SoundSection from './SoundSection.jsx';
import GitSection from './GitSection.jsx';
import { SkillsSection, CommandsSection, AgentsSection, HooksSection } from './ListSections.jsx';

export default function Panel(props) {
  const { init, cwd, rev, turns, liveLimits, onInsert, onPluginsChanged } = props;
  const ready = Boolean(init);
  const commands = init?.commands || [];
  return (
    <aside className="panel" aria-label="Claude Code control panel">
      <div className="panel-main">
      <SessionSection {...props} />
      <AccountsSection accounts={props.accounts} chatAccount={props.chatAccount} />
      <UsageSection ready={ready} turns={turns} live={liveLimits} accounts={props.accounts} chatAccount={props.chatAccount} />
      <AppearanceSection nav={props.nav} setNav={props.setNav} />
      <SoundSection />
      <McpSection ready={ready} rev={rev} />
      <PluginsSection errors={init?.sysinit?.plugin_errors} onChanged={onPluginsChanged} />
      <SkillsSection commands={commands} onInsert={onInsert} />
      <CommandsSection commands={commands} onInsert={onInsert} />
      <AgentsSection agents={init?.agents} />
      <HooksSection cwd={cwd} rev={rev} />
      <MemorySection cwd={cwd} rev={rev} />
      <ClaudeCodeSection />
      <GitSection />
      </div>
      <Dock />
    </aside>
  );
}
