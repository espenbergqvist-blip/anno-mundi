# Phase 17c-3 report: starting maps of the known world (J3), rally points and garrison orders

Branch: `phase-17c-3`. Built and tested on 5 December 2026. It is not on the public site yet: that happens when you approve it.

## What was built
- **Historical starting maps** (your choice: historical reach). A new box on the New chronicle screen and in the New game window, **ticked by default** and fixed for the game. With it, each realm starts knowing only the world its people knew in 1000:
  - its culture's broad areas (for example Latin Christendom: Europe, the Mediterranean, North Africa and the Near East; the Song: East Asia, Tibet, Central Asia and India);
  - the great pilgrimage towns of its faith (Rome, Jerusalem, Santiago for Latin Christians; Mecca and Medina for Muslims; Varanasi, Puri, Somnath and Mathura for Hindus; and so on);
  - the land within 500 km of its own towns, and the near ends of its trade routes.
  The Old World and the Americas don't know each other, except the Norse, who know Vínland.
- **Unknown land is hidden completely**, in 2D, 3D and on the minimap:
  - it is drawn as plain **pale vellum**, with no coastline, names, town markers, rivers, trees or region card;
  - in 3D the coasts and mountains don't show through either (pictures: `docs/mockups/phase17c/leon_2d_known.png`, `song_3d_known.png`).
- **Learning the world:**
  - a realm learns all its towns, armies, fleets and agents see, each turn;
  - when two realms **share maps** (a deal item), each learns all the other knows;
  - when **Atlantic contact** comes, the voyagers learn the Caribbean, and the realms of Mesoamerica learn of the port the strangers came from.
- **The computer plays by the same rules:** it has no contact with realms it has never heard of, and it only declares war on, and besieges, towns it knows.
- **Old saves** load with the whole world known (save format 21, with a migration and a test with a format-20 save).

### Your two requests during the phase
- **Rally points:**
  - Select one of your towns and **right-click** anywhere on the map. A small gold **flag** appears there for a moment.
  - From then on, every land company trained in that town **marches there by itself**. Companies finishing in the same turn leave together as one army.
  - While the town is selected, its road to the rally point is drawn, and its panel says "New troops march to near …" with a **Keep them home** button.
  - **Right-click somewhere else** to move the rally point. **Right-click the town itself** to stop it.
  - If there is no free road, or another army stands in the town, the new company stays in the garrison, and the turn summary says so.
  - Ships aren't affected.
- **Marching into a garrison:** select an army and right-click **one of your own towns**. When it arrives, its companies join that town's garrison and the army leaves the map. A rally point on another of your own towns works the same way.

## History
- Everything here is my best estimate, marked "estimated" with "model knowledge — needs verification". Details and alternatives are in `docs/HISTORY_NOTES.md`.
- **Uncertain points (`[U]`):**
  - the areas are coarse boxes;
  - Latin Christendom gets no knowledge of India, which it knew only by hearsay;
  - Lhasa as a Buddhist pilgrimage town is early;
  - Mesoamerica learning of the strangers at once is a game shortcut.

## Test results
- **Automated tests:** 109 test files and 830 tests, all pass. Lint, formatting, type checks and data validation pass.
- **New tests:**
  - `tests/sim/knowledge.test.ts` (9): who knows what; nothing between the Americas and the Old World but the Norse; sight; sharing maps; no contact with unknown realms; the computer keeps to towns it knows and replays exactly; Atlantic contact teaches both sides.
  - `tests/sim/rally.test.ts` (6): setting and clearing; troops leaving together and arriving; staying home; a former owner's rally point ignored; joining a garrison on arrival; kept in the save.
  - `tests/e2e/rally.spec.ts`: the flag, the panel line and clearing, in the browser.
- **Browser tests:**
  - All pass, but in two runs. The full run had 10 failures, all time-outs while the 500-year run was using the machine at the same time. Those 10 pass when re-run alone.
  - The achievements test that blocked the 17c-2 deploy is fixed. The fault was in the test, not the game.

## Performance (brief §10)
- **A whole-world, all-computer game from 1000 to 1500 (1,000 turns) with starting maps ran with no rule failures.**
  - The machine was quiet for the first 100 turns and the last 600, and turns there averaged 0.4–0.8 seconds, the same as 17c-2 without starting maps (0.45–0.9).
  - In between, I ran the test suites on the same machine. Turns 100–400 averaged 1.1–1.9 seconds, and the slowest single turn took 4.2 seconds.
  - A separate quiet, profiled run of 130 turns averaged 0.3–0.4 seconds per turn, the slowest 1.5 seconds. Knowledge work was about 1% of the time.
  - Memory used was 872 MB, and a saved game of 1500 is 2.6 MB compressed.
- **In that game:**
  - Rapa Nui was settled in 1151 and Aotearoa in 1268 (Tuʻi Tonga).
  - Ocean navigation appeared in 1350.
  - Atlantic contact came in 1453 (the Barghawata).
  - No fleet was lost in forbidden waters.
  - On average a realm knew 34% of the world's towns in 1000 and 36% in 1500.
- **The computer's horizons barely grow:** it seldom shares maps and doesn't explore. See "Known issues".

## Known issues
- **Knowledge grows slowly for the computer.** It learns only by sight and shared maps; it doesn't send scouts. Computer explorers are in `docs/IDEAS.md`.
- **Tamentit shows as a lone known patch** in the Sahara for Latin realms. They know the oasis from the trade road but not the desert around it. That's by the rules, but it can look odd.
- **A rally point can be set on land you don't know yet.** The troops then march into the unknown.

## Deviations
- **None from your choices.** The rally points and garrison orders are additions you asked for during the phase. They needed no new save version: they are new optional fields in format 21, which isn't released yet.

## Next
When you approve:
1. Tag `phase-17c-3`, merge to `main` and deploy.
2. Phase 17 is then complete; I'll propose the next step from `docs/PHASE17_PROMPT.md` and `docs/IDEAS.md`.
