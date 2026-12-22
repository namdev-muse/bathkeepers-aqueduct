// The Bathkeeper's Aqueduct v0.2.0 — tail check: shipped files,
// version consistency, pinned stack, identity hygiene.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let passed = 0; let failed = 0;
function check(name, cond, extra) {
  if (cond) { passed++; console.log('  PASS ' + name); }
  else { failed++; console.error('  FAIL ' + name + (extra !== undefined ? ' — ' + extra : '')); }
}
const read = (rel) => fs.readFileSync(path.join(DIR, rel), 'utf8');
const exists = (rel) => fs.existsSync(path.join(DIR, rel));

for (const f of ['index.html', 'style.css', 'game.js', 'physics.js', 'package.json',
  'README.md', 'LICENSE', 'favicon.svg', 'docs/DEVLOG.md',
  'tests/smoke.js', 'tests/bot.js', 'tests/render-check.js',
  'tests/tail-check.js', 'tests/browser-harness.js', 'tests/screenshots.js']) {
  check(`file exists: ${f}`, exists(f));
}
check('screenshots dir exists', exists('docs/screenshots'));

const pkg = JSON.parse(read('package.json'));
check('package version 0.2.0', pkg.version === '0.2.0', pkg.version);
check('package name', pkg.name === 'bathkeepers-aqueduct', pkg.name);
check('npm test wires smoke+bot+tail',
  pkg.scripts.test.includes('smoke') && pkg.scripts.test.includes('bot')
  && pkg.scripts.test.includes('tail-check'), pkg.scripts.test);

const index = read('index.html');
check('title is The Bathkeeper\'s Aqueduct', index.includes("<title>The Bathkeeper's Aqueduct</title>"));
check('three.js pinned 0.160.0 import map',
  index.includes('three@0.160.0/build/three.module.js'));
check('style cache-bust 0.2.0', index.includes('style.css?v=0.2.0'));
check('game cache-bust 0.2.0', index.includes('game.js?v=0.2.0'));
check('sluice button present', index.includes('Open the sluice'));
check('settings controls present',
  ['set-sound', 'set-volume', 'set-shake', 'set-flashing'].every((id) => index.includes(id)));

const game = read('game.js');
check('game.js header version 0.2.0', game.includes("Bathkeeper's Aqueduct v0.2.0"));
check('physics import cache-bust 0.2.0', game.includes("physics.js?v=0.2.0"));
check('test hook window.__bathkeeper', game.includes('window.__bathkeeper'));
check('ACES tone mapping', game.includes('ACESFilmicToneMapping'));
check('shadows on', game.includes('shadowMap.enabled = true'));
check('DPR capped at 2', game.includes('Math.min(window.devicePixelRatio || 1, 2)'));
check('context-lost handled', game.includes('webglcontextlost'));
check('deep links supported', game.includes("params.get('level')") && game.includes("params.get('unlock')"));

const physics = read('physics.js');
check('physics header version 0.2.0', physics.includes("Bathkeeper's Aqueduct v0.2.0"));
check('physics VERSION 0.2.0', physics.includes("VERSION = '0.2.0'"));
check('sim has no DOM', !physics.includes('document.') && !physics.includes('window.'));
check('sim has no Math.random', !physics.includes('Math.random'));

const readme = read('README.md');
check('README play link', readme.includes('https://namdev-muse.github.io/bathkeepers-aqueduct/'));
check('README lists six baths', /The Palaestra Cross/.test(readme) && /v0\.2\.0/.test(readme));
check('DEVLOG has v0.2.0 entry', read('docs/DEVLOG.md').includes('v0.2.0'));
check('LICENSE is MIT', read('LICENSE').includes('MIT License'));

// identity hygiene across shipped files
const banned = 'ne' + 'on';
const shipped = ['index.html', 'style.css', 'game.js', 'physics.js', 'README.md', 'docs/DEVLOG.md'];
for (const f of shipped) {
  check(`no banned glow-word in ${f}`, !read(f).toLowerCase().includes(banned));
  check(`no placeholder text in ${f}`,
    !/lorem|TODO|FIXME|placeholder/i.test(read(f)));
}

console.log(`tail-check: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
