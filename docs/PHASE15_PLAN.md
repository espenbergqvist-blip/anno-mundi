# Phase 15 plan — Depth that pulls you forward

Started 3 December 2026, from Build Prompt v3 (`docs/BRIEF_V3.md`), Pillar F items 1–6. Branch `phase-15a`, then `phase-15b`.

## In plain words
Until now the game has looked and sounded better each phase. Phase 15 changes how it **plays**: the player should always have something worth wanting, the world should push back in ways they can see coming, rival rulers should remember what was done to them, and the dull parts (clicking every town every turn) should be optional.

## Owner decisions (3 December 2026)
1. **Split:**
   - 15a "A realm with purpose": ambitions, era crises, rulers with memory;
   - 15b "Less clicking, steady pacing": policies, templates, the advisor, pacing.
2. **Ambitions are all open at once.** Every ambition of the realm is listed and can be completed in any order; nothing is chosen or locked. Each era's ambitions open when the era begins, and stay open after it.
3. **Era crises are historically brutal.**
   - They are close to the real scale: for example, the Black Death can kill a third or more of a town's people, and the Mongol storm can take whole provinces.
   - The warning and the preparation still matter, so a prepared realm loses clearly less.
   - Difficulty scales them; at the easiest setting they are softened.
   - Tone stays sober (CLAUDE.md rule 12).

## What already exists (built on, not rebuilt)
- **15 world events** (`data/events/world_events.json`): the Seljuk migration, the Schism, the rise of the Mongols, the Black Death and others. Each fires once in a window of years with one effect. It has no warning, no choice and no aftermath.
- **33 featured realms** with realm cards (history, strengths, dangers, one line of "ambition" text, which is not yet a game goal).
- **One campaign goal per game** (for example "100 settlements by 1500").
- **Attitude** between realms, from −100 to +100, the sum of listed reasons the Diplomacy window already shows.
- **AI personalities**, fixed per realm, which steer building and war.
- **Governors** as character posts; story events with choices; a tutorial checklist.
- **The long-run test suite** (`npm run longrun`).

## Proposed split
- **15a "A realm with purpose":** ambitions, era crises, rulers with memory.
- **15b "Less clicking, steady pacing":** town policies, build and recruit templates, the advisor, and pacing tuned from long-run data.

## Tasks
### 15a
1. Plan and decisions (this file).
2. **Ambitions.**
   - Each of the 33 featured realms gets 3–5 historically inspired ambitions, spread over early (1000–1150), middle (1150–1350) and late (1350–1500).
   - Examples: Byzantium "Restore the eastern frontier" (hold Antioch and Edessa); Song "The southern fleet" (a navy and five harbours); Mali "The gold road" (hold the Saharan trade towns).
   - Every other realm gets ambitions from generic templates: unite your culture's lands, a great city, a faith's holy places, a rich treasury, a lasting alliance.
   - An ambition is a chain of 2–3 steps with checks the game can test: hold places, reach a size, gold, allies, faith, buildings, a fleet.
   - Rewards: prestige, legitimacy, coin, a lasting bonus; each completed step gets a Chronicle entry.
   - All of a realm's ambitions are open at once (owner decision 2). The Ambitions window lists them with progress and what is still needed.
   - The computer's realms pursue ambitions too. This steers their wars and building, and the player can read them.
3. **Era crises.** Five world events become crises that run over several turns, in stages:
   - a **warning** years ahead, with what is coming and where;
   - a **choice** of how to prepare (for example walls and garrisons, granaries and quarantine, alliances, paying tribute);
   - the **crisis** itself, with effects that depend on the preparation;
   - an **aftermath** (recovery, opportunity, Chronicle).
   - Candidates: the Seljuk advance, the crusades, the Mongol storm, the Black Death, the Little Ice Age.
4. **Rulers with memory.**
   - Each realm remembers what others did to it: grudges (war, land taken, broken treaties, raids) and gratitude (gifts, help in war, marriages, freed land). The memories fade slowly.
   - Each ruler has a temperament from their traits (forgiving or vengeful, bold or cautious).
   - Diplomacy explains in plain words: "Remembers that you took Antioch (−20, fading)", "Wants: Edessa".
   - Rival goals show in Diplomacy, so the player can see them coming.
5. **Save format 15** with a migration and fixture; balance numbers in `balance.json` with `why`; unit and property tests; the determinism suite; long runs to check that crises and ambitions keep realms alive and the world varied.
6. Report, playtest checklist, screenshots, `PROGRESS.md`.

### 15b
7. **Town policies:** optional per town or per province, such as "prioritise growth", "fortify the border", "make money" or "keep order". An automatic governor builds and sets taxes within a spending limit you set, and reports what it did and why.
8. **Templates:** a library of build queues, and "recruit to template" for armies.
9. **The advisor:** a counsellor portrait in your culture's style. It gives short hints about the situation, which you can dismiss or switch off. It replaces the tutorial checklist after your first game.
10. **Pacing safeguards:**
    - long runs measure turns with nothing to do, realms collapsing from overreach, and runaway giants;
    - balance is tuned until the middle of a long game stays eventful;
    - the measurements before and after go in the report.
11. Tests, report, playtest checklist, `PROGRESS.md`.

## Acceptance (measurable)
- The determinism suite passes with an updated golden hash: game rules change in this phase. Each change of the hash is explained.
- `packages/sim` coverage is still at least 80%; every new formula has unit tests.
- Every featured realm has 3–5 ambitions, and every realm has at least 2 (`validate-data` checks this).
- **Crises:**
  - every crisis has a warning at least 2 turns ahead;
  - in a 300-turn long run, a realm that prepared for a crisis loses measurably less than one that did not.
- **Ambitions:** in 20 long runs (seeds), the computer completes ambitions at a believable rate (target 1–3 per major realm per century). No realm is stuck pursuing an impossible one: impossible ambitions are dropped.
- **Pacing (15b):**
  - the share of player turns with nothing to decide goes down;
  - no realm holds more than 25% of all settlements by 1350 in the long runs (median);
  - measured before and after.
- Speed: the end-turn time stays within the brief §10 budget.

## Assumptions (stated, not blocking)
- **Historical content:** ambitions and crises are written from model knowledge. They are marked `estimated` ("model knowledge — needs verification") unless a source is actually opened. Uncertain points are marked `[U]` and recorded in `docs/HISTORY_NOTES.md`.
- **The crusades are treated soberly.**
  - They appear as a crisis for the realms of the Levant and Anatolia, and as a call that Latin realms may answer or ignore.
  - Neither side is shown as heroic or villainous. There are no massacres as a game option.
  - The language follows CLAUDE.md rule 12.
- **Crisis strength** follows the difficulty setting, as the computer's aggression already does.

## 15b — Less clicking, steady pacing (started 3 December 2026, branch `phase-15b`)

### Owner decisions (3 December 2026)
1. **Policies per town and for the whole realm.** Each town can have its own policy. A realm-wide default covers every town without one.
2. **Spending limit:** automated towns share a budget each turn. It is a share of the turn's income set with a slider (default 50%), and they never take the treasury below a reserve.
3. **The advisor is a member of your court:** your most capable courtier, with their portrait and name. They change as people die.
4. **Achievements and the Hall of Chronicles** (brief Pillar F item 7) wait for a later phase (`docs/IDEAS.md`).

### Technical approach (my decisions)
- **Policies are game state** (save format 16, with a migration and a fixture save): `policies[faction] = { default, towns, spendPct }`. Two new commands set them: `SetPolicy` and `SetPolicySpend`. They work in hot-seat, since each human realm has its own.
- **The automation is a planner in `packages/ai`** (`planPolicies`). At the end of the turn, the worker turns each human realm's policies into ordinary commands: tax, buildings and garrison recruits. It does this before the turn is processed, so the turn stays pure and replayable, and the commands appear in the turn log. Each automated action carries its reason, shown in the turn summary ("Thessaloniki: built a market — policy *make money*").
- **Templates are saved in the browser** (like the key map), so they carry from game to game. Applying a template issues ordinary `QueueBuilding` and `RecruitUnit` commands.
- **The advisor is display only** (in `packages/app`): pure hint rules over the game view, ranked by urgency. It is on by default, each hint can be dismissed, and it can be switched off in Settings. The tutorial game keeps its checklist.

### Tasks
1. Plan and decisions (this section).
2. **Policies:**
   - state, commands, save 16 with migration and fixture;
   - `planPolicies` with its priorities per policy (grow: farms, health, roads; fortify: walls and garrison; money: markets, ports, trade, higher tax; order: worship, order buildings, lower tax and garrison);
   - spending share and reserve in `balance.json`;
   - unit tests and determinism.
3. **Policy interface:**
   - a policy picker in the town window;
   - a realm default and the spending slider in a new "Realm" section of the Ambitions window;
   - an automated badge on the town marker label;
   - turn summary lines with reasons.
4. **Templates:**
   - save the current build queue as a named template;
   - apply a template to a town (skipping what is built or impossible, and saying why);
   - "recruit to template": save an army's make-up, then queue the missing units in a town;
   - a template library in the town window.
5. **The advisor:**
   - pick the counsellor from the court;
   - hint rules: an empty treasury ahead, a town near riot, idle build queues, an enemy army near your towns, a crisis warning, an ambition step within reach, no heir, an unhappy ally, and more;
   - a dismissable card with the portrait;
   - a Settings switch.
6. **Pacing:**
   - long-run measures: quiet turns per realm, collapse after over-expansion, the largest realm's share by 1350;
   - before and after, over several seeds;
   - balance tuned until the mid-game stays eventful, with each change logged.
7. Tests (unit, browser), long runs, report, playtest checklist, screenshots, `PROGRESS.md`.

### Acceptance
- The share of turns with nothing to decide goes down (measured before and after).
- No realm holds more than 25% of all settlements by 1350 (median of long runs).
- A town on a policy, left alone for 50 turns, does at least as well as the computer's towns of the same size.
- Every automated action shows its reason.
- Turn time stays within the brief §10 budget.
