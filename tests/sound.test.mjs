import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, existsSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { choiceOf, DEFAULTS, EVENTS, mayPlay, soundFor } from '../src/sound.js';
import { ANY_SONG, evenGain, SAMPLES, SONGS } from '../src/samples.js';
import { addSound, cleanSound, listSounds, pluginFlags, readSound, removeSound, soundPath, soundPlugin } from '../electron/sounds.mjs';

const sdk = (msg) => soundFor({ type: 'sdk', msg });
const tmp = () => mkdtempSync(path.join(tmpdir(), 'clawdeck-sound-'));

test('each event has its own key and a sample that exists', () => {
  assert.equal(new Set(EVENTS.map((e) => e.key)).size, EVENTS.length);
  for (const e of EVENTS) assert.ok(e.sound === ANY_SONG || SAMPLES[e.sound], e.key);
  assert.deepEqual(EVENTS.filter((e) => e.on).map((e) => e.key), ['sent', 'done', 'question', 'approval', 'plan', 'error', 'limit']);
  assert.equal(soundFor({ type: 'sent' }), 'sent');
});

test('the songs are short and in the range that small speakers play', () => {
  assert.ok(SONGS.length >= 10 && !SAMPLES[ANY_SONG]);
  for (const id of SONGS) {
    const { notes } = SAMPLES[id], end = Math.max(...notes.map((x) => x.t + x.d));
    assert.ok(end > 0.7 && end < 1.7, `${id}: ${end}`);
    for (const x of notes) assert.ok(x.f > 250 && x.f < 1600, `${id}: ${x.f}`);
  }
});

test('a turn that ends: finished, error, and the Stop of the user', () => {
  assert.equal(sdk({ type: 'result', is_error: false }), 'done');
  assert.equal(sdk({ type: 'result', is_error: true, terminal_reason: 'api_error' }), 'error');
  assert.equal(sdk({ type: 'result', is_error: true, terminal_reason: 'aborted_streaming' }), 'interrupt');
  assert.equal(sdk({ type: 'result', is_error: true, terminal_reason: 'aborted_tools' }), 'interrupt');
  assert.equal(sdk({ type: 'assistant', error: 'rate_limit', message: { content: [] } }), 'limit');
});

test('a question, a plan and an approval have different sounds', () => {
  assert.equal(soundFor({ type: 'permission', toolName: 'AskUserQuestion' }), 'question');
  assert.equal(soundFor({ type: 'permission', toolName: 'ExitPlanMode' }), 'plan');
  assert.equal(soundFor({ type: 'permission', toolName: 'Bash' }), 'approval');
});

test('tools, hooks and other events', () => {
  const use = (name, extra) => sdk({ type: 'assistant', message: { content: [{ type: 'tool_use', name }] }, ...extra });
  const res = (is_error) => sdk({ type: 'user', message: { content: [{ type: 'tool_result', is_error }] } });
  assert.equal(use('Bash'), 'toolStart');
  assert.equal(use('Bash', { parent_tool_use_id: 'a' }), null);
  assert.equal(use('AskUserQuestion'), null);
  assert.equal(res(false), 'toolDone');
  assert.equal(res(true), 'toolError');
  assert.equal(sdk({ type: 'user', message: { content: 'Hi' } }), null);
  assert.equal(sdk({ type: 'assistant', message: { content: [{ type: 'text', text: 'Hi' }] } }), null);
  assert.equal(soundFor({ type: 'running', running: true }), 'start');
  assert.equal(soundFor({ type: 'running', running: false }), null);
  assert.equal(soundFor({ type: 'hook', event: 'SubagentStop' }), 'agentDone');
  assert.equal(soundFor({ type: 'hook', event: 'BackgroundTask' }), 'background');
  assert.equal(sdk({ type: 'system', subtype: 'task_notification' }), null);
  assert.equal(soundFor({ type: 'hook', event: 'Unknown' }), null);
  assert.equal(soundFor({ type: 'settings' }), null);
});

test('a small sound never hides a main one, and one stop makes one sound', () => {
  assert.equal(mayPlay('done', 1000, null, false), true);
  assert.equal(mayPlay('toolDone', 1100, { key: 'done', at: 1000 }, true), false);
  assert.equal(mayPlay('toolDone', 3000, { key: 'done', at: 1000 }, false), true);
  assert.equal(mayPlay('question', 1100, { key: 'toolStart', at: 1000 }, true), true);
  assert.equal(mayPlay('done', 1500, { key: 'done', at: 1000 }, false), false);
  assert.equal(mayPlay('error', 1100, { key: 'limit', at: 1000 }, true), false);
});

test('a saved choice wins, and bad saved values become safe', () => {
  assert.equal(choiceOf(DEFAULTS, 'done').sound, 'chime');
  assert.equal(choiceOf({ events: { done: { on: false, sound: 'bell', volume: 1 } } }, 'done').sound, 'bell');
  assert.deepEqual(cleanSound(null), { muted: false, volume: 0.5, quiet: true, events: {} });
  assert.deepEqual(
    cleanSound({ muted: true, volume: 7, quiet: false, junk: 1, events: { done: { on: 1, sound: 'bell', volume: -2 }, '../x': { on: true } } }),
    { muted: true, volume: 1, quiet: false, events: { done: { on: false, sound: 'bell', volume: 0 } } },
  );
});

test('evenGain brings quiet and loud sounds to one level and never clips', () => {
  const tone = (level, n = 44100) => Float32Array.from({ length: n }, (_, i) => level * Math.sin(i / 10));
  const loud = (d, g) => { let s = 0; for (const v of d) s += (v * g) ** 2; return Math.sqrt(s / d.length); };
  const a = tone(0.9), b = tone(0.02);
  assert.ok(Math.abs(loud(a, evenGain([a], 44100)) - loud(b, evenGain([b], 44100))) < 0.01);
  const click = new Float32Array(4410); click[5] = 0.5;
  assert.ok(evenGain([click], 44100) * 0.5 <= 0.951);
  assert.equal(evenGain([new Float32Array(100)], 44100), 0);
});

test('own files: add, name twice, read, remove, and refuse the wrong ones', async () => {
  const dir = tmp(), own = path.join(dir, 'sounds'), src = path.join(dir, 'Ding.MP3');
  writeFileSync(src, 'x');
  assert.equal(await addSound(src, own), 'own:Ding.MP3');
  assert.equal(await addSound(src, own), 'own:Ding 2.MP3');
  assert.deepEqual((await listSounds(own, null)).own, ['own:Ding 2.MP3', 'own:Ding.MP3']);
  assert.equal(String(await readSound('own:Ding.MP3', own, null)), 'x');
  await removeSound('own:Ding.MP3', own);
  assert.equal(existsSync(path.join(own, 'Ding.MP3')), false);
  assert.equal(existsSync(src), true);
  await assert.rejects(readSound('own:Ding.MP3', own, null));
  writeFileSync(path.join(dir, 'a.txt'), 'x');
  await assert.rejects(addSound(path.join(dir, 'a.txt'), own), /Pick a sound file/);
  writeFileSync(path.join(dir, 'big.wav'), Buffer.alloc((5 << 20) + 1));
  await assert.rejects(addSound(path.join(dir, 'big.wav'), own), /5 MB/);
  rmSync(dir, { recursive: true });
});

test('an id cannot leave its folder', () => {
  const plugin = { id: 'game-sounds@x', root: path.resolve('/p/sounds') };
  assert.equal(soundPath('pack:mario/error/a.mp3', '/own', plugin), path.join(plugin.root, 'mario', 'error', 'a.mp3'));
  for (const id of ['own:../state.mp3', 'own:a/b.mp3', 'own:..\\b.mp3', 'own:C:x.mp3', 'pack:../../a.mp3', 'pack:a/../b.mp3', 'pack:a/b.mp3', 'pack:a/b/c.txt', 'own:state.json', '/etc/a.mp3', 'a.mp3', '', null]) {
    assert.throws(() => soundPath(id, '/own', plugin), undefined, String(id));
  }
  assert.throws(() => soundPath('pack:a/b/c.mp3', '/own', null), /not installed/);
});

test('the game-sounds plugin: its packs, and flags that keep it quiet or as the user has it', async () => {
  const dir = tmp(), root = path.join(dir, 'gs');
  assert.equal(await soundPlugin(dir), null);
  assert.equal(await pluginFlags(true, dir), null);
  mkdirSync(path.join(root, 'sounds/mario/error'), { recursive: true });
  writeFileSync(path.join(root, 'sounds/mario/error/oh-no.mp3'), 'x');
  writeFileSync(path.join(root, 'sounds/mario/error/.DS_Store'), 'x');
  mkdirSync(path.join(dir, 'plugins'));
  writeFileSync(path.join(dir, 'plugins/installed_plugins.json'), JSON.stringify({ plugins: { 'game-sounds@x': [{ installPath: root }] } }));
  const plugin = await soundPlugin(dir);
  assert.deepEqual((await listSounds(path.join(dir, 'none'), plugin)).packs, [{ name: 'mario', files: ['pack:mario/error/oh-no.mp3'] }]);
  const flag = async (quiet) => (await pluginFlags(quiet, dir)).enabledPlugins['game-sounds@x'];
  assert.equal(await flag(false), false); // the user has it off
  writeFileSync(path.join(dir, 'settings.json'), JSON.stringify({ enabledPlugins: { 'game-sounds@x': true } }));
  assert.equal(await flag(false), true);
  assert.equal(await flag(true), false);
  rmSync(dir, { recursive: true });
});
