# How Clawdeck works

The technical details behind the [README](../README.md).

```
 Renderer (React, sandboxed)         Main process (Node)              Claude Code CLI
 ┌──────────────────────┐  IPC  ┌──────────────────────────┐ stdio ┌─────────────────┐
 │ App, Transcript,     │──────>│ electron/main.mjs        │──────>│ ~/.local/bin/   │
 │ Composer, Panel      │<──────│ Session (Agent SDK query)│<──────│ claude          │
 └──────────────────────┘ events│ config.mjs, usage.mjs    │ JSON  │ (your login,    │
                                └──────────────────────────┘       │ plugins, MCPs)  │
                                  reads ~/.claude files            └─────────────────┘
```

## The window

```
┌──────────────┬───────────────────────────────┬────────────────────────┐
│ Folder       │ Chat                          │ Control panel or       │
│              │                               │ Browser pane           │
│ New session  │  prompts, answers, tool rows, │  Session: model,       │
│ Sessions in  │  permission prompts,          │   effort, Ultracode,   │
│ this folder, │  questions, web sources       │   permissions          │
│ last answer  │                               │  Accounts: sign-in,    │
│ first        │                               │   usage of each        │
│              │                               │  Usage: 5-hour, weekly,│
│ Running tab: │ ┌───────────────────────────┐ │   tokens per day       │
│ every session│ │ message box               │ │  MCP servers (on/off)  │
│ and shell    │ │ mode · Web search ·       │ │  Plugins (on/off)      │
│ on this PC   │ │ Remote control · Send     │ │  Skills, Commands      │
│              │ └───────────────────────────┘ │  Agents, Hooks, Memory │
│              │                               │  (icons in a bar)      │
└──────────────┴───────────────────────────────┴────────────────────────┘
```

## Claude Code and the login

- The main process uses `@anthropic-ai/claude-agent-sdk` and points it at the
  installed `claude` binary: the first one in `PATH` or `~/.local/bin`, and on
  Windows also the Claude Code that comes with the Claude desktop app
  (`%APPDATA%\Claude\claude-code`). `claude update` also updates the app.
- When Claude Code is not logged in on the computer, the chat shows a Log in bar.
  It runs `claude auth login`: you sign in in the browser and paste the code
  into Clawdeck. No terminal is needed.

## Safety and privacy

- The renderer has no Node access. It talks to the main process through a
  small channel list in `electron/preload.cjs`. No network port is open.
- MCP server configs can hold tokens. The panel shows only the command or URL.
- The memory editor can only open the CLAUDE.md files and the memory files of
  the current folder.

## Prompts, web search and Ultracode

- Permission prompts, `AskUserQuestion` and plan approval come through the
  SDK `canUseTool` callback and show in the chat.
- The Web search switch uses a `PreToolUse` hook. When it is off, the hook
  denies `WebSearch`, `WebFetch` and the tools of a `sharp-search` MCP server.
  The switch works in a running session.
- The Ultracode switch in the Session section sets `ultracode` through
  `applyFlagSettings`. It is on for that chat only, and stays on when the
  chat's process starts again. It is never saved as a default.

## Browser pane

- The Browser pane is a real Chromium view in the window. Claude drives it
  through an in-process MCP server (`electron/browserTools.mjs`) with tools to
  open, read, click, type, press keys, scroll, go back and take a screenshot.
  Clicks are real mouse events, and the element flashes amber. Sign-ins stay
  in the `persist:clawdeck-browser` partition. "Take over" blocks Claude's
  browser tools until you click "Give back".

## Many chats and the session lists

- Every chat has its own Claude Code process, so switching chats or folders
  never stops a chat that is working. Up to 10 chats stay live (about 1 GB each
  with the MCP servers, set by `MAX_LIVE` in `electron/main.mjs`); above that the
  idle chat used longest ago closes, and clicking it opens it again from its
  history. A working chat, or one that waits for you, never closes.
- "Running now" in the left rail lists every live Claude Code process on this
  PC (terminal tabs, this window, other apps) from `~/.claude/sessions/*.json`,
  with a live status and the Bash shells each one runs (command, time, ports,
  Stop). Stop ends the shell's process group. Click a session to read it; a
  session that runs elsewhere opens read only and follows new messages.
- Both session lists show the session Claude answered in last first. The time
  comes from the last answer in the transcript, so opening or renaming a session
  does not move it. The pencil on a row renames the session; a chat of this
  window takes the name through its own process.
- Drag a row of the Running tab to give it another place (`src/drag.js`, `src/order.js`). From then on the list
  keeps your order, and a new session comes first. "Sort by last answer" goes back. The right-click menu and
  Alt+Up/Down do the same without a drag.
- The Quests tab holds the chats that are not your work. "New side quest" starts a chat in `~/side-quests`; a
  drop on the tab, or the right-click menu, moves any other chat there and back. Only the list in
  `state.json` changes: the chat, its folder and its history stay where they are.

## Tabs and the bottom bar

- "Chats: List / Tabs" in the Appearance section moves the open chats of this window into tabs in the title bar
  (`src/components/Tabs.jsx`). The list is then hidden; Ctrl+B or "All chats" shows it.
- A tab group has a name, a color and an order (`src/groups.js`). A tab that you drop between the tabs of a group
  joins it. A folded group shows how many chats it has, and its light shows when one of them works or waits.
- Groups are in `state.json` with the id, folder and title of each chat. After a restart they come back as
  closed chats that use no memory; a click opens the chat again.
- The panel shows Session, Accounts and Usage. Each other section is an icon in the bar below them
  (`src/panel/Dock.jsx`) and opens in a drawer. The pin puts a section into the panel, or back into the bar.
  A mark on an icon means that the section needs you, for example an MCP server that asks for a sign-in.

## Updates

- Updates come from GitHub Releases (`electron/update.mjs`). The Windows install
  uses `electron-updater` and installs on restart, with no installer window. A
  Linux clone runs `git pull --ff-only` and `npm run setup`, then opens again.

## Color, robot and sounds

- The Appearance section in the panel sets the color of the app (any hue and
  strength, with safe contrast) and turns the animations on or off.
- The small robot in the Send button follows the open chat: it looks at the text
  that you type, jumps when you send it, and waves when Claude waits for you. Each
  kind of tool has its own pose (a book, a pencil, a magnifier). In a quiet chat its
  eyes follow the pointer, a click on it (without a text in the box) makes it dance,
  flip or spin, a file over the box makes it lift its arms, and it sleeps after a minute. It is
  one picture (`src/assets/pet.png`) with the poses in `src/pet.js`, and no WebGL.
- Sounds: `src/sound.js` maps the events of a chat to sounds, and `src/player.js` plays them with Web
  Audio. The built-in ones are recipes in `src/samples.js`, so no sound files ship. Your own files are
  copied to `sounds/` in the app profile. Events that the message stream does not report come from
  Claude Code hooks that only watch (`electron/session.mjs`).
- With the game-sounds plugin installed, chats in Clawdeck start with it off, so an event does not make
  two sounds. This is a setting of the chat process; `~/.claude/settings.json` and terminals keep theirs.

## Icons

- Icons are 16×16 one-bit pixel drawings in `assets/icons` (made with the
  pixellab-artist agent). `npm run icons` turns them into SVG paths in
  `src/icons.js`; they take the text color, and one icon pixel always covers a
  whole number of screen pixels, so they stay sharp at any display scale.
- The app icon is pixel art: `assets/app-icon/clawdeck-32.png` (master) and
  `clawdeck-16.png` (small sizes). `npm run app-icon` builds `assets/icon.svg`
  (one rectangle per pixel run), `assets/icon.png` (256 px) and the top-bar
  logo; `npm run install-desktop` installs every GNOME size.
