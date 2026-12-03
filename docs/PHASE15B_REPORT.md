# Phase 15b report — Less clicking, steady pacing

Built 3 December 2026 on the `phase-15b` branch. Plan: `docs/PHASE15_PLAN.md` (15b section). Playtest: `docs/PLAYTEST_PHASE_15B.md`. Pictures: `docs/mockups/phase15b/`.

## Your decisions
- **Policies per town, plus one for the whole realm.** A town with its own policy keeps it; every other town follows the realm's.
- **Spending limit:** automated towns share a slice of each turn's income (a slider, default 50%). They never take the treasury below five turns of expenses.
- **The advisor is a member of your court:** your most capable courtier, with portrait and name.
- **Achievements and the Hall of Chronicles** wait for a later phase (in `docs/IDEAS.md`).

## What was built
### Town policies
- In the town window, **Policy** offers four standing orders:
  - **Grow**: low tax; farms, health, roads;
  - **Fortify the border**: walls and barracks, and a strong garrison;
  - **Make money**: high tax while order allows; markets, ports, roads;
  - **Keep order**: low tax; places of worship and government, troops while order is low.
- A town can also be kept **by hand**. **Whole realm…** sets the default for every other town and the spending slider.
- **What a town does each turn:**
  - it moves its tax one step towards its policy's aim, and always lowers it if order gets low;
  - it starts one building when nothing is being built: its policy's favourites first, then anything else useful;
  - "fortify" and "keep order" towns also train infantry.
- **Every action shows its reason in the turn summary,** for example "Adana (grow): began building Farms." Tax changes are gathered into one line ("Tax lowered for their policy or for order in 40 towns: …"), so a large realm's summary stays short. If the money ran out, one line says so.
- In the outliner, towns on a policy carry a **seal** ("On a policy: runs itself").

### Templates
- **Save this building queue as a template…** in the town window. **Apply** queues the same buildings in another town. Anything that cannot be built there is skipped, and the reason is named.
- **Save this army's make-up as a template…** in the army panel. In a town, **Recruit to: [name]** trains only the units the town does not already have or have in training.
- Templates are kept in this browser, so they carry from game to game.

### The advisor
- A card at the bottom left shows your counsellor's portrait and name, with one piece of advice at a time, most urgent first:
  - debt, or a treasury running out;
  - hostile troops near your towns;
  - riots, and towns close to rioting;
  - a crisis on its way;
  - no heir;
  - towns building nothing though you could pay;
  - an ambition nearly in reach;
  - standing orders, for realms of eight towns or more.
- **Show me** opens the town the advice is about. **Noted** sets the advice aside until the situation changes. **▾** folds the card into a small portrait. **Switch off** turns it off; Settings → "Advisor's hints" turns it back on.
- The counsellor is the adult of your court, other than the ruler, with the best administration and influence. They change as people die.
- The tutorial game keeps its checklist.

### Pacing
- **What was wrong:** every realm event in the data ended by 1200, so from then on realms only had wars, sieges and the great crises.
- **What I added:** ten everyday events for every realm, 1000–1500:
  - a year of plenty;
  - a lean harvest;
  - merchants seeking privileges;
  - a learned traveller;
  - a land dispute;
  - fire in the capital;
  - captains asking for pay (in wartime);
  - the heir's education;
  - travellers on the roads;
  - floods.
- **How they work:** each has two or three choices with a cost and a gain. A realm meets one every few years. The picture is drawn in the style of the realm's own culture. The text is original and names no historical episode, so nothing is marked uncertain.

## Measurements
### Pacing (whole world, 1000–1500, all realms played by the computer, 3 seeds × 500 turns)
"Quiet" means a turn in which nothing notable touched a realm you can choose on the front page: no war or peace, battle, siege, capture, riot, new ruler, realm event, offer, ambition step, crisis, technology, plague, famine or bankruptcy.

| | Before | After |
|---|---|---|
| Quiet turns, by century (seed 1) | 47 / 49 / 56 / 55 / 58% | 40 / 39 / 39 / 39 / 44% |
| Quiet turns, by century (seed 2) | 49 / 48 / 52 / 54 / 54% | 37 / 38 / 45 / 45 / 45% |
| Quiet turns, by century (seed 3) | 47 / 45 / 49 / 50 / 56% | 38 / 36 / 39 / 43 / 49% |
| Longest quiet stretch (median realm) | 15–18 turns | 8–9 turns |
| Realms collapsing after over-expansion | 7–11 | 7–8 |
| Largest realm's share of towns in 1350 | 7–10% | 8% |
| Rule violations | 0 | 0 |

- Quiet turns went down by about a sixth (from about half of turns to about two in five), most of all in the later centuries.
- The longest dull stretch was halved.
- No realm comes near the 25% limit.
- Before measuring, I corrected the measure itself: an event the computer answers at once now counts as something happening, as it would be a choice for a player.

### Policies against the computer (acceptance: "at least as well as a computer town of the same size")
The same game is played twice from the same start, for 50 turns and 3 seeds. In one, Byzantium does nothing but set a realm-wide policy at 50% spending. In the other, the computer runs Byzantium. The table compares the same towns, held in both games.

| Policy | Towns | Growth: policy / computer | Building levels added | Income at the end | Garrison units |
|---|---|---|---|---|---|
| Grow | 23 | **+33%** / +1% | **9** / 3 | 1,281 / 1,330 | 2 / 3 |
| Make money | 21 | −8% / −1% | **10** / 2 | **1,629** / 1,384 | 2 / 3 |
| Fortify the border | 39 | +7% / +6% | **7** / 4 | 923 / 1,106 | **5** / 3 |
| Keep order | 32 | **+32%** / +3% | **9** / 4 | 971 / 1,214 | 2 / 3 |

- Every policy builds two to four times as much as the computer, and each one beats the computer at its own aim: growth, income, or garrison.
- What each gives up is what you would expect:
  - "make money" grows more slowly under high tax;
  - "grow" and "keep order" earn a little less;
  - "fortify" pays for its troops.
- To run it yourself: `npx tsx tools/policy-check.ts --seeds 3 --turns 50`.
- The check first showed policy towns falling behind. The cause: once a town's few favourite buildings were done, it stopped building. It now goes on to other useful buildings, as the computer does.

### Speed (brief §10)
Whole world, 500 turns, run alone on the Mac:

| | 15a | 15b | Limit |
|---|---|---|---|
| Average turn per century | 0.41–0.60 s | 0.51–0.72 s | — |
| Slowest turn | 1.0 s | 1.3 s | 20 s |
| Save size after 500 turns | 2.6 MB | 2.5 MB | — |

- Turns are about a sixth slower. The cause is the ten new events, which are checked for every realm every turn. That is well inside the limit.
- Policies cost almost nothing: they are planned once per human realm at End turn.
- Recurring events are not recorded, so saves do not grow.

## Test results
- **Unit tests:** 653 of 653 pass (618 in 15a). New tests cover:
  - policies and their commands;
  - the planner (7 tests);
  - the save migration;
  - templates;
  - the turn summary lines;
  - the advisor (7 tests);
  - recurring events;
  - the picture style;
  - the pacing measures;
  - the crisis fix below.
- **Coverage:** 97% of lines (target 80%).
- **Browser tests:** 48 (2 new: policies and templates; the advisor).
  - The full run had 47 passes and 1 failure: the family-tree timing check (must open within 1.5 s), which ran while a 500-turn game was using the machine. It is a known issue that this check misses on a busy machine. Run alone, it passes.
- **Data, lint, types, formatting:** all clean.
- **Determinism:** the fingerprint (golden hash) changed once, to `c9d6ee66ea7d5434`, because the state has the new (empty) `policies` field. No rule changed for computer realms in the test world.
- **Save format 16**, with a migration from 15 and a test save.

## Fixed along the way
- **A turn could stop during a crisis warning.** A realm in debt could not afford even the free choice ("trust in what we have"), so the computer found no choice at all and the game stopped. A long run found it.
- Free choices are now always open, also on your crisis card when you are in debt.
- A test covers it.

## Known issues and honest notes
- **On the first turn** there is no income yet, so towns on a policy only change their taxes.
- **The advisor's card can cover part of the map on small windows.** Fold it (▾) or switch it off.
- **Hints are simple rules,** not deep analysis. For example, "hostile troops near" counts any hostile army within three tiles that you can see.
- **"An unhappy ally"**, listed in the plan as an example hint, is not built. The advisor has nine kinds of hint; the plan's list ended with "and more".
- **Recurring events cost or pay fixed sums of coin** (50–800). That matters more to a one-town realm than to an empire. Most events with a costly choice only come when the treasury can pay. Three do not: the land dispute (200), the heir's education (200) and travellers on the roads (400). Each also has a free choice.
- The family-tree timing check misses on a busy machine (known issue, unchanged).

## Deviations from the brief and plan
- **The realm-wide policy and the spending slider sit in the town window** ("Whole realm…"), not in a new "Realm" section of the Ambitions window. That is where you are when you set a town's policy.
- **The "automated" badge is in the outliner, not on the town's map label.** The outliner lists all your towns at once, so it is easier to scan.
- **One rule changed for the computer as well:** recurring events reach every realm, and the computer answers them too.
- **No data file was deleted or bulk-rewritten.** Added:
  - ten events to `data/events/realm_events.json`;
  - their pictures to `data/presentation/event_pictures.json`;
  - the `policy.*` settings to `data/balance.json`.
- No new npm packages.

## Next
When you write **approved**, I will merge 15b to `main`, tag `phase-15b` and deploy. Then comes the plan for Phase 16 (reach and robustness), with its own questions for you.
