import { readFile, readdir, copyFile, mkdir, rm, stat } from 'node:fs/promises';
import path from 'node:path';
import { CLAUDE_DIR } from './env.mjs';

// Sound files that Clawdeck can play: the user's own files, and the packs of the game-sounds plugin when it is
// installed. The page asks for a file by id ('own:ding.mp3', 'pack:mario/error/oh-no.mp3'), never by path.
const TYPES = ['mp3', 'wav', 'ogg', 'flac', 'm4a', 'opus'];
const IS_SOUND = new RegExp(`\\.(${TYPES.join('|')})$`, 'i');
const MAX_BYTES = 5 << 20;
const names = async (dir, want) => {
  const all = await readdir(dir, { withFileTypes: true }).catch(() => []);
  return all.filter((e) => !e.name.startsWith('.') && (want === 'dir' ? e.isDirectory() : e.isFile() && IS_SOUND.test(e.name)))
    .map((e) => e.name).sort((a, b) => a.localeCompare(b));
};

// The game-sounds plugin: { id, root }, or null.
export async function soundPlugin(claudeDir = CLAUDE_DIR) {
  try {
    const { plugins } = JSON.parse(await readFile(path.join(claudeDir, 'plugins/installed_plugins.json'), 'utf8'));
    const id = Object.keys(plugins).find((k) => k.startsWith('game-sounds@'));
    return id && plugins[id][0]?.installPath ? { id, root: path.join(plugins[id][0].installPath, 'sounds') } : null;
  } catch { return null; }
}

// Claude Code settings for a chat that keeps the plugin quiet, or gives it back the user's own setting.
export async function pluginFlags(quiet, claudeDir = CLAUDE_DIR) {
  const plugin = await soundPlugin(claudeDir);
  if (!plugin) return null;
  let on = false;
  try { on = JSON.parse(await readFile(path.join(claudeDir, 'settings.json'), 'utf8')).enabledPlugins?.[plugin.id] === true; } catch {}
  return { enabledPlugins: { [plugin.id]: on && !quiet } };
}

export async function listSounds(ownDir, plugin) {
  const own = (await names(ownDir)).map((n) => `own:${n}`);
  const packs = [];
  for (const pack of plugin ? await names(plugin.root, 'dir') : []) {
    const files = [];
    for (const group of await names(path.join(plugin.root, pack), 'dir')) {
      for (const n of await names(path.join(plugin.root, pack, group))) files.push(`pack:${pack}/${group}/${n}`);
    }
    if (files.length) packs.push({ name: pack, files });
  }
  return { own, packs, plugin: plugin?.id || null };
}

// The path of an id. Each part must be a plain name, so an id cannot leave its folder.
export function soundPath(id, ownDir, plugin) {
  const m = /^(own|pack):(.+)$/.exec(String(id));
  const parts = m ? m[2].split('/') : [];
  const plain = parts.every((p) => p && !p.startsWith('.') && !/[\\:\0]/.test(p));
  if (!m || !plain || !IS_SOUND.test(id) || parts.length !== (m[1] === 'own' ? 1 : 3)) throw new Error('Not a sound');
  if (m[1] === 'pack' && !plugin) throw new Error('The sound pack is not installed');
  return path.join(m[1] === 'own' ? ownDir : plugin.root, ...parts);
}

export async function readSound(id, ownDir, plugin) {
  const file = soundPath(id, ownDir, plugin);
  if ((await stat(file)).size > MAX_BYTES) throw new Error('The sound file is larger than 5 MB');
  return readFile(file);
}

// Copies a file that the user picked, so the sound stays when the original goes away.
export async function addSound(file, ownDir) {
  if (!IS_SOUND.test(file)) throw new Error(`Pick a sound file: ${TYPES.join(', ')}.`);
  if ((await stat(file)).size > MAX_BYTES) throw new Error('This file is larger than 5 MB. Pick a shorter sound.');
  await mkdir(ownDir, { recursive: true });
  const { name, ext } = path.parse(file);
  const base = name.replace(/[\\/:\0]/g, '-').replace(/^\.+/, '') || 'sound';
  const taken = new Set((await readdir(ownDir)).map((n) => n.toLowerCase()));
  let to = base + ext;
  for (let i = 2; taken.has(to.toLowerCase()); i++) to = `${base} ${i}${ext}`;
  await copyFile(file, path.join(ownDir, to));
  return `own:${to}`;
}

export async function removeSound(id, ownDir) {
  if (!String(id).startsWith('own:')) throw new Error('Not your own sound');
  await rm(soundPath(id, ownDir, null), { force: true });
}

// What state.json keeps: { muted, volume, quiet, events: { done: { on, sound, volume } } }.
export function cleanSound(s) {
  const vol = (v, d) => (Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : d);
  const events = {};
  for (const [k, e] of Object.entries(s?.events || {}).slice(0, 64)) {
    if (/^\w{1,32}$/.test(k) && e) events[k] = { on: e.on === true, sound: String(e.sound || '').slice(0, 300), volume: vol(e.volume, 1) };
  }
  return { muted: s?.muted === true, volume: vol(s?.volume, 0.5), quiet: s?.quiet !== false, events };
}

export const PICK_FILTER = [{ name: 'Sound files', extensions: TYPES }];
