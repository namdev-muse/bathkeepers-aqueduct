# Devlog — The Bathkeeper's Aqueduct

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
