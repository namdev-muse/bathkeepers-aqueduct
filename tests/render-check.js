// The Bathkeeper's Aqueduct v1.0.0 — headless render check.
// Menu over the live bathhouse, baths start, the hook reports
// version/state, a sluice clear works through the hook and the
// keyboard, denials name themselves, pause/mute/settings/howto wire
// up, size sweep 1280x720 / 2560x1080 / 1080x2340, no console errors.
import path from 'node:path';
import { launchGame, makeChecker, GAME_DIR } from './browser-harness.js';

const { check, summary } = makeChecker('render-check');
const SHOTS = path.join(GAME_DIR, 'docs', 'screenshots');

async function noClip(page, selector) {
  return page.evaluate((sel) => {
    const el = document.querySelector(sel);
    if (!el || el.classList.contains('hidden')) return false;
    const r = el.getBoundingClientRect();
    return r.left >= -1 && r.top >= -1
      && r.right <= window.innerWidth + 1
      && r.bottom <= window.innerHeight + 1
      && r.width > 0 && r.height > 0;
  }, selector);
}

const game = await launchGame({ width: 1280, height: 720 });
try {
  await game.goto('?unlock=1');
  const { page } = game;
  let s = await page.evaluate(() => window.__bathkeeper.state());
  check('hook reports version 1.0.0', s.version === '1.0.0', s.version);
  check('menu is the first screen', s.screen === 'menu', s.screen);
  check('menu title visible', await page.locator('#menu-title').isVisible());
  check('menu panel not clipped at 1280x720', await noClip(page, '#menu-panel'));
  check('twelve bath cards offered', await page.locator('.bath-card').count() === 12);
  check('unsealed system chips shown in menu',
    (await page.locator('#menu-systems .system-chip').count()) === 3
    && /Overflow drain/.test(await page.locator('#menu-systems').innerText()));
  await game.shot(path.join(SHOTS, 'menu-1280x720.png'));

  // howto + settings from the menu
  await page.click('#btn-howto');
  await page.waitForTimeout(350);
  check('howto opens', await page.locator('#howto .tablet').isVisible());
  await page.click('#btn-howto-close');
  await page.waitForTimeout(250);
  await page.click('#btn-settings');
  await page.waitForTimeout(350);
  check('settings opens', await page.locator('#settings .tablet').isVisible());
  await page.click('#set-flashing');
  s = await page.evaluate(() => window.__bathkeeper.state());
  check('reduce-flashing setting wires up', s.settings.flashing === true, JSON.stringify(s.settings));
  await page.click('#set-flashing');
  await page.click('#btn-settings-close');
  await page.waitForTimeout(250);
  s = await page.evaluate(() => window.__bathkeeper.state());
  check('back to menu after settings', s.screen === 'menu', s.screen);

  // start bath 1 through the UI
  await page.click('#btn-continue');
  await page.waitForTimeout(700);
  s = await page.evaluate(() => window.__bathkeeper.state());
  check('bath 1 starts in playing screen', s.screen === 'playing' && s.level === 1,
    JSON.stringify(s));
  check('HUD plaque + controls visible',
    await page.locator('#plaque').isVisible()
    && await page.locator('#btn-sluice').isVisible());
  check('controls not clipped', await noClip(page, '#controls'));
  check('plaque not clipped', await noClip(page, '#plaque'));
  check('droplet pips match budget',
    await page.locator('#turn-pips .turn-pip').count() === s.budget);
  check('sealed chips on bath I plaque',
    (await page.locator('#systems .system-chip').count()) === 3
    && /Sealed rule/.test(await page.locator('#systems').innerText()));
  await game.shot(path.join(SHOTS, 'bath1-1280x720.png'));

  // sluice too early: named failure, still playing
  let res = await page.evaluate(() => window.__bathkeeper.sluice());
  check('early sluice fails naming the fault',
    !res.ok && /sprays|dry|spring/.test(res.message), res.message);
  await page.waitForTimeout(500);
  s = await page.evaluate(() => window.__bathkeeper.state());
  check('failed sluice keeps playing', s.screen === 'playing' && !s.won);
  check('toast names the fault', await page.locator('#toast').isVisible());
  await game.shot(path.join(SHOTS, 'fail-1280x720.png'));

  // keyboard: select + Space turns, Shift+Space turns back
  await page.keyboard.press('ArrowRight');
  await page.waitForTimeout(150);
  await page.keyboard.press('Space');
  await page.waitForTimeout(500);
  s = await page.evaluate(() => window.__bathkeeper.state());
  check('keyboard Space turns a stone', s.turnsUsed === 1, JSON.stringify(s));
  check('keyboard cursor mode engaged', s.inputMode === 'keyboard' && s.selected !== null, JSON.stringify(s));
  await game.shot(path.join(SHOTS, 'bath1-cursor-1280x720.png'));
  await page.keyboard.press('Shift+Space');
  await page.waitForTimeout(500);
  s = await page.evaluate(() => window.__bathkeeper.state());
  check('keyboard Shift+Space turns it back', s.turnsUsed === 2, JSON.stringify(s));

  // restart free, then the solver line through the hook
  await page.keyboard.press('r');
  await page.waitForTimeout(500);
  s = await page.evaluate(() => window.__bathkeeper.state());
  check('R restarts free', s.turnsUsed === 0 && s.screen === 'playing', JSON.stringify(s));
  const line = [[0, 1, -1], [1, 1, 1], [1, 2, -1], [2, 2, -1], [3, 2, -1]];
  for (const [x, y, d] of line) {
    res = await page.evaluate(([tx, ty, td]) => window.__bathkeeper.turn(tx, ty, td), [x, y, d]);
    check(`turn (${x},${y}) accepted`, res.ok, res.message);
    await page.waitForTimeout(950);
  }
  s = await page.evaluate(() => window.__bathkeeper.state());
  check('solution line: no leaks, basin filled',
    s.leaks === 0 && s.basins.every((b) => b === 'filled'), JSON.stringify(s));
  check('solution line used par turns', s.turnsUsed === s.par, JSON.stringify(s));
  await game.shot(path.join(SHOTS, 'bath1-flowing-1280x720.png'));
  res = await page.evaluate(() => window.__bathkeeper.sluice());
  check('sluice wins at par, rank S', res.ok && res.rank === 'S', res.message);
  await page.waitForFunction(() => window.__bathkeeper.state().screen === 'win',
    null, { timeout: 6000 }).catch(() => {});
  s = await page.evaluate(() => window.__bathkeeper.state());
  check('win screen shows', s.screen === 'win' && s.won, JSON.stringify(s));
  check('laurel rank visible', await page.locator('#win-rank').isVisible());
  await game.shot(path.join(SHOTS, 'win-1280x720.png'));

  // next bath, pause/resume, mute
  await page.click('#btn-next');
  await page.waitForTimeout(700);
  s = await page.evaluate(() => window.__bathkeeper.state());
  check('next bath starts (bath 2)', s.screen === 'playing' && s.level === 2, JSON.stringify(s));
  await game.shot(path.join(SHOTS, 'bath2-1280x720.png'));
  await page.keyboard.press('p');
  await page.waitForTimeout(350);
  s = await page.evaluate(() => window.__bathkeeper.state());
  check('P pauses', s.screen === 'paused', s.screen);
  await page.click('#btn-resume');
  await page.waitForTimeout(300);
  s = await page.evaluate(() => window.__bathkeeper.state());
  check('resume returns to play', s.screen === 'playing', s.screen);
  const soundBefore = s.settings.sound;
  await page.keyboard.press('m');
  await page.waitForTimeout(200);
  s = await page.evaluate(() => window.__bathkeeper.state());
  check('M toggles mute', s.settings.sound === !soundBefore, JSON.stringify(s.settings));
  await page.keyboard.press('m');
  await page.waitForTimeout(200);

  // bath 3: mortared denial by name through the hook
  await page.evaluate(() => window.__bathkeeper.startLevel(3));
  await page.waitForTimeout(700);
  s = await page.evaluate(() => window.__bathkeeper.state());
  check('bath 3 starts', s.screen === 'playing' && s.level === 3, JSON.stringify(s));
  res = await page.evaluate(() => window.__bathkeeper.turn(1, 1, 1));
  check('mortared cross refused by name', !res.ok && /mortared/.test(res.message), res.message);
  s = await page.evaluate(() => window.__bathkeeper.state());
  check('mortared refusal is free', s.turnsUsed === 0, JSON.stringify(s));
  await game.shot(path.join(SHOTS, 'bath3-1280x720.png'));

  // baths IV-VI: relit halls start, bath IV solution line flows
  await page.evaluate(() => window.__bathkeeper.startLevel(4));
  await page.waitForTimeout(700);
  s = await page.evaluate(() => window.__bathkeeper.state());
  check('bath 4 starts in the laconicum', s.level === 4 && s.hall === 'The Laconicum', JSON.stringify(s));
  await game.shot(path.join(SHOTS, 'bath4-1280x720.png'));
  const line4 = [[0, 2, -1], [1, 2, 1], [2, 0, -1], [3, 0, 1], [3, 2, -1], [4, 2, -1], [5, 2, 1], [5, 3, 1]];
  for (const [x, y, d] of line4) {
    res = await page.evaluate(([tx, ty, td]) => window.__bathkeeper.turn(tx, ty, td), [x, y, d]);
    if (!res.ok) check(`bath4 turn (${x},${y}) accepted`, false, res.message);
    await page.waitForTimeout(450);
  }
  s = await page.evaluate(() => window.__bathkeeper.state());
  check('bath 4 solution line at par, basin filled, no leaks',
    s.turnsUsed === s.par && s.leaks === 0 && s.basins.every((b) => b === 'filled'), JSON.stringify(s));
  await game.shot(path.join(SHOTS, 'bath4-flowing-1280x720.png'));
  res = await page.evaluate(() => window.__bathkeeper.sluice());
  check('bath 4 sluice wins rank S', res.ok && res.rank === 'S', res.message);
  await page.waitForTimeout(1300);
  await page.click('#btn-next');
  await page.waitForTimeout(700);
  s = await page.evaluate(() => window.__bathkeeper.state());
  check('next bath is V in the natatio', s.level === 5 && s.hall === 'The Natatio', JSON.stringify(s));
  check('bath 5 has three basins', s.basins.length === 3, JSON.stringify(s));
  await game.shot(path.join(SHOTS, 'bath5-1280x720.png'));
  await page.evaluate(() => window.__bathkeeper.startLevel(6));
  await page.waitForTimeout(700);
  s = await page.evaluate(() => window.__bathkeeper.state());
  check('bath 6 starts in the palaestra', s.level === 6 && s.hall === 'The Palaestra', JSON.stringify(s));
  res = await page.evaluate(() => window.__bathkeeper.turn(3, 2, 1));
  check('mortared palaestra cross refused by name', !res.ok && /mortared/.test(res.message), res.message);
  await game.shot(path.join(SHOTS, 'bath6-1280x720.png'));

  // baths VII-XII: every new hall starts; XII solution line at par
  for (const [n, hall] of [[7, 'The Sudatorium'], [8, 'The Apodyterium'],
    [9, 'The Unctorium'], [10, 'The Sphaeristerium'], [11, 'The Exedra']]) {
    await page.evaluate((lv) => window.__bathkeeper.startLevel(lv), n);
    await page.waitForTimeout(650);
    s = await page.evaluate(() => window.__bathkeeper.state());
    check(`bath ${n} starts in ${hall}`, s.level === n && s.hall === hall, JSON.stringify(s));
    if (n === 7 || n === 9) await game.shot(path.join(SHOTS, `bath${n}-1280x720.png`));
  }
  await page.evaluate(() => window.__bathkeeper.startLevel(12));
  await page.waitForTimeout(700);
  s = await page.evaluate(() => window.__bathkeeper.state());
  check('bath 12 starts in the basilica, two basins, all rules bound',
    s.level === 12 && s.hall === 'The Basilica Thermarum' && s.basins.length === 2
    && s.rules.pressure === 8 && s.rules.sediment === 2 && s.rules.overflow === true,
    JSON.stringify(s));
  check('bath 12 plaque names all three bound rules',
    /Pressure/.test(await page.locator('#systems').innerText())
    && /Sediment/.test(await page.locator('#systems').innerText())
    && /Overflow drain/.test(await page.locator('#systems').innerText()));
  await game.shot(path.join(SHOTS, 'bath12-1280x720.png'));
  const line12 = [[0, 3, -1], [1, 3, 1], [1, 3, 1], [2, 3, -1], [3, 3, -1],
    [4, 3, -1], [5, 3, 1], [5, 3, 1], [1, 4, -1], [5, 4, 1], [5, 4, 1]];
  for (const [x, y, d] of line12) {
    res = await page.evaluate(([tx, ty, td]) => window.__bathkeeper.turn(tx, ty, td), [x, y, d]);
    if (!res.ok) check(`bath12 turn (${x},${y}) accepted`, false, res.message);
    await page.waitForTimeout(450);
  }
  s = await page.evaluate(() => window.__bathkeeper.state());
  check('bath 12 solution line at par, basins filled, no leaks or floods',
    s.turnsUsed === s.par && s.leaks === 0 && s.floods === 0 && s.basins.every((b) => b === 'filled'),
    JSON.stringify(s));
  await game.shot(path.join(SHOTS, 'bath12-flowing-1280x720.png'));
  res = await page.evaluate(() => window.__bathkeeper.sluice());
  check('bath 12 sluice wins rank S', res.ok && res.rank === 'S', res.message);
  await page.waitForFunction(() => window.__bathkeeper.state().screen === 'win',
    null, { timeout: 6000 }).catch(() => {});
  s = await page.evaluate(() => window.__bathkeeper.state());
  check('bath 12 win screen, no next bath offered',
    s.screen === 'win' && !(await page.locator('#btn-next').isVisible()), s.screen);
  await page.click('#btn-replay');
  await page.waitForTimeout(650);

  // M4 depth systems through the hook: flood, weakness, silt
  await page.evaluate(() => window.__bathkeeper.startLevel(7));
  await page.waitForTimeout(650);
  check('bath 7 plaque names the overflow drain',
    /Overflow drain/.test(await page.locator('#systems').innerText()));
  for (const [x, y, d] of [[0, 3, -1], [2, 3, -1], [3, 3, -1], [2, 1, -1]]) {
    await page.evaluate(([tx, ty, td]) => window.__bathkeeper.turn(tx, ty, td), [x, y, d]);
    await page.waitForTimeout(450);
  }
  s = await page.evaluate(() => window.__bathkeeper.state());
  check('bath 7 tempting split floods with no leaks',
    s.floods === 1 && s.leaks === 0 && s.basins.every((b) => b === 'filled'),
    JSON.stringify(s));
  await game.shot(path.join(SHOTS, 'bath7-flood-1280x720.png'));
  res = await page.evaluate(() => window.__bathkeeper.sluice());
  check('bath 7 sluice names the flood', !res.ok && /floods/.test(res.message), res.message);
  await page.evaluate(() => window.__bathkeeper.startLevel(9));
  await page.waitForTimeout(650);
  for (const [x, y, d] of [[0, 3, -1], [1, 3, -1], [1, 2, -1], [5, 2, -1]]) {
    await page.evaluate(([tx, ty, td]) => window.__bathkeeper.turn(tx, ty, td), [x, y, d]);
    await page.waitForTimeout(450);
  }
  s = await page.evaluate(() => window.__bathkeeper.state());
  check('bath 9 long route basins weak under pressure',
    s.leaks === 0 && s.basins.every((b) => b === 'weak'), JSON.stringify(s));
  await game.shot(path.join(SHOTS, 'bath9-weak-1280x720.png'));
  res = await page.evaluate(() => window.__bathkeeper.sluice());
  check('bath 9 sluice names the weakness', !res.ok && /too weak/.test(res.message), res.message);
  check('pressure chip counts far basin live',
    /far basin 10\/8 stones/.test(await page.locator('#systems').innerText()),
    await page.locator('#systems').innerText());
  check('basin distances reported', s.basinDists.every((d) => d === 10), JSON.stringify(s.basinDists));
  await page.evaluate(() => window.__bathkeeper.startLevel(8));
  await page.waitForTimeout(650);
  await page.evaluate(() => window.__bathkeeper.turn(0, 1, 1));
  await page.waitForTimeout(450);
  res = await page.evaluate(() => window.__bathkeeper.turn(0, 1, 1));
  check('bath 8 second turn silts fast', res.ok && res.silted === true, res.message);
  await page.waitForTimeout(450);
  res = await page.evaluate(() => window.__bathkeeper.turn(0, 1, -1));
  check('bath 8 silted stone refuses by name',
    !res.ok && /silted up/.test(res.message), res.message);
  await game.shot(path.join(SHOTS, 'bath8-silted-1280x720.png'));

  // size sweep: ultrawide + portrait, menu and play, no clipping
  await page.setViewportSize({ width: 2560, height: 1080 });
  await page.waitForTimeout(700);
  check('plaque not clipped at 2560x1080', await noClip(page, '#plaque'));
  check('controls not clipped at 2560x1080', await noClip(page, '#controls'));
  await game.shot(path.join(SHOTS, 'bath12-2560x1080.png'));
  await page.setViewportSize({ width: 1080, height: 2340 });
  await page.waitForTimeout(700);
  check('plaque not clipped at 1080x2340', await noClip(page, '#plaque'));
  check('controls not clipped at 1080x2340', await noClip(page, '#controls'));
  await game.shot(path.join(SHOTS, 'bath12-1080x2340.png'));
  await page.evaluate(() => window.__bathkeeper.startLevel(1));
  await page.waitForTimeout(500);
  await page.click('#btn-menu');
  await page.waitForTimeout(600);
  check('menu panel not clipped at 1080x2340', await noClip(page, '#menu-panel'));
  await game.shot(path.join(SHOTS, 'menu-1080x2340.png'));
  await page.setViewportSize({ width: 2560, height: 1080 });
  await page.waitForTimeout(600);
  check('menu panel not clipped at 2560x1080', await noClip(page, '#menu-panel'));
  await game.shot(path.join(SHOTS, 'menu-2560x1080.png'));

  check('no console errors', game.errors.length === 0, game.errors.join(' | '));
} finally {
  await game.close();
}
process.exit(summary() ? 1 : 0);
