# Phase 15a report — A realm with purpose

Built 3 December 2026 on the `phase-15a` branch. Plan: `docs/PHASE15_PLAN.md`. Playtest: `docs/PLAYTEST_PHASE_15A.md`. Pictures: `docs/mockups/phase15a/`.

## Your decisions
- Phase 15 is split. **15a** is ambitions, era crises and rulers with memory. **15b** is town policies, templates, the advisor and pacing.
- **Ambitions are all open at once.** You do not pick one. Each era's ambitions open when the era begins (1000, 1150, 1350) and stay open.
- **Crises are historically brutal**, softened on Easy (60% strength) and harsher on Hard (115%) and Very hard (130%).

## What was built
### Ambitions
- **158 ambitions:**
  - each of the 33 realms on the front page has 4–5 of its own, 150 in all, written from their history (for example Liao's "The Lands South of the Pass", Byzantium's eastern frontier, Venice's arsenal);
  - 8 general ones (a great city, a rich treasury, a lasting alliance, a fleet, and so on) for every other realm.
- Each ambition is a chain of 1–4 steps the game can check: places held, number of towns, city size, coin, income, allies, vassals, ships, buildings, standing with your faith's authority, and technologies. A step once done stays done.
- **Rewards:** coin worth some turns of income, reputation or standing, and often a lasting bonus in every town (for example +3% tax income).
- **The Ambitions window** (top bar, or **J**) lists every ambition: its steps, what the current step still needs, how far along you are, and the reward. Picture: `ambitions.png`.
- **The computer pursues its ambitions too.** Its armies are drawn to the places its ambitions name, and a neighbour holding one is a likelier war target. Diplomacy shows this as **"Wants: …"**, so you can see trouble coming.

### Era crises
Five world events are now crises with a warning, a choice and an aftermath:

| Crisis | When | Who is warned | Ways to prepare |
|---|---|---|---|
| Horsemen beyond the Amu Darya (the Seljuks) | 1030s–1060 | realms in Khurasan and around it | fortify, offer tribute, or wait |
| The call to the East (the crusade) | 1090s | Muslim realms on the Levant coast; Latin realms are *called* | fortify; called realms send knights or stay home |
| A storm on the steppe (the Mongols) | 1200–1225 | realms from Persia to north China | fortify, send envoys of submission, or wait |
| The years without summer (the cold) | 1290–1312 | northern realms | build granaries |
| A sickness in the East (the Great Mortality) | 1342–1346 | realms from Iberia to Central Asia | quarantine, care for the sick, or wait |

- The warning comes 2–4 years before the outbreak. It arrives as a card with a picture and the choices, each with its cost. Choices you cannot afford are greyed. If you never choose, the free first answer is taken. Picture: `crisis_card.png`.
- **Preparing clearly helps:**
  - a fortified town gains defenders, and a new power will not rise in it;
  - a realm that submits pays a fifth of its yearly income for ten years and stays at peace;
  - everyone else in the path is at war with the newcomers, who grow stronger every year while the crisis rages;
  - knights sent to the crusade make the crusader host larger and raise your standing (staying home lowers it a little);
  - granaries add 15% to farm output while the cold lasts;
  - after the plague, survivors grow faster and pay more tax for 25 years.
- **Measured** (the same plague, played three years from the same start):

  | Choice | People lost |
  |---|---|
  | did nothing | 207,000 of 1.5 million (14%) |
  | cared for the sick | 128,000 (8%) |
  | quarantine | 83,000 (6%) |

- The crusade can raise a new realm, the **Crusader States**, which only this crisis brings about.
- To see a crisis at once, without playing 200 years, the playtest gives a console line, for example `__anno.crisis('mongol_crisis')`.

### Rulers with memory
- Each realm remembers what others did to it, with the reason, the place and the year:
  - grudges: a war declared, a treaty broken, a town taken or sacked, an assassin;
  - gratitude: help in war, a gift, a town given.
- Diplomacy lists them in plain words, for example "You took Serres from them (1004)", each with how much it weighs now.
- **Memories fade every year**, at a speed set by the ruler's temperament, which comes from their traits:
  - a vengeful ruler holds grudges twice as long, a forgiving one half as long;
  - kindness is long remembered or soon forgotten in the same way.
- **A new ruler lets about a third of every memory go.** Winning a town back puts right the memory of losing it.
- Old saves load: their old grudges become memories.

## Test results
- **Unit tests:** 618 of 618 pass (587 in 14b). New tests cover:
  - memories, fading and temperament (10 tests);
  - ambitions and the computer's pursuit;
  - all five crises, including the preparation comparison above (14 tests);
  - the new windows' data;
  - the save migration.
- **Coverage** of the game rules: 97% of lines (target 80%).
- **Browser tests:** 46.
  - **New:** the Ambitions window (button and J), and answering a crisis card.
  - The first full run had 42 passes and 4 failures. That run happened while two 500-turn games were running on the same machine.
  - On a quiet machine, 3 of the 4 passed. The 4th, the keyboard test, failed because it moved "end turn" to J, which Ambitions now uses. It now uses Q and passes.
- **Data, lint, types, formatting:** all clean. `validate-data` now checks every ambition (places, buildings, technologies, 3–5 per featured realm) and every crisis.
- **Determinism:** game rules changed, so the fingerprint (golden hash) changed once, to `325d7a90a0c2eeef`. The cause is the new fields in the game state; the test world has no ambitions or crises. The same seed still gives the same game: two runs of seed 1 (500 turns each) ended in the identical state (fingerprint `8164ed5d99e70eb7`).
- **Save format 15**, with a migration from 14 and a test save.

## Long runs (whole world, 1000–1500, all computer realms)
| | Seed 1 | Seed 2 |
|---|---|---|
| Crises (warning → outbreak) | Seljuks 1036→1039, crusade 1092→1094, Mongols 1200→1204, cold 1290→1293, plague 1343→1345 | Seljuks 1030→1033, crusade 1090→1092, Mongols 1200→1204, cold 1301→1304, plague 1342→1344 |
| Realms warned by the plague | 54 | 51 |
| Ambition steps done / ambitions fulfilled | 881 / 388 | 924 / 409 |
| Largest realm | 7% of towns (Song) | 8% (Song) |
| Rule violations (invariants) | 0 | 0 |

- Every crisis came, with its warning 2–4 years ahead.
- The Seljuks and the Crusader States were later conquered in both games. The Mongols survived both.
- About 80 ambitions are fulfilled per century across the world. That is roughly one per realm per century on average; large realms fulfil more.
- No realm grows too large: the biggest holds 7–8% of all towns.

## Speed (brief §10)
| | `main` (14b) | 15a | Limit |
|---|---|---|---|
| Average turn, whole world, first 100 turns | 0.61 s | 0.41 s | — |
| Average turn, turns 100–500 | — | 0.57–0.60 s | — |
| Slowest turn | 2.6 s (in 100 turns) | 1.0 s (in 500 turns) | 20 s |

- **15a adds no measurable cost.** The difference against `main` is within run-to-run noise.
- In the first long runs, two games and the browser tests ran at once, and single turns took up to 29 s. Run alone, the same game's slowest turn is 1.0 s.
- The download grows by a few kilobytes of text (the ambitions and crises data).

## Known issues and honest notes
- **On the very first turn there is no income yet**, so a crisis preparation counted in turns of income costs nothing then. This only matters with the console shortcut, since real crises come much later.
- **Some technology steps come free:** a realm whose own culture invents a technology (Song's ocean navigation, Venice's double-entry books, Tiwanaku's relay runners) completes that step without effort.
- **Some realm goals could not be expressed** with the checks the game has:
  - the Zirids' "win independence from Cairo" (there is no "not a vassal" check);
  - Córdoba's "keep al-Andalus united" (it already holds it all at the start).
  - Other historical goals stand in for them; details are in `docs/HISTORY_NOTES.md`.
- **The plan asked that impossible ambitions be dropped.** I did not build a separate rule for this. The computer only leans towards ambition places among moves it would make anyway (nearer targets, neighbours it is strong enough to fight), so an out-of-reach ambition has no effect on it and it never gets stuck.
- **"1–3 ambitions per major realm per century"** is met on average across the world (about one per realm per century). I did not count each major realm separately.
- Plague losses sit at the lower end of historical estimates (see `HISTORY_NOTES.md`). Raising `crisis.severityPct` makes it harsher.

## Deviations from the brief and plan
- **14 uncertain history items** in the realm ambitions and one for the crises are marked `[U]` and listed in `docs/HISTORY_NOTES.md`. Everything is "estimated — model knowledge, needs verification". No sources were invented.
- **New data files:**
  - `data/ambitions/` (4 files);
  - `data/crises/crises.json`;
  - one world event (`first_crusade`) and one realm (`latin_jerusalem`) added.
- No data file was deleted or bulk-rewritten. No new npm packages.
- **The old "grievance" setting is replaced** by the `memory.*` settings; old saves are converted.
- **One test setting changed:** the browser shortcuts test now uses Q instead of J, which Ambitions now uses.

## Next
When you write **approved**, I will merge 15a to `main`, tag `phase-15a` and deploy. Then Phase 15b (town policies, templates, the advisor, pacing) starts, with its own questions for you.
