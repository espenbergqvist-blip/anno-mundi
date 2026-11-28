# Phase 1 report — The world on screen

Date: 28 November 2026 · Status: **built and passing locally; waiting for GitHub login, first deployment, the owner's playtest and "approved"**

## What was built

You can now open the game in a browser and see the whole inhabited world in 1000 CE:

- **The map:** 720 × 256 tiles (184,320) baked from open data: Natural Earth coastlines, lakes, rivers, glaciers and wetlands; NOAA ETOPO 2022 elevation; Köppen-Geiger climate. There are 16 terrain types, rivers along tile edges, and the darkest blue marks open ocean that will need deep-water ships. The map wraps east–west with no seam.
- **Moving around:** drag or WASD/arrow keys to pan, mouse wheel or +/− to zoom, click the minimap to jump. Zooming in adds terrain symbols and a grid.
- **50 anchor cities** on every inhabited continent. Click one to see its names, owner in 1000, region, today's place and a **"Where this comes from"** section showing, field by field, whether a fact is documented, estimated or a game value, with a red badge on uncertain items.
- **Turns:** End Turn (button or Enter) advances the year; in 2-turns-per-year mode it alternates Summer and Winter.
- **Saves:** named saves plus an autosave after every turn, stored in the browser. Loading checks the game's fingerprint (the "state hash"), so a corrupted or tampered save is refused with a reason.
- **Behind the scenes:** the rulebook (`packages/sim`) with its random-number generator, state fingerprint and turn processor; the map-baking tools and their checks; the data checker; and an automatic test-and-deploy pipeline for GitHub.

## Brief §10 Phase 1 acceptance criteria

| Criterion | Result | Evidence |
|---|---|---|
| The whole world renders with no seam when panning across 180° | ✅ | Seam screenshot reviewed; browser test pans across the seam at three zoom levels with no errors |
| Tongatapu, Venice, Constantinople and every anchor sit on land; the bake report lists forced tiles | ✅ | `data/map/bake_report.md`: Palermo and Kilwa forced; Tongatapu on an island-rule tile; 795 island-rule tiles listed in `bake_report.json` |
| Mediterranean, Black Sea, Red Sea, Persian Gulf and Baltic contain no open-ocean tiles | ✅ | Bake report: 0 / 975, 0 / 193, 0 / 143, 0 / 83, 0 / 250; CI re-checks on every push |
| At least 40 anchor settlements are clickable and show provenance | ✅ | 50 settlements; browser test clicks Venice, Tongatapu and Cahokia and checks the provenance section |
| The year (and season in 2-turn mode) advances correctly across 10 years | ✅ | Unit tests plus browser tests: 1010 CE after 10 turns; Summer 1010 CE after 20 turns in 2-turn mode |
| Save, reload the page, load: state hash matches | ✅ | Browser test saves at turn 7, reloads, loads, and compares the hash |
| The site deploys automatically on push | ⏳ | Workflow written (`.github/workflows/ci.yml`); runs on the first push, which needs your GitHub login (below) |

## Test results (local, 28 November 2026)

- Lint, formatting and strict type check: clean.
- `npm run validate-data`: all data valid; 6 of 6 map checks pass.
- `npm test`: **52 tests pass** across 12 files: random numbers (including the published xoshiro128** reference output), state hash (published FNV-1a test vectors), calendar, turn processor, saves, data schemas, map format, rasteriser, distance search, row widths, data validation. Line coverage of `packages/sim`: **98%** (target 80%).
- Determinism: golden run (seed 1, 100 turns, hash `ef1e3180c398a8f2`), twin run, replay and a property test over random seeds all pass. The AI version of this test (injected delay) starts when the first AI arrives in Phase 2.
- Browser smoke tests (Playwright): **6 pass**, repeated three times to rule out flakiness, with zero console errors.

## Performance against brief §10.1

Measured on your Mac (Apple M4) with `npm run measure-pan`. Your Mac is much faster than the brief's reference laptop (Iris Xe class, 2020). The CPU can be slowed for testing, but the graphics chip cannot, so the slowed numbers are an indication, not proof.

| Check | Target | Result |
|---|---|---|
| 10-second pan, medium and close zoom, 60 Hz display | ≥ 50 fps, no frame over 50 ms | 56 fps, worst frame 22–24 ms |
| Same with the CPU slowed 4× and 6× | same | 56–57 fps, worst frame 23–30 ms |
| First load at 50 Mbit/s, empty cache | under 8 s | about 0.4 s |
| JavaScript download | under 3 MB | 0.32 MB |
| Map data download | under 15 MB | 0.10 MB |

Getting there took several rounds. The first version had stalls of up to 470 ms when panning began. Profiling traced them to the graphics card re-receiving every shape on every frame. The map is now drawn as a single moving layer, and city names come from one shared letter atlas. Along the way the measuring caught a real crash: a texture was freed while still on screen. That's fixed, and a browser test now guards it.

## How to playtest

Follow `docs/PLAYTEST_PHASE_1.md` (about 20 minutes, 27 steps). The address will be **https://espenbergqvist-blip.github.io/anno-mundi/** once the two steps below are done.

### Your steps before the playtest (about 5 minutes)

1. **Log in to GitHub on this Mac.** In the Claude Code prompt, type:
   ```
   ! gh auth login
   ```
   Choose **GitHub.com → HTTPS → Yes → Login with a web browser**, paste the 8-character code into the page that opens, then click **Authorize**. You should see "✓ Logged in as espenbergqvist-blip".
2. **Switch on GitHub Pages.** In your browser: open https://github.com/espenbergqvist-blip/anno-mundi → **Settings** (top menu) → **Pages** (left menu) → under **Build and deployment**, set **Source** to **GitHub Actions**. No save button is needed. (Or tell me and I'll do it with the login from step 1.)
3. Tell me "logged in". I'll push both commits, watch the first automatic run on GitHub, and give you the live link once it's green (about 5 minutes).

## Known issues

- Nothing has run on GitHub yet; it waits for your login.
- Terrain comes from today's climate. Western Europe looks more open than in 1000 CE, when it was more wooded (`HISTORY_NOTES.md` §14; a fix is parked in `IDEAS.md`).
- A few city names touch at wide zoom (Cairo and Jerusalem).
- The South China Sea has 125 open-ocean tiles (the spike had 3), because its tiny reefs don't register at this scale. The brief doesn't require it to be zero.
- 7 moderate security warnings in a development-only lint helper. They never reach the game.
- All 289 provenance entries (records and fields) are `estimated` or game values; none is `documented` yet. That's expected, and the provenance report lists the 51 uncertain items.

## Deviations from the plan, and why

- **50 settlements instead of about 40**, so that every inhabited continent appears from day one.
- **End Turn belongs to a player, not a faction.** You can't pick a faction until Phase 2, so for now you are an observer. The turn advances only when every player has ended it, which is already the hot-seat rule.
- **Settlement and faction records check a subset of fields.** Population, religion, buildings, culture and succession become required when Phase 2 adds them.
- **The map file is stored compressed** (`tiles.bin.gz`, 100 KB).
- **Four small helper packages added:** type definitions for React and Node, plus ESLint's base rules. They're companions the approved tools need, not new libraries. Three planned map packages (`@turf/turf`, `shapefile`, `topojson-client`) turned out not to be needed and were left out.
- **One balance change:** the impassable-mountain threshold rose from 5,000 m to 5,300 m, because the first value sealed off the inhabited Tibetan plateau.
- **Changes to the spike's data:** non-names removed (Koumbi Saleh, Chaco, Cahokia), Venice relabelled as a duchy-era polity, and several endonyms corrected or flagged (`HISTORY_NOTES.md` §14). No existing data file was deleted or bulk-rewritten; all data files are new in this phase.

## Rolling back

Every step is a separate commit. If something goes wrong after approval, say `Roll back main to the tag phase-1 and explain what will be lost`. Nothing is lost without your say-so.

## Next: Phase 2 plan in one paragraph

A regional slice (Mediterranean, Europe west of the Dnieper, Near East to western Iran, North Africa) with about 70 settlements and 10 playable factions. You pick a faction, then manage buildings and queues, taxes, growth, trade routes and public order (with riots and revolts), and recruit units into garrisons. The AI runs the economy of the other factions, and the turn-summary screen and file export/import of saves arrive. When you approve this phase, I'll restate Phase 2 and ask at most five questions before writing code.
