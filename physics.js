// The Bathkeeper's Aqueduct v0.4.0 — pure deterministic sim.
// Turn the carved channel stones, carry the spring water to every
// bath basin with no leaks, then open the sluice. No DOM and no randomness in the sim: the browser animates, this file decides.
//
// Directions: 0 north, 1 east, 2 south, 3 west. A stone's ports at
// rotation 0 are listed in BASE_PORTS; turning clockwise adds 1
// (mod 4) to every port direction.
//
// Depth systems (seeded at M1, unsealed and bound into baths
// VII-XII at M4, each taught alone then combined):
//  - pressure: flow weakens with path length; a basin reached
//    beyond `rules.pressure` steps stays dry (too weak to fill).
//  - sediment: a stone turned `rules.sediment` times silts up and
//    locks; further turns are refused by name.
//  - overflow: a reached tee must face its stray port into a
//    drain cap, or the bath floods even with no open leak.
// They interact: pressure begs the short route, sediment punishes
// fiddling with that route, and the drain forces the tee's hand.

export const VERSION = '0.4.0';

export const DIRS = [
  { name: 'north', dx: 0, dy: -1 },
  { name: 'east', dx: 1, dy: 0 },
  { name: 'south', dx: 0, dy: 1 },
  { name: 'west', dx: -1, dy: 0 },
];
export const opposite = (d) => (d + 2) % 4;

export const BASE_PORTS = {
  straight: [3, 1], // west-east run
  elbow: [3, 0], // west-north bend
  tee: [3, 1, 0], // west-east run, stray port north
  cross: [0, 1, 2, 3],
  cap: [3], // drain cap: one mouth, swallows the flow
  basin: [3], // bath basin: one mouth, wants filling
};

export function portsOf(tile, rot = tile.rot) {
  return BASE_PORTS[tile.type].map((d) => (d + rot) % 4);
}

// ----------------------------------------------------------------
// Baths. `rot` is the scrambled start; `sol` (tests only, never
// rendered) is one solver-certified solution rotation. Pars are
// certified by the BFS solver in tests/bot.js, not by `sol`.
// rules: { pressure: null|steps, sediment: null|turns, overflow: bool }
// Baths I-VI bind no system; VII-XII bind them (see below).
export const LEVELS = [
  {
    n: 1, name: 'The Cold Plunge', hall: 'The Frigidarium',
    hint: 'Turn each stone so its carved channel carries the spring to the plunge basin. Right-click turns a stone back; leaks spray the truth.',
    w: 5, h: 4, spring: { x: 0, y: 1 }, par: 5, budget: 8,
    rules: { pressure: null, sediment: null, overflow: false },
    tiles: [
      { x: 0, y: 1, type: 'straight', rot: 1, sol: 0, name: 'the spring stone' },
      { x: 1, y: 1, type: 'elbow', rot: 2, sol: 3, name: 'the first bend' },
      { x: 1, y: 2, type: 'elbow', rot: 2, sol: 1, name: 'the east bend' },
      { x: 2, y: 2, type: 'straight', rot: 1, sol: 0, name: 'the south run' },
      { x: 3, y: 2, type: 'straight', rot: 1, sol: 0, name: 'the plunge run' },
      { x: 4, y: 2, type: 'basin', rot: 0, sol: 0, fixed: true, name: 'the cold plunge' },
    ],
  },
  {
    n: 2, name: 'Two Basins, One Tee', hall: 'The Tepidarium',
    hint: 'A tee stone splits the flow three ways. Feed the warm basin above and the deep basin below from one spring.',
    w: 6, h: 4, spring: { x: 0, y: 2 }, par: 6, budget: 9,
    rules: { pressure: null, sediment: null, overflow: false },
    tiles: [
      { x: 0, y: 2, type: 'straight', rot: 1, sol: 0, name: 'the spring stone' },
      { x: 1, y: 2, type: 'straight', rot: 1, sol: 0, name: 'the west run' },
      { x: 2, y: 2, type: 'tee', rot: 1, sol: 0, name: 'the splitting tee' },
      { x: 2, y: 1, type: 'straight', rot: 0, sol: 1, name: 'the north run' },
      { x: 2, y: 0, type: 'basin', rot: 3, sol: 3, fixed: true, name: 'the warm basin' },
      { x: 3, y: 2, type: 'elbow', rot: 2, sol: 3, name: 'the deep bend' },
      { x: 3, y: 3, type: 'elbow', rot: 0, sol: 1, name: 'the last bend' },
      { x: 4, y: 3, type: 'basin', rot: 0, sol: 0, fixed: true, name: 'the deep basin' },
    ],
  },
  {
    n: 3, name: 'The Stray Port', hall: 'The Caldarium',
    hint: 'Mortared stones never turn. Give the tee\u2019s stray port to a drain cap, or it will spray the hall.',
    w: 6, h: 4, spring: { x: 0, y: 1 }, par: 6, budget: 9,
    rules: { pressure: null, sediment: null, overflow: false },
    tiles: [
      { x: 0, y: 1, type: 'straight', rot: 0, sol: 0, fixed: true, name: 'the mortared spring run' },
      { x: 1, y: 1, type: 'cross', rot: 0, sol: 0, fixed: true, name: 'the mortared cross' },
      { x: 1, y: 0, type: 'cap', rot: 3, sol: 3, fixed: true, name: 'the north drain' },
      { x: 1, y: 2, type: 'cap', rot: 0, sol: 1, name: 'the south drain' },
      { x: 2, y: 1, type: 'tee', rot: 1, sol: 2, name: 'the caldarium tee' },
      { x: 2, y: 2, type: 'cap', rot: 2, sol: 1, name: 'the stray drain' },
      { x: 3, y: 1, type: 'elbow', rot: 2, sol: 3, name: 'the steam bend' },
      { x: 3, y: 2, type: 'elbow', rot: 0, sol: 1, name: 'the hot bend' },
      { x: 4, y: 2, type: 'straight', rot: 1, sol: 0, name: 'the hot run' },
      { x: 5, y: 2, type: 'basin', rot: 0, sol: 0, fixed: true, name: 'the hot basin' },
    ],
  },

  {
    n: 4, name: 'The Long Arcade', hall: 'The Laconicum',
    hint: 'The arcade runs long and turns back on itself. The drains flanking the run swallow cleanly \u2014 but they are not the basin.',
    w: 7, h: 4, spring: { x: 0, y: 2 }, par: 8, budget: 11,
    rules: { pressure: null, sediment: null, overflow: false },
    tiles: [
      { x: 0, y: 2, type: 'straight', rot: 1, sol: 0, name: 'the spring stone' },
      { x: 1, y: 2, type: 'elbow', rot: 3, sol: 0, name: 'the arcade bend' },
      { x: 1, y: 1, type: 'straight', rot: 1, sol: 1, fixed: true, name: 'the mortared rise' },
      { x: 1, y: 0, type: 'elbow', rot: 2, sol: 2, fixed: true, name: 'the mortared high bend' },
      { x: 2, y: 0, type: 'tee', rot: 3, sol: 2, name: 'the arcade tee' },
      { x: 2, y: 1, type: 'cap', rot: 1, sol: 1, fixed: true, name: 'the arcade drain' },
      { x: 3, y: 0, type: 'elbow', rot: 2, sol: 3, name: 'the far bend' },
      { x: 3, y: 1, type: 'straight', rot: 1, sol: 1, fixed: true, name: 'the mortared fall' },
      { x: 3, y: 2, type: 'elbow', rot: 2, sol: 1, name: 'the return bend' },
      { x: 4, y: 1, type: 'cap', rot: 3, sol: 3, fixed: true, name: 'the north grate' },
      { x: 4, y: 2, type: 'straight', rot: 1, sol: 0, name: 'the arcade run' },
      { x: 4, y: 3, type: 'cap', rot: 1, sol: 1, fixed: true, name: 'the south grate' },
      { x: 5, y: 2, type: 'elbow', rot: 2, sol: 3, name: 'the plunge bend' },
      { x: 5, y: 3, type: 'elbow', rot: 0, sol: 1, name: 'the basin bend' },
      { x: 6, y: 3, type: 'basin', rot: 0, sol: 0, fixed: true, name: 'the laconicum basin' },
    ],
  },
  {
    n: 5, name: 'Three Basins, Two Tees', hall: 'The Natatio',
    hint: 'Two tees, three basins. A drain that swallows cleanly is still not a basin \u2014 mind which mouths want filling.',
    w: 6, h: 5, spring: { x: 0, y: 2 }, par: 6, budget: 9,
    rules: { pressure: null, sediment: null, overflow: false },
    tiles: [
      { x: 0, y: 2, type: 'straight', rot: 0, sol: 0, name: 'the spring stone' },
      { x: 1, y: 2, type: 'tee', rot: 3, sol: 0, name: 'the first tee' },
      { x: 1, y: 1, type: 'straight', rot: 1, sol: 1, fixed: true, name: 'the mortared dawn rise' },
      { x: 1, y: 0, type: 'basin', rot: 3, sol: 3, fixed: true, name: 'the dawn basin' },
      { x: 2, y: 2, type: 'straight', rot: 1, sol: 0, name: 'the west run' },
      { x: 3, y: 2, type: 'straight', rot: 0, sol: 0, fixed: true, name: 'the mortared middle run' },
      { x: 4, y: 2, type: 'tee', rot: 1, sol: 3, name: 'the second tee' },
      { x: 4, y: 1, type: 'straight', rot: 0, sol: 1, name: 'the noon rise' },
      { x: 4, y: 0, type: 'basin', rot: 3, sol: 3, fixed: true, name: 'the noon basin' },
      { x: 4, y: 3, type: 'straight', rot: 2, sol: 1, name: 'the dusk fall' },
      { x: 4, y: 4, type: 'basin', rot: 1, sol: 1, fixed: true, name: 'the dusk basin' },
      { x: 5, y: 2, type: 'cap', rot: 0, sol: 0, fixed: true, name: 'the east drain' },
    ],
  },
  {
    n: 6, name: 'The Palaestra Cross', hall: 'The Palaestra',
    hint: 'The mortared cross feeds every arm at once \u2014 basin, basin and drain alike. A grate that faces away swallows nothing.',
    w: 7, h: 4, spring: { x: 0, y: 2 }, par: 7, budget: 10,
    rules: { pressure: null, sediment: null, overflow: false },
    tiles: [
      { x: 0, y: 2, type: 'straight', rot: 0, sol: 0, name: 'the spring stone' },
      { x: 1, y: 2, type: 'straight', rot: 0, sol: 0, fixed: true, name: 'the mortared approach' },
      { x: 2, y: 2, type: 'tee', rot: 2, sol: 0, name: 'the palaestra tee' },
      { x: 2, y: 1, type: 'cap', rot: 3, sol: 3, fixed: true, name: 'the north drain' },
      { x: 2, y: 3, type: 'cap', rot: 2, sol: 2, fixed: true, name: 'the blind drain' },
      { x: 3, y: 2, type: 'cross', rot: 0, sol: 0, fixed: true, name: 'the palaestra cross' },
      { x: 3, y: 1, type: 'straight', rot: 0, sol: 1, name: 'the athletes\u2019 rise' },
      { x: 3, y: 0, type: 'basin', rot: 3, sol: 3, fixed: true, name: 'the athletes\u2019 basin' },
      { x: 3, y: 3, type: 'cap', rot: 0, sol: 1, name: 'the cross drain' },
      { x: 4, y: 1, type: 'cap', rot: 3, sol: 3, fixed: true, name: 'the east grate' },
      { x: 4, y: 2, type: 'elbow', rot: 2, sol: 3, name: 'the victors\u2019 bend' },
      { x: 4, y: 3, type: 'elbow', rot: 2, sol: 1, name: 'the laurel bend' },
      { x: 5, y: 3, type: 'straight', rot: 1, sol: 0, name: 'the victors\u2019 run' },
      { x: 6, y: 3, type: 'basin', rot: 0, sol: 0, fixed: true, name: 'the victors\u2019 basin' },
    ],
  },

  // Depth baths (M4): the three sealed systems unseal and bind
  // VII-XII, each taught alone then combined. Overflow VII,
  // sediment VIII, pressure IX, overflow+sediment X,
  // pressure+sediment XI, all three XII. Every binding is proven
  // by solver ablation in tests/bot.js: switching a bound system
  // off drops the par (overflow/pressure) or reopens the
  // clockwise-only line that sediment locks out.
  // Overflow design note: a tee that splits cleanly to two routes
  // still floods — its stray port must face a drain cap. The
  // tempting split is always available and always floods; the
  // correct line gives the stray port to a drain and routes the
  // basins through crosses. Pressure design note: the long route
  // reaches the basins too weak; only the short run fills them.
  {
    n: 7, name: 'The Steam Split', hall: 'The Sudatorium',
    hint: 'The overflow drain binds here: every tee\u2019s stray port must face a drain cap, or the hall floods \u2014 even when the split looks clean.',
    w: 6, h: 5, spring: { x: 0, y: 3 }, par: 8, budget: 11,
    rules: { pressure: null, sediment: null, overflow: true },
    tiles: [
      { x: 1, y: 0, type: 'basin', rot: 3, sol: 3, fixed: true, name: 'the vapour basin' },
      { x: 3, y: 0, type: 'basin', rot: 3, sol: 3, fixed: true, name: 'the sweat plunge' },
      { x: 0, y: 1, type: 'cap', rot: 2, sol: 2, fixed: true, name: 'the west drain' },
      { x: 1, y: 1, type: 'cross', rot: 0, sol: 0, fixed: true, name: 'the steam cross' },
      { x: 2, y: 1, type: 'straight', rot: 1, sol: 0, name: 'the cross link' },
      { x: 3, y: 1, type: 'cross', rot: 0, sol: 0, fixed: true, name: 'the plunge cross' },
      { x: 4, y: 1, type: 'cap', rot: 0, sol: 0, fixed: true, name: 'the east drain' },
      { x: 0, y: 2, type: 'cap', rot: 2, sol: 2, fixed: true, name: 'the west grate' },
      { x: 1, y: 2, type: 'tee', rot: 1, sol: 0, name: 'the steam tee' },
      { x: 2, y: 2, type: 'cap', rot: 0, sol: 0, fixed: true, name: 'the middle drain' },
      { x: 0, y: 3, type: 'straight', rot: 1, sol: 0, name: 'the spring stone' },
      { x: 1, y: 3, type: 'tee', rot: 0, sol: 2, name: 'the sudatorium tee' },
      { x: 2, y: 3, type: 'straight', rot: 1, sol: 0, name: 'the east run' },
      { x: 3, y: 3, type: 'elbow', rot: 1, sol: 0, name: 'the rising bend' },
      { x: 3, y: 2, type: 'straight', rot: 1, sol: 1, fixed: true, name: 'the mortared rise' },
      { x: 1, y: 4, type: 'cap', rot: 2, sol: 1, name: 'the sudatorium drain' },
    ],
  },
  {
    n: 8, name: 'The Quiet Hour', hall: 'The Apodyterium',
    hint: 'Sediment binds here: a stone turned twice silts fast and locks. The mortared drain already faces the tee \u2014 turn each stone once, and turn it true.',
    w: 5, h: 3, spring: { x: 0, y: 1 }, par: 6, budget: 9,
    rules: { pressure: null, sediment: 2, overflow: false },
    tiles: [
      { x: 0, y: 1, type: 'straight', rot: 1, sol: 0, name: 'the spring stone' },
      { x: 1, y: 1, type: 'elbow', rot: 2, sol: 3, name: 'the quiet bend' },
      { x: 1, y: 2, type: 'elbow', rot: 0, sol: 1, name: 'the low bend' },
      { x: 2, y: 2, type: 'tee', rot: 1, sol: 0, name: 'the apodyterium tee' },
      { x: 2, y: 1, type: 'cap', rot: 3, sol: 3, fixed: true, name: 'the mortared drain' },
      { x: 3, y: 2, type: 'straight', rot: 1, sol: 0, name: 'the east run' },
      { x: 3, y: 1, type: 'cap', rot: 3, sol: 3, fixed: true, name: 'the north grate' },
      { x: 4, y: 2, type: 'elbow', rot: 3, sol: 0, name: 'the basin bend' },
      { x: 4, y: 1, type: 'basin', rot: 3, sol: 3, fixed: true, name: 'the changing-room basin' },
    ],
  },
  {
    n: 9, name: 'The Long Oil Run', hall: 'The Unctorium',
    hint: 'Pressure binds here: flow weakens with distance, and the long oil run reaches the basins too weak to fill them. Build the short run.',
    w: 8, h: 5, spring: { x: 0, y: 3 }, par: 7, budget: 10,
    rules: { pressure: 8, sediment: null, overflow: false },
    tiles: [
      { x: 1, y: 2, type: 'elbow', rot: 3, sol: 2, name: 'the long bend' },
      { x: 2, y: 2, type: 'straight', rot: 0, sol: 0, fixed: true, name: 'the mortared oil run' },
      { x: 3, y: 2, type: 'straight', rot: 0, sol: 0, fixed: true, name: 'the mortared high run' },
      { x: 4, y: 2, type: 'straight', rot: 0, sol: 0, fixed: true, name: 'the mortared vault run' },
      { x: 5, y: 2, type: 'elbow', rot: 0, sol: 3, name: 'the falling bend' },
      { x: 6, y: 2, type: 'basin', rot: 3, sol: 3, fixed: true, name: 'the unguent basin' },
      { x: 0, y: 3, type: 'straight', rot: 1, sol: 0, name: 'the spring stone' },
      { x: 1, y: 3, type: 'tee', rot: 0, sol: 2, name: 'the oil tee' },
      { x: 2, y: 3, type: 'straight', rot: 1, sol: 0, name: 'the short run' },
      { x: 3, y: 3, type: 'straight', rot: 1, sol: 0, name: 'the middle run' },
      { x: 4, y: 3, type: 'straight', rot: 1, sol: 0, name: 'the basin run' },
      { x: 5, y: 3, type: 'tee', rot: 1, sol: 2, name: 'the strigil tee' },
      { x: 6, y: 3, type: 'cross', rot: 0, sol: 0, fixed: true, name: 'the oil cross' },
      { x: 7, y: 3, type: 'basin', rot: 0, sol: 0, fixed: true, name: 'the strigil basin' },
      { x: 1, y: 4, type: 'cap', rot: 1, sol: 1, fixed: true, name: 'the oil drain' },
      { x: 5, y: 4, type: 'cap', rot: 1, sol: 1, fixed: true, name: 'the strigil drain' },
      { x: 6, y: 4, type: 'cap', rot: 1, sol: 1, fixed: true, name: 'the cross drain' },
    ],
  },
  {
    n: 10, name: 'The Ball Court Turns', hall: 'The Sphaeristerium',
    hint: 'Overflow and sediment together: every tee must give its stray port to a drain, and a stone turned twice silts fast. Commit \u2014 do not fiddle.',
    w: 6, h: 5, spring: { x: 0, y: 1 }, par: 8, budget: 11,
    rules: { pressure: null, sediment: 2, overflow: true },
    tiles: [
      { x: 1, y: 0, type: 'cap', rot: 0, sol: 3, name: 'the high drain' },
      { x: 0, y: 1, type: 'straight', rot: 1, sol: 0, name: 'the spring stone' },
      { x: 1, y: 1, type: 'tee', rot: 2, sol: 0, name: 'the second court tee' },
      { x: 2, y: 1, type: 'straight', rot: 1, sol: 0, name: 'the court run' },
      { x: 3, y: 1, type: 'elbow', rot: 2, sol: 3, name: 'the turning bend' },
      { x: 0, y: 2, type: 'cap', rot: 2, sol: 2, fixed: true, name: 'the west grate' },
      { x: 1, y: 2, type: 'tee', rot: 3, sol: 2, name: 'the first court tee' },
      { x: 2, y: 2, type: 'cap', rot: 0, sol: 0, fixed: true, name: 'the court drain' },
      { x: 3, y: 2, type: 'straight', rot: 1, sol: 1, fixed: true, name: 'the mortared fall' },
      { x: 0, y: 3, type: 'cap', rot: 2, sol: 2, fixed: true, name: 'the west drain' },
      { x: 1, y: 3, type: 'cross', rot: 0, sol: 0, fixed: true, name: 'the court cross' },
      { x: 2, y: 3, type: 'straight', rot: 1, sol: 0, name: 'the cross link' },
      { x: 3, y: 3, type: 'cross', rot: 0, sol: 0, fixed: true, name: 'the champions\u2019 cross' },
      { x: 4, y: 3, type: 'cap', rot: 0, sol: 0, fixed: true, name: 'the east drain' },
      { x: 1, y: 4, type: 'basin', rot: 1, sol: 1, fixed: true, name: 'the players\u2019 basin' },
      { x: 3, y: 4, type: 'basin', rot: 1, sol: 1, fixed: true, name: 'the champions\u2019 basin' },
    ],
  },
  {
    n: 11, name: 'The Exedra Cross', hall: 'The Exedra',
    hint: 'Pressure and sediment: the long way round reaches the basins too weak, and twice-turned stones silt fast. Shorten the route, and turn true.',
    w: 8, h: 5, spring: { x: 0, y: 3 }, par: 7, budget: 10,
    rules: { pressure: 8, sediment: 2, overflow: false },
    tiles: [
      { x: 1, y: 2, type: 'elbow', rot: 2, sol: 2, fixed: true, name: 'the mortared long bend' },
      { x: 2, y: 2, type: 'straight', rot: 0, sol: 0, fixed: true, name: 'the mortared low run' },
      { x: 3, y: 2, type: 'straight', rot: 1, sol: 0, name: 'the exedra run' },
      { x: 4, y: 2, type: 'straight', rot: 0, sol: 0, fixed: true, name: 'the mortared alcove run' },
      { x: 5, y: 2, type: 'elbow', rot: 3, sol: 3, fixed: true, name: 'the mortared falling bend' },
      { x: 6, y: 2, type: 'basin', rot: 3, sol: 3, fixed: true, name: 'the alcove basin' },
      { x: 0, y: 3, type: 'straight', rot: 1, sol: 0, name: 'the spring stone' },
      { x: 1, y: 3, type: 'tee', rot: 3, sol: 2, name: 'the exedra tee' },
      { x: 2, y: 3, type: 'straight', rot: 1, sol: 0, name: 'the short run' },
      { x: 3, y: 3, type: 'straight', rot: 1, sol: 0, name: 'the middle run' },
      { x: 4, y: 3, type: 'straight', rot: 1, sol: 0, name: 'the basin run' },
      { x: 5, y: 3, type: 'tee', rot: 1, sol: 2, name: 'the alcove tee' },
      { x: 6, y: 3, type: 'cross', rot: 0, sol: 0, fixed: true, name: 'the exedra cross' },
      { x: 7, y: 3, type: 'basin', rot: 0, sol: 0, fixed: true, name: 'the exedra basin' },
      { x: 1, y: 4, type: 'cap', rot: 0, sol: 1, name: 'the exedra drain' },
      { x: 5, y: 4, type: 'cap', rot: 1, sol: 1, fixed: true, name: 'the mortared alcove drain' },
      { x: 6, y: 4, type: 'cap', rot: 1, sol: 1, fixed: true, name: 'the cross drain' },
    ],
  },
  {
    n: 12, name: 'The Emperor\u2019s Bath', hall: 'The Basilica Thermarum',
    hint: 'Every rule binds in the emperor\u2019s hall: pressure, sediment and the overflow drain. The clean-looking split floods; the long way round runs weak.',
    w: 8, h: 5, spring: { x: 0, y: 3 }, par: 11, budget: 14,
    rules: { pressure: 8, sediment: 2, overflow: true },
    tiles: [
      { x: 1, y: 2, type: 'elbow', rot: 2, sol: 2, fixed: true, name: 'the mortared long bend' },
      { x: 2, y: 2, type: 'straight', rot: 0, sol: 0, fixed: true, name: 'the mortared high run' },
      { x: 3, y: 2, type: 'straight', rot: 0, sol: 0, fixed: true, name: 'the mortared basilica run' },
      { x: 4, y: 2, type: 'straight', rot: 0, sol: 0, fixed: true, name: 'the mortared vault run' },
      { x: 5, y: 2, type: 'elbow', rot: 3, sol: 3, fixed: true, name: 'the mortared falling bend' },
      { x: 6, y: 2, type: 'basin', rot: 3, sol: 3, fixed: true, name: 'the vault basin' },
      { x: 0, y: 3, type: 'straight', rot: 1, sol: 0, name: 'the spring stone' },
      { x: 1, y: 3, type: 'tee', rot: 0, sol: 2, name: 'the grand tee' },
      { x: 2, y: 3, type: 'straight', rot: 1, sol: 0, name: 'the short run' },
      { x: 3, y: 3, type: 'straight', rot: 1, sol: 0, name: 'the grand run' },
      { x: 4, y: 3, type: 'straight', rot: 1, sol: 0, name: 'the basin run' },
      { x: 5, y: 3, type: 'tee', rot: 0, sol: 2, name: 'the lower tee' },
      { x: 6, y: 3, type: 'cross', rot: 0, sol: 0, fixed: true, name: 'the grand cross' },
      { x: 7, y: 3, type: 'basin', rot: 0, sol: 0, fixed: true, name: 'the emperor\u2019s basin' },
      { x: 1, y: 4, type: 'cap', rot: 2, sol: 1, name: 'the grand drain' },
      { x: 5, y: 4, type: 'cap', rot: 3, sol: 1, name: 'the lower drain' },
      { x: 6, y: 4, type: 'cap', rot: 1, sol: 1, fixed: true, name: 'the cross drain' },
    ],
  },
];

export const SYSTEMS = [
  { id: 'pressure', name: 'Pressure', blurb: 'Flow weakens with distance; a far basin needs the short route.' },
  { id: 'sediment', name: 'Sediment', blurb: 'A stone turned too often silts up and locks fast.' },
  { id: 'overflow', name: 'Overflow drain', blurb: 'A tee\u2019s stray port must face a drain, or the hall floods.' },
];

export function tileAt(level, x, y) {
  return level.tiles.find((t) => t.x === x && t.y === y) || null;
}

export function createState(level) {
  return {
    level,
    rots: level.tiles.map((t) => t.rot),
    turnCounts: level.tiles.map(() => 0),
    turnsUsed: 0,
    opened: false,
    won: false,
    rank: null,
  };
}

export function cloneState(state) {
  return {
    level: state.level,
    rots: [...state.rots],
    turnCounts: [...state.turnCounts],
    turnsUsed: state.turnsUsed,
    opened: state.opened,
    won: state.won,
    rank: state.rank,
  };
}

// Truthful flow evaluation. Water enters from the spring west of
// level.spring and spreads through matching ports. Returns the
// reached tile indexes with path distances, every leak (tile index
// + direction, or index -1 for the spring mouth itself), basin
// status, and overflow floods. This is shown to the player as-is:
// it is the truth of the current stones, never the solution.
export function evaluate(state) {
  const { level } = state;
  const index = new Map(level.tiles.map((t, i) => [`${t.x},${t.y}`, i]));
  const reached = new Map(); // tile index -> path distance in stones
  const leaks = [];
  const entry = index.get(`${level.spring.x},${level.spring.y}`);
  if (entry === undefined || !portsOf(level.tiles[entry], state.rots[entry]).includes(3)) {
    leaks.push({ tile: -1, dir: 1, name: 'the spring mouth' });
  } else {
    reached.set(entry, 1);
    const queue = [entry];
    while (queue.length) {
      const i = queue.shift();
      const t = level.tiles[i];
      for (const d of portsOf(t, state.rots[i])) {
        if (i === entry && d === 3) continue; // the spring itself
        const nx = t.x + DIRS[d].dx;
        const ny = t.y + DIRS[d].dy;
        const j = index.get(`${nx},${ny}`);
        if (j === undefined) {
          leaks.push({ tile: i, dir: d, name: t.name });
          continue;
        }
        if (!portsOf(level.tiles[j], state.rots[j]).includes(opposite(d))) {
          leaks.push({ tile: i, dir: d, name: t.name });
          continue;
        }
        if (!reached.has(j)) {
          reached.set(j, reached.get(i) + 1);
          queue.push(j);
        }
      }
    }
  }
  const basins = [];
  level.tiles.forEach((t, i) => {
    if (t.type !== 'basin') return;
    const dist = reached.get(i);
    let status = 'dry';
    if (dist !== undefined) {
      status = (level.rules.pressure !== null && dist > level.rules.pressure)
        ? 'weak' : 'filled';
    }
    basins.push({ tile: i, name: t.name, dist: dist ?? null, status });
  });
  const floods = [];
  if (level.rules.overflow) {
    level.tiles.forEach((t, i) => {
      if (t.type !== 'tee' || !reached.has(i)) return;
      const drains = portsOf(t, state.rots[i]).some((d) => {
        const j = index.get(`${t.x + DIRS[d].dx},${t.y + DIRS[d].dy}`);
        return j !== undefined && level.tiles[j].type === 'cap'
          && portsOf(level.tiles[j], state.rots[j]).includes(opposite(d));
      });
      if (!drains) floods.push({ tile: i, name: t.name });
    });
  }
  const win = leaks.length === 0 && floods.length === 0
    && basins.length > 0 && basins.every((b) => b.status === 'filled');
  return { reached, leaks, basins, floods, win };
}

export function rankFor(level, turnsUsed) {
  if (turnsUsed <= level.par) return 'S';
  if (turnsUsed === level.par + 1) return 'A';
  return 'B';
}

// Turn one stone. dir: +1 clockwise, -1 counter-clockwise.
// Refusals are named and free: mortared, silted, budget spent,
// sluice already opened, nothing there.
export function turn(state, x, y, dir = 1) {
  const { level } = state;
  const i = level.tiles.findIndex((t) => t.x === x && t.y === y);
  if (i < 0) return { ok: false, message: 'There is no channel stone there.' };
  const t = level.tiles[i];
  if (state.opened) {
    return { ok: false, message: 'The sluice is open. Survey the bath again to turn stones.' };
  }
  if (t.type === 'basin') {
    return { ok: false, message: `${cap1(t.name)} is set in marble and never turns.` };
  }
  if (t.fixed) {
    return { ok: false, message: `${cap1(t.name)} is mortared fast and will not turn.` };
  }
  if (level.rules.sediment !== null && state.turnCounts[i] >= level.rules.sediment) {
    return { ok: false, message: `${cap1(t.name)} has silted up and locked. Restart the bath to clear it.` };
  }
  if (state.turnsUsed >= level.budget) {
    return { ok: false, message: 'No turns remain. Open the sluice, or survey the bath again.' };
  }
  state.rots[i] = (state.rots[i] + (dir >= 0 ? 1 : 3)) % 4;
  state.turnCounts[i] += 1;
  state.turnsUsed += 1;
  const silted = level.rules.sediment !== null
    && state.turnCounts[i] >= level.rules.sediment;
  return {
    ok: true, tile: i, rot: state.rots[i], silted,
    message: silted
      ? `${cap1(t.name)} turns \u2014 and silts fast behind it.`
      : `${cap1(t.name)} turns ${dir >= 0 ? 'clockwise' : 'counter-clockwise'}.`,
  };
}

// Commit. Win iff every basin is filled and nothing leaks or
// floods. A failed sluice names the first fault and costs nothing:
// the player keeps turning while turns remain.
export function openSluice(state) {
  const ev = evaluate(state);
  if (!ev.win) {
    let message;
    const weak = ev.basins.find((b) => b.status === 'weak');
    const dry = ev.basins.find((b) => b.status === 'dry');
    if (ev.floods.length) {
      message = `The sluice opens and ${ev.floods[0].name} floods the hall \u2014 its stray port wants a drain.`;
    } else if (ev.leaks.length) {
      const leak = ev.leaks[0];
      message = leak.tile < 0
        ? 'The sluice opens and the spring sprays the wall \u2014 no channel faces it.'
        : `The sluice opens and water sprays from ${leak.name} to the ${DIRS[leak.dir].name}.`;
    } else if (weak) {
      message = `The sluice opens, but the flow reaches ${weak.name} too weak to fill it. Shorten the route.`;
    } else if (dry) {
      message = `The sluice opens, but ${dry.name} stays dry.`;
    } else {
      message = 'The sluice opens, but the bath is not ready.';
    }
    return { ok: false, message, evaluation: ev };
  }
  state.opened = true;
  state.won = true;
  state.rank = rankFor(state.level, state.turnsUsed);
  return {
    ok: true, rank: state.rank, evaluation: ev,
    message: `Every basin fills clean. Rank ${state.rank} \u2014 the bathkeeper approves.`,
  };
}

function cap1(s) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}
