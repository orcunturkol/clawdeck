# Clawdeck

<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="docs/screenshots/banner.png">
  <img src="docs/screenshots/banner.gif" width="800" alt="Seven small pixel robots under the name Clawdeck. They wake up, work until a meter is full, and celebrate.">
</picture>

**An unofficial desktop app for Claude Code on Windows and Linux. Many chats, one window, and a small robot.**

[![Test](https://github.com/orcunturkol/clawdeck/actions/workflows/test.yml/badge.svg)](https://github.com/orcunturkol/clawdeck/actions/workflows/test.yml)

Clawdeck runs real Claude Code sessions with your Claude Code login, settings, plugins, skills and
MCP servers, and shows them in one window. Anthropic does not make Clawdeck.

[Features](#what-you-get) · [Quick start](#quick-start) · [The robot](#meet-the-robot) · [Keys](#keys) · [Good to know](#good-to-know) · [How it works](#how-it-works) · [Development](#development)

![Chats as tabs in the title bar, most of them in the groups Shop and Blog. In the open chat Claude edits a test file. The robot in the Stop button holds a pencil, and the control panel shows the session settings and the usage limits.](docs/screenshots/chat.png)

## What you get

- **Many chats at once.** Each chat has its own Claude Code process. One chat goes on working while you read another one.
- **A list or tabs.** Show the chats in a list like an editor, or in tabs like a browser. Put tabs into groups with a name and a color, and fold a group away.
- **Multiple Claude accounts.** Add an account in a sign-in window; you do not paste a token. Pick the account of each chat.
- **Live usage.** See the 5-hour and weekly limits of each account, and your tokens per day.
- **Approvals.** Approve or deny each edit with its diff. Answer Claude's questions and approve its plans.
- **Built-in browser.** Claude opens, reads and clicks pages in a live browser pane. You can take over at any time.
- **Running sessions.** See every Claude Code session and shell on the PC, with its ports and a Stop button. Drag the rows into your own order.
- **Side quests.** Your head wants to look up a keyboard, or build something that you should not? Give it a chat in the Quests tab. It has its own folder, `~/side-quests`, and a button that brings you back to work.
- **Control panel.** Set the model, effort, Ultracode and permission mode of each chat. The other sections wait in a bar at the bottom; pin the ones that you want to keep open. Turn MCP servers and plugins on or off. Look at skills, commands, agents and hooks, and edit CLAUDE.md and memory.
- **Sounds.** Hear a short song when you send a prompt, and a sound when Claude finishes or needs you. Pick each sound, use your own file, or mute them all.
- **Remote control.** Continue a chat in the Claude app or on claude.ai.
- **Updates itself** on Windows and Linux.

| | |
|---|---|
| ![An edit approval with the old and the new line, and the buttons Allow, Always allow and Deny](docs/screenshots/approval.png) | ![A web page in the browser pane, with the line "Claude is using the browser" and a Take over button](docs/screenshots/browser.png) |
| **You decide.** Each edit waits for you, with its diff. | **Claude clicks, you watch.** Take over when you want to. |
| ![The Running tab with three sessions, two shells and their ports](docs/screenshots/running.png) | ![The light theme in violet, with the color settings open above the bar of icons](docs/screenshots/light.png) |
| **Who uses port 5173?** The Running tab knows, and it can stop it. | **Any color you like.** Light and dark follow your desktop. |

Too many chats for a list? Go to Appearance and set **Chats** to **Tabs**:

![Chats as tabs in the title bar. The blue group Shop has three chats and its editor is open, with a name and nine colors. The green group Blog is folded, and a mark shows that one of its chats waits. A side quest has a spark in front of its name.](docs/screenshots/tabs.png)

## Quick start

You need [Claude Code](https://code.claude.com/docs/en/setup) on the computer. If it is not logged in, Clawdeck helps you with that.

### Windows

1. Download the installer (`.exe`) from [Releases](https://github.com/orcunturkol/clawdeck/releases). The `.zip` is a portable version.
2. Open it. The app is not signed, so Windows shows "Windows protected your PC". Click **More info**, then **Run anyway**.

### Linux

You also need Node.js 22 or newer with npm, git, and ImageMagick.

```sh
git clone https://github.com/orcunturkol/clawdeck.git
cd clawdeck
npm run setup            # install packages, download Electron, build
npm run install-desktop  # app grid entry, icon, `clawdeck` command
clawdeck ~/some/project  # open a folder
```

Now somebody waves at you:

![A new chat. A large pixel robot waves above the folder name.](docs/screenshots/hello.png)

Type a prompt and press Enter. To update, to uninstall, or to solve a problem, see [INSTALL.md](INSTALL.md).

## Meet the robot

It lives in the Send button and shows what the open chat does, so one look is enough.

![Twelve poses of the robot: thinking, running a command, editing, reading, searching, on the web, answering, waiting for you, finished, poked, poked again and asleep](docs/screenshots/robot.gif)

- It watches the text that you type, and it jumps when you send it.
- It waves when Claude waits for you.
- Its eyes follow the pointer in a quiet chat. Click it and see what it does.
- Hold a file over the message box, and it lifts its arms to catch it.
- After a quiet minute it falls asleep. It had a long day.

You do not want a robot that dances? Turn off **Animations** in the Appearance section, and it stands still.

## Keys

| Key | What it does |
|---|---|
| Enter | Sends the prompt |
| Shift+Enter | Adds a line |
| `/` | Opens the skill and command list. Arrow keys and Tab pick an item. |
| Shift+Tab | Goes to the next permission mode |
| Tab or Right arrow | Takes the next prompt that Claude Code suggests in the empty box |
| Alt+Up, Alt+Down | Moves the selected row in the Running and Quests tabs |
| Escape | Stops a running turn, or puts a dragged row back |

With tabs (Appearance section, **Chats: Tabs**), you also have these keys:

| Key | What it does |
|---|---|
| Ctrl+T, Ctrl+W | Opens a new chat, closes the open one |
| Ctrl+Tab, Ctrl+Shift+Tab | Goes to the next or the previous tab |
| Ctrl+1 to Ctrl+8, Ctrl+9 | Goes to that tab, or to the last one |
| Alt+Left, Alt+Right | Moves the selected tab, also into a group |
| Ctrl+B | Shows or hides the list of all chats |

Paste or drop an image to attach it. Drop a file to add its path.

## Good to know

- **Automatic account switching has a risk.** As an option, a chat can move to a free account when its
  account reaches its limit. Anthropic can treat this as a way around its usage limits, so read the
  warning in the app first. The option is off until you turn it on.
- **Chats need memory.** A live chat with its MCP servers uses about 1 GB. Up to 10 chats stay live. Above that, the idle chat that you used longest ago closes, and a click opens it again.
- **No server of its own.** Your sessions stay in Claude Code's own folder, `~/.claude`. Clawdeck opens no network port.
- **Tested systems.** Linux: CachyOS with GNOME 50 on Wayland. Windows: Windows 11.

## How it works

Clawdeck is an Electron app. It starts the `claude` program that you installed and talks to it through the Claude Agent SDK.

```
 Clawdeck window  <──────>  Clawdeck main process  <──────>  claude
 what you see               one session per chat             your login, plugins, MCP servers
```

The details are in [docs/HOW-IT-WORKS.md](docs/HOW-IT-WORKS.md): permissions, the browser pane, the session lists, updates, sounds and icons.

## Development

```sh
npm start                                   # build and run
npm test                                    # unit tests
npm run e2e                                 # end-to-end tests
CLAWDECK_PROFILE=<dir> npm run app          # separate profile, safe next to an open window
node scripts/shot.mjs <folder> [prompt]     # screenshots into shots/
node scripts/readme-shots.mjs               # the app pictures of this page, with example data
python3 scripts/readme-art.py               # the robot pictures of this page
```

The steps for a release are in [INSTALL.md](INSTALL.md#release-a-new-version). The design rules are in [docs/DESIGN.md](docs/DESIGN.md).

Found a bug or have an idea? Open an [issue](https://github.com/orcunturkol/clawdeck/issues).
