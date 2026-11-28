# Phase 0 report — Architecture and plan

Date: 28 November 2026 · Status: **questions answered by the owner on 28 November 2026; waiting for "approved" to start Phase 1**

**Owner answers:** 1 yes (1 turn per year default) · 2 yes (public repository) · 3 yes (C1–C5 approved) · 4 yes (keep "Anno Mundi") · 5 the owner's Mac (model, chip and memory to be recorded in PROGRESS.md at the start of Phase 1 with the command listed there).

## What Phase 0 delivered

| Deliverable (brief §8) | File | Status |
|---|---|---|
| Architecture: modules, data flow (Mermaid), command and turn pipeline, determinism, saves, worker boundary, AI, performance | `docs/ARCHITECTURE.md` | Done |
| Every schema in plain English with an example | `docs/DATA_SPEC.md` | Done |
| First-pass history notes with every `[U]` item | `docs/HISTORY_NOTES.md` | Done |
| Top 10 risks with mitigations | `docs/RISKS.md` | Done |
| Plain-language setup guide | `docs/SETUP_GUIDE.md` | Done |
| Restated summary and proposed changes | this file | Done |
| Review of the map spike | §4 below | Done |
| Agent rules, progress log, licences, ideas | `CLAUDE.md`, `PROGRESS.md`, `docs/ASSET_LICENSES.md`, `docs/IDEAS.md` | Done |
| The brief itself | `docs/BRIEF.md` | **Owner step:** export the v2 doc as Markdown into this file (instructions inside it) |

No game code was written, as the brief requires. The `spike/` folder holds the earlier throwaway map prototype for reference only.

## 1. The plan in plain language

We are building a turn-based strategy game you play in a web browser. You lead one of about 30 historical powers in the year 1000 CE, anywhere in the world, and play until 1500. Each turn is one year (or two seasons if you prefer). You grow cities, set taxes, build, raise armies, manage a ruling family, send agents, make treaties, and deal with religion and historical upheavals such as the Mongol expansion and the Black Death. Battles are calculated, not played out, and you get a written battle report.

The game is built in nine steps after this one. Each step ends with something you can play in your browser at your own web address. You check it with a click-by-click list, and nothing moves on until you write "approved".

| Phase | What you will be able to do at the end |
|---|---|
| 1 | Scroll and zoom the whole world map; click ~40 cities; end turns; save and load |
| 2 | Run the economy of one of 10 Mediterranean and European powers for 50 turns |
| 3 | Move armies, fight battles, besiege and capture cities; the AI fights back |
| 4 | Manage a family tree, heirs and agents |
| 5 | Make treaties; religion spreads and causes unrest |
| 6a | Play anywhere in the world: 250 settlements, all factions |
| 6b | Every playable faction has full units, traits and events; the whole world runs fast enough |
| 7 | Historical events, technology spreading, victory conditions |
| 8 | Several people can take turns on one computer; tutorial, encyclopedia, settings |

## 2. Proposed changes to the brief

None of these change what the game is; they make the data more accurate or the build more reliable. Approve, reject or modify each.

| # | Change | Why |
|---|---|---|
| C1 | Pin **TypeScript 6.0.3**, not the newest 7.x | The lint tool (typescript-eslint 8.72) supports TypeScript below 6.1 only; 7.x would break CI. Revisit when it adds support. |
| C2 | Add a per-faction **succession-law override** in data | Cultures are broad; e.g. the Holy Roman Empire was elective while most Latin kingdoms were not. |
| C3 | Add a **lineage flag** (`patrilineal`, `matrilineal`, `bilateral`) to factions | al-Bakrī reports that Ghana's king was succeeded by his sister's son; the four laws alone cannot express this. |
| C4 | Phase 1 ports the spike's map checks (island rule, 400 km open ocean, row widths, spacing) into the TypeScript bake tools and fails CI if they regress | They caught a wrong rule once already. |
| C5 | Settlement records use **basis points** for religion shares (sum exactly 10,000) | Removes "within rounding" ambiguity from brief §10 Phase 5. |

## 3. Questions for you (blocking Phase 1)

1. **Pacing:** keep **1 turn per year** as the default (500 turns), with 2 turns per year as an option? *Recommendation: yes.*
2. **Public repository:** free GitHub Pages hosting requires a public repository on a free account, which means anyone can read the code and data. OK? *Recommendation: yes; the alternative is GitHub Pro.*
3. **Proposed changes C1–C5:** approve all? *Recommendation: yes.*
4. **Title:** keep "Anno Mundi" for now? *Recommendation: yes; renaming later is cheap.*
5. **Your laptop:** what computer will you playtest on (make, year, and whether it has a separate graphics card)? This sets the real reference machine for the speed checks. *No recommendation; just tell us.*

## 4. Map spike review

Before Phase 0, a throwaway map prototype (published as a Claude artifact; source in `spike/`) tested three rules on real Natural Earth data:

| Rule | Finding | Consequence |
|---|---|---|
| Island rule | 1,083 small-island tiles kept; Tongatapu needed it; Barcelona and Kilwa needed forced land tiles | Rule confirmed; forced tiles reported by the bake |
| Open ocean | A 3-tile rule made 216 of 945 Mediterranean tiles open ocean; 400 km great-circle distance gave zero in the Mediterranean, Black Sea, Red Sea, Persian Gulf and Baltic | Brief corrected to 400 km |
| Tile width | 100% at the equator, 87% at 30°N, 71% at 45°N, 50% at 60°N | Integer table baked; east–west move costs scale by it |
| Determinism | Save, reload and full replay produced the same state hash | Approach confirmed |

What Phase 1 does differently: TypeScript tools instead of Python, ETOPO elevation and Köppen climate instead of approximate terrain bands, PixiJS instead of plain canvas, and IndexedDB saves.

## 5. Proposed Phase 1 task list

1. Repository skeleton, npm workspaces, pinned dependencies, lint and format config with the determinism bans.
2. CI workflow (lint, typecheck, test, build, deploy to Pages) and an empty nightly workflow.
3. `tools/bake-map`: download sources (cached), rasterise, island rule, terrain from ETOPO + Köppen, distance to land, row widths, bake report with pass/fail checks.
4. `packages/sim`: RNG, state hash, command pipeline skeleton with `EndTurn`, golden and twin tests.
5. `packages/render`: chunked PixiJS map with wrap, three levels of detail, minimap.
6. `packages/ui`: top bar, settlement panel with provenance, legend.
7. ~40 anchor settlements in `data/settlements/`, validated.
8. Save and load (seed and turn) in IndexedDB with hash check.
9. `docs/PLAYTEST_PHASE_1.md`, performance measurements, phase report.

**STOP.** Phase 1 starts when you answer the questions above and write "approved".
