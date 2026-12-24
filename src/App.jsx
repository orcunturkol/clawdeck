import { useCallback, useEffect, useRef, useState } from 'react';
import { call, onEvent } from './api.js';
import { applyMessage, addUserPrompt, addNotice, emptyTranscript, fromHistory } from './transcript.js';
import { home, baseName, folderPath } from './format.js';
import TopBar from './components/TopBar.jsx';
import Sessions, { where } from './components/Sessions.jsx';
import Transcript from './components/Transcript.jsx';
import Composer, { MODES } from './components/Composer.jsx';
import { announcement } from './announce.js';
import { hear, loadSound } from './player.js';
import Panel from './panel/Panel.jsx';
import BrowserPane from './components/BrowserPane.jsx';
import Greeter from './components/Greeter.jsx';
import LoginBar from './components/LoginBar.jsx';
import Tabs from './components/Tabs.jsx';
import { arrange } from './order.js';
import { regroup, strip } from './groups.js';
import { loadDock } from './panel/dock.js';
import Resizer from './components/Resizer.jsx';

// Claude Code answers this way when it has no login on this computer.
const loggedOut = (m) => (m.type === 'assistant' && m.error === 'authentication_failed')
  || (m.type === 'result' && m.is_error && /not logged in/i.test(String(m.result || '')));

// Remote control link states from Claude Code; a switched-off chat ignores late ones.
function bridgeState(c, m) {
  if (m.state === 'connected') return { remote: 'on' };
  if (c.remote === 'off') return {};
  if (m.state === 'failed' || m.state === 'policy_disabled') {
    return { remote: 'off', error: `Remote control stopped${m.detail ? `: ${m.detail}` : '.'}` };
  }
  return { remote: 'connecting' };
}

// Below this width the three columns do not fit (styles.css has the same number).
const NARROW = '(max-width: 839px)';
const isNarrow = () => window.matchMedia(NARROW).matches;
// Everything one chat needs on screen. Each open chat keeps its own copy.
const blankChat = () => ({ t: emptyTranscript(), init: null, cost: 0, turns: 0, cwd: '', error: '', suggestion: '', ended: false, remote: 'off', settings: null });
const NO_SETTINGS = { model: '', effort: '', ultracode: false, mode: 'default' };

export default function App() {
  const [cwd, setCwd] = useState('');
  const [recent, setRecent] = useState([]);
  const [sessionId, setSessionId] = useState(null);
  const [chats, setChats] = useState({});
  const [sessions, setSessions] = useState(null);
  const [accounts, setAccounts] = useState(null);
  const [rev, setRev] = useState(0);
  const [draft, setDraft] = useState('');
  const [side, setSide] = useState('panel');
  // A narrow window (small, or zoomed in) shows the chat or the right side, not both.
  const sideRef = useRef(side);
  sideRef.current = side;
  const wideSide = useRef(null); // the side that was open before the window got narrow
  // Back to the chat. An open memory editor stays, because closing the panel loses its unsaved text.
  const showChat = useCallback(() => { if (!document.querySelector('.editor')) setSide('none'); }, []);
  useEffect(() => {
    const mq = window.matchMedia(NARROW);
    const apply = () => {
      if (mq.matches) { wideSide.current = sideRef.current; showChat(); }
      else if (wideSide.current && sideRef.current === 'none') setSide(wideSide.current);
    };
    if (mq.matches) apply();
    mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, [showChat]);
  // A pick in the session list must change what is on screen.
  const toChat = () => { if (isNarrow()) showChat(); };
  const [layout, setLayout] = useState({}); // pane widths in px; styles.css has the defaults
  const [browser, setBrowser] = useState({});
  const [maximized, setMaximized] = useState(false);
  const [error, setError] = useState('');
  const [webSearch, setWebSearchState] = useState(true);
  const [running, setRunning] = useState([]);
  const [closing, setClosing] = useState([]); // chats and shells that the user closed; the list needs a moment to know it
  const [byes, setByes] = useState(0); // the robot waves for each
  const [update, setUpdate] = useState(null);
  const [version, setVersion] = useState('');
  const [railTab, setRailTab] = useState('folder');
  const [tabOrder, setTabOrder] = useState([]);
  const tabTitles = useRef({});
  const [groups, setGroups] = useState(null); // null until the saved ones are here
  const [quests, setQuestState] = useState([]); // [{ id, cwd }]: the chats of the Quests tab, in the user's order
  const [questInfo, setQuestInfo] = useState([]); // their titles, also when they do not run
  const questsRef = useRef(quests);
  const questDir = useRef('');
  const opened = useRef([]); // the chats that were on the screen, the last one at the end
  const isQuest = (id) => questsRef.current.some((q) => q.id === id);
  const railTabRef = useRef(railTab);
  railTabRef.current = railTab;
  const [viewing, setViewing] = useState(null); // a session that runs in another process, read only
  const [viewT, setViewT] = useState(null);
  const runningRef = useRef(running);
  runningRef.current = running;
  const chatsRef = useRef(chats);
  chatsRef.current = chats;
  const current = useRef(null);
  const cwdRef = useRef(cwd);
  cwdRef.current = cwd;
  const draftRef = useRef(draft);
  draftRef.current = draft;
  const drafts = useRef({});
  home.cwd = cwd;

  // One polite status line for screen readers. Messages that come together are read together.
  const [said, setSaid] = useState('');
  const saying = useRef({ list: [], timer: 0 });
  const announce = useCallback((text) => {
    const q = saying.current;
    q.list.push(text);
    clearTimeout(q.timer);
    setSaid(''); // a region says the same text again only after it was empty
    q.timer = setTimeout(() => setSaid(q.list.splice(0).join('. ')), 100);
  }, []);

  const patch = useCallback((id, fn) => {
    setChats((all) => {
      const c = all[id] || blankChat();
      return { ...all, [id]: { ...c, ...fn(c) } };
    });
  }, []);

  const loadSessions = useCallback((dir) => {
    call('sessions:list', { cwd: dir }).then(setSessions).catch(() => setSessions([]));
  }, []);

  const loadQuests = useCallback(() => { call('sessions:quests').then(setQuestInfo).catch(() => {}); }, []);
  const setQuests = useCallback((list) => {
    questsRef.current = list;
    setQuestState(list);
    call('sessions:setQuests', { list }).then(loadQuests).catch((e) => setError(e.message));
  }, [loadQuests]);

  const loadInit = useCallback(async (id) => {
    try {
      const info = await call('session:init', { sessionId: id });
      patch(id, (c) => ({ init: info, ...(info.current_permission_mode && c.settings && { settings: { ...c.settings, mode: info.current_permission_mode } }) }));
    } catch (e) {
      patch(id, () => ({ error: `Claude Code did not start: ${e.message}` }));
    }
  }, [patch]);

  const start = useCallback(async (dir, resume) => {
    const known = resume && chatsRef.current[resume];
    // The open chat is already live: nothing to do.
    if (resume && resume === current.current && known && !known.ended) return;
    const prev = current.current;
    const pc = prev && chatsRef.current[prev];
    // A chat you leave with no message, no draft and no work holds nothing: close its process.
    const emptyPrev = pc && !pc.ended && !pc.t.running && !pc.t.permissions.length && !draftRef.current.trim()
      && !pc.t.items.some((i) => i.kind === 'user');
    drafts.current[prev] = draftRef.current;
    setError('');
    // The main process picks the chat's model, effort and mode: its own ones, or the saved defaults.
    let r;
    try {
      r = await call('session:start', { cwd: dir, resume });
    } catch (e) {
      setError(e.message);
      return;
    }
    current.current = r.sessionId;
    opened.current = [...opened.current.filter((id) => id !== r.sessionId), r.sessionId];
    const inQuests = r.cwd === questDir.current;
    let list = questsRef.current;
    if (emptyPrev && !pc.t.loading && prev !== r.sessionId) list = list.filter((q) => q.id !== prev);
    if (inQuests && !resume) list = [{ id: r.sessionId, cwd: r.cwd }, ...list];
    if (list.length !== questsRef.current.length || list[0] !== questsRef.current[0]) setQuests(list);
    setSessionId(r.sessionId);
    setDraft(drafts.current[r.sessionId] || '');
    if (emptyPrev && prev !== r.sessionId) {
      call('session:close', { sessionId: prev }).catch(() => {});
      patch(prev, () => ({ ended: true }));
    }
    setCwd(r.cwd);
    if (!inQuests) setRecent((rc) => [r.cwd, ...rc.filter((d) => d !== r.cwd)].slice(0, 8));
    loadSessions(r.cwd);
    // Still running in this window: show it as it is.
    if (r.live && known) {
      patch(r.sessionId, () => ({ settings: r.settings, account: r.account }));
      return;
    }
    patch(r.sessionId, () => ({ ...blankChat(), asleep: false, cwd: r.cwd, settings: r.settings, account: r.account, t: resume ? { ...emptyTranscript(), loading: true } : emptyTranscript() }));
    if (resume) {
      const msgs = await call('sessions:messages', { id: resume, cwd: r.cwd }).catch(() => []);
      patch(r.sessionId, () => ({ t: fromHistory(msgs) }));
    }
    loadInit(r.sessionId);
  }, [loadInit, loadSessions, patch, setQuests]);

  useEffect(() => {
    (async () => {
      const st = await call('app:state');
      home.dir = st.home;
      setRecent(st.recent || []);
      setWebSearchState(st.webSearch !== false);
      setLayout(st.layout || {});
      loadDock(st.layout?.pinned);
      // The chats of a saved group come back as tabs; a click opens one again.
      const saved = st.layout?.groups || [];
      for (const { id, cwd: dir, title: name } of saved.flatMap((g) => g.chats)) {
        tabTitles.current[id] = name;
        patch(id, () => ({ cwd: dir, ended: true, asleep: true }));
      }
      setGroups(saved.map(({ chats: list, ...g }) => ({ ...g, ids: list.map((c) => c.id) })));
      loadSound(st.sound);
      questDir.current = st.questDir;
      questsRef.current = st.quests || [];
      setQuestState(questsRef.current);
      loadQuests();
      setVersion(st.version || '');
      call('accounts:list').then(setAccounts).catch(() => {});
      call('app:updateState').then(setUpdate).catch(() => {});
      setCwd(st.cwd);
      start(st.cwd);
    })();
  }, []);

  // Every event belongs to one chat; chats in the background keep updating.
  useEffect(() => onEvent((e) => {
    hear(e);
    if (e.type === 'window') { setMaximized(e.maximized); return; }
    if (e.type === 'browser-open') { setSide('browser'); return; }
    if (e.type === 'browser-state') { setBrowser(e.state); return; }
    if (e.type === 'accounts') { setAccounts(e.view); return; }
    if (e.type === 'update') { setUpdate(e.update); return; }
    if (e.type === 'open-folder') { openFolderRef.current(e.cwd); return; }
    const id = e.sessionId;
    if (!id) return;
    // A chat in the background is named; the open one is not.
    const r = runningRef.current.find((x) => x.sessionId === id);
    const name = id === current.current ? '' : r?.title || r?.name || 'Another chat';
    const note = announcement(e, name);
    if (note) announce(note);
    // An approval or a question must be seen.
    if (e.type === 'permission' && id === current.current && isNarrow()) showChat();
    switch (e.type) {
      case 'sdk': {
        const m = e.msg;
        if (m.type === 'prompt_suggestion') { patch(id, () => ({ suggestion: m.suggestion })); break; }
        if (m.type === 'system' && m.subtype === 'bridge_state') { patch(id, (c) => bridgeState(c, m)); break; }
        patch(id, (c) => {
          const out = { t: applyMessage(c.t, m) };
          if (loggedOut(m) && (c.account || 'login') === 'login') out.loginNeeded = true;
          if (m.type === 'system' && m.subtype === 'init' && c.init) out.init = { ...c.init, sysinit: m };
          if (m.type === 'result') {
            out.turns = c.turns + 1;
            if (m.total_cost_usd) out.cost = m.total_cost_usd;
          }
          return out;
        });
        if (m.type === 'result') { loadSessions(cwdRef.current); if (isQuest(id)) loadQuests(); }
        break;
      }
      case 'running': patch(id, (c) => ({ t: { ...c.t, running: e.running } })); break;
      case 'settings': patch(id, () => ({ settings: e.settings })); break;
      case 'permission': patch(id, (c) => ({ t: { ...c.t, permissions: [...c.t.permissions, e] } })); break;
      case 'permission-cancel': patch(id, (c) => ({ t: { ...c.t, permissions: c.t.permissions.filter((p) => p.id !== e.id) } })); break;
      case 'error': patch(id, () => ({ error: `${e.message}${e.detail ? `\n${e.detail}` : ''}` })); break;
      case 'session-ended':
        patch(id, (c) => ({ ended: true, error: 'Claude Code stopped in this chat. Click it in the list to open it again.', t: { ...c.t, running: false } }));
        break;
      // Closed to save memory while idle; clicking it opens it again from its history.
      case 'session-closed': patch(id, () => ({ ended: true, asleep: e.asleep })); break;
      // The chat's process moved to another account; the chat and its history stay.
      case 'session-restarted':
        patch(id, (c) => ({
          account: e.account,
          remote: 'off',
          // An empty chat needs no note: the top bar and the Account menu show the change.
          t: e.fresh || e.quiet ? c.t : addNotice(c.t, `${e.continued ? 'The account reached its usage limit. ' : ''}This chat now uses ${e.name}.${e.continued ? ' Clawdeck asked Claude to continue.' : ''}${c.remote !== 'off' ? ' Remote control is off.' : ''}`),
        }));
        break;
      default: break;
    }
  }), [loadSessions, patch, announce, showChat]);

  const cur = (sessionId && chats[sessionId]) || blankChat();
  const t = cur.t;
  const init = cur.init;
  const settings = cur.settings || NO_SETTINGS;

  // Every Claude Code process on this PC; cheap to read, so poll it.
  useEffect(() => {
    const load = () => document.visibilityState === 'hidden' || call('running:list', { detail: railTabRef.current === 'running' }).then(setRunning).catch(() => {});
    load();
    const id = setInterval(load, 2000);
    return () => clearInterval(id);
  }, []);

  // While you read another session, follow it as it writes.
  useEffect(() => {
    if (!viewing) return;
    let stop = false;
    const load = async () => {
      const msgs = await call('sessions:messages', { id: viewing.sessionId, cwd: viewing.cwd }).catch(() => null);
      if (!stop && msgs) setViewT(fromHistory(msgs));
    };
    load();
    const id = setInterval(() => {
      const r = runningRef.current.find((x) => x.sessionId === viewing.sessionId);
      if (r && r.status !== 'idle') load();
    }, 3000);
    return () => { stop = true; clearInterval(id); };
  }, [viewing]);

  // A chat of this window opens as a live chat; one that runs elsewhere opens read only.
  const view = (r) => {
    setViewing(null);
    if (r.mine || r.past) { start(r.cwd, r.sessionId); return; }
    setViewT({ ...emptyTranscript(), loading: true });
    setViewing({ sessionId: r.sessionId, cwd: r.cwd, title: r.title || r.name, where: where(r) });
  };

  // The row leaves at once. If the program still runs after a moment, the row comes back.
  const leave = (id) => {
    setClosing((c) => [...c, id]);
    setByes((n) => n + 1);
    setTimeout(() => stay(id), 3000);
  };
  const stay = (id) => setClosing((c) => c.filter((x) => x !== id));
  const alive = running.filter((r) => !closing.includes(r.sessionId) || r.sessionId === sessionId)
    .map((r) => ({ ...r, shells: r.shells.filter((sh) => !closing.includes(sh.pid)) }));

  const closeChat = (r) => {
    if (r.status !== 'idle' && !window.confirm(`This chat is still working. Stop it and close it?\n\n${r.title || r.name}`)) return false;
    leave(r.sessionId);
    call('session:close', { sessionId: r.sessionId }).catch((e) => { stay(r.sessionId); setError(e.message); })
      .then(() => setTimeout(() => call('running:list').then(setRunning).catch(() => {}), 600));
    return true;
  };

  const rename = async (id, dir, title) => {
    try {
      await call('sessions:rename', { id, cwd: dir, title });
    } catch (e) { setError(e.message); }
    loadSessions(cwdRef.current);
    loadQuests();
    call('running:list', { detail: railTabRef.current === 'running' }).then(setRunning).catch(() => {});
  };

  // The rows of the Quests tab: a chat that runs shows its state, any other one its last answer.
  const questRows = quests.map(({ id, cwd: dir }) => {
    const live = alive.find((r) => r.sessionId === id), info = questInfo.find((q) => q.sessionId === id);
    if (live) return live;
    if (info) return { ...info, past: true, shells: [] };
    return id === sessionId ? { sessionId: id, cwd: dir, title: 'New side quest', status: 'idle', mine: true, shells: [] } : null;
  }).filter(Boolean);

  const toQuest = (r, on) => {
    setQuests(on ? [{ id: r.sessionId, cwd: r.cwd }, ...quests.filter((q) => q.id !== r.sessionId)] : quests.filter((q) => q.id !== r.sessionId));
    setByes((n) => n + 1);
    announce(`${r.title || r.name || 'Chat'}: ${on ? 'now a side quest' : 'back to work'}`);
  };
  const setOrder = (ids, inQuests) => {
    if (!inQuests) { savePane('order', ids); return; }
    const place = (q) => ids.indexOf(q.id);
    setQuests([...quests].sort((a, b) => place(a) - place(b)));
  };
  // The last work chat that still runs here, else a new one in the last work folder.
  const backToWork = () => {
    const id = [...opened.current].reverse().find((x) => !isQuest(x) && chatsRef.current[x] && !chatsRef.current[x].ended);
    if (railTab === 'quests') setRailTab('folder');
    if (id) start(chatsRef.current[id].cwd, id);
    else openFolder(recent[0] || home.dir);
  };

  const stopShell = async (sh) => {
    if (!window.confirm(`Stop this shell and the programs it started?\n\n${sh.command.split('\n')[0]}`)) return;
    leave(sh.pid);
    try {
      await call('running:stop', { pid: sh.pid, start: sh.start });
    } catch (e) { stay(sh.pid); setError(e.message); }
    setTimeout(() => call('running:list').then(setRunning).catch(() => {}), 600);
  };

  const send = (text, images) => {
    const id = current.current;
    hear({ type: 'sent' });
    patch(id, (c) => ({ t: addUserPrompt(c.t, text, images), suggestion: '' }));
    call('session:send', { sessionId: id, text, images }).catch((e) => patch(id, () => ({ error: e.message })));
  };

  const answer = (pid, ans) => {
    const id = current.current;
    patch(id, (c) => ({ t: { ...c.t, permissions: c.t.permissions.filter((p) => p.id !== pid) } }));
    call('session:answer', { sessionId: id, id: pid, ...ans });
  };

  // Model, effort and mode belong to the open chat only.
  const change = (key, value, channel, arg) => {
    const id = current.current;
    patch(id, (c) => ({ settings: { ...(c.settings || NO_SETTINGS), [key]: value } }));
    call(channel, { sessionId: id, ...arg }).catch((e) => setError(e.message));
  };
  const setMode = (mode) => {
    announce(`Permission mode: ${MODES.find((m) => m.value === mode)?.label || mode}`);
    change('mode', mode, 'session:setMode', { mode });
  };
  const setModel = (model) => change('model', model, 'session:setModel', { model: model === 'default' ? '' : model });
  const setEffort = (effort) => change('effort', effort, 'session:setEffort', { effort });
  const setUltracode = (on) => change('ultracode', on, 'session:setUltracode', { on });
  const setAccount = (account) => change('account', account, 'session:setAccount', { account });
  const chatAccount = accounts?.list.find((a) => a.id === cur.account);

  const setRemote = async (on) => {
    const id = current.current;
    patch(id, () => ({ remote: on ? 'connecting' : 'off' }));
    try {
      const r = await call('session:setRemote', { sessionId: id, on });
      patch(id, (c) => {
        if (on && c.remote === 'off') return {}; // turned off while it connected
        return {
          remote: on ? 'on' : 'off',
          t: on ? addNotice(c.t, 'Remote control is on. Continue this chat in the Claude app or at', r.url) : addNotice(c.t, 'Remote control is off.'),
        };
      });
    } catch (e) {
      patch(id, () => ({ remote: 'off', error: `Remote control did not start. ${e.message}` }));
    }
  };

  // Clawdeck closes for an update or a restart, so working chats stop.
  const workingNote = () => {
    const working = runningRef.current.filter((r) => r.mine && r.status !== 'idle').length;
    return !working ? '' : working === 1 ? '\n\nA chat is working. It will stop.' : `\n\n${working} chats are working. They will stop.`;
  };
  const restart = () => {
    if (window.confirm(`Restart Clawdeck? Your chats stay in the list.${workingNote()}`)) call('app:restart').catch((e) => setError(e.message));
  };
  const runUpdate = () => {
    if (update.how !== 'page') {
      if (!window.confirm(`Update Clawdeck to ${update.version}? Clawdeck closes and opens again.${workingNote()}`)) return;
    }
    call('app:update').catch((e) => setError(e.message));
  };

  const savePane = (key, w) => {
    setLayout((l) => ({ ...l, [key]: w }));
    call('app:setLayout', { [key]: w }).catch(() => {});
  };

  // The open chats as tabs. A chat that closed to save memory keeps its tab.
  const tabOf = ([id, c]) => {
    const r = running.find((x) => x.sessionId === id), info = sessions?.find((s) => s.sessionId === id) || questInfo.find((q) => q.sessionId === id);
    const asked = c.t.items.find((i) => i.kind === 'user')?.text;
    const named = info?.customTitle || r?.title || info?.summary || info?.title;
    if (named) tabTitles.current[id] = named;
    return {
      id, cwd: c.cwd || cwd, quest: isQuest(id), fresh: !asked && !named,
      title: named || tabTitles.current[id] || asked || (isQuest(id) ? 'New side quest' : 'New session'),
      state: c.asleep ? 'asleep' : c.t.permissions.length ? 'wait' : c.t.running ? 'busy' : 'idle',
    };
  };
  const tabs = arrange(Object.entries(chats).filter(([id, c]) => id === sessionId || c.asleep || !c.ended).map(tabOf), tabOrder, (x) => x.id, true);
  if (viewing) tabs.push({ id: viewing.sessionId, cwd: viewing.cwd, title: viewing.title, state: 'view' });
  const openTab = (x) => {
    toChat();
    if (x.state === 'view') return;
    setViewing(null);
    start(x.cwd, x.id);
  };
  // Groups are saved with the folder and the name of each chat. An empty chat has nothing to come back to.
  const keep = groups && JSON.stringify(groups.map(({ ids, ...g }) => ({
    ...g, chats: tabs.filter((x) => ids.includes(x.id) && !x.fresh && x.state !== 'view').map((x) => ({ id: x.id, cwd: x.cwd, title: x.title })),
  })).filter((g) => g.chats.length));
  const kept = useRef(null);
  useEffect(() => {
    if (keep === null) return;
    if (kept.current !== null && kept.current !== keep) call('app:setLayout', { groups: JSON.parse(keep) }).catch(() => {});
    kept.current = keep;
  }, [keep]);

  const closeTab = async (x, ...more) => {
    if (x.state === 'view') { setViewing(null); return; }
    const all = [x, ...more], ids = all.map((y) => y.id), working = all.filter((y) => y.state === 'busy' || y.state === 'wait');
    if (working.length && !window.confirm(`${working.length === 1 ? 'This chat is' : 'These chats are'} still working. Stop and close?\n\n${working.map((y) => y.title).join('\n')}`)) return;
    if (ids.includes(current.current)) {
      x = all.find((y) => y.id === current.current);
      const mine = tabs.filter((y) => y.state !== 'view' && (y === x || !ids.includes(y.id))), i = mine.findIndex((y) => y.id === x.id), next = mine[i + 1] || mine[i - 1];
      if (!next && x.fresh) return; // the last tab is already an empty one
      if (next) await start(next.cwd, next.id);
      else await start(x.cwd === questDir.current ? recent[0] || home.dir : x.cwd);
      if (current.current === x.id) return; // no other chat opened
    }
    setGroups((list) => ids.reduce((g, id) => regroup(g, id, null), list || []));
    for (const id of ids) {
      patch(id, () => ({ ended: true, asleep: false }));
      leave(id);
      call('session:close', { sessionId: id }).catch((e) => setError(e.message));
    }
  };
  const newIn = async (group, last) => {
    toChat(); setViewing(null);
    await start(last.cwd);
    setGroups((list) => regroup(list, current.current, group.id));
  };
  const asTabs = layout.nav === 'tabs', railShown = !asTabs || Boolean(layout.railOpen);
  const newChat = () => { toChat(); setViewing(null); start(cwd === questDir.current ? recent[0] || home.dir : cwd); };
  const newQuest = () => { toChat(); setViewing(null); start(questDir.current); };
  const toggleRail = () => savePane('railOpen', !layout.railOpen);
  const shownTabs = strip(tabs, groups || [], viewing ? viewing.sessionId : sessionId).filter((x) => x.tab).map((x) => x.tab); // in the order on the screen
  // The keys of a browser. They read the newest tabs from a ref, so the listener stays the same.
  const keys = useRef(null);
  keys.current = !asTabs ? null : (e) => {
    if (!(e.ctrlKey || e.metaKey) || e.altKey) return false;
    const tabs = shownTabs, i = tabs.findIndex((x) => x.id === (viewing ? viewing.sessionId : sessionId)), k = e.key.toLowerCase();
    if (k === 'tab') openTab(tabs[(i + (e.shiftKey ? -1 : 1) + tabs.length) % tabs.length]);
    else if (e.shiftKey) return false;
    else if (k === 't') newChat();
    else if (k === 'w') closeTab(tabs[i]);
    else if (k === 'b') toggleRail();
    else if (/^[1-9]$/.test(k)) { const x = k === '9' ? tabs.at(-1) : tabs[k - 1]; if (x) openTab(x); }
    else return false;
    return true;
  };
  useEffect(() => {
    const on = (e) => { if (keys.current?.(e)) e.preventDefault(); };
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  }, []);

  const setWebSearch = (on) => {
    setWebSearchState(on);
    call('session:setWebSearch', { on }).catch((e) => setError(e.message));
  };

  // Going to a folder opens its live chat when there is one; only New session makes another process.
  const openFolder = (dir) => {
    setViewing(null);
    const live = Object.entries(chatsRef.current).find(([id, c]) => c.cwd === dir && !c.ended && !isQuest(id));
    start(dir, live?.[0]);
  };

  const openFolderRef = useRef(openFolder);
  openFolderRef.current = openFolder;

  const pickDir = async () => {
    const dir = await call('dir:pick');
    if (dir) { toChat(); openFolder(dir); }
  };

  // reloadPlugins answers with the new skills, commands and agents.
  const onPluginsChanged = (fresh) => {
    if (fresh) patch(current.current, (c) => ({ init: c.init ? { ...c.init, commands: fresh.commands, agents: fresh.agents } : c.init }));
    setRev((r) => r + 1);
  };

  const active = sessions?.find((s) => s.sessionId === sessionId);
  const title = viewing ? viewing.title
    : active ? (active.customTitle || active.summary) : t.items.find((i) => i.kind === 'user')?.text || 'New session';
  const shown = viewing ? viewT : t;
  const shownError = viewing ? error : cur.error || error;

  const empty = (
    <div className="empty">
      <Greeter />
      <h2>{baseName(cwd)}</h2>
      <p className="muted">{folderPath(cwd)}</p>
      <p>{init ? 'Claude Code is ready in this folder, with your login, settings, plugins and MCP servers.' : 'Starting Claude Code in this folder.'}</p>
    </div>
  );

  return (
    <div className={`app side-${side} ${railShown ? '' : 'no-rail'}`} style={{ '--rail-w': layout.rail && `${layout.rail}px`, '--side-w': layout.side && `${layout.side}px`, '--browser-w': layout.browser && `${layout.browser}px` }}>
      <div className="sr-only" role="status">{said}</div>
      <TopBar
        title={title} side={side} setSide={(v) => setSide(side === v ? 'none' : v)} maximized={maximized} browserBusy={browser.busy}
        account={chatAccount} onAccount={() => setSide('panel')} update={update} onUpdate={runUpdate} cwd={cwd}
        railOpen={railShown} onRail={toggleRail}
        tabs={asTabs && (
          <Tabs tabs={tabs} activeId={viewing ? viewing.sessionId : sessionId} onOpen={openTab} onClose={closeTab} onNew={newChat} onOrder={setTabOrder} onRename={rename}
            groups={(groups || []).filter((g) => tabs.some((x) => g.ids.includes(x.id)))} setGroups={setGroups} onNewIn={newIn}
            onNewQuest={newQuest} onShowAll={toggleRail} onList={() => savePane('nav', 'list')} announce={announce}
            onQuest={(x, on) => toQuest({ sessionId: x.id, cwd: x.cwd, title: x.title }, on)} />
        )}
      />
      {railShown && <Sessions
        cwd={cwd} recent={recent} sessions={sessions} activeId={viewing ? viewing.sessionId : sessionId} running={alive}
        quests={questRows} isQuest={isQuest} order={layout.order} onOrder={setOrder} onQuest={toQuest} announce={announce}
        onNewQuest={newQuest}
        onNew={() => { toChat(); setViewing(null); start(cwd); }} onOpen={(id) => { toChat(); setViewing(null); start(cwd, id); }}
        onView={(...a) => { toChat(); view(...a); }} onStopShell={stopShell} onCloseChat={closeChat} onRename={rename} onPickDir={pickDir} onDir={(dir) => { toChat(); openFolder(dir); }}
        tab={railTab} setTab={setRailTab} version={version} update={update} onUpdate={runUpdate} onRestart={restart}
        toolsOf={(id) => (viewing?.sessionId === id && viewT ? viewT.tools : chats[id]?.t.tools)}
      />}
      <main className="chat">
        {railShown && <Resizer edge="left" label="Session list width" prop="--rail-w" min={180} onDone={(w) => savePane('rail', w)} />}
        {side === 'panel' && <Resizer edge="right" label="Panel width" prop="--side-w" min={300} onDone={(w) => savePane('side', w)} />}
        {side === 'browser' && <Resizer edge="right" label="Browser width" prop="--browser-w" min={480} onDone={(w) => savePane('browser', w)} />}
        {viewing && (
          <div className="viewing-bar">
            <span>You are reading a session that runs in {viewing.where === 'terminal' ? 'a terminal tab' : 'another app'} in {baseName(viewing.cwd)}. Reply to it there.</span>
            <button className="small" onClick={() => setViewing(null)}>Back to my session</button>
          </div>
        )}
        {!viewing && isQuest(sessionId) && (
          <div className="viewing-bar quest-bar">
            <span>This is a side quest. Your work waits for you.</span>
            <button className="small" onClick={backToWork}>Back to work</button>
          </div>
        )}
        {shown?.loading
          ? <div className="transcript"><p className="muted pad">Loading session</p></div>
          : <Transcript t={shown} chatId={viewing ? viewing.sessionId : sessionId} answer={answer} empty={empty} />}
        {!viewing && cur.loginNeeded && (
          <LoginBar
            onDismiss={() => patch(current.current, () => ({ loginNeeded: false }))}
            onDone={() => patch(current.current, (c) => ({ loginNeeded: false, t: addNotice(c.t, 'Claude Code is logged in. Send your message again.') }))}
          />
        )}
        {shownError && (
          <div className="error-bar" role="alert">
            <pre>{shownError}</pre>
            <button className="ghost" onClick={() => { setError(''); patch(current.current, () => ({ error: '' })); }}>Dismiss</button>
          </div>
        )}
        <Composer
          running={t.running} disabled={!sessionId || Boolean(viewing)} commands={init?.commands || []}
          mode={settings.mode} setMode={setMode} draft={draft} setDraft={setDraft}
          webSearch={webSearch} setWebSearch={setWebSearch}
          remote={cur.remote} setRemote={setRemote}
          suggestion={viewing || t.running ? '' : cur.suggestion}
          lockedText={viewing ? 'Go back to your session to write a message' : ''}
          petChat={shown || t} petChatId={viewing ? viewing.sessionId : sessionId} byes={byes}
          onSend={send} onStop={() => call('session:interrupt', { sessionId: current.current })}
        />
      </main>
      {side === 'browser' && <BrowserPane state={browser} />}
      {side === 'panel' && (
        <Panel
          init={init} cwd={cwd} rev={rev} turns={cur.turns} sessionCost={cur.cost} accounts={accounts}
          liveLimits={chatAccount?.usage} chatAccount={chatAccount}
          nav={asTabs ? 'tabs' : 'list'} setNav={(v) => savePane('nav', v)}
          settings={settings} setModel={setModel} setEffort={setEffort} setUltracode={setUltracode} setMode={setMode} setAccount={setAccount}
          onInsert={(text) => { setDraft(text); toChat(); }} onPluginsChanged={onPluginsChanged}
        />
      )}
    </div>
  );
}
