// The Appearance section lets the user pick any hue and strength, so the contrast limits of WCAG AA must hold for all.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { oklchHex } from '../src/color.js';

const css = readFileSync(new URL('../src/styles.css', import.meta.url), 'utf8');
const lightAt = css.indexOf('@media (prefers-color-scheme: light)');
const frameAt = css.indexOf('/* The frame');
const end = css.indexOf('* { box-sizing');
const tokens = (block) => Object.fromEntries([...block.matchAll(/--([\w-]+): (#[0-9a-f]{6}|oklch\([^;]+\));/g)].map((m) => [m[1], m[2]]));
const dark = tokens(css.slice(0, lightAt));
const light = { ...dark, ...tokens(css.slice(lightAt, frameAt)) };
const frame = tokens(css.slice(frameAt, end));
const syntax = (indent) => [...css.matchAll(new RegExp(`^${indent}\\.hljs.*color: (#[0-9a-f]{6})`, 'gm'))].map((m) => m[1]);

function hex(value, hue, tint) {
  if (value.startsWith('#')) return value;
  const m = value.match(/^oklch\(([\d.]+) calc\(([\d.]+) \* var\(--tint\)\) var\(--hue\)\)$/);
  assert.ok(m, `cannot read the color ${value}`);
  return oklchHex(Number(m[1]), Number(m[2]) * tint, hue);
}
function luminance(h) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrast(a, b) {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

const LIMITS = { ink: 4.5, 'ink-2': 4.5, 'ink-3': 4.5, 'amber-text': 4.5, 'red-text': 4.5, green: 3, 'amber-mark': 3, field: 3, focus: 3 };
const THEMES = {
  dark: [dark, ['bg', 'panel', 'raised', 'code-bg'], syntax('')],
  light: [light, ['bg', 'panel', 'raised', 'code-bg'], syntax('  ')],
  frame: [{ ...dark, ...frame }, ['bg', 'rail', 'panel', 'raised'], []],
};

for (const [name, [set, surfaces, code]] of Object.entries(THEMES)) {
  test(`${name}: text and marks keep their contrast for every color`, () => {
    const low = new Map();
    const check = (key, a, b, limit, at) => {
      const c = contrast(a, b);
      if (c < limit && c < (low.get(key)?.c ?? 99)) low.set(key, { c, at });
    };
    for (let hue = 0; hue < 360; hue += 5) for (const tint of [0, 0.5, 1, 1.25, 1.5]) {
      const at = `hue ${hue}, tint ${tint}`;
      for (const s of surfaces) {
        const back = hex(set[s], hue, tint);
        for (const [k, limit] of Object.entries(LIMITS)) check(`${k} on ${s}`, hex(set[k], hue, tint), back, limit, at);
      }
      for (const c of code) check(`code ${c}`, c, hex(set['code-bg'], hue, tint), 4.5, at);
      check('on-amber on amber', hex(set['on-amber'], hue, tint), set.amber, 4.5, at);
    }
    assert.deepEqual([...low].map(([k, v]) => `${k}: ${v.c.toFixed(2)} at ${v.at}`), []);
  });
}

test('the code colors are found in both themes', () => {
  assert.equal(syntax('').length, 5);
  assert.equal(syntax('  ').length, 5);
});

test('oklchHex agrees with known sRGB colors', () => {
  assert.equal(oklchHex(1, 0, 0), '#ffffff');
  assert.equal(oklchHex(0, 0, 0), '#000000');
  assert.equal(oklchHex(0.62796, 0.25768, 29.234), '#ff0000');
});
