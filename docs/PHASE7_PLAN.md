# Phase 7 plan — History in motion

Started 29 November 2026, after the owner approved Phase 6b. Brief sections: §5.12 (world events), §5.13 (technology and eras), §5.14 (victory), §5.15 (difficulty), §10 Phase 7 acceptance.

## Restated in plain language

- **World events:** the history of 1000–1500 unfolds as conditional forces, never as scripts:
  - the Seljuk migration, Norman expansion, the Schism of 1054, the Almoravids, and the Mongols with their successor khanates;
  - the Black Death along trade routes, and gunpowder spreading from China;
  - the Turkic frontier principalities, Mali, the Timurid surge, Zheng He-style voyages and the Little Ice Age;
  - Norse Atlantic voyages and, under strict conditions, sustained Atlantic contact, never a scripted 1492;
  - Polynesian settlement of Aotearoa and Rapa Nui.
- **Technology:** about 24 technologies, each with a region of origin and a start year. They spread each year by trade, borders, learning and war contact, with no research tree.
  - Four eras: Early (1000–1150), High (1150–1300), Late (1300–1400) and Gunpowder (1400–1500). An era needs both its year and its technologies.
  - Technologies replace the Phase 6b unit years.
  - Ocean Navigation grants deep-water skill.
- **Victory:**
  - **Short campaign:** by 1250, 40 settlements including your 3 heartland settlements, or eliminate 2 named rivals.
  - **Long campaign:** by 1500, 100 settlements or 4 of the 8 Great Cities, and survive.
  - **Score:** a final ranking of every survivor at 1500.
  - **Defeat:** all settlements lost, or the dynasty ends.
- **Difficulty:** computer income +0, +15 or +30%, and how aggressive the computer is in diplomacy. The computer never sees through the fog.
- **Balance:** a pass using the nightly long runs.

## Owner decisions (29 November 2026)

1. **New historical powers** (the Seljuks, Almoravids, Mongols and their successors, Mali, the Timurids and the Turkic principalities) are **computer-run only**.
2. **The campaign is chosen at New game**, with Long as the default. A final score at the end is shown for everyone.

## Assumptions (stated; I continue unless the owner objects)

1. **Nightly runs use 1 turn per year.** The brief's acceptance turn numbers (gunpowder by 1350 at turn 350; balance at turns 100 and 200) assume yearly turns, so the long-run suite runs 1-turn-per-year games for Phase 7 checks.
2. **Emerging powers live in the faction data** with a new tier, `emergent`: no land in 1000, and a spawn rule in `data/events/world_events.json`.
3. **Black Death text:** sober and factual, describing the losses in population and income. It has no choices that profit from the suffering.
4. **Atlantic contact:**
   - the Vinland voyages happen around 1000;
   - sustained contact needs Ocean Navigation plus a held Atlantic port, and then triggers the Columbian exchange: crops, and severe epidemics in the Americas, presented soberly.

## Task list (milestones; each ends with tests green and a commit)

- **7-1 Technology and eras:**
  - the technology data with holders in 1000 (with provenance);
  - the yearly diffusion engine;
  - eras;
  - technology gates for units and buildings;
  - Ocean Navigation granting deep water;
  - a technology view.
- **7-2 The world event engine:** historical forces that spawn emergent factions, fixed events, and diffusion events, plus all §5.12 events as data and code, with a test harness that fires each one.
- **7-3 Victory:** the campaign choice at New game, victory and defeat checks, end screens, and the final score ranking.
- **7-4 Difficulty:** the New game option; computer income and aggression.
- **7-5 Balance:** 20 × 200-turn runs (1 turn per year) against the brief's targets; tuning; the nightly suite updated.
- **7-6 Acceptance:** save format 9, docs, checklist, report and deployment, then stop for "approved".
