# PROGRESS

## Current phase
**Phase 0 — Architecture and plan.** Delivered 28 November 2026. Owner answered all five questions on 28 November 2026 (see `docs/PHASE0_REPORT.md`). Phase 1 starts when the owner writes "approved".

**Reference machine for playtests:** the owner's Mac, read with `system_profiler` on 28 November 2026: MacBook Air (Mac16,12), Apple M4, 10 CPU cores (4 performance + 6 efficiency), 10-core integrated GPU, 24 GB memory, built-in 2560 × 1664 Retina display. No separate graphics card. Git 2.50.1; Node v26.5.0 installed (Phase 1 checks this against the Node 24 LTS pin).

## Done
- Build Prompt v2 written (fixes ten problems in v1; see its changelog). Owner exports it to `docs/BRIEF.md` (placeholder explains how).
- Map spike: tested the island rule, open-ocean rule, tile-width table and save/replay determinism on real data (`spike/`).
- Phase 0 documents: ARCHITECTURE, DATA_SPEC, HISTORY_NOTES, RISKS, SETUP_GUIDE, PHASE0_REPORT, ASSET_LICENSES, IDEAS, CLAUDE.md.
- Toolchain pinned against the npm registry (versions at least 14 days old).

## Next
Phase 1 — The world on screen (task list in `docs/PHASE0_REPORT.md` §5).

## Known issues
- None in code (no code yet).
- Spike terrain is approximate; Phase 1 replaces it with ETOPO and Köppen data.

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

## Balance changes log
| Date | Key | Old | New | Reason |
|---|---|---|---|---|
| — | — | — | — | No balance file yet |

## Simplifications log (two-failed-attempts rule)
None yet.
