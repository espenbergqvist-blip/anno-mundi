# CLAUDE.md — Anno Mundi project rules

Read this file, `PROGRESS.md`, and the current phase section of `docs/BRIEF.md` at the start of every session, before doing anything else. From Phase 11 on, also read `docs/BRIEF_V3.md` (Build Prompt v3, which extends the brief for Phases 11–16).

## The project in one paragraph
A browser-hosted, turn-based grand-strategy game set in the whole inhabited world, 1000–1500 CE. Campaign mechanics in the style of Medieval II (settlements, buildings, economy, characters, agents, armies, sieges, diplomacy, religion, events); battles settled by a deterministic auto-resolver. Static site on GitHub Pages. The full specification is `docs/BRIEF.md` (Build Prompt v2). Where this file and the brief disagree, the brief wins; tell the owner about the conflict.

## The owner
The project owner cannot code and has about 10 hours a week. You make technical decisions and explain them in plain words. Ask the owner only about design, taste and approval. Every instruction to the owner is a numbered copy-paste command or an exact click path, plus what they should see if it worked. Never ask for a technical choice without a recommendation.

## Architecture rules (non-negotiable)
1. `packages/sim` imports nothing from the DOM, three.js, React or browser APIs. It runs headless in Node.
2. Every state change is a serialisable `Command`. The turn processor is pure: `(state, commands, rng) → (state, events, rng)`.
3. Determinism inside `packages/sim` and `packages/ai`:
   - no `Math.random`, `Date`, `performance.now`, timers, or any decision that depends on elapsed time
   - iterate entities by sorted ID, never by object key order or `Map` insertion order unless the map was built sorted
   - no `Math.sin`/`cos`/`pow`/`exp`/`log`/`sqrt` in outcome-affecting code: use baked integer tables
   - money, population, strength, percentages and multipliers are integers (see `docs/ARCHITECTURE.md` §6 for units)
   - ESLint enforces these bans; never disable the rule
4. AI effort is capped in deterministic work units from `data/balance.json`, never by milliseconds.
5. All historical content and tunable numbers live in `/data`, validated by Zod. Every balance number lives in `data/balance.json` with a `why` field.
6. Hot-seat ready: state supports several human factions; fog of war is per faction; UI never assumes one player.
7. Saves carry `saveVersion`; format changes ship a migration and a fixture-save test.

## Working rules
1. **Before coding** a phase: restate it in plain language, list at most 5 blocking questions, propose a task list. Wait only for truly blocking answers; otherwise state the assumption and continue.
2. **Scope guard:** build only what the current phase lists. New ideas go in `docs/IDEAS.md`.
3. **Tests:** every formula in `sim` and `ai` has unit tests. Property tests for invariants (no NaN, no negative population or treasury, one owner per settlement, no army on impassable tiles, religion shares sum to 100%, determinism after 100 turns, AI determinism under injected delay). Coverage of `packages/sim` ≥ 80%.
4. **Two failed attempts → simplify.** Log the simpler version in `PROGRESS.md`. Never leave `main` broken.
5. **Uncertain history:** choose reasonably, mark `[U]` and `estimated`, record alternatives in `docs/HISTORY_NOTES.md`, continue.
6. **Never invent a source, page number or quotation.** `documented` only for a source you actually opened or the owner supplied. Otherwise `estimated` with "model knowledge — needs verification".
7. **Dependencies:** only the pinned stack in `docs/ARCHITECTURE.md` §2. Ask before adding anything. Exact versions, at least 14 days old.
8. **Git:** small working commits with clear messages; tag each approved phase (`phase-1`, …). `npm run validate-data` and `npm test` before every commit.
9. **Data integrity:** never delete or bulk-rewrite data files without saying so in the phase report.
10. **Long runs** (> 10 minutes) belong in the nightly workflow, never the per-push one.
11. **IP:** never copy names, text, stats, trait wording, images, icons, music or UI layouts from the Total War series or any commercial game. Generic historical terms are fine.
12. **Respectful representation:** no "savage", "primitive", "barbarian" (except attributed quotation), dismissive "tribe", or "pagan" as a category. Endonyms with correct diacritics. Sober tone on violence, slavery and epidemics. No execution of prisoners. The owner chose (23 December 2026) to allow one massacre option when a town is taken: it is worded soberly, never glorified, and carries heavy costs (people, growth, reputation, long memory).

## End of every phase
Deployed playable build · all tests green · updated `PROGRESS.md` · `docs/PLAYTEST_PHASE_N.md` click-through checklist · plain-English phase report (built, how to playtest, test results, performance vs brief §10, known issues, deviations, next plan). Then stop until the owner writes "approved".

## Useful commands (once Phase 1 sets them up)
- `npm run dev` — local game at http://localhost:5173
- `npm test` — unit and property tests
- `npm run validate-data` — schema checks on `/data`
- `npm run bake-map` / `npm run bake-regions` — rebuild map data
- `npm run provenance-report` — provenance counts and every `[U]` item
- `npm run longrun -- --seeds 20` — the long headless suite
