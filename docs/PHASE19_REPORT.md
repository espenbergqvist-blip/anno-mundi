# Phase 19 report: Wonders of the World (28 December 2026)

150 towns now have a great building of their own. It can be raised or restored in three paid stages, each stage changes its picture and its model on the map, and a finished one helps its town and often the lands around it.

Pictures are in `docs/mockups/phase19/`: `all_150_cards.jpg`, `all_150_models.jpg`, `wonders_on_the_map.jpg`, `town_window.jpg`, `finished.jpg`, `building_tiles.jpg`, `unit_tiles.jpg`, `events_1.jpg` to `events_4.jpg`.

## The prompt, point by point

- **W1 Research: done.** 150 monuments, each looked up on at least one opened page (`docs/phase19/research.json`).
- **W2 Data: done.** One file per region in `data/monuments/`. The checks fail if a town has two, a town is wrong, a total is off, or a card or model is missing.
- **W3 Three stages: done.** Foundations, main work, completion. Those that stood in 1000 start at stage 1 and are restored.
- **W4 Who can build: done.** The card says in plain words what is missing.
- **W5 Effects: done.** Local, regional and realm-wide.
- **W6 Conquest and faith: done.** A sack damages a monument; it brings nothing until repaired. Effects tied to a faith rest under a ruler of another.
- **W7 No double rewards: done.** Ten overlaps, listed below.
- **W8 Computer realms: done.** They build when rich, at peace and with a reserve.
- **W9 Moments: done.** Turn report, Chronicle, and a full-screen card when one is finished.
- **W10 150 models: done.** No two alike, 25% larger than life.
- **W11 150 cards: done.** No two alike, with scaffolding, age and damage.
- **W12 Where to find them: done.** Town window, Wonders window (button at the top, or key Z), map, encyclopedia.
- **W13 Other cards: done.** See the counts below.

## Changed from what was agreed: the prices

The prices told to the owner were 60,000, 150,000 and 400,000 coin. In 500-year test games computer realms paid those without noticing from about the year 1100, and nearly every wonder stood by 1150. They are now **150,000 (local), 400,000 (regional) and 1,000,000 (realm-wide)**. Local ones in small towns cost less, down to a quarter. To match, workshops and visitors bring more coin than first planned (5,000 and 6,000 a year at home for a finished one).

## Regional totals

Europe 31, East Asia 26, South Asia 22, Middle East 14, Sub-Saharan Africa 12, Americas 11, Southeast Asia 11, North Africa 9, Central Asia 8, Oceania 6. Local 110, regional 28, realm-wide 12.

The twelve realm-wide ones: Hagia Sophia, Notre-Dame, Great Mosque of Córdoba, Umayyad Mosque, Great Pyramid of Giza, Lalibela, Ulugh Beg Observatory, Bṛhadīśvara, Angkor Wat, Forbidden City, Tōdai-ji, Templo Mayor.

## Overlaps with the old realm landmarks (W7)

El Castillo (Chichén), Kalyan Minaret (Karakhanids), Fogong Pagoda (Liao), Haeinsa (Goryeo), Phoenix Hall (Japan), Great Mosque of Córdoba, Haʻamonga (Tonga), Bṛhadīśvara (Chola), Somapura (Pāla), Dongola Throne Hall (Makuria). The old landmark is no longer offered. Where it was already built it stays, and its price is taken off the monument once.

## Test results

| Check | Result |
|---|---|
| Rules, computer players, windows, map models | 912 passed |
| Whole-game tests and tools | 222 passed |
| Browser tests | every test file passed, with and without the 3D map |
| All 150 find their place on the real map | passed |
| A long game (240 turns) saved by the version before | opens, keeps every town, treasury and army, and plays on for 40 turns |
| Download size | 2.78 MB of 3.00 MB allowed |

Map speed, old and new version in turns on this Mac: 8 to 11 thousandths of a second per picture in both. No difference could be measured. It was not measured on a slower computer.

## Balance

Two computer-only games of 500 years with the final numbers: 39 and 38 of the 88 wonders not standing in 1000 were finished by 1500 (44% and 43%; the aim was 30 to 60%). Of the 62 ancient ones, 31 and 28 were restored. Every region has some. No realm went bankrupt soon after paying.

With and without wonders, at 1501 (these games were played just before workshops and visitors were raised):

| | Seed 1, without | Seed 1, with | Seed 2, without | Seed 2, with |
|---|---|---|---|---|
| Realms left | 89 | 102 | 92 | 99 |
| Towns of the largest | 108 | 111 | 137 | 113 |
| Middle treasury | 38.4 million | 32.4 million | 37.1 million | 31.9 million |
| Middle yearly income | 191,800 | 201,640 | 198,157 | 163,909 |
| Towns taken | 1,478 | 1,385 | 1,594 | 1,425 |
| Riots | 507 | 219 | 973 | 429 |
| Bankruptcies | 9 | 13 | 19 | 25 |

Wonders make towns calmer and use up some of the coin rich realms pile up late in the game, but not most of it.

## Fewer shared pictures (W13)

**Later the same day** the owner found the detailed building and soldier pictures too confusing; they were replaced by simple ones (`docs/mockups/simple-cards/`). What follows about buildings and soldiers describes the first version.

| Cards | Different pictures before | After |
|---|---|---|
| 228 buildings | 100 | 228 |
| 459 kinds of troops | 54 | 459 |
| 417 traits and followers | 63 | 290 |
| 119 events (scenes) | 25 | 104 |

Every event also differs in people, hour or weather, so no two event pictures are the same.

## What changes in a game already begun

- The save is brought to format 30 when it is opened. The 62 ancient wonders are given their first stage; nothing else in the towns changes.
- Famous buildings such as Notre-Dame no longer appear on the map by themselves in their historical year. They rise when someone builds them. A campaign that already showed one will not show it until it is built.

## Uncertain history

Every `[U]` item is in `docs/HISTORY_NOTES.md`, section "Phase 19", region by region: 145 of the 150 wonders have at least one, and there is a short list for the other pictures. The main kinds are building dates, the look of lost roofs, colours and towers, and wonders that stood some way from their game town (the card gives the distance).

## Simplified, or not perfect

- Building cannot be paused in the middle of a stage; you pause by not starting the next. A siege or unrest stops the work.
- Wonders in independent towns stand still until a realm takes the town.
- On a steep slope a few wonders stand on a visible low rise of earth.
- The smallest building pictures are dense at 28 pixels; pointing at one shows a large picture.
- "Ships waiting for the monsoon" shows the same ships in every region. The Leshan Buddha's model is a little plain.
- The new event pictures for events that can happen to any realm were looked at in six of 22 styles; the others are only tested to draw.
- The 3D map test sometimes failed by itself, because an event card could open over the place it clicks. The test now puts the card away first; the game was not at fault.
- The stored comparison pictures of the windows (a check started by hand on GitHub) are out of date and must be taken again.
- `data/presentation/event_pictures.json` was changed for 80 events (the scene only).

## Try it

Follow `docs/PLAYTEST_PHASE_19.md`.
