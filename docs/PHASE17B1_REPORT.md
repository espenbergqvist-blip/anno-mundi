# Phase 17b-1 report: war (N2, N3, N4, N5, N9, N12, N13)

Phase 17b is split in two by your decision. This is part 1, war:
- seven of your noticeable updates;
- one bug you reported during the build (empty towns said your army had no troops).

Plan: `docs/PHASE17_PLAN.md`. Branch: `phase-17b`. Built and tested on 5 December 2026. It is not on the public site yet: that happens when you approve it.

## What was built
- **N12: peasants.**
  - Every town can raise a cheap unit of peasants, one kind per culture group (16 in all), even without barracks.
  - They are weak: 160 men, attack 3, defence 2, little armour, low morale, 120 coin.
  - The computer raises them only when it can't recruit anything better.
- **N13: no trespassing.**
  - Armies can't stand in a realm's land without military access, or a war with that realm.
  - Armies already there when the right ends are walked out to the nearest ground they may stand on, with a notice ("Your army had no right to stay in the lands of … and has withdrawn to the nearest open ground.").
  - Beaten armies retreat, and ships land, only where they are allowed.
- **N9: armies break.**
  - An army beaten three times in one turn breaks: its men are scattered or taken captive (never executed). Armies of more than 2,400 men hold together.
  - Every recent defeat (up to 4 turns back) costs morale.
  - After each defeat some stragglers scatter: 10% more per defeat, up to 40%.
- **N4: starving a town out works.**
  - When a siege begins, the town has food for:
    - two years;
    - more with farms, granaries and irrigation;
    - less for the biggest towns.

    At 2 turns a year that is usually 3–6 turns.
  - Your own armies sheltering inside eat the same stores: each one uses up an extra turn of food every turn.
  - When the food is gone, the garrison and armies inside lose 10% of their men each turn, and they fight with less heart (−1 morale per hungry turn).
  - After 4 hungry turns the town **surrenders**:
    - the besieger occupies it (never a sack);
    - armies inside march out unharmed to the nearest free ground.
  - A besieged town **can't recruit**, and its training waits until the siege ends.
  - The town panel and the battle window say **"Food lasts 3 more turns"**, then **"Starving: the town surrenders in 2 turns unless the siege is lifted"**.
  - The computer besieges walls it can't storm, and keeps the siege going, so hunger works for it too.
- **N5: walls need siege works.**
  - Storming a defended, walled town needs siege works, built in the siege camp:
    - palisade: 1 (ladders);
    - timber walls: 2 (rams);
    - stone walls: 3 (towers);
    - large stone walls: 4 (engines);
    - bastions: 5 (engines).
  - The camp builds 1 a turn, or 2 with a big army (8+ companies) or any siege unit.
  - Each siege unit you bring (trebuchet, mangonel, ram crews, engineers) counts as 2 works at once.
  - If there aren't enough, the battle window greys out "Storm the walls now" and says what is missing and how many turns it takes. You can besiege instead.
  - Empty towns, and gates opened by your spy, need no works.
  - The computer follows the same rule.
  - Works also still lower the wall bonus, as before.
- **N3: archers on walls.** Defending archers, crossbowmen and slingers shooting from walls do more damage: +10% on palisades, rising to +30% on bastions. The battle page says so ("Archers on the walls of …").
- **N2: troop matchups.**
  - New entries in the matchup table:
    - a cavalry charge rides down light or levy foot without spears (×1.4);
    - missiles do more to foot with little armour (×1.25);
    - camels unsettle horses (−1 morale);
    - elephants frighten horses more than before (−3 morale, was −2).
  - The existing entries stay: spears against horse, horse against archers, heavy against light foot, horse in rough ground.
  - The battle window lists the matchups that will tell, in plain words, green when they favour you and red when they favour the enemy. For example: "Your spears will blunt their horse."
  - The battle page tells the new moments ("The horsemen of … rode down the lightly armed foot of …").
- **Your bug report: "no troops" when attacking an empty town.**
  - When no fight happens, the battle window now lists your army's troops. That covers attacking an empty town, and choosing to besiege instead of storm.
  - The same fault hid the defenders when you chose to besiege a garrisoned town; that is fixed too.
  - A browser test checks both sides.

- **Your request: Adam's Bridge looks like geography, not a built bridge.** The straight sand road with stones is gone. Both maps now draw what the place looks like: a broken chain of low sandbars, with gaps, in pale shallow water that fades into the sea. Pictures: `docs/mockups/phase17b/adams_bridge_3d.png` and `adams_bridge_2d.png`. Armies still walk across until 1480; only the look changed.

## How the win rates changed (N2, N3)
New tool: `npm run battle-balance`. It runs every night on GitHub.
- It fights standard match-ups 400 times each, with the old rules and the new.
- For each one it finds how many defending companies are needed to hold.

| Match-up | Companies needed to hold: before | After |
|---|---|---|
| Mixed Byzantine army vs spearmen | 9 | 9 |
| 2 heavy horse vs peasants | 12 | 12 |
| 2 light horse vs peasants | 8 | 8 |
| 2 archer companies vs peasants | 6 | 6 |
| 6 archer companies vs spearmen | 4 | 4 |
| 4 heavy horse vs spearmen | 9 | 9 |
| 4 camel companies vs light horse | 5 | 5 |
| 2 elephant companies vs heavy horse | 1 | 1 |
| 10 spearmen storm stone walls held by archers | 13 | **12** |
| 10 spearmen storm stone walls held by spearmen | 8 | 8 |

**Honest finding: the new matchups change open-field results very little.**
- In a close fight they tip some battles: an attack on 5 peasant companies by archers went from 66% to 69% won.
- They don't move how many troops it takes to hold, even at much stronger values (I tried up to ×3).
- The cause is in the battle rules from Phase 3:
  - every company on a side strikes the same enemy company first;
  - damage beyond what destroys that company is lost.

  So a harder blow mostly kills men who were already falling, and the number of companies decides close fights.
- The fix would let surplus damage carry over to the next company. It changes every battle, so I didn't do it without asking. It is in `docs/IDEAS.md` and in the questions below.
- Archers on walls do matter: a garrison of archers on stone walls now holds with one company fewer.

## Test results
- **Unit tests:** 766 of 766 pass (741 at the end of 17a). New tests cover:
  - peasants;
  - trespassing: a direct test, plus 100 computer turns with no army left where it may not be;
  - armies breaking (5 tests);
  - stores, food running down, armies inside starving, surrender with armies marching out, hungry morale, no recruiting under siege (`tests/sim/starveSiege.test.ts`);
  - siege works: refused with the turns it takes, siege units counting, empty and unwalled towns, small and big camps;
  - each new matchup and the matchup list;
  - archers on walls by level;
  - the computer besieging walls it lacks the works for.
- **Browser tests:**
  - the army test now besieges Sredets, waits for the works and then storms it;
  - the siege test checks the "Food lasts … more turns" line, and that both sides list their troops when there is no fight;
  - the whole Chrome suite: 60 of 60 pass (five slow ones were re-run on their own after a run that shared the machine with the unit tests).
- **Determinism:** the golden hash changed on purpose, from `31156dc7e950bf39` to `99758a6b295ed24a`. I checked that with the old save version number the old hash comes back. So in the golden test's game the only difference is the version number: that game has no sieges or breaking armies.
- **Save format:** 17 → 18 (armies remember recent defeats; sieges count hungry turns). Old saves load: there is a migration and a format-17 fixture test.

## Known issues and honest notes
- **Matchups are small in the field** (see above). Your decision below.
- **"Every culture gets a basic siege-engine option" (plan, N5):** I didn't add 16 new siege units. Every realm can build siege works in its camp, so no culture is stuck. Eight culture groups also have siege units to bring. If you want a siege-engine unit for every culture, that fits naturally into 17b-2's culture flair (N1).
- **Hot-seat:** a surrender is shown to both players in their turn summaries.
- **Pictures:** no new screenshots in `docs/mockups/`. The new lines in the battle window and town panel are easiest to see in the game (playtest sections C–E).

## Deviations from the plan
- **N4 balance keys:**
  - surrender comes after a number of hungry turns (`siege.surrenderAfterTurns`, 4), not at a share of the garrison;
  - armies inside count as `siege.insideArmyUse`;
  - stores use `siege.storeFarmBpPerYear` and `siege.storesLessPctByTier`;
  - morale uses `siege.hungerMorale`.
- **N3:** the plan said siege engines would count as missile units. They don't: engines count towards siege works (N5), which already lowers the walls.
- **N2:** the new values extend the existing `battle.matchupPct` table, with two new keys, `battle.fearMorale` and `battle.unarmouredMaxArmour`.
- **Data:**
  - new balance keys, each with its reason;
  - `battle.matchupPct` gained three entries;
  - the reason for `siege.starvationBp` now mentions armies inside;
  - 16 new peasant units;
  - nothing deleted or rewritten.
- **No new npm packages.** One new tool (`tools/battle-balance.ts`) and one new nightly job.

## Questions for you
1. **Make troop types count much more in battle?** (Recommended: yes, as the first job of 17b-2.) Damage that destroys one company would carry over to the next. Spears, charges, archers and elephants would then matter clearly, and every battle's balance would shift; I would re-tune with the balance tool and report the new win rates. Or keep battles as they are now.

## Next
When you write **approved**, I will:
1. merge 17b-1 to `main`, tag it `phase-17b-1` and deploy it;
2. start **17b-2**, world and wealth: N1, N6, N7, N8, N10 and N11, plus your answer to question 1.
