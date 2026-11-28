# PROGRESS

## Current phase
**Phase 1 — The world on screen.** Built 28 November 2026; waiting for the owner's playtest (`docs/PLAYTEST_PHASE_1.md`) and "approved". Report: `docs/PHASE1_REPORT.md`.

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

## Next
1. Owner: log in to GitHub on this Mac and switch on GitHub Pages (steps in the phase report), so the first push deploys.
2. Owner: playtest with `docs/PLAYTEST_PHASE_1.md`, then "approved" → tag `phase-1`.
3. Phase 2 — Settlements and economy (regional slice).

## Known issues
- Not yet pushed: GitHub CLI is not logged in on this Mac, so CI and deployment have not run on GitHub yet. Everything passes locally.
- 7 moderate `npm audit` warnings, all in the lint tool's file-pattern matcher (`minimatch` under `typescript-eslint`); development-only, never shipped. Revisit at the next deliberate upgrade.
- Performance measured on the owner's M4, not on an Iris Xe laptop; slower-machine numbers use CPU throttling only (the GPU cannot be throttled). See the report.
- Terrain uses present-day climate; western Europe looks more open than in 1000 CE (HISTORY_NOTES §14).
- A few city labels touch at wide zoom (IDEAS.md).

## Phase 1 measurements (28 November 2026, owner's Mac, Playwright's Chromium build 1255, headless with the Apple M4 GPU)
| Check (brief §10.1) | Target | Result |
|---|---|---|
| Pan, mid zoom, 10 s, 60 Hz cap | ≥ 50 fps, no frame > 50 ms | 56 fps, worst 22 ms |
| Pan, near zoom, 10 s, 60 Hz cap | same | 56 fps, worst 24 ms |
| Same with CPU slowed ×4 / ×6 | same | 56–57 fps, worst 23–30 ms (3 runs) |
| Uncapped stress test, CPU ×4 | same | 401–553 fps, worst 27–35 ms (last 2 runs) |
| First load at 50 Mbit/s, empty cache | < 8 s | 0.36–0.52 s |
| JavaScript bundle (gzipped) | < 3 MB | 0.32 MB |
| Map data (compressed) | < 15 MB | 0.10 MB |
| Unit + property + determinism tests | all pass | 52 pass; `sim` line coverage 98% |
| Browser smoke tests | all pass | 6 pass (3 repeated runs) |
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

## Balance changes log
| Date | Key | Old | New | Reason |
|---|---|---|---|---|
| 2026-11-28 | map.impassableMinM | 5000 | 5300 | 5000 sealed off most of the inhabited Tibetan plateau (first bake) |

## Simplifications log (two-failed-attempts rule)
None yet. (Pan performance took several measured iterations; each fixed a found cause, no feature was cut.)
