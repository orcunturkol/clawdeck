# Clawdeck

An unofficial desktop app (GUI) for Claude Code on Windows and Linux, with multiple Claude accounts.

Clawdeck runs real Claude Code sessions with your Claude Code login, settings, plugins, skills and
MCP servers, and shows them in one window. Anthropic does not make Clawdeck.

- **Many chats at once.** Each chat has its own Claude Code process, so a chat goes on working
  while you read another one.
- **Multiple Claude accounts.** Add an account in a sign-in window; you do not paste a token. Pick
  the account of each chat, and see the usage of each account. As an option, a chat can move to a
  free account when its account reaches its limit. Anthropic can treat this as a way around its
  usage limits, so read the warning in the app first.
- **Live usage.** 5-hour and weekly limits, and tokens per day.
- **Control panel.** Model, effort, Ultracode and permission mode for each chat. MCP servers and
  plugins on or off. Skills, commands, agents, hooks, and an editor for CLAUDE.md and memory.
- **Approvals.** Approve or deny each edit with its diff. Answer Claude's questions and approve
  its plans.
- **Built-in browser.** Claude opens, reads and clicks pages in a live browser pane. You can take
  over at any time.
- **Running sessions.** Every Claude Code session and shell on the PC, with its ports and a Stop
  button. Rename sessions; the session that Claude answered last is at the top.
- **Sounds.** A sound when Claude finishes, asks a question or waits for you. Mute, set the volume, and
  pick the sound of each event: a built-in one, your own file, or one from the game-sounds plugin.
- **Remote control.** Continue a chat in the Claude app or on claude.ai.
- **Google Antigravity chats.** Set Agent to Antigravity in the Session section. The chat runs on the
  Antigravity CLI (`agy`) and its Google login. Read the warning about Google's terms in the app first.
- **Updates itself** on Windows and Linux.

![Chat with tool rows, the small robot in the message box, and the control panel with session settings and usage limits](docs/screenshots/chat.png)

| | |
|---|---|
| ![Edit approval with a diff](docs/screenshots/approval.png) | ![Claude drives the browser pane](docs/screenshots/browser.png) |
| Approve or deny each edit, with the diff. | Claude opens and clicks pages in a live browser pane. |
| ![Running tab with shells and their ports](docs/screenshots/running.png) | ![Light theme in violet, with the color and sound settings](docs/screenshots/light.png) |
| Every running chat and shell on this PC, with a Stop button. | Light and dark follow the desktop theme. You pick the color. |

To install on Windows or Linux, see [INSTALL.md](INSTALL.md).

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
│              │ └───────────────────────────┘ │  Agents, Hooks         │
│              │                               │  CLAUDE.md and memory  │
└──────────────┴───────────────────────────────┴────────────────────────┘
```

## Google Antigravity

An Antigravity chat runs `agy acp` (the Agent Client Protocol server of the Antigravity CLI). One
`agy` process serves all Antigravity chats. Clawdeck finds `agy` in `PATH`, in
`%LOCALAPPDATA%gyin` on Windows or in `~/.local/bin` on Linux. `CLAWDECK_AGY` can name another
binary.

**Caution:** Google's Antigravity FAQ says that wrapping `agy` in another application is not
supported on consumer plans. Google's terms say that the account can be suspended. Clawdeck shows
this warning before the first Antigravity chat.

An Antigravity chat has the chat, tool rows with diffs, approvals, plan approval, thinking, images,
Stop, model, thinking level, permission mode, context use, commands, the session list, rename,
history and the browser pane. These Claude Code features are not in an Antigravity chat:

- Account switching and plan limits. Antigravity uses the Google login of `agy`.
- Ultracode and the Web search switch. Antigravity has no such settings.
- Remote control. `agy acp` has no remote control.
- The MCP, plugin, hook and memory sections. Clawdeck does not show them for `agy` yet. Use
  `agy mcp` and `agy plugin` in a terminal.

Note: agy does not ask before it writes in a folder under the system temporary folder (`%TEMP%`).

Tests: `npm test` also checks the ACP translation with recorded `agy` output. `npm run e2e:agy` drives the
app with the real `agy`, so `agy` must be installed and signed in.

## How it works

```
 Renderer (React, sandboxed)         Main process (Node)              Claude Code CLI
 ┌──────────────────────┐  IPC  ┌──────────────────────────┐ stdio ┌─────────────────┐
 │ App, Transcript,     │──────>│ electron/main.mjs        │──────>│ ~/.local/bin/   │
 │ Composer, Panel      │<──────│ Session (Agent SDK query)│<──────│ claude          │
 └──────────────────────┘ events│ config.mjs, usage.mjs    │ JSON  │ (your login,    │
                                └──────────────────────────┘       │ plugins, MCPs)  │
                                  reads ~/.claude files            └─────────────────┘
```

- The main process uses `@anthropic-ai/claude-agent-sdk` and points it at the
  installed `claude` binary: the first one in `PATH` or `~/.local/bin`, and on
  Windows also the Claude Code that comes with the Claude desktop app
  (`%APPDATA%\Claude\claude-code`). `claude update` also updates the app.
- When Claude Code is not logged in on the computer, the chat shows a Log in bar.
  It runs `claude auth login`: you sign in in the browser and paste the code
  into Clawdeck. No terminal is needed.
- The renderer has no Node access. It talks to the main process through a
  small channel list in `electron/preload.cjs`. No network port is open.
- Permission prompts, `AskUserQuestion` and plan approval come through the
  SDK `canUseTool` callback and show in the chat.
- The Web search switch uses a `PreToolUse` hook. When it is off, the hook
  denies `WebSearch`, `WebFetch` and the tools of a `sharp-search` MCP server.
  The switch works in a running session.
- The Ultracode switch in the Session section sets `ultracode` through
  `applyFlagSettings`. It is on for that chat only, and stays on when the
  chat's process starts again. It is never saved as a default.
- The Browser pane is a real Chromium view in the window. Claude drives it
  through an in-process MCP server (`electron/browserTools.mjs`) with tools to
  open, read, click, type, press keys, scroll, go back and take a screenshot.
  Clicks are real mouse events, and the element flashes amber. Sign-ins stay
  in the `persist:clawdeck-browser` partition. "Take over" blocks Claude's
  browser tools until you click "Give back".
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
- Updates come from GitHub Releases (`electron/update.mjs`). The Windows install
  uses `electron-updater` and installs on restart, with no installer window. A
  Linux clone runs `git pull --ff-only` and `npm run setup`, then opens again.
- The Appearance section in the panel sets the color of the app (any hue and
  strength, with safe contrast) and turns the animations on or off.
- The small robot in the message box follows the open chat: it looks at the text
  that you type, jumps when you send it, and waves when Claude waits for you. It is
  one picture (`src/assets/pet.png`) with the poses in `src/pet.js`, and no WebGL.
- Sounds: `src/sound.js` maps the events of a chat to sounds, and `src/player.js` plays them with Web
  Audio. The built-in ones are recipes in `src/samples.js`, so no sound files ship. Your own files are
  copied to `sounds/` in the app profile. Events that the message stream does not report come from
  Claude Code hooks that only watch (`electron/session.mjs`).
- With the game-sounds plugin installed, chats in Clawdeck start with it off, so an event does not make
  two sounds. This is a setting of the chat process; `~/.claude/settings.json` and terminals keep theirs.
- Icons are 16×16 one-bit pixel drawings in `assets/icons` (made with the
  pixellab-artist agent). `npm run icons` turns them into SVG paths in
  `src/icons.js`; they take the text color, and one icon pixel always covers a
  whole number of screen pixels, so they stay sharp at any display scale.
- The app icon is pixel art: `assets/app-icon/clawdeck-32.png` (master) and
  `clawdeck-16.png` (small sizes). `npm run app-icon` builds `assets/icon.svg`
  (one rectangle per pixel run), `assets/icon.png` (256 px) and the top-bar
  logo; `npm run install-desktop` installs every GNOME size.
- MCP server configs can hold tokens. The panel shows only the command or URL.
- The memory editor can only open the CLAUDE.md files and the memory files of
  the current folder.

## Setup

```sh
npm run setup            # install packages, download Electron, build
npm run install-desktop  # app grid entry, icon, `clawdeck` command
clawdeck ~/some/project  # open a folder
```

Requirements, update and uninstall: [INSTALL.md](INSTALL.md).

## Development

```sh
npm start                                   # build and run
node scripts/shot.mjs <folder> [prompt]     # screenshots into shots/
CLAWDECK_PROFILE=<dir> npm run app          # separate profile, safe next to an open window
```

## Keys

- Enter sends. Shift+Enter adds a line.
- `/` opens the skill and command list. Arrow keys and Tab pick an item.
- Shift+Tab cycles the permission mode.
- When Claude Code suggests a next prompt, it shows in the empty box; Tab or
  Right arrow takes it, Enter sends.
- Escape stops a running turn.
- Paste or drop an image to attach it. Drop a file to add its path.
