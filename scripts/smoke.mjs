// Plays the built game in a real browser and fails on any page error or console.error.
// Run it with `npm run smoke`, which builds first.
import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright';
import { preview } from 'vite';

const SAVE_KEY = 'voyd-factori.save';
const server = await preview({ preview: { port: 4179, strictPort: false }, logLevel: 'warn' });
const url = server.resolvedUrls.local[0];
const browser = await chromium.launch();
const errors = [];
let step = 'start';

function check(condition, message) {
  if (!condition) throw new Error(message);
}

try {
  const page = await browser.newPage({ viewport: { width: 1100, height: 700 } });
  page.on('pageerror', (error) => errors.push(`page error: ${error.message}`));
  page.on('console', (message) => message.type() === 'error' && errors.push(`console.error: ${message.text()}`));

  const ready = () => page.waitForFunction(() => window.voyd?.scene.sys?.isActive());
  const pieceCount = (floor = 'main') => page.evaluate((id) => Object.keys(window.voyd.sim.state.floors[id].pieces).length, floor);
  const tick = () => page.evaluate(() => window.voyd.sim.state.tick);
  const clickTile = async (x, y, button = 'left') => {
    const at = await page.evaluate(([tx, ty]) => window.voyd.scene.tileOnScreen(tx, ty), [x, y]);
    const box = await page.locator('#floor canvas').boundingBox();
    await page.mouse.click(box.x + at.x, box.y + at.y, { button });
    // Phaser handles clicks on its next frame.
    await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
  };
  const press = (name) => page.getByRole('button', { name, exact: true }).click();

  step = 'boot';
  await page.goto(url);
  await ready();

  step = 'place, refuse, pick up, undo, redo';
  await clickTile(0, 0);
  await clickTile(3, 2);
  check((await pieceCount()) === 2, 'two clicks should place two pieces');
  await clickTile(0, 0);
  check((await page.locator('.message').textContent()).includes('already there'), 'a refused click should say why');
  await clickTile(0, 0, 'right');
  check((await pieceCount()) === 1, 'right-click should pick a piece up');
  await page.keyboard.press('Control+z');
  check((await pieceCount()) === 2, 'undo should bring it back');
  await page.keyboard.press('Control+y');
  check((await pieceCount()) === 1, 'redo should take it away again');

  step = 'pause';
  await page.keyboard.press('Space');
  const pausedAt = await tick();
  await page.waitForTimeout(200);
  check((await tick()) === pausedAt, 'the clock should stop while paused');
  await clickTile(1, 1);
  check((await pieceCount()) === 2, 'building should work while paused');

  step = 'dev menu';
  await page.keyboard.press('`');
  await press('One tick');
  check((await tick()) === pausedAt + 1, 'One tick should run one tick');
  await press('Skip 10 min');
  check((await tick()) === pausedAt + 1 + 12_000, 'Skip 10 min should run 12,000 ticks');
  await press('Add a Void Cellar');
  const tileSize = page.getByLabel('Tile size (px)').first();
  await tileSize.fill('24');
  await tileSize.press('Enter');
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.locator('#dev-menu section', { has: page.getByRole('heading', { name: 'Tweaks' }) }).getByRole('button', { name: 'Export' }).click(),
  ]);
  const tweaks = JSON.parse(await readFile(await download.path(), 'utf8'));
  check(JSON.stringify(tweaks) === '{"view":{"tileSize":24}}', `unexpected tweaks: ${JSON.stringify(tweaks)}`);
  await page.locator('#dev-menu h1').click(); // leave the number box, so the next key isn't typed into it
  await page.keyboard.press('`');

  step = 'second floor';
  await clickTile(4, 4);
  check((await pieceCount('cellar1')) === 1, 'the new cellar should be showing and take a piece');

  step = 'save and reload';
  const before = await page.evaluate(() => JSON.stringify(window.voyd.sim.state.floors));
  await page.reload();
  await ready();
  const loaded = await page.evaluate(() => [window.voyd.sim.state.tick, JSON.stringify(window.voyd.sim.state.floors.main.grid)]);
  check(loaded[0] >= 12_000, 'the clock should carry on from the save');
  check(loaded[1] === JSON.stringify(JSON.parse(before).main.grid), 'the factory should load back the same');

  step = 'a save that cannot be used';
  // Planted as the page opens, because leaving the game saves over anything put there earlier.
  await page.goto('about:blank');
  const old = JSON.stringify({ version: 0, state: {} });
  await page.addInitScript(([key, text]) => {
    if (location.protocol.startsWith('http') && !sessionStorage.planted) {
      sessionStorage.planted = 'yes';
      localStorage.setItem(key, text);
    }
  }, [SAVE_KEY, old]);
  await page.goto(url);
  await page.getByRole('button', { name: 'Download old save' }).waitFor();
  check((await page.evaluate((key) => localStorage.getItem(key), SAVE_KEY)) === old, 'the old save must stay until you choose');
  await press('Start fresh');
  check((await pieceCount()) === 0, 'a fresh start should be empty');
  check((await page.evaluate((key) => localStorage.getItem(`${key}.backup`), SAVE_KEY)) === old, 'the backup should be kept');
  await page.reload();
  await ready();
  check((await page.locator('#save-notice').count()) === 0, 'the fresh game should load without the notice');

  step = 'finish';
  check(errors.length === 0, 'the page reported errors');
  console.log('Smoke OK');
} catch (error) {
  console.error(`Smoke failed at "${step}": ${error.message}`);
  for (const line of errors) console.error(`  ${line}`);
  process.exitCode = 1;
} finally {
  await browser.close();
  await server.close();
}
