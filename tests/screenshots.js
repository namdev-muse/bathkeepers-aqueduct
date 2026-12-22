// The Bathkeeper's Aqueduct v0.5.0 — capture the evidence set:
// menu, each bath at rest and flowing, fail + win states, and the
// size sweep. Eye-check every capture; a green run is not a look.
import path from 'node:path';
import { launchGame, GAME_DIR } from './browser-harness.js';

const SHOTS = path.join(GAME_DIR, 'docs', 'screenshots');
const SOLUTIONS = {
  1: [[0, 1, -1], [1, 1, 1], [1, 2, -1], [2, 2, -1], [3, 2, -1]],
  2: [[0, 2, -1], [1, 2, -1], [2, 2, -1], [2, 1, 1], [3, 2, 1], [3, 3, 1]],
  3: [[1, 2, 1], [2, 1, 1], [2, 2, -1], [3, 1, 1], [3, 2, 1], [4, 2, -1]],
  4: [[0, 2, -1], [1, 2, 1], [2, 0, -1], [3, 0, 1], [3, 2, -1], [4, 2, -1], [5, 2, 1], [5, 3, 1]],
  5: [[1, 2, 1], [2, 2, 1], [4, 2, 1], [4, 2, 1], [4, 1, 1], [4, 3, -1]],
  6: [[2, 2, -1], [2, 2, -1], [3, 1, 1], [3, 3, 1], [4, 2, 1], [4, 3, -1], [5, 3, -1]],
  7: [[2, 1, -1], [1, 2, -1], [0, 3, -1], [1, 3, 1], [1, 3, 1], [2, 3, -1], [3, 3, -1], [1, 4, -1]],
  8: [[0, 1, -1], [1, 1, 1], [1, 2, 1], [2, 2, -1], [3, 2, -1], [4, 2, 1]],
  9: [[0, 3, -1], [1, 3, 1], [1, 3, 1], [2, 3, -1], [3, 3, -1], [4, 3, -1], [5, 3, 1]],
  10: [[1, 0, -1], [0, 1, -1], [1, 1, 1], [1, 1, 1], [2, 1, -1], [3, 1, 1], [1, 2, -1], [2, 3, -1]],
  11: [[0, 3, -1], [1, 3, -1], [2, 3, -1], [3, 3, -1], [4, 3, -1], [5, 3, 1], [1, 4, 1]],
  12: [[0, 3, -1], [1, 3, 1], [1, 3, 1], [2, 3, -1], [3, 3, -1], [4, 3, -1], [5, 3, 1], [5, 3, 1], [1, 4, -1], [5, 4, 1], [5, 4, 1]],
};

const game = await launchGame({ width: 1280, height: 720 });
try {
  const { page } = game;
  await game.goto('?unlock=1');
  await game.shot(path.join(SHOTS, 'menu-1280x720.png'));
  for (const n of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]) {
    await page.evaluate((lv) => window.__bathkeeper.startLevel(lv), n);
    await page.waitForTimeout(800);
    await game.shot(path.join(SHOTS, `bath${n}-1280x720.png`));
    for (const [x, y, d] of SOLUTIONS[n]) {
      await page.evaluate(([tx, ty, td]) => window.__bathkeeper.turn(tx, ty, td), [x, y, d]);
      await page.waitForTimeout(700);
    }
    await page.waitForTimeout(500);
    await game.shot(path.join(SHOTS, `bath${n}-flowing-1280x720.png`));
    if (n === 1) {
      await page.evaluate(() => window.__bathkeeper.sluice());
      await page.waitForTimeout(4500);
      await game.shot(path.join(SHOTS, 'win-1280x720.png'));
    }
  }
  // fail state: fresh bath 3, sluice at once
  await page.evaluate(() => window.__bathkeeper.startLevel(3));
  await page.waitForTimeout(700);
  await page.evaluate(() => window.__bathkeeper.sluice());
  await page.waitForTimeout(600);
  await game.shot(path.join(SHOTS, 'fail-1280x720.png'));
  // M4 evidence: flooding split (VII) and weak long route (IX)
  await page.evaluate(() => window.__bathkeeper.startLevel(7));
  await page.waitForTimeout(700);
  for (const [x, y, d] of [[0, 3, -1], [2, 3, -1], [3, 3, -1], [2, 1, -1]]) {
    await page.evaluate(([tx, ty, td]) => window.__bathkeeper.turn(tx, ty, td), [x, y, d]);
    await page.waitForTimeout(700);
  }
  await page.evaluate(() => window.__bathkeeper.sluice());
  await page.waitForTimeout(600);
  await game.shot(path.join(SHOTS, 'bath7-flood-1280x720.png'));
  await page.evaluate(() => window.__bathkeeper.startLevel(9));
  await page.waitForTimeout(700);
  for (const [x, y, d] of [[0, 3, -1], [1, 3, -1], [1, 2, -1], [5, 2, -1]]) {
    await page.evaluate(([tx, ty, td]) => window.__bathkeeper.turn(tx, ty, td), [x, y, d]);
    await page.waitForTimeout(700);
  }
  await page.evaluate(() => window.__bathkeeper.sluice());
  await page.waitForTimeout(600);
  await game.shot(path.join(SHOTS, 'bath9-weak-1280x720.png'));
  // keyboard cursor evidence
  await page.evaluate(() => window.__bathkeeper.startLevel(12));
  await page.waitForTimeout(700);
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowDown');
  await page.waitForTimeout(400);
  await game.shot(path.join(SHOTS, 'bath12-cursor-1280x720.png'));
  // silted stone evidence (VIII, twice-turned)
  await page.evaluate(() => window.__bathkeeper.startLevel(8));
  await page.waitForTimeout(700);
  await page.evaluate(() => window.__bathkeeper.turn(0, 1, 1));
  await page.waitForTimeout(600);
  await page.evaluate(() => window.__bathkeeper.turn(0, 1, 1));
  await page.waitForTimeout(600);
  await game.shot(path.join(SHOTS, 'bath8-silted-1280x720.png'));
  // motion sequence: one stone mid-turn
  await page.evaluate(() => window.__bathkeeper.startLevel(1));
  await page.waitForTimeout(700);
  await game.shot(path.join(SHOTS, 'motion-1-rest-1280x720.png'));
  await page.evaluate(() => window.__bathkeeper.turn(1, 1, 1));
  await page.waitForTimeout(170);
  await game.shot(path.join(SHOTS, 'motion-2-turning-1280x720.png'));
  await page.waitForTimeout(600);
  await game.shot(path.join(SHOTS, 'motion-3-settled-1280x720.png'));
  // size sweep
  await page.setViewportSize({ width: 2560, height: 1080 });
  await page.waitForTimeout(700);
  await game.shot(path.join(SHOTS, 'bath1-2560x1080.png'));
  await page.setViewportSize({ width: 1080, height: 2340 });
  await page.waitForTimeout(700);
  await game.shot(path.join(SHOTS, 'bath1-1080x2340.png'));
  console.log('screenshots captured to docs/screenshots/');
  if (game.errors.length) console.error('console errors:', game.errors.join(' | '));
} finally {
  await game.close();
}
