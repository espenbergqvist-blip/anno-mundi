# Anno Mundi — Risk register

Status: Phase 0 draft · 28 November 2026 · reviewed at the end of every phase

Likelihood and impact are rated Low, Medium or High. The top three by combined rating are scope, determinism and historical accuracy.

| # | Risk | Likelihood | Impact | Mitigation | Early warning sign | Owner action |
|---|---|---|---|---|---|---|
| 1 | **Scope outruns 10 h/week.** The brief describes a large game; phases slip and motivation drops. | High | High | Phase gates; each phase playable on its own; "two failed attempts → simplify" rule; Phase 6 already split; ideas parked in IDEAS.md. | A phase passes 3 weeks. | Decide at each gate whether to cut, simplify or extend. |
| 2 | **Determinism leaks** (a float, an unsorted loop, a timing check) silently break saves, replays and balance tests. | Medium | High | Lint bans in sim and ai; integer units; golden, twin, replay and injected-delay tests on every push. | Golden hash changes without an explained reason. | None; the agent must explain any hash change in the phase report. |
| 3 | **Historical errors or disrespectful representation** across ~60 factions and 250 settlements. | High | High | Provenance on every record; `[U]` list; banned-terms check; neutral templates; owner review of the provenance report in Phase 6a; seek regional reviewers before any public release. | Many `documented` claims without opened sources; complaints from players. | Review HISTORY_NOTES at each gate; recruit reviewers before going public. |
| 4 | **Full-world AI turn exceeds 10 s.** | Medium | Medium | Deterministic work budgets; cheap fallback rules; Independent controller; cached pathfinding; measure from Phase 3. | Regional slice above 2 s in Phase 3. | Accept simpler AI for distant factions if needed. |
| 5 | **Map rendering too slow on integrated graphics.** | Medium | Medium | Chunked render textures; three levels of detail; profile in Phase 1 on the owner's own laptop. | Below 50 fps during the Phase 1 pan test. | Run the Phase 1 pan test on your laptop and report the number. |
| 6 | **Toolchain churn breaks the build** (already seen: TypeScript 7 vs typescript-eslint). | Medium | Medium | Exact pins; 14-day rule; committed lockfile; upgrades only between phases with a full test run. | CI failures after an upgrade. | None. |
| 7 | **Old saves stop loading.** | Medium | Medium | `saveVersion`, migrations, fixture saves for every version in tests. | A format change without a migration. | Keep one exported save per phase as a backup. |
| 8 | **World balance snowballs** (one faction takes over; small factions die early). | High | Medium | Nightly 20-seed runs from Phase 7; balance metrics in reports; all numbers in balance.json; difficulty affects AI income only. | Any faction above 25% of settlements in early nightly runs. | Decide on design trade-offs the agent proposes. |
| 9 | **Owner's setup or Git gets into a broken state.** | Medium | Medium | Plain setup guide; the agent explains rollback; every push deploys a playable build so playtesting needs only a browser. | "It doesn't run on my machine." | Follow SETUP_GUIDE; paste error text to Claude Code verbatim. |
| 10 | **Licensing or IP problems** (an asset without a clear licence; names too close to Total War). | Low | High | ASSET_LICENSES ledger checked each phase; only public-domain, CC BY or OFL assets; original names and text; IP rule in CLAUDE.md. | An asset with no ledger entry. | Approve the credits screen in Phase 8. |

## Watch list (not yet top 10)
- **Research workload:** about 15 checked fields × 250 settlements in Phase 6a.
- **Browser storage limits** for many autosaves; keep 5 rotating autosaves.
- **GitHub Pages limits** (site size, bandwidth); the planned build is well under them.
- **Accessibility:** colour-blind-safe palettes are scheduled for Phase 8 but should be considered when choosing faction colours in Phase 2.
