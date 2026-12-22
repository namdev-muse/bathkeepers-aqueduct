# The Bathkeeper's Aqueduct

A 3D Roman bathhouse channel-routing puzzle, built with Three.js
(0.160.0, pinned CDN import map, no build step). The thermae at
dusk: travertine channel stones with bronze turning rings, mosaic
floors, aqueduct arches, cypress silhouettes and steam over the
basins.

**Play:** https://namdev-muse.github.io/bathkeepers-aqueduct/

**v1.0.0 release** — twelve baths, three bound rules, solver-certified pars.

![The baths menu](docs/screenshots/menu-1280x720.png)
![Bath XII flowing clean](docs/screenshots/bath12-flowing-1280x720.png)

## How to play

One verb: **turn**. Click a carved channel stone to turn it
clockwise; right-click or Shift+click turns it counter-clockwise.
Arrow keys choose a stone, Space turns it, Shift+Space turns it
back. Each turn costs one of a limited turns budget; mortared
stones never turn, and every refusal is named and free.

Water flows truthfully from the spring through connected channels:
reached channels run teal, and an open mouth facing a blank wall
sprays. The stones never lie — and the solution is never shown.
Press **Enter** (or the bronze lever) to **open the sluice**: you
win iff every bath basin is reached and nothing leaks. A failed
sluice names the dry basin or the spraying stone and costs
nothing; keep turning while turns remain.

Rank is laurelled by turns to spare against par: **S** at par,
**A** one over, **B** beyond. `R` surveys the bath again free,
`P` pauses, `M` mutes.

## The baths (v1.0.0)

| Bath | Hall | Par | Budget |
| --- | --- | --- | --- |
| I. The Cold Plunge | The Frigidarium | 5 | 8 |
| II. Two Basins, One Tee | The Tepidarium | 6 | 9 |
| III. The Stray Port | The Caldarium | 6 | 9 |
| IV. The Long Arcade | The Laconicum | 8 | 11 |
| V. Three Basins, Two Tees | The Natatio | 6 | 9 |
| VI. The Palaestra Cross | The Palaestra | 7 | 10 |
| VII. The Steam Split | The Sudatorium | 8 | 11 |
| VIII. The Quiet Hour | The Apodyterium | 6 | 9 |
| IX. The Long Oil Run | The Unctorium | 7 | 10 |
| X. The Ball Court Turns | The Sphaeristerium | 8 | 11 |
| XI. The Exedra Cross | The Exedra | 7 | 10 |
| XII. The Emperor's Bath | The Basilica Thermarum | 11 | 14 |

Bath IV runs a long arcade past decoy grates that swallow
cleanly but fill nothing; V chains two tees into three basins
(dawn, noon, dusk) with an east drain tempting the second tee;
VI mortars a cross that feeds every arm at once — two basins
and a drain — beside a blind drain that faces away and
swallows nothing. Each deeper hall relights the thermae: the
laconicum bakes amber, the natatio cools toward teal twilight,
the palaestra goes violet with the braziers up.

The second half runs a sawtooth and binds the depth rules
below, each taught alone then combined: VII splits steam in
the sudatorium under the overflow drain, VIII rests in the
quiet apodyterium under sediment, IX runs the long oil route
under pressure, X binds overflow and sediment on the ball
court, XI binds pressure and sediment in the exedra, and XII
binds all three in the basilica thermarum — two tees, a grand
cross, two basins, par 11. Escalation is by composition and
by rules colliding, not bigger numbers alone.

Pars are certified by a BFS solver over stone rotations (tests
only, never shipped to players). No-input, spam-one-stone and
seeded random bots all fail every bath (random: under 0.2%
of 4000 trials per bath).

## The bound rules

From Bath VII the deeper baths bind three rules, named with
their measure on the marble plaque:

- **Pressure** (from IX) — flow weakens with distance; a basin
  reached beyond the pressure range stays too weak to fill.
  The long route is the trap; build the short run.
- **Sediment** (from VIII) — a stone turned twice silts fast
  and locks, crust creeping over the carving as its turns are
  spent. Commit; do not fiddle.
- **Overflow drain** (from VII) — every tee's stray port must
  face a drain cap, or the hall floods, even when the split
  looks clean and every basin fills.

They collide: pressure begs the short route, sediment
punishes fiddling with it, and the drain forces the tee's
hand. Solver ablation proves each rule is required where it
binds — switching pressure or overflow off drops the par,
and sediment locks out clockwise-only play entirely.

## Development

Static files, no build step. Serve the folder and open
`index.html`:

```sh
npm run serve        # python3 -m http.server 8981
npm test             # smoke + bot + tail-check
npm run render-check # headless browser check + size sweep
npm run screenshots  # capture the evidence set
```

`physics.js` is the pure deterministic sim (ports, flow/leak
evaluation, turn legality, sluice, ranks, depth-system rules —
no DOM, no `Math.random`); `game.js` is the bathhouse. Deep
links for playtests: `?level=N`, `?unlock=1` (not in the
player-facing UI).

## License

MIT — see [LICENSE](LICENSE).
