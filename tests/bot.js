// The Bathkeeper's Aqueduct v0.4.0 — solver + bot gates.
// A BFS solver over stone rotations (tests only, never shipped to
// players) certifies each bath's par. No-input, spam-one-stone and
// seeded random bots must all fail: one-strategy play never clears.
import * as P from '../physics.js';

let passed = 0; let failed = 0;
function check(name, cond, extra) {
  if (cond) { passed++; console.log('  PASS ' + name); }
  else { failed++; console.error('  FAIL ' + name + (extra !== undefined ? ' — ' + extra : '')); }
}

function rotatable(lv) {
  return lv.tiles.map((t, i) => i)
    .filter((i) => !lv.tiles[i].fixed && lv.tiles[i].type !== 'basin');
}

// BFS over rotation tuples; each action turns one stone +-90 deg.
// rulesOverride switches a bound depth system off for ablation:
// a system is required where bound iff switching it off drops par.
function solvePar(lv, rulesOverride = null) {
  if (rulesOverride) lv = { ...lv, rules: rulesOverride };
  const idx = rotatable(lv);
  const start = lv.tiles.map((t) => t.rot);
  const key = (r) => r.join(',');
  const seen = new Map([[key(start), 0]]);
  let frontier = [start];
  while (frontier.length) {
    const next = [];
    for (const rots of frontier) {
      const depth = seen.get(key(rots));
      const st = P.createState(lv);
      st.rots = [...rots];
      if (P.evaluate(st).win) return depth;
      for (const i of idx) {
        for (const d of [1, 3]) {
          const nr = [...rots];
          nr[i] = (nr[i] + d) % 4;
          if (!seen.has(key(nr))) { seen.set(key(nr), depth + 1); next.push(nr); }
        }
      }
    }
    frontier = next;
  }
  return null;
}

function seededRandom(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1103515245 + 12345) % 2147483648;
    return s / 2147483648;
  };
}

for (const lv of P.LEVELS) {
  const par = solvePar(lv);
  check(`bath ${lv.n} solver par matches declared par`, par === lv.par,
    `solver ${par} declared ${lv.par}`);
  check(`bath ${lv.n} par inside budget`, par !== null && par <= lv.budget);

  // no-input bot: open the sluice immediately
  const idle = P.createState(lv);
  check(`bath ${lv.n} no-input bot fails`, !P.openSluice(idle).ok);

  // spam-one-stone bot: turn only the first turnable stone, both ways
  for (const dir of [1, -1]) {
    const st = P.createState(lv);
    const t = lv.tiles[rotatable(lv)[0]];
    for (let k = 0; k < lv.budget; k++) P.turn(st, t.x, t.y, dir);
    check(`bath ${lv.n} spam-one-stone (${dir > 0 ? 'CW' : 'CCW'}) bot fails`,
      !P.openSluice(st).ok);
  }
  // spam every single stone in turn (one-strategy sweep)
  let spamWins = 0;
  for (const i of rotatable(lv)) {
    for (const dir of [1, -1]) {
      const st = P.createState(lv);
      const t = lv.tiles[i];
      for (let k = 0; k < lv.budget; k++) P.turn(st, t.x, t.y, dir);
      if (P.openSluice(st).ok) spamWins++;
    }
  }
  check(`bath ${lv.n} no single-stone strategy clears`, spamWins === 0, spamWins);

  // seeded random bot: budget random turns, then sluice
  const rnd = seededRandom(987654321 + lv.n);
  const idx = rotatable(lv);
  let wins = 0;
  const trials = 4000;
  for (let k = 0; k < trials; k++) {
    const st = P.createState(lv);
    for (let m = 0; m < lv.budget; m++) {
      const t = lv.tiles[idx[Math.floor(rnd() * idx.length)]];
      P.turn(st, t.x, t.y, rnd() < 0.5 ? 1 : -1);
    }
    if (P.openSluice(st).ok) wins++;
  }
  const pct = (100 * wins) / trials;
  console.log(`  bath ${lv.n} random bot: ${wins}/${trials} (${pct.toFixed(2)}%)`);
  check(`bath ${lv.n} random bot clears under 8%`, pct < 8, pct.toFixed(2) + '%');
}


// ---- M4 ablation: every bound system is required where bound ----
for (const lv of P.LEVELS) {
  if (lv.rules.overflow) {
    const off = solvePar(lv, { ...lv.rules, overflow: false });
    check(`bath ${lv.n} overflow required (par ${off} off < ${lv.par} on)`,
      off !== null && off < lv.par, `off ${off} on ${lv.par}`);
  }
  if (lv.rules.pressure !== null) {
    const off = solvePar(lv, { ...lv.rules, pressure: null });
    check(`bath ${lv.n} pressure required (par ${off} off < ${lv.par} on)`,
      off !== null && off < lv.par, `off ${off} on ${lv.par}`);
  }
  if (lv.rules.sediment !== null) {
    // Sediment binds strategy, not par: enumerate every winning
    // rotation state and prove none is reachable turning only
    // clockwise within the silt limit (a clockwise-only line must
    // turn some stone 3 times, and the second turn locks it).
    const idx = rotatable(lv);
    const rots = lv.tiles.map((t) => t.rot);
    let wins = 0; let cwReachable = 0;
    const rec = (k) => {
      if (k === idx.length) {
        const st = P.createState(lv); st.rots = [...rots];
        if (P.evaluate(st).win) {
          wins++;
          if (idx.every((i) => (rots[i] - lv.tiles[i].rot + 4) % 4 <= lv.rules.sediment)) cwReachable++;
        }
        return;
      }
      for (let r = 0; r < 4; r++) { rots[idx[k]] = r; rec(k + 1); }
    };
    rec(0);
    check(`bath ${lv.n} sediment locks out clockwise-only play (${wins} win states)`,
      wins > 0 && cwReachable === 0, `cwReachable ${cwReachable}`);
    // Fiddling dooms: turn a needed stone forth and back and it
    // silts fast at its start rotation, short of its solution.
    const needy = lv.tiles.find((t) => !t.fixed && t.type !== 'basin'
      && P.portsOf(t, t.rot).join() !== P.portsOf(t, t.sol).join());
    const st = P.createState(lv);
    P.turn(st, needy.x, needy.y, 1);
    P.turn(st, needy.x, needy.y, -1);
    const refused = P.turn(st, needy.x, needy.y, 1);
    check(`bath ${lv.n} fiddling silts ${needy.name} fast`,
      !refused.ok && /silted up/.test(refused.message), refused.message);
  }
}

console.log(`bot: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
