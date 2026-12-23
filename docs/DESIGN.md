# Design notes

Concept: a hardware control deck. Panels in a color the user picks, an amber
signal light, LED status dots, segment meters, and one small lit room where a
robot does what the open chat does. The rest stays quiet.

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

The deck (`src/deck/`, `src/components/Deck.jsx`): drawn with pixelcore
(`src/vendor/pixelcore/`, MIT) in a worker, 20 frames per second. It sleeps
when nothing happens. It is decoration, so it is hidden from screen readers,
in a low window, and when WebGL2 is missing.

Type: JetBrains Mono for everything, as in an IDE. Ligatures are off, so a
command shows its exact characters.

Avoided on purpose: Claude terracotta, cream with serif, acid green,
same-shadow cards, all-caps labels, glow, badges on list items.

Status colours: green = done or connected, amber = running or waiting,
red = error, hollow = off.
