# Phase 3 report — Armies, battles and sieges

Date: 28 November 2026 · Status: **built and tested; deployed once merged (see the end of this report); waiting for the owner's playtest and "approved"**

## What was built

You can now raise armies, march them across the map, declare war, fight battles, besiege and storm cities, and take them by Occupy or Sack. The computer does the same against you and against everyone else. This is the first complete loop: you can conquer, or be conquered.

- **Armies:**
  - Tick units in a city's **Garrison** tab and click **Form army**. A square banner in your colour appears, showing the unit count.
  - Left-click selects an army. Its panel shows units, men, experience stars, movement left and the captain's command.
  - Armies can rejoin a garrison, disband units, and sail from a port.
- **Movement (brief §5.8):**
  - **Right-click** to march. A dotted route follows the mouse, with light dots for this turn and dark dots for later turns.
  - Costs depend on terrain and get cheaper towards the poles, because tiles are narrower there. Snow this turn costs 50% more, and crossing a river ends the move.
  - Enemy armies block the 8 tiles around them (zones of control).
  - Armies outside their own land lose men on snow or in summer desert (attrition).
- **War and peace:**
  - **Diplomacy (G)** lists every realm with its strength compared with yours. You can declare war (with a confirmation) or propose peace.
  - The other side accepts peace when it is losing or tired of war, and only after two years of fighting.
- **Battles (brief §6):**
  - Right-click an enemy next to your army. The **attack window** shows both sides, the ground, any river and walls, and the chance to win and likely losses for each of 4 battle plans (Aggressive, Balanced, Defensive, Hold the line).
  - The chances come from 200 practice runs that never change the real outcome.
  - After the fight, a **battle report** gives a short account (charges, flanking, rout, pursuit), a casualty table and a strength chart. Battles elsewhere appear in the turn summary with a **Read the report** link.
- **Sieges (brief §5.9):**
  - Walls multiply the defenders' strength. You choose **Besiege** or **Storm the walls now**.
  - Under siege, food runs down: 2 years, plus more with farms. Then the garrison starves.
  - The besiegers' siege works grow each turn and wear the walls down to a floor.
  - Garrisons can **sally out**, and a friendly army can relieve the city.
- **Capture:**
  - **Occupy** spares the people and brings a small, fading drop in public order.
  - **Sack** gives coin but costs a fifth of the population and a large drop in order. The city's culture remembers it for 20 years, which Phase 5 diplomacy will use.
  - There is no extermination option and no execution of prisoners.
- **Independent armed bands** sometimes rise near unruly cities and fight anyone nearby.
- **Computer players (brief §5.15):**
  - They declare war on weaker neighbours and form field armies from their garrisons.
  - They attack only at 60% or better, and storm only weak walls; otherwise they besiege.
  - They sally when it pays, sail when there is no land route, and make peace when losing or tired of war.
  - Their effort is capped in counted work units, never in seconds.
- **Economy, second balance pass:**
  - Units now cost twice as much to recruit and three times as much to keep, so armies are the main expense.
  - The computer keeps a standing force it can afford, which is bigger at war and bigger when rich.

## Brief §10 Phase 3 acceptance

| Criterion | Result | Evidence |
|---|---|---|
| Movement follows the rules including row-width scaling (tests at the equator, 45°, 60°); ZOC tests cover the 4 standard cases | ✅ | `movement.test.ts`: costs at the three latitudes; the 4 ZOC cases; rivers; snow |
| Over 1,000 seeded battles between identical armies, each side wins 40–60% | ✅ | 502 of 1,000 |
| Spears beat equal-cost cavalry in at least 60% of mirrored tests | ✅ | 999 of 1,000 (see known issues) |
| A 200-resolve player preview takes under 50 ms | ✅ | 9 ms |
| The AI estimate agrees with the 200-resolve preview on the winner in ≥ 85% of 1,000 matchups | ✅ | 926 of 1,000 |
| Sieges starve on schedule | ✅ | Test: 4 turns of food (2 years × 2 turns), hunger on turn 5 |
| The AI captures at least one settlement within 60 turns in 80% of seeded runs | ✅ | Slice test passes (needs 4 of 5 seeds); in every long run the first capture came on turn 13 |
| The owner can conquer a rival | Your playtest | Browser test: declare war on Bulgaria, form an army, march, storm Sredets and take it. Step 31 of the checklist asks you to try for real |

## Test results

- **Unit, property and determinism tests:** 150 pass. Line coverage is 97%, against a target of 80% for the simulation.
- **Browser tests:** 10 pass, twice in a row, with no console errors. The new test declares war, forms an army, marches with right-click, opens the attack window and storms Sredets.
- **Data checks:** `npm run validate-data` passes.
- **Long runs:** 3 seeds × 200 turns with every computer realm at war or peace on its own. Each run had 352–386 battles, 47–54 captures and 81–98 war declarations, with no invariant failures.

## Performance (brief §10.1, your Mac, 60 Hz, CPU slowed ×4)

- **Panning:** 57 fps, worst frame 21 ms at medium zoom and 20 ms close in. This is unchanged from Phase 2.
- **First load:** 0.53 s.
- **Download:** 0.45 MB of JavaScript (limit 3 MB) and 0.28 MB of map data.
- **Slowest full computer turn** (all 25 realms, 200-turn runs): 710 ms, against a limit of 3 s. It had reached 2.5 s before I found that armies were searching for land routes to islands. The search is now skipped when no land route can exist, which gives the same decisions, 3–4× faster.

## Known issues

- **The richest computer realms still hoard coin.** The Buyids, Fatimids and Byzantium pass 1 million coin by turn 200. Mid-sized realms are now close to balanced, and wiped-out realms no longer count as bankrupt. Making the big three spend would need many more armies (slower turns) or new things to buy. I suggest leaving this for Phase 4 (characters and agents cost money) and Phase 5 (tribute and payments).
- **Some matchups are near-certain.** Equal-cost spears beat cavalry 999 times in 1,000, where the brief asks only for 60%+. Identical armies are a fair 50/50, but clear mismatches leave little to luck.
- **Fleets are simplified:**
  - There are no ship units, blockades or naval battles.
  - An army in one of your ports sails to a port within reach along the sea lanes in one turn.
  - The brief's full fleet rules are an open item (see deviations).
- **Battles you didn't start get no window.** When the computer attacks your army or city, the battle resolves during its turn and appears in the summary with a report. You choose your own stance only when you attack.
- **No unit transfer between armies.** You can merge two armies by marching one onto the other, but not split an army in the field. To split one, put it in a city's garrison and form a new army.
- **One long test file takes about 50 s.** The CI full run with coverage takes about 1 minute in total, well inside the 15-minute limit.
- **Unchanged from before:** 7 moderate warnings in a development-only lint helper.

## Deviations, and why

- **Basic fleets instead of ships** (plan item 3d, assumption 4): I built simple sea transport so armies can cross water and the computer can reach islands. Ship units, blockades and naval battles are the most complex part of the brief's fleet rules and were not needed for the conquer-or-be-conquered loop. **Your call:** add them as a short Phase 3b, or move them to Phase 6b?
- **Captains are unnamed** (assumption 1): they have Command 1–3 from data rules. Named generals arrive with Phase 4.
- **Light war and peace** (assumption 2): declare war and propose peace only. Treaties come in Phase 5.
- **Merge by marching; no transfer command:** simpler controls (see known issues).
- **New balance numbers,** each with a reason in `balance.json`:
  - unit cost ×2 and upkeep ×3;
  - the computer's standing-force sizes;
  - the rich-treasury rule;
  - all the battle, siege, capture and war numbers.
- **Save format 4,** with a migration from format 3 and a fixture test. Phase 2 saves load and continue with no armies and everyone at peace.
- **Data files:** no data file was deleted or bulk-rewritten. `balance.json` gained new entries, and `locales/en.json` gained the new screen text.

## How to playtest

Follow `docs/PLAYTEST_PHASE_3.md` (about 40 minutes, 31 steps). The key new control is **right-click** to march or attack with the selected army.

## Next: Phase 4 in one paragraph

Characters arrive: ruling families with a family tree, ageing, births, marriages and deaths, and four succession laws. Characters gain traits and a retinue, serve as governors and generals (replacing today's unnamed captains), and can be adopted. Five kinds of agents act on the map, each with its chance of success shown before you commit.
