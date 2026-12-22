// The Bathkeeper's Aqueduct v0.3.0 — sim smoke tests.
// Ports, flow/leaks, turn legality + named denials, sluice, ranks,
// and the three seeded depth systems proven binding by ablation:
// each rule, switched on, changes the outcome of the same stones.
import * as P from '../physics.js';

let passed = 0; let failed = 0;
function check(name, cond, extra) {
  if (cond) { passed++; console.log('  PASS ' + name); }
  else { failed++; console.error('  FAIL ' + name + (extra !== undefined ? ' — ' + extra : '')); }
}

check('version is 0.3.0', P.VERSION === '0.3.0', P.VERSION);
check('twelve baths at M3', P.LEVELS.length === 12);
check('sawtooth pacing: rest beat VIII, climax XII',
  P.LEVELS[7].par < P.LEVELS[6].par && P.LEVELS[7].par < P.LEVELS[8].par
  && P.LEVELS[9].par < P.LEVELS[8].par && P.LEVELS[9].par < P.LEVELS[10].par
  && P.LEVELS[11].par === Math.max(...P.LEVELS.map((l) => l.par)));
check('bath XII is the widest hall, three basins, two tees and a cross',
  P.LEVELS[11].w === 8
  && P.LEVELS[11].tiles.filter((t) => t.type === 'basin').length === 3
  && P.LEVELS[11].tiles.filter((t) => t.type === 'tee').length === 2
  && P.LEVELS[11].tiles.some((t) => t.type === 'cross' && t.fixed));
check('bath IV is the long arcade (7 wide, decoy grates)',
  P.LEVELS[3].w === 7 && P.LEVELS[3].tiles.filter((t) => t.type === 'cap').length >= 3);
check('bath V has two tees and three basins',
  P.LEVELS[4].tiles.filter((t) => t.type === 'tee').length === 2
  && P.LEVELS[4].tiles.filter((t) => t.type === 'basin').length === 3);
check('bath VI cross is mortared (turning it would do nothing)',
  P.LEVELS[5].tiles.some((t) => t.type === 'cross' && t.fixed));
check('every hall is its own place',
  new Set(P.LEVELS.map((l) => l.hall)).size === 12);
check('bath I hint teaches turning back', /Right-click turns a stone back/.test(P.LEVELS[0].hint));
check('three depth systems seeded', P.SYSTEMS.length === 3
  && P.SYSTEMS.map((s) => s.id).join() === 'pressure,sediment,overflow');

// ports rotate clockwise
check('straight ports W-E at rot 0', P.portsOf({ type: 'straight' }, 0).join() === '3,1');
check('straight ports N-S at rot 1', P.portsOf({ type: 'straight' }, 1).join() === '0,2');
check('elbow ports rotate CW', P.portsOf({ type: 'elbow' }, 1).join() === '0,1');
check('tee stray port starts north', P.portsOf({ type: 'tee' }, 0).includes(0));
check('cross ports invariant', [0, 1, 2, 3].every((r) => P.portsOf({ type: 'cross' }, r).length === 4));
check('cap has one mouth', P.portsOf({ type: 'cap' }, 2).join() === '1');

for (const lv of P.LEVELS) {
  const st = P.createState(lv);
  const ev = P.evaluate(st);
  check(`bath ${lv.n} does not start solved`, !ev.win);
  check(`bath ${lv.n} rotatable stones <= 8`,
    lv.tiles.filter((t) => !t.fixed && t.type !== 'basin').length <= 8);
  check(`bath ${lv.n} budget is par+3`, lv.budget === lv.par + 3);
  check(`bath ${lv.n} binds no depth system yet`,
    lv.rules.pressure === null && lv.rules.sediment === null && !lv.rules.overflow);
  const solved = P.createState(lv);
  solved.rots = lv.tiles.map((t) => t.sol);
  check(`bath ${lv.n} recorded solution wins`, P.evaluate(solved).win);
  check(`bath ${lv.n} solution has no leaks`, P.evaluate(solved).leaks.length === 0);
  check(`bath ${lv.n} every basin filled in solution`,
    P.evaluate(solved).basins.every((b) => b.status === 'filled'));
}

// turning: cost, direction, wrap
{
  const lv = P.LEVELS[0];
  const st = P.createState(lv);
  const r = P.turn(st, 0, 1, 1);
  check('clockwise turn succeeds', r.ok && st.rots[0] === 2 && st.turnsUsed === 1);
  const r2 = P.turn(st, 0, 1, -1);
  check('counter-clockwise turn succeeds', r2.ok && st.rots[0] === 1 && st.turnsUsed === 2);
  check('turn message names the stone', /spring stone/.test(r.message), r.message);
}

// named, free denials
{
  const lv = P.LEVELS[2];
  const st = P.createState(lv);
  const before = st.turnsUsed;
  const mortared = P.turn(st, 1, 1, 1);
  check('mortared cross refused by name', !mortared.ok && /mortared/.test(mortared.message), mortared.message);
  check('mortared refusal is free', st.turnsUsed === before);
  const basin = P.turn(st, 5, 2, 1);
  check('basin refused by name', !basin.ok && /hot basin/.test(basin.message), basin.message);
  const empty = P.turn(st, 0, 0, 1);
  check('empty cell refused', !empty.ok && /no channel stone/.test(empty.message), empty.message);
  const st1 = P.createState(P.LEVELS[0]);
  st1.turnsUsed = P.LEVELS[0].budget;
  const spent = P.turn(st1, 0, 1, 1);
  check('spent budget refused by name', !spent.ok && /No turns remain/.test(spent.message), spent.message);
  check('spent-budget refusal is free', st1.turnsUsed === P.LEVELS[0].budget);
}

// sluice: early failure names the fault, costs nothing, play goes on
{
  const st = P.createState(P.LEVELS[0]);
  const res = P.openSluice(st);
  check('early sluice fails', !res.ok);
  check('early sluice names the spray or dry basin',
    /sprays|dry|spring/.test(res.message), res.message);
  check('failed sluice costs nothing and stays open to play',
    st.turnsUsed === 0 && !st.opened && !st.won);
  const after = P.turn(st, 0, 1, -1);
  check('turning still allowed after failed sluice', after.ok);
}

// sluice win + ranks S/A/B
{
  const lv = P.LEVELS[0];
  const play = (extraWasted) => {
    const st = P.createState(lv);
    // turn every stone to its solution the short way (par turns)
    lv.tiles.forEach((t, i) => {
      if (t.fixed || t.type === 'basin') return;
      let guard = 0;
      while (st.rots[i] !== t.sol && guard++ < 4) {
        const cw = (t.sol - st.rots[i] + 4) % 4;
        P.turn(st, t.x, t.y, cw <= 2 ? 1 : -1);
      }
    });
    for (let k = 0; k < extraWasted; k++) { // waste a pair of turns
      P.turn(st, 0, 1, 1); P.turn(st, 0, 1, -1);
    }
    return st;
  };
  const sRun = play(0);
  check('solution line uses exactly par turns', sRun.turnsUsed === lv.par, sRun.turnsUsed);
  const sRes = P.openSluice(sRun);
  check('sluice wins at par with rank S', sRes.ok && sRes.rank === 'S', sRes.message);
  check('turning after the sluice opens is refused',
    !P.turn(sRun, 0, 1, 1).ok);
  check('rank A at par+1', P.rankFor(lv, lv.par + 1) === 'A');
  check('rank B beyond par+1', P.rankFor(lv, lv.par + 2) === 'B');
  check('rank S at par', P.rankFor(lv, lv.par) === 'S');
}

// leak truth: a reached port facing a blank wall sprays, by name
{
  const lv = P.LEVELS[2];
  const st = P.createState(lv);
  const ev = P.evaluate(st);
  check('bath 3 start leaks from the mortared cross',
    ev.leaks.some((l) => lv.tiles[l.tile]?.type === 'cross'),
    JSON.stringify(ev.leaks));
  check('leaks carry the stone name', ev.leaks.every((l) => typeof l.name === 'string' && l.name.length > 3));
}

// ---- depth system ablation: pressure ----
{
  const base = structuredClone(P.LEVELS[0]);
  const solvedRots = base.tiles.map((t) => t.sol);
  const off = P.createState(base); off.rots = [...solvedRots];
  check('pressure off: long route fills the basin', P.evaluate(off).win);
  const on = structuredClone(base); on.rules.pressure = 3;
  const stOn = P.createState(on); stOn.rots = [...solvedRots];
  const evOn = P.evaluate(stOn);
  check('pressure on: same stones leave the basin weak',
    !evOn.win && evOn.basins[0].status === 'weak', JSON.stringify(evOn.basins));
  const res = P.openSluice(stOn);
  check('pressure failure names the weakness', !res.ok && /too weak/.test(res.message), res.message);
  const roomy = structuredClone(base); roomy.rules.pressure = 99;
  const stRoomy = P.createState(roomy); stRoomy.rots = [...solvedRots];
  check('pressure with range to spare still wins', P.evaluate(stRoomy).win);
}

// ---- depth system ablation: sediment ----
{
  const base = structuredClone(P.LEVELS[0]);
  const off = P.createState(base);
  check('sediment off: a stone turns freely again and again',
    P.turn(off, 0, 1, 1).ok && P.turn(off, 0, 1, 1).ok && P.turn(off, 0, 1, 1).ok);
  const on = structuredClone(base); on.rules.sediment = 2;
  const stOn = P.createState(on);
  const first = P.turn(stOn, 0, 1, 1);
  const second = P.turn(stOn, 0, 1, 1);
  const third = P.turn(stOn, 0, 1, 1);
  check('sediment on: first turns still work', first.ok && second.ok);
  check('sediment on: the silting turn says so', /silts fast/.test(second.message), second.message);
  check('sediment on: silted stone locks by name',
    !third.ok && /silted up/.test(third.message), third.message);
  check('sediment lock is free', stOn.turnsUsed === 2);
  check('sediment locks only the fiddled stone', P.turn(stOn, 1, 1, 1).ok);
}

// ---- depth system ablation: overflow drain ----
{
  // Tee splits to two basins with no drain anywhere: clean when the
  // overflow rule is unbound, a flood when it is bound. Rotating
  // the stray port into a drain cap satisfies the bound rule.
  const mk = (overflow, withDrain) => ({
    n: 99, name: 'Ablation', hall: 'Test', hint: '', w: 5, h: 3,
    spring: { x: 0, y: 1 }, par: 0, budget: 9,
    rules: { pressure: null, sediment: null, overflow },
    tiles: [
      { x: 0, y: 1, type: 'straight', rot: 0, sol: 0, name: 'the spring run' },
      { x: 1, y: 1, type: 'tee', rot: 0, sol: 0, name: 'the test tee' },
      { x: 2, y: 1, type: 'basin', rot: 0, sol: 0, fixed: true, name: 'the east basin' },
      withDrain
        ? { x: 1, y: 0, type: 'cap', rot: 3, sol: 3, fixed: true, name: 'the north drain' }
        : { x: 1, y: 0, type: 'basin', rot: 3, sol: 3, fixed: true, name: 'the north basin' },
    ],
  });
  const off = P.createState(mk(false, false));
  check('overflow off: tee feeding two basins wins', P.evaluate(off).win);
  const on = P.createState(mk(true, false));
  const evOn = P.evaluate(on);
  check('overflow on: same stones flood', !evOn.win && evOn.floods.length === 1);
  const res = P.openSluice(on);
  check('overflow failure names the flooding tee',
    !res.ok && /floods/.test(res.message) && /test tee/.test(res.message), res.message);
  const drained = P.createState(mk(true, true));
  check('overflow on: stray port into a drain wins', P.evaluate(drained).win);
}

// determinism: same turns, same state, no hidden randomness
{
  const a = P.createState(P.LEVELS[1]);
  const b = P.createState(P.LEVELS[1]);
  for (const [x, y, d] of [[0, 2, 1], [2, 2, -1], [3, 2, 1]]) {
    P.turn(a, x, y, d); P.turn(b, x, y, d);
  }
  check('sim is deterministic', JSON.stringify(a.rots) === JSON.stringify(b.rots)
    && P.evaluate(a).leaks.length === P.evaluate(b).leaks.length);
}

console.log(`smoke: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
