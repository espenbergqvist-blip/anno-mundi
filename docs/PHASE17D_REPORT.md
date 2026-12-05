# Phase 17d report: your four requests

Branch: `phase-17d`. Built and tested on 5 December 2026. It is not on the public site yet: that happens when you approve it.

## What was built
- **The short campaign plays 1000–1500 in turns of a year and a half** (your choice; same goal, now by 1500):
  - the turns alternate summer and winter: Summer 1000, Winter 1001, Summer 1003 … about 334 turns in all;
  - the New chronicle screen and the New game window show "1 turn per 18 months" for the short campaign (fixed); the long campaign keeps 1 or 2 turns a year;
  - everything counted in years follows: each turn brings about a year and a half of income; buildings, ceasefires, sieges, plagues and cooldowns last the same number of years (rounded up to whole turns: a 3-year building takes 2 turns, a 2-year one also 2);
  - yearly things (ageing, births and deaths, governors, diplomacy, inventions) happen once for every New Year a turn passes, so twice in some turns;
  - long campaigns play exactly as before: the 100-turn replay test gives the identical result (its fingerprint changed only because the save format number went up).
- **Unknown land is black** instead of pale vellum, on the big map (2D and 3D) and on the minimap.
- **Armies walk into a garrison:** an army ordered into one of your own towns now walks along its route on the map, then joins the garrison, instead of vanishing. This works both when it arrives at once and when it arrives at the end of a later turn.
- **The Thames reaches the sea:** the map source's river line stopped near Gravesend, two map squares short of open water. A new small data file carries river mouths on to the coast, and the map was rebuilt; only those two river edges changed (`estimated`, `[U]`, see the history notes).

## How to playtest
Follow `docs/PLAYTEST_PHASE_17D.md` (about 20 minutes).

## Test results
- 835 rule tests pass (new: the 18-month calendar, incomes over two 18-month turns, the short campaign's end year and turn length, a format-21 save loading as format 22).
- 23 browser tests for the start screens, saves, settings, armies and rally points pass, including a new one that plays two short-campaign turns and checks the dates.
- Lint and data checks clean.
- Two whole computer-only short campaigns (334 turns each, the whole world, to 1500): **no invariant failures**; about 730–750 wars, 1,200–1,300 captures, 12–14 dynasties ended; the largest realm holds 8% of the world (Song); saves about 2.9 MB.

## Performance vs brief §10
The two long runs shared the Mac with the browser tests, so their turn times (2–2.8 s on average, 10 s at worst) say little; an earlier quiet run of the same world measured 0.3–0.4 s per turn. Nothing in this phase adds work per turn except the yearly routines running twice in some turns.

## Known issues
- I could confirm in the browser that an ordered army reaches and joins the town, but screenshots are too slow to catch the 1–2 second walk itself: please check it by eye (checklist C).
- Old short-campaign saves keep their old turn length (1 or 2 turns a year), but now run to 1500 like new ones.

## Deviations
- None from your requests. Save format 22 (with a migration and a fixture save).

## Next
Waiting for your "approved". Then I merge to `main`, tag `phase-17d` and the site updates.
