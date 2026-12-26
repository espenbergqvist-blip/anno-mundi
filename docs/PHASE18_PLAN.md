# Phase 18 plan: "Faith and Splendour"

The full instruction is `docs/PHASE18_PROMPT.md`. This table has one row for every item in it, so
nothing can be dropped silently. Status is updated at the end of each part.

Assumed answers to the prompt's five questions (its own recommendations; the owner may change them):
religion matters as much as diplomacy but cannot win the game alone · nobody plays the Pope's or a
caliph's realm yet · a reformed church can appear, rarely, from about 1370 · religious pop-ups get a
setting (all / important only / my realm only) · Constantinople is shown to the owner first.

## Order and branches

| Part | Branch | Items | May touch the rules? | Save format |
|---|---|---|---|---|
| 18a | `phase-18a` | G1–G6 | No | unchanged (23) |
| 18b | `phase-18b` | R1–R7 | Yes | 23 → 24, migration and fixture |
| 18c | `phase-18c` | G7–G9 | No | unchanged |
| 18d | `phase-18d` | R8–R13 | Yes | 24 → 25, migration and fixture |
| 18e | `phase-18e` | G10–G13 | No | unchanged |

Each part stops until the owner writes "approved".

**Proof for every graphics part:** `git diff` shows nothing under `packages/sim`, `packages/ai` or
`/data`; `npm run compare-hashes` old against new, several seeds, 150 turns; golden hash unchanged;
a save from the old build loads to the same fingerprint; browser tests click the same tile, town
and army.

## Part 18a: land, water, light

Status: G1–G6 done (26 December 2026), waiting for the owner's approval.

| ID | What changes | Files | Tests |
|---|---|---|---|
| G1 | One land surface from real elevation plus river-cut mountain detail; rock, snow and tree line by latitude and height; arid high ground; close-up detail | `landform.ts`, `heights.ts`, `terrain.ts`, `relief.ts`, `tools/bake-mountains.ts` | `landform.test.ts`, seasons tests |
| G2 | Shoreline drawn from the real coast, held to the tiles; dry ground under towns; armies ashore, fleets afloat | `shore.ts`, `standing.ts`, `tools/bake-coast.ts` | middle of every tile on its own side; `standing.test.ts` |
| G3 | Rivers join into streams that widen downstream, bend round walls, lie in valleys; sea depth, waves, foam | `riverNetwork.ts`, `rivers.ts`, `water.ts` | `rivers.test.ts`, including the Yellow River's move |
| G4 | 14 new trees grown by our own tool, placed by climate; woods with natural edges | `tools/bake-trees.ts`, `tools/treebake/`, `forests.ts`, `treeImpostors.ts` | tree sheet tests |
| G5 | Contact shade, steady shadows, brighter sun and sky, softer grading | `post.ts`, `mapView3d.ts`, `clouds.ts` | picture review, speed comparison |
| G6 | Flowing border lines with a wash of the realm's colour; worn, winding roads | `borders.ts`, `roads.ts`, `terrain.ts` | picture review, border browser test |

Balance numbers: none. Downloads: two new files, about 0.9 MB together.

## Part 18b: leaders, holy sites, pilgrimage

| ID | What changes | Files | Balance numbers | Tests | Save |
|---|---|---|---|---|---|
| R1 | Living holders of religious offices: age, temper, standing with each realm, succession | `sim/religion`, `data/authorities` | life span, temper weights, standing drift | succession, determinism | holders |
| R2 | Influence without a head: councils, monasteries, royal cults, ancestral rites; religious legitimacy | `sim/religion`, `data/religions` | legitimacy gains and losses | each form | legitimacy |
| R3 | Religion window, key, faith map view, actions with religious leaders | `app`, `ui`, new commands | costs, cooldowns | commands, browser | requests, cooldowns |
| R4 | Holy sites: held, protected, damaged, contested | `data/holy_sites`, `sim/religion` | income, order, standing | ownership change | site state |
| R5 | Pilgrimage routes and income, safety, closing them | `sim/religion`, `sim/economy` | income per route, risk | income never negative | routes |
| R6 | Religious figures: preachers, scholars, reformers | `sim/characters`, `data` | chance, effect, life | effects, caps | figures |
| R7 | Religious orders; more religious buildings | `data/buildings`, `data/orders` | benefits, prices | one faith's place per town | orders |

To raise with the owner before 18b: brief §7.6 says no real religious figures as clickable pieces,
and §5.11 calls the authorities "non-playable seats". R1 as asked needs named holders. The plan is
invented or clearly marked names in office, shown in a window and never as pieces on the map.

## Part 18c: towns, landmarks, holy places

| ID | What changes | Files | Tests |
|---|---|---|---|
| G7 | Town plans by culture, ground, size and coast; textured architecture at one scale | `settlements.ts`, `townSurfaces.ts` | settlement tests, state still shown |
| G8 | About 30 great cities and the holy sites, right for the date | `settlements.ts`, new `landmarks.ts`, `docs/HISTORY_NOTES.md` | date checks |
| G9 | Pilgrims, carts, smoke, birds, boats, from the state only | `merchants.ts`, `wildlife.ts`, `smoke.ts` | off on Low and reduced motion |

## Part 18d: holy wars, reform, schism

| ID | What changes | Files | Balance numbers | Tests | Save |
|---|---|---|---|---|---|
| R8 | Holy wars as campaigns: call, pledge, march, outcome, aftermath | `sim/religion`, `data/crises` | pledge size, length, rewards | whole campaign, AI | campaigns |
| R9 | Movements, heresy and reform | `sim/religion`, `data/movements` | spread, response costs | shares sum to 100% | movements |
| R10 | Schisms and rival leaders | `sim/religion` | chance, length | two claimants | claimants |
| R11 | Realm policy per faith group; a ruler's conversion | `sim/religion`, new commands | income, order, migration | every policy | policies |
| R12 | Computer realms use all of it | `ai` | work-unit cap | AI determinism under delay | none |
| R13 | Ambitions, achievements, Chronicle, hints, encyclopedia, sounds, end screen | `app`, `ui`, `data`, `locales` | none | text keys present | none |

## Part 18e: armies, ships, effects, interface

| ID | What changes | Files | Tests |
|---|---|---|---|
| G10 | Animated figures by culture and troop, banners | `armies.ts`, `marching.ts` | marching tests, picking |
| G11 | Ships per culture, wakes; siege camps matching the works built | `armies.ts`, `wakes.ts`, `siegeCamp.ts` | ships tests |
| G12 | Dust, smoke, fire, weather from existing events | `atmosphere.ts`, `smoke.ts`, `seasons.ts` | reduced motion |
| G13 | Portraits, event pictures, labels, panel room | `ui`, `app`, `townSigns.ts` | browser tests at every interface size |
