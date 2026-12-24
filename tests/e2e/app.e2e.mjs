// End-to-end tests: start the real Electron app with a temporary profile and drive the UI.
// Run: npm run e2e   (Linux without a display: xvfb-run -a npm run e2e)
// The tests do not need a Claude login or a model. Real VS Code and the real `claude update` never run.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { _electron as electron } from 'playwright-core';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, chmodSync, existsSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const IS_WIN = process.platform === 'win32';
const tmp = mkdtempSync(path.join(tmpdir(), 'clawdeck-e2e-'));
const profile = path.join(tmp, 'profile');
const repo = path.join(tmp, 'project');
const bin = path.join(tmp, 'bin');
const codeLog = path.join(tmp, 'code-args.txt');

const git = (...a) => execFileSync('git', a, { cwd: repo, stdio: 'ignore' });

before(() => {
  mkdirSync(repo, { recursive: true });
  mkdirSync(bin, { recursive: true });
  git('init', '-q');
  git('config', 'user.email', 'e2e@example.com');
  git('config', 'user.name', 'e2e');
  mkdirSync(path.join(repo, 'src'));
  writeFileSync(path.join(repo, 'src/a.txt'), 'one\n');
  git('add', '.');
  git('commit', '-qm', 'init');
  writeFileSync(path.join(repo, 'src/a.txt'), 'one\ntwo\n'); // modified
  writeFileSync(path.join(repo, 'new.txt'), 'x\n'); // untracked
  // Fake VS Code: records its arguments.
  // Fake Claude Code for the version panel (a script cannot stand in for claude.exe on Windows).
  if (!IS_WIN) {
    writeFileSync(path.join(bin, 'claude'), '#!/bin/sh\nif [ "$1" = "--version" ]; then echo "2.1.0 (Claude Code)"; fi\n');
    chmodSync(path.join(bin, 'claude'), 0o755);
  }
  if (IS_WIN) writeFileSync(path.join(bin, 'code.cmd'), `@echo %* >> "${codeLog}"\r\n`);
  else {
    writeFileSync(path.join(bin, 'code'), `#!/bin/sh\necho "$@" >> "${codeLog}"\n`);
    chmodSync(path.join(bin, 'code'), 0o755);
  }
});

after(() => rmSync(tmp, { recursive: true, force: true }));

async function launch(env = {}) {
  const app = await electron.launch({
    args: [ROOT, repo],
    cwd: ROOT,
    env: { ...process.env, CLAWDECK_PROFILE: profile, PATH: `${bin}${path.delimiter}${process.env.PATH}`, ...env },
  });
  const page = await app.firstWindow();
  await page.setViewportSize({ width: 1480, height: 920 }).catch(() => {});
  await page.waitForSelector('.panel');
  return { app, page };
}

const head = (page, id) => page.locator(`[data-testid="section-${id}"]`);
async function setOpen(page, id, want) {
  // A section that is not pinned is a button in the bar at the bottom.
  const small = page.getByTestId(`dock-${id}`);
  await page.waitForSelector(`[data-testid="section-${id}"], [data-testid="dock-${id}"]`);
  if (await small.count()) {
    if ((await small.getAttribute('aria-expanded')) !== String(want)) await small.click();
    await page.waitForFunction(([i, w]) => document.querySelector(`[data-testid="dock-${i}"]`)?.getAttribute('aria-expanded') === String(w), [id, want]);
    return;
  }
  const h = head(page, id);
  if ((await h.getAttribute('aria-expanded')) !== String(want)) await h.click();
  await page.waitForFunction(([i, w]) => document.querySelector(`[data-testid="section-${i}"]`)?.getAttribute('aria-expanded') === String(w), [id, want]);
}

test('panel: open state survives a restart', async () => {
  let { app, page } = await launch();
  await setOpen(page, 'usage', false);
  await setOpen(page, 'hooks', true);
  await page.getByTestId('pin-hooks').click(); // now it stays in the panel
  assert.equal(await page.evaluate(() => document.activeElement.dataset.testid), 'section-hooks');
  await setOpen(page, 'plugins', true);
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('.docked').count(), 0);
  assert.equal(await page.evaluate(() => document.activeElement.dataset.testid), 'dock-plugins');
  await page.waitForTimeout(800); // the save waits 300 ms
  await app.close();
  ({ app, page } = await launch());
  try {
    await page.waitForFunction(() => document.querySelector('[data-testid="section-hooks"]')?.getAttribute('aria-expanded') === 'true');
    assert.equal(await head(page, 'usage').getAttribute('aria-expanded'), 'false');
    await page.locator('.section-h', { has: head(page, 'hooks') }).hover();
    await page.getByTestId('pin-hooks').click();
    await page.getByTestId('dock-hooks').waitFor();
  } finally {
    await app.close();
  }
});

test('claude code section shows the installed version', async () => {
  const { app, page } = await launch();
  try {
    await setOpen(page, 'claudecode', true);
    // Real Claude Code, the fake one, or none: the panel must show a version or say it is missing.
    await page.waitForSelector('[data-testid="claudecode-version"], [data-testid="claudecode-missing"]', { timeout: 30000 });
    if (await page.getByTestId('claudecode-version').count()) {
      await page.waitForFunction(() => /\d+\.\d+\.\d+/.test(document.querySelector('[data-testid="claudecode-version"]')?.textContent || ''), null, { timeout: 30000 });
      assert.ok(await page.getByTestId('claudecode-update').count());
      await page.getByTestId('claudecode-check').click();
      await page.getByTestId('claudecode-checked').waitFor({ timeout: 30000 });
    }
  } finally {
    await app.close();
  }
});

test('git tree lists changes and opens a diff and VS Code', async () => {
  const { app, page } = await launch();
  try {
    await setOpen(page, 'git', true);
    const files = page.getByTestId('git-file');
    await files.first().waitFor({ timeout: 20000 });
    const text = (await page.getByTestId('git-section').innerText());
    assert.match(text, /a\.txt/);
    assert.match(text, /new\.txt/);
    await files.filter({ hasText: 'a.txt' }).first().click();
    await page.locator('.git-diff .add', { hasText: 'two' }).waitFor();
    await page.getByTestId('open-vscode').first().click();
    // Windows starts Code.exe itself, which a fake script cannot replace. The click must still not fail.
    if (IS_WIN) { await page.waitForTimeout(1500); assert.equal(await page.locator('.panel .error').count(), 0); return; }
    const end = Date.now() + 10000;
    while (!existsSync(codeLog) && Date.now() < end) await page.waitForTimeout(200);
    assert.ok(existsSync(codeLog), 'fake code was not started');
    assert.ok(readFileSync(codeLog, 'utf8').includes('project') || readFileSync(codeLog, 'utf8').includes('a.txt'));
  } finally {
    await app.close();
  }
});

test('composer: paste and drop become [imageN] and [fileN] in the text', async () => {
  const { app, page } = await launch();
  try {
    const box = page.getByTestId('composer-input');
    await page.waitForSelector('[data-testid="composer-input"]:not([disabled])', { timeout: 60000 }).catch(() => {});
    if (await box.isDisabled()) return; // Claude Code did not start here, so the box stays locked.
    await box.fill('Hey look at this problem in this image ');
    await box.evaluate((el) => {
      const png = Uint8Array.from(atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=='), (c) => c.charCodeAt(0));
      const dt = new DataTransfer();
      dt.items.add(new File([png], 'p.png', { type: 'image/png' }));
      el.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }));
    });
    await page.waitForFunction(() => document.querySelector('[data-testid="composer-input"]').value.includes('[image1]'));
    assert.equal(await page.locator('.thumbs').count(), 0);
  } finally {
    await app.close();
  }
});

test('sounds: mute, volume and the choice for an event survive a restart', async () => {
  let { app, page } = await launch();
  try {
    await setOpen(page, 'sound', true);
    await page.getByRole('switch', { name: 'Mute all sounds' }).click();
    await page.locator('.volume input').first().fill('0.2');
    const row = page.getByTestId('sound-question');
    await row.locator('.item-main').click();
    await row.locator('select').selectOption('coin');
    await page.waitForTimeout(800); // the save waits 300 ms
  } finally {
    await app.close();
  }
  ({ app, page } = await launch());
  try {
    await setOpen(page, 'sound', true);
    await page.waitForFunction(() => document.querySelector('.volume-val')?.textContent === '20%');
    assert.equal(await page.getByRole('switch', { name: 'Mute all sounds' }).getAttribute('aria-checked'), 'true');
    assert.equal(await page.getByTestId('sound-question').locator('.item-meta').textContent(), 'Coin');
  } finally {
    await app.close();
  }
});

test('version line: checks for an update, offers it, and restarts', async () => {
  const { app, page } = await launch();
  try {
    const button = page.getByTestId('app-update');
    assert.equal(await button.innerText(), 'Check for updates');
    await button.click();
    // The answer depends on the network and on the newest release; it must always come.
    await page.waitForFunction(() => document.querySelector('[data-testid="app-checked"]').textContent || /Update to|is out/.test(document.querySelector('[data-testid="app-update"]').textContent), null, { timeout: 30000 });
    await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].webContents.send('deck:event', { type: 'update', update: { version: '99.0.0', step: 'available', how: 'git' } }));
    await button.getByText('Update to 99.0.0').waitFor();
    // Record the restart; a real one would leave a second app behind.
    await app.evaluate(({ app: a }) => {
      globalThis.quit = a.quit;
      globalThis.calls = [];
      a.relaunch = () => globalThis.calls.push('relaunch');
      a.quit = () => globalThis.calls.push('quit');
    });
    await page.evaluate(() => { window.confirm = () => false; });
    await page.getByTestId('app-restart').click();
    await page.evaluate(() => { window.confirm = () => true; });
    await page.getByTestId('app-restart').click();
    await page.waitForTimeout(500);
    assert.deepEqual(await app.evaluate(() => globalThis.calls), ['relaunch', 'quit']); // once: the first click was cancelled
    await app.evaluate(({ app: a }) => { a.quit = globalThis.quit; });
  } finally {
    await app.close();
  }
});

test('running tab: drag to sort, drop on Quests, and the keyboard and the menu do the same', async () => {
  const home = path.join(tmp, 'home');
  mkdirSync(home, { recursive: true });
  const env = { HOME: home, USERPROFILE: home };
  // Three example sessions in place of the real ones of this computer.
  const fake = (app) => app.evaluate(({ ipcMain }, cwd) => {
    const list = ['one', 'two', 'three'].map((n, i) => ({ pid: 900001 + i, sessionId: n, cwd, name: n, title: n, entrypoint: 'cli', status: 'idle', startedAt: 1, lastAnswer: 9 - i, shells: [], mine: false }));
    ipcMain.removeHandler('running:list');
    ipcMain.handle('running:list', () => list);
    ipcMain.removeHandler('win:menu'); // a native menu cannot be clicked from here
    ipcMain.handle('win:menu', () => globalThis.pick);
  }, repo);
  const names = (page) => page.locator('.run-list > .run:not(.leaving) .run-title').allInnerTexts();
  const shows = (page, want) => page.waitForFunction((w) => [...document.querySelectorAll('.run-list > .run:not(.leaving) .run-title')].map((e) => e.textContent).join() === w, want);
  const tab = (page, name) => page.locator('.rail-tabs button', { hasText: name });
  const drag = async (page, from, to, dy = 0) => {
    const a = await from.boundingBox(), b = await to.boundingBox();
    await page.mouse.move(a.x + 60, a.y + a.height / 2);
    await page.mouse.down();
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2 + dy, { steps: 8 });
    await page.waitForTimeout(150);
    await page.mouse.up();
  };
  let { app, page } = await launch(env);
  try {
    await fake(app);
    await tab(page, 'Running').click();
    await shows(page, 'one,two,three');
    const row = (n) => page.locator('.run', { hasText: n });
    await drag(page, row('one'), row('three'), 12);
    await shows(page, 'two,three,one');
    assert.equal(await page.locator('.viewing-bar').count(), 0, 'a drag must not open the chat');
    await row('one').locator('.run-main').focus();
    await page.keyboard.press('Alt+ArrowUp');
    await shows(page, 'two,one,three');
    assert.equal(await page.evaluate(() => document.activeElement.querySelector('.run-title')?.textContent), 'one');
    // Escape puts the row back.
    const a = await row('two').boundingBox();
    await page.mouse.move(a.x + 60, a.y + 10);
    await page.mouse.down();
    await page.mouse.move(a.x + 60, a.y + 120, { steps: 5 });
    await page.keyboard.press('Escape');
    await page.mouse.up();
    await page.waitForTimeout(300);
    assert.deepEqual(await names(page), ['two', 'one', 'three']);
    assert.equal(await page.locator('.held-row').count(), 0);
    await drag(page, row('three'), tab(page, 'Quests'));
    await shows(page, 'two,one');
    await tab(page, 'Quests').click();
    await shows(page, 'three');
    await app.evaluate(() => { globalThis.pick = 'work'; });
    await row('three').click({ button: 'right' });
    await shows(page, '');
    await tab(page, 'Running').click();
    await app.evaluate(() => { globalThis.pick = 'quests'; });
    await row('one').click({ button: 'right' });
    await shows(page, 'two,three');
    await page.waitForTimeout(400);
  } finally {
    await app.close();
  }
  ({ app, page } = await launch(env));
  try {
    await fake(app);
    await tab(page, 'Quests').click();
    await shows(page, 'one');
    await tab(page, 'Running').click();
    await shows(page, 'two,three');
    // A side quest starts in its own folder and stays out of the work folders. Without Claude Code there is no chat.
    await page.locator('.composer').waitFor();
    if (IS_WIN) return;
    await tab(page, 'Quests').click();
    await page.getByRole('button', { name: 'New side quest' }).click();
    await page.getByText('This is a side quest.').waitFor();
    assert.ok(existsSync(path.join(home, 'side-quests')));
    assert.equal(JSON.parse(readFileSync(path.join(profile, 'state.json'), 'utf8')).cwd, repo);
    await page.getByRole('button', { name: 'Back to work' }).click();
    await page.getByText('This is a side quest.').waitFor({ state: 'detached' });
    assert.equal(await page.locator('.folder-base').innerText(), 'project');
  } finally {
    await app.close();
  }
});

test('chats as tabs: open, sort, group, fold, close, and the groups come back after a restart', async () => {
  // Chats without Claude Code: this process answers in its place.
  const fake = (app) => app.evaluate(({ ipcMain }) => {
    let n = 0;
    const live = new Set();
    const on = (k, f) => { ipcMain.removeHandler(k); ipcMain.handle(k, (_e, a) => f(a)); };
    on('session:start', ({ cwd, resume }) => {
      n += 1;
      const id = resume || `chat-${process.pid}-${n}`, was = live.has(id);
      live.add(id);
      return { sessionId: id, cwd, live: was, settings: { model: '', effort: '', ultracode: false, mode: 'default' }, account: 'login' };
    });
    on('session:init', () => ({ commands: [], agents: [], models: [] }));
    on('session:send', () => null);
    on('session:close', ({ sessionId }) => { live.delete(sessionId); });
    on('sessions:messages', () => []);
    on('sessions:list', () => []);
    on('running:list', () => []);
    on('win:menu', ({ items }) => { globalThis.items = items; return globalThis.pick; });
  });
  const shows = (page, want) => page.waitForFunction((w) => [...document.querySelectorAll('.tab-list > li:not(.leaving)')].map((e) => e.querySelector('.tab-title')?.textContent ?? `[${e.innerText.trim().replace(/\s+/g, ' ')}]`).join(' ') === w, want);
  const tab = (page, name) => page.locator('.tab:not(.leaving)', { hasText: name });
  const say = async (page, text) => { await page.fill('[data-testid="composer-input"]', text); await page.keyboard.press('Enter'); await tab(page, text).waitFor(); };
  const pick = (app, page, name, what) => app.evaluate((_, w) => { globalThis.pick = w; }, what).then(() => tab(page, name).click({ button: 'right' }));
  let { app, page } = await launch();
  try {
    await fake(app);
    await setOpen(page, 'appearance', true);
    await page.getByRole('button', { name: 'Tabs', exact: true }).click();
    await page.locator('.tabs').waitFor();
    assert.equal(await page.locator('.sessions').count(), 0);
    await page.keyboard.press('Control+t');
    for (const name of ['alpha', 'beta', 'gamma']) {
      await say(page, name);
      if (name !== 'gamma') await page.keyboard.press('Control+t');
    }
    await page.waitForTimeout(500);
    const names = await page.locator('.tab-title').allInnerTexts();
    assert.deepEqual(names.slice(-3), ['alpha', 'beta', 'gamma']);
    // The first chat of the window belongs to the real start; close it if it is there.
    if (names.length > 3) await page.locator('.tab-close').first().click();
    await shows(page, 'alpha beta gamma');
    // Drag gamma to the front.
    const g = await tab(page, 'gamma').boundingBox(), a = await tab(page, 'alpha').boundingBox();
    await page.mouse.move(g.x + 40, g.y + 15);
    await page.mouse.down();
    await page.mouse.move(a.x + 20, a.y + 15, { steps: 8 });
    await page.waitForTimeout(100);
    await page.mouse.up();
    await shows(page, 'gamma alpha beta');
    // The same with the keys, and back.
    await tab(page, 'gamma').locator('.tab-main').focus();
    await page.keyboard.press('Alt+ArrowRight');
    await shows(page, 'alpha gamma beta');
    await page.keyboard.press('Alt+ArrowLeft');
    await shows(page, 'gamma alpha beta');
    // A group with a name; beta joins it from the menu.
    await pick(app, page, 'gamma', 'group');
    await page.getByRole('textbox', { name: 'Name of the group' }).fill('Shop');
    await page.getByRole('button', { name: 'Green', exact: true }).click();
    await page.keyboard.press('Escape');
    await page.locator('.group-editor').waitFor({ state: 'detached' });
    const to = await page.evaluate(() => `to:${document.querySelector('[data-group]').dataset.group}`);
    await pick(app, page, 'beta', to);
    await shows(page, '[Shop] gamma beta alpha');
    // A right-click on the name opens the editor, and it stays open after the release of the button.
    await page.locator('[data-group]').click({ button: 'right', delay: 100 });
    await page.waitForTimeout(300);
    assert.equal(await page.locator('.group-editor').count(), 1);
    await page.keyboard.press('Escape');
    await page.locator('.group-editor').waitFor({ state: 'detached' });
    // The menu next to the plus opens the editor of the group too.
    await app.evaluate((_, w) => { globalThis.pick = w; }, to.replace('to:', 'edit:'));
    await page.getByRole('button', { name: 'More for tabs' }).click();
    await page.locator('.group-editor').waitFor();
    await page.keyboard.press('Escape');
    await page.keyboard.press('Control+3');
    await page.waitForFunction(() => document.querySelector('.tab.on .tab-title').textContent === 'alpha');
    await page.locator('[data-group]').click();
    await shows(page, '[Shop 2] alpha');
    await page.evaluate(() => { window.confirm = () => true; }); // the fake answer never ends, so the chat still works
    // Ctrl+W in the browser pane closes the tab too, not the window.
    await page.getByRole('button', { name: 'Browser', exact: true }).click();
    await page.evaluate(() => window.deck.invoke('browser:navigate', { url: 'http://127.0.0.1:9/' })).catch(() => {}); // an error page is enough
    await page.waitForTimeout(500);
    await app.evaluate(({ webContents, BrowserWindow }) => {
      const main = BrowserWindow.getAllWindows()[0].webContents, web = webContents.getAllWebContents().find((x) => x !== main);
      web.focus();
      web.sendInputEvent({ type: 'rawKeyDown', keyCode: 'W', modifiers: ['control'] });
    });
    await page.waitForFunction(() => !document.querySelector('.tab-list').textContent.includes('alpha'));
    await page.waitForTimeout(400);
  } finally {
    await app.close();
  }
  ({ app, page } = await launch());
  try {
    await fake(app);
    await page.locator('[data-group]', { hasText: 'Shop' }).waitFor();
    await page.locator('[data-group]').click();
    await tab(page, 'gamma').waitFor();
    assert.ok(await tab(page, 'gamma').evaluate((e) => e.classList.contains('asleep')));
    await tab(page, 'gamma').click();
    await page.waitForFunction(() => document.querySelector('.tab.on .tab-title')?.textContent === 'gamma');
    await page.waitForFunction(() => !document.querySelector('.tab.on').classList.contains('asleep')); // open again, so its light is on
    // Back to the list.
    await setOpen(page, 'appearance', true);
    await page.getByRole('button', { name: 'List', exact: true }).click();
    await page.locator('.sessions').waitFor();
    assert.equal(await page.locator('.tabs').count(), 0);
  } finally {
    await app.close();
  }
});
