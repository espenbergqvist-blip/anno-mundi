# Phase 19 plan: "Wonders of the World"

Scope: `docs/PHASE19_PROMPT.md`. The full table of 150 is in `docs/PHASE19_MONUMENTS.md`. Pictures of the style sample: `docs/mockups/phase19/`.

## What was measured first

**Incomes.** Two computer-only games (seeds 1 and 2) to 1400. Income per year, in coin, before costs:

| Year | Small realm (lower quarter) | Middle realm | Large realm (upper quarter) | Middle owner of a monument town |
|---|---|---|---|---|
| 1003 | 1,300 | 2,500 | 5,900 | 11,500 |
| 1100 | 11,000 | 31,000 | 68,000 | 85,000 |
| 1201 | 40,000 | 98,000 | 189,000 | 244,000 |
| 1300 | 59,000 | 139,000 | 241,000 | 334,000 |
| 1400 | 65,000 | 156,000 | 283,000 | 362,000 |

Incomes grow about sixty times over between 1000 and 1400. A fixed price of 12,000 to 50,000 coin would be out of reach for small realms in 1000 and pocket money for everyone by 1200. So the price has to follow the builder's income.

**Proposed price** (asked of the owner): at the start of the works the price is fixed at a number of years of the realm's own income: local 2.5, regional 4, realm-wide 6. It is never below a floor (12,000, 25,000 and 50,000 for a town of size 4; a quarter of that for size 1, up to full at size 4), and never above a ceiling that rises with the century, so a great empire doesn't pay absurd sums for a small town's monument.

**Cards sharing a design today** (W13): 228 buildings share 100 drawings (192 of them share one); 459 units share 54; 402 character traits share 63; 119 events have 105 different recipes but only 25 scenes, so many look alike (11 use the river scene, 11 the marching army). Technologies and goods already have one each.

## The work, by ID

| ID | What | Files | Numbers in `balance.json` | Tests | Saves |
|---|---|---|---|---|---|
| W1 | Research, table of 150, sources | `docs/PHASE19_MONUMENTS.md`, `data/sources.json` | none | source links resolve | none |
| W2 | Data and checks | `data/monuments/*.json`, `sim/data/schemas.ts`, `tools/lib/validateData.ts` | none | one per town, regional totals, card and model present | none |
| W3 | Three stages on a track of their own | `sim/economy/monuments.ts`, `sim/turn.ts` | `monuments.cost`, `years`, `floor`, `ceiling`, `stagePct`, `sizePct` | cost, stages, pause, siege and riot, one project per realm | new town record; format 29 to 30 |
| W4 | Who can build | `sim/economy/monuments.ts` | `monuments.leadYears` | each reason in plain words | none |
| W5 | Effects near and far, upkeep, stacking cap | `sim/economy/formulas.ts`, `end of turn` | `monuments.effect`, `reachTiles`, `stackCap`, `upkeepBp` | each kind, caps, hover breakdowns | cached effects rebuilt on load |
| W6 | Capture, damage, repair, faith | `sim/war/*`, `sim/economy/monuments.ts` | `monuments.repairPct` | sack, massacre, repair, unfitting faith | damage flag |
| W7 | Overlap with realm landmarks | `sim/economy/eligibility.ts` | `monuments.landmarkCreditPct` | landmark kept, credited, no longer offered | none |
| W8 | Computer realms build | `ai/monumentAi.ts` | `monuments.ai.*` | deterministic, never bankrupt | none |
| W9 | Reports, Chronicle, full-screen card | `sim` events, `ui/MonumentMoment.tsx` | none | messages, skipping | none |
| W10 | 150 models | `render3d/src/monuments/*` | none | every id has a model; size and triangle limits | none |
| W11 | 150 cards | `ui/src/monuments/*` | none | every id has a picture; no two alike | none |
| W12 | Town window, map marker, Wonders window | `ui/`, `app/`, `render3d/` | none | browser tests | none |
| W13 | More designs for the other cards | `ui/src/icons`, `ui/src/illustrations`, `data/presentation` | none | shared designs counted before and after | none |

## Overlaps with the 34 realm landmarks (W7)

The same building: Great temple of Thanjavur (Chola), Great mosque extension (Córdoba), Phoenix Hall (Japan), Haʻamonga ʻa Maui (Tonga), Temple of Kukulcan (Chichén Itzá), Throne hall of Dongola (Makuria), Tripitaka hall (Goryeo, now Haeinsa), Wooden pagoda (Liao, now Yingxian), Great minaret (Karakhanids, now Kalyan), Great monastery (Pala, now Somapura). Close, but another building: Temple mountain (Khmer), Great vihara (Srivijaya); these two stay.

## Overlaps with famous buildings already on the map

A monument stands in for the old drawing of the same building (`replaces` in the model list), so nothing is drawn twice. Pisa's tower, Giza's pyramids, Angkor Wat and Nan Madol already do this.

## Known limits of the style sample

The six models are shown through the picture tool only. Nothing of Phase 19 can be reached in the game until the rules are in.
