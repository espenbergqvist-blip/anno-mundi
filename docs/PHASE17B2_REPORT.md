# Phase 17b-2 report: world and wealth (N1, N6, N7, N8, N10, N11)

This is part 2 of Phase 17b. It covers:
- six of your noticeable updates;
- your answer to the 17b-1 question (blows carry over in battle);
- your storming request.

Plan: `docs/PHASE17_PLAN.md`. Branch: `phase-17b-2`. Built and tested on 5 December 2026. It is not on the public site yet: that happens when you approve it.

## What was built
- **Battles: blows carry over** (your answer to the 17b-1 question).
  - Companies now face the enemy company opposite them.
  - When a blow destroys a company, three quarters of what was left over carries on to the next one (`battle.carryOverPct` 75). Before, it was lost.
  - The troop matchups from 17b-1 now show in the results (table below).
  - Spears against horse was lowered to ×1.9, so spearmen still hold horse about as the brief asks (§6).
- **Your request: infantry must besiege walls.**
  - An army of only foot and horse can never storm a walled town with defenders in the turn it arrives. It must besiege for at least one turn, even at a palisade.
  - Siege engines (trebuchets, mangonels, rams, engineers) and **war elephants** may storm at once.
  - The battle window says "bring siege engines or war elephants".
  - The ladder parties and the carpenter's workshop were removed, as you asked.
- **N1: culture flair.** Every one of the 31 cultures of playable realms gained 2 unique buildings, 2 traits and 3 unique units: 62 buildings, 62 traits and 93 units in all.
  - Examples:
    - England: Wool staple and Arrayed Longbowmen;
    - Song: Huìmín pharmacy;
    - Kanem: Kanembu javelin horsemen;
    - Tiwanaku: Qullqa storehouses.
  - Every building has an icon and a 3D look. Every entry is in the Encyclopedia.
  - All are marked "estimated", with the uncertain points (`[U]`) in `docs/HISTORY_NOTES.md`.
- **N6: storms at sea.**
  - A fleet has a small chance each half-year of meeting a storm:
    - 0.4% in coastal or shallow water;
    - 2.5% on the open ocean.
  - The chance is two to three times higher in the storm seasons:
    - the summer monsoon of the Arabian Sea and the Bay of Bengal;
    - typhoons in the South China Sea;
    - the winter North Atlantic, North Sea and Baltic;
    - the closed winter season of the Mediterranean;
    - Caribbean hurricanes.
  - A storm sinks about a quarter of the ships, or drowns 15% of the men on board.
  - A fleet in one of your own harbours is safe.
- **N7: the cold.**
  - Every culture now has a home climate: tropical, warm, temperate, cold, desert or steppe.
  - In cold and harsh winters, troops from warm, tropical or desert lands who stand in snow lose men: 3% to 10% a turn, depending on the climate and the winter.
  - Losses are a quarter of that inside one of your own towns.
  - After 3 winters in the snow, troops are used to it and stop losing men.
- **N8: sandstorms.**
  - About 3% of armies in the desert are struck each half-year.
  - Troops from desert lands lose 2% of their men; everyone else loses 8%.
- **N10: content and rioting towns.**
  - Calm, prosperous towns (order 115% or more, not besieged):
    - the panel says "Content: the people are cheerful";
    - on the 3D map they have bunting, lanterns and a warm glow;
    - close up, a livelier crowd can be heard.
  - Rioting towns:
    - on the 3D map they have fires in the streets with dark smoke and a pulsing orange ring;
    - an angry crowd can be heard.
  - The 2D map has small marks for both.
  - Pictures: `docs/mockups/phase17b/content.png`, `riot.png` and `riot_far.png`.
- **N11: wealth and a hungrier computer.**
  - **A large realm costs more to defend.** From the 9th town on, each town adds 2% to the upkeep of every soldier, up to +60%. The treasury tooltip has a new line, "Size of the realm (soldiers cost more)".
  - **Top building levels cost more:** level 3 +10%, level 4 +30%, level 5 +60%, level 6 +100%.
  - **A hungrier computer:**
    - a rich computer realm keeps up to 3 steps of extra garrison;
    - on Hard and Very hard it also keeps 1 or 2 more companies per town;
    - on Hard and Very hard it raises a field army for every 2 towns instead of every 3, and fights up to 3 wars at once instead of 2.
  - **Easy and Normal keep the old aggression.**
  - The long-run report now shows wealth every 25 turns and can run at any difficulty (`--difficulty`).

## How the battles changed (blows carry over)
From `npm run battle-balance`. Each case was fought 400 times. The numbers show how many defending companies are needed to hold.

| Match-up | Before | After |
|---|---|---|
| Mixed army vs spearmen | 9 | 7 |
| 2 heavy horse vs peasants | 12 | 17 |
| 2 light horse vs peasants | 8 | 11 |
| 2 archer companies vs peasants | 6 | 6 |
| 6 archer companies vs spearmen | 4 | 4 |
| 4 heavy horse vs spearmen | 9 | 8 |
| 4 camel companies vs light horse | 5 | 5 |
| Elephants vs heavy horse | 1 | 1 |
| Storming stone walls, archers hold | 13 | 12 |
| Storming stone walls, spearmen hold | 8 | 8 |

Horse now rides down peasants far better, and spearmen hold horse slightly better. That is what 17b-1 aimed for but could not show.

## How the wealth changed (N11)
Measured on the whole world from 1000, 150 turns (to 1075), one seed. The figures are medians over the playable realms, in coin per year.

| Difficulty | Treasury before | Treasury after | Years of income saved, before → after | Richest realm, before → after |
|---|---|---|---|---|
| Easy | 217,831 | 111,279 | 5.8 → 4.0 | 14.0M → 9.5M |
| Normal | 121,293 | 32,709 | 2.9 → 1.0 | 13.8M → 12.3M |
| Hard | 247,671 | 34,698 | 4.7 → 1.6 | 13.0M → 7.9M |
| Very hard | 578,171 | 127,081 | 4.6 → 1.5 | 19.1M → 12.2M |

This table shows men in the field (armies away from towns) at three points in the game.

| Difficulty | Turn 50: before → after | Turn 100: before → after | Turn 150: before → after |
|---|---|---|---|
| Easy | 1,828 → 858 | 4,792 → 1,828 | 6,603 → 3,261 |
| Normal | 1,255 → 1,139 | 5,206 → 3,464 | 4,017 → 4,552 |
| Hard | 3,108 → 3,880 | 4,335 → 6,577 | 5,772 → 5,407 |
| Very hard | 4,777 → 8,025 | 5,601 → 7,602 | 6,551 → 7,942 |

In plain words:
- The computer no longer sits on years of savings. On Normal, the median realm keeps about one year's income.
- On Hard and Very hard it has clearly more men in the field, and earlier. On Very hard it has nearly twice as many by 1025.
- Easy got gentler, not harsher.
- Fewer realms die on Very hard (31 of 33 left by 1075, against 24 before), because poorer realms spread their men over bigger garrisons. This is one seed, so treat it as a sign, not a finding.

## Test results
- 104 test files, 793 tests, all pass.
- Lint, formatting, type checks and data validation all pass.
- New tests cover:
  - cold, acclimatisation and sandstorms;
  - storm frequency and safe harbours;
  - who may storm at once (foot alone at a palisade must wait; elephants or a trebuchet may storm);
  - realm-size upkeep;
  - the rich computer garrisoning more;
  - town moods (sounds);
  - the format-18 save.
- **Save format 19:** units remember their winters in the snow. Old saves are upgraded, with a format-18 fixture test.
- **Golden hash changed on purpose**, twice:
  - `99758a6b295ed24a` → `d5665687317819a7`: the save version only;
  - → `fd75ab4b0e9c9b87`: building prices by level. This was checked by setting all the new prices back to 100%, which gives the old hash.

## Performance (brief §10)
- No new per-turn cost of note. The weather and storm checks are a single pass over armies and fleets.
- A 150-turn whole-world run still takes about 3–4 minutes headless, as before.

## Known issues
- **No storm or sandstorm on the map yet.** They show in the turn summary and the Chronicle only.
- **Tiwanaku is still a little behind:**
  - it has no regional culture of its own;
  - it has 3 unique buildings against 4 for most cultures;
  - it shares its new content with Chimor, Sicán and Muisca.

  An "altiplano" culture is in `docs/IDEAS.md` as a suggestion.
- **Some realms share their new content.** Persian-Turkic realms share theirs, and so do the Chola and Chalukyas: units are given per culture, not per realm.
- **Two levy units are good value for their cost** (Japanese ashigaru, Malay tombak). They are within the existing range, but worth watching.
- **The richest realm still hoards.** It is usually the Buyids, who get most of their income from trade. The computer can build one thing and train one company per town per turn, so it can't spend it all. This needs a larger change (several build slots), so I left it for later.
- **The screenshot-test pictures** need a refresh run after merging, because of the new town looks.

## Deviations
- The cheering and rioting crowd sounds reuse the existing free (CC0) market crowd recording, played faster or slower. The free protest recordings I found carry modern chants.
- Your storming request replaced the ladder and carpenter work I built first. Both were removed completely.

## Next
- When you approve: tag `phase-17b-2`, merge to `main`, deploy, and refresh the screenshot pictures.
- Then Phase 17c:
  - J1: the Yellow River's course changes;
  - J2: the new tutorial;
  - J3: starting maps of the known world;
  - J4: four routes to the Americas.

  I will start with the plan and any questions.
