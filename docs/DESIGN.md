# Design notes

Concept: a hardware control deck. Panels in a color the user picks, an amber
signal light, LED status dots, segment meters, and one small pixel robot in the
Send button that does what the open chat does. The rest stays quiet.

Color: the user picks a hue and a strength (`src/look.js`). Each surface and
ink in `src/styles.css` has a fixed lightness, `oklch(L calc(C * var(--tint))
var(--hue))`, so the contrast is safe for every pick. `tests/look.test.mjs`
checks WCAG AA for all hues, in both themes. Do not put a fixed hex color on a
surface. The default is turquoise, hue 205.
Status colors never follow the pick, because they carry a meaning.
The frame (top bar and session list) stays dark in both themes.

Motion: it shows a state (thinking, a command, an edit, a wait, an end) or
answers a click. `src/activity.js` gives the state, in words for the status
line and as a mode for the robot. The Animations switch and the system setting
for reduced motion both stop all of it; the robot then shows still pictures.

The robot (`src/pet.js`, `src/components/Pet.jsx`): one picture,
`src/assets/pet.png`, with 64 frames of 20 x 20 pixels. `scripts/pet.mjs` draws
it. A timer runs only when the frame changes, so the idle robot costs almost
nothing. A large one says hello in an empty chat (`src/components/Greeter.jsx`).
Both are decoration, so they are hidden from screen readers; the status line
says the same in words.

Panel: Session, Accounts and Usage stay in view, because the user looks at them
all day. Every other section is an icon in the bottom bar and opens in one
drawer. A new section goes into the bar (`src/panel/dock.js`), not into the panel.

Tab groups: nine fixed colors (`src/groups.js`) with dark text on the chip. A
group color is the user's label and never a status.

Type: JetBrains Mono for everything, as in an IDE. Ligatures are off, so a
command shows its exact characters.

Avoided on purpose: Claude terracotta, cream with serif, acid green,
same-shadow cards, all-caps labels, glow, badges on list items.

Status colours: green = done or connected, amber = running or waiting,
red = error, hollow = off.
