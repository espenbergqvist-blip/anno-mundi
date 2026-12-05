# Phase 17 build prompt — "The owner's list"

Written 5 December 2026 from the owner's list of changes. Paste this whole file into a new session (or say "Read `docs/PHASE17_PROMPT.md` and follow it").

---

## 0. Read first
1. Read `CLAUDE.md`, `PROGRESS.md`, `docs/BRIEF.md`, `docs/BRIEF_V3.md` and `docs/ARCHITECTURE.md` before doing anything else. Every rule in `CLAUDE.md` stays in force for this whole phase:
   - determinism in `sim` and `ai`;
   - every balance number in `data/balance.json` with a `why`;
   - no new npm packages without asking;
   - never invent a source;
   - respectful representation;
   - a save-format change ships a migration and a fixture test;
   - small commits, `npm run validate-data` and `npm test` before each one;
   - never leave `main` broken;
   - two failed attempts → simplify, and log it in `PROGRESS.md`.
2. This phase goes beyond the brief (Phase 16 was the last phase there). The owner asked for it directly, so this file is the scope. Anything outside it goes in `docs/IDEAS.md`.
3. **Phase 16b part 2 is still open.** That is the owner's newcomer playtests, `docs/playtest/FINDINGS.md`. Don't close it or overwrite the FINDINGS file. If playtest notes arrive during this phase, ask the owner whether to fold them in.
4. **Before you change any system, find out how it works today.** Many of these items touch systems that already exist:
   - fog of war with player memory and shared maps;
   - snow and winter severity;
   - sieges (starvation, siege works, assault, sally);
   - sea transport, fleets and sea battles;
   - battle resolver, attrition, military AI and difficulty;
   - the Phase 8 tutorial;
   - world events "Atlantic contact" and "Polynesian settlement";
   - save naming;
   - unit icons;
   - the sound engine.

   Build on them; don't build second copies. Where the owner's wish conflicts with an earlier owner decision or the brief, tell the owner and recommend one way.

## 1. Your role
You are the lead developer, and the owner can't code. Explain everything in plain English with numbered steps. Ask only about design, taste and approval, and always give a recommendation.

## 2. How to deliver
1. **Restate the phase** in plain words. List **at most 5 blocking questions**, each with a recommendation (suggestions in §6), and propose a task list. Then wait for answers only where they truly block; otherwise state your assumption and go on.
2. **Split the phase into three parts,** each on its own branch with its own report, playtest checklist and "approved" stop:
   - **17a** = Minor fixes (§3);
   - **17b** = Noticeable updates (§4);
   - **17c** = Major changes (§5).

   If 17b or 17c is too large for one part, split it further (17c-1, 17c-2) and say so in the plan.
3. **Write a plan file** `docs/PHASE17_PLAN.md`. It needs one row per owner bullet below, using the IDs given here (M1…M14, N1…N13, J1…J4). For each row give: what changes, where in the code and data, the new balance numbers, tests, and save-format impact. The report at the end of each part must tick off every ID. **No bullet may be dropped silently:** if one is simplified or deferred, the report says so and why.
4. **History items** (J1, J4, M5, the starting maps in J3):
   - use real sources you actually open;
   - otherwise mark `[U]` / `estimated`, with "model knowledge — needs verification";
   - record alternatives in `docs/HISTORY_NOTES.md`;
   - never invent a source, date, page or quotation.
5. **Every new chance, threshold, casualty rate, timer and price** goes in `data/balance.json` with a `why`. All random events (storms, sandstorms, cold deaths, river shifts) use the game's seeded RNG and integer maths, so replays and the golden-hash test stay deterministic. Update the golden hash only on purpose, and say so in the report.
6. **Tests:**
   - unit tests for every new formula;
   - property tests where an invariant is at stake (no negative troops or population; no army on impassable tiles; fog never reveals unknown land);
   - a browser test for each new window or pop-up;
   - update the screenshot tests' approved pictures with a refresh run after deliberate look changes.
7. **At the end of each part:**
   - deployed playable build;
   - all tests green;
   - `PROGRESS.md` updated;
   - `docs/PLAYTEST_PHASE_17A.md` (or B, C) as a click-through checklist covering every ID in that part;
   - `docs/PHASE17A_REPORT.md` (or B, C) in plain English, with pictures in `docs/mockups/phase17a/` for every visible change.

   Then stop and wait for "approved".

---

## 3. Part 17a — Minor fixes

**M1 — Clearer soldier icons.**
- The unit icons are still not clear enough. Make each icon specific to the type of troop, not just its broad kind. For example:
  - spear, pike, sword, axe, mace and flail infantry;
  - crossbow, longbow, short bow, sling and javelin;
  - light, heavy and horse-archer cavalry;
  - camels and elephants;
  - gunpowder;
  - siege engines;
  - each ship type.
- Check every one of the 347 unit types and list in the report which icon each now gets.
- The same icon must appear everywhere: recruit list, training row, garrison, army panel, cards and battle pages. The existing test that every `<UnitIcon>` gets the unit's name stays.
- Show a sheet of all icons in the mockups folder for the owner to judge.

**M2 — Big pop-up for war.**
- When you declare war, or someone declares war on you, show a large, unmissable pop-up. It names both sides and their allies who are drawn in, and has a button to go to the border or the enemy's capital.
- It needs a fitting sound.
- In hot-seat it goes only to the players involved.

**M3 — Armies merging move, not teleport.**
- When two armies merge, the joining army visibly marches along its route to the other, on both the 2D and the 3D maps, before the merge happens.
- The movement rules (movement points, zones of control, rivers) still apply to the march. If the other army is out of reach this turn, the merge waits until they meet.

**M4 — Snow in Central Asia.**
- The snow edge over Central Asia is one straight line every year. Make it follow terrain, height and latitude, and let it vary from year to year with winter severity, as it already does elsewhere.
- Find the cause, which is probably the snow-mask data or a fixed latitude cut-off, and check every other region for the same kind of straight edge.

**M5 — Sri Lanka land bridge (Adam's Bridge / Rama Setu).**
- Add a land crossing between India and Sri Lanka that armies can walk across until 1480. From 1480 on it is sea, and the crossing only works by ship.
- The 1480 date comes from the owner. Tradition says a storm broke the bridge in 1480, but historians dispute it, so mark it `[U]` with a note in `HISTORY_NOTES.md` unless you open a real source.
- Show the crossing on both maps, and make it disappear in 1480 with a short Chronicle entry.

**M6 — Change your mind from besiege to storm in the same turn.**
- After pressing Besiege, the player can still choose to storm the walls in the same turn, and the other way around where it makes sense.
- Keep the AI and hot-seat rules consistent. Make sure nothing can be done twice (for example two assaults in one turn).

**M7 — The Dismiss button after a battle is too faint.** Make it clearly visible and readable (contrast at least WCAG AA), in the house style.

**M8 — Big pop-up when a faction is defeated.**
- When any realm is destroyed, show a large pop-up with its emblem, its name, who destroyed it, and a "Go there" button.
- If the destroyed realm is far away and was never met, fold it into a smaller notice instead.
- It needs a sound, and the event goes in the Chronicle.

**M9 — "Go to it" when a city falls.**
- When a city is taken, whether by you, from you, or within sight, its notice gets a button that moves the camera to the city. It works like the existing button after battles.

**M10 — One religion's temple per city.**
- A city may hold places of worship of only one religion at a time.
- Building another religion's temple is not allowed, and the reason is shown in the build list.
- When a city is conquered by another faith, decide and say what happens to the existing temple: it is kept, can be torn down, or can be converted. Recommend one.
- Existing saves that already hold two religions' temples need a migration rule. Recommend keeping the oldest one.

**M11 — Idle list.** Remove a city from the "idle" list when it has nothing it can build: everything is built, or nothing is allowed or affordable now. Say which in the report.

**M12 — Naval battles.**
- Make sure fleets can attack each other at sea:
  - the right-click "attack" works on enemy fleets;
  - the attack window shows a preview;
  - sea battles resolve and report like land battles;
  - the AI also attacks fleets.
- First find out why it doesn't work today. Add a browser test where one fleet attacks another.

**M13 — Status beside Negotiate on a foreign town.**
- When you click a settlement of another realm, show your current relation beside the Negotiate button: **Alliance**, **Neutral** or **At war**. Include any other existing stances, such as vassal or truce, if the game has them.
- Add proper space between the town and the Negotiate button, which currently touch.

**M14 — Save names `{year}-{season}-{faction}`.**
- New saves are named, for example, `1043-Summer-Byzantium`. Use the season names the game already uses, and decide what yearly pacing shows. Recommend leaving the season out at yearly pacing.
- Add a number if the name already exists.
- Autosaves and old saves: say what you do with them. Don't rename old saves without a migration.

---

## 4. Part 17b — Noticeable updates

**N1 — More cultural flair.**
- Give each culture of a playable realm a more distinct identity: more buildings, traits and units unique to that culture.
- Set a target in the plan. Recommend at least 2 more unique buildings, 2 more traits and 3 more unique units per playable culture.
- Everything must be historically grounded, with provenance (`documented` only with a real opened source), respectful wording, and no names, stats or text from any commercial game.
- Add icons (M1) and encyclopedia entries for everything new.

**N2 — Battles depend on what is in the army.** The resolver should take troop types into account:
- cavalry charging light or broken infantry;
- spears and pikes against cavalry;
- missiles against slow, unarmoured troops;
- heavy against light;
- elephants and camels frightening horses.

Use a clear, data-driven matchup table in `balance.json`. Show the main effects in the battle preview and the battle page in plain words (for example "Your spears blunt their horse"). Keep the resolver deterministic and integer-only, run the nightly balance suite, and report how win rates change.

**N3 — Missile troops are better in walled cities.** Archers, crossbowmen, slingers and similar units get a defence bonus on walls during sieges and assaults. The size of the bonus depends on the wall level and lives in `balance.json`.

**N4 — Starving out a siege must work.**
- A besieged town runs out of food after a number of turns that depends on its stores, granaries and size. From then on, every turn the garrison loses strength and morale.
- When it reaches a breaking point, the town surrenders.
- Show the countdown in the siege window ("Food lasts 3 more turns"). Make sure the AI uses starvation as well as assault.

**N5 — Walls need siege equipment.**
- An army can't storm a walled settlement without siege equipment: ladders, rams, towers, or catapults and trebuchets by era and culture.
- The equipment can be built over turns during the siege, or brought as siege units.
- Higher walls need better equipment.
- Show clearly what is missing and how long it takes to build. Fit this with the existing "siege works" rather than adding a second system.

**N6 — Storms at sea.**
- Random storms (seeded, by sea area and season) sometimes sink part of a fleet or kill troops on board.
- They are rare near coasts, more common on open sea and in storm seasons (monsoon, the winter North Atlantic).
- Show a notice and a Chronicle line, and an effect on the 3D and 2D sea if it fits.

**N7 — Cold kills troops from warm lands.** In cold winters, armies whose units come from tropical or warm cultures lose men to cold in snow regions. Losses depend on winter severity, and are smaller in a friendly town. A cold-native or acclimatised army doesn't suffer this. Decide whether troops get used to the cold after some years, and recommend.

**N8 — Sandstorms.**
- Random sandstorms in deserts, which shouldn't be frequent, kill soldiers in armies that are in the desert.
- Armies not native to deserts suffer worse.
- Show them on the map and in a notice.

**N9 — Beaten armies must break.**
- Today the same army must be beaten about a dozen times before it is destroyed.
- Make repeated defeats decisive: an army that loses 3 battles in one turn is wiped out, unless it is huge. Set a threshold in `balance.json`.
- Defeat also wears down morale and cohesion across turns, so a broken army that was beaten recently routs or surrenders more readily.
- Respect the brief's rule against executing prisoners: losses are casualties, scattering and surrender, never execution.

**N10 — Happy and rioting towns sound and look the part.**
- A content town has a cheerful sound (market chatter, music) when the camera is near it or its panel is open.
- A rioting town has an angry crowd sound.
- Add visual effects to match: festive banners or light for a happy town; smoke, fire and unrest marks for riots.
- Every sound must be CC0 or similarly licensed, listed in the credits and licences, normalised by the loudness rule, and pass the sound tests.

**N11 — Wealth snowballs and the enemy is too passive.**
- Measure it first with the long-run suite: treasury curves for the player-like AI and for each difficulty.
- Then:
  - give money more sinks: more and pricier buildings, upkeep that grows with size, and the culture buildings from N1;
  - make the AI recruit more and earlier, keep larger standing armies, and declare and press wars more often, especially on Hard and Very Hard;
  - let the AI use the new siege and starvation rules.
- Report before-and-after numbers. Easy stays gentle.

**N12 — Peasants.**
- Add a Peasants unit for every culture, recruitable from turn 1 in every settlement without any building.
- It must be clearly worse than village levies in every stat that matters, cheap to raise but with poor morale, so it is no long-term answer.
- Use respectful, culture-appropriate names where needed, and give it an icon from M1.

**N13 — Troops in neutral lands without military access.**
- Find out how armies end up inside a neutral realm without access. Possible causes: pathfinding through neutral land, a treaty ending, a border changing under an army, or a retreat after a battle.
- Fix it, and decide what happens when access ends with an army inside. Recommend that the army is moved to the nearest friendly tile at the start of the next turn, with a notice.
- Add a property test that no army ends a turn in a neutral realm without access.

---

## 5. Part 17c — Major changes

**J1 — The Yellow River's changing course.**
1. Research the major course changes of the Yellow River (Huang He) between 1000 and 1500 from real sources. Candidates from model knowledge, all to be verified, so don't treat them as fact:
   - the 1048 northern shift;
   - the deliberate breach of 1128 that sent it south into the Huai;
   - later changes around 1194, 1344, 1391 and 1494.
2. For each change you can support, bake the real course before and after into the map: river tiles, crossings, flooding, fertility.
3. At the right year, switch the river. People in the flooded and affected settlements die (a share of population set in `balance.json`), and food and order suffer for a while.
4. Write this in the game's sober Chronicle voice, with a large event card.
5. Keep it deterministic and part of the save. Tell the owner if a date can't be supported, and use `[U]`.

**J2 — A simple new tutorial.**
- Teach in short steps how to:
  - build buildings;
  - recruit and form armies;
  - march and invade a city (siege, starve, storm);
  - negotiate (deal builder);
  - use the end-turn flow.
- It can be skipped, picked up again later, and restarted from Settings.
- Decide whether it replaces or extends the Phase 8 five-turn tutorial, and recommend.
- Make it work in hot-seat and at every interface size. Add a browser test that clicks through it.

**J3 — Each realm starts knowing only its own world.**
- At the start, each playable realm sees only the lands its people knew in the year 1000, on both the minimap and the large map. For example:
  - Song China knows East Asia and the Silk Road routes, but not Western Europe in detail;
  - Denmark knows the North Atlantic and Europe;
  - the Americas are unknown to everyone in the Old World.
- Draw these starting maps from real historical knowledge: trade, travel and pilgrim routes, embassies, geographers of the time. Record the reasoning per realm in `HISTORY_NOTES.md`, with `[U]` where uncertain.
- The map grows only through:
  - exploration (armies, fleets and agents reveal land);
  - exchanging maps with other realms (the existing shared-maps deal item, now trading only what each side knows).
- Unknown land is truly hidden: no outlines, no names, no settlement markers, no hover cards.
- The AI must respect the same knowledge rules. It can't plan routes or wars into land its realm doesn't know.
- Fit this with the existing fog of war and player memory ("known but not seen" vs "never known"). It's a save-format change, so it needs a migration and a fixture. Check performance on the full map.

**J4 — Only four ways to reach the Americas.**
1. No realm may simply sail straight across the Atlantic or the Pacific. A fleet that tries is sunk by storms. Make this clear in the route preview before it sets out ("These waters are beyond your ships").
2. The only ways to reach the Americas:
   1. **The Norse route:** island-hopping from Iceland to Greenland to Newfoundland/Canada, with short sea legs only. Cultures not native to cold lands lose many more men to cold along the way (ties to N7).
   2. **The Bering Strait:** island-hopping from north-east Asia across the Bering Strait to Alaska, then down the west coast. Cold losses apply in the same way.
   3. **Across the Pacific, only for Polynesian and other Pacific Island cultures.** Make at least one playable Pacific realm: Tuʻi Tonga already exists as an AI realm (culture `polynesian`), so make it playable with full content (ruler, ambitions, units, buildings). Nobody else may cross the Pacific without being lost to storms.
   4. **Better ship technology, about 1350 by the owner's wish:** when a realm has the right shipbuilding technology, its fleets may cross the Atlantic normally.
3. Define the lanes and legs as data. Decide the technology and its earliest year with the existing technology tree, and fit this with the "Atlantic contact" and "Polynesian settlement" world events.
4. The AI follows the same rules.
5. Tests:
   - a direct crossing is lost;
   - each of the four routes works for the right realms only;
   - the technology opens the Atlantic.

---

## 6. Questions to raise with the owner (at most 5 per part, each with a recommendation)
Suggested ones; add or drop as the code shows:
1. **M10:** what happens to an existing temple of another faith when a city changes hands? *Recommend: it stays until torn down, but you can't build a second faith's temple.*
2. **N7:** do warm-land troops get used to the cold over time? *Recommend: yes, after 3 winters in the cold.*
3. **N9:** how big is "huge"? *Recommend: an army above 3,000 men survives three defeats in a turn, but anything smaller is destroyed.*
4. **J2:** should the new tutorial replace or extend the Phase 8 tutorial? *Recommend: replace it, with the old one's steps folded in.*
5. **J3:** should players be able to switch "historical starting maps" off for a game? *Recommend: on by default, with an option at new game.*
6. **J4:** is the ship technology for crossing the Atlantic tied to a fixed earliest year (1350), or reachable earlier with heavy research? *Recommend: no earlier than 1350.*

## 7. Begin
Start with the restatement, the questions and the task list for **17a**, write `docs/PHASE17_PLAN.md` covering all 31 IDs, and wait for the owner's answers to the truly blocking questions. Then build 17a.
