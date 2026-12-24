#!/usr/bin/env python3
"""Draw the robot pictures of the README from src/assets/pet.png: banner.gif, banner.png and robot.gif.
Run it again after a change to the robot. It needs Python with Pillow, and Node."""
import json, subprocess
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'docs/screenshots'
PET = json.loads(subprocess.check_output(['node', '--input-type=module', '-e',
    "import { FRAMES, POSES } from './src/pet.js'; console.log(JSON.stringify({ FRAMES, POSES }))"], cwd=ROOT))
FRAMES, POSES = PET['FRAMES'], PET['POSES']
SHEET = Image.open(ROOT / 'src/assets/pet.png').convert('RGBA')
BG, PANEL, INK, AMBER, OFF = (0, 50, 56), (5, 75, 82), (215, 232, 235), (255, 181, 46), (17, 84, 91)


def robot(frame):
    i = FRAMES.index(frame)
    return SHEET.crop((i * 20, 0, i * 20 + 20, 20))


def save(ims, ms, path, loop):
    # One palette with every robot color, so that no color changes between the frames.
    pal = Image.new('RGB', (1280, 420), BG)
    pal.paste(SHEET, (0, 0), SHEET)
    pal.paste(ims[len(ims) // 2].crop((0, 0, 1280, 400)), (0, 20))
    pal = pal.quantize(128, method=Image.Quantize.FASTOCTREE)
    g = [im.quantize(palette=pal, dither=0) for im in ims]
    g[0].save(path, save_all=True, append_images=g[1:], duration=ms, optimize=True, disposal=1, **({'loop': 0} if loop else {}))
    print(path.name, len(g), 'frames', sum(ms), 'ms', path.stat().st_size // 1024, 'KB')


def film(lines, total, draw):
    """lines: per robot a list of (start ms, frame). Draws a picture for each moment that something changes."""
    times = sorted({t // 20 * 20 for line in lines for t, _ in line if t < total})
    at = lambda line, t: [f for s, f in line if s // 20 * 20 <= t][-1]
    return [draw([at(line, t) for line in lines], t) for t in times], [b - a for a, b in zip(times, times[1:] + [total])]


# The banner: the crew wakes up, works until the meter is full, and has a party. It plays one time.
FONT = {'C': '01110 10001 10000 10000 10000 10001 01110', 'L': '10000 10000 10000 10000 10000 10000 11111',
        'A': '01110 10001 10001 11111 10001 10001 10001', 'W': '10001 10001 10001 10101 10101 10101 01010',
        'D': '11110 10001 10001 10001 10001 10001 11110', 'E': '11111 10000 10000 11110 10000 10000 11111',
        'K': '10001 10010 10100 11000 10100 10010 10001'}
CREW = [('read', 'read1'), ('edit', 'edit2'), ('work', 'work1'), (None, 'happy'), ('search', 'search1'), ('web', 'web1'), ('agent', 'agent1')]
W, H, PX, CELLS = 200, 72, 4, 45
WAKE, WORK, PARTY, END = 900, 2100, 5000, 7000


def crew_line(i, job, rest):
    away = abs(i - 3)
    wake = WAKE + away * 90
    line = [(0, 'sleep1'), (400 + away * 60, 'sleep3'), (wake, 'wake'), (wake + 420, 'still')]
    t = WORK + away * 60
    if job is None:  # The one in the middle says hello, then watches the others.
        t = wake + 420
        for f, ms in [('crouch', 110), ('jump', 180), ('crouch', 100), *POSES['hi']['steps'], ('gazeL', 700), ('gazeR', 700), ('still', 600)]:
            line.append((t, f)); t += ms
    else:
        steps = POSES[job]['steps']
        k = 0
        while t < PARTY:
            line.append((t, steps[k % len(steps)][0])); t += steps[k % len(steps)][1]; k += 1
    t = PARTY + away * 70
    line = [x for x in line if x[0] < t]
    for f, ms in [('crouch', 110), ('jump', 170), ('party1', 200), ('party2', 220), ('party3', 220), ('party2', 220), ('happy', 400)]:
        line.append((t, f)); t += ms
    return line + [(t, rest)]


def banner(frames, t):
    im = Image.new('RGB', (W, H), BG)
    d = ImageDraw.Draw(im)
    x = (W - (8 * 18 - 3)) // 2
    for c in 'CLAWDECK':
        for r, row in enumerate(FONT[c].split()):
            for k, on in enumerate(row):
                if on == '1':
                    d.rectangle((x + k * 3, 8 + r * 3, x + k * 3 + 2, 10 + r * 3), fill=INK)
        x += 18
    d.rectangle((0, 60, W, H), fill=PANEL)
    full = CELLS if t >= PARTY else max(0, min(CELLS, int((t - WORK) / (PARTY - WORK) * CELLS)))
    for i in range(CELLS):
        d.rectangle((11 + i * 4, 64, 13 + i * 4, 67), fill=AMBER if i < full else OFF)
    for i, f in enumerate(frames):
        r = robot(f)
        im.paste(r, (12 + i * 26, 40), r)
    return im.resize((W * PX, H * PX), 0)


lines = [crew_line(i, *c) for i, c in enumerate(CREW)]
lines.append([(WORK + int((PARTY - WORK) * i / CELLS), 'still') for i in range(CELLS + 1)])  # the steps of the meter
lines[-1].insert(0, (0, 'still'))
ims, ms = film(lines, END, lambda f, t: banner(f[:7], t))
save(ims, ms, OUT / 'banner.gif', loop=False)
ims[-1].save(OUT / 'banner.png', optimize=True)

# The poses with their names. It repeats.
CELL = [('think', 'Thinking'), ('work', 'Running a command'), ('edit', 'Editing'), ('read', 'Reading'), ('search', 'Searching'), ('web', 'On the web'),
        ('write', 'Answering'), ('wait', 'Waiting for you'), ('done', 'Finished'), ('dance', 'Poked'), ('flip', 'Poked again'), ('sleep', 'Asleep')]
CW, CH, TOTAL = 132, 118, 6000  # 792 px wide: GitHub shows it at its real size
font = ImageFont.truetype(subprocess.check_output(['fc-match', '-f', '%{file}', 'JetBrains Mono,DejaVu Sans Mono']).decode(), 12)


def pose_line(pose):
    steps, once, line, t = POSES[pose]['steps'], 'for' in POSES[pose], [], 0
    if once:
        line, t = [(0, 'still')], 600
    while t < TOTAL:
        for f, ms in steps:
            line.append((t, f)); t += ms
        if once:
            line.append((t, 'still')); t += 900
    return line


def poses(frames, _):
    im = Image.new('RGB', (CW * 6, CH * 2), BG)
    d = ImageDraw.Draw(im)
    for i, f in enumerate(frames):
        x, y = i % 6 * CW, i // 6 * CH
        r = robot(f).resize((80, 80), 0)
        im.paste(r, (x + (CW - 80) // 2, y + 10), r)
        d.text((x + CW // 2, y + 102), CELL[i][1], font=font, fill=INK, anchor='mm')
    return im


save(*film([pose_line(p) for p, _ in CELL], TOTAL, poses), OUT / 'robot.gif', loop=True)
