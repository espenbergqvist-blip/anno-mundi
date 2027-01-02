# PROGRESS

## Current phase
**The landscape, round 4** (owner's job of 1 January 2027; the owner approved publishing it on 2 January 2027). Display only: no rule, balance or save change. Notes: `docs/ARCHITECTURE.md` §57.
  - *New:* snowy woods that read as trees, a wide thaw belt instead of a hard snow border, field patchwork, green rice, dunes and rock tables, towns in a pale ring, thinner roads as one web with gates and bridges, rivers with deltas, a calmer sea, clouds with light and shade, a ruled frame at the northern edge.
  - *Scores:* three blind critics gave it 7.08 of 10 and the live map 6.43, and preferred it in 125 of 130 views. The goal is 9.
  - *Known:* roads are now too faint from distance 50 to 150, above all in woods and snow; the steppe is still empty; winter woods from afar are still grey; forests from above look like carpet; an island south of Liguria has a round lagoon.
  - *Speed:* pans on High are about as quick as before; single runs differ a good deal. Without a graphics chip one map opens 0 to 0.7 s slower (6 to 9 s).

**New soldiers on the map** (owner's job of 2 January 2027; live since 2 January 2027). Display only: no rule, balance or save change. Notes: `docs/ARCHITECTURE.md` §48, uncertain history in `docs/HISTORY_NOTES.md`.
  - *New:* people, horses and beasts modelled in proportion, dressed and armed by culture, rank and age; formations, gaits, flags with emblems and number plates, agents and siege camps in the same manner.
  - *Clicks:* a left click on a flag or its number chooses the army. An order (right click) always goes to the land behind, and a town can still be chosen by its houses and its name, an agent by his figure.
  - *Numbers* stand in front of all flags from camera distance 9 to 20 outward.
  - *Truthful arms:* armies without a realm were dressed like Western Europeans with swords all over the world; now by their own culture. Peoples without iron or siege engines no longer show either, also in their siege camps.
  - *Known:* in the thickest crowds far out (distance 75 and more) some plates still touch or cover each other. A further round on the art follows.
  - *Speed* (live version and this one in turns, on a Mac that was busy with other work, so only the comparison counts): one picture with three armies close by takes 26.1 → 27.5 ms, with twelve full armies 26.5 → 29.2 ms, a late game's crowd 30.1 → 32.9 ms; level at distance 12 and on Low. In pans at a screen's own rhythm both are level: 28 and 29 pictures a second close over the late game's crowd, 25 and 24 at distance 12 (a hot Mac; 60 and 58 in the one cool moment). With the screen's rhythm switched off, a pan close over that crowd fell from about 58 to 31 to 40, for a reason not found. So the floor of 50 is still to be confirmed on a cool, quiet Mac.
  - *Checks:* data check, types, lint and build pass (2.33 of 3.00 MB). Unit tests: in the full run on the busy Mac six files failed, nearly all out of time; run again alone, all of them pass. Browser tests: every one passed, in several runs over the last builds; about ten needed another try, for time limits on the busy Mac. They found one real fault, now mended: a flag took the click meant for an agent behind it. A turn-400 save of format 29 loads, plays three turns, saves and loads again without an error.
  - *Not checked:* Safari, Firefox, the approved pictures (GitHub only; they will need a refresh).

**Every army next to a town fights for it** (owner request, 1 January 2027: "every soldier adjecent to the besieged city should be involved the battle"; branch `siege-neighbours`, to go live with the landscape update). A change of the rules; saves load unchanged (format 31). Notes: `docs/ARCHITECTURE.md` §31.
  - *Storming a town and sallying out:* all armies within one square of the town take part, on both sides: the realm's own and its allies' that are at war with the enemy. There is no limit on their number. An army inside the town marches out with the garrison. The same goes for towns without walls or without a siege.
  - *Walls* help only the defenders behind them: the bonus is shared out by how many of the men stand inside.
  - *Afterwards:* winners stay where they are; beaten armies fall back. Defenders beside the town are not lost with it.
  - *Shown:* the attack window counts everybody and says so; the siege hourglass counts siege engines of all armies there; the battle page names who joined each side; a player whose army was drawn into the defence of an ally's town gets a card. The computer players weigh the same armies.
  - *Mended on the way:* the battle page of a failed sally said that the besiegers held the town. A sally used to fight the siege's leader even when that army had marched far off or made peace earlier in the turn; now it meets the besiegers still at the walls.
  - *Checks:* data check, types, lint and 1683 of 1683 unit tests pass; the 100-turn test game is unchanged. Three 80-turn games of the whole world, before and after: as many towns taken (485, 509, 513 against 477, 498, 497) and the same turn time, no broken rule. Not run yet: browser tests. If you play online, everybody must reload the page first.

**The attack window shows the choices and buttons above the armies** (owner request, 1 January 2027; to go live with the landscape update): no scrolling to start a war, however many companies fight. A stray dot before the walls is gone.

**The 2D map is removed** (owner, 1 January 2027: "The 2D map has become redundant as the 3d map is now very good. Let's remove it from the game."; published 1 January 2027). Display only: no rule, balance or save change; notes `docs/ARCHITECTURE.md` §56.
  - *Gone:* the choice in Settings, the 2D map's code and its drawing library (PixiJS). Whoever had chosen the 2D map gets the 3D map; saves and all other settings stay as they are. The small map in the corner and the map's views stay.
  - *Smaller:* scripts and game data 2.40 → 2.22 MB of 3.00 MB.
  - *When the map cannot be shown* (no 3D graphics, a file that did not come, a graphics chip that the browser took away) a plain message says what helps, with **Try again**, **Save the game**, **Download the game as a file** and a download for every saved game. The game goes on where it was once the map is back.
  - *Nothing stays dark without a word:* a map that has neither come nor failed after 90 seconds in view is told of too (the message goes by itself if the map still comes), and so is a graphics chip lost while the map is being built.
  - *Deviation from the brief:* `docs/BRIEF.md` asks for a 2D map drawn with PixiJS. By the owner's decision there is only the 3D map, and a computer without WebGL 2 can no longer play.
  - *Browser tests:* all 114 run on the 3D map. Two complete runs on the owner's Mac with GitHub's settings: each time 113 passed and 1 passed only at the second try. A hidden switch that only the tests set draws their map lightly (§56); the tests of the map itself keep the full picture. Gone with the 2D map: its own landing test, its sharpness on Low, its picture test and its layer counters. New: no 3D graphics, a map lost in the middle of a game, and a stored "2D map".
  - *Open:* now and then, on a busy machine without a graphics chip, the map did not appear within 90 to 120 seconds, though the page answered. Where it could be looked at, the map was built and only its first picture was still missing, with the machine far overloaded; likely slowness, not proven for every case.
  - *On GitHub's machines:* the map came in all of 300 openings (slowest 20 seconds), and all 114 browser tests passed, 2 of them at the second try (timing in the tests).
  - *Not checked:* Safari, Firefox, the approved pictures (GitHub only; Settings and the credits will need a refresh).

**Branch `map-names`: finished and checked, not yet live** (31 December 2026). It holds the four entries below (names, map views, holy buildings, wonders in the landscape). Playtest: `docs/PLAYTEST_MAP_NAMES.md`.
- *Checks on the finished branch:* data check, lint, types and build pass (2.40 of 3.00 MB); 1674 of 1674 unit tests pass. Browser tests: 110 of 112 passed in the full run; the other 2 passed when run again alone.
- *Not checked:* approved screenshots (GitHub only; they will need a refresh), Safari and Firefox.
- *Far view:* on the 3D map the signs of small foreign towns fade out at the furthest zooms, so that realm names can be read (`townSigns.ts`).
- *Speed* (31 December, live version and this branch in turns): the same frame times at far, middle and near zoom, also on Medium with the processor slowed four times; title and map appear no later with a normal screen rhythm; a new game starts about 40 ms later.

**Names on the map** (owner request, 31 December 2026; branch `map-names`, not yet live). Realms carry their names across their land, like an atlas; seas, rivers, ranges, deserts and regions have quieter ones, slanted for water. Display only: no rule, order or save changes.
  - *How:* the layout is a pure function (`packages/render/src/mapNames.ts`), worked out only when owners, knowledge or a river's course change. The 3D map draws all names in one mesh laid on the ground (`names3d.ts`); the 2D map shows the same layout more simply (`names2d.ts`).
  - *Knowledge:* no realm or land is named that the player has not heard of, for each player at one computer.
  - *Settings:* "Names on the map", on at first. Pictures: `docs/mockups/mapnames/`, made with `tools/name-shots.ts`.

**The map's views** (owner request, 31 December 2026; same branch, not yet live). Display only.
  - *One button:* **Map** in the top bar opens a list: Land, Realms (P), Relations (1), Faiths (Q), Cultures (2) and, on the 3D map, Trade routes (R). It replaces two buttons.
  - *Relations:* allies, wars, vassals and overlords, treaties, and without a treaty friendly, neutral or hostile. A click on another realm's land shows its wars and treaties, if the player is in contact with it.
  - *Cultures:* the culture of each town, which never changes in a game.
  - *The realm under the pointer lights up* on both maps, except while an order is being aimed. In the coloured views a note beside the pointer names it.
  - Colours have patterns in colour-blind mode, in the legends too. Notes: `docs/ARCHITECTURE.md` §54; pictures: `docs/mockups/mapnames/view_*.jpg`, made with `tools/view-shots.ts`.

**Churches, mosques and temples of the towns** (owner request, 31 December 2026: "keep the churches historically accurate too … when they are constructed add the iconic church that year"; same branch, not yet live). Scenery only: no building of the game, no effect.
  - *What shows:* about 800 towns have their own iconic building on the 3D map, from the first year in which it was finished or partly in use. Before that they show an earlier one, or the ordinary house of worship.
  - *Data:* 982 buildings in `data/presentation/sacred_places.json`, checked by Zod and `npm run validate-data`. All are `estimated`; each note says how far the year was checked. Corrections and what was left out: `docs/HISTORY_NOTES.md`.
  - *Wonders* lie in the landscape without plates under them. In small towns the great church takes less room, so that houses stay. Hills under churches follow the slope of the land.

**Three faults of the rules** (owner, 30 December 2026: "yes fix those 3 things"; playtest `docs/PLAYTEST_THREE_FIXES_DEC30.md`, notes `docs/ARCHITECTURE.md` §53). They change how a game goes on where such a case comes up. That happens to computer realms too: in both long campaigns the first difference comes within four turns (at turn 150 an army that had been pushed off its way used to take two squares in one step, and now stops). The 100-turn test game is the same but for the version number. **Save format 31**; older saves load.
  - *Vanishing army:* a beaten army forgets the march it was on. It could be joined with itself and deleted.
  - *Stuck siege engines:* slow troops with a full turn's movement may take a hard last step into an army or a garrison; it uses up their turn.
  - *Double march:* troops that marched into a town this turn go on only with what they had left. The unit's card says how much. With nothing left they stand ready in the town and go on next turn (or stay in the garrison if an army stands there).
  - *Also:* no way aboard a fleet leads through a town of another realm; the arrow follows when the map moves under a mouse that rests, and between a town's dot and its name on the 2D map.

**Troops march straight out of the garrison** (owner request, 30 December 2026: 'the "form army" button … feels unnecessary and confusing. When highlighting garrison, allow players to simply right click on the map for them to move … only allowing 20 units to be highlighted at once'; playtest `docs/PLAYTEST_MARCH_OUT_DEC30.md`, notes `docs/ARCHITECTURE.md` §52). The button is gone. Highlighted troops go where the player right-clicks, and the usual arrow follows the mouse before that.
  - They leave as an army of their own, also past an army that stands in the town. A right-click on the town itself lets them join that army, or stand ready there as a new one; on another own town they join its garrison; on an own fleet they go aboard; on an enemy next to the town the attack window opens, and nobody leaves the garrison unless the attack is ordered.
  - No more than 20 units can be highlighted, as many as one army holds. **Pick all** says **Pick 20** in larger garrisons.
  - Keyboard: highlight, then **M**, as for an army.
  - *Rules:* the order to form an army may name a way (`path`), and then does in one step what forming and marching did in two. The computer does not use it, so games play out as before. The save format (30) stays.
  - *Checked by eight independent helpers* (four tried to break it, four checked what they had found): no troops were ever lost or doubled in 22,000 random marches, and games without the new order play out as before. What they found is mended: the houses of a town on the 3D map mean the town; the highlighting survives the end of a turn; an order can never send off other troops than those highlighted; no rally point by accident; refusals say why.
  - **Live 30 December 2026.** *Second step, the drawing* (most of it older than this feature, for armies, fleets and agents too): a walk is no longer cut short by the next order or by End turn, on either map. Troops leave a great city on the side they are going to. The arrow shows exactly what the click will do, also over a town's name and over figures that stand beside their square. No fleet is boarded from a shore that is closed to the realm (the army stopped at the border for good).

**Speed pass 5: the numbered list** (owner, 29 December 2026: "build 1 to 27 as well. let's discard do 28 to 31"; list `docs/SPEED_SEARCH_4.md` section 3, playtest `docs/PLAYTEST_SPEED_PASS_5.md`, notes `docs/ARCHITECTURE.md` §51). It goes live in groups; the rules and the save format (30) stay as they are.
- **First group:** numbers 2, 3, 7, 8, 11, 12, 14, 16, 22, 23, 25 and the ruins and roads of number 10. **Live 29 December 2026.**
  - *Saves:* the newest autosave is made ready behind the title; saves no longer hold everyone's orders of the last twenty turns (nothing read them, and no new format was needed); the browser packs them in a small worker of its own; an autosave moves one older save instead of four; lists of saves are not read whole. Version `392a995` opens the new saves, and the new version opens all older ones.
  - *Interface:* moving the pointer over a border or getting an answer from the game draws only the parts of the page whose contents have changed.
  - *2D map:* each layer is laid out on its own; realm colours are painted again only where they changed; "Low" graphics work there too.
  - *Small things:* wonder pictures are kept once drawn, ruins age in steps, one improved road no longer redraws all roads, sound rests when nobody can hear it, and sounds too quiet to hear are not fetched.
  - *Publishing:* unit tests on three machines and browser tests on twelve; the longest part of a full run took 4.9 minutes (one run, 29 December).
  - *Older faults that five independent reviews found, mended here* (all of them were in the version before too). Saves: "Load" and "Delete" in a list that had stood open while an autosave was stored took another save than the one shown; one save that the browser could no longer read stopped every later autosave, without a word, and could hide the whole list; a full disk was not told either. 2D map: it went blank for good in very wide windows; a moved capital, the colour-blind colours, a finished wonder's gem and the chosen town after a change of map did not show; without WebGL it showed the coasts of unknown land. Both maps: a town that fell twice flashed only once. Page: the war cards and notices of one game stood over the next one that was opened, and after a march an army's panel still offered the fleet of the place it had left.
  - *A crash of the rules, live since 5 December (Phase 17b-1), mended here:* when a dynasty died out while its army starved a town, the town opened its gates to an army without a realm and the turn could not be worked out, so that the game could not go on. Now an ally in the siege takes the town, or the siege ends (`resolveSieges`). No other game plays out differently. Found by the long runs on GitHub (seed 12, one turn a year, turn 104).
- **Second group:** numbers 1, 4, 5, 6, 9, 13, 15, 17, 18, 19, 20, 21, 24, 26, 27 and the shared shapes of number 10. **Live 30 December 2026.**
  - *Start:* the title is there before the map, which is then built in steps; a loading picture goes as soon as the map has drawn the game; the game's data is checked when the game is built, not at every start; less to download; after an update the old version no longer begins first.
  - *3D map:* it rests when nobody touches it, stays sharp in a browser's energy saver, redraws its shadows only when needed and holds less graphics memory. Towns are built beside the page, and towns far away are drawn with half the faces.
  - *Online:* the new turn shows at once, a dropped player is back at once with only what they missed, and a line that has died without a word is noticed. The relay is unchanged.
  - *Mended on the way, in the version before too:* "Reload now" did nothing in a second tab once the first had taken an update, and Safari could offer a newer version on a first visit, when there is none.
  - *Rules:* the same games turn for turn, with fewer copies. Counted per turn in a long campaign (turn 150): copies of all towns 246 → about 32, of all agents 138 → about 4, of all realms 124 → about 50, of all armies 668 → about 475; form checks 1,161 → 139. (Armies and people are still copied by every order.) A whole turn: 384 → 282 ms at turn 150, 362 → 306 at turn 400. The one wanted change is number 26: with starting maps, new acquaintances from a trade of maps can be dealt with at once.
  - *Measured* (30 December, old and new in turns, three rounds; the table is in `docs/SPEED_SEARCH_4.md` section 2): opening the game 939 → 329 ms and 739 → 200, a new game 1,842 → 183, Continue 379 → 201 and at turn 400 537 → 205, choosing a town about 30 → 16. End turn, windows and map views as before.
  - *Replaced on purpose:* `packages/render3d/assets/terrain/mountains.bin` by `mountains.bin.gz` (the same content, packed), and the `.ttf` fonts got `.woff2` copies beside them.
  - *The last review before publishing* (nine independent readers and testers, 44 findings) found faults of this group and older ones; all but one are mended. Four more helpers then tried to break the mends, and what they found is mended as well. The older ones, in the version before too:
    - *Online:* whoever opened a campaign or a new game of their own in the middle of an online game had it played on by the online game, turn after turn, and autosaved. When only players whose realms had fallen were there, the turns ran on by themselves. A former host with an older game set everybody back; now the newest game goes on. In 150 simulated evenings on bad lines a laptop was set back a turn or more 24 times in the version before and 8 times in this one, and 459 instead of 630 of about 12,400 orders were lost.
    - *Another game in the same visit:* offer cards, a finished wonder's card and the end screen of the last game stood over the next one, or were missing there. With several players at one computer a second press of T, behind the hand-over card, ended the next player's turn.
    - *Updates:* with two tabs open, taking an update in one reloaded the other in the middle of a game. An update stored with the page of the version before could never be opened again. One that found no room kept the room of the autosaves.
    - *3D map:* it could go on turning when Option or AltGr was let go first, or after Cmd with a letter; dust stayed in the air; a map that was put away kept its memory (after two changes between 3D and 2D 921 MB, now 378, in the small Mediterranean game).
  - *Known limits:* the tab rule for updates works from the next update on (the version before does not know it yet). A tab that plays on with an older version saves as usual but cannot load what it has not yet shown (the 3D map's script, a wonder's picture) until it is reloaded. An online game shares the five automatic saves with the player's own campaign (`docs/IDEAS.md`).

**Visits to the wonders** (owner request, 29 December 2026: "make it easier to stay on top of the wonders and build them at a steady rate"; notes `docs/ARCHITECTURE.md` §49, playtest at the end of `docs/PLAYTEST_PHASE_19.md`). At the start of a turn the camera flies to a wonder of the player whose step, repair or whole work has just been finished, and to one whose next step has become possible (coin, year, learning, a siege over, a town won). The caption's button orders the next step at its price; if something is missing, it says what. Three wonders at most; the turn report names them all, with the way there. When there is nothing newer, one wonder that waits for an order is shown: one that was begun (the same not again for ten turns), or now and then one that nobody has begun though the coin is there (one in five turns at most, the same not again for forty). Display only: rules and saves are unchanged. The same switch as the other great moments (Settings, 3D map).

**Speed search 4 and speed pass 4** (owner request, 29 December 2026; report and numbered list `docs/SPEED_SEARCH_4.md`, playtest `docs/PLAYTEST_SPEED_PASS_4.md`, notes and measurements `docs/speed4/`, architecture notes `docs/ARCHITECTURE.md` §50). **Live 29 December 2026.** The owner asked for a search first, and the same day for the improvements to be finished and published without asking. Built: only what leaves results and saves exactly as they were; looks too, except that automatic graphics may draw the 3D map a trace less sharply so that it moves smoothly. What would change one of those is on the list in the report and waits for the owner. A turn worked out from beginning to end takes 175 ms in the first 60 turns of a new game (229 before, 201 after speed pass 3, before religion, wonders, migration and walking agents came).
- **The next turn is worked out while the player thinks**, in bites of about 8 ms, and thrown away when an order changes it (End turn 823 → 65 ms at turn 150, 684 → 33 at turn 400; with an order in the same instant 842 → 448 and 816 → 454). End turn then only has to show it. The autosave is taken at once and packed in the same quiet moments.
- **Hopeless marches are recognised without a search** (`packages/sim/src/military/pockets.ts`): 83–89% of all squares searched for routes belonged to searches that found nothing.
- The yearly family life goes through the living only, the register of people is copied less, and many questions asked again and again are looked up (posts, sight, goods of a region, sea routes).
- **The map is told only what is new**, rivers are carved once, still things keep their place, unseen copies of the world are not drawn, and towns, armies and roads are built within one time limit per picture. A town that changes keeps standing until its new model is ready. Trade routes are one shape for each part of the world; the graphics chip makes them thicker while zooming (switching to the trade view 671 → 77 ms at turn 400, zooming 26 → 56 pictures a second).
- **The 3D map stays smooth** (`packages/render3d/src/sharpness.ts`): automatic graphics used to rest at a sharpness where the graphics chip left out pictures; 129 → 27 late pictures in a minute of moving, at 1.38 instead of 1.50 image points per screen point.
- The map's files are asked for as soon as the page opens, and the browser itself unpacks them (first visit 1.8 → 1.0 s).
- **Publishing on ten machines** instead of two, with the tests shared by their measured lengths; checks, unit tests and build side by side: 27 minutes → 6.5, 8 and 11 minutes in the first three publications (GitHub's machines differ in speed; the unit tests are now the longest part).
- Mended on the way, both also in the live version: picking an army by key could pull the focus out of the march list on a slow computer; a town beside a river that moved could stand a little too high or low.
- `npm run measure-play` runs again (it opens the town from the realm's list); it and `measure-soft` can time another build (`--dist`).
- **Save format 30 unchanged.** All 29 older formats, two games at turns 150 and 400, and six games of 16–150 turns give the same fingerprint after every turn in the old and the new code.

**Before it: Phase 19, "Wonders of the World"** (owner request, 28 December 2026; prompt `docs/PHASE19_PROMPT.md`, plan `docs/PHASE19_PLAN.md`, playtest `docs/PLAYTEST_PHASE_19.md`, report `docs/PHASE19_REPORT.md`, pictures `docs/mockups/phase19/`, notes `docs/ARCHITECTURE.md` §49). The owner asked for it to be finished and published without supervision.
- 150 towns have a monument, raised or restored in three paid stages; each has its own model and card. Effects are local (110), regional (28) or realm-wide (12). Computer realms build them too.
- **Prices raised** from the agreed 60,000 / 150,000 / 400,000 to 150,000 / 400,000 / 1,000,000: at the first prices nearly all stood by 1150.
- W13: every building (228) and kind of troops (459) got its own detailed picture (replaced the same day by simple ones, see below); traits 63 → 290 drawings; event scenes 25 → 104.
- **Several wonders at once** (owner, 28 December 2026): a realm may work on any number of wonders at the same time, computer realms too (they still give one such order a turn). At first it was one per realm.
- **Simple cards** (owner, 28 December 2026: the detailed building and soldier pictures of W13 were "too visually confusing"). The old plain style is back, but every one of the 459 soldiers has its own design, and every one of the 228 buildings has a picture for each of its levels (431, no two alike). Wonder cards are unchanged. The detailed drawings were removed. Pictures: `docs/mockups/simple-cards/`.
- **Save format 30**, migration and format-29 fixture. Golden hash e84ffaee66baf072 → 85ccf07783ad9b84, only from the version number.
- Famous buildings that are now monuments no longer rise by themselves in their year.

**Phase 18, "Faith and Splendour"** (owner request, 26 December 2026; prompt `docs/PHASE18_PROMPT.md`, plan `docs/PHASE18_PLAN.md`). **All five parts are live (26 December 2026)**: the owner asked for them to be finished and published overnight without stopping between parts. Tags `phase-18a` to `phase-18e`. The five parts: 18a land, water, light · 18b religious leaders and holy sites · 18c towns and landmarks · 18d holy wars and reform · 18e armies, ships, effects.

**Part 18d: holy wars, reform, schism** (branch `phase-18d`; playtest `docs/PLAYTEST_PHASE_18d.md`; pictures `docs/mockups/phase18d/`; notes `docs/ARCHITECTURE.md` §46).
- R8 holy wars are campaigns: a cause and a goal, a card to answer (march, send coin, promise, decline), volunteers, passage through friendly lands, long roads, quarrels, turning aside, a count of what each realm did, spoils shared by it, and the victor's choice for the town (keep, new realm, give, return). The defender can fortify, seek a truce, open the holy places or call on his own faith. Rulers in good standing can ask for one.
- **Data removed on purpose:** the scripted crusade crisis of Phase 15a (`crusade_crisis` in `data/crises/crises.json`). Ten historical calls in `data/faith/calls.json` replace it, each tied to who holds its goal, so the two never run together.
- R9 seventeen movements with visible causes and five answers; two of them may become a reformed church from about 1370. R10 the churches of Rome and Constantinople drift apart year by year; rulers can calm, sharpen or mend it; rival claimants whom each realm recognises or not. R11 five policies towards people of other faiths; a ruler may take a faith many of his people hold, at a price.
- R12 computer rulers use all of it within the same effort limit. R13 two ambitions open to every realm, six achievements, Chronicle, turn summary, advisor, encyclopedia, sounds, a line at the end of the campaign.
- **Save format 25**, with a migration and a format-24 fixture. Golden hash 6d497e5c95563e41 → 73864a0caea190f6 on purpose: new state and new rules.
- Balance, 18b against 18d, computer-only games of 220 turns (seeds 1 and 4): wars 230 → 238 and 244 → 255; towns taken 1,169 → 1,170 and 1,162 → 1,310; bankruptcies 84 → 177 and 96 → 87; riots 362 → 95 and 245 → 151. Of the 177 bankruptcies 105 are one realm, Gascony, reduced to a single small town whose court costs more than it earns; landless realms did the same before.
- Speed of a computer turn, run side by side: first 60 turns 242 → 250, 244 → 263 and 322 → 333 ms (seeds 1, 4, 7); 220 turns 1,105 → 1,064 and 1,030 → 1,120 ms. The worst is 9% slower (the limit was 10%).
- Two computer-only games played on to 1450 (seeds 1 and 4) end in a valid state: 10 and 8 holy wars reached their goal (of about 50 called in each), the movements began near their historical dates, the churches parted in 1043 and 1044 and were reconciled twice in one game, and a reformed church came about once (1440). Late turns took about 1.2 s (not compared with 18b).
- Simplified: each realm decides for its whole land, not town by town; a ruler of a single town gathers no volunteers; Avignon's court sits at Arles, since Avignon is not in the game.

**Part 18e: armies, ships, effects, windows** (branch `phase-18e`; playtest `docs/PLAYTEST_PHASE_18e.md`; pictures `docs/mockups/phase18e/`; notes `docs/ARCHITECTURE.md` §48).
- G10 people, horses, camels, elephants and engines with proper proportions, dressed by culture and kind of troop; legs step on the march; more figures for larger armies; a standard with the realm's colour and a number plate. Armies of realms in a holy war fly a second pennant (a cross for the Christian churches, one plain colour for other faiths).
- G11 eight kinds of ship with curved hulls and filled sails, small traders and fishing boats, wakes. The siege camp grows with the siege works in the rules: timber, then ladders and screens, a stone-thrower, a ram, and towers when all is ready.
- G12 rain and snow under the weather fronts already on the map; a squall, dust or cold over the player's own forces when the rules say weather struck them. Off on Low (fronts), with reduced motion and on the political map. No gore.
- G13 portraits and event pictures painted with light and shade in the same manuscript style; town names stand below the town; the top bar, side panels and small map take less room; small text never falls below about 10.5 real pixels.
- Also mended: the level numbers on building icons were light on cream in the dark look and could not be read.
- The rules did not change: every file in `packages/sim`, `packages/ai` and `data` is byte for byte the same as before this part.
- Speed on this Mac, old and new in turn, three rounds after the last change: 58–60 fps in both; worst frame 26–39 ms new, 27–52 ms old. An earlier build of this part stuttered once (270 ms) because it made a dozen armies in one picture; it now stops after 3 ms. Title shown after about 0.50 s, as before.
- The map used to stop for about 90 ms (about 370 ms on a processor slowed four times) some seconds after loading, when it drew all 3,810 roads at once; this was already so before Phase 18e. The roads are now drawn a little in each picture. On the slowed processor with Medium graphics: 58 fps, worst frame 56 ms, at middle zoom, and 54 fps, 50 ms, close in (before this part 59 fps, 38 ms and 55 fps, 53 ms, with the pause just outside the measured time).
- Known limits: the weather squall shows only over the player's own forces; on a screen narrower than about 2,150 px at 100% the top bar still takes two rows.

**Part 18c: towns, famous buildings, life** (branch `phase-18c`; playtest `docs/PLAYTEST_PHASE_18c.md`; pictures and full figures `docs/mockups/phase18c/`; notes `docs/ARCHITECTURE.md` §47).
- G7 every town has its own plan by people, size, land and coast: walls with gates where the roads arrive, streets, close-packed quarters, houses outside the gates, fields, harbours. Snow, field colours and fog of war now reach the towns.
- G8 147 settlements have famous buildings of their own, made in code; those begun after 1000 wait for their year. All dates are model knowledge `[U]`. No holy persons are shown; Mecca is architecture only.
- G9 pilgrims and ox carts on the roads near towns, half as many on Low, standing still with reduced motion.
- The rules did not change: golden hash unchanged within this part, `packages/sim`, `packages/ai` and `data` untouched.
- Speed against 18a on this Mac (middle of four rounds in turn): High 60 → 60 fps far and middle; with the processor slowed four times Medium 35 → 36 far and 60 → 58 middle, Low 41 → 42 and 60 → 60. While other heavy work ran, the new build was often slower zoomed out (36 against 51 fps on High). Memory on High about 610 MB against 800 MB.
- Great buildings on a slope now stand on a terrace (the court at Mecca had half sunk into the hill).
- Known limits: Venice is an ordinary coastal town, not a city on islands, and its tower comes too early; Baghdad's great mosque keeps one form; when a new great building appears its town is laid out afresh; from the farthest view towns of one region look alike.

**Part 18b: leaders, holy sites, pilgrimage** (branch `phase-18b`; playtest `docs/PLAYTEST_PHASE_18b.md`; pictures `docs/mockups/phase18b/`; notes `docs/ARCHITECTURE.md` §45).
- R1 leaders: nine religious offices (four extended, five new) with a named, living holder: age, nature, Piety, a wish, succession, elections that realms can support with coin, exile and captivity when the seat is lost.
- R2 faiths without one leader: seven forms of authority (head, council, monasteries, temples, royal cult, oracles, ancestors), each with its own rite and words. Every realm now has a standing.
- R3 Religion window (top bar or X) with standing, causes, 18 actions, censure in three steps and the way back; map of faiths (Q).
- R4–R5: 80 holy sites; pilgrims worked out per road once a year (coin, order, faith, learning, plague); access policy; escorts; the ruler's own pilgrimage; damage and grudges after a sack.
- R6–R7: preachers, scholars, mystics, healers and reformers; clerics can calm a town and hold a debate; relics; 39 religious orders; one great foundation per faith.
- Computer rulers use all of it. Setting: Cards about religion (all, important, my realm only).
- **Save format 24** (`faith` in the state), with a migration and a format-23 fixture. Golden hash f96d327e482aac71 → 6d497e5c95563e41 on purpose: new state and new rules.
- Balance, old against new rules, computer-only games of 100 turns (seeds 1 and 4): wars 109 → 94 and 99 → 106; towns taken 584 → 574 and 526 → 552; bankruptcies 8 → 12 and 42 → 18; median income a turn 8,548 → 6,754 and 5,986 → 7,960. No faith gained or lost more than a few per cent of the world's people, except Shia Islam, which held on better in one game. Speed: 370 → 352 and 351 → 357 ms a turn.
- Simplified: a leader remembers realms through standing (kept by half by a successor), not through a separate memory; candidates in an election are "a friend of realm X", not named cardinals.
- Conflict with the brief, settled by the plan: §7.6 (no real religious figures as clickable pieces). Leaders appear by name in windows only, never on the map.
- Known limits: independent towns (Mecca in 1000) keep no accounts, so their pilgrims show no coin; most history is `estimated`.

**Part 18a: land, water, light** (branch `phase-18a`; playtest `docs/PLAYTEST_PHASE_18a.md`; pictures `docs/mockups/phase18a/`; notes `docs/ARCHITECTURE.md` §44). The owner saw the Constantinople prototype and said to finish it for the whole world and put it on the website (26 December 2026). The owner then asked (26 December 2026) for all five parts to be built and published without stopping between them. **Live 26 December 2026.**
- G1 terrain, G2 coasts, G3 rivers and sea, G4 trees, G5 light, G6 borders and roads: done, worldwide.
- Rules untouched: nothing changed in `packages/sim`, `packages/ai` or `/data`; three 150-turn games (seeds 1–3) identical after every turn, old against new; golden hash and save format (23) unchanged.
- Speed: on the owner's M4 the same or better than before (High, 60 Hz: about 57 and 53 fps, measured in turns with the old version on a busy Mac). Start-up is no slower (four alternate sets of five on a busy Mac: title shown after about 1.2–1.3 s, old version 1.2–1.9 s). Without a graphics chip (the browser tests) the first version was over twice as slow on the ground and failed its test: the ground shader was lightened, Low got a truly lighter ground, and Automatic now turns to Low by itself on a computer that cannot keep up. The 3D browser test then took 2.5 min against 3.4 for the old version. New tool: `npm run measure-soft`.
- Memory: three flights round the world stay level (geometry 95 MB, before 117); woods left far behind are now freed.
- Not tested: a real 2019 laptop.
- Simplified: gentle depth of field kept as it was; shadows reach the camera's surroundings, and beyond that the relief shading does the work.
- Known faults: some springs are short straight strokes; level ground round mountain towns can look like a smooth patch; the ground texture's repeat can be seen faintly on Low; borders over rough ground waver a little.

---

**Before Phase 18: Multiplayer** (owner request, 19 December 2026; branch `multiplayer`; playtest: `docs/PLAYTEST_MULTIPLAYER.md`). Owner decisions: a small relay on Cloudflare's free plan (1A); an absent player's realm is played by the computer (2A); online, everyone gives orders at the same time with live updates (3A).
- Title → **Multiplayer** → Host an online game / Host a saved game / Join an online game / Same computer (the old Hot-seat entry is now "Same computer").
- Every laptop runs the same game; the host puts every order in one sequence and sends it to all, keeps the turn clock (2 min, 5 min or none) and says when the turn resolves. Fingerprints are compared after every turn; a laptop that differs is sent the host's game.
- One player per realm: greyed out in the lobby (and on one computer), refused by the rules (`seats.ts`: `seatsProblem`, `ownershipProblem`, checked in `newGame` and on every order in the worker).
- Disconnects: the player is shown "away", the computer leads their realm for the turns they miss (`playTurn(…, away)`), they rejoin by the same link (seat token) and get the host's game. A host whose network drops reconnects with its key.
- Saves: save format 23 (player names, `meta.session`), migration and fixture `save_v22.json`. Every laptop autosaves; "Host a saved game" lets each player claim their old seat.
- Relay: `packages/relay` (room logic shared by the Cloudflare adapter and a stand-in relay for development and tests, `npm run relay`); published by `.github/workflows/relay.yml` once the owner adds the Cloudflare secrets; the site learns its address from the repository variable `RELAY_URL`.
- No new dependency: the relay's WebSocket server for tests is written on Node's own `http`; Cloudflare's publishing tool runs only in its workflow.
- Golden hash 1c0fb70f8b19c860 → 68b4503c746073e1: only the save format number changed (checked by recomputing with format 22).
- **Live 19 December 2026:** merged to `main` and deployed (owner's go-ahead). The relay runs on the owner's Cloudflare account at `wss://anno-mundi-relay.anno-relay.workers.dev`, published from the development laptop with `wrangler login` (no API token; `relay.yml` stays idle until Cloudflare secrets are added). Repository variable `RELAY_URL` holds the address. Checked on the live site: two browsers hosted, joined and played a turn with identical games. Waiting for the owner's playtest and "approved" (then tag `multiplayer`).
- Tests: rules (seats, ownership, absent realms, save migration), relay over real WebSockets, a headless three-laptop game of 20 turns (time limit, drop and rejoin, a save continued under a new code), browser tests with three browsers online and two players on one computer.

---

**Online games outlive their host, 24 December 2026** (owner report: "once the host leaves the entire game ends and no one can play it again"; playtest: `docs/PLAYTEST_HOST_LEAVES.md`). Before, the guests waited for the host for ever. Now, once the game has begun, the host's laptop quietly shares the room's host key and the seats with the players. If the host is gone for about 20 seconds, the first player still connected (in seat order) takes over as host under the same code; the next one tries 8 seconds later if that fails (the relay lets only one in). The game carries on from the new host's copy (the others are brought up to date from it), the turn starts again with a fresh clock, and the computer plays the old host's realm. The old host can come back as an ordinary player to their own seat (join with the same code; a laptop that only lost its connection switches to player by itself). No relay change was needed. Limit: if every player leaves, the room is forgotten; continuing later still goes through a saved game (Multiplayer → host the loaded save).
Tests: a three-laptop test over real connections (host leaves, Anna takes over, Bo plays on, the old host returns to seat 0, identical games), and the three-browser test now closes the host and plays a turn on.

**Templates removed, 23 December 2026** (owner request: "it just clutters up the screen"). The Templates box in the town window and "Save this army's make-up as a template…" in the army panel are gone, with the code behind them (`packages/app/src/templates.ts` and its test). Templates already saved stay unused in the browser's storage; nothing else changes.

**Agents sent to a city go into it, 28 December 2026** (owner report: merchants in a city listed as idle). The Idle list already left out merchants who earn, but a big city's houses reach over the squares beside its own, and a right-click there sent the agent beside the city, where a merchant earns nothing. The 3D map now tells which town's houses are under the pointer (`MapClick.town`, `townCovering`), and agents are sent to that town. Armies are unchanged: they may need the square beside a town. The Idle list says when a merchant earns nothing. Browser test `merchantTown.3d.spec.ts` fails without the change.

**Agents keep long journeys, and calming is gentler, 28 December 2026** (owner report and request). The map showed an agent's whole way, but the agent forgot what it could not walk that turn. An order with `onward` (given by the player's screen) now keeps the rest in `AgentState.plan`, and the agent walks on at the end of every turn, as armies do, until it arrives, gets another order, is told "Stop here" or finds the way closed. Computer realms choose a way anew every turn and are unchanged. One success at calming brings 2% order instead of 6% (`faith.calmOrderBp` 600 → 200; still three years, at most 20% in a town), so the calming figures further down are out of date. **Save format 29**, with a migration and a format-28 fixture; golden hash ba649c86d6a486a9 → e84ffaee66baf072 only because the format number is part of the state. Two 60-turn games of the formats before load unchanged and play on.

**The stored game opens at once, 28 December 2026** (owner report: the page did not load while the connection to GitHub was at about 50 KB/s). The page waited for the newest version (about 10 MB) though the browser had a complete copy, and asked again for files it had. It now opens from the stored copy, updates in the background with only the changed files, and uses the update from the next start. Checked by switching from the version before, with a 60-turn save and a dead network.

**Idle agents, 27 December 2026** (owner request). The Idle list and its count include agents that have neither moved nor acted this turn and have no standing work: clerics without a task, merchants who earn nothing where they stand, and diplomats, spies and assassins (`isIdleAgent`). An army aboard a fleet that has no voyage and has not sailed this turn counts as an idle army (`waitsAboard`); clicking it selects the fleet. Armies and agents stand above the towns in the list. The key for the next idle one steps through them too.

**Saves that remember old orders load again, 27 December 2026.** A save keeps the orders of the last 20 turns for bug reports. When "calm" and "debate" were removed as orders, every save that remembered one was refused, all five autosaves included. Loading now leaves out orders the game no longer knows (`knownOrders` in `save.ts`); they are outside the game state. Checked with a 60-turn game made by the version before (482 such orders). The format-27 fixture had missed it because it held none.

**Calming goes by the followers of the faith, 27 December 2026** (owner request). The chance that a priest calms a town is now in proportion to the share of its people who follow the priest's faith (half the people: half the chance; 5% at least). The priest's panel shows the share beside the chance. Computer realms set a priest to calming only where it has a fair chance, and to spreading the faith elsewhere. The figures on calming in the next note are for a town wholly of the priest's faith.

**Agents are trained, and priests have a task for life, 27 December 2026** (owner request; playtest: `docs/PLAYTEST_TASKS_DEC27.md`). Agents used to appear at once; now they stand in the town's "In training" list for a turn like soldiers (beside them: they hold up no soldiers), can be cancelled for their coin and wait out a siege. A priest no longer calms or debates once at the press of a button: the ruler gives it a task, "Calm the population" or "Spread the word of the Lord" (other faiths: "Spread the faith"), and it does it at every end of turn, in the town whose land it stands on, until it dies or is told otherwise. Spreading the faith doubles what the priest wins over (`agent.clericSpreadPct`; skill 2: 0.2% of the people a year instead of 0.1%) and may cost a religious movement support; it replaces the public debate, which won 3% of a town at a stroke (`faith.debateConversionBp`, removed). Successes at calming add up, to 20% public order at most at any one time in a town (`faith.calmMaxBp`). Computer realms use the same rules; 90 computer-only turns, before and after: median order 114% and 117%, riots 33 and 44, revolts 13 and 11, clerics 245 and 216 (one seed; speed not worse). One new priest calming a town at 60% order brings on average about 18% after five turns with two turns a year, 11-12% with one, 8% with 18-month turns; three priests reach the limit in two or three turns. Save format 28 with a migration and a format-27 fixture. Golden hash cc388adbafe8325c → ba649c86d6a486a9 because the format number is part of the state (with the old number the hash is unchanged).

**Calming a town works at once, and more often, 27 December 2026** (owner report: it fails more than expected). The dice were fair (80,000 tries matched the chance shown), but a new priest had only 39% in a town at 60% order, and a success showed in the town's order only at the second end of turn, which looked like a failure and shortened its three years. Now the +6% shows at once and lasts three full years, and the chance is 20 points higher (`agent.calm` 45% → 65% before skill and unrest). Computer realms use the same rule.

**Fleets sail past one another, 27 December 2026** (owner request: boats got stuck with each other; playtest: `docs/PLAYTEST_FLEETS_PASS_DEC27.md`). Any fleet on the way, one's own included, used to stop a voyage and cancel the rest of it, and a single foreign ship could close a strait to the route search. Now fleets sail past one another, whoever they belong to, at war too. No two end a turn on the same square: a fleet stops at the last free square within reach and goes on next turn; a voyage whose last square is taken ends beside it (or joins one's own fleet there, as before). A new ship lies beside a foreign fleet in its harbour instead of being lost.

**Agents walk, and go about their calling, 27 December 2026** (owner request; playtest: `docs/PLAYTEST_AGENTS_DEC27.md`). Agents used to jump to where they were sent. Now they walk their route on the 3D map (gliding on the flat one), the computer realms' agents too, at an army's pace; a second order on the way is walked on from where they are. Standing, each kind has a scene with slow gestures: priests preach to listeners, merchants bargain over a stall, diplomats talk with a host, spies look around, assassins wait. The people round them wear the dress of the agent's part of the world and are drawn only from near; everything stands still for players who ask for less motion. Several agents at a town each have a place of their own beside the walls (they stood inside one another), and trees shrink away where an agent stands. Display only: no rule changed. Resting the mouse on "Calm the people" or "Hold a public debate" tells what it brings.

**No priest symbol in a full town, 27 December 2026** (owner request). A town whose places for priests are all taken by the realm's own can raise no more until one leaves its land or dies, and the priest symbol leaves its agents until then (also when the realm has all it may keep). Without a church, or without the coin, the symbol stays, greyed out, with the reason.

**Priests that count, and agents that grow old, 26 December 2026** (owner request; playtest: `docs/PLAYTEST_PRIESTS_DEC26.md`). A priest (or imam, monk and so on) wins over 0.1% of a town's people a year for every 2 points of skill, anywhere on the town's land (before: 0.2% a point, only on the town's own square, and shown nowhere). It adds to the other pulls and shows in the town's Faiths card. A town has room for one of each faith, plus one per level of that faith's place of worship, 3 at most; the most skilled work first. A realm may keep as many as its towns with a place of worship have room for, if that is more than the old limit of 1 plus a third of its towns (computer realms keep to the old limit and send the extra ones on). No agent ever aged before: all five kinds now start at 25 to 40 and die of old age at 50 to 75, with a line in the turn summary. Save format 27 (fixture `save_v26.json`): agents already in service get an age. The 100-turn fingerprint changed only through the save number. Checked over 90 computer-only turns: 227 priests at turn 80, and 91 dead of old age by then.

**The line to where a fleet can go, 26 December 2026** (owner report: it did not always appear; playtest: `docs/PLAYTEST_FLEET_LINE_DEC26.md`). Causes, all fixed: no line once the fleet's movement was spent; none over a port or coast, nor for an enemy or a landing right beside the ships; the voyage under way was never drawn; the search gave up on long voyages (60,000 squares; the player's own search now covers the whole sea, the computer's is unchanged); routes to every square the pointer crossed queued up, 0.1 to 1 second each, so the line lagged (now one at a time, always for the latest square, and enclosed seas are ruled out at once); in 3D the line thinned to nothing when zoomed out (armies' too). Fleet lines are now coloured by turn like armies'. New: right-clicking a port or coast sails to the water beside it. Rules and saves unchanged.

**Migration, and garrisons that outnumber the people, 26 December 2026** (owner requests; playtest: `docs/PLAYTEST_MIGRATION_DEC26.md`).
1. *No revolt while soldiers outnumber the people.* The town's garrison and its realm's armies standing in it are counted. The owner wrote "fewer inhabitants than people"; read as "than soldiers". It may still riot.
2. *People move into emptied towns* (`packages/sim/src/economy/migration.ts`). A town is built for a number of people: a city's size limit (400, 2,000, 6,000 …), 300 for a village, half a castle's cap. Below half of that it draws a tenth of what it lacks a year from bordering towns (a lone island: ports within 20 tiles). At most 0.5% of a neighbour's people leave a year; half that over a border, none between enemies, into or out of a siege, or from a town that is itself emptied. Nobody is made or lost, and newcomers bring their faith. Balance: seven `migration.*` numbers. The town's Population shows who moves in or out, and says nothing when nobody moves (owner choice).
3. *Found on the way:* below some 60 people a town's growth was rounded down to nothing, so it never recovered. A growing town now gains at least one person a year.
Measured on the 1000 map without computer players: Rouen cut to 9 people has 148 after 5 years, 766 after 20 (29 without migration); towns around it and five other emptied towns end 4% lower. In a 40-turn computer game only one hamlet drew anyone (60 people in all) and turn time was the same. Save format unchanged; the golden 100-turn fingerprint too.

**Once-in-a-realm buildings leave the list, 26 December 2026** (owner request; playtest: `docs/PLAYTEST_ABBEYS_DEC26.md`). A faith's great foundation (the Great abbey, the Imperial monastery and so on) stays limited to one in a realm. Once it stands or is being built in one town, the realm's other towns no longer list it under "Can be built"; if the work is called off or the town is lost, it is listed again. The same goes for a realm's own landmark. Display only: rules and saves unchanged. The building's card now says it is built once in the realm (it said "unique to this culture"). The same day a version that allowed one in every large town was made and rolled back at the owner's request, before it went live.

**Petrified after a massacre, 26 December 2026** (owner request; playtest: `docs/PLAYTEST_PETRIFIED_DEC26.md`). When a town is taken with "Massacre the inhabitants", its survivors are petrified for 8 years (16 turns of six months, or 6 turns of a year and a half): +10% public order, and the town cannot revolt however low its order is. The +10% doesn't fade; it comes on top of the usual conquest penalty (−10%, fading over 5 years), so the two cancel out at first. The town may still riot, and can still be taken by an army, bribed or handed over in a treaty; the fear stays with the town if it changes hands. The order card has a "Petrified" line with a glossary entry, and says how many turns are left; the massacre warning mentions it. Balance: `capture.petrifiedOrderBp` 1000, `capture.petrifiedYears` 8. Save format 26, with a migration (towns massacred in the last five years get what is left of their 8 years) and a format-25 fixture. The golden 100-turn fingerprint changed only because the save version is part of it.

**Conquest, city size and faith, 23 December 2026** (owner requests; branch `massacre-and-cities`; playtest: `docs/PLAYTEST_CONQUEST_DEC23.md`). Goal: conquering foreign lands is easier, at a cost to long-term growth.
1. *Massacre option.* A third choice when a town falls (after Occupy and Sack): "Massacre the inhabitants". The town is sacked (same coin) and 90% of its people are killed. Its conquest order penalty is small (10%, as occupying, fading over 5 years). Reputation −20 with every realm (sack −5); the victim realm keeps an 80-point grudge (sack 30); the victims' culture group remembers it 60 years (sack 20). The chronicle and turn summary say so plainly. The computer never chooses it. CLAUDE.md rule 12 (no extermination option) was changed at the owner's request, keeping sober wording.
2. *Squalor grows with the square of population* (order only). Owner choice "strong": 3,000 people lose about 1% order, 15,000 about 25%, at most 40%; health buildings still cut it by up to 90%. Before, squalor cost a flat 1.5% order per 1,000 people (3,000: 4.5%; 15,000: 22.5%; 40,000: 60%). So towns under about 13,500 people are calmer than before, and the cap makes the very largest cities (25,000+) somewhat easier than before. Balance: `order.squalorFactor` removed; `order.squalorMilliPerThousandSq` and `order.squalorMaxBp` added.
3. *Small towns grow faster.* Growth is multiplied by 2 × 5,000 / (population + 5,000): 2,500 people 1.33×, 5,000 1×, 15,000 0.5×, 30,000 0.29× (only when growing; `growth.sizeRefPop`). The town's growth card shows it as "Town size".
4. *Neighbours spread faith by size* (owner request, same day). Each neighbouring town pulls towards its majority faith (scaled by that faith's share there): villages and towns 0.1% a year, large towns and cities 0.2%, great cities and metropolises 0.3% (castles count as small). Before: every neighbour 0.15%. Balance: `religion.neighbourBp` replaced by `religion.neighbourSmallBp`, `neighbourMiddleBp`, `neighbourGreatBp`.
5. *Places of worship please their own faithful and anger the rest.* Among the share of people of the building's faith it gives 3× its listed order; among the rest it costs its listed order. A cathedral (listed +5%) gives +15% in a town wholly of its faith; in a town 90% of another faith it gives −3% (before: +5% everywhere). Below a quarter of followers a place of worship lowers order, so the computer (and town policies) no longer build one there. The order card shows it as its own line; building cards say so. Balance: `religion.worshipFollowerOrderPct`, `religion.worshipOtherOrderPct`.
Same save version: the new capture choice is a new value in a command, and old saves load unchanged. The golden 100-turn fingerprint changed (the rules changed on purpose).

**Fixes, 23 December 2026** (owner's list of 2; branch `fixes-dec23`; playtest: `docs/PLAYTEST_FIXES_DEC23.md`). Pushed live at the owner's request without a separate approval step.
1. *When can I storm?* The siege box of a besieged town, the Outliner line of a besieging army and the attack window now show the siege works built and needed, and the turns until the walls can be stormed ("can storm the walls in 2 turns", "ready to storm the walls"). Before, this showed only after trying to storm. Display only: game rules unchanged. Follow-up the same day (owner request): shown as a badge instead of text, an hourglass with the turns left (a green siege ladder when ready), with a hover card giving the siege works built, added each turn and still needed.
2. *Sending coin in multiplayer.* Cause: diplomacy (and so payments) was limited to realms "in contact", and two players' realms far apart (most pairs on the world map) never saw each other in Diplomacy. Rule change: the human players of one game are always in contact with one another. Realms run by the computer are unchanged, so single-player games play out exactly as before. Also: Propose explains why it is greyed out; "You pay 300 coin" replaces "you pays"; the amount box can be cleared while typing. Online play between players already in contact was tested and already worked.
Tests: a rules test (Denmark and Song as two players can deal); browser tests for the storm countdown and for coin between two players on one computer.

**Bug fixes, 22 December 2026** (owner's list of 8; branch `fixes-dec22`; playtest: `docs/PLAYTEST_FIXES_DEC22.md`). Live and approved by the owner on 22 December 2026 (tag `fixes-dec22`).
1. "You won" after one turn: not only online. Byzantium (46 towns) started past the short campaign's 40, and Song (114 towns, 5 Great Cities) past the long one's goals. Goals now grow with the realm's start: towns = the larger of 40/100 and the start + 20/50; Great Cities = the larger of 4 and the start + 2 (`victory.ts`). Test: no realm starts having won.
2. New game: one choice, **Turn length** (6 or 18 months), always 1000–1500. One turn a year and the default-pacing setting are gone; old saves with it still load.
3. A town with a place of worship no longer lists other faiths' places of worship.
4. Online, the end screen offers no New game or Try a neighbour.
5. Online, orders may still be given after End turn until the turn is worked out (the player stays done); a late order is refused, not carried into the next turn.
6. Starting maps: the map's leftover islands worldwide are one region, so knowing one taught all; land without a town is now known square by square. Data: Canaries, Madagascar, Antilles and the steppe's eastern Europe corrected (`HISTORY_NOTES.md`). Games with historical maps play differently from here on (as intended).
7. A card opens when another realm proposes a deal (Accept, Decline, Open diplomacy, Decide later).
8. Online, an open Diplomacy window is brought up to date when another player's order arrives.
- 899 unit tests pass; browser tests updated (pacing controls removed; the online test now sends an offer after End turn).
**Speed pass 3** (owner request, 22 December 2026; branch `speed-pass-3`; report: `docs/SPEED_PASS_3_REPORT.md`; playtest: `docs/PLAYTEST_SPEED_PASS_3.md`). Live and approved by the owner on 22 December 2026 (tag `speed-pass-3`). The owner chose items 1–8 of the speed investigation. The game plays out exactly as before: 6 recorded 150-turn games give identical fingerprints after every turn, after every step; same save version.
- Computer turns 1.17× faster in the whole world (seed 1: 53.7 s → 45.8 s; turns 120–150: 457 → 395 ms); regional slice unchanged.
- Browser, late game (old and new builds alternated): End turn 2.22 → 1.85 s, an order 279 → 122 ms, Diplomacy 727 → 603 ms. 3D panning: a fifth less work per frame.
- What changed: remembered lookups are patched when an order replaces one army, town, realm or agent (`replacedOne`, `replacedInPlace`); army orders read armies by tile (`occupancyOf`) and only hostile armies; `alliesOf` from one table per state; trait checks by occasion; computer agents look at neighbouring tiles only; the Diplomacy list and the contact check use towns by owner; the 3D map writes town names, marker matrices and sign positions only when they change.
- Not fully done (in `docs/IDEAS.md`): the first Diplomacy opening is still slower than later ones (map drawing, not shader warm-up); panning at CPU ×4 could not be confirmed against the target on this busy Mac.
- 897 unit tests pass; data, lint and types pass.

---

**Speed pass 2** (owner request, 6 December 2026; branch `speed-pass-2`; report: `docs/SPEED_PASS_2_REPORT.md`; playtest: `docs/PLAYTEST_SPEED_PASS_2.md`). The game plays out exactly as before: 9 recorded 150-turn games give identical fingerprints after every turn; same save version, saves unchanged.
- computer turns 1.2–1.3× faster in the whole world (150 turns, seed 1: 66.0 s → 51.2 s), late turns 1.3–1.5×, the slowest turn 1.4–1.8×; regional slice 1.22×;
- browser: End turn after 100 turns 0.53 s → 0.46 s; loading a turn-100 save 0.31 s → 0.19 s; first order 77 → 56 ms;
- what changed: route searches work out step costs once per search and remember dead ends within a state; lookup tables are reused when nothing they depend on changed; the sea route search uses a heap; the state fingerprint is worked out without building the text; music notes are made in a worker;
- new tools: `npm run compare-hashes`, `npm run measure-play`, `tools/speed2-*.sh` (bench options for turn length, short campaign, historical maps, per-turn fingerprints, memory);
- 843 unit tests and 63 browser tests pass; two 334-turn short campaigns with 0 invariant failures;
- the owner asked for no approval step: merged to `main`, tagged `speed-pass-2` and deployed once every check passed.
- Simplification logged: the first baseline was measured while the Mac ran at about half speed (even untouched code looked twice as fast afterwards); all reported numbers come from a side-by-side rerun of old and new code (`tools/speed2-side-by-side.sh`, results in `docs/speed2/side-by-side/`). The first baseline's fingerprints remain the reference.

---

**Phase 17d — Owner requests: the short campaign in turns of a year and a half; black unknown lands; troops that walk into a garrison; the Thames reaches the sea.** Started 5 December 2026 on the `phase-17d` branch.

Owner decisions: the short campaign runs 1000–1500 (as the long one) with each turn a year and a half; its goal is unchanged (40 settlements with the three heartland towns, or two rivals), now by 1500.

Built and tested on 5 December 2026:
- a third turn length, 18 months: turns alternate summer and winter (summer 1000, winter 1001, summer 1003 …), 334 turns to 1500; the short campaign always uses it, the long one keeps 1 or 2 turns a year;
- everything that counted years in turns (incomes, building times, ceasefires, sieges, plague, chances, cooldowns, the computer) goes through a few calendar helpers; for 1 and 2 turns a year the results are exactly as before (the 100-turn golden run matches; its hash changed only for the save format number);
- yearly things (ageing, births and deaths, governors, diplomacy, standing, inventions) happen once for every New Year a turn crosses, so twice in some 18-month turns;
- save format 22 (the new turn length), migration and fixture `save_v21.json`;
- the chooser and the New game window show "1 turn per 18 months" (fixed) when the short campaign is picked;
- never-known land and sea are black instead of pale vellum (2D, 3D, minimap);
- an army ordered into its own town's garrison walks there on the map (2D and 3D) instead of vanishing;
- the Thames runs on along its estuary to the open sea: the source line stopped at Gravesend, two map squares short of the coast (`data/map/river_mouths.json`, traced by the map bake; only those two river edges changed).

Long run: two whole short campaigns (334 turns each, world, to 1500), no invariant failures.

**Approved by the owner on 5 December 2026, tagged `phase-17d`, merged to `main` and deployed.** Report: `docs/PHASE17D_REPORT.md`; playtest: `docs/PLAYTEST_PHASE_17D.md`.

---

**Phase 17c-3 — The owner's list, part 3c: starting maps of the known world (J3)** (`docs/PHASE17_PROMPT.md`). Started 5 December 2026 on the `phase-17c-3` branch.

Owner decisions: historical reach (each realm knows the world its people knew in 1000); a New game option, on by default and fixed for the game; unknown land hidden completely; land becomes known by sight and by sharing maps; the computer uses the same knowledge.

Built and tested on 5 December 2026:
- `data/knowledge/known_1000.json`: 32 broad areas per culture group, pilgrimage towns per faith (all `estimated`, `[U]`);
- knowledge per realm by region (land) and 2° square (sea), kept in the save (format 21, migration, fixture `save_v20.json`); start: the culture's areas, the faith's pilgrimage towns, 500 km around the realm's towns, the near ends of its trade routes;
- realms learn what their towns, armies, fleets and agents see each turn; sharing maps hands over everything; no contact with realms never heard of; the computer declares war on and besieges only towns it knows;
- the interface: never-known land and sea drawn as flat pale vellum in 2D, 3D and the minimap, with no outlines, names, markers, rivers, trees or hover card; "Historical starting maps" in the chooser and the New game window;
- the long run takes `--historical-maps` and reports how much of the world realms know;
- Atlantic contact teaches the voyagers the Caribbean, and Mesoamerica's realms the strangers' port.

Owner requests during the phase (5 December 2026):
- rally points: with a town selected, a right-click on the map sets where its newly trained land troops march (a small flag shows for a moment; the road shows while the town is selected); a right-click on the town itself stops it;
- an army ordered into an own town joins its garrison when it gets there.

**Approved by the owner on 5 December 2026, tagged `phase-17c-3`, merged to `main` and deployed.** Report: `docs/PHASE17C3_REPORT.md`; playtest: `docs/PLAYTEST_PHASE_17C3.md`.

---

**Phase 17c-2 — The owner's list, part 3b: the routes to the Americas (J4)** (`docs/PHASE17_PROMPT.md`). Started 5 December 2026 on the `phase-17c-2` branch.

Owner decisions: Ocean navigation opens the Atlantic (Latin West about 1350, never before 1300); forbidden waters warn, then the fleet is lost; Atlantic contact on the first real crossing (the Norse route doesn't count); Tuʻi Tonga in a new Oceania region.

Built and tested on 5 December 2026:
- `data/map/ocean_routes.json`: the open Atlantic needs Ocean navigation, the open Pacific Polynesian navigators; coastal water (the Norse and Bering routes) stays open;
- route-finding and the computer avoid waters beyond a realm's ships; the player's route preview shows them red, the first right-click warns, a second sails, and the fleet is lost there;
- deep army sea lanes and diplomatic reach follow the same rule;
- Ocean navigation: Latin West from 1350, never before 1300 (`earliestYear`, checked by the data schema);
- Atlantic contact fires on the first real crossing (west of 35° W); computer realms may make their own from 1450; the Polynesian settling events need Polynesian voyagers;
- cold at sea for troops from warm lands north of 55° N in a cold winter;
- Tuʻi Tonga playable (subagent work, merged): ruling family, landmark, 3 traits, 2 realm events, card and tour, 4 ambitions, Polynesian culture flair; new Oceania region (music reuses the Americas palette).

No save format change (crossings are history flags).

**Approved by the owner on 5 December 2026, tagged `phase-17c-2`, merged to `main` and deployed.** Report: `docs/PHASE17C2_REPORT.md`; playtest: `docs/PLAYTEST_PHASE_17C2.md`.

---

**Phase 17c-1 — The owner's list, part 3a: the Yellow River (J1)** (`docs/PHASE17_PROMPT.md`). Started 5 December 2026 on the `phase-17c-1` branch.

Owner decisions:
- 17c in three parts (the Yellow River, then the routes to the Americas, then the starting maps);
- J2 (new tutorial) dropped;
- starting maps chosen at New game;
- ship technology no earlier than 1300.

Built and tested on 5 December 2026:
- eight dated courses of the Yellow River (1048, 1128, 1194, 1344, 1351, 1391, 1495), with flooded towns, an event card and a Chronicle line;
- movement, crossings and battles follow the year's course;
- both maps redraw it.

Found and fixed: rivers on the 3D map faced down and were never visible; they now show and wind.

Other changes:
- **Save format 20** (a flooded town's harm), with a migration and a format-19 fixture.
- **Golden hash changed on purpose** to `273b8d5cf1cd5463` (save version only).

**Approved by the owner on 5 December 2026, tagged `phase-17c-1`, merged to `main` and deployed.** Report: `docs/PHASE17C1_REPORT.md`; playtest: `docs/PLAYTEST_PHASE_17C1.md`.

**Phase 17b-2 — The owner's list, part 2b: world and wealth (N1, N6, N7, N8, N10, N11)** (`docs/PHASE17_PROMPT.md`). Started 5 December 2026 on the `phase-17b-2` branch. Built and tested on 5 December 2026:
- blows carry over in battle (owner's answer to the 17b-1 question);
- culture flair: 62 buildings, 62 traits and 93 units for the 31 cultures of playable realms;
- storms at sea, cold for troops from warm lands (used to it after 3 winters), sandstorms;
- content and rioting towns on both maps and in sound;
- upkeep that grows with realm size, pricier top building levels, and a hungrier computer on Hard and Very hard.

Owner requests during the build:
- infantry and horse alone must besiege a walled, defended town for at least a turn, while siege engines and war elephants may storm at once;
- a ladder-party and carpenter's-workshop idea was built and then removed at the owner's request.

Other changes:
- **Save format 19** (units count their `winters`), with a migration and a format-18 fixture.
- **Golden hash changed on purpose** to `fd75ab4b0e9c9b87` (save version, then building prices by level).

**Approved by the owner on 5 December 2026, tagged `phase-17b-2`, merged to `main` and deployed.** Report: `docs/PHASE17B2_REPORT.md`; playtest: `docs/PLAYTEST_PHASE_17B2.md`.

**Phase 17b-1 — The owner's list, part 2a: war (N2, N3, N4, N5, N9, N12, N13)** (`docs/PHASE17_PROMPT.md`). Started 5 December 2026 on the `phase-17b` branch. Owner decisions: 17b in two parts (war first, then world and wealth); N1 target 2 buildings, 2 traits and 3 units per playable culture (in 17b-2); troops acclimatise after 3 winters (N7, in 17b-2). Plan: `docs/PHASE17_PLAN.md`. Built and tested on 5 December 2026:
- peasants in every town;
- no trespassing;
- armies that break after repeated defeats;
- starving towns that surrender;
- siege works needed by wall level;
- archers stronger on walls;
- troop matchups explained in the battle window;
- the owner's bug report: the battle window said "No troops." for the attacker when no fight happens.

Other changes:
- **Save format 18** (army `defeats`, siege `hunger`), with a migration and a format-17 fixture.
- **Golden hash changed on purpose** to `99758a6b295ed24a` (only the save version differs).
- **New tool:** `npm run battle-balance` (nightly).
- **Finding:** the new matchups barely move the field results, because surplus damage is lost in the resolver. This is put to the owner as a question. Also: Adam's Bridge redrawn as sand shoals in shallow water (owner request). **Approved by the owner on 5 December 2026, tagged `phase-17b-1`, merged to `main` and deployed.** Owner's question 1 (damage carrying over in battle) taken as the recommended yes, the first job of 17b-2. Report: `docs/PHASE17B1_REPORT.md`; playtest: `docs/PLAYTEST_PHASE_17B1.md`.

**Phase 17a — The owner's list, part 1: the minor fixes M1–M14** (`docs/PHASE17_PROMPT.md`). Started 5 December 2026 on the `phase-17a` branch; Phase 17 split into 17a (minor fixes), 17b (noticeable updates N1–N13) and 17c (major changes J1–J4). The owner was away during the build and asked for the recommended option on every question:
- existing second-faith temples stay;
- save names like `1043-Summer-Byzantium`;
- the rules and both maps use the same snow;
- Adam's Bridge is walkable until 1480 and ships go round;
- a town is idle when something is allowed, ignoring cost.

Plan: `docs/PHASE17_PLAN.md`. Built and tested on 5 December 2026.
- **Save format 17** (siege `fresh`, `rules.snowShiftMax`), with a migration and a format-16 fixture.
- **Golden hash changed on purpose** to `31156dc7e950bf39` (only the save version differs).

**Approved by the owner on 5 December 2026, tagged `phase-17a`, merged to `main` and deployed.** Report: `docs/PHASE17A_REPORT.md`; playtest: `docs/PLAYTEST_PHASE_17A.md`.

**Phase 16b — Ready for the world, part 2: ready for players** (Build Prompt v3, Pillars F7 and H). Started 3 December 2026 on the `phase-16b` branch. Owner decisions: about 30 achievements, all visible; games enter the Hall of Chronicles at their end or when the player chooses; the owner sits beside each newcomer in the playtests; build first (part 1), then pause for the playtests and fix their findings (part 2). Plan: `docs/PHASE16_PLAN.md` (16b section). **Part 1 built and tested on 3 December 2026:** 35 achievements, the Hall of Chronicles, screenshot tests (22 windows and screens compared with approved pictures; 8 map views pictured and checked to draw), sound tests with a fairer loudness rule, the playtest kit (`docs/playtest/`), and two owner bug reports (the empty-garrison line; unit icons in training, 97 unit types). Also fixed: the worker now plays the scenario named in the address; quick turns can no longer save the same turn twice and skip one. **Part 1 approved by the owner on 3 December 2026, tagged `phase-16b-part1`, merged to `main` and deployed.** Part 2 (the owner's playtests and their fixes) follows. Report: `docs/PHASE16B_REPORT.md`; playtest: `docs/PLAYTEST_PHASE_16B.md`.

**Phase 16a — Ready for the world, part 1: safe and installable** (Build Prompt v3, Pillar G). Started 3 December 2026 on the `phase-16a` branch; Phase 16 split into 16a and 16b by owner decision. Owner decisions: error reports as a prefilled GitHub issue the player sends; device checks on the owner's Mac only (Chrome, Firefox, WebKit); no desktop app for now. Plan: `docs/PHASE16_PLAN.md`. Built and tested on 3 December 2026: rolling autosaves with recovery, install and offline play, problem reports, faster first start, Firefox and WebKit checks, credits roll. **Approved by the owner on 3 December 2026, tagged `phase-16a`, merged to `main` and deployed.** The credit in the roll stays "The Anno Mundi project" until the owner chooses otherwise. Report: `docs/PHASE16A_REPORT.md`; playtest: `docs/PLAYTEST_PHASE_16A.md`.

**Phase 15b — Depth that pulls you forward, part 2: less clicking, steady pacing** (Build Prompt v3, Pillar F items 4–6). Started 3 December 2026 on the `phase-15b` branch. Owner decisions: policies per town and for the whole realm; automated towns spend a share of income (default 50%) and never take the treasury below a reserve; the advisor is a member of your court; achievements and the Hall of Chronicles wait for a later phase. Plan: `docs/PHASE15_PLAN.md` (15b section). Built and tested on 3 December 2026. **Approved by the owner on 3 December 2026, tagged `phase-15b`, merged to `main` and deployed.** Report: `docs/PHASE15B_REPORT.md`; playtest: `docs/PLAYTEST_PHASE_15B.md`.

**Phase 15a — Depth that pulls you forward, part 1: a realm with purpose** (Build Prompt v3, Pillar F items 1–3). Started 3 December 2026 on the `phase-15a` branch; Phase 15 split into 15a and 15b by owner decision. Owner decisions: ambitions all open at once; era crises historically brutal (softened on Easy). Plan: `docs/PHASE15_PLAN.md`. Built and tested on 3 December 2026. **Approved by the owner on 3 December 2026, tagged `phase-15a`, merged to `main` and deployed.** Report: `docs/PHASE15A_REPORT.md`; playtest: `docs/PLAYTEST_PHASE_15A.md`.

**Phase 14b — A world in motion, part 2: things that move** (Build Prompt v3, Pillar D items 1 and 4). Started 3 December 2026 on the `phase-14b` branch, built on `phase-14a` while 14a waits for its playtest. Owner decision (from 14a): event cinematics on by default for the player's moments and world events, skippable, with a Settings switch. Plan: `docs/PHASE14_PLAN.md` (14b section). Built and tested on 3 December 2026. **Approved by the owner on 3 December 2026 (together with 14a), tagged `phase-14b`, merged to `main` and deployed.** Report: `docs/PHASE14B_REPORT.md`; playtest: `docs/PLAYTEST_PHASE_14B.md`.

**Phase 14a — A world in motion, part 1: a living landscape** (Build Prompt v3, Pillar D items 1, 4 and 5 and Pillar E). Started 3 December 2026 on the `phase-14a` branch; Phase 14 split into 14a and 14b by owner decision. Owner decisions: build straight away in the agreed art style (no samples); event cinematics on by default for the player's moments and world events (in 14b). Plan: `docs/PHASE14_PLAN.md`. Built and tested on 3 December 2026. **Approved by the owner on 3 December 2026, tagged `phase-14a`, merged to `main` and deployed.** Report: `docs/PHASE14A_REPORT.md`; playtest: `docs/PLAYTEST_PHASE_14A.md`.

**Phase 13b — Faces and stories, part 2: battle pages, "while you waited", the Chronicle** (Build Prompt v3, Pillar D items 2, 3 and 6). Started 3 December 2026 on the `phase-13b` branch. Owner decisions: annal voice with a faith-neutral calendar (1b); full battle pages only for the player's own battles (2b); digest inside the turn summary, ranked, top three highlighted (3a). Plan: `docs/PHASE13B_PLAN.md`. Built and tested on 3 December 2026. **Approved by the owner on 3 December 2026, tagged `phase-13b`, merged to `main` and deployed.** Report: `docs/PHASE13B_REPORT.md`.

**Phase 13a — Faces and stories, part 1: a harder computer, portraits, event pictures** (Build Prompt v3, Pillar C items 3–4, plus owner requests). Started 3 December 2026 on the `phase-13a` branch; Phase 13 split into 13a and 13b by owner decision. Owner decisions: portrait style A (manuscript miniature); Normal clearly harder. Plan: `docs/PHASE13A_PLAN.md`. Built and tested on 3 December 2026. **Approved by the owner on 3 December 2026, tagged `phase-13a`, merged to `main` and deployed.** Report: `docs/PHASE13A_REPORT.md`.

**Phase 12b — Finding and understanding: cards, outliner, ledger, keys, accessibility** (Build Prompt v3, Pillar C). Started 2 December 2026 on the `phase-12b` branch. Owner decisions: outliner as a slim folding panel on the left; ledger keeps 100 turns in the save; readable font Atkinson Hyperlegible, loaded on demand; cards open on a short hover and pin on click. Plan: `docs/PHASE12B_PLAN.md`. Built and tested on 2 December 2026. **Approved by the owner on 2 December 2026, tagged `phase-12b`, merged to `main` and deployed on 3 December 2026.** The first deploy run hit CI's 25-minute limit (43 browser tests on one machine, all passing); browser tests now run as their own job split over two machines, beside the unit tests; the whole run now takes about 8½ minutes. Report: `docs/PHASE12B_REPORT.md`.

**Phase 12a — The illuminated interface: look, emblems and icons** (Build Prompt v3, Pillar C). Started 2 December 2026 on the `phase-12a` branch; Phase 12 split into 12a and 12b by owner decision. Plan: `docs/PHASE12A_PLAN.md`. Built and tested on 2 December 2026. **Approved by the owner on 2 December 2026, tagged `phase-12a`, merged to `main` and deployed.** Report: `docs/PHASE12A_REPORT.md`.

**Phase 11 — Sound and the front door** (Build Prompt v3, `docs/BRIEF_V3.md`). Started 2 December 2026 on the `phase-11` branch, by owner decision, while Phase 10 waits; nothing goes to `main` before Phase 10 is approved. Plan: `docs/PHASE11_PLAN.md`. Built and tested on 2 December 2026; not deployed, because the site deploys from `main`. **Approved by the owner on 2 December 2026 and tagged `phase-11`** and merged to `main` the same day after Phase 10 was approved. Report: `docs/PHASE11_REPORT.md`.

**Phase 10 — The world in 3D.** Started 30 November 2026 at the owner's request (plan: `docs/PHASE10_PLAN.md`); built, tested and deployed on 30 November 2026, with later art and owner-request updates up to 2 December 2026. **Approved by the owner on 2 December 2026 and tagged `phase-10`.** Report: `docs/PHASE10_REPORT.md`.

**Phase 9 — A bigger world.** Started 29 November 2026 at the owner's request (plan: `docs/PHASE9_PLAN.md`); built, tested and deployed on 29 November 2026. Owner decisions: settlements by historical density, about 32 cultures (41 delivered), about 40 more realms, turn limit 20 s. **Approved by the owner on 29 November 2026 and tagged `phase-9`.** Report: `docs/PHASE9_REPORT.md`.

**Phase 8 — Hot-seat and polish.** Started 29 November 2026 (plan: `docs/PHASE8_PLAN.md`); built, tested and deployed on 29 November 2026, with owner requests (fleets lift the fog; right-click a fleet to board; impossible buildings hidden; tear down buildings). **Approved by the owner on 29 November 2026 and tagged `phase-8`.** Report: `docs/PHASE8_REPORT.md`. Phase 8 is the last phase in the brief.

**Phase 7 — History in motion.** Built, tested and deployed on 29 November 2026, with owner requests (difficulty; sieges and captures on the map; joint sieges). **Approved by the owner on 29 November 2026 and tagged `phase-7`.** Report: `docs/PHASE7_REPORT.md`.

**Phase 6b — Depth, fleets and performance.** Built, tested and deployed on 29 November 2026. **Approved by the owner on 29 November 2026 and tagged `phase-6b`.** Report: `docs/PHASE6B_REPORT.md`.

**Phase 6a — World data (full world).** Built, tested and deployed on 29 November 2026, with owner requests (landless realms destroyed; river crossings cost movement, quick at Highways). **Approved by the owner on 29 November 2026 and tagged `phase-6a`.** Report: `docs/PHASE6A_REPORT.md`.

**Phase 5 — Diplomacy and religion.** Started 29 November 2026 (plan: `docs/PHASE5_PLAN.md`); built, tested and deployed on 29 November 2026, with owner requests (multi-turn march orders coloured by turn; one-page city panel; construction and training rows; hover cards naming every building and unit with its function). **Approved by the owner on 29 November 2026 and tagged `phase-5`.** Report: `docs/PHASE5_REPORT.md`.

**Phase 4 — Characters and agents.** Started 28 November 2026 (plan: `docs/PHASE4_PLAN.md`); built, tested and deployed on 28 November 2026; owner playtest changes (troop icons, royals in the field with guards, leader quality in battle) on 29 November 2026. **Approved by the owner on 29 November 2026 and tagged `phase-4`.** Report: `docs/PHASE4_REPORT.md`.

**Phase 3 — Armies, battles and sieges.** Started 28 November 2026; built, tested and deployed on 28 November 2026. **Approved by the owner on 28 November 2026 and tagged `phase-3`.** Phase 2 approved by the owner on 28 November 2026 (after one change: snow is faint over the political map) and tagged `phase-2`; Phase 1 tagged `phase-1`.

**Reference machine for playtests:** the owner's Mac, read with `system_profiler` on 28 November 2026: MacBook Air (Mac16,12), Apple M4, 10 CPU cores (4 performance + 6 efficiency), 10-core integrated GPU, 24 GB memory, built-in 2560 × 1664 Retina display. No separate graphics card. Git 2.50.1; Node v26.5.0 locally (CI uses Node 24 LTS per `.nvmrc`; every pinned package supports both).

## Done
- Phase 0 documents and map spike (see `docs/PHASE0_REPORT.md`).
- **Phase 1:**
  - npm workspaces (`sim`, `render`, `ui`, `app`), strict TypeScript, ESLint determinism bans, Prettier, Vitest, Playwright.
  - `sim`: xoshiro128** RNG, FNV-1a 64-bit state hash, calendar for both pacings, `EndTurn` command, pure turn processor (hot-seat aware), versioned saves with hash check and migration table, replay.
  - Data: 50 anchor settlements in 10 regional files, 39 factions, `balance.json` (13 entries, each with a reason), named seas, empty overrides and sources.
  - Tools: `bake-map` (Natural Earth + ETOPO 2022 + Köppen-Geiger 2018 → `tiles.bin.gz`, meta, report), `check-map`, `validate-data` (schemas, cross-references, banned terms, map checks), `provenance-report`, `measure-pan`, bundle-size check.
  - Map: 720 × 256 tiles, 16 terrain classes, rivers on tile edges, island rule, distance-to-land; seamless east–west wrap; three levels of detail; minimap; legend.
  - UI: top bar with date/season/turn, End Turn (button or Enter), settlement panel with per-field provenance badges, new game (seed, pacing), save/load to IndexedDB with autosave, debug overlay (F3).
  - CI workflow (lint, types, data, tests with coverage, build, size budget, browser smoke test, deploy to Pages) and nightly placeholder.

- **Old-chart map edge, rivers and small-island landings (owner request, 6 December 2026; approved):**
  - Never-known ground is an old chart (parchment, inked edge lines, sea creatures and "Terra incognita"), with a smooth edge, in the 3D and 2D maps and the minimap; roads, rivers and trees fade out under it.
  - Map bake: rivers that stopped short of the coast now reach it (39 carried, 26 broken stretches joined, 7 end inland as in reality; Yellow River cut and Jordan left whole). 133 river edges added.
  - Map bake: 15 towns with no land square beside them (Lakeba, Awal, Birsay, Cozumel, …) get one landing square.
  - Fleets: right-clicking a town with a loaded fleet lands the army beside it, sailing up first if needed (Tutuila's landing square was hidden under its marker).

- **Roads speed up marching (owner request, 6 December 2026; approved):** a step into a region whose city has Cart tracks, a Paved road or a Highway costs 85%, 70% or 55% of its usual movement (armies only; any owner's roads). Base marching is about a sixth shorter (infantry 10, cavalry 15, siege 7; river crossing 5). The player's exact route search allows for roads in its estimate; the computer's weighted search does not, so computer turns stay as fast (side by side, 60 turns: average turn the same, last turns about 10% slower).

- **Two landing squares beside every town by the water (owner request, 6 December 2026; approved):** map bake rule `map.landingSquaresMin` 2; 22 more towns get land (Tutuila, Upolu, Savaiʻi, Tahiti, Rarotonga, Niue, Vavaʻu, Haʻapai, ʻUvea, Futuna, Anakena, Hagåtña, Yap, Pohnpei, Kosrae, Kavieng, Wailua, Sado, Tsushima, Malé, Kisimani Mafia, Tinganes), 37 in all. Hall browser test given 60 s to place a game (it ran past 15 s on GitHub while the autosave packed).
- **Difficulty levels spread apart (owner request, 6 December 2026; approved):** player income, recruitment and starting coin by level; computer income, aggression, wars at once, attack odds and field armies widened; on Hard and Very hard computer realms single out a human neighbour and take a human realm's peace later. Measured (6 realms × 2 seeds, 50 years, a computer-played stand-in at Normal skill): towns kept 147% / 83% / 53% / 27% (before 148 / 126 / 72 / 63); wars declared on the player 0 / 0.8 / 2.0 / 3.2 (before 0.2 / 0.4 / 1.7 / 2.0). The "after" runs include the shorter marching.
- **Design review, batch 1: bugs and small fixes (14 December 2026; review `docs/REVIEW_2026-12-14.md`):** town automation now spends on its first turn (B1); the battle line's link reads "Open the battle page" instead of "Report a problem…" (B2); a war you declare is not announced again at the end of the turn (B4); the advisor counts threatened towns, not armies (B5); agent messages name their target (B6); the marriage lists pair a man and a woman, with ♂/♀ beside each name (B7); no "break their alliance with" your own realm (B8); with historical starting maps the Ledger leaves out realms you have neither met nor seen (B9); a cleric converts at a yearly rate split over the turns (B11; `agent.clericConversionBpPerSkill` now per year, so half as fast per turn with 2 turns a year); the Chronicle writes hard winters only for realms with land that can see snow (B14); the faith tooltip drops zero lines; building tooltips have their missing line break; "Can be recruited" is now "Troops to raise"; the long campaign says "1 or 2 turns a year"; the war button warns that allies may join; the attack window says when every battle plan gives the same odds; Escape closes the Idle list; a failed turn says so; key letters in help texts follow the player's own keys. Left for batch 3: the battle page's defending commander (B3), the turn brief's notices about unknown realms.
- **Design review, batch 2: balance (14 December 2026; owner decisions on the review's questions):**
  - Computer realms in the red disband field-army units, costliest first, when their treasury would run out within 4 turns (`ai.disbandReserveTurns`). Bankruptcies per 150-turn world game: 383 / 468 → 60 / 70; wars and captures about the same.
  - Difficulty: the strength needed to declare war is set per level, the same against anyone (`difficulty.aiDeclareMarginPct` 160 / 130 / 110 / 80); aggression and the human focus no longer lower it (`ai.aggressionThresholdPct` removed). Very hard: computer income +75% (was +60%), 3 extra garrison units a town (was 2). First tried Hard bold (80) and Very hard cautious (110), as the owner first asked; a passive stand-in then fared better on Very hard, so the owner had them switched: Very hard is now both stronger and bold. Stand-in passive realms (Croatia, Georgia, Denmark, 3 seeds) kept 67% / 29% of their towns after 15 / 30 years on Hard and 27% / 19% on Very hard, with 1.0 and 1.8 wars declared on each; on Normal 67% after 50 years (was 48%), on Easy 100%.
  - A computer realm losing to a human realm offers peace through the normal offer card, with 2 turns of its income when it can afford it (`ai.peaceOfferPaymentTurns`).
  - Economy (owner: about half from people, half from trade): tax 70 → 95, farming 30 → 60, trade link base 25 → 18; people 39% → 52% of income, trade 60% → 48%, total +10%. Growth 0.5% → 0.9% a year (towns growing a size per 150 turns +22%). Automated towns spend 75% of income by default (was 50%).
  - The conversion and learning effects of 165 buildings and technologies now work, at a fifth and a quarter of their listed strength (`religion.buildingConversionPct` 20, `tech.buildingDiffusionPct` 25).
  - Battle: Hold the line takes 80% (was 100%); defenders on hills or mountains divide the attacker's blows by 1.15 (`battle.highGroundPct`); +2% damage per experience point (`battle.expDamagePct`).
  - Agents: bribing a town 200 → 600 coin per 1,000 people; diplomats lost on 15% of failed bribes; merchants earn 200% (was 60%); computer agents act from a 35% chance (was 40%; 30% gave 8 times as many actions).
  - Watch: revolts rose in one of two long runs (22 → 40 per 150 turns), probably because tax now matters more. Golden 100-turn hash changed (rules changed on purpose).
- **Design review, batch 3: explain why, first minutes, map clicks (14 December 2026):** the population figure opens a breakdown of the yearly growth (natural growth, buildings, tax, squalor, floods, the halving below 80% order; new `growthBreakdown` in sim); the order card gives the chance of a riot and of a revolt next turn; the deal window says what the offer is worth to them item by item (with their attitude and fear) and roughly how much coin would tip a refusal; the turn summary puts towns taken or lost, wars, revolts and sieges first, folds three or more completed buildings into one line, and lines about a town have a "Show" link; a new single-player campaign opens with "Your chronicle begins" (the ways to win, rivals, ambitions, and a button that sets the realm policy to grow); the realm chooser shows what the level and the campaign mean; Tutorial is on the title menu; the goal chip shows the nearest way to win (Great Cities or rivals when further along than towns); clicking or right-clicking a town's name counts as the town on both maps; the deal offer list keeps its height so the buttons do not jump; the battle page names the governor (or "Town garrison") when a town's own garrison defended, never the ruler (B3); with historical starting maps, fallen-realm notices and turn-summary lines leave out realms and places the player has not heard of (B9); a merchant's panel shows its yearly trade where it stands against its upkeep. Not done: always-shown labels for enemy capitals (8b) — left in `docs/IDEAS.md`.
- **Small realms at war from the start (owner request, 14 December 2026: "really difficult to survive with León even on Easy"):** León starts at war with the Caliphate of Córdoba (treaties of 1000) and lost every town within 14 years even on Easy (3 of 3 seeds, fortify policy). On Easy and Normal, a war of 1000 between a human realm and a larger computer realm now starts as a ceasefire, 10 years on Easy and 3 on Normal (`difficulty.startCeasefireYears` [10, 3, 0, 0]); the computer never attacks in a ceasefire, and afterwards the two are neutral. A war where the human realm is the larger side (Byzantium against Bulgaria, Córdoba against León) goes on, as do all wars on Hard and Very hard. Measured: León then kept all 7 towns over 25 years on Easy and on Normal (3 seeds each). Affects León, Bulgaria, Liao, the Tangut, the Hindu Shahis, the Chalukyas, Sinhala, the Pechenegs, the Qarmatians and Đại Cồ Việt when played. New games only; the golden hash is unchanged.
- **Design review, batch 4: a fair finish, a real ending, no empty stretches (14 December 2026; owner: "start with batch 4, just do it", so the review's own recommendations were followed):** Great Cities by region — a world list of 59 (`GREAT_CITIES`), each realm set the 8 nearest its capital, 4 needed (Song gets the Chinese capitals, Ghana the Sahel's cities); the end screen gives a verdict line in the Chronicle's voice (by the part of the score the realm is remembered for), the six score parts (new `scoreParts`; the total is unchanged), the achievements earned this campaign, and buttons for the Chronicle, the Hall and "Try a neighbour" (a playable rival, else the nearest playable realm); quiet-turn decisions — a human realm at peace that has had no decision for 4 turns (`events.quietTurnsBeforeNudge`) is offered one event marked `nudge` (the 10 everyday events and 16 new regional decisions, one per culture group, `region_*`; regional ones 3 times as likely, `events.nudgeRegionalWeight`), switchable off per realm in Settings (new command `SetEventNudge`, kept in the save as `story.nudgeOff`; `story.lastOffer` records the last decision; both optional, so older saves load unchanged). Measured, Ghana over 40 turns of an idle game: 7 decisions without the nudge (none in the last 21 turns), 17 with it, never more than 4 turns apart. Also fixed: an ordinary event offered to a human dropped the new story fields. Left in `docs/IDEAS.md`: more regional decisions per region and era, the money that matters (to design with the owner), computer sea invasions.

## Playtest changes (owner, 28 November 2026)
- End turn moved from Enter to **T** (Enter was too easy to hit by accident).
- Default pacing is now **6-month turns** (2 per year); 1 per year stays available.
- Each turn shows a season banner, and snow fades in and out by hemisphere and season, with a random winter severity (mild, normal, cold, harsh) so Britain, France, Japan and the northern USA are white in some years.
- Save format 2 with a migration from format 1 (fixture test).
- Winters around the Mediterranean made gentler (Spain 10%, Italian peninsula 17%, western Turkey 15% of winters with snow).
- **Map four times bigger:** 0.25° tiles, 1,440 × 512 (owner decision, overrides brief §4). All checks pass on the new bake; map download 0.27 MB.

- **Phase 2:** slice of 76 settlements (103 worldwide), 46 factions, 16 cultures, 25 religions, 30 resources, 31 building chains, 68 units; region bake with neighbours, straits and sea lanes; economy, growth, public order, riots and revolts, construction, recruitment, bankruptcy; economic AI with work budgets; save format 3 with migrations; faction choice, city panel tabs, turn summary, political map, export/import; slice acceptance tests; long-run tool and 20-seed nightly.

- **Phase 3:** armies (form, march with right-click, route preview, merge, garrison, disband), movement with row-width scaling, snow, rivers, zones of control and attrition; A* pathfinding with work-unit caps and a land-mass check; 12-round integer battle resolver with 200-resolve preview and analytic AI estimate; sieges (starvation, siege works, walls, assault, sally, relief); Occupy or Sack with 20-year culture memory; light war and peace; Independent armed bands; simplified sea transport; military AI; economy balance pass (unit cost ×2, upkeep ×3, AI standing forces); save format 4; attack window, battle report, diplomacy window, army panel; e2e conquest test. Report: `docs/PHASE3_REPORT.md`.

- **Phase 4:** 90 historical people of 1000 with attributes and reputational traits; yearly family life (lifespans, marriages, births, annulment), the four succession laws with disputes and elections, female rulers by data, dynasty death; 50 traits and 15 retinue members with a safe trigger language; generals and governors; adoption of proven captains; five agent kinds with one clamped chance formula; fog of war with player memory; AI court and agents; Family window, character cards, governor/general menus, agent panel; save format 5.

- **Phase 5:** treaties and stances with the 1000 treaties from data; deals with 12 item kinds, attitude with reasons, threshold acceptance with a live preview, offers to players; reputation and grievances; vassal tribute; allies called; closed borders without access; trade needs trade rights; shared maps; religion (yearly conversion, standing with four authorities, protected minorities); Sanctioned Wars; AI diplomacy; Diplomacy window and deal builder; save format 6. Owner requests: multi-turn march orders with a route coloured by turn; one-page city panel with icon grids and green progress.

- **Phase 6a:** the whole world — 356 settlements (273 towns and cities, 83 conquerable villages by owner decision), 76 factions (33 playable), region types (settled, uninhabited, wilderness with attrition) covering every land tile, deep-water sea lanes, names for all 16 cultures, 10 generic rosters, places of worship for every faith, rulers of 1000 for the new playable realms, world_1000 as the default scenario with a scenario choice, provenance report with per-region distribution. Owner requests: realms without settlements are destroyed; river crossings cost extra movement instead of ending it (quick at Highways), with river-aware route planning and route colours.

- **Phase 6b:** ports for every city by the water and none inland (owner); diplomacy within reach that grows with roads, markets and harbours (owner); 66 realm events with choices; 48 culture and 99 realm traits; every culture at 10+ units with era years; unique buildings for all 16 cultures and a landmark per playable realm; full fleets (ships, sailing, carrying armies, blockades, sea battles, fleet AI, fleets of 1000, straits opened); AI budget and memory measured; save format 8.

- **Phase 7:** technology (24, diffusion by contact, eras, Technology window), world events (emergent powers, Schism, Little Ice Age, Black Death, treasure fleets, Atlantic contact, Polynesian settlement; harness test for each), victory/defeat/score with campaign choice, difficulty (owner), sieges and captures on the map (owner), Phase 7 nightly balance suite; save format 9.

- **Phase 8:** hot-seat for 2–8 players with an opaque hand-over screen and save format 10; encyclopedia generated from data; 5-turn tutorial; settings (scroll speed, interface size, colour-blind-safe palette, default pacing) kept in the browser; keyboard shortcut list; credits and licences with full licence texts and a completeness test. Owner requests: fleet sight, right-click boarding, impossible buildings hidden, tear down buildings (20% salvage; not the seat of government).

- **Phase 9:** 1,516 settlements (from 358) by historical density; 41 cultures (16 groups, 40 regional) with names, 120 traits, 40 unique buildings and 106 units; 51 new realms (127 hold land in 1000); save format 11; map and scenarios re-baked; label decluttering; sortedIds cache.

- **Phase 14b:**
  - marching armies and fleets walk their logged routes (players' and the computer's), with dust, snow marks, river boats and wakes; flags face the camera and carry the realm's emblem;
  - siege camps: tents and pavilions in the besiegers' colour, campfires with smoke, trebuchets facing the walls;
  - ships by region (dromon, cog, outrigger canoe) for fleets and trade ships, with foam wakes;
  - birds, herds and fishing boats close in;
  - event cinematics (one per turn at most, priority order, skippable, Settings switch), with display-only sky events in `data/presentation/cinematics.json`;
  - no sim, save or asset changes.

- **Phase 14a:**
  - photographed CC0 trees, shrubs and rocks (Poly Haven) as lit impostor cards, 8 directions × 2 heights, with shadows, fog of war and snow;
  - eight photographed building surfaces on the towns, keeping each culture's colours;
  - seasons and weather: blended snow on land and trees, seasonal colour grade by hemisphere, weather fronts, river mist, heat haze, northern lights;
  - the world remembers: scorch, burnt shells and smoke after a sack, rebuilding over about eight years; prosperity in fields, moored boats and market stalls;
  - save format 14 (sacked towns in the save envelope) with migration and fixture; speed: two town builds per frame, Low skips building photographs and undergrowth.

- **Phase 13b:**
  - battle pages replayed from the battle record (name, plan, portraits, turning points); full page for the player's own battles;
  - "while you waited": other realms' news in the turn summary ranked by how much it matters to the player, top three highlighted;
  - the Chronicle: structured entries in the save envelope, annal text at display time, chapters by reign, obituaries, printable export, key Y; save format 13 with migration and fixture.

- **Phase 13a:**
  - harder computer (owner request): war planning with its own work budget; war check on border strength with opportunism, cash reserve and no deficit; war chances raised (personality order fixed); difficulty sets the attack threshold, wall storming, strength test and actions per army per turn (1/2/3/3); armies march on after a win, prefer enemy realms and join sieges; measured before/after over 60 turns of the whole world;
  - war-declaration card (owner request) and Negotiate from a foreign town (owner request);
  - portraits in manuscript style for every character (Family, Diplomacy, generals, agents, realm chooser, top bar, war card), deterministic, ageing, dress by era;
  - pictures for all 82 events from 25 scene types in 22 regional settings, mapped in `data/presentation/event_pictures.json` and checked by `validate-data`.

- **Phase 12b:**
  - nested explanation cards (`packages/ui/src/tips/`): breakdowns of order, income, treasury and character qualities, 31 glossary terms linked inside cards, pin on click, Escape closes the top card;
  - outliner down the left edge (armies, fleets, agents, towns, attention marks, folds away, remembered);
  - ledger of every message for the last 100 turns, kept in the save envelope (save format 12 with a migration and fixture), with filters, search and sort;
  - remappable keys with clash swapping, keyboard play (towns, armies, march by name), key list on H;
  - accessibility: interface size 75–200%, Atkinson Hyperlegible on demand, colour-blind patterns on 2D and 3D maps, screen-reader names check;
  - wax seal and counting treasury (off with reduced motion); long and right-to-left test languages;
  - owner requests: gentler depth blur; governors +5% order plus 0.75% per Administration; building pop-ups no longer stick; attack cards with the outcome and losses on both sides, Show on the map and Battle report; an attacker that wins keeps its movement minus 25% of its full movement (`army.battleCostPct`), so it can march on and attack again the same turn.

- **Phase 12a:**
  - design system (`packages/ui/src/theme.css`): three looks, Lacquer and gold (default), Vellum and gold, Clean; chosen in Settings → Look and kept in the browser; every window restyled from the tokens; windows unfold (off with reduced motion);
  - font coverage test against every name and text in the data;
  - realm emblems drawn in code by culture, faith, colour and year (Latin realms take arms between 1140 and 1200), shown in every window that names a realm and on 3D capitals;
  - 223 original icons drawn in code, with a completeness test over buildings, units, resources, technologies and traits; used for buildings, troops, agents, town figures, treasury, technologies and traits;
  - `tools/ui-shots.ts` photographs every window in every look. Simpler version logged: emblems on the map appear on 3D capitals only; the 2D map and armies keep colours.

- **Phase 11:**
  - the new `audio` package: 37 synthesised instruments, 11 regional music styles, 8 moods on bar lines, world sounds by zoom, land, season and weather, bells and the call to prayer near towns (short, distant, can be switched off), interface sounds and a battle sting;
  - 33 CC0/public-domain recordings (16.4 MB in all; 2.1 MB on the title screen);
  - title screen with a camera flight; realm chooser with 33 realm cards and filters; opening tour; 26 museum loading pictures; Continue in one click;
  - Settings → Sound; OFL fonts;
  - schema and validation for the presentation data; size budgets for sound and pictures;
  - 3 new browser tests and 20 sound unit tests. Simpler version logged: instruments are made in code instead of sampled.

- **Phase 9 follow-ups (owner requests, 29 November 2026):**
  - six more regional cultures (Finnic, Baltic, Brythonic, Kurdish, Songhai, Yoruba), making 47;
  - gunpowder and its successors start with Song China only, not the whole East Asian group: in three 360-year world games gunpowder reached the Mediterranean in 1263, 1284 and 1296 (before: about 1107);
  - a filter for the turn summary's Elsewhere (Near me, Wars, Rulers, All);
  - an Idle settlements list (top bar and the I key).

- **Phase 10:** a 3D campaign map (three.js) beside the 2D map: relief from ETOPO, real coastlines, depth-coloured sea with waves and foam, rivers, forests by climate, towns in 25 architecture families with 47 palettes and faith-specific buildings, the 8 Great Cities' landmarks, armies and ships by culture; Settings: Map 3D / 2D with automatic fallback; 60 fps on an M4.

- **Phase 10b — a living 3D map** (owner request, 30 November 2026; prompt: `docs/PHASE10B_PROMPT.md`):
  - towns show what has been built: fields in the local farming style, market stalls and caravanserais, piers and a lighthouse, roads, training yards, archery butts, paddocks, elephants, trebuchets, mine headframes, schools, and scaffolding during building work;
  - towns out of sight show what the player last knew (the town as in 1000);
  - trade routes: amber land routes, blue sea arcs, moving dashes, thickness by value; Trade button and the R key;
  - culture landmarks for every culture group: vineyards, palm groves, herds and ovoo cairns, Aksumite stelae, chortens with prayer flags, stupa fields, rune stones and longships, baobabs, sacbeob, qanats, torii, and more;
  - still 60 fps on an M4 with trade routes shown.

- **Phase 10c — who owns what, and a richer landscape** (owner request, 30 November 2026):
  - town names on the 3D map sit on a plate in the owner's colour;
  - realm borders always drawn on the 3D map, each side in its owner's colour (land frontiers only);
  - richer ground:
    - surface relief that catches the light;
    - meadows in two greens;
    - a faint patchwork of fields on lowland plains;
    - dune seas and gravel plains in the deserts;
    - beaches, with shingle in the north;
    - browner highlands;
    - green, watered banks along rivers through dry land (the Nile, Tigris, Euphrates, Niger);
  - more plants and stones: birch, cypress and acacia trees join the forests; bushes, stones and reeds show up close;
  - speed: ground noise comes from a small texture; town labels restyle only when they change; undergrowth is built only near the camera.

- **Phase 10d — a professional look** (owner request, 1 December 2026; report: `docs/PHASE10_REPORT.md`, "Phase 10d"):
  - relief shading from the elevation data, gullies and bare rock on mountains, smooth coasts and islands;
  - a camera finish (depth of field close in, colour grading, vignette);
  - a new sea (depth colours, clear shallows, reflections, glitter, surf);
  - drifting clouds with their shadows;
  - the parchment atlas at the farthest zoom;
  - smooth two-coloured border ribbons;
  - a calmer palette, meadows, grass close in, forest canopy;
  - a lighter fog of war, a wandering snowline;
  - waving banners, town smoke, weathered buildings, a sky;
  - Settings → Graphics (Automatic / High / Medium / Low);
  - speed: 54–60 fps on the M4's Retina screen with Automatic graphics, 60 fps at 1080p.
- **Art upgrade, step 1** (owner decisions, 1 December 2026: CC0 assets, realistic and slightly painterly, up to about 250 MB): eight photographed CC0 ground materials from Poly Haven blended across the 3D map (2.3 MB); credited.
- **Roads, trade traffic and troop figures** (owner requests, 1 December 2026; report: `docs/PHASE10_REPORT.md`, last section): roads between neighbouring towns that follow the land and show their built level; the trade view coloured amber (roads), blue (sea) and gold (between realms); merchants with mules and small trading ships always travelling the routes; army figures by troop kind in realm colours; colour-coded unit badges in the panels. Speed unchanged (56–60 fps Retina).
- **Joined battles, a movable capital and communication technologies** (owner requests, 1 December 2026; report: `docs/PHASE10_REPORT.md`, last section):
  - armies next to a field battle join it, on both sides and with allies at war (at most 4 per side);
  - a **Make capital** button (1,000 coin, then 2 years before the next move);
  - five communication technologies cut the order and corruption cost of distance from the capital (at most −60%).

  Saves stay compatible (optional fields). 397 unit tests and 26 browser tests pass; two 200-turn headless games ran with 0 invariant failures.
- **Settlement signs, detailed towns, quieter roads** (owner request, 1 December 2026):
  - far-zoom shapes by size and kind (village circle, town diamond, city hexagon, castle triangle, capital star), shown in the Legend;
  - towns close in follow what is built: worship and government by level, health, military levels, every unique building;
  - houses with doors and windows, streets in towns;
  - fainter roads.

- **Speed pass** (owner request, 1 December 2026; report: `docs/SPEED_PASS_REPORT.md`; rules for new code: `docs/ARCHITECTURE.md` §28). The game plays out exactly as before (identical state hashes on five long games); only the time changed:
  - computer turns in the whole world 5–6× faster (120 turns: 153.8 s → 26.7 s; slowest turn 2.47 s → 0.42 s), up to 10× in the regional slice;
  - one order in the browser 103 ms → 17 ms; end of turn until the next turn shows 0.65 s → 0.14 s; page load 2.62 s → 1.69 s;
  - live game data after 40 turns about 210 MB → about 90 MB;
  - what changed: sorted key lists and lookups remembered per state record, a turn's orders applied once, economy orders and agent moves batched, route search on flat arrays, reach by neighbour lists, steps tables on demand, the screen's view without the state hash;
  - new: `npm run bench`, tests for the fast paths (389 unit tests), checks on every remembered lookup switched on for the whole test suite.

## Next
1. Phase 16b part 2: the owner runs at least 5 sessions with newcomers (`docs/playtest/`); Claude turns the notes into the ranked fix list (`docs/playtest/FINDINGS.md`); the owner approves it; Claude fixes it. Then Phase 16, the last phase in the brief, is complete.

## Known issues
- Phase 16b: the Hall's picture shows the minimap's view frame. Screenshot tests cover what a new game shows (not battle pages, the deal builder, a siege or the end screen). Achievements and the Hall are kept per browser.
- Phase 16a: in WebKit (Safari's engine), on later visits the page can take up to 2 s to answer clicks after the title is drawn (the 3D map is built behind it). On the title screen, Escape does not close the licence window (its Close button does). Offline, pictures and music not met yet are missing.
- Panning measurements before Phase 16a (about 44 fps) were an artefact of the test-only 60 fps cap; measured again with a steady cap, every engine holds 60 fps at High and Medium.
- The family-tree timing check (< 1.5 s) and the regional-slice AI timing check (< 3 s) can miss when the machine is busy; both pass when run alone. (The flaky "usable at 200%" browser test was fixed on 3 December 2026: the town window's height limit now includes its padding and border.)
- Phase 15a: crisis costs and ambition coin rewards are counted in turns of last income, so on the very first turn (no income yet) a paid preparation costs nothing. The step "know a technology" can be done for free when a realm's own culture invents it.
- Phase 14a look: autumn trees on autumn ground have low contrast; weather fronts are hard to tell from cloud shadows at mid zoom.
- Phase 14b look: marshes are rare, so wetland birds are few; birds look thin side-on; Pacific fleets use a single outrigger canoe (data says double canoes); a march is shown only when the army was drawn at its route's start (not after loading).
- The three richest AI realms still pass 1 million coin by turn 200 (mid-sized realms are near balance); more spending sinks arrive with Phase 4 characters and Phase 5 payments.
- Clear battle mismatches are near-certain (equal-cost spears beat cavalry 999/1000); mirror battles are 50/50.
- No unit transfer between armies in the field (merge by marching; split via a garrison).
- About 1–2 of 25 dynasties end per century in long runs (tunable: character.* in balance.json).
- Marriages are automatic (no player choice yet); agents have skill but no traits; diplomats only bribe until Phase 5.
- The AI reads garrison strength through the fog (its armies only attack what they can see).
- The AI avoids riots by lowering taxes; unrest mainly affects players who overtax or hold distant, foreign-faith cities.
- Maghrawa and Zirids use the Arab–Andalusi culture (no Amazigh group yet); rosters are per culture group.
- 7 moderate `npm audit` warnings, all in the lint tool's file-pattern matcher (`minimatch` under `typescript-eslint`); development-only, never shipped. Revisit at the next deliberate upgrade.
- Performance measured on the owner's M4, not on an Iris Xe laptop; slower-machine numbers use CPU throttling only (the GPU cannot be throttled). See the report.
- Terrain uses present-day climate; western Europe looks more open than in 1000 CE (HISTORY_NOTES §14).
- A few city labels touch at wide zoom (IDEAS.md).

## Phase 1 measurements (28 November 2026, owner's Mac, Playwright's Chromium build 1255, headless with the Apple M4 GPU)
| Check (brief §10.1) | Target | Result |
|---|---|---|
| Pan, mid zoom (10 px/tile), 10 s, 60 Hz cap, bigger map | ≥ 50 fps, no frame > 50 ms | 57 fps, worst 23–24 ms |
| Pan, near zoom (24 px/tile), same | same | 56–57 fps, worst 22–23 ms |
| Same with CPU slowed ×6 | same | 57 fps, worst 26–31 ms |
| Unthrottled, uncapped | same | 470–500 fps, worst 19–45 ms |
| First load at 50 Mbit/s, empty cache | < 8 s | 0.5 s |
| JavaScript bundle (gzipped) | < 3 MB | 0.32 MB |
| Map data (compressed) | < 15 MB | 0.27 MB |
| Unit + property + determinism tests | all pass | 107 pass; sim + ai line coverage 98% |
| Browser smoke tests | all pass | 9 pass (3 repeated runs) |
| Phase 2: AI turn, regional slice | < 3 s | 8 ms worst |
| Phase 2: 50-turn save | < 1 MB gzipped | 6.3 KB |
| Console errors during smoke tests | 0 | 0 |

## Speed pass 2 measurements (6 December 2026, owner's Mac, Node 26; old and new code run one after the other; browser: Playwright's Chromium with the M4 GPU)
| Measure | Before | After |
|---|---|---|
| Whole world, 150 computer turns, seed 1 (median of 3) | 66.0 s | 51.2 s |
| Whole world: turns 120–150 average / slowest turn | 0.57 s / 0.90 s | 0.40 s / 0.55 s |
| Short campaign (18-month turns), 150 turns | 104.7 s | 91.7 s |
| Whole world, 1 turn a year, 150 turns / slowest turn | 91.3 s / 1.42 s | 70.5 s / 0.77 s |
| Whole world, seeds 2 / 3 / 4 (historical maps) | 60.7 / 61.7 / 71.1 s | 50.7 / 50.2 / 55.0 s |
| Regional slice, 150 turns, seeds 1 / 2 / 3 | 12.1 / 13.9 / 13.5 s | 10.0 / 11.3 / 11.0 s |
| Browser 3D: End turn, first 12 turns / after 100 turns | 0.25 s / 0.53 s | 0.24 s / 0.46 s |
| Browser 3D: load a turn-100 save / first order | 0.31 s / 77 ms | 0.19 s / 56 ms |
| Browser: page load / panning / page memory | 1.40 s / 60 fps / 468 MB | 1.38 s / 60 fps / 468 MB |
| State hash after every turn of 9 games | — | identical to before |

## Speed pass measurements (1 December 2026, owner's Mac, Node 26; browser: Playwright's Chromium with the M4 GPU, 3D map)
| Measure | Before | After |
|---|---|---|
| Whole world, 120 computer turns, total | 153.8 s | 26.7 s |
| Whole world, average / slowest turn | 1.28 s / 2.47 s | 0.22 s / 0.42 s |
| Whole world, turns 116–120 | 2.06 s | 0.34 s |
| Regional slice, 150 turns, seeds 1 / 2 / 3 | 79.6 / 157.7 / 29.4 s | 9.4 / 15.3 / 5.4 s |
| Browser: one order | 103 ms | 17 ms |
| Browser: end turn until the next turn shows (first 12 turns) | 0.65 s | 0.14 s |
| Browser: page load until the game shows | 2.62 s | 1.69 s |
| World tables / new game | 0.77 s / 0.38 s | 0.19 s / 0.21 s |
| Live game data after 40 turns | about 210 MB | about 90 MB |
| State hash after each run | — | identical to before |

## Phase 3 measurements (28 November 2026, owner's Mac)
| Check | Target | Result |
|---|---|---|
| Pan, mid / near zoom, 60 Hz cap, CPU ×4 | ≥ 50 fps, no frame > 50 ms | 57 fps, worst 21 / 20 ms |
| First load, 50 Mbit/s | < 8 s | 0.53 s |
| JavaScript / map data | < 3 MB / < 15 MB | 0.45 MB / 0.28 MB |
| Mirror battles, 1,000 seeds | 40–60% | 50.2% |
| Spears vs equal-cost cavalry | ≥ 60% | 99.9% |
| 200-resolve preview | < 50 ms | 9 ms |
| AI estimate agrees with preview | ≥ 85% | 92.6% |
| AI captures within 60 turns | ≥ 80% of seeds | passes; first capture turn 13 in all long runs |
| Worst full AI turn (25 realms, 200-turn runs) | < 3 s | 710 ms |
| Tests | all pass | 150 unit/property/determinism (97% line coverage), 10 browser |
| Long runs, 3 seeds × 200 turns | no invariant failures | 0 failures; 352–386 battles, 47–54 captures per run |

## Phase 4 measurements (28 November 2026, owner's Mac)
| Check | Target | Result |
|---|---|---|
| Pan, mid / near zoom, 60 Hz, CPU ×4, fog on | ≥ 50 fps, no frame > 50 ms | 57 / 56 fps, worst 34 / 25 ms |
| First load / JS / map data | < 8 s / < 3 MB / < 15 MB | 0.54 s / 0.49 MB / 0.28 MB |
| Worst full AI turn (200-turn runs) | < 3 s | 0.85–1.15 s |
| Succession laws, family tree, trait triggers, agent chances | brief §10 | all pass (tests) |
| Tests | all pass | 248 unit/property/determinism, 11 browser |
| Long runs, 3 × 200 turns | no invariant failures | 0; ~100 successions, 760–800 living characters, 225–245 agents per run |

## Decisions log
| Date | Decision | Reason |
|---|---|---|
| 2026-12-05 | Short campaign: 1000–1500 in turns of 18 months, same goal by 1500 (owner) | Owner request: a quicker game over the whole period |
| 2026-11-28 | Open ocean = water ≥ 400 km from land (great-circle) | Spike: a 3-tile rule made 216 of 945 Mediterranean tiles open ocean |
| 2026-11-28 | Default pacing 1 turn per year (owner confirmed) | 1,000-turn campaigns made long tests infeasible in CI |
| 2026-11-28 | TypeScript pinned to 6.0.3 (owner approved C1) | typescript-eslint 8.72 supports TypeScript < 6.1 |
| 2026-11-28 | Anuradhapura starts Chola-held [U] | Chola conquest of northern Sri Lanka usually dated c. 993 |
| 2026-11-28 | Public GitHub repository | Owner approved; required for free GitHub Pages |
| 2026-11-28 | Succession override, lineage flag, CI map checks, basis-point religion shares (C2–C5) | Owner approved |
| 2026-11-28 | Title stays "Anno Mundi" | Owner approved |
| 2026-11-28 | Commit author uses GitHub's noreply address | Public repository; keeps the owner's email private |
| 2026-11-28 | 50 anchor settlements with a global spread (brief says about 40) | Every inhabited continent represented from Phase 1 |
| 2026-11-28 | `EndTurn` carries `playerId`; observer player in Phase 1 | No faction choice until Phase 2; hot-seat rule from day one |
| 2026-11-28 | Map committed as `tiles.bin.gz` (100 KB) | Smaller repository and download; browser gunzips |
| 2026-11-28 | Map drawn as one PixiJS render group; labels as bitmap text | Brought worst pan frame from ~470 ms to < 35 ms |
| 2026-11-28 | Added @types/react, @types/react-dom, @types/node, @eslint/js | Type definitions and ESLint base rules required by the approved stack |
| 2026-11-28 | Did not install @turf/turf, shapefile, topojson-client | Not needed; fewer dependencies |
| 2026-11-28 | Default pacing 2 turns per year (owner), overriding brief §5.1 | Owner prefers 6-month turns; campaigns are 1,000 turns, so long nightly tests take about twice as long |
| 2026-11-28 | End turn on T, not Enter (owner) | Enter was easy to press by accident |
| 2026-11-28 | Winter severity rolled every turn; snow by Köppen zone, terrain and latitude (owner) | Turns needed visible change; same zones will drive winter attrition in Phase 3 |
| 2026-11-28 | Save format 2 | Adds winter severity and rules to the state; migration from format 1 |
| 2026-11-28 | Grid 0.25° (1,440 × 512), overriding brief §4's 0.5° (owner) | More room in crowded Europe and Asia; Phase 3 AI and pathfinding budgets must be calibrated for 4× tiles |
| 2026-11-28 | Phase 2 assumptions: brief's 10 factions; free trade until Phase 5; Byzantium pre-selected; game values for sizes and coin | Owner told at Phase 2 start; no objection |
| 2026-11-28 | 76 slice settlements; 7 AI-only factions added (Hungary, Normandy, Pamplona, Lade, Swedes, Bohemia, Georgia) | Every playable faction holds ≥ 2; anchor cities have owners |
| 2026-11-28 | Save format 3 (economy state); migrations from 1 and 2 rebuild an observer game from 1000 values | Old saves stay loadable |
| 2026-11-28 | Speed reported at a 60 Hz frame cap | Real displays cap frames; uncapped headless runs overload the GPU queue and add a one-off first-key stall unrelated to game code |

| 2026-11-28 | Phase 3 assumptions: auto captains, light war/peace, pre-battle dialog, basic fleets | Told to the owner at Phase 3 start |
| 2026-11-28 | Fleets simplified to port-to-port sailing along sea lanes | Ship units, blockades and naval battles not needed for the conquest loop; owner to decide on a Phase 3b |
| 2026-11-28 | Right-click orders the selected army | Left-click stays select; common in strategy games |
| 2026-11-28 | Save format 4 (armies, wars, sieges, conquest, sack memory) | Migration from 3 plus fixture test |
| 2026-11-28 | Phase 4: fog of war added (owner) | Spies need hidden information; architecture §9 already planned it |
| 2026-11-28 | Phase 4: family-tree window plus character cards (owner) | Owner chose the recommended view |
| 2026-11-29 | Phase 5: marriages as diplomacy; Sanctioned War named neutrally with each faith's term in descriptions (owner) | Owner chose the recommended options |
| 2026-11-29 | Phase 6a: full world by default; no closed cultural lands — Aboriginal and thinly peopled lands become small conquerable village settlements (owner; changes brief §4 and §10 Phase 6a) | Owner decision; respectful naming kept; truly empty land stays wilderness and Aotearoa/Rapa Nui uninhabited for historical accuracy |
| 2026-11-29 | Save format 6 (relations, reputation, offers, Sanctioned Wars, standing, army plans) | Migration 5→6 plus fixture `save_v5.json` |
| 2026-11-29 | Multi-turn march orders; one-page city panel (owner) | Owner requests during Phase 5; provenance kept as a hover to satisfy brief §10 Phase 1 |
| 2026-11-29 | Royals take the field with a guard; leader Command adds 4% damage per point; troop icons (owner) | Phase 4 playtest request; any adult family member (women included) may lead, by the owner's wish |
| 2026-11-28 | Save format 5 (characters, courts) | Migration from 4 places the 1000 families into the save's year; fixture `save_v4.json` |
| 2026-11-28 | Court circle: only the ruler's close family marries and has children | Long runs grew to 10,000 living characters; distant relatives still inherit |
| 2026-11-29 | No limit on realm size: a player may conquer the whole world and keep playing; the nightly 25% check only measures AI snowballing (owner) | Owner decision at Phase 7 approval |
| 2026-11-29 | Difficulty (Easy/Normal/Hard/Very hard) and siege/capture visuals added at the owner's request during Phase 7 | Owner requests |
| 2026-11-29 | Phase 7: emergent historical powers are computer-run only; campaign (Short/Long) chosen at New game, Long by default, final score for all (owner) | Owner decisions at the start of Phase 7 |
| 2026-11-29 | Phase 6b: full fleets now; events with 2–3 choices; traits per culture and per realm; ports for every city next to water; diplomacy limited by reach that grows with development (owner) | Owner decisions at the start of Phase 6b |
| 2026-11-29 | Realms with no settlement are destroyed at the end of a turn (religious authorities exempt) | Owner request during Phase 6a |
| 2026-12-03 | Policies per town plus a realm-wide default; spending is a share of income (default 50%) above a reserve; the advisor is a member of the court; achievements later (owner) | Owner decisions at the start of Phase 15b |
| 2026-12-03 | Policies run as a planner in `packages/ai` whose commands join the turn log; templates kept in the browser; the advisor display only | Keeps the turn pure and replayable; templates carry from game to game |
| 2026-12-03 | Realm default and spending slider in the town window ("Whole realm…") rather than a new section of the Ambitions window; the automated badge in the outliner rather than on the map label | Where the player already is when setting a policy; the outliner lists every town at once |
| 2026-12-03 | Phase 15 split into 15a (ambitions, era crises, rulers with memory) and 15b (policies, templates, advisor, pacing); ambitions all open at once; crises historically brutal, softened on Easy (owner) | Owner decisions at the start of Phase 15 |
| 2026-12-03 | Save format 15: grievances become memories with reason, place and year; ambitions and crises in the state | Phase 15a; migration and fixture `save_v14.json` |
| 2026-12-03 | A crisis's world event no longer fires by itself; the crusade adds an emergent realm (Crusader States) that arises only from it | Phase 15a |
| 2026-11-29 | River crossings cost `army.riverCrossingCost` (600) extra movement instead of ending movement; free where the region city on either bank has Highways (top roads); an army with full movement can always take one step (owner; changes brief §5.8) | Owner report: armies stuck at rivers and unable to turn back |

## Balance changes log
- 2026-12-28 (Phase 19): new `monuments.*` (prices, years, effects, reach, limits, computer realms); prices first 60,000 / 150,000 / 400,000, now 150,000 / 400,000 / 1,000,000; `monuments.effect.mineCoin` at home 1,300 → 5,000 and `pilgrimCoin` 1,500 → 6,000 to match (at the first figures a finished wonder of visitors cost more to keep than it brought).
- 2026-12-14 (owner): the nightly long runs and screenshot tests no longer run on a schedule (their failures emailed the owner every night); both are started by hand from GitHub's Actions tab, and Claude runs them after large changes such as balance batches. The per-push checks (unit tests, Chromium browser tests) are unchanged.
- 2026-12-06 (owner request): new `map.landingSquaresMin` 2; difficulty: `difficulty.aiIncomePct` [0,0,15,30] → [-20,0,30,60], `difficulty.aiAggressionPct` [60,100,140,180] → [40,100,170,250], `ai.maxWarsByDifficulty` [2,2,3,3] → [1,2,3,4], `ai.attackMinBpByDifficulty` [7500,6000,5500,5000] → [8000,6000,5000,4500], `ai.fieldArmyPerSettlementsByDifficulty` [3,3,2,2] → [4,3,2,2]; new `difficulty.playerIncomePct` [25,0,0,-15], `difficulty.playerRecruitCostPct` [75,100,100,100], `difficulty.playerStartCoinPct` [200,100,85,60], `difficulty.aiTargetHumanPct` [40,100,175,250], `war.humanPeaceYearsPct` [50,100,150,200].
- 2026-12-06 (owner request): new `army.roadStepCostPct` [85, 70, 55]; `army.movementPoints` [1200, 1800, 800] → [1000, 1500, 700]; `army.riverCrossingCost` 600 → 500.
- 2026-12-06 (owner request): new `map.riverJoinSteps` 2, `map.riverMouthSteps` 8, `map.riverLakeSeaSteps` 1 (rivers reach the sea in the map bake).
- 2026-12-05 (Phase 17c-3): new `knowledge.startRadiusKm` 500, `knowledge.tradeLandSteps` 2, `knowledge.tradeSeaTiles` 60 (what a realm knows at the start besides its culture's areas).
- 2026-12-05 (Phase 17c-2): new `attrition.coldSeaLat` 55 (cold at sea); `ocean_navigation` Latin West origin 1420 → 1350 with `earliestYear` 1300; `atlantic_contact` window 1450 → 1300 (first real crossing; computer realms from `aiFromYear` 1450).
- 2026-12-05 (Phase 17c-1): new `rivers.floodDeathsBp` 1500, `rivers.floodOrderBp` 2000, `rivers.floodGrowthBp` 100, `rivers.floodYears` 5, `rivers.floodReachTiles` 1 (2 reached towns 70 km away, such as Kaifeng in 1128, which the sources don't name).
- 2026-12-05 (Phase 17b-2): `battle.faceOpposite` 1 and `battle.carryOverPct` 75 (blows carry over); spears vs horse 190 to keep brief §6; `sea.stormChanceBp` [40, 250], `sea.stormSeasons`, `sea.stormSinkBp` 2500, `sea.stormLossBp` 1500 (N6); `attrition.coldBp` [600,1000,300,500], `coldTownPct` 25, `acclimatiseWinters` 3, `sandstormChanceBp` [300,600], `sandstormLossBp` [200,800] (N7, N8); `order.contentBp` 11500 (N10; 9500 marked almost every town content); `economy.realmUpkeepPctPerTown` 2, `realmUpkeepFreeTowns` 8, `realmUpkeepMaxPct` 60, `construction.levelCostPct` [100,100,110,130,160,200], `ai.richMaxSteps` 3, `ai.garrisonExtraByDifficulty` [0,0,1,2], `ai.maxWarsByDifficulty` [2,2,3,3], `ai.fieldArmyPerSettlementsByDifficulty` [3,3,2,2] (N11: median treasury on Normal 2.9 → 1.0 years of income); siege works: war elephants count like siege engines (owner request).
- 2026-12-05 (Phase 17b-1): new `battle.defeatsToBreak` 3, `hugeArmyMen` 2400, `wearinessTurns` 4, `wearinessMorale` 2, `scatterPctPerDefeat` 10, `scatterMaxPct` 40 (N9); `siege.storeFarmBpPerYear` 4000, `storesLessPctByTier` [0,0,0,0,0,50,100], `insideArmyUse` 1, `hungerMorale` 1, `surrenderAfterTurns` 4 (N4); `siege.equipmentNeeded` [0..5], `equipmentPerSiegeUnit` 2 (N5); `siege.wallMissilePct` [0,10,15,20,25,30] (N3; first tried up to 60, which made archer garrisons all but untakeable); `battle.matchupPct` gains charge-vs-light 140, missiles-vs-unarmoured 125, camels-vs-horse 120 (was in code); `battle.fearMorale` [3, 1] (elephants were 2); `battle.unarmouredMaxArmour` 2 (N2). Siege stores now come from the farming bonus instead of the farms level (same result for farms alone).
- 2026-12-03 (Phase 15b): new `policy.*` (reserve 5 turns of expenses; tax aims grow 0 / fortify 1 / money 3 / order 0; tax lowered below 70% order; "make money" raises tax only above 90%; "keep order" trains below 80%; "fortify" keeps tier + 3 units). Ten recurring realm events (`data/events/realm_events.json`, `recurring_*`, 2–4% a year each) so the later centuries stay eventful (before, every realm event ended by 1200). Policy towns build anything useful after the policy's own wishes.
- 2026-12-03 (Phase 15a): new `memory.*` (grudges, gratitude, fading by temperament; `diplomacy.grievanceDecay` removed), `ambition.eraYears` [1000, 1150, 1350], `crisis.*` (severity by difficulty 60/100/115/130, care 60%, quarantine 30%, fortify +2 units a town, tribute 20% for 10 years, crusade +2 units and +10/−3 standing), `ai.ambitionTargetPullTiles` 8, `ai.ambitionWarBonusPct` 50.
- 2026-11-29 (Phase 7): `tech.*` diffusion (base 50, partner 300, border 500, war 300, learning 100/level capped 600, eras need 2 techs); gunpowder spreads at 2–6% of normal (guarded), diffusion needs contact; `difficulty.aiIncomePct` [0,0,15,30], `difficulty.aiAggressionPct` [70,100,115,130]; attitude: schism −15, treasure fleet +15.
- 2026-11-29 (Phase 6b): `diplomacy.reachKm` 800, `reachKmPerRoad` 200, `reachKmPerMarket` 100, `reachSeaTiles` 60; `army.fleetMovement` 4000; `ai.shipsPerRealm` 4.
- 2026-11-29 (Phase 6a): `army.riverCrossingCost` 600 (rivers slow armies, quick at Highways); `ai.pathHeuristicPct` 150 (weighted A* for computer route searches; player previews exact).
| Date | Key | Old | New | Reason |
|---|---|---|---|---|
| 2026-11-28 | map.impassableMinM | 5000 | 5300 | 5000 sealed off most of the inhabited Tibetan plateau (first bake) |
| 2026-11-28 | climate.winterSeverityBp | — | [2000, 4500, 2500, 1000] | New: winter severity weights (owner request) |
| 2026-11-28 | (snow rule in code, not balance) | — | — | Mediterranean mountains, lowlands and Anatolian plateau need colder winters (owner: too much snow) |
| 2026-11-28 | economy.tradeLinkMaxSteps | 3 | 1 | 24 links per settlement; trade 4× tax |
| 2026-11-28 | economy.seaLanesPerPort | — | 3 | New: sea trade dominated income |
| 2026-11-28 | economy.tradeBaseCoin | 40 | 25 | Trade still above tax |
| 2026-11-28 | economy.baseTaxPerPopMilli | 100 | 70 | Largest empires built everything within a few years |
| 2026-11-28 | order.garrisonPerManBp | 6 | 3 | Order far above 100% everywhere; no riots in 200 turns |
| 2026-11-28 | order.faithMaxBp | 1500 | 1000 | Same |
| 2026-11-28 | order.distancePerStepBp | 400 | 700 | Distant holdings should need attention |
| 2026-11-28 | growth.squalorPerThousandBp | 8 | 15 | Big cities should feel squalor |
| 2026-11-28 | all building orderBp effects | — | halved | Same as garrison change |
| 2026-11-28 | ai.budget.regional.targetsScored | 200 | 400 | 7-settlement factions hit the cap every turn |
| 2026-11-28 | army.*, battle.*, siege.*, capture.*, war.*, independent.*, ai (military) | — | new | Phase 3 rules; each entry has its reason in balance.json |
| 2026-11-28 | economy.unitCostPct | — | 200 | A large realm raised a full army from one turn's income |
| 2026-11-28 | economy.unitUpkeepPct | — | 300 | Byzantium's income paid for ~150 units; now ~50 |
| 2026-11-28 | ai.warGarrisonExtra / peaceGarrisonExtra | — | 3 / 1 | AI had no troops to form field armies from |
| 2026-11-28 | ai.richTreasuryYears / richGarrisonBonus | — | 3 / 2 | AI realms hoarded 800,000+ coin |
| 2026-11-28 | character.* | — | new | Phase 4 family life; birth 3500→3000 and drop 400→500 (families grew without limit); heirlessMarriageMaxAge 60→70 and minStartingHeirs 2 (dynasties ended too often) |

## Simplifications log (two-failed-attempts rule)
- **Phase 16b, screenshot tests of map views (4 December 2026).** On GitHub's machine, which draws in software, map views could not be compared pixel by pixel: clouds, water and smoke differ between runs, and the map kept the browser too busy to take a picture. Five attempts failed: a 3% tolerance; pausing the page's clock for each picture; pausing at a fixed moment; waiting for fonts first; a slower frame rate. **Simpler version:** the 22 windows and screens are compared exactly (map hidden behind them, held to one frame a second); the 8 map views are pictured every night, kept with the run, and checked to draw (at least twice the detail of the same screen without the map), not compared.

## Fix: troops landed before their ship arrived (1 January 2027)
Owner report. Both maps now keep landed troops unseen until the ship has sailed in (`render/src/landings.ts`), and a single-player game keeps walks until the map has drawn them, so a sail-and-land right-click shows the voyage. Display only; rules and saves unchanged. Known: the overview list shows the army as ashore at once. Next (owner, same day): remove the 2D map.
