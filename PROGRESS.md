# PROGRESS

## Current phase
**Phase 1 — The world on screen.** Approved by the owner on 28 November 2026, conditional on the playtest changes below (now done); tagged `phase-1`. Report: `docs/PHASE1_REPORT.md`. Next: Phase 2.

**Reference machine for playtests:** the owner's Mac, read with `system_profiler` on 28 November 2026: MacBook Air (Mac16,12), Apple M4, 10 CPU cores (4 performance + 6 efficiency), 10-core integrated GPU, 24 GB memory, built-in 2560 × 1664 Retina display. No separate graphics card. Git 2.50.1; Node v26.5.0 locally (CI uses Node 24 LTS per `.nvmrc`; every pinned package supports both).

## Done
- Phase 0 documents and map spike (see `docs/PHASE0_REPORT.md`).
- **Phase 1:**
  - npm workspaces (`sim`, `render`, `ui`, `app`), strict TypeScript, ESLint determinism bans, Prettier, Vitest, Playwright.
  - `sim`: xoshiro128** RNG, FNV-1a 64-bit state hash, calendar for both pacings, `EndTurn` command, pure turn processor (hot-seat aware), versioned saves with hash check and migration table, replay.
  - Data: 50 anchor settlements in 10 regional files, 39 factions, `balance.json` (13 entries, each with a reason), named seas, empty overrides and sources.
  - Tools: `bake-map` (Natural Earth + ETOPO 2022 + Köppen-Geiger 2018 → `tiles.bin.gz`, meta, report), `check-map`, `validate-data` (schemas, cross-references, banned terms, map checks), `provenance-report`, `measure-pan`, bundle-size check.
  - Map: 720 × 256 tiles, 16 terrain classes, rivers on tile edges, island rule, distance-to-land; seamless east–west wrap; three levels of detail; minimap; legend.
  - UI: top bar with date/season/turn, End Turn (button or Enter), settlement panel with per-field provenance badges, new game (seed, pacing), save/load to IndexedDB with autosave, debug overlay (F3).
  - CI workflow (lint, types, data, tests with coverage, build, size budget, browser smoke test, deploy to Pages) and nightly placeholder.

## Playtest changes (owner, 28 November 2026)
- End turn moved from Enter to **T** (Enter was too easy to hit by accident).
- Default pacing is now **6-month turns** (2 per year); 1 per year stays available.
- Each turn shows a season banner, and snow fades in and out by hemisphere and season, with a random winter severity (mild, normal, cold, harsh) so Britain, France, Japan and the northern USA are white in some years.
- Save format 2 with a migration from format 1 (fixture test).
- Winters around the Mediterranean made gentler (Spain 10%, Italian peninsula 17%, western Turkey 15% of winters with snow).
- **Map four times bigger:** 0.25° tiles, 1,440 × 512 (owner decision, overrides brief §4). All checks pass on the new bake; map download 0.27 MB.

## Next
1. Done 2026-11-28: GitHub login, Pages switched on (source: GitHub Actions), first CI run green (tests 2m48s, deploy 9s); live at https://espenbergqvist-blip.github.io/anno-mundi/
2. Phase 2 — Settlements and economy (regional slice).

## Known issues
- 7 moderate `npm audit` warnings, all in the lint tool's file-pattern matcher (`minimatch` under `typescript-eslint`); development-only, never shipped. Revisit at the next deliberate upgrade.
- Performance measured on the owner's M4, not on an Iris Xe laptop; slower-machine numbers use CPU throttling only (the GPU cannot be throttled). See the report.
- Terrain uses present-day climate; western Europe looks more open than in 1000 CE (HISTORY_NOTES §14).
- A few city labels touch at wide zoom (IDEAS.md).

## Phase 1 measurements (28 November 2026, owner's Mac, Playwright's Chromium build 1255, headless with the Apple M4 GPU)
| Check (brief §10.1) | Target | Result |
|---|---|---|
| Pan, mid zoom (10 px/tile), 10 s, 60 Hz cap, bigger map | ≥ 50 fps, no frame > 50 ms | 57 fps, worst 23–24 ms |
| Pan, near zoom (24 px/tile), same | same | 56–57 fps, worst 22–23 ms |
| Same with CPU slowed ×6 | same | 57 fps, worst 26–31 ms |
| Unthrottled, uncapped | same | 470–500 fps, worst 19–45 ms |
| First load at 50 Mbit/s, empty cache | < 8 s | 0.5 s |
| JavaScript bundle (gzipped) | < 3 MB | 0.32 MB |
| Map data (compressed) | < 15 MB | 0.27 MB |
| Unit + property + determinism tests | all pass | 64 pass; `sim` line coverage 99.6% |
| Browser smoke tests | all pass | 7 pass |
| Console errors during smoke tests | 0 | 0 |

## Decisions log
| Date | Decision | Reason |
|---|---|---|
| 2026-11-28 | Open ocean = water ≥ 400 km from land (great-circle) | Spike: a 3-tile rule made 216 of 945 Mediterranean tiles open ocean |
| 2026-11-28 | Default pacing 1 turn per year (owner confirmed) | 1,000-turn campaigns made long tests infeasible in CI |
| 2026-11-28 | TypeScript pinned to 6.0.3 (owner approved C1) | typescript-eslint 8.72 supports TypeScript < 6.1 |
| 2026-11-28 | Anuradhapura starts Chola-held [U] | Chola conquest of northern Sri Lanka usually dated c. 993 |
| 2026-11-28 | Public GitHub repository | Owner approved; required for free GitHub Pages |
| 2026-11-28 | Succession override, lineage flag, CI map checks, basis-point religion shares (C2–C5) | Owner approved |
| 2026-11-28 | Title stays "Anno Mundi" | Owner approved |
| 2026-11-28 | Commit author uses GitHub's noreply address | Public repository; keeps the owner's email private |
| 2026-11-28 | 50 anchor settlements with a global spread (brief says about 40) | Every inhabited continent represented from Phase 1 |
| 2026-11-28 | `EndTurn` carries `playerId`; observer player in Phase 1 | No faction choice until Phase 2; hot-seat rule from day one |
| 2026-11-28 | Map committed as `tiles.bin.gz` (100 KB) | Smaller repository and download; browser gunzips |
| 2026-11-28 | Map drawn as one PixiJS render group; labels as bitmap text | Brought worst pan frame from ~470 ms to < 35 ms |
| 2026-11-28 | Added @types/react, @types/react-dom, @types/node, @eslint/js | Type definitions and ESLint base rules required by the approved stack |
| 2026-11-28 | Did not install @turf/turf, shapefile, topojson-client | Not needed; fewer dependencies |
| 2026-11-28 | Default pacing 2 turns per year (owner), overriding brief §5.1 | Owner prefers 6-month turns; campaigns are 1,000 turns, so long nightly tests take about twice as long |
| 2026-11-28 | End turn on T, not Enter (owner) | Enter was easy to press by accident |
| 2026-11-28 | Winter severity rolled every turn; snow by Köppen zone, terrain and latitude (owner) | Turns needed visible change; same zones will drive winter attrition in Phase 3 |
| 2026-11-28 | Save format 2 | Adds winter severity and rules to the state; migration from format 1 |
| 2026-11-28 | Grid 0.25° (1,440 × 512), overriding brief §4's 0.5° (owner) | More room in crowded Europe and Asia; Phase 3 AI and pathfinding budgets must be calibrated for 4× tiles |
| 2026-11-28 | Speed reported at a 60 Hz frame cap | Real displays cap frames; uncapped headless runs overload the GPU queue and add a one-off first-key stall unrelated to game code |

## Balance changes log
| Date | Key | Old | New | Reason |
|---|---|---|---|---|
| 2026-11-28 | map.impassableMinM | 5000 | 5300 | 5000 sealed off most of the inhabited Tibetan plateau (first bake) |
| 2026-11-28 | climate.winterSeverityBp | — | [2000, 4500, 2500, 1000] | New: winter severity weights (owner request) |
| 2026-11-28 | (snow rule in code, not balance) | — | — | Mediterranean mountains, lowlands and Anatolian plateau need colder winters (owner: too much snow) |

## Simplifications log (two-failed-attempts rule)
None yet. (Pan performance took several measured iterations; each fixed a found cause, no feature was cut.)
