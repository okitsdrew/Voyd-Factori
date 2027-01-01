// Enforces the layer table in ARCHITECTURE.md §1. Change both together.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ALLOWED = {
  config: [],
  core: ['config'],
  data: ['config', 'core'],
  sim: ['config', 'core', 'data'],
  render: ['config', 'core', 'data', 'sim'],
  input: ['config', 'core', 'data', 'sim'],
  ui: ['config', 'core', 'data', 'sim'],
  dev: ['config', 'core', 'data', 'sim'],
  scenes: ['config', 'core', 'data', 'sim', 'render', 'input', 'ui', 'dev'],
  tools: ['config', 'core', 'data', 'render', 'dev'],
};

/** Layers that must run with no screen: no Phaser, no browser page. */
const HEADLESS = ['config', 'core', 'data', 'sim'];
/** The headless files that may touch the browser: one owns storage, the other file downloads and uploads. */
const BROWSER_EXCEPTIONS = ['core/save.ts', 'core/files.ts'];
const BROWSER_GLOBALS =
  /(?<![.\w$'"-])(document|window|localStorage|sessionStorage|navigator|requestAnimationFrame|HTMLElement)(?=\s*[.([\])])/;

const IMPORT = /(?:\bfrom\s*|\bimport\s*\(\s*|\bimport\s+)(['"])([^'"]+)\1/g;

function sourceFiles(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return sourceFiles(path);
    return /\.tsx?$/.test(entry.name) ? [path] : [];
  });
}

function stripComments(code) {
  return code.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '$1');
}

/** Returns a list of problems in plain words. An empty list means the layers are clean. */
export function checkLayers(src) {
  const problems = [];
  for (const entry of readdirSync(src, { withFileTypes: true })) {
    if (entry.isDirectory() && !(entry.name in ALLOWED)) {
      problems.push(`src/${entry.name}/ is not a known layer. Add it to ARCHITECTURE.md §1 and check-layers.mjs.`);
    }
    if (entry.isFile() && /\.tsx?$/.test(entry.name) && !['main.ts', 'vite-env.d.ts'].includes(entry.name)) {
      problems.push(`src/${entry.name} sits outside every layer. Only main.ts may.`);
    }
  }

  for (const file of sourceFiles(src)) {
    const name = relative(src, file).split(sep).join('/');
    const layer = name.split('/')[0];
    if (!name.includes('/') || !(layer in ALLOWED)) continue;
    const code = stripComments(readFileSync(file, 'utf8'));
    const headless = HEADLESS.includes(layer);

    for (const [, , target] of code.matchAll(IMPORT)) {
      if (!target.startsWith('.')) {
        if (headless && /^phaser(\/|$)/.test(target)) problems.push(`src/${name} imports Phaser, but ${layer} must run with no screen.`);
        continue;
      }
      const path = relative(src, resolve(dirname(file), target)).split(sep).join('/');
      if (path.startsWith('..')) {
        problems.push(`src/${name} imports "${target}", which is outside src/.`);
        continue;
      }
      const targetLayer = path.split('/')[0];
      if (targetLayer !== layer && !ALLOWED[layer].includes(targetLayer)) {
        problems.push(`src/${name} imports from ${targetLayer}, but ${layer} may only import: ${ALLOWED[layer].join(', ') || 'nothing'}.`);
      }
    }

    if (headless && !BROWSER_EXCEPTIONS.includes(name)) {
      const hit = code.match(BROWSER_GLOBALS);
      if (hit) problems.push(`src/${name} uses the browser's "${hit[1]}", but ${layer} must run with no screen.`);
    }
  }
  return problems;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const src = resolve(dirname(fileURLToPath(import.meta.url)), '../src');
  const problems = existsSync(src) ? checkLayers(src) : ['src/ is missing.'];
  if (problems.length > 0) {
    console.error(`Layer check failed:\n${problems.map((p) => `  - ${p}`).join('\n')}`);
    process.exit(1);
  }
  console.log('Layers OK');
}
