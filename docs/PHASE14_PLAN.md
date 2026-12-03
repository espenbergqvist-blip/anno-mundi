# Phase 14 plan — A world in motion

Started 3 December 2026, from Build Prompt v3 (`docs/BRIEF_V3.md`), Pillar D items 1, 4 and 5 and Pillar E items 1–6. Branch `phase-14a`, then `phase-14b`.

## In plain words
The 3D map stops being a still picture and starts living:
- **Real trees** instead of the simple shapes, by climate (conifers, broadleaf, palms, jungle).
- **Towns built from a kit** per architecture family (walls, gates, houses, markets, places of worship), that grow visibly with the town, show scaffolding while something is being built, and keep a landmark for the Great Cities.
- **Armies that move:** soldiers walk their route instead of jumping, with dust in dry lands, trails in snow, and boats when they cross rivers; banners with the realm's emblem.
- **Siege camps** around besieged towns: tents, siege engines, campfire smoke.
- **Ships** by region (dromons, cogs, longships, dhows, junks, outrigger canoes) that sail with a wake.
- **Weather and seasons:** snow fades in and out instead of switching; weather fronts; a seasonal colour; river mist, heat shimmer over deserts, northern lights in the far north.
- **The world remembers:** sacked towns show scorch and ruins, then rebuild over the following turns; prosperous land shows more fields, busier roads, fuller harbours; monuments stay on the map.
- **Event cinematics:** the camera flies to great moments (your capital taken, a coronation, a great city founded, a comet or an eclipse). You can skip them, and Settings can turn them off.
- **Small life:** birds over wetlands, herds on the steppe, fishing boats along coasts.

All of it is display only. The game rules and their results do not change.

## Decisions already made (owner, 1 December 2026)
- Free art under CC0 (for example Quaternius and Kenney models, Poly Haven textures) is allowed and credited in `docs/ASSET_LICENSES.md`.
- The look is realistic with a slightly painterly touch, not a copy of any commercial game.
- The download may grow to about 250 MB in total, loaded gradually so the game still starts quickly (today: about 33 MB).

## Owner decisions (3 December 2026)
1. **Split (a):** 14a "A living landscape" (tasks 1–7), then 14b "Things that move" (tasks 8–12).
2. **No samples (b):** build straight away in the agreed style; the owner judges the result.
3. **Cinematics (a):** on by default, 3–5 seconds, only for moments touching the player's realm and world events, skippable, with a Settings switch.

## Questions put to the owner (with recommendations)
1. **Split the phase?** It is the largest phase so far.
   - (a) **Recommended:** 14a "A living landscape": trees, towns from a kit, seasons and weather, ruins and prosperity. 14b "Things that move": marching armies, siege camps, ships with wakes, cinematics, birds and herds.
   - (b) One phase.
2. **Samples first?**
   - (a) **Recommended:** before building everything, I show you screenshots of one region (the Byzantine–Bulgarian border) in two or three looks, for example models with more or less detail and different colour grading. You choose one, then I roll it out.
   - (b) Build straight away in the agreed style and show you the result.
3. **Event cinematics:**
   - (a) **Recommended:** on by default; short (3–5 seconds); only for moments that touch your realm or world events; skippable with Escape or a click.
   - (b) Off by default.
   - (c) On for every great moment anywhere you can see.

## Assumptions (stated, not blocking)
- Only the 3D map gets the new art (you play in 3D; 2D stays the fallback). The 2D map gets simple equivalents: a siege-camp mark and ruined-town marks.
- Ruins and prosperity are read from the game state where the state already holds them. Otherwise they are kept outside the game state, like the Ledger, so the game's results stay identical.
- Models are loaded with three.js's own model loader, which is already part of the pinned three.js 0.186.1. No new npm package is needed.
- Every new effect has a cost limit per graphics setting (High, Medium, Low). Frame times are measured, not guessed.
- The slower worst frame at near zoom from the Phase 13a report is checked and fixed here, because this phase works on the same map code.

## Tasks (if split, 14a is 1–7, 14b is 8–12)
1. Plan (this file) and decisions.
2. (Samples: dropped by owner decision.)
3. Trees: CC0 tree models by climate, drawn many at once, with lower detail further away.
4. Town kit: modular pieces per architecture family (most-seen families first), growth with the town's level, scaffolding during building, Great City landmarks kept.
5. Seasons and weather: snow blends over several seconds, seasonal colour grade, weather fronts, river mist, heat shimmer, northern lights.
6. The world remembers: scorch and ruins after a sack, rebuilt over turns; fields, road traffic and harbour boats by prosperity; monuments stay.
7. Speed: the near-zoom worst frame; frame budgets per graphics setting; download size per setting.
8. Marching armies along their path, with dust, snow trails and river boats; banners with emblems; formations by troop type.
9. Siege camps.
10. Ships by region with wakes.
11. Event cinematics, skippable, with a Settings switch.
12. Birds, herds and fishing boats.
13. Tests, screenshots and short recordings, report, playtest checklist, `PROGRESS.md`.

## Acceptance
- The determinism suite is unchanged (presentation only).
- Every climate has trees; every architecture family has a kit town; every region's ships are present (tests and contact sheets).
- Panning averages at least 50 fps on the owner's M4 at High, with no frame worse than 50 ms at any zoom (or measured and explained against `main`).
- Total download stays at or under about 250 MB; the title screen still appears within 2 seconds.
- Cinematics can be skipped and switched off (browser test).
- Every new asset has a row in `docs/ASSET_LICENSES.md` with its licence checked.

## Phase 14b (started 3 December 2026, branch `phase-14b`, built on `phase-14a`)
The owner asked to continue with 14b on 3 December 2026; 14a waits for its playtest and stays unmerged until approved (as Phase 11 did while Phase 10 waited).

**Assumptions (stated, not blocking):**
- Marching uses the moves the game already logged this turn (players' and the computer's `MoveArmy` paths and the start-of-turn march plans), rebuilt in the worker for display; nothing is added to the game state.
- The game has no comets or eclipses. Display-only sky events for cinematics are added to `/data/presentation`: Halley's comet returns (1066, 1145, 1222, 1301, 1378, 1456) and the supernova of 1054, marked `estimated` ("model knowledge — needs verification").
- Cinematics play for: the player's capital taken (either way), a new ruler of the player's realm, the player's town becoming a Great City (tier 5+), world events, and sky events. At most one per turn, the most important first.
- Ships per region: dromons (Byzantine), cogs (Latin west), outrigger canoes (South-East Asia and Oceania) join longships, galleys, dhows and junks.
