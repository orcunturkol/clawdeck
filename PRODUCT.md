# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

The primary user is the author. Clawdeck is the author's daily tool.

Other Linux and Windows users of Claude Code are welcome. Design work does not serve them first.

Situation and job (inferred from README, not confirmed): a developer runs several Claude Code
sessions on one PC and watches them, their accounts and their limits in one window.

## Product Purpose

Clawdeck is an unofficial desktop app for Claude Code on Linux and Windows. It runs real Claude Code
sessions with the user's login, settings, plugins, skills and MCP servers, and shows them in one
window. Design work must protect these two functions first:

1. Many chats at once.
2. Usage and accounts.

## Positioning

Inferred from README, not confirmed:

- Each chat has its own Claude Code process, so a chat goes on working while the user reads another.
- One window shows several Claude accounts and the usage of each account.

## Operating Context

- A desktop window: folder and sessions on the left, chat in the center, control panel or browser
  pane on the right. The open chats can be tabs in the title bar instead of the list.
- The panel shows Session, Accounts and Usage; the other sections are icons in a bar below them.
- The user opens a project folder from the app grid or with `clawdeck <folder>`.
- Several chats work at the same time. A chat can wait for an approval or an answer.
- Side quests (chats that are not work) have their own tab and folder.
- The Running tab shows every Claude Code session and shell on the PC, with ports and a Stop button.

## Capabilities and Constraints

- Chats: parallel sessions, rename, history. Up to 10 chats stay live.
- Accounts and usage: sign-in window, account per chat, 5-hour and weekly limits, tokens per day.
  Optional automatic account switching.
- Control: model, effort, Ultracode, permission mode, web search switch, MCP servers, plugins,
  skills, commands, agents, hooks, CLAUDE.md and memory editor.
- Approvals: each edit with its diff, questions, plan approval.
- Built-in browser pane. The user can take over from Claude.
- Remote control.
- Updates itself on Windows and Linux.
- Electron with a sandboxed React renderer. No network port is open.

Cautions that the product must keep:

- Show the Anthropic terms warning before the user turns on automatic account switching.
- MCP server configs can hold tokens. Show only the command or URL.
- The memory editor opens only the CLAUDE.md files and memory files of the current folder.

## Brand Commitments

- The name is Clawdeck.
- Clawdeck is unofficial. Anthropic does not make it.
- The visual identity is open to redesign. Only the name and the functions are fixed.

## Evidence on Hand

- Screenshots of the current app: `docs/screenshots/`.
- App icon: `assets/app-icon/`, `assets/icon.svg`, `assets/icon.png`.
- Pixel-art interface icons: `assets/icons/`.
- Notes on the current visual system: `docs/DESIGN.md`.
- There are no testimonials, user numbers or benchmarks. Do not invent them.

## Product Principles

1. A chat that works or waits must stay easy to find while the user reads another chat.
2. The user can always tell which account a chat uses and how near each limit is.
3. The author's daily use decides trade-offs.
4. State the real risk before an action that can put an account at risk. (Inferred from the in-app
   warnings, not confirmed.)

## Accessibility & Inclusion

Target: WCAG 2.2 AA. No audit is done yet, so conformance is not confirmed.

The current app has focus outlines, light and dark themes, and reduced motion for status LEDs.
