# Devlog — The Bathkeeper's Aqueduct

## v0.4.0 — M4: the sealed rules unseal (2026-12-22)

Pressure, sediment and the overflow drain bind baths VII-XII,
each taught alone then combined: overflow VII The Steam Split
(par 8), sediment VIII The Quiet Hour (par 6, rest beat),
pressure IX The Long Oil Run (par 7), overflow+sediment X The
Ball Court Turns (par 8), pressure+sediment XI The Exedra
Cross (par 7, breather before the climax), all three XII The
Emperor's Bath (par 11). Baths VII and IX-XII were redesigned
around the rules: the old split-tee boards could never bind
overflow (a tee feeding two basins has no stray port for a
drain) and tree-shaped routes could never bind pressure (a
basin's path length never varied). Now the tempting clean
split fills every basin and floods at the sluice, the long
route reaches the basins too weak, and twice-turned stones
silt fast under a creeping crust.

Solver ablation proves every binding: overflow off drops par
8→4 on VII and X and 11→4 on XII; pressure off drops 7→4 on
IX, 7→3 on XI, 11→6 on XII; sediment locks out
clockwise-only play on VIII, X, XI and XII (no winning state
is reachable turning one way within the silt limit), and
fiddling a stone forth and back silts it fast short of its
solution. Plaque chips name each bound rule with its measure
(pressure in stones, sediment in turns); menu chips say where
each rule first binds; readouts name weak basins, flooding
tees and stones one turn from silting; a flooding tee sprays
where it stands.

Next: M5 PEAK graphics/menu max-out and the visual scorecard
(no category below 2, average at least 2.5), then the finale
release gate.

## v0.3.0 — M3: twelve baths, sawtooth second half (2026-12-22)

The full twelve baths are in. The second half paces as a
sawtooth: VII The Steam Split (sudatorium, par 8, two tees, the
far plunge by the long way round), VIII The Quiet Hour
(apodyterium, par 6 — a rest beat whose mortared drain already
faces the tee, teaching reading before turning), IX Oil and
Three Basins (unctorium, par 10, three basins around a mortared
cross), X The Ball Court Turns (sphaeristerium, par 8, two tees
facing opposite ways), XI The Exedra Cross (par 11, a four-way
mortared cross with all the work around it), XII The Emperor's
Bath (basilica thermarum, par 12, the widest hall: two tees, a
grand cross, three basins). Escalation is composition — split
count, stray ports, cross arms, route length — not bigger
numbers. Every par is BFS-solver-certified; no-input,
spam-one-stone and seeded random bots fail all twelve baths
(random 0.00% of 4000 trials each). Scrambles keep mixing
clockwise and counter-clockwise needs, and half-turn stones
start opposite their solution so no one-direction habit clears.

Each new hall relights the thermae (sudatorium steam-red,
apodyterium pale, unctorium oil-gold, sphaeristerium green
dusk, exedra rose, basilica deep twilight with braziers
highest). The menu tablet widens and compacts to carry twelve
mosaic bath cards in three rows at 1280x720 without scrolling.

Next: M4 unseals pressure, sediment and the overflow drain
into the deeper baths, each taught alone, then combined.

## v0.2.0 — M2: six baths, relit halls (2026-12-22)

Baths IV-VI join the thermae. IV The Long Arcade (laconicum,
par 8): a serpentine route that turns back on itself, its tee's
stray port given to the arcade drain, and two decoy grates
flanking the arcade run that swallow cleanly but fill nothing —
turning the run north-south is a clean, wrong answer the sluice
names by its dry basin. V Three Basins, Two Tees (natatio,
par 6): chained tees feed dawn, noon and dusk basins while an
east drain tempts the second tee into a clean route that leaves
the dusk basin dry. VI The Palaestra Cross (palaestra, par 7):
a mortared cross feeds every arm at once — athletes' basin,
victors' basin and the cross drain — beside a blind drain that
faces away and swallows nothing. Scrambles mix clockwise and
counter-clockwise needs so no one-direction habit clears a bath.

Each deeper hall relights the scene (sky, fog, sun, fill,
braziers, exposure): laconicum amber, natatio teal twilight,
palaestra violet. Bath I's hint now teaches right-click turning
back, which its par line needs. Menu cards compacted for six
baths; camera pulls back for the wider boards. Pars remain
BFS-solver-certified in tests; no-input, spam-one-stone and
seeded random bots fail every bath.

Next: M3 grows to twelve baths across the halls.

## v0.1.0 — M1 core build (2026-12-22; deployed live the same morning, Bath I playtested GO)

The sixtieth game, second 3D game of the loop. One readable verb:
**turn**. Click a carved travertine channel stone to rotate it
90 degrees; right-click or Shift+click turns it back; arrow keys
+ Space do the same from the keyboard. Each turn costs one of a
limited budget. Water flows truthfully from the spring — reached
channels run teal, open mouths spray — and the bronze sluice
lever commits: every basin reached and no leaks, or the failure
names the dry basin or the spraying stone and costs nothing.
S/A/B laurel ranks against solver-certified par.

Three baths ship in M1: The Cold Plunge (frigidarium, elbow
detour, par 5), Two Basins One Tee (tepidarium split, par 6) and
The Stray Port (caldarium: mortared cross, tee stray port into a
drain cap, par 6). A BFS solver over stone rotations certifies
every par in tests; no-input, spam-one-stone and seeded random
bots fail all three (random 0.00% / 4000 trials each).

The three depth systems are seeded at M1 — defined and
ablation-tested in `physics.js`, sealed as "?" chips in the UI:
pressure (flow weakens with path length), sediment (an
over-turned stone silts and locks) and the overflow drain (a
tee's stray port must face a drain). They bind baths VII-XII at
M4, where they are designed to collide: pressure begs the short
route, sediment punishes fiddling, the drain forces the tee.

Identity: Roman thermae at dusk — travertine stones with carved
grooves and bronze turning rings, mortar blobs on fixed stones,
procedural mosaic floor, aqueduct arches, cypress silhouettes,
terracotta roofs, steam over the basins, sunset key light and
teal water. Marble-plaque HUD, mosaic-chip bath cards, bronze
sluice lever, droplet turn pips, laurel rank stamps. WebAudio
stone-grind, splash and lyre-pluck win. Settings (sound, volume,
shake, reduce flashing) wired and persisted.

Next: the first milestone run creates the repo, uploads, enables
Pages and playtests Bath I live for the FUN gate; then M2 grows
to six baths.
