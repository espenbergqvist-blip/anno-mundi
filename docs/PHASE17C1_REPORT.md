# Phase 17c-1 report: the Yellow River (J1)

Phase 17c comes in three parts by your decision:
- 17c-1: the Yellow River;
- 17c-2: the routes to the Americas;
- 17c-3: the starting maps.

J2 (the new tutorial) was dropped, and the old tutorial stays.

Branch: `phase-17c-1`. Built and tested on 5 December 2026. It is not on the public site yet: that happens when you approve it.

## What was built
- **Eight courses of the Yellow River from 1000 to 1500.**
  - The map used to draw the modern river, which only dates from 1855.
  - It now draws the river where it ran in each year.
  - The courses are in `data/map/river_courses.json`.

| Year | What happened | The river afterwards |
|---|---|---|
| (1000) | — | The old Eastern Han course, past Puyang and Liaocheng to the sea near Lijin |
| 1048 | Breach at Shanghu | North across Hebei, past Daming and Jizhou, to the sea near Tianjin |
| 1128 | The Kaifeng governor cuts the dikes to stop the Jin | South-east past Juye into the Si and the Huai |
| 1194 | Breach at Yangwu | Past Caozhou to Xuzhou and the Huai |
| 1344 | The Baimao breach | North into the Grand Canal, then (in the game) to the sea by the Ji river |
| 1351 | Jia Lu's repairs | Back past Xuzhou to the Huai |
| 1391 | Breach at Heiyangshan | South past Chenzhou into the Huai at Shouzhou |
| 1495 | Liu Daxia closes the breaches | Past Shangqiu, Xuzhou and Suqian to the Huai (until 1855) |

- **What a change of course does:**
  - a large event card with a picture, and a sober Chronicle line;
  - towns within about 28 km of the new stretch lose 15% of their people;
  - for 5 years those towns have less order (−20% at first) and slower growth, both fading year by year;
  - your flooded towns are listed in the turn summary;
  - 1351 and 1495 were repairs, not floods, so nobody is lost.

  Who floods, in one test game:

  | Year | Flooded towns |
  |---|---|
  | 1048 | Baima, Cangzhou, Daming, Hejian, Jizhou |
  | 1128 | Baima, Caozhou, Chuzhou, Xuzhou |
  | 1194 | Caozhou, Kaifeng |
  | 1344 | Caozhou, Qizhou, Songzhou, Xiaqiu |
  | 1391 | Chenzhou, Chuzhou, Kaifeng, Shouzhou, Sizhou |
- **The rules follow the river:**
  - armies pay the river-crossing cost only where the river runs that year;
  - battles fought across it count as river battles;
  - the computer plans its marches with the same river.
- **Both maps redraw the river when it moves.** Old saves load with the river of their year.
- **A fix you never saw:** rivers on the 3D map were built facing downwards, so they had never been visible from above, anywhere in the world. They now show.
  - They wind gently instead of stepping along the map grid.
  - Pictures: `docs/mockups/phase17c/yellow_river_*.png`.

## History
- I opened:
  - the Song, Yuan and Ming dynastic histories' chapters on the river (*Song shi* 91, *Yuan shi* 66, *Ming shi* 83, on Wikisource);
  - the English and Chinese Wikipedia articles on the river's course changes.
- The events and their dates are attested there.
- The exact lines the river followed are my best estimate, accurate to about 1°.
- Everything is marked "estimated", with the uncertain points (`[U]`) and alternatives in `docs/HISTORY_NOTES.md`.
- No reliable death toll per town exists in what I read. The "over a million dead" sometimes given for 1048 is weakly sourced, so the 15% is a sober estimate.
- **Two dates are debated:**
  - **1128 or 1194:** the traditional count makes 1194 the great southward shift, while modern historians date it to 1128. The game has both as two steps.
  - **1344–1351:** where the river reached the sea in these years is unclear. The game's line is a stand-in.
- **Left out on purpose:**
  - the "Eastern Flow" branch of 1060–1099, because the game has one course at a time;
  - the Mongol breach of 1234;
  - the breaches of 1286–1298 and 1489.

  Each could be added as its own course.

## Test results
- 106 test files, 805 tests, all pass. Lint, formatting, type checks and data validation pass.
- New tests check:
  - each course in its year;
  - a crossing of the old bed is free once the river has moved, while the new one costs;
  - the event fires in the right year;
  - the right towns are flooded and lose the right number of people;
  - repairs flood nobody;
  - the harm fades;
  - replays are identical;
  - the 3D rivers face up;
  - the format-19 save loads.
- **Save format 20:** a flooded town remembers its harm. Old saves are upgraded, with a format-19 fixture test.
- **Golden hash changed on purpose**, to `273b8d5cf1cd5463`. Only the save version differs: with the old version number the old hash comes back.

## Performance (brief §10)
- A 150-turn whole-world run took about 1 minute, with no rule failures.
- The average turn takes 0.3 seconds and the slowest 1.2 seconds.
- Route-finding looks up the river once per year, not at every step.

## Known issues
- **Green banks and river mist (3D map):** the green, watered banks and the river mist are worked out when the map opens. After the river moves they stay on the old course until you reload.
- **The 1344 line is a stand-in** (see History).
- **Rivers on the 3D map are new to you.** They look natural in the pictures, but tell me if they are too strong, too thin or the wrong colour.

## Deviations
- The plan expected the course to be kept in the save. It is worked out from the year instead, like Adam's Bridge, so it can't drift out of step. The save change (format 20) is only for the lasting harm to flooded towns.

## Next
When you approve:
1. Tag `phase-17c-1`, merge to `main` and deploy.
2. Refresh the screenshot pictures (rivers now show on the 3D map).
3. Start 17c-2, the routes to the Americas, with the ship technology no earlier than 1300 and Tuʻi Tonga playable.
