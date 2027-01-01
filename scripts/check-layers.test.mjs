import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, expect, test } from 'vitest';
import { checkLayers } from './check-layers.mjs';

const made = [];
function project(files) {
  const root = mkdtempSync(join(tmpdir(), 'layers-'));
  made.push(root);
  for (const [name, code] of Object.entries(files)) {
    mkdirSync(dirname(join(root, name)), { recursive: true });
    writeFileSync(join(root, name), code);
  }
  return root;
}
afterEach(() => made.splice(0).forEach((dir) => rmSync(dir, { recursive: true })));

test('allowed imports pass', () => {
  const src = project({
    'main.ts': `import './scenes/a';`,
    'sim/a.ts': `import { x } from '../core/x'; // the document. says so\nconst s = { window: 1 };`,
    'scenes/a.ts': `import Phaser from 'phaser'; import '../ui/a';`,
  });
  expect(checkLayers(src)).toEqual([]);
});

test.each([
  ['an upward import', { 'sim/a.ts': `import { x } from '../ui/x';` }, 'imports from ui'],
  ['a multi-line import', { 'data/a.ts': `import {\n  x,\n} from '../sim/x';` }, 'imports from sim'],
  ['a dynamic import', { 'core/a.ts': `await import('../dev/x');` }, 'imports from dev'],
  ['Phaser in the sim', { 'sim/a.ts': `import Phaser from 'phaser';` }, 'imports Phaser'],
  ['the DOM in the sim', { 'sim/a.ts': `document.title = 'x';` }, '"document"'],
  ['an unknown folder', { 'stuff/a.ts': '' }, 'not a known layer'],
])('catches %s', (_name, files, message) => {
  const problems = checkLayers(project(files));
  expect(problems).toHaveLength(1);
  expect(problems[0]).toContain(message);
});
