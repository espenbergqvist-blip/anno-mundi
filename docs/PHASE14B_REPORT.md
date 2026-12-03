# Phase 14b report — A world in motion, part 2: things that move

Built 3 December 2026 on the `phase-14b` branch, which sits on top of `phase-14a` (14a still waits for your playtest). Plan: `docs/PHASE14_PLAN.md`. Playtest: `docs/PLAYTEST_PHASE_14B.md`. Pictures: `docs/mockups/phase14b/`.

## Your decisions
- **Cinematics** are on by default and play only for your own realm's great moments and for world events. They last a few seconds, can be skipped with Escape or a click, and can be switched off in Settings.

## What was built
- **Marching armies.** Armies and fleets now walk the route they took instead of jumping. This works for your moves and the computer's alike.
  - Each walk takes 1–4 seconds, and the army faces the way it goes.
  - Dust rises on dry ground, and armies leave dark marks in snow.
  - Armies cross rivers on a small boat.
  - Marching fleets leave a wake.
  - Flags always face the camera and carry the realm's emblem.
  - Formations by troop type already existed from an earlier phase.
  - Picture: `marching.jpg`.
- **Siege camps.** A besieged town is ringed by the besiegers' camp:
  - tents and round pavilions with pennants in their colour;
  - smoking campfires;
  - two or three siege engines facing the walls.
  - Close in, the red warning ring fades so the camp shows.
  - Picture: `siege_camp.jpg`.
- **Ships by region.** Dromons for Byzantium, cogs for the Latin west, and outrigger canoes for South-East Asia and the Pacific. They join the longships, galleys, dhows and junks already in the game. Fleets and trade ships both use them, and moving ships leave foam wakes.
  - Pictures: `ships_bosporus.jpg`, `ships_gallery.jpg`, `trade_ships.jpg`.
- **Birds, herds and fishing boats**, close in only:
  - flocks of birds over marshes, river mouths and coasts;
  - herds of horses, cattle and sheep on steppe and grassland;
  - fishing boats off coastal towns.
  - Pictures: `nile_delta_birds.jpg`, `wetland_birds.jpg`, `steppe_herds.jpg`, `grassland_herds.jpg`, `fishing_coast.jpg`.
- **Event cinematics.** After a turn, the camera may fly to the one great moment of that turn. It shows black bars at the top and bottom and a caption, and the turn summary waits until it ends. In order of importance:
  1. your capital taken, or a capital you took;
  2. a new ruler of your realm;
  3. your town becoming a great city;
  4. a world event;
  5. a comet or new star in the sky.
  - The sky events are Halley's comet in 1066, 1145, 1222, 1301, 1378 and 1456, and the new star of 1054. These years are from my own knowledge, marked "estimated — needs verification" in the data.
  - Pictures: `cinematic_comet.jpg`, `cinematic_schism.jpg`.

## Test results
- **Unit tests:** 587 of 587 pass (568 in 14a). New tests cover:
  - the walked routes;
  - river crossings;
  - ship kinds by region;
  - wildlife places;
  - which cinematic is picked (priority order, comet years, observers).
- **Browser tests:** 45 tests; the full run gave 44 passes. The one failure was the known family-tree timing check (opens in under 1.5 s). It took 2.2 s while other browsers ran at the same time, and passes when run on its own.
  - The 3D map test now also checks that an army walks after an order, and that a cinematic can be skipped with Escape and with a click.
  - It also checks that the Settings switch for cinematics is there and on by default.
- **Data, lint, types, formatting:** all clean.
- **Determinism:** no game rule changed and the save format is unchanged (still 14). The fingerprint (golden hash) is unchanged from 14a.

## Speed (brief §10), measured on your M4
| | 13b (`main`) | 14a | 14b | Target |
|---|---|---|---|---|
| Panning, mid zoom | 44.0 fps, worst 28 ms | 43.8 fps, worst 28 ms | 45.2 fps, worst 28 ms | 50 fps |
| Panning, near zoom | 43.5 fps, worst 33 ms | 43.2 fps, worst 30 ms | 44.9 fps, worst 27 ms | 50 fps, no frame over 50 ms |
| First load at 50 Mbit/s | 2.7 s | 1.3–4.6 s | 2.9 s | under 8 s (plan: title in 2 s) |
| Game code (compressed) | 2.01 MB | 2.02 MB | 2.03 MB | 3 MB |

- **14b costs nothing measurable.** The differences against 14a are within run-to-run noise.
- **Panning is still under 50 fps, as it has been since before Phase 14.**
- **No new pictures or models were downloaded.** Every new thing (ships, tents, engines, birds, herds, dust) is drawn by the game's own code, so the download size is unchanged.

## Known issues and honest notes
- **Marshes are rare on the map**, so wetland birds show in few places. Coasts and river mouths have more.
- **Birds look thin side-on** (they are simple shapes).
- **Pacific fleets use a single outrigger canoe.** The data describes double canoes.
- The fishing boats are rebuilt whenever the town markers change. This is a small cost; it did not show in the measurements.
- **Cinematics are rare in the first decades.** Most of them need a war, a new ruler or a great city. The playtest checklist gives a copy-paste line to see one straight away.
- **A walk is only shown when the army was drawn where its route starts.** After loading a save, or for an army that just came into view, it appears in place as before.
- The flaky "usable at 200%" browser test from 14a is unchanged.
- The 14a look notes still apply: autumn contrast, and weather fronts versus cloud shadows.

## Deviations from the brief and plan
- **No short recordings**, only screenshots. A recording of a moving army would need a video tool that is not in the pinned stack.
- I checked a note about **fleets in port being drawn on the town centre**: it was wrong. Fleets always stand on the sea tile beside the town, so nothing needed changing.
- **No new npm packages.** No data file was deleted or bulk-rewritten.
- **No new outside assets:**
  - the only new data file is `data/presentation/cinematics.json` (sky events and the places of world events), checked by `validate-data`;
  - `docs/ASSET_LICENSES.md` needs no new rows.
- Screenshots are JPEG, as in 14a.

## Next
When you write **approved**, I will merge 14a and 14b to `main`, tag `phase-14a` and `phase-14b`, and deploy. You can approve them together after playtesting this branch, which contains both. Phase 15 follows, per Build Prompt v3.
