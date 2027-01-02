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
  const game = () => page.evaluate(() => window.voyd.sim.state);
  const pieceCount = async (floor = 'main') => Object.keys((await game()).floors[floor].pieces).length;
  const pieceOn = async (x, y) => Object.values((await game()).floors.main.pieces).find((piece) => piece.x === x && piece.y === y);
  const tick = async () => (await game()).tick;
  // Phaser handles the mouse on its next frame.
  const frame = () => page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
  /** Moves to a tile. The offset, in tiles from the middle, reaches its edges. */
  const moveTo = async (x, y, dx = 0, dy = 0) => {
    const at = await page.evaluate((tile) => window.voyd.scene.tileOnScreen(...tile), [x + dx, y + dy]);
    const box = await page.locator('#floor canvas').boundingBox();
    await page.mouse.move(box.x + at.x, box.y + at.y);
    await frame();
  };
  const clickTile = async (x, y, button = 'left', dx = 0, dy = 0) => {
    await moveTo(x, y, dx, dy);
    await page.mouse.down({ button });
    await frame();
    await page.mouse.up({ button });
    await frame();
  };
  /** Clicks the gate once, slowly enough that every click counts. */
  const clickGate = async () => {
    await clickTile(0, 1);
    await page.waitForTimeout(220);
  };
  const drag = async (...tiles) => {
    await moveTo(...tiles[0]);
    await page.mouse.down();
    await frame();
    for (const tile of tiles.slice(1)) await moveTo(...tile);
    await page.mouse.up();
    await frame();
  };
  const run = (seconds) => page.evaluate((ticks) => window.voyd.sim.run(ticks), seconds * 20);
  const press = (name) => page.getByRole('button', { name, exact: true }).click();
  const build = (kind) => page.locator(`.build[data-kind="${kind}"]`);
  const shot = (name) => process.env.SHOTS && page.screenshot({ path: `${process.env.SHOTS}/${name}.png` });

  step = 'boot';
  await page.goto(url);
  await ready();
  check((await pieceCount()) === 4, 'a new game should start with a gate, two belts and a Vault');

  step = 'tutorial: paint a belt and click the gate';
  await page.keyboard.press('b');
  await shot('start');
  await drag([2, 1], [3, 1], [4, 1]);
  check((await pieceCount()) === 5, 'dragging from the last belt to the Vault should fill the gap');
  check((await page.locator('#quest h2').textContent()) === '1) Baby Clicks', 'the first quest should be numbered');
  for (let i = 0; i < 4; i++) await clickGate();
  await shot('belts');
  await run(4);
  check((await game()).bank.nugget === 4, 'four clicks should bank four nuggets');

  step = 'tutorial: buy an Apprentice and a Forge';
  for (let round = 0; round < 3; round++) {
    const left = round < 2 ? 4 : 3;
    for (let i = 0; i < left; i++) await clickGate();
    await run(4);
  }
  check((await page.locator('#quest h2').textContent()).startsWith('3)'), 'the first two quests should be done');
  await page.keyboard.press('Escape');
  await build('apprentice').click();
  await clickTile(0, 2);
  check((await pieceOn(0, 2))?.kind === 'apprentice', 'the Apprentice should be placed');
  check((await game()).bank.nugget === undefined, 'it should cost all 15 nuggets');
  await run(40);
  check((await game()).unlocked.includes('forge'), 'placing it should unlock the Forge');
  await page.keyboard.press('3');
  await clickTile(2, 3);
  await drag([2, 3], [2, 1]);
  check((await pieceOn(2, 1)).kind === 'forge' && (await pieceOn(2, 3)).kind === 'belt', 'dropping the Forge on a belt should swap them');
  await run(60);
  check((await game()).bank.ingot >= 5, 'ingots should reach the Vault');
  check((await page.locator('#quest h2').textContent()) === '5) Overtime', 'the last copper quest should be showing');
  await moveTo(1, 2);
  await moveTo(2, 1);
  await page.locator('#tooltip').waitFor({ state: 'visible' });
  check((await page.locator('#tooltip').textContent()).includes('Forge'), 'the Forge should have a tooltip');
  await shot('forge');

  step = 'pick up, undo, redo, refuse';
  const before = await pieceCount();
  await clickTile(2, 3, 'right');
  check((await pieceCount()) === before - 1, 'right-click should pick a piece up');
  await page.keyboard.press('Control+z');
  check((await pieceCount()) === before, 'undo should bring it back');
  await page.keyboard.press('Control+y');
  check((await pieceCount()) === before - 1, 'redo should take it away again');
  await page.evaluate(() => (window.voyd.sim.state.bank = {}));
  await build('vault').click();
  await clickTile(4, 4);
  check((await page.locator('.message').textContent()).includes('costs 10 copper ingots'), 'a refused click should say why');
  await page.keyboard.press('Escape');

  step = 'ports, turning and the pipette';
  await clickTile(2, 1, 'left', 0.4, 0);
  await shot('ports');
  await clickTile(2, 1, 'left', 0, -0.4);
  check((await pieceOn(2, 1)).memory.ports.out[0].edge === 0, 'clicking a port and then a side should move it');
  await page.getByRole('button', { name: 'Output right' }).click();
  check((await pieceOn(2, 1)).memory.ports.out[0].edge === 1, 'the Inspector should move it back');
  await moveTo(1, 1);
  await page.keyboard.press('r');
  check((await pieceOn(1, 1)).rotation === 2, 'R should turn the belt under the mouse');
  await page.keyboard.press('Control+z');
  await page.keyboard.press('q');
  await clickTile(4, 0);
  check((await pieceOn(4, 0))?.kind === 'belt', 'the pipette should copy the belt');
  await page.keyboard.press('Escape');

  step = 'pause';
  await page.keyboard.press('Space');
  const pausedAt = await tick();
  await page.waitForTimeout(200);
  check((await tick()) === pausedAt, 'the clock should stop while paused');
  await clickTile(4, 0, 'right');
  check(!(await pieceOn(4, 0)), 'editing should work while paused');

  step = 'dev menu';
  await page.keyboard.press('`');
  await press('One tick');
  check((await tick()) === pausedAt + 1, 'One tick should run one tick');
  await press('Skip 10 min');
  check((await tick()) === pausedAt + 1 + 12_000, 'Skip 10 min should run 12,000 ticks');
  check((await page.locator('#calc-result').textContent()).includes('2 × Forge'), 'the calculator should ask for two Forges');
  await shot('dev');
  await press('Add a Void Cellar');
  const tileSize = page.getByLabel('Tile size (px)').first();
  await tileSize.fill('24');
  await tileSize.press('Enter');
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.locator('#dev-menu section', { has: page.getByRole('heading', { name: 'Tweaks' }) }).getByRole('button', { name: 'Copy' }).click();
  await page.getByText('Tweaks copied').waitFor();
  check((await page.evaluate(() => navigator.clipboard.readText())) === '{"view":{"tileSize":24}}', 'Copy should put the tweaks on the clipboard');
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.locator('#dev-menu section', { has: page.getByRole('heading', { name: 'Tweaks' }) }).getByRole('button', { name: 'Export' }).click(),
  ]);
  const tweaks = JSON.parse(await readFile(await download.path(), 'utf8'));
  check(JSON.stringify(tweaks) === '{"view":{"tileSize":24}}', `unexpected tweaks: ${JSON.stringify(tweaks)}`);
  await page.locator('#dev-menu h1').click(); // leave the number box, so the next key isn't typed into it
  await page.keyboard.press('`');

  step = 'second floor';
  await page.keyboard.press('b');
  await clickTile(4, 4);
  check((await pieceCount('cellar1')) === 1, 'the new cellar should be showing and take a piece');
  await page.keyboard.press('Escape');

  step = 'the goal layout finishes the copper tier';
  await page.keyboard.press('`');
  await press('Copper: 1 ingot/s');
  await press('Load it');
  for (let i = 0; i < 4; i++) await press('Finish this quest');
  await page.keyboard.press('`');
  await run(90);
  await frame();
  check((await game()).quest.done === 5, 'the layout should finish the last quest');
  await moveTo(4, 1);
  await clickTile(3, 4);
  await shot('goal');

  step = 'save and reload';
  const factory = await page.evaluate(() => JSON.stringify(window.voyd.sim.state.floors));
  await page.reload();
  await ready();
  const loaded = await page.evaluate(() => [window.voyd.sim.state.tick, JSON.stringify(window.voyd.sim.state.floors.main.grid)]);
  check(loaded[0] >= 1_800, 'the clock should carry on from the save');
  check(loaded[1] === JSON.stringify(JSON.parse(factory).main.grid), 'the factory should load back the same');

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
  check((await pieceCount()) === 4, 'a fresh start should be a new game');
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
