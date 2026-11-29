# Phase 7 report — History in motion

Date: 29 November 2026 · Status: **built and tested; deployed once merged; waiting for the owner's playtest and "approved"**

## What was built

### Your requests during the phase
- **Difficulty setting:** Easy, Normal, Hard and Very hard, chosen in the New game window.
  - **Computer income:** no bonus on Easy and Normal, +15% on Hard and +30% on Very hard, as the brief sets.
  - **Computer aggression:** how readily computer realms declare war and demand vassalage, from 70% of normal on Easy to 130% on Very hard.
  - **Unchanged at every level:** the computer never sees through the fog of war.
- **Sieges and lost cities you can see:**
  - **Siege:** a besieged city shows a red disc with crossed swords and an expanding red ripple for as long as the siege lasts.
  - **Capture:** a city that changes hands flashes in its new owner's colour for a few seconds.
  - **Notices:** a notice at the top tells you plainly when one of your cities comes under siege, falls ("… has fallen to …"), or when you take one.

- **Joint sieges:**
  - A second army (yours, or an ally's at war with the defender) can **join a siege** already under way.
  - When any besieging army **storms the walls**, every besieging army beside the city attacks together. The battle preview shows the combined force, and losses are shared among them.
  - If the leading army leaves or falls, a joined army keeps the siege going.

### Technology and eras (brief §5.13)
- **24 technologies,** with what each culture knew in 1000 (with provenance) and later inventions in their homelands:
  - **Military:** gunpowder bombs, the fire lance, cannon, hand cannon, the counterweight trebuchet, plate armour, improved crossbows, shock cavalry.
  - **Seafaring and learning:** the compass, the sternpost rudder, Ocean Navigation, paper, printing, universities and madrasas.
  - **Farming:** mills, three-field rotation, Champa rice, terraces, chinampas.
- **No research tree:** technologies spread by trade partners, neighbours, war contact and your schools. This now needs real contact; the first version let knowledge cross the world on its own.
- **Effects:** technologies improve farming, trade and taxes, unlock later units and the top walls, and Ocean Navigation gives deep-water skill.
- **Eras:** Early, High, Late and Gunpowder. Each needs both its year and its technologies.
- **Technology window (K):** your era, what you know, and for everything else the yearly chance and why.

### World events (brief §5.12): forces, not scripts
- **New powers rise where their neighbours are weak,** within a window around their historical date. All are computer-run, as you chose:
  - the Seljuks;
  - the Almoravids;
  - Norman adventurers in southern Italy;
  - the Mongols, who divide into the Yuan, the Chagatai, the Golden Horde and the Ilkhanate if the founder's heir is weak;
  - Mali, only if Ghana is weak;
  - an Ottoman-style frontier principality;
  - the Timurids.
- **The Schism of 1054:** Latin and Orthodox realms think less of each other.
- **The Little Ice Age** (about 1300): harsher northern winters.
- **The Great Mortality** (from 1346): it spreads from the Black Sea along trade routes. Cities lose many people for about three years, then are spared for a generation. The text is sober.
- **Treasure fleets** (1405–1433): a great Chinese power holding the southern ports puts a large fleet to sea and wins goodwill around the Indian Ocean.
- **Atlantic contact:** only with Ocean Navigation and an Atlantic port, from 1450, never a scripted 1492. New crops spread east, and severe epidemics devastate the Americas, presented soberly. The Norse voyage west around 1000 is a choice for Norse realms.
- **Polynesian voyaging:** Rapa Nui (from 1150) and Aotearoa (from 1250) start uninhabited and are settled at Anakena and Te Pokohiwi (Wairau Bar).

### Victory, defeat and score (brief §5.14)
- **Campaigns:** chosen at New game, as you decided, with Long as the default.
  - **Long (to 1500):** hold 100 settlements or 4 of the 8 Great Cities.
  - **Short (to 1250):** hold 40 settlements including your 3 heartland settlements, or bring down 2 of your historical rivals.
- **Goal chip:** the top bar shows your progress, with the details on hover.
- **End screens:** **Victory**, **Defeat** and **the campaign's end**, each with the final ranking. The score counts settlements, people, treasury, technologies, standing and buildings. You can keep playing after a victory.

## Brief §10 Phase 7 acceptance

| Criterion | Result | Evidence |
|---|---|---|
| Every listed event can fire in a test harness, and its effects apply | ✅ | `tests/sim/worldEvents.test.ts`: each of the 15 world events fires and its effect is checked. Emergent powers take a site with an army, a ruler and wars; the Schism lowers attitudes; winters harden; the plague kills and spreads; the fleets sail; Atlantic contact; both islands settled; the Mongols divide |
| Gunpowder reaches the Mediterranean by 1350 in at least 70% of 20 runs | ✅ locally; nightly will confirm | A technology-only test of 10 seeds: 9 of 10 by 1350 (1218–1336, one in 1412). A full 360-year world game: 1117, earlier than history but within the target. The nightly suite runs 5 seeds to 1360 and checks this |
| Victory and defeat screens trigger correctly | ✅ | Tests: victory by rivals eliminated, defeat when the realm falls, the campaign's end with a ranking, each recorded once |
| By turn 200 no realm holds more than 25% of settlements in more than 3 of 20 runs; on average at least 70% of playable realms survive to turn 100 | ✅ locally; nightly will confirm | Seven 200- and 360-year whole-world games: the largest realm held 5–6%, and 88–100% of playable realms were alive at turn 100. The nightly suite runs 20 and checks both |

## Test results

- **Unit, property and determinism tests:** 346 pass.
  - New tests: technology (starting knowledge, inventions, diffusion and its reasons, eras, unit gates, Ocean Navigation), the world-event harness, victory and score, difficulty, the format 8 save upgrade.
- **Browser tests:** 16 pass, adding the Technology window, the difficulty choice, and siege rings on the map.
- **New tests for joint sieges:** a second army joins a siege; storming brings every besieging army into the battle; a joined army takes over when the leader leaves.
- **Data checks pass,** with new checks for technologies, world events and emergent powers.
- **Long runs:** 360 years of the whole world at 1 turn per year, with no invariant failures.

## Performance

- **Slowest computer turn:** 4.3 s over 360 years of the whole world, against the 10 s limit. It was up to 10.6 s while four games ran at once on the same machine.
- **Memory:** 398 MB.
- **Panning:** 57 fps with the siege animations.

## Known issues

- **Gunpowder can arrive early:** in some full games it reaches the Mediterranean well before history (1117 in one run), because wars between computer realms add contact. The nightly suite will show the spread over 20 games, and I can slow it further after your playtest if you like.
- **Not every event happens in every game:** this is by design, since events need their conditions. In a quick game you may not see the Mongols or Mali.
- **Smaller simplifications:** the Black Death does not yet kill characters directly. The Norman claim to England is left to play. Mali uses Jenne-jeno, because Niani is not in the data.
- **Unchanged:** the computer never lands armies on open shores.

## Deviations, and why

- **Your requests:** difficulty, the siege visuals, and joint sieges.
- **Technology spread needs contact,** and guarded military technologies spread at a small fraction of the normal rate. Without this, gunpowder crossed Eurasia in 25 years. The brief's formula is kept for everything else.
- **Two dormant settlements** (Anakena, Te Pokohiwi) let the islands be settled by event.
- **East Asian tribute missions,** deferred from Phase 6b, are still not built. The treasure fleets cover the Ming-era diplomacy.
- **Save format 9,** with an upgrade from format 8 and a fixture test. Older games gain their technologies of 1000 and play on at Normal.
- **Data:**
  - New files: `data/technologies/` and `data/events/world_events.json`.
  - Additions: 11 emergent factions (tier `emergent`), two settlements, attitude modifiers and balance entries, each with a reason.
  - Nothing was deleted or bulk-rewritten.

## How to playtest

Follow `docs/PLAYTEST_PHASE_7.md` (about 45 minutes, 14 steps).

## Next: Phase 8 in one paragraph

Hot-seat and polish:
- hot-seat for 2–8 human players, with a hand-over screen that hides the previous player's view;
- an encyclopedia generated from the data;
- a guided first-turns tutorial;
- settings: scroll speed, UI scale, a colour-blind-safe palette and pacing;
- keyboard shortcuts, and credits and licences.
