# Speed search 4: what the 14 readers found (step 2, 29 December 2026)

Each finding as the reader wrote it. The numbers are marked by the reader as measured, worked out or guessed; none of them has been checked here yet (step 4 does that).

## 1a turn rules

In the headless recordings the end-of-turn rules take about 110-145 ms on an ordinary turn and 250-290 ms on a New Year turn; the New Year extra is mostly the character-trait check (47 ms at turn 150, 37 at turn 400) and family life, which walks through everyone who ever lived and so grows with the campaign. On every turn the standing costs here are copying and re-sorting the list of all people after each battle, death or story (about 40 ms at turn 150, 65 at turn 400, partly paid inside the computer realms' orders), town income (18 ms) and town order (10 ms). Everything else in the area is a few ms or less and already fine.

### R1. Checking which character traits a person may gain

- **You would notice:** New Year turns (every other End turn) come back a little sooner. It is the largest single New Year item in this area.
- **Where:** packages/sim/src/characters/traits.ts:99-112 (allowedFor); packages/sim/src/characters/traits.ts:174 (runTriggers, the call made first for every trait); packages/sim/src/characters/life.ts:798 (yearlyLife, yearly traits for every adult); packages/sim/src/turn.ts:972 (resolveTurn, governors); packages/sim/src/characters/posts.ts:535 (afterBattle)
- **Why:** For every adult, every yearly trait is asked 'may this realm have it?' by joining two names into a new piece of text and looking that text up in a table of up to about 50,000 entries. 160 of the 185 yearly traits belong to particular cultures or realms, so on average only 28 of 185 pass. Instead: remember, per occasion and per realm, the short list of triggers that can apply, in the same order, keeping those that take a trait away even where the realm is not allowed to gain it. The unwanted ones are then never visited.
- **Costs today:** Measured (lead's headless per-turn recordings, average of New Year turns): 46.6 ms at turn 150 and 37.3 ms at turn 400; 12-33 ms in turns 1-60. In the page recordings 38-40 ms (turn 150) and 29-32 ms (turn 400). Counted from the saves: 2,252 adults x 185 = 416,620 lookups plus 61,594 for governors at turn 150; 340,030 plus 29,458 at turn 400. (Every New Year turn, i.e. every other End turn; a trace (about 0.5 ms) on ordinary turns after battles)
- **Gain:** 30-45 ms per New Year turn at turn 150, 25-35 ms at turn 400 (about 5-6% of such a turn); nothing noticeable on ordinary turns (worked out, confidence high)
- **Danger:** small. No dice are rolled today for a trait that is not allowed, so the dice stay in step as long as the order is kept and the 'take away' triggers stay in the list. The list must be remembered per world object.
- **Proof:** Same fingerprint after every turn on both late saves and a new game for 50+ turns, plus a unit test comparing the short list with allowedFor for every realm, trait and occasion.
- **Size:** small; needs a decision: no; overlaps: Speed pass 3 made the per-occasion trait lists; this is the step it left. None of the lead's listed items.

### R2. Family life walks through everyone who ever lived, about eleven times each New Year

- **You would notice:** New Year turns stop getting slower as the centuries pass.
- **Where:** packages/sim/src/characters/life.ts:693, 723, 745, 783 (yearlyLife, sorted list of all people); packages/sim/src/characters/life.ts:654, 743, 773, 864 (childrenIndex rebuilt); packages/sim/src/characters/life.ts:846 (familyIndex, whose children half is not used here); packages/sim/src/characters/life.ts:473, 537-541, 568, 575-620 (primogenitureOrder, expectedHeir, chooseSuccessor: whole list again for each empty throne)
- **Why:** The dead stay in the list of people: 6,975 people of whom 3,346 live at turn 150, 16,911 of whom 2,671 live at turn 400. Each step of the year sorts or scans all of them anew, the 'who are whose children' table is made about four times, and every empty throne scans all people again because the ready-made family table is not handed on. Instead: one sorted list of the living and one children table per New Year, kept up to date as people are born, marry or die, and passed to the choice of a successor.
- **Costs today:** Measured (headless recordings, New Year turns): whole step 63.5 ms at turn 150 and 71.9 at turn 400, including the trait check above. At turn 400 inside or beside it: children table 18.0, family table 10.9, choosing successors 12.6, sorting ids 27.4 in the whole turn against 4.6 on ordinary turns. These figures overlap and must not be added. At turn 150: 7.5, 4.0, 3.9 and 16.8. (Every New Year turn; grows by about 40 people a turn)
- **Gain:** 20-40 ms per New Year turn at turn 400, 8-15 ms at turn 150 (worked out, confidence high)
- **Danger:** small. The order in which people are visited decides who gets which dice. New ids sort as text (ch_10 before ch_9), so newborns and spouses must be put in the right place, and the tables must hold ids, not old copies of people.
- **Proof:** Same fingerprint every turn from both late saves for 50+ turns (many successions), plus a test comparing the kept lists with freshly made ones after each step.
- **Size:** medium; needs a decision: no; overlaps: Shares the 'dead stay in the list' cause with the next finding. The same list of living adults would also help planCourt (ai/src/courtAi.ts:99), which filters all people of a realm, dead included (up to 254), for each army and town.

### R3. Every battle and many small events copy the list of everyone who ever lived

- **You would notice:** Every End turn a little shorter, more so late in a long campaign; also less memory to clear.
- **Where:** packages/sim/src/characters/posts.ts:426-430 (setCharacter; also copies all armies each time); packages/sim/src/events/story.ts:164 (applyStoryEffect); packages/sim/src/turn.ts:942 (resolveTurn copies all people even when no New Year follows); packages/sim/src/indexes.ts:286 (charactersOf, rebuilt after each copy); packages/sim/src/diplomacy/deals.ts:550 (applyDeal, marriage); packages/sim/src/agents/agents.ts:725; packages/sim/src/religion/faith.ts:977, 986; packages/sim/src/religion/holyWar.ts:1030
- **Why:** To change one person, the game copies the whole list (16,911 entries at turn 400), and then the 'people per realm' table is made again from nothing, because these copies are not marked as 'only one entry changed'. Settlements, factions and agents already have that mark or a private copy; people never got either. Step 1: mark single changes with the existing replacedOne note, add a similar note for one person added (new captain), and skip the copy at turn.ts:942 when no year begins. Step 2: let a batch of orders and the story step own one private copy, as is done for settlements. A bigger step 3, keeping the long dead in a separate list, would change the save format and need the owner's yes; it is not counted in the gain.
- **Costs today:** Measured per turn (headless recordings, New Year / ordinary): the copying in setCharacter 16.6 / 16.0 ms at turn 150 and 23.7 / 26.8 at turn 400; people-per-realm table 19.2 / 21.7 and 29.6 / 32.0; story effects 5.2 / 7.3 and 9.7 / 11.7 (part of it towns and treasuries). Together about 41-45 ms at turn 150 and 63-70 ms at turn 400. Page recordings at turn 400 show the table at 21-46 ms. (Every turn: each battle, each named captain (about 3 a turn), about 3-4 story trait effects a turn (expected value worked out from the event chances), assassinations and marriages)
- **Gain:** Step 1: 10-18 ms per turn at turn 150, 15-28 at turn 400. Step 2: a further 10-18 and 15-30 ms. (worked out, confidence high)
- **Danger:** small. Remembered tables that miss a change would alter play. The note only holds when exactly one existing entry changed, and a marriage changes two. The verify mode used in tests compares every remembered table with a fresh one.
- **Proof:** Verify-mode runs plus same fingerprint every turn from both late saves; a test for the 'one person added' note with ids that sort into the middle of the list.
- **Size:** medium; needs a decision: no; overlaps: Touches the lead's items on lists copied and lookups rebuilt during the computer realms' orders (6 and 7); most of these copies happen there, so the gain must not be counted twice.

### R4. What a town's buildings add up to is forgotten every turn

- **You would notice:** Slightly shorter End turn on every turn.
- **Where:** packages/sim/src/turn.ts:438 (resolveTurn, buildings: {...st.buildings} for all 1,516 towns); packages/sim/src/turn.ts:641-647 (a finished building already makes a new list); packages/sim/src/indexes.ts:404 (buildingEffects, remembered per building list); packages/sim/src/economy/formulas.ts (worshipOrderBp, sorts the building list twice a turn per town)
- **Why:** The sum of a town's building effects is remembered for as long as its building list is the same object, but at the start of every end of turn all 1,516 lists (17,317 entries at turn 150, 21,156 at turn 400) are copied, so everything is added up again though only a few towns finished something. I searched packages/sim/src and packages/ai/src for in-place changes to a building list: outside new game set-up every one works on a fresh copy, so the copy at line 438 is no longer needed. Leave it out, and remember the worship part with the same list. Building queues, recruit queues and garrisons are copied the same way but are edited in place (616, 641, 644, 696, 856, 863), so those must stay unless the edits change too.
- **Costs today:** Measured per turn: adding up building effects 6-6.7 ms, worship order 2.0-2.3 ms (headless recordings, turns 150 and 400). The copying itself and the memory it leaves behind are not separately visible. (Every turn, all 1,516 towns; the first questions of the computer realms next turn also start cold)
- **Gain:** 5-9 ms per End turn (worked out, confidence high)
- **Danger:** small. If some place did edit the list in place, the old state would change too. The search found none, and the tests seal records so such an edit would fail loudly.
- **Proof:** Sealed-record test runs plus same fingerprint every turn from both late saves.
- **Size:** small; needs a decision: no; overlaps: Part of the gain falls in the computer realms' planning, which asks the same building sums.

### R5. Town income works out every trade link from scratch

- **You would notice:** Slightly shorter End turn on every turn.
- **Where:** packages/sim/src/economy/formulas.ts:97-150 (tradeLinks); packages/sim/src/economy/formulas.ts:167 (settlementIncomeYear); packages/sim/src/turn.ts:523-540 (resolveTurn, for every owned town); packages/sim/src/economy/world.ts:472 (land links listed up to 4 steps away)
- **Why:** For each town the game goes through all towns up to 4 steps away, asks again how good each partner's roads, port and market are, adds up the partner's goods (which never change), and builds a list only to add it up. Counted from the saves: 73,448 land links looked at in turn 150 of which 22,023 give trade (39,495 are simply beyond the town's own road level), and 75,749 of which 45,644 at turn 400. Instead: keep the unchanging part of each link once per world, look up roads, port and market once per town per turn, leave out links beyond the town's own road level at once, and add up directly.
- **Costs today:** Measured: 18.2 / 19.1 ms per turn at turn 150 and 17.2 / 18.1 at turn 400 (New Year / ordinary), of which the trade links 10-13 ms (Every turn, about 1,320-1,381 owned towns)
- **Gain:** 6-11 ms per End turn (guessed, confidence medium)
- **Danger:** small. Each link is rounded to a whole number by itself, so the rounding must stay per link and in the same place.
- **Proof:** A test comparing old and new income for all 1,516 towns in both late saves, plus same fingerprint every turn.
- **Size:** small; needs a decision: no; overlaps: The town window and the computer realms' planning use the same sums and would gain a little too.

### R6. Small repeated work on town order and sieges (a pile of small ones)

- **You would notice:** Nothing by itself; a few ms per End turn together.
- **Where:** packages/sim/src/turn.ts:455, 935, 961 (orderBreakdown for every town twice a turn, a third time for governed towns at New Year); packages/sim/src/economy/formulas.ts (orderBreakdown); packages/sim/src/military/combat.ts:1427-1438 (resolveSieges copies all 1,516 towns for each siege)
- **Why:** The order sum fills a record of some 20 lines when the turn only needs the total, and it works out the distance to the capital and the kinship of cultures anew although these rarely change; both can be remembered per town and owner. The second pass is needed, since population and buildings have changed by then. The siege step copies the whole list of towns once per siege (20 at turn 150, 27 at turn 400) where one private copy would do.
- **Costs today:** Measured per turn: order 10.4 / 10.2 ms at turn 150 and 10.1 / 9.5 at turn 400 (some of it is the building sums above); sieges 4.7-5.4 and 4.3-4.5 ms (Every turn)
- **Gain:** 5-8 ms per End turn together (guessed, confidence medium)
- **Danger:** small. Order decides riots, so the total must come out to the last digit; the siege step reads the state while it changes it.
- **Proof:** A test comparing the total with the full breakdown for all towns in both late saves; same fingerprint every turn.
- **Size:** small; needs a decision: no; overlaps: The siege step belongs to the military helper's area.

**Looked at, not worth listing:**

- 'Who knows whom' slow turns (lead's note 15, diplomacy/reach.ts nearOf, about line 70) — I read this differently from the lead. The slow part is a list of distances between all 1,516 x 1,516 towns, made once per world object, not after towns change hands: 60.9 ms in turn 152 and 65.8 ms in turn 402, the first New Year turn after loading, and 0-2.6 ms in every other recorded turn. In the real page it is paid in the title's new game (72 ms) in the worker while the page builds the map, so it is hardly felt. It could be made about ten times cheaper by looking only at towns in nearby rows (worked out, not measured).
- Yearly learning, tech/tech.ts yearlyTech — Typically 14-20 ms per New Year turn, about 10-13 of it asking every pair of realms whether they are in contact, in both directions. Asking once per realm might save 5-8 ms (guess); belongs with the diplomacy area.
- Searching for stories that can happen, events/story.ts resolveStories — 10,165 story-and-realm checks a turn at turn 150 and 7,220 at turn 400 (counted), but only a few ms (8.1 ms total in the turn-400 recording, including the effects reported above).
- Whole-world town count inside story conditions, events/story.ts:123-127 — No story in the data uses that condition, so it never runs.
- Crises and world events, events/crises.ts and events/world.ts — Below 1 ms in both saves. The Black Death was not active in either, so it is unmeasured: each infection copies one record and the search repeats while it rages. Worth one recording in the plague years; I make no claim.
- events/ambitions.ts resolveAmbitions — 1.0-1.6 ms a turn (measured).
- victory.ts goals and the end check — Human realms only; not visible in the recordings (under 1 ms).
- refreshTechBonus (compares each town's learning bonus as text) — 2.1-2.4 ms a turn, below the 5 ms line.
- refreshMonuments and advanceMonuments — 2.4-5 ms a turn; monuments are another helper's area.
- Moving people into emptied towns (economy/migration.ts), growth, construction, recruitment, starvation loops in turn.ts — Each below 1-2 ms; migration does not appear in the recordings at all.
- Bankruptcy scan of all towns per bankrupt realm, and the search of armies near restless towns — Rare, and only 5 (turn 150) and 69 (turn 400) restless towns; under 1-2 ms.
- Standing marches at turn.ts:925 copying the army list after each march — 90 and 61 marching plans with about 440-520 armies; the cost sits in moveArmy (24-30 ms for the whole turn), the military helper's area.
- yearlyConversion (faith of towns) — 9.5-15.9 ms per New Year, but the religion helper's area.
- Court planning of the computer realms, ai/src/courtAi.ts:99 — 25-37 ms a turn, but the computer realms' area. It filters all people of a realm, dead included, again for each army and town; a remembered list of living adults would help.
- New game: characters/posts.ts raiseGuard copies all 1,516 towns for each royal (44-50 ms), starting garrisons search all unit types for each town (8-11 ms) — Measured, but it runs in the worker behind the title's map building, which takes longer, so nothing is felt. Could be tidied if the opening ever gets that short.
- economy/world.ts building the rules world (61 ms) and climate.ts snow tables — Once at opening, beside slower page work.
- updateIntel, refreshPosts, destroyLandless — About 1 ms, 1-2 ms and under 1 ms.

**Earlier work:** Mostly yes: one play of the turn, sorted lists and patched lookups still work, and the newer code in this area (migration, monuments, conquest fear, cleric tasks, new order terms) costs only a few ms together. Newer or untouched code goes round the earlier passes in these places: (1) characters/traits.ts:174 still does one text lookup per trait and person inside pass 3's short lists. (2) People are the one big record that never got the 'only one entry changed' note or a private copy: posts.ts:426-430, story.ts:164, turn.ts:942, deals.ts:550, and in the newer code faith.ts:977/986, holyWar.ts:1030 and agents.ts:725. (3) The remembered building sums are thrown away each turn by the copy at turn.ts:438. (4) The family table made for heirs is not handed to the choice of a successor (life.ts:575-620). (5) resolveSieges copies all towns once per siege. The slow 'who knows whom' turn is a list made once per loaded world, not a lost shortcut.

## 1b faith wonders agents

Worked out from the lead's Node recordings, the faith, wonder, agent and diplomacy rules take roughly 60 to 110 ms of a late computer turn of about 600 to 700 ms, on top of the copying of the people register they share with battles and stories. No single rule here is badly slow. The waste is repetition: whole registers (1,516 towns, 16,911 people at turn 400) are copied or walked again after one small change, and the same question is asked hundreds of times. The yearly rules (yearly faith, rulings, pilgrims, holy wars, memories) are already fine at about 2 ms each or less, except the yearly change of faith (13 to 16 ms on New Year turns at turn 150, 10 to 13 at turn 400).

### R7. Every change to one person copies the register of everyone who ever lived

- **You would notice:** End turn gets slower the longer a campaign runs, because the dead stay in the register (759 people at turn 5, 6,975 at turn 150, 16,911 at turn 400, of whom only 2,671 are alive). This would remove much of that growth.
- **Where:** packages/sim/src/characters/posts.ts:424-429 (afterBattle, setCharacter); packages/sim/src/characters/posts.ts:338; packages/sim/src/diplomacy/deals.ts:547-554 (applyDeal, marriage); packages/sim/src/agents/agents.ts:725 (applySuccess, assassination); packages/sim/src/events/story.ts, about line 160 (applyStoryEffect, trait effect); packages/sim/src/indexes.ts:286 (charactersOf, rebuilt afterwards)
- **Why:** Each place spreads {...state.characters} to change one or two people, and none tells the lookups which entry changed. So the copy costs the whole register, and the next question 'who belongs to this realm' (charactersOf) lists everyone again. Do instead: let the turn own one copy of the register and write into it, as CommandBatch.own and replacedInPlace already do for economy orders and agent moves. A simpler first step is to mark each copy with replacedOne, chained once per changed person, so that charactersOf is patched, not rebuilt.
- **Costs today:** Measured by the lead's Node recordings, averaged by me per turn. Turns 401-420: afterBattle 26-29 ms (of which unnamed functions in posts.ts, mostly this copy, 24-27), applyDeal 11-13, applyStoryEffect 10-12, charactersOf 34. Turns 150-174: afterBattle 25, applyDeal 8, applyStoryEffect 5-7, charactersOf 19. Not all of applyDeal and applyStoryEffect is the copy; that share was not separated. (Every battle that changes a commander, every marriage, assassination and trait story, so many times each turn)
- **Gain:** 40-60 ms per turn at turn 400, 25-40 ms at turn 150 (worked out, confidence high)
- **Danger:** small. Writing in place is only right if nobody else still holds the record. The state handed to planners and the start-of-turn state must never be touched. The replacedOne step alone carries almost no danger but saves only the charactersOf part.
- **Proof:** The 150-turn fingerprints in docs/speed4/hashes (world-s1, world-s2, regional-s1), plus the test suite in verify mode, which recomputes every remembered answer. Also run a late save (turn 400) for some turns old against new and compare hashState, because the register is large only there.
- **Size:** medium; needs a decision: no; overlaps: Lead's finding 6 covers the charactersOf rebuild; the copies themselves are the addition. Also touches the characters/battle and story areas. Moving the long-dead to a register of their own would go further but changes the save format, so it would be a separate decision.

### R8. Rights of passage are asked tile by tile

- **You would notice:** A slightly shorter End turn in long campaigns.
- **Where:** packages/sim/src/diplomacy/relations.ts:151-169 (mayEnter); packages/sim/src/military/armyCommands.ts:222-225 (landOpen); packages/sim/src/military/trespass.ts:46-48 (nearestOpenTile)
- **Why:** The search for the nearest open tile asks mayEnter for every tile it looks at. Each call builds a pair text, searches the list of wars (47 at turn 400) and scans the sanctioned wars. The answer depends only on the mover and the land's owner, which are the same for hundreds of tiles in a row. Do instead: keep a small table owner -> yes/no for the length of one search. The route search already does this (path.ts:201).
- **Costs today:** Measured by the lead's recordings: mayEnter 17 ms per turn at turns 401-420, 3-5 ms at turns 150-174, 1 ms early. (Every turn, for each army standing where it may not stand)
- **Gain:** 10-14 ms per turn at turn 400, 2-4 ms at turn 150 (worked out, confidence high)
- **Danger:** none. Wars and relations do not change during one search, and the table lives only that long.
- **Proof:** Fingerprints in docs/speed4/hashes plus a late save played old against new.
- **Size:** small; needs a decision: no; overlaps: Lead's finding 5 (stranded armies searching every turn). If those searches stop, most of this gain goes with them, so do not add the two together.

### R9. After every faith decision the whole world's religious order is worked out again

- **You would notice:** A slightly shorter End turn from the middle of the campaign on. A religious choice by the player answers about 1 ms sooner.
- **Where:** packages/sim/src/religion/faith.ts:465-528 (refreshFaith); packages/sim/src/religion/faith.ts:1479 (applyFaithCommand); packages/sim/src/religion/rulings.ts:972 (applyFaithRuling); packages/sim/src/religion/faith.ts:990 (turnlyFaith); packages/sim/src/religion/faith.ts:1283-1292 and 1333-1335 (winTown, monasteries rite)
- **Why:** One realm's rite, repair or policy makes refreshFaith gather every town touched by any policy or movement (632 of 1,516 at turn 150, 677 at turn 400), work out rulingOrder for each, then walk all towns and all realms. Lines 500 and 511 also copy both registers before knowing whether anything changed; when nothing changed the copies are thrown away. When something did change, the new record does not say so (no sameKeysAs), so later lookups list all 1,516 town ids again. Do instead: first, copy only at the first real change and mark the copy with sameKeysAs. Second, after an order, recompute only the acting realm and the towns its order can touch, keeping the full refresh once a turn in turnlyFaith.
- **Costs today:** Measured by the lead's recordings, all refreshFaith calls together per turn: 9-11 ms at turns 150-174, 4-6 at turns 401-420, 4-5 early. applyFaithCommand, which contains most of it: 8.5-11, 5.7-7.8 and 3-3.5. One call is about 1 ms (worked out from about 9 dated faith actions a turn in the turn-150 save; measured 1.5-1.6 ms for one player order). (After every faith order and ruling of any realm, and once every turn)
- **Gain:** 6-9 ms per turn at turn 150, 3-5 ms at turn 400; the first step alone perhaps a third of that (guessed) (worked out, confidence high)
- **Danger:** small. Order breakdowns and the computer realms read holyOrderBp and faithOrderBp between orders, so a partial refresh must reach every town the order can touch: sites, figures, movements and policies. The first step has no such danger.
- **Proof:** Fingerprints in docs/speed4/hashes. For the partial refresh, a verify-mode check that runs the full refresh after each order and throws on any difference.
- **Size:** medium; needs a decision: no; overlaps: none known

### R10. Who serves where is listed again for every assassin and every appointment

- **You would notice:** A slightly shorter End turn, most in the busy middle of the campaign.
- **Where:** packages/sim/src/indexes.ts:369-402 (postsOf); packages/sim/src/agents/agents.ts:401 (targetOf, assassinate); packages/sim/src/characters/posts.ts:111 (postOf), 264, 275; packages/ai/src/courtAi.ts:120, 141; packages/ai/src/faithAi.ts:149; packages/sim/src/religion/faith.ts:1210
- **Why:** To learn where one person serves, postsOf builds the table for all armies and all 1,516 towns, and it is remembered only for that exact pair of records. Any order that replaces either record throws the table away. For an assassin it is asked again in planning, checking and carrying out. Do instead: two lookups that can be patched after a small change (rememberedIndex): general -> armies and governor -> towns. The rule stays the same: first army in id order, else first town.
- **Costs today:** Measured by the lead's recordings, median per turn on New Year / other turns: postsOf 11.8 / 14.0 ms at turns 150-174, 4.5 / 7.0 at turns 401-420, 5.9 / 7.7 early (one early turn reached 35.5). (Every turn, for each assassin with a target and each appointment)
- **Gain:** 7-11 ms per turn at turn 150, 3-5 ms at turn 400 (worked out, confidence high)
- **Danger:** small. The order of preference must stay exactly the same when a person holds more than one post. The gain also depends on orders marking their copies with replacedOne.
- **Proof:** Verify mode compares the patched lookup with a full rebuild on every use; then the fingerprints in docs/speed4/hashes.
- **Size:** medium; needs a decision: no; overlaps: Shares its gain with 'Agents' orders copy whole registers': agentChance, 7-8 ms at turn 150, is almost all postsOf.

### R11. The town window searches the building list hundreds of times for a place of worship

- **You would notice:** The town window answers about 4 ms sooner after a click on an own town and after each order there. End turn is a few ms shorter too.
- **Where:** packages/sim/src/agents/clerics.ts:23-33 (worshipLevel); packages/sim/src/agents/agents.ts:325-328 (recruitCap), 337 (clericsFull), 359 (meetsRecruit); packages/app/src/workerCourt.ts:500-518 (agentOptions); packages/ai/src/courtAi.ts:372
- **Why:** worshipLevel looks through the building chains in id order until it finds the temple of the asked faith. The temples sit at places 200 to 226 of 228 (counted from data/buildings), so each call checks over 200 chains. recruitCap asks this up to twice per own town, so about 246 times for a realm of 123 towns. The answer never changes during a game. Do instead: build a table faith -> building chain once per world.
- **Costs today:** Measured by the lead's worker recordings. Selecting an own town: 4.0 of 9.1 ms at turn 150, 4.2 of 11.1 ms at turn 400. After tax, build, recruit and form-army orders: 3.6-5.2 ms. End turn (Node): 4.3-4.7 ms at turns 150-174, 1.6-2.2 at turns 401-420. (Every click on an own town, most town orders, and every turn)
- **Gain:** 3.5-4 ms per town click or town order; 3-4 ms per End turn at turn 150, 1.5-2 at turn 400 (worked out, confidence high)
- **Danger:** none. The table holds the same first match in id order, and the world's building list never changes in play.
- **Proof:** A unit test comparing the table with the old search for every faith (and for no faith at all), plus the fingerprints.
- **Size:** small; needs a decision: no; overlaps: none known

### R12. The yearly change of faith asks each neighbour's main faith again and again

- **You would notice:** A slightly shorter End turn on every second turn (the New Year turns).
- **Where:** packages/sim/src/religion/religion.ts:140-216 (faithPressure, yearlyConversion), especially 148, 165, 184, 185; packages/sim/src/agents/agents.ts:836-863 (convert)
- **Why:** For each town the rule works out the main faith of every neighbour and trade partner, and works out the town's own main faith again for every trade link (185). The same town is therefore asked once for each town that borders or trades with it. It also lists and sorts the building ids with sortedIds (148), makes one small object per pressure, then filters and sorts them. Do instead: work out each town's main faith and share once at the start of the step, use stableIds, and add up plain sums.
- **Costs today:** Measured by the lead's recordings on New Year turns: 13-15 ms early, 16 at turns 150-174, 9.5 average and 13.1 median at turns 401-420; faithPressure is 6.5-9 of it. In the browser one turn-400 New Year showed 35 ms. (Every second turn at the normal pace)
- **Gain:** 5-10 ms on New Year turns (worked out, confidence high)
- **Danger:** small. Ties and the order of adding must stay the same. Whether a neighbour already converted in the same step counts with its old or its new faith must also stay exactly as it is today.
- **Proof:** Fingerprints in docs/speed4/hashes, plus a test comparing the pressure lists of old and new for every town of a late save.
- **Size:** small; needs a decision: no; overlaps: none known

### R13. Wonders and inventions are worked out for all towns every turn

- **You would notice:** A few ms off every End turn.
- **Where:** packages/sim/src/monuments/monuments.ts:420-447 (refreshMonuments), 349 (monumentReach), 380 (monumentShares); packages/sim/src/turn.ts:1060; packages/sim/src/military/combat.ts:582 (after each capture); packages/sim/src/tech/tech.ts:236-279 (refreshTechBonus)
- **Why:** refreshMonuments works out who benefits from the wonders again each turn and after each captured town, though this changes only when an owner, a wonder's stage or damage, a faith, or a wall, port or road changes. refreshTechBonus turns two bonus lists per town into text to compare them (about 3,000 texts a turn, worked out as 2 x 1,516) and always copies the towns register. Do instead: remember each wonder's reach while the things it depends on are the same, compare the bonus lists entry by entry, and copy only at the first change.
- **Costs today:** Measured by the lead's recordings per turn: refreshMonuments 4.9-5.2 ms at turns 150-174 and 2.4-4.0 at turns 401-420; refreshTechBonus 2.4 and 2.1. (Every turn, and refreshMonuments also at each capture)
- **Gain:** 4-6 ms per turn at turn 150, 3-4 at turn 400 (guessed, confidence medium)
- **Danger:** small. A remembered reach that misses one cause of change would give a town the wrong bonus. The tech part is safe if the comparison treats key order as the text comparison does.
- **Proof:** A verify-mode recompute on each use, plus the fingerprints.
- **Size:** medium; needs a decision: no; overlaps: refreshTechBonus may also be listed by the first-half end-of-turn area

### R14. Agents' orders copy whole registers

- **You would notice:** A slightly shorter End turn in the middle of the campaign, when there are most agents (1,202 at turn 150, 720 at turn 400).
- **Where:** packages/sim/src/agents/agents.ts:575-595 (RecruitAgent), 596-602 (SetAgentTask), 618-666 (AgentAction), 668-739 (applySuccess), 806; packages/sim/src/agents/clericTasks.ts:80-83, 110
- **Why:** Only MoveAgent uses the batch's own copy. Recruiting copies the towns and realms registers, and actions copy realms and agents, without saying which entry changed, so later lookups are built again from nothing. Each skill gain of a working cleric copies the whole agents register. Do instead: use the batch's own copy and replacedInPlace for these orders too, and let clericTasks make one copy for the whole step.
- **Costs today:** Measured by the lead's recordings per turn at turns 150-174: applyAgentCommand 20 ms (of which up to 7-8 belongs to the 'who serves where' finding), enrolAgent 2-5, clericTasks 5. At turns 401-420: applyAgentCommand 4.5-7.6, clericTasks 1.4. (Every turn, for each agent recruited, given a task or acting)
- **Gain:** 5-10 ms per turn at turn 150, 1-3 ms at turn 400 (guessed, confidence medium)
- **Danger:** small. These orders touch several registers at once, and one missed notice to the lookups gives a stale answer. Verify mode is built to catch exactly that.
- **Proof:** The test suite in verify mode, then the fingerprints in docs/speed4/hashes.
- **Size:** medium; needs a decision: no; overlaps: 'Who serves where' above; the computer realms' agent planning in packages/ai/src/courtAi.ts

### R15. The list of known realms is made again after every order

- **You would notice:** Orders such as tax, building, recruiting and wonders answer a few ms sooner.
- **Where:** packages/app/src/worker.ts:792 (view, contacts); packages/sim/src/diplomacy/reach.ts:83-168 (contactsOf, computeReach)
- **Why:** Reach is remembered by the towns register, so any order that touches a town makes the worker work it out again, though a tax rate or a queued building cannot change who is known. Do instead: in the worker only, keep the last list and reuse it while the things it depends on are unchanged: owners, roads, markets and ports, technologies, known regions, wars and relations.
- **Costs today:** Measured by the lead's worker recordings: contactsOf 4.1-6.4 ms per town order at turn 150 and 5.0-7.2 at turn 400, out of 10-18 ms for the whole command. March, sail and policy orders do not show it. (Every order that changes a town)
- **Gain:** 3-5 ms per town order (worked out, confidence medium)
- **Danger:** small. If one cause is missed, the screen shows an old list until the next change. It must not be done inside the rules: the reach cache is on purpose kept through the end-of-turn steps, and changing that would change games.
- **Proof:** A test that plays a mix of orders and compares the reused list with a fresh one after each. No game result is involved.
- **Size:** medium; needs a decision: no; overlaps: Already a leftover of speed pass 2 in docs/IDEAS.md:42 ('Contacts on the screen'), then about 12 ms and now 4-7. Also in the worker/click area.

**Looked at, not worth listing:**

- Correction to the lead's finding 15 (reach costing about 59 ms more in slow turns): packages/sim/src/diplomacy/reach.ts:58-168 — Most of it is first use. In the turn-400 recording, turn 402 alone took 107 ms in computeReach; the other nine New Year turns average about 7 ms (worked out: (168-107)/9). So there is no 59 ms to win on each New Year.
- nearOf (reach.ts:58-80), the table of each town's neighbours, up to 1,516 x 1,516 distances — Paid once per world in the worker: 55-72 ms when a new game starts (via startingDiplomacy) and 13-14 ms at 'Continue from the title', measured in the lead's recordings. Dividing the map into bands of rows could cut it, but the opening takes 1.3-2 s in all, so it belongs to the opening area.
- attitude, strength and valueDeal (packages/sim/src/diplomacy/attitude.ts:92-136; packages/ai/src/diplomacyAi.ts:91 and turn.ts:195 value the same deal twice) — 5-7 ms a turn in all (measured); remembering each realm's strength might save 3-4 ms (guessed), below the 5 ms line.
- withRelation copies all 658-893 relations for each change (relations.ts:67-81) — 2.2-2.5 ms a turn at turn 150 (measured), less later.
- yearlyFaith and yearlyStanding — 2.0 and 1.7 ms, on New Year turns only (measured at turns 401-420).
- yearlyRulings and pilgrimRoutes — Too small to stand out in the turn recordings. pilgrimRoutes is 1.8 ms when the Religion window opens at turn 400.
- Holy wars (resolveSanctionedWars, longRoads, chooseTarget) — 0 or 1 such war in the three saves I counted; rare work.
- The 'monasteries' rite copies all towns once per own town (faith.ts:1283-1292, 1333-1335) — One such rite in the last 4 turns of the turn-400 save. Fix it together with refreshFaith by making one copy for the whole rite.
- turnlyDiplomacy, yearlyDiplomacy, fadeMemories, newRulerForgets — Small lists: 64-66 memories in late saves.
- clericWork worked out twice a turn (clericTasks.ts:57-99 and resolveAgents, agents.ts:814) — About 1 ms each; all of resolveAgents is 1.3-1.6 ms (measured).
- clearPosts copies all towns and armies (deals.ts:606-615) — 1-2 ms a turn (measured).
- turnlyFaith — 1.1-1.8 ms a turn (measured), and it contains one refreshFaith that must stay.
- advanceMonuments and monumentPrestige — advanceMonuments did not stand out; prestige is remembered and costs about 1.2 ms.
- itemValue for an overlordship offer walks all towns (deals.ts:396) — Rare offers; not separated in the recordings.
- Keeping the long-dead in a separate register — Would help saves, fingerprints and copies alike, but it changes the save format and needs the owner's decision. The first finding gets most of the End turn gain without it.

**Earlier work:** Yes, the earlier passes hold: the newer faith, wonder and agent rules use the remembered lookups (settlementsOf, armiesOf, agentsOf, alliances, buildingEffects, stableIds), and in-place agent moves still work. What the newer code goes round is the other half of speed pass 3, telling the lookups which entry changed. In the files I read, replacedOne, sameKeysAs or replacedInPlace are used only for economy and army orders, agent moves and tasks, governor appointments and one place in turn.ts (447). Whole registers are copied without a word at: faith.ts:53, 65, 348, 500, 511, 1271, 1285; rulings.ts:292, 873; religion.ts:199; clericTasks.ts:82, 110; agents.ts:590-591, 626, 647, 684-735, 806; holyWar.ts:273, 300, 353, 687, 825, 893; deals.ts:499-512, 547, 565, 607-611; relations.ts:74-80; monuments.ts:439; tech.ts:237. After each such copy, the lookups asked next check or rebuild from all 1,516 towns or from everyone who ever lived. Two newer spots also skip simple remembering: worshipLevel searches the building list on every call, and religion.ts:148 uses sortedIds where stableIds would do. Migration and walking agents were not part of the files I was given, so I make no claim about them beyond the agent orders.

## 2 armies and routes

Nearly all route-search time goes on routes that do not exist. In the saved games, 88% (turn 150) and 98% (turn 400) of the squares looked at, for each army's first try of the turn, belong to searches that find nothing. Both kinds of failure can be proven in advance with a small exact check. The rest of the area is mostly in good order, except a few lookups rebuilt after every order, sight (never timed with the default 'historical starting maps' on), and the line drawn under the pointer for armies and agents, which queues whole-map searches.

### R16. Armies search the whole country for roads that do not exist

- **You would notice:** End turn in a late game gets clearly shorter: about a fifth of the whole wait at turn 150.
- **Where:** packages/sim/src/military/path.ts:134 (findPath); packages/sim/src/military/path.ts:287 (searchFrom); packages/sim/src/military/path.ts:467 (regionRouteOpen); packages/sim/src/military/path.ts:88 (DeadEnds); packages/ai/src/militaryAi.ts:605-617 (actOnce in planMilitary)
- **Why:** When no way to the target exists, the search must look at every square the army can reach, or give up after 40,000 squares, before it says no. The existing pre-check (regionRouteOpen) only knows which towns are neighbours, not whether open land joins them, so it lets these through.

Squares looked at for each computer army's first try, counted in the saves with today's dead-end memory imitated:
- Turn 150: about 596,000, of which 68,000 for routes found. 440,000 come from only 11 searches by 5 armies of one realm that run into the 40,000 limit; that memory never keeps this kind.
- Turn 400: about 318,500, of which 6,400 for routes found. About 300,000 come from targets walled in on their own side (all squares beside them blocked).

Two exact quick checks before the search:
(a) A fixed table of 'pieces' of walkable land (2,557 pieces: joined land inside one region, land bridges counted as open) and which pieces touch. Walk it through the regions the realm may enter. If the target's piece is not reached, no route exists.
(b) A small flood from the target's side, stopped after a few hundred squares. If it closes before touching the army, no route exists.
Both are sound because whether a square can be entered depends only on that square, so the way in and the way out are the same.

In the counts, check (a) proves all 11 limit cases and 88% of all squares at turn 150. Check (b) proves 94% at turn 400. Keep regionRouteOpen's own 'no' answers exactly as they are.
- **Costs today:** findPath 228 ms of 711 at turn 150 (175-363 per turn) and 116 ms of 606 at turn 400 (73-226): measured, headless recordings. In the page 240-258 and 76-229 ms (measured). Share that fails: 88% and 98% of squares (counted on the two saves, first try of each army only). (Every turn. The same stuck armies ask again each turn. 106 failed searches at turn 150 and 115 at turn 400 before the dead-end memory helps.)
- **Gain:** 120-200 ms per end of turn at turn 150, 50-110 ms at turn 400; early turns unknown (findPath is only 35 ms there) (worked out, confidence high)
- **Danger:** small. The answer 'no route' stays the same and nothing else reads the search's size. The risk is a wrong 'no', so the small map must always allow at least as much as the real one: bridges open, the target's own piece always enterable, the army's own piece entered freely.
- **Proof:** In check mode run the full search as well and require 'no route', as the dead-end memory does today. Also the reference search in tests/sim/pathReference.ts on random pairs, and the 150-turn fingerprints for world seeds 1 and 2 and the regional game.
- **Size:** small; needs a decision: no; overlaps: Lead finding 8 (route searches); replaces the leftover idea 'one flood from each army'. Makes the tighter search loop and any helper-core idea worth much less.

### R17. The line under the pointer queues whole-map route searches

- **You would notice:** With an agent (or an army with room to roam) selected, moving the pointer over sea or far land makes the line lag, and the next click waits behind it.
- **Where:** packages/app/src/App.tsx:2310-2327 (hoverRef, agent branch); packages/app/src/App.tsx:2358-2377 (hoverRef, army branch); packages/app/src/workerCourt.ts:437 (planAgentRoute); packages/app/src/worker.ts:1414 (planRoute); packages/app/src/workerFleets.ts:368 (boardPlan)
- **Why:** Every new square under the pointer sends one exact search to the worker, which answers strictly in order. Fleets got a 'one at a time' guard on 26 December (seaBusy, App.tsx:2331); armies and agents did not.

Agents ignore borders, so with the pointer over sea the search looks at the whole land mass before saying no: 140,267 squares counted from the Song army's square. Dead ends are not remembered for agents (path.ts:393 needs `rivers`). A town 160 squares away takes 28,818 squares, one 300 away 96,213. For armies the area is smaller: the middle realm 1,649 squares, the largest 62,919.

Do instead: the same guard as fleets, and answer 'no route' at once when the two squares are on different land (sameLandMass already exists and is already built for the computer realms). An own-fleet or agent target needs no more than that.
- **Costs today:** Agent over sea: about 45-55 ms per square crossed, about 10 ms at 160 squares and 35 ms at 300 squares (worked out: counted squares × 0.35 µs, from findPath's time divided by squares counted at turn 150). Not in the time budget: hovering was never timed. (Once for every map square the pointer enters while an agent or own army is selected; none is skipped.)
- **Gain:** 0.1-1 s of queued work saved in a sweep of 10-20 squares; nothing for short routes (worked out, confidence high)
- **Danger:** none. Only the preview is asked less often; the order itself still asks for its own route, and different land masses can never have one.
- **Proof:** The browser test for route previews; a unit test that the early 'no' equals the full search for sea squares and islands.
- **Size:** small; needs a decision: no; overlaps: Same early 'no' as the first finding. The lead could time a pointer sweep over sea with an agent selected.

### R18. Every realm looks at the same squares again and again to learn the map

- **You would notice:** End turn a little shorter in every game started with 'historical starting maps', which is ticked by default.
- **Where:** packages/sim/src/knowledge.ts:448 (learnFromSight); packages/sim/src/knowledge.ts:429 (eachInDisc); packages/sim/src/knowledge.ts:276-306 (Growing); packages/sim/src/turn.ts:1088 (resolveTurn)
- **Why:** At the end of each turn every realm goes through every square within sight of all its towns (317 squares each), armies (197), fleets (317), agents (113, spies 441), and those of every realm that shares maps with it, only to set a flag for the region or the 2-degree sea square. Counted: 1,568,132 squares at turn 150 and 1,579,864 at turn 400, though almost nothing new is learnt.

Towns never move, so the few regions and sea squares each town sees can be worked out once per world (some 5-20 entries instead of 317 squares). For armies, fleets and agents, work out each one's short list once per turn and use it for all realms that share it. The outcome is a union of flags, so order does not matter.

Important for the lead: the late saves used for the budget have no starting maps, so this cost, and those of knownRealms and knowsSettlement, are not in the time budget.
- **Costs today:** About 25-45 ms a turn: guessed (counted squares × 15-30 ns each); 0 in the lead's test games. Please time it with `npm run bench -- --historical-maps`. (Once per end of turn, only in games with starting maps (the default since phase 17c-3).)
- **Gain:** 20-40 ms per end of turn in such games (guessed, confidence medium)
- **Danger:** none. The same regions and squares are marked; marking is a union, so neither order nor repetition matters.
- **Proof:** Fingerprints of a 150-turn world game with --historical-maps before and after, plus tests/sim/knowledge.test.ts.
- **Size:** small; needs a decision: no; overlaps: None known.

### R19. Stranded bands search 40 rings of land every turn although nothing has changed

- **You would notice:** End turn shorter late in a long game.
- **Where:** packages/sim/src/military/trespass.ts:18 (nearestOpenTile); packages/sim/src/military/trespass.ts:55 (evictTrespassers)
- **Why:** The lead found the cost; this is the reason and an exact cure. At turn 400 all 27 stranded armies are independent bands standing in a realm's land (an independent band may never 'enter' a realm's land by rule). Each searches about 3,900 squares in a Set and finds nothing: 104,669 squares in all. At turn 150 there are only 2.

Which regions lie within 40 rings of a square never changes (only land bridges matter: treat them as open). Remember that list per square (about 38 regions each, counted). If none of those regions is open to the army's owner, the answer is 'none' without searching. In both saves this settles every stranded army (29 of 29).
- **Costs today:** evictTrespassers 45 ms a turn at turn 400, of which nearestOpenTile 37.5 (measured); 2.5 ms at turn 150 (Every turn, for every stranded army; grows with the number of independent bands (12 at turn 150, 51 at turn 400).)
- **Gain:** 35-44 ms per end of turn at turn 400; 2 ms at turn 150 (worked out, confidence high)
- **Danger:** none. The full search still runs whenever any region in reach is open, so moves and ties stay the same.
- **Proof:** Check mode: run the full search too and require 'none'. tests/sim/trespass.test.ts and the fingerprints of a 400-turn game.
- **Size:** small; needs a decision: no; overlaps: Lead finding 5.

### R20. Two lookups are rebuilt from scratch after every small change

- **You would notice:** End turn slightly shorter at all stages.
- **Where:** packages/sim/src/indexes.ts:342 (merchantTiles); packages/ai/src/courtAi.ts:356 (destination); packages/sim/src/indexes.ts:369 (postsOf); packages/sim/src/characters/posts.ts:111 (postOf); packages/ai/src/courtAi.ts:120 and 141 (planCourt)
- **Why:** merchantTiles: 'on which squares does a merchant stand' has no patch, so each merchant's step throws it away and the next merchant's question goes through all 1,202 agents again (up to three passes in rememberedIndex). Keep a count per square and move one entry.

postsOf: 'where does this person serve' is one table over all armies and all 1,516 towns, rebuilt whenever either record is a new object, so after every appointment of a general or governor, although 241 generals and 598 governors stay put. Split it into 'army led' and 'town governed', each remembered with rememberedIndex by its general or governor; the answer stays 'first army led, else first town governed'.
- **Costs today:** merchantTiles 15.7 / 12.9 / 4.8 ms a turn and postsOf 12.9 / 5.6 / 7.2 ms (turns 150 / 400 / 1-60), measured (merchantTiles once per idle merchant (300 merchants at turn 150); postsOf after every appointment and in assassination checks.)
- **Gain:** 15-25 ms at turn 150, 12-16 ms at turn 400, 7-10 ms early (worked out, confidence high)
- **Danger:** small. If one person leads two armies or governs two towns the first in id order must still win, and two merchants on one square must be counted, not just marked.
- **Proof:** The test suite's check mode already compares each remembered lookup with a fresh one; fingerprints.
- **Size:** small; needs a decision: no; overlaps: Same family as lead finding 6 (charactersOf).

### R21. A tighter route search

- **You would notice:** A bit off each end of turn; far army and agent previews two to three times quicker.
- **Where:** packages/sim/src/military/path.ts:345-384 (searchFrom, main loop); packages/sim/src/military/path.ts:177-205 (h, closed_, blocked); packages/sim/src/military/movement.ts:252 (stepCoster); packages/sim/src/military/movement.ts:108 (crossesRiver)
- **Why:** For each of the 8 neighbours the loop divides and wraps columns several times, asks region, army Map and town table, and works out terrain, width, snow, road and river afresh: 1.8 million neighbour looks for the failed searches alone at turn 150. The basic step cost (before roads) is the same for every search of a turn, and which steps cross a river changes only when a river moves.

Keep, per map: one byte per square saying which of the 8 steps are walkable and one saying which cross a river. Keep, per turn: three small cost tables filled as squares are first asked for. Keep armies as one byte per square, and hold (priority, square) in one number in the waiting list (priority × 2^20 + square; the map has 737,280 squares, so it fits exactly) so ties stay the same. WebAssembly would do the same work with more risk; not needed.
- **Costs today:** After the first finding is done, roughly 70,000-150,000 squares a turn remain at turn 150, about 25-55 ms (worked out at 0.35 µs a square). Without it, the whole 228 / 116 ms. (Every computer army and agent each turn; every pointer move with an army or agent selected.)
- **Gain:** 15-35 ms at turn 150 and 3-15 ms at turn 400 after the first finding; about half of findPath without it (guessed, confidence medium)
- **Danger:** small. Any slip in cost rounding (width, then snow, then at least 1, then roads, then river) or in ties would change routes and so the game.
- **Proof:** tests/sim/pathReference.ts compared on several hundred random searches in all seasons and years with bridges and moving rivers; fingerprints.
- **Size:** medium; needs a decision: no; overlaps: Smaller gain once impossible searches are gone; do that first.

### R22. Each march copies the list of all armies, and the computer's orders are form-checked

- **You would notice:** End turn slightly shorter in late games.
- **Where:** packages/sim/src/military/armyCommands.ts:453 (applyArmyCommand, MoveArmy); packages/sim/src/military/armyCommands.ts:352 (moveArmy); packages/sim/src/indexes.ts:182 (moveId); packages/sim/src/military/movement.ts:396 (hostileZocLazy); packages/ai/src/militaryAi.ts:307 (issue in planMilitary); packages/sim/src/turn.ts:127 (CommandSchema.safeParse)
- **Why:** One march makes two copies of all 440-518 armies, copies the whole 'armies by square' table to move one entry, and builds a set of every hostile army's square only to ask about the few squares on its way.

The agents' planner already works on one private copy per realm; the military planner starts a new batch for every order. Give it one private copy per realm for marches (battles keep copying), and let the zone test look squares up in the armies-by-square table instead of building a set.

The computer's own orders, made by our own code, also go through the full Zod shape check, including every square of each path. Skip it for computer realms and keep it on in check mode.

If armies are edited in place, the dead-end memory in path.ts must be cleared too, because it recognises a state by its records.
- **Costs today:** moveArmy 28 / 25 ms, armiesByTile 17 / 15, hostileZocLazy 8.4 / 7.3 (measured, turns 150 / 400, partly inside one another). Shape check at most 6-9 ms (worked out: applyCommandsStep minus its named parts). (Every march of every computer realm; the shape check about 990 orders a turn at turn 150 and 550 at turn 400.)
- **Gain:** 15-30 ms at turn 150, 12-25 ms at turn 400 (guessed, confidence medium)
- **Danger:** small. Records edited in place are where stale lookups come from; battles compare with the armies before the fight, so they must still copy.
- **Proof:** Check mode over 150 turns, replaying the order log gives the same fingerprint, tests/sim/speedPass*.test.ts.
- **Size:** medium; needs a decision: no; overlaps: Any wider change to how orders are applied.

### R23. Sea routes still use slow lists, and hopeless voyages are searched to the limit

- **You would notice:** Slightly shorter end turn late in the game; the line for very long voyages follows the pointer sooner.
- **Where:** packages/sim/src/military/fleets.ts:185 (findSeaPath); packages/ai/src/fleetAi.ts:76 and 109 (decideFleets)
- **Why:** Land routes got flat number arrays in pass 1; sea routes still fill a Map, a second Map and a Set for every search. At turn 150, 4 of 17 computer fleets search to the 10,000-square limit and find nothing (40,004 of 49,865 squares); at turn 400, 5 of 18 (50,005 of 59,157). Those fleets ask again every turn.

Use the same stamped arrays as the land search. Also move the 'same body of water' check from the player's side (workerFleets.ts:119 watersOf) into the search; it answers only part of the hopeless ones (I did not count how many).

The player's search has no limit. From the Song harbour: Malacca 1,917 squares, Ceylon 13,532, Zanzibar 26,783.
- **Costs today:** findSeaPath 6.7 ms at turn 150, 11.5 ms at turn 400 (measured, up to 18-20) (Once or twice per warring computer fleet per turn; once per pointer move with a fleet selected (one at a time).)
- **Gain:** 4-9 ms per end of turn; far voyage lines two to four times quicker (guessed, confidence medium)
- **Danger:** none. Same order of squares and ties if (priority, square) order is kept.
- **Proof:** tests/sim/seaPathReference.ts on random voyages, plus fingerprints.
- **Size:** small; needs a decision: no; overlaps: Can share the tighter search's arrays.

### R24. Sieges and harbours at the end of the turn do needless work

- **You would notice:** Nothing by itself; a few thousandths of a second off each end turn.
- **Where:** packages/sim/src/military/combat.ts:1303 (resolveSieges); packages/sim/src/military/fleets.ts:660 (fleetUpkeep, blockade loop)
- **Why:** resolveSieges copies the record of all 1,516 towns at least once for each siege (20 sieges at turn 150, 27 at turn 400); one copy for the whole step is enough.

The blockade loop asks, for each of 512 harbours and every fleet (84), first 'are they at war?' (a search through the war list) and only then 'is it within 2 squares?'. Ask the distance first, and list the fleets once instead of once per harbour. Both questions are pure, so the answer is the same.
- **Costs today:** resolveSieges 5.1 / 4.4 ms and fleetUpkeep 5.7 / 4.0 ms at turns 150 / 400 (measured) (Once per end of turn; grows with sieges and fleets.)
- **Gain:** 5-9 ms per end of turn (worked out, confidence medium)
- **Danger:** none. Same values in the same order; later sieges must still see what earlier ones changed (a surrender).
- **Proof:** Fingerprints; tests/sim/starveSiege.test.ts and military/fleets.test.ts.
- **Size:** small; needs a decision: no; overlaps: None.

**Looked at, not worth listing:**

- How the counts were made — Six short in-memory counting programs (a few seconds each) read the late-150 and late-400 saves with the game's own functions. No turn was played, nothing timed, nothing in the project changed. They cover each army's first try from the saved state, not the whole turn.
- Armies that already marched search again although they cannot take a step (68 of 161 found routes at turn 150 and 56 of 104 at turn 400 belong to armies with less than 200 movement left) — The new route replaces the old standing order, so skipping it would change games. Found routes are cheap (68,000 squares at turn 150, 6,400 at turn 400), so it is not worth a decision.
- One search per army to all three targets, or one flood per target for many armies — The weighted search picks different routes when started from the other end or with several goals. The second target is only tried after a failure, which the first finding removes.
- Remembering agents' routes within a turn (old leftover) — Spies, diplomats and assassins: 166 requests, 49 different, only 3,303 squares in all at turn 150 and 27,073 at turn 400. Under 2 ms at turn 150.
- WebAssembly, or a helper core for route searches — Once impossible searches are gone, only some tens of ms remain; not worth the extra build and risk.
- Remembering routes across turns — Snow levels change every turn and most armies move, so almost nothing repeats exactly. The armies that do repeat are the stuck ones, covered by the first finding.
- Tighter distance estimate for the player's exact route (it allows for the best road and the narrowest row of the whole map, so it looks at far too many squares) — It could choose another of several equally good routes, so it would need a decision. The early 'no' and the one-at-a-time guard give most of what is felt.
- Sight worked out twice after each order (updateIntel in fog.ts:91, then seenBy in workerVis.ts:11 for the state it returns) — visibleTiles is 1.4-2 ms per march order for both (recorded, turn 400); remembering it would save under 1 ms.
- boardPlan and planRoute take 38-70 ms of a march's wait in the recordings — The route search itself is only 1-3 ms there, so the questions are waiting for something else, most likely the page's map drawing or earlier questions. Worth a look by whoever has the page side.
- Battle resolver and previews (11-13 ms a turn) — Already capped; rebuilding small lists each round could save perhaps 3-5 ms, with a risk to the order of dice.
- Relief check in battles (all 1,516 towns looked through twice per attack, combat.ts:839 and 967) — applyCombatCommand is 15-24 ms a turn in all, with this a small part; under 2 ms by my reading.
- refreshMonuments on every captured town (combat.ts:592) — New with the wonders: 5.0 ms a turn at turn 150 including its end-of-turn runs. Splitting out the captures would save under 3 ms; belongs with the wonders area.
- knownRealms remembered per state object, so forgotten after every order (knowledge.ts:215) — Its only caller, computeReach (reach.ts:138), is itself remembered per towns record, so it rarely repeats. Cost unknown until a game with starting maps is timed.
- overlordOf and vassalsOf go through every pair of realms (893 at turn 150) — Called a few times per war declaration or window, not in the turn's hot path.
- regionRouteOpen (5.4 ms at turn 150, 7.3 at turn 400) — Real, but it should be done with the first finding: remember per realm which regions can be reached from which, keeping its answers the same.

**Earlier work:** The earlier passes hold: flat-array search, remembered dead ends, army moves asking the tile table, and allies worked out once are all in use. Gaps:
(1) The dead-end memory (path.ts:88-125, 226-283) belongs to one state object, so every order wipes it. It never records searches that run out of their 40,000-square allowance, which are 74% of the squares searched at turn 150.
(2) merchantTiles (indexes.ts:342) was given no patch in pass 3, so it is rebuilt after every merchant's step. postsOf (indexes.ts:369) does not use the patched lookups either.
(3) Independent bands and closed borders send evictTrespassers searching for nothing every turn (lead finding 5).
(4) The 'one route at a time' guard of 26 December was given to fleets only, not to armies or agents.
(5) Starting maps: every late-game timing was taken in games without them (the saves hold no 'knowledge' record), though both new-game screens turn them on by default (Dialogs.tsx:246, FrontDoor.tsx:191). learnFromSight, knownRealms and knowsSettlement are therefore missing from the time budget.
(6) The old leftover 'agent routes cache' is now worth almost nothing: 166 follower requests, 49 different, only 3,303 squares in all at turn 150.

## 3 computer realms

Planning by the computer realms takes about 65% of the rules' time at turn 150 and 55% at turn 400 (recorded). Almost all of it is four things: the armies' route search (228 / 116 ms), copying whole lists of towns, armies, agents or people for every single order, remembered tables made again after each small change, and battles that are really needed. The deciding itself (budgets, rankings, religion, rulings, wonders) is cheap, and realms with nothing to decide already stop early, so the gains are in the searches and in the book-keeping around each order.

### R25. The armies' route search asks the same question about each map square up to eight times

- **You would notice:** A shorter wait after End turn, most in the years with many wars. Every army still walks exactly the same way.
- **Where:** packages/sim/src/military/path.ts:368-383 (searchFrom, inner loop); packages/sim/src/military/path.ts:194-217 (closed_, blocked); packages/sim/src/military/path.ts:298-347 (push, pop); packages/sim/src/military/movement.ts:249-269 (stepCoster); called from packages/ai/src/militaryAi.ts:607 and packages/ai/src/courtAi.ts:306
- **Why:** For every square it expands, the search tests all eight neighbours, so each square is tested up to eight times: whose land it is, a lookup in a Map for an army there, a town there, then the full step cost. None of these answers change during one search. Do this instead, with the same order of expansion and the same ties. (a) The first time a square is blocked or is water or peak, stamp it as finished, so later neighbours skip it at the first test; this is safe because `blocked` and the impassable answer depend only on the square entered, and the goal is never blocked. (b) A square already opened has passed the blocked test: do not ask again. (c) If an opened square's known cost is not above the present one plus 1, no step can improve it (every step costs at least 1): skip the cost sum. (d) Mark army squares in a byte table (440-518 armies) instead of a Map lookup per neighbour. (e) Keep heap entries as one number, priority x 2^20 + square, instead of two arrays with a two-part comparison, provided the map has fewer than 2^20 squares (check that first).
- **Costs today:** Recorded: findPath 228 ms of 711 per turn at turns 151-174 and 116 of 606 at turns 401-420 (Node); 240-258 and 76-229 in the page. In today's profile of a 150-turn game, about 36% of findPath is the helpers blocked / estimate / heap, about 30% step costs, 22% the loop. (Every computer army that marches, usually twice a turn, plus up to about 10,000 squares per agent journey.)
- **Gain:** 55-110 ms per turn at turn 150, 25-50 ms at turn 400 (25-45% of the search) (worked out, confidence high)
- **Danger:** small. The order of expansion must stay identical. (a)-(d) skip only tests whose answer is already known; (e) keeps the same (priority, square) order. The dead-end list is filled from expanded squares only, so extra stamps do not touch it.
- **Proof:** The existing comparison of 300 random searches with tests/sim/pathReference.ts, the same `expanded` count for each, then the recorded fingerprints in docs/speed4/hashes for all three games.
- **Size:** small; needs a decision: no; overlaps: Any route-search or map-movement helper. Lead note 8.

### R26. Every marching army works out its whole way twice a turn, and throws last turn's way aside

- **You would notice:** A clearly shorter wait after End turn in war years. Computer armies would sometimes take a slightly different way or keep to a target a little longer, so games would no longer play out exactly as today.
- **Where:** packages/ai/src/militaryAi.ts:639-648 (planMilitary, action loop); packages/ai/src/militaryAi.ts:603-635 (actOnce, search and MoveArmy); packages/sim/src/military/armyCommands.ts:307-309, 367-373 (moveArmy); packages/sim/src/turn.ts:918-931 (standing marches); data/balance.json ai.armyActionsPerTurn [1,2,3,3]
- **Why:** On Normal an army may act twice. A long march usually stops because the next step costs more than is left, with a little movement over. The army then acts again: it ranks the targets again, searches the complete way again and gives a second MoveArmy that usually cannot move it at all; its only effect is to replace the plan the first order left. At the end of the turn the army walks that plan, and next turn it searches from scratch. The second search cannot simply be dropped without changing games: the computer's search is approximate (ai.pathHeuristicPct 150), so a search from half-way is not always the tail of the first. With the owner's consent: (A) do not search again when the first march stopped for lack of movement; keep its plan. (B) Also keep to the plan next turn while the best target is the same and the plan's squares are still open.
- **Costs today:** Recorded: the armies' searches are most of findPath (83% in the 150-turn profile), so about 190 ms at turn 150 and 95 ms at turn 400. In the saves 90 (turn 150) and 61 (turn 400) armies stand with an unfinished march; half of those ways are longer than 24 / 20 squares, the longest 200. The number of second searches was not counted. (Twice a turn for each marching army; most turns.)
- **Gain:** A: 60-100 ms at turn 150, 30-50 at turn 400. A and B: 100-150 and 50-75 ms. (guessed, confidence medium)
- **Danger:** real. It changes the plans armies carry and so the course of every game (no effect on the save format). Two players online would need the same version.
- **Proof:** Not the same fingerprint by design. First count searches, second searches and expansions in one turn-150 turn. Then compare many games: wars, captures, realms left, and the balance suite.
- **Size:** small; needs a decision: yes; overlaps: Shares its gain with the finding above: done together the total is less than the sum. IDEAS.md 'war planning' leftover is a different idea (one flood per army).

### R27. Every order copies a whole list of the world's towns, armies, agents or people

- **You would notice:** A shorter wait after End turn and less memory churn (small hitches while the browser clears up).
- **Where:** packages/ai/src/militaryAi.ts:309-316, packages/ai/src/courtAi.ts:89-96 (issue, a new batch for every order); packages/ai/src/courtAi.ts:180 (planAgents, a new batch per realm); packages/ai/src/playTurn.ts:57-86; packages/sim/src/commands.ts:411-437 (withChanges); packages/sim/src/agents/agents.ts:587-601, 647 (applyAgentCommand); packages/sim/src/characters/posts.ts:259-280 (applyPostCommand), :421-424 (afterBattle setCharacter); packages/sim/src/military/armyCommands.ts:377, 449-482, 492-496; packages/sim/src/military/combat.ts:989-1054, 1160-1201, 1215, 1271-1305, 586-587; packages/sim/src/diplomacy/deals.ts:606-615 (clearPosts)
- **Why:** Pass 1 gave a turn one working copy, but only tax, building and recruiting orders use it. Each governor, siege, battle, new army or agent training makes a fresh copy of all 1,516 towns that is not the batch's own, so the next realm's first economy order copies towns and realms again. A march copies all 440-518 armies twice. Each of the 98 realms with agents copies all 1,202 agents at least once, and again after every cleric task or agent action. A battle that changes one general copies up to 16,911 people. Instead: hand the turn's own batch to the planners and let every order that replaces one entry write into the batch's copy through one helper (`replacedInPlace` already keeps the lookups right). Do it in steps: agents first (the mechanism is there, one batch for the whole turn), then towns and realms, then armies, then people. Where a copy must stay, use `replacedOne` so the lookups carry over.
- **Costs today:** Recorded: applying the realms' orders 128 ms per turn at turn 150, 93 at turn 400. In the 150-turn profile the functions that copy spend 10.1 of 80.0 s in themselves (12.6%): agents 2.4, economy 1.8, battles 1.5, marches and new armies 1.7, people after battles 1.2, governors 0.7, others 0.9. (550-990 orders a turn.)
- **Gain:** 40-70 ms per turn at turn 150, 30-50 ms at turn 400 (worked out, confidence high)
- **Danger:** real. Editing in place breaks anything that still looks at the old list. Known spots: applyCommandsStep keeps `before = s.armies` for afterBattle (turn.ts:243); the search's dead ends are kept by state object and check that the armies and towns records are other objects (path.ts:101-115), so they must be dropped by hand; the diplomatic reach cache (reach.ts:43, 'keep') must be dropped at exactly the moments a fresh copy drops it today. The agents-only step has none of these and is small and safe.
- **Proof:** Verify mode (every remembered answer worked out again) over 150 turns, then the recorded fingerprints; do each step by itself.
- **Size:** medium; needs a decision: no; overlaps: Lead notes 6 and 7 (charactersOf is made again because people are copied). Helpers on battles, agents and people may name single copies.

### R28. Tables for the agents and the court are made again after every single move

- **You would notice:** A shorter wait after End turn, most in the middle of a long game when there are 1,200 agents.
- **Where:** packages/sim/src/indexes.ts:342-360 (merchantTiles), asked at packages/ai/src/courtAi.ts:356; packages/sim/src/indexes.ts:369-402 (postsOf), asked at courtAi.ts:120, 141, packages/sim/src/agents/agents.ts:401, packages/ai/src/faithAi.ts:149; packages/sim/src/agents/clerics.ts:23-33 (worshipLevel), asked at courtAi.ts:372; packages/ai/src/courtAi.ts:260-261 (spies look at every agent in the world); packages/ai/src/courtAi.ts:352-359
- **Why:** (1) A merchant without a place asks 'which squares have a merchant?'. The answer depends on all agents and is rebuilt from all 1,202 whenever one merchant has moved: 300 merchants, up to 300 rebuilds. Keep who stands where per square and move one entry (`moveId` exists). (2) 'Who serves where' is rebuilt from all towns and armies whenever either list is a new object, so after every governor named and for every realm with an assassin. Two lookups that can be patched (governor to town, general to armies) give the same answer: first army in id order, else first town. (3) worshipLevel looks through all 228 building chains to find a faith's temple, for each own town of each cleric that looks for work; one table per world answers it. (4) 222 spies each test all 1,202 agents for a neighbour, about 267,000 tests a turn; an agents-by-square lookup leaves nine squares each.
- **Costs today:** Recorded per turn at turn 150 / 400: merchantTiles 15.7 / 12.9 ms, postsOf 12.9 / 5.6, worshipLevel 4.5 / not listed (under 2). Of planAgents 78 / 60 and planCourt 31 / 34 ms. The spies' walk is worked out at 2-4 ms at turn 150. (Every turn, for every realm with agents (98 at turn 150, 61 at turn 400).)
- **Gain:** 25-33 ms per turn at turn 150, 13-18 ms at turn 400 (worked out, confidence high)
- **Danger:** small. The new lookups must follow the caching rules of ARCHITECTURE section 28. Several merchants can stand on one square, so the table must hold ids or counts, not just yes or no. No random draws are involved.
- **Proof:** Verify mode over 150 turns, then the recorded fingerprints.
- **Size:** small; needs a decision: no; overlaps: Lead note 7 (charactersOf, about a third of planCourt) is not counted here. The agents helper may report the merchants too.

### R29. Whether a person may gain a trait is looked up with a freshly written label each time

- **You would notice:** A shorter wait after End turn, most at New Year, when the slow turns are.
- **Where:** packages/sim/src/characters/traits.ts:102-112 (allowedFor); packages/sim/src/characters/traits.ts:173-174 (runTriggers); called from yearlyLife and resolveTurn, and from packages/sim/src/characters/posts.ts (afterBattle) during the armies' plans
- **Why:** For every person and every trait the code glues 'trait|realm' into a new text and looks it up in one big table. The answer depends only on the realm. Remember one ready list per occasion and realm (trait, its triggers, allowed or not) and walk that: no texts, one lookup per person. It must be the same traits in the same order, so the random draws are the same.
- **Costs today:** Recorded: 23.6 ms per turn on average at turn 150 (about 50 in a New Year turn, turn 154), 18.8 at turn 400 (about 35 in turn 404). 5% of the whole 150-turn profile, the second dearest function by its own time. (Every turn a little (governors, battles), New Year turns much: 3,346 living people at turn 150.)
- **Gain:** 18-22 ms per turn on average at turn 150, 14-17 at turn 400; 30-45 ms in New Year turns (worked out, confidence high)
- **Danger:** none. The same answer for the same trait and realm, asked in the same order; the draws are not touched.
- **Proof:** A test that the ready list equals traitAllowed for all traits and realms, then the recorded fingerprints.
- **Size:** small; needs a decision: no; overlaps: 97% of it runs in the end-of-turn steps, so the people or end-of-turn helper probably reports it too.

### R30. Armies on a standing march: who stands where is made again for each army

- **You would notice:** A slightly shorter wait after End turn.
- **Where:** packages/sim/src/turn.ts:918-931 (resolveTurn, standing marches); packages/sim/src/military/armyCommands.ts:236-237 (moveArmy: hostileZocLazy, occupancyOf); packages/sim/src/indexes.ts:220-232, 258-280 (armiesByOwner, armiesByTile)
- **Why:** moveArmy hands back a list marked 'only this army changed', so the lookups could be carried over by moving one entry. But line 924 copies that list once more without the mark, and the next army has to build both lookups again from all 440-518 armies. Keep the handed-back list as it is inside the loop and make one private copy after the last march (the later steps edit it).
- **Costs today:** Worked out from recorded numbers: armiesByTile 16.6 ms and armiesByOwner 6.7 at turn 150 (15.1 and 5.7 at turn 400), of which 54% and 52% belong to this step in the 150-turn profile: about 12 and 11 ms, plus one extra copy of all armies per march. (Every turn, once for each army with a plan: 90 at turn 150, 61 at turn 400 in the saves.)
- **Gain:** 10-15 ms per turn (worked out, confidence high)
- **Danger:** small. The first list of the loop is a working copy edited earlier in the turn. Its lookup must be built fresh there, as happens today, and the private copy after the loop must not be skipped.
- **Proof:** Verify mode over 150 turns, then the recorded fingerprints.
- **Size:** small; needs a decision: no; overlaps: The end-of-turn helper. The computer's armies leave nearly all of these marches.

### R31. Fleets look at every town in the world and search the sea the old way

- **You would notice:** A slightly shorter wait after End turn; more in long games, where the sea is busier.
- **Where:** packages/ai/src/fleetAi.ts:97-107 (decideFleets, nearest enemy harbour); packages/ai/src/fleetAi.ts:48-55, 65-74 (all fleets, twice per fleet); packages/ai/src/fleetAi.ts:141-149 (shipToBuild); packages/sim/src/military/fleets.ts findSeaPath
- **Why:** To find an enemy harbour each fleet walks all 1,516 towns; only the enemies' towns matter, and the lookup by owner has them (keep the nearest, and among equals the smallest id, as today). shipToBuild walks all towns to find the realm's own first harbour: ask for its own towns, same order. The sea search still stores costs, parents and finished squares in Map and Set, which the land search gave up in pass 1; use the same kind of flat arrays with a stamp.
- **Costs today:** Recorded: decideFleets 13.4 ms per turn at turn 150 and 19.0 at turn 400, of which findSeaPath 6.7 and 11.5. shipToBuild about 3 ms (worked out: 0.5% of the 150-turn profile). (Every turn, for each of the 84 / 62 fleets (one search per fleet of a realm at war), and shipToBuild for each realm at war.)
- **Gain:** 9-13 ms per turn at turn 150, 12-17 ms at turn 400 (worked out, confidence medium)
- **Danger:** small. Ties between equally near harbours must still go to the smallest id, and the search must take squares in the same order.
- **Proof:** A comparison with the old sea search on random harbour pairs (as tests/sim/pathReference.ts does for land), then the recorded fingerprints.
- **Size:** small; needs a decision: no; overlaps: A fleets or sea helper, if there is one. findSeaPath also shows a human fleet's way.

### R32. One religious order or one captured town makes the effects of all faiths or all wonders be worked out again

- **You would notice:** A slightly shorter wait after End turn, and a quicker answer to the player's own religious choices.
- **Where:** packages/sim/src/religion/faith.ts:465-528 (refreshFaith), called at :1479 and packages/sim/src/religion/rulings.ts:972; packages/sim/src/monuments/monuments.ts:380-448 (monumentShares, refreshMonuments), called at packages/sim/src/military/combat.ts:582 (capture)
- **Why:** After each faith order all towns are copied, the order effects of every ruled town are summed, and all 1,516 towns are compared, although usually nothing or a few towns changed. After each capture all 150 monuments and their reach are worked out and all towns compared. Exact and simple: visit only towns that have, or are due, a bonus (remember which towns carry one), and copy only when something differs. When several faith orders of one realm follow directly on each other, only the last refresh counts, because each writes over the one before and nothing reads it in between. For a capture, only monuments of the old and new owner can change.
- **Costs today:** Recorded per turn at turn 150 / 400: refreshFaith 10.2 / 4.9 ms, refreshMonuments 5.0 / 3.2 ms (about 90% of both during the realms' orders in the 150-turn profile). (Each faith order and ruling, each captured town; the exact number per turn was not counted.)
- **Gain:** 9-12 ms per turn at turn 150, 5-6 ms at turn 400 (worked out, confidence medium)
- **Danger:** small. The refresh must not be put off past other realms' orders: today it uses who holds each town at the moment of the last faith order, and the end of the turn reads that value before the next refresh.
- **Proof:** In tests work it out both ways after every order and compare, then the recorded fingerprints.
- **Size:** small; needs a decision: no; overlaps: Religion and wonders helpers.

### R33. Work out the armies' first routes in advance on another processor core

- **You would notice:** A much shorter armies' part of End turn, if most routes worked out in advance can be used.
- **Where:** packages/ai/src/playTurn.ts:57-86 (realms one after another); packages/ai/src/militaryAi.ts:554-616 (ranking, then search); packages/sim/src/military/path.ts:134-419 (findPath)
- **Why:** Whole realms cannot be planned side by side with the same result, because of what an earlier realm's orders change. The shared dice (`state.rng`) move with every real battle and agent action, and decideDiplomacy (marriage roll, offers), planMonument (start roll), decideRulings and planMilitary (declaring war) all derive their rolls from them; agent actions and battles draw from them directly. Other inputs that change, planner by planner. decideEconomy: only the realm's own towns, coin, wars, armies (when going broke) and ships, so only if someone attacked it, bribed, sabotaged or made a deal with it. decideDiplomacy: also neighbours' towns, soldiers, treaties, reputation, marriages. decideFaith: its own towns, coin, standing, wars, court, preachers. decideRulings: also holy wars and movements. planCourt: its own people, towns and armies. decideFleets: all fleets, enemies' towns, wars. planAgents: every army and town beside an agent, all agents beside spies, all merchants' squares, coin, dice. planMilitary: all towns' owners and garrisons, all armies, wars and treaties, dice. The route search is the exception: it uses no dice, only start, goal, the season, whose land may be entered, road levels, and armies and towns standing in the way. So a second worker could search each army's likely first way from the present state while the player thinks. It would return the way and the list of regions the search looked at. The real plan takes it only if start and goal are the same and no army, owner, treaty or road changed in those regions; otherwise it searches as now.
- **Costs today:** Recorded: findPath 228 ms per turn at turn 150, 116 at turn 400; the first search of each army is roughly half of the armies' share. (Every turn with marching armies.)
- **Gain:** 40-90 ms at turn 150, 20-45 ms at turn 400, depending on how many ways are still valid (not known) (guessed, confidence low)
- **Danger:** real. A route wrongly taken as still valid would split games, online too. It needs a copy of the state (5-9 MB) in a second worker after each turn, and costs battery.
- **Proof:** A test mode that always searches as well and compares, over whole games; then the fingerprints.
- **Size:** large; needs a decision: no; overlaps: The lead's idea of preparing the computer's whole turn while the player thinks. That one gains far more with less new code, and makes this one unnecessary. Do the first finding before either.

**Looked at, not worth listing:**

- How the numbers were read — 'Recorded' is my mean over docs/speed4/budget/p-turns-150.json (24 turns, 711 ms) and p-turns-400.json (20 turns, 606 ms). 'Profile' is the lead's recording of a 150-turn game of 29 December, read for who calls whom; its shares are for all 150 turns, not only late ones. Counts are from the saves late-150 and late-400. I ran no turns.
- The shared work limit (400 units a realm) is used up by building options that cannot be built — economyAi.ts:193-204 spends one unit per building option, perhaps 30-45 a town (guessed from 41 general chains). At turn 400, 1,251 of 1,381 realm towns have an empty queue, so a realm with more than roughly a dozen towns has probably nothing left for offers, faith orders, governors, fleets and agents (1,095 towns have no governor). That is a question of play, not speed: giving the units back would change games and make turns slower. Worth telling the owner.
- Building options themselves (buildOptions / checkBuild) — 8 ms per turn recorded; a town's answer changes with people, coin and levels, so remembering it would save perhaps 3-4 ms.
- Realms with nothing to decide — They stop early already: no targets means no army plan beyond one look for foes, rulings run one turn in four, monuments only at peace with a surplus. No realm without towns is left in the saves.
- attitude() worked out for each neighbour (diplomacyAi.ts:137), also for allies, where the answer is not used — attitude is 6 ms per turn in all. Asking only when needed and summing each realm's soldiers once would save 2-4 ms with no danger; fold it into other work there.
- regionRouteOpen (path.ts:475), a walk through regions before each search — 5-7 ms per turn. One reachable set per realm, start region and treaties would save 3-5 ms; good to do together with the route search finding.
- Dead ends kept only until the next order (path.ts:99-126) — They could live on when only an army moved and its old square is not beside the area (blocking more squares never opens a way). How often that happens is not known: count searches that find nothing, separately for 'area exhausted' and 'limit of 40,000 reached', before deciding. The second kind is never remembered and may be the dearest kind.
- Test battles before an attack (winChance, 16 trial fights) — 11-13 ms per turn and really used: only for close calls (40-75%), and the draws come from the state's dice, so the results must stay.
- Ranking an army's targets, merging target lists, comparing strengths at the front, places named by ambitions — Together about 10-13 ms, spread over many small steps; ambitionTargets is asked twice (militaryAi.ts:390, 439) only when war is weighed. No single place saves 5 ms.
- Orders tried and refused: RecruitAgent asked town by town (courtAi.ts:204-207) — A refused order costs only its check. All checks of agent orders together are about 2.5 ms per turn (profile: 0.45%).
- Checking the shape of orders the computer itself wrote (CommandSchema.safeParse in applyCommandsStep) — 0.7% of a turn (about 4-5 ms). Skipping it for the computer's own orders would be exact only while Zod changes nothing in the order; under the limit by itself.
- People after battles and charactersOf in planCourt — Real (20-31 ms per turn) but already lead note 7. The cure on this side is listed under the shared working copy: mark which one or two people changed in afterBattle.
- Prepare the computer's whole turn while the player thinks — Lead's idea; I agree it is the largest gain. The player's orders come first in the turn, so the prepared turn is valid only if nothing at all was ordered since, town policies (planPolicies) included.

**Earlier work:** Mostly yes: the remembered id lists, neighbour lists, the flat-array land search, 'a turn is played once' and the dead ends still work as described. Newer or missed code goes round them in these places. (1) Agent training (27 Dec), agents/agents.ts:587-593 RecruitAgent, copies the towns and realms records without `replacedOne`, so the owner and coverage lookups are checked again town by town. (2) Cleric tasks (27 Dec), agents.ts:596-602 SetAgentTask, copies the whole agents record each time and does not hand the copy to the planner's batch, so the next move copies again. (3) Clerics (26 Dec), agents/clerics.ts:23-33 worshipLevel, walks all 228 building chains on every call. (4) Wonders, monuments/monuments.ts:420 refreshMonuments, works out all 150 monuments and walks every town at each captured town (military/combat.ts:582); monumentPrestige is made again for each new towns record. (5) Religion, religion/faith.ts:465 refreshFaith, copies and walks all 1,516 towns after every single faith order or ruling. (6) Never covered by pass 3: standing marches (turn.ts:918-931) lose the 'only one entry changed' note by copying once more; nearly all copies in military/combat.ts, posts.ts:259-280 and deals.ts clearPosts are plain copies; merchantTiles (indexes.ts:342) and postsOf (indexes.ts:369) have no patch and are rebuilt for one changed agent or town; the search's dead ends are stored per state object, so every accepted order forgets them; findSeaPath (fleets.ts) got the heap but still uses Map and Set.

## 4 worker answers

Apart from the adviser (your finding 1), every single worker answer is small, about 1 to 9 ms. The wait comes from three things: the page asks 10 to 11 questions one after another, and the open town or army window is near the end of that queue; the page then rebuilds map parts from answers that are usually the same as last time; and the save is packed on the same worker (about 165 ms at turn 150, 292-337 ms at turn 400). With the adviser fixed, I work out the worker's share of one order at about 25-40 ms late in the game, of which roughly 10-18 ms is the same thing worked out again.

### R34. The open town or army window waits behind ten other questions

- **You would notice:** After an order (tax, build, march) the open window would show the new numbers clearly sooner, and the battle preview after a march would open sooner.
- **Where:** packages/app/src/App.tsx:1240-1519 (townLooks, roads, tradeRoutes, stories, advisor, settlementDetail effects); packages/app/src/App.tsx:1880-1910 (send); packages/app/src/App.tsx:1946-2009 (armies, agents, fog, armyDetail); packages/app/src/App.tsx:2508 (outliner); packages/app/src/worker.ts:1963-1988 (command); packages/app/src/worker.ts:1570 (battlePreview)
- **Why:** The worker answers strictly one question after another. An order is answered first, and only then does the page ask 10-11 separate questions, with the open window behind the map, stories and adviser. Dropping a stale answer on the page does not stop the worker from working it out. Instead: let the answer to the order carry the details of the selected town, army, fleet or agent; put the rest in one combined question; let the worker skip questions about an outdated revision; ask for the battle preview before the refresh.
- **Costs today:** Measured (time budget records), tax order: turn 150 the window's answer came after 23-64 ms and was shown after 84-130 ms; turn 400 answered after 198-305 ms, shown after 275-485 ms, much of it the adviser. The answer itself takes only 5-11 ms. March: armyDetail answered after 32-56 ms (turn 150) and 136-174 ms (turn 400). Battle preview 41 ms alone, 161 and 380 ms right after a march. (Every order with a window open, and every battle preview that follows a march)
- **Gain:** Turn 150 tax: about 84-130 ms down to about 25-50 ms. Battle preview after a march: 161-380 ms down to about 60-150 ms (this second part is a guess). Turn 400: similar, but only once the adviser is also fixed. (worked out, confidence high)
- **Danger:** small. No rules are touched. The page must still accept answers in the right order, and a window must not show an older revision over a newer one.
- **Proof:** Same fingerprint after the same orders; compare the combined answer field by field with the separate answers for a list of orders at turns 5, 150 and 400; existing interface tests.
- **Size:** medium; needs a decision: no; overlaps: The time budget already notes that settlementDetail waits after the adviser. Overlaps the App.tsx helpers and the lead's finding 1.

### R35. The map is told everything again after every order though almost nothing changed

- **You would notice:** Less stutter on the map right after an order, and a little less heat.
- **Where:** packages/app/src/worker.ts:2090-2239 (fog, townLooks, tradeRoutes, roads); packages/render3d/src/mapView3d.ts:1763 (setMarkers); packages/render3d/src/mapView3d.ts:2122 (setFog); packages/render3d/src/mapView3d.ts:2243 (setRoads); packages/render3d/src/mapView3d.ts:2270 (setTradeTraffic); packages/app/src/App.tsx:1240-1339
- **Why:** Changing a tax rate changes neither sight nor roads, yet the fog of all 737,280 squares (1,440 x 512, worked out from the map limits), the town markers, the roads and the trade traffic are sent and rebuilt. setFog and setTradeTraffic have no 'unchanged' check. Town flashes also trigger townLooks and the markers a second time. Instead: the worker remembers the last answer it gave per seat and replies 'same as last time', and the page then skips that part. It must send in full again after a load, a new game, a change of seat or a rebuilt map.
- **Costs today:** Recorded in the time budget: setFog 13-20 ms, setMarkers 8-13 ms (plus 7-8 ms for the animals), roads and traffic 17-37 ms at turn 400. Worker work for these answers 2-7 ms (recorded per function). (After every order; after a turn most of it really has changed)
- **Gain:** 25-60 ms of page work per order that does not change sight, roads or towns; part of it lies inside the felt wait, the rest right after it (worked out, confidence medium)
- **Danger:** small. If a reset case is missed, the map keeps an old picture. Results of the game cannot change.
- **Proof:** Keep the old path in a test and compare the fog, looks, roads and routes the map holds after a list of orders, loads and seat changes; same screenshots before and after.
- **Size:** medium; needs a decision: no; overlaps: The helpers on the 3D map will probably name setFog, setMarkers and setRoads themselves; this is the worker side of the same thing.

### R36. Packing the save blocks the game worker

- **You would notice:** Clicking or ending the turn within the first moments of a new turn would no longer hang.
- **Where:** packages/app/src/worker.ts:2361-2383 (save); packages/app/src/worker.ts:451 (currentHash); packages/app/src/App.tsx:1839 (finishTurn); packages/app/src/App.tsx:1528-1546 (autosave)
- **Why:** The fingerprint, the text and the compression run in one piece on the worker that also answers the player. The check for offers waits behind it too. Reordering helps the first questions, but an order given during the packing still waits. The state is never edited, so the worker can hold it, start after about 250 ms, and do fingerprint, text and compression as separate steps with a pause between. Further: hand the bytes over to a second small worker for the compression, so only the text step stays (about 45 ms at turn 400, worked out).
- **Costs today:** Measured: 164-166 ms at turn 150 (fingerprint 64-67, compression 70-75); 292-337 ms at turn 400 (fingerprint 124-157, compression 118-132, encoding 21). (Once after every turn, and at every manual save)
- **Gain:** Longest block after a turn: from 165 to about 70 ms (turn 150) and from 292-337 to about 125-160 ms (turn 400) with steps alone; to about 45 ms at turn 400 if both compression and fingerprint move to a second worker (worked out, confidence high)
- **Danger:** small. Saves are precious here. The ledger and chronicle grow during play, so they must be captured at the same moment as the state, and closing the page earlier than the packing ends must not lose more than today.
- **Proof:** Unpacked save text identical to today's for the same state; same fingerprint; load an old long campaign and save it again; test closing the page right after a turn.
- **Size:** medium; needs a decision: no; overlaps: Extends the lead's findings 4, 8 and 9. Autosave cost is also listed in docs/IDEAS.md:43.

### R37. Which temple belongs to which faith is looked up again for every town

- **You would notice:** A town window opens or refreshes a few milliseconds sooner; turns are a little shorter.
- **Where:** packages/sim/src/agents/clerics.ts:23-34 (worshipLevel); packages/sim/src/agents/clerics.ts:36 (clericPlaces); packages/sim/src/agents/agents.ts:315 (recruitCap); packages/sim/src/agents/agents.ts:337 (clericsFull); packages/app/src/workerCourt.ts:500-518 (agentOptions); packages/app/src/worker.ts:1124 (settlementDetail)
- **Why:** To know how many clerics a realm may have, the game searches the list of 228 building kinds for the faith's temple, once for every town of the realm, and repeats that for each check. The buildings never change during a game. Instead: remember, per world, the first match for each faith in the same sorted order, once.
- **Costs today:** Measured (recorded profile): 3.6-5.2 ms of the 5-11 ms a town window's answer takes; inside a turn 4.5 ms (turn 150) and 1.9 ms (turn 400). (Every time a town is selected or an order is given with a town open, and every turn)
- **Gain:** 3-5 ms per click in a town, plus about 2-4 ms per End turn (worked out, confidence high)
- **Danger:** none. Static data, and the same first match in the same order. A faith with no temple must still give 0.
- **Proof:** Same turn fingerprints; a test that compares the remembered chain with today's search for every faith, including none.
- **Size:** small; needs a decision: no; overlaps: None known. The code is from 26-27 December 2026, after speed pass 3.

### R38. Who knows whom is worked out again after every order in a town

- **You would notice:** Each order in a town is answered a few milliseconds sooner.
- **Where:** packages/app/src/worker.ts:792 (view, contacts); packages/sim/src/diplomacy/reach.ts:43 (cache); packages/sim/src/diplomacy/reach.ts:83-141 (reachedBy, computeReach); packages/sim/src/diplomacy/reach.ts:164 (contactsOf)
- **Why:** The list of known realms is remembered by the record of all towns, and any town order makes a new record. But the answer depends on who owns the towns, on road, market and harbour levels, and on sailing knowledge; a tax or recruit order changes none of these. Safest: keep the contacts in the worker for the screen only, reused when those inputs are the same. Do not change the rules' own cache: its odd lifetime through the end of the turn affects results (docs/ARCHITECTURE.md section 28).
- **Costs today:** Measured (recorded profile): 4.1-6.4 ms at turn 150 and 5.0-7.2 ms at turn 400, of an order answer of 14.5-18.5 ms. Absent for march, policy, deal and faith orders. (Every order that changes a town: tax, build, stop, recruit, form army, wonder)
- **Gain:** 4-7 ms per such order (worked out, confidence high)
- **Danger:** small. None for the screen-only version if all inputs are compared. Real if the rules' cache were changed instead.
- **Proof:** In tests, work out the contacts afresh after each order and compare; same fingerprints.
- **Size:** small; needs a decision: no; overlaps: Known since speed pass 2 (docs/IDEAS.md:42, 'Contacts on the screen'); touches the lead's finding 15.

### R39. A pile of small repeats in the answers after every order

- **You would notice:** Nothing on its own; together a slightly quicker answer to every order late in the game.
- **Where:** packages/app/src/workerCourt.ts:461-472 (nearestTown); packages/app/src/worker.ts:558,593,607,620 (nearestName, outliner); packages/app/src/idle.ts:16 (isIdle); packages/app/src/worker.ts:635,794-805 (outliner, view); packages/app/src/advisor.ts:254-262 (advisorFacts); packages/app/src/workerCourt.ts:207-235 (candidates); packages/sim/src/fog.ts:92 (updateIntel); packages/app/src/workerVis.ts:11 (seenBy); packages/app/src/worker.ts:650-670,766 (independentNames)
- **Why:** 1) The nearest town's name is found by scanning all 1,516 towns for each own army and agent: remember it per square. 2) 'Can this town build anything' is worked out three times per order (view, outliner, adviser): share it per state. 3) Candidates for a post go through everyone who ever lived (16,911 people at turn 400, 2,671 alive, 35 of them ours): use the ready list of the realm's people, in the same order. 4) Sight is worked out twice per order: share it. 5) The names of independent towns are built and sent in every view, but a search of all packages finds no reader outside worker.ts: drop the field.
- **Costs today:** Measured per function at turn 400: nearest name 2.6-3.2 ms, building check 1.5-3.4, candidates 1.8-4.6, sight 1.2-3.0. At turn 150: 0.9-1.8, 0.8-1.8, 0.6-1.6, 0.8-2.7. The unused names were not timed. (Every order (candidates only with a town or army open))
- **Gain:** About 7-11 ms per order at turn 400, 3-5 ms at turn 150; more for a player with many armies and agents than in these test games (worked out, confidence medium)
- **Danger:** none. Only the screen's answers change hands. Order of names and tie-breaks must stay as they are.
- **Proof:** Compare the full answers of view, outliner, advisor, settlementDetail and armyDetail with today's for a list of orders at three turns; same fingerprints.
- **Size:** small; needs a decision: no; overlaps: The view part also shortens the 12-18 ms the worker spends around the turn itself.

### R40. Online, the game's fingerprint is made twice after each turn

- **You would notice:** In an online game the screen is free a little sooner after each turn.
- **Where:** packages/app/src/worker.ts:2302-2304 (sharedHash); packages/app/src/worker.ts:451-459 (currentHash); packages/app/src/net/session.ts:544,921; packages/app/src/App.tsx:1839
- **Why:** After an online turn the laptop works out the shared fingerprint to check that all laptops agree, and the autosave works out another one right after. sharedHash never uses the remembered answer. When this laptop's seat equals the active player stored in the state, the two are the same thing: let sharedHash look in and fill the same memory. For other seats the two differ in one number, so both are still needed.
- **Costs today:** Measured round trips of sharedHash after a turn in a new online game: 103, 50, 43 and 174 ms. Late online games were not measured; the offline fingerprint costs 124-157 ms at turn 400. (Every online turn)
- **Gain:** About 40-170 ms per online turn, only for the laptop whose seat matches the stored active player (I expect the host, but did not check); none for the others (worked out, confidence medium)
- **Danger:** none. Reused only when the active player number is equal, so the text being fingerprinted is identical.
- **Proof:** Compare sharedHash with a fresh hashState for each seat in the multiplayer tests.
- **Size:** small; needs a decision: no; overlaps: Any faster fingerprint (lead's findings 8 and 9) also helps here.

### R41. Orders of the whole session stay in memory

- **You would notice:** Nothing in a short session; slightly less memory in a very long one.
- **Where:** packages/app/src/worker.ts:1850 (log.push); packages/sim/src/save.ts:670,697 (RECENT_LOG_TURNS)
- **Why:** The worker adds every turn's orders to a list and never shortens it, while a save only keeps the last 20 turns. Shorten the list to 20 turns when adding.
- **Costs today:** Counted: 991 orders a turn at turn 150 and 552 at turn 400. The size in memory is a guess: some tens of megabytes after several hundred turns in one sitting. (Grows every turn until the page is reloaded)
- **Gain:** Some megabytes to tens of megabytes in a long session; no time saved (guessed, confidence medium)
- **Danger:** none. The log is read only at worker.ts:2314 and 2374, both through makeSave, which already cuts it to 20 turns.
- **Proof:** Saves and online snapshots identical after more than 20 turns.
- **Size:** small; needs a decision: no; overlaps: Goes away if the lead's finding 9 or 11 drops the log.

**Looked at, not worth listing:**

- The adviser and the family window going through everyone who ever lived — Already the lead's findings 1 and 2; I agree. The adviser recorded 82.5 ms at turn 400, 78.7 of it characterView; I work out about 3-5 ms left after the fix.
- Work around the turn in resolveTurn (worker.ts:1798-1875) — 12.5-16.2 ms at turn 150 and 14.9-17.7 ms at turn 400, about 2% of the wait. The split was not recorded; view() is probably most of it and is covered by two findings above.
- planPolicies — Runs only for towns on a policy, and was not visible as a cost of its own. A realm with every town automated was not measured.
- recordChronicle, noteTrails, labelsFor, achievementFacts, chronicleStart — All inside the same 12-18 ms; none stands out.
- The answer to End turn being copied whole — Unpacking is 0.6-6.6 ms (measured); sending fewer events is tied to the lead's finding 11.
- roads, tradeRoutes, townLooks and fog as worker work — 0.3-3.8 ms each; the page work they cause is the point, and that is a finding above.
- The outliner answer — About 3 ms, mostly nearest names and building checks, both in the pile.
- Stories and rulings — 2-5 ms round trip per order.
- Religion, wonders, technology, ambitions, chronicle and relations windows — 0.3-4.5 ms of worker time each at turn 400; the wait there is on the page side.
- Diplomacy asking three questions one after another (App.tsx:2716-2718) — Relations is 3.4 ms; combining them would save little.
- The fleet's map of waters (workerFleets.ts:119-150) — 16 ms once per session at the first right-click with a fleet. Could be prepared in a quiet moment.
- An extra view() from the colour-blind setting when a game starts or loads — About 6-15 ms, once per load.
- The sail list for an army standing in a port — Counted about 83 sea lanes per own port, each checked in full. Its cost was not separated in the records, so I make no claim.
- migrationFlows in the town window — 0.1-0.5 ms.
- Battle reports for every battle in the world, built twice — Inside the 3-9 ms of page logic; the lead's finding 11.
- Online snapshot for a joining player — Works out the fingerprint of the turn's start afresh, but only when someone joins or rejoins.

**Earlier work:** The earlier passes mostly hold: lists per owner, sight once per state on the worker side, income only for human realms, and the fingerprint only when asked. Newer or left-over code goes round them in these places. (1) The autosave: ARCHITECTURE section 28 says it follows a quarter of a second after the turn, but App.tsx:1839 asks the worker to pack at once and only the writing to disk is delayed. It was already so at the speed-pass-3 tag. (2) The list of known realms is lost by every town order, because it is remembered by the whole record of towns (known in docs/IDEAS.md:42). (3) The cleric code of 26-27 December 2026 searches the building list on every call (clerics.ts:23). (4) candidates, courtView, characterView and dealOptions still go through everyone who ever lived instead of the realm's own list. (5) The outliner and idle lists repeat the nearest-town and can-it-build work. (6) The map's fog and trade traffic setters have no 'unchanged' check. (7) Online, sharedHash does not use the remembered fingerprint. In the worker's religion, wonders and migration answers I found nothing felt. Limits: I only read code and the recorded measurements and timed nothing myself; the late test games have few own armies (12 and 40) and no own agents, so a busy real campaign will cost more in the lists.

## 5 page logic

App.tsx itself is cheap: its own code and React cost about 4-10 ms per order in the recordings. What costs is what it asks for and in what order. Every order and every new turn sends 10-13 separate questions to the single game worker, the open window's own answer stands seventh in that line behind the adviser, and four full-map repaints run even when nothing on the map changed. It also adds waits that no work needs: the page stands idle 167-238 ms at opening until the worker has started, Continue is held for 1.5 s, and every square under the pointer is queued as a route search. All the listed helper files (audio, keys, focus, settings, credits and so on) are already fine.

### R42. Work out the coming turn while the player is still thinking

- **You would notice:** End turn would answer almost at once whenever the last order was given a few seconds earlier, which is most late turns. Without a pause it would take as long as today, or a part of it.
- **Where:** packages/app/src/App.tsx:1846-1866 (endTurn); packages/app/src/worker.ts:1798 (resolveTurn); packages/ai/src/playTurn.ts:34-105 (playTurn); packages/sim/src/turn.ts:334-392 (TurnInProgress)
- **Why:** Between orders the worker does nothing for seconds or minutes, then does everything while the player waits. playTurn is pure: its result depends only on the start of the turn and the orders given, and it already goes realm by realm through TurnInProgress. Make it a stepper that returns after each realm. After about 2 seconds without an order, let the worker play the coming turn in small pieces (one realm, then look for questions). A new order throws the unfinished turn away. End turn takes the finished one, or carries on from where it is. The ledger of policies, the trails, scars and Chronicle must be written only when the turn is really ended. In hot seat, begin only when the last player is active; online leave it out, because who is away is known only at the end. The end-of-turn step (130-312 ms) is one block and should be cut in two or three pieces, or started only after a longer pause, so that a click never waits behind it.
- **Costs today:** Measured: 832 ms (550-1,150) at turn 400 and 1,161 (701-1,899) at turn 150, of which playTurn is 536-696 and 629-793 (recorded). (Every End turn in a one-player game, about 1,000 times in a full campaign at two turns a year.)
- **Gain:** When the player has paused: 80-90% of the wait, leaving about 100-200 ms (view, news lines, drawing). With no pause: 0. (worked out, confidence medium)
- **Danger:** small. The same function with the same input gives the same result, but the half-played turn must never leak into the current state or into the lists kept beside it, and route-search scratch arrays may be shared only between realms, not inside one. More heat: a turn thrown away costs up to 0.7 s of one core. The map drawing already uses 41% of a core all the time, so two wasted turns per minute would add about 2-3% of a core.
- **Proof:** Play 400 turns with fixed orders both ways, with orders and questions injected at random points between steps, and compare hashState after every turn plus the saved ledger, Chronicle and scars.
- **Size:** large; needs a decision: no; overlaps: Every finding that makes playTurn itself faster (route search, evictTrespassers, planMilitary) still helps: the shorter the turn, the more often it is ready. Not the same as 'computer realms in parallel' in docs/IDEAS.md.

### R43. Answer the open window first, and hand out the background questions one at a time

- **You would notice:** In a late game a tax, recruit or army order shows in the window about three times sooner, and a click right after a new turn no longer waits behind the save, the adviser and the list.
- **Where:** packages/app/src/App.tsx:1241-1300 (townLooks); packages/app/src/App.tsx:1304-1342 (roads, tradeRoutes); packages/app/src/App.tsx:1472-1475 (stories); packages/app/src/App.tsx:1487-1510 (advisor); packages/app/src/App.tsx:1513-1525 (settlementDetail); packages/app/src/App.tsx:1946-1980 (armies, agents, fog); packages/app/src/App.tsx:2001-2017 (armyDetail); packages/app/src/App.tsx:2505-2514 (outliner); packages/app/src/App.tsx:1839 (finishTurn, the save); packages/app/src/App.tsx:2715-2719 (refreshDiplomacy)
- **Why:** The questions go out in the order the effects stand in the file: townLooks, roads, tradeRoutes, embarkOptions, stories, advisor, settlementDetail, armies, agents, fog, armyDetail, outliner. The worker answers strictly one after another, so the detail that shows the order stands behind the adviser and behind the map work the earlier answers cause on the page. Moving the effect up is not enough: forming an army and opening the attack window ask a second question after the first ones are already queued. Use a small queue on the page with two lanes: what the player is looking at (command, settlementDetail, armyDetail, fleetDetail, routes, battlePreview, deals) goes out at once; adviser, outliner, roads, trade, stories, looks and fog go out one at a time, each when the last has come back, so a click never waits behind more than one of them. Even better, let command return the detail of the selected town or army in the same answer. For the save, let the worker note the state (it is never changed in place) when the turn arrives and pack it last: that keeps the Phase 16b promise that exactly this turn is saved.
- **Costs today:** Measured at turn 400: tax 227-485 ms, recruit 239-400, form an army 290-370, march 187-231. settlementDetail is answered 148-305 ms after it was asked, though it needs 8-9 ms (recorded). At turn 150 tax is 85 ms, with the answer 21-64 ms after asking. The battle preview at turn 150 waits 89-99 ms behind the queue in 2 of 3 rounds. After End turn at turn 400 the last answer comes 376-690 ms after the new turn shows. (Every order with a window open (10-13 questions each), every new turn, every battle preview after a march.)
- **Gain:** Turn 400: 130-350 ms per order (tax to about 60-100). Turn 150: 20-50 ms per order. If the adviser is repaired first, 30-70 ms remain for this at turn 400. (worked out, confidence high)
- **Danger:** none. All questions only read; the order of commands does not change. Answers must still be dropped when a newer order has come (the effects already do this with their 'live' flags; embarkOptions, stories, faithMap, religion and wonders do not and would need it).
- **Proof:** Browser tests as today; a test that records the order of questions after a tax order; time budget parts 'orders', 'battle' and 'endturn' again, old and new side by side.
- **Size:** medium; needs a decision: no; overlaps: Lead's 1 (adviser builds full cards) and 4 (save before the map's questions). Each helps alone; together they remove nearly the whole queue.

### R44. After an order, send and redraw only what changed

- **You would notice:** Tax, build, recruit, policy, deal and religious orders no longer make the map hitch for 1-3 pictures.
- **Where:** packages/app/src/App.tsx:1240-1300 (setMarkers effect, key looksKey = revision); packages/app/src/App.tsx:1304-1342 (setRoads, setTradeTraffic); packages/app/src/App.tsx:1968-1976 (setFog); packages/app/src/worker.ts:2090-2097 (fog); packages/app/src/worker.ts:2166 and 2220 (tradeRoutes, roads); packages/render3d/src/mapView3d.ts:1763 (setMarkers), 2122 (setFog), 2243 (setRoads), 2270 (setTradeTraffic), 400 (rebuildTraffic)
- **Why:** The effects hang on game or game.revision, which changes with every order, so all map lists are asked for, copied and drawn again. The map functions do not look whether anything changed: setFog smooths all 737,280 squares again (knownField), setMarkers rebuilds smoke, signs and harbour boats for up to 1,516 towns, setTradeTraffic makes rebuildTraffic lay every trade route again. A tax order changes none of it. Let the worker remember the last fog, looks, roads and trade routes it sent, compare, and answer 'same'. A comparison costs well under 1 ms (fog: one pass over bytes; looks and roads: per town), and the page then skips the drawing. For looks, only the towns that differ need to be sent. The page asks for everything afresh after a load, a change of player or when the map is built again.
- **Costs today:** Recorded at turn 400, per order: setFog 13-20 ms, setMarkers 9-13 (of which harbour boats 7-10), rebuildTraffic 17-18. Copied each time (counted at turn 150): fog 720 KB, roads 149 KB, looks 27 KB, trade routes 46 KB (209 KB at turn 400); copying 2-3 ms in the worker and about 2-3 ms of unpacking on the page. (Every accepted order. After End turn most of it really has changed, except fog and roads now and then.)
- **Gain:** 30-55 ms of page work per order that does not move anyone, at turn 400; 25-40 at turn 150. On a computer four times slower, 100-200. (worked out, confidence high)
- **Danger:** small. Pictures only. The risk is a stale map if 'same' is answered when the page no longer has the old list (new game, load, hot-seat hand-over, 2D/3D switch), so those must ask for the full lists.
- **Proof:** A check mode that asks for the full lists as well and compares them with what the map holds, run over the browser tests; screenshots before and after.
- **Size:** medium; needs a decision: no; overlaps: Helpers for the fog, markers, traffic and the worker's views; this is the App and worker side of the same work. The gain adds to the 'open window first' finding only partly, since that one moves this work out of the wait.

### R45. The line to the pointer searches a whole continent for every square of sea

- **You would notice:** With an agent chosen, moving the pointer over the sea makes the dotted line lag, and the next click or order waits until all the old squares have been worked out. With an army the same happens on long routes.
- **Where:** packages/app/src/App.tsx:2303-2381 (hoverRef: agents 2309-2324, armies 2358-2381); packages/app/src/workerCourt.ts:437-458 (planAgentRoute); packages/app/src/worker.ts:1414-1457 (planRoute); packages/sim/src/military/path.ts:287-395 (searchFrom; dead ends are remembered only for armies, 'if (!checking && rivers)')
- **Why:** Two causes. (1) Every square the pointer crosses is asked at once, and all wait in the worker. Fleets were changed to one question at a time (seaBusy, line 2284, after the owner's report that the line lagged); armies and agents were not. (2) A square of open water can never be reached on foot, but nobody checks this first: the search runs through all land it can reach. For an agent in Eurasia or Africa that is one land mass of about 140,000 squares (counted in tiles.bin.gz), every time, because dead ends are not remembered for agents. The computer's planners already ask sameLandMass first (courtAi.ts:304, militaryAi.ts:606). Do the same in planAgentRoute and planRoute, and ask for one route at a time, always the newest square, as for fleets.
- **Costs today:** Guessed: 30-100 ms per hovered square of sea with an agent (140,000 squares searched exactly, 8 neighbours each); not timed, since the agent round of the hover part has no row in the budget. Measured: hovering with an army over blocked ground sent 94 questions in one second (48 redraws); short army routes take 3-6 ms each. (Whenever an own agent or army is chosen and the pointer moves; about 40-50 squares a second in the lead's quick sweep, fewer by hand.)
- **Gain:** Agents near a coast: 0.1-3 s of queue gone before the next click. Armies on far routes: 0-300 ms. Nearby squares on land: nothing. (guessed, confidence medium)
- **Danger:** none. The answer for an unreachable square is 'no route' either way; land bridges count as joined in sameLandMass whatever the year, so no real route is hidden. Preview only.
- **Proof:** Compare planAgentRoute and planRoute with and without the check on some thousands of random squares, sea and land, in several years; time 'hover with an agent chosen' over a coast.
- **Size:** small; needs a decision: no; overlaps: Route-search helpers (findPath). Remembering dead ends for agents inside findPath would also help here but touches the simulation; the check in the worker does not.

### R46. Continue is held on its loading picture for a second and a half

- **You would notice:** Continue on the title screen opens the game as soon as it is ready.
- **Where:** packages/app/src/App.tsx:4071 (onContinue: withLoading(..., 1500)); packages/app/src/App.tsx:3587-3594 (withLoading); packages/ui/src/FrontDoor.tsx:788 (LoadingVignette); packages/ui/src/frontdoor.module.css:524-532 (.loading, an opaque cover above everything)
- **Why:** withLoading keeps the picture for at least the given time, here 1.5 s from the click, although the game underneath is ready sooner. The lead's figures for Continue (698 / 1,011 ms) end when the turn number is in the page, which lies hidden under this picture. Loading the same save through 'Load' has no such hold. Use no minimum, or a short one (300-400 ms, so that the picture does not flash).
- **Costs today:** 1,500 ms, fixed by the code; the work behind it is 698 ms (674-799) at turn 150 and 1,011 (961-1,063) at turn 400 (measured). (Every time the owner opens the game to go on playing.)
- **Gain:** About 700-825 ms at turn 150 and 440-540 at turn 400; more once loading itself is faster. (worked out, confidence high)
- **Danger:** none. Nothing in the game changes. The first pictures after a load still come in pieces of up to 390 ms, which the cover partly hides today.
- **Proof:** Time from the click until the picture with data-testid 'loading' is gone; same turn and fingerprint after loading.
- **Size:** small; needs a decision: yes; overlaps: The same helper holds a new game for 1.8 s (lead's 12) and an online start for 0.8 s (work 1,177 ms, so no loss there). One decision for all three.

### R47. Get the newest autosave ready while the title screen is showing

- **You would notice:** Continue then has only the map left to do.
- **Where:** packages/app/src/App.tsx:3548-3554 (the title reads the list of saves); packages/app/src/App.tsx:2995-3013 (doLoad); packages/app/src/App.tsx:2912-2960 (loadBytes); packages/app/src/worker.ts:2466-2518 (load)
- **Why:** The title already reads all saves to write the date on the Continue button, but the unpacking, checking and fingerprint start only at the click. While the title stands there the worker has nothing to do. Once it is idle, let it unpack, check and prepare the autosave and keep it aside; load takes the prepared one if the save's fingerprint and time are still the same, otherwise it works as today. Drop it when the player starts another game.
- **Costs today:** Recorded for Continue at turn 400: the worker's load is 475 ms (readSave 226, of which fingerprint 131 and checking 90; then the view and a second fingerprint). Timed: load is answered after 537-585 ms at turn 400 and 279-332 at turn 150. (Once per sitting, when Continue is used.)
- **Gain:** 400-550 ms at turn 400, 200-300 at turn 150. It is only felt once the 1.5 s hold is shortened. (worked out, confidence medium)
- **Danger:** small. The state is the same as loaded today. The prepared copy must not be used if another tab has saved since, and it holds about 9 MB until used or dropped.
- **Proof:** Compare the state hash after Continue with and without preparation; a test that writes a newer autosave between title and click.
- **Size:** medium; needs a decision: no; overlaps: Lead's 7 (a loaded save is fingerprinted twice) takes about 120 ms of the same time. Needs 'Continue is held' to be felt.

### R48. The opening waits for the game worker before it starts on the map

- **You would notice:** The title screen appears about a sixth of a second sooner; more over a slow connection.
- **Where:** packages/app/src/main.tsx:39-62 (loadMap, await worker.init, then root.render); packages/app/src/App.tsx:1060-1072 (make: import of the 3D map, then loadLandShape)
- **Why:** The page waits for the answer to worker.init before it draws the App, and only then begins to fetch the 3D map code, and after that the land shape files, one after another. init cannot answer until the worker has read its 6 MB of code and built the world. Nothing on the page needs that answer: messages to the worker are handled in order, so anything the App asks later is answered after init anyway. Render as soon as the map file is there, keep only a catch for a failed init, and start the 3D code and the land shape files at the top of main.tsx, beside the map file (only when the 3D map is chosen).
- **Costs today:** Measured (w-open.json): init takes 167-177 ms in all six repeat openings and 223-238 ms in the three first ones, and the 3D code is first fetched when it ends. After that 25-45 ms more pass before the map building starts. Recorded: the page is idle 270-311 ms of the opening. (Every opening of the page, and every switch of scenario.)
- **Gain:** 150-200 ms of 1,530 (repeat), 200-260 of 1,779 (first visit on this Mac). Over a real network one to two round trips more on the first visit. (worked out, confidence high)
- **Danger:** none. Same files, same order of messages. A worker that fails to start must still show the 'could not load' message.
- **Proof:** w-open part again, old and new side by side; browser test that a broken worker shows the message; the first game's fingerprint is unchanged.
- **Size:** small; needs a decision: no; overlaps: Lead's 2 and 3 (rivers carved twice, boxBlur) shorten the map building that then starts earlier; the gains add. If those move map building into workers, the free cores must be shared.

### R49. The whole interface is redrawn to change one label

- **You would notice:** Moving the mouse across the map and giving orders costs less, mainly felt on slower computers and with the long list of towns open.
- **Where:** packages/app/src/App.tsx:2302-2308 (hoverRegion state in App); packages/app/src/App.tsx:4418-4428 (RegionLabel); packages/app/src/App.tsx:4010-4023 (useCountdown in App); packages/ui/src/Multiplayer.tsx:391-400 (a tick every 500 ms); packages/app/src/App.tsx:1463-1469 (setEmbarkFleets([]) with a new empty list after every change); packages/ui/src/Outliner.tsx:69 (a row per town, sorted at each draw)
- **Why:** App holds about 95 pieces of state, no component is wrapped in memo (none in ui or app), and nearly every handler is made anew, so any change draws the top bar, the list of 123 towns, the open window and the turn summary again. The name of the region under the pointer is such a state: each border crossed draws everything. After an order each answer causes its own redraw. Give RegionLabel and the online clock their own state, keep one shared empty list for embarkFleets, and wrap Outliner, TopBar, SettlementPanel, TurnSummary, Legend and HelpLine in memo with steady handlers.
- **Costs today:** Measured: 39 redraws in one second of quick hovering over land with nothing chosen (48 with an army), 7-9 redraws after a tax, march or form-army order. One whole redraw is 1.4-3.2 ms of React at turn 400 (recorded when closing windows), so up to about 60-120 ms per second of quick hovering, and 1.5-3 ms inside single pictures of 16.7 ms. (Every region border the pointer crosses, every answer from the worker, twice a second in timed multiplayer games.)
- **Gain:** 1-3 ms in each picture where a border is crossed and 2-4 ms per order on this Mac; four times that on a slow computer. (worked out, confidence high)
- **Danger:** none. Display only. A wrongly remembered handler could act on an old selection, so the handlers must read the current values through refs.
- **Proof:** Count redraws with the existing probe (commits and drawn parts) for hovering and orders; browser tests of selecting, orders and keys.
- **Size:** medium; needs a decision: no; overlaps: Helpers for the ui windows. If the answers are bundled ('only what changed'), the number of redraws per order falls as well.

### R50. Online, the host sees the new turn only after its fingerprint is made

- **You would notice:** The host's new turn shows a little sooner in online games.
- **Where:** packages/app/src/net/session.ts:532-552 (HostSession.resolve); packages/app/src/net/session.ts:911-924 (the guest already shows first)
- **Why:** After the turn is played the host asks for the turn number and the fingerprint of the whole game (used to check that all laptops agree), and only then shows the turn. The guest does it the other way round: show, then fingerprint. Do the same for the host inside the same queued step, so that a guest's fingerprint is still compared only after the host's own is stored.
- **Costs today:** Measured in w-online.json: sharedHash 43, 50, 103 and 174 ms, plus 1-36 ms for the turn number, in turns of 718-3,250 ms, early in a game. The fingerprint alone is 64-67 ms at turn 150 and 124-157 at turn 400 (recorded). (Every turn of an online game, on the host's laptop.)
- **Gain:** 45-210 ms per turn early on, 100-200 late in the game; for the host only. (measured, confidence high)
- **Danger:** small. The turn itself is unchanged. If the host's fingerprint came after a guest's, a disagreement could go unnoticed (line 638 skips the check when there is none), so it must stay in the queue.
- **Proof:** The session tests, with one more: a guest's fingerprint that arrives early is still compared; online browser test.
- **Size:** small; needs a decision: no; overlaps: The multiplayer helper's area; a faster fingerprint helps here too.

**Looked at, not worth listing:**

- What happens for an ORDER, in sequence — For reference. send asks command; the answer sets game (new object, revision +1), perhaps the seal, and the sound; 17 effects or memos hang on the whole game object (lines 1230, 1374, 1419, 1462, 1469, 1475, 1510, 1525, 1916, 1980, 1998, 2017, 2442, 2621, 2630, 3365, 3386) and 4 more on its revision (1241, 1304, 2505, 3353); 10-11 questions go out with a town open; 4-9 redraws, plus about 30 of the treasury number.
- What happens for a SELECTION, a HOVER and a WINDOW — For reference. A town: 1 question, 4-7 redraws. An army: 2 questions (embarkOptions, armyDetail), 3 redraws. A fleet: 1. A hover: 1 redraw per region border and 1-3 route questions per square with an army. A window: 1 question (Diplomacy 3 in a row), 2-5 redraws. No waste there beyond the findings.
- What happens for an END OF TURN, in sequence — For reference. endTurn, then addLedger (waited for), then all state at once, then save, offers, townLooks, roads, tradeRoutes, stories, advisor, armies, agents, fog, outliner; 41-46 redraws, most of them the counting treasury. The save and addLedger are the lead's 4 and 11.
- 'About 38 redraws from the wax seal' (budget, section 2) — A correction: the seal is one redraw and a CSS effect. The 38 come from CountUp (ui/src/motion/Motion.tsx:50-77), which counts the treasury to its new value over 0.6 s; tax does not change the treasury and shows only 4-7. Only the small number redraws, about 6 ms of React and 8 ms of layout spread over 0.6 s, so not worth a finding.
- Waiting for addLedger before the new turn shows (App.tsx:1727) — Known (lead's 11), and small: 0-7 ms on one computer (timed), 12-19 online. The page need not wait at all, since the worker handles it before the later questions anyway.
- summaryLines, courtLines and diplomacyLines worked out twice (App.tsx:1709-1727 and 1728-1757) — Known (lead's 11). 3-9 ms per turn in all; the second time could reuse the first when nothing is hidden from the player.
- One right-click on the map asks four or five questions in a row (orderArmy, App.tsx:2052-2131) — boardPlan, planRoute, command, adjacentEnemies, armyDetail: about 15-25 ms at turn 400 before and around the order. A single 'give this order' question would save perhaps 5-15 ms, but the order must still be shown between steps when it leads to a battle. Best done together with the two-lane queue.
- Religion and Wonders windows ask their question twice when opened (App.tsx:2614-2630) — The second time (3-8 ms in the worker plus a redraw) comes after the window is already shown; not felt.
- Diplomacy asks relations, offers and sanctioned one after another (App.tsx:2715-2719), and 'Negotiate' asks relations twice (2823) — The last two take 1-2 ms each (timed); asking all at once would save about 2-4 ms, and after an order they belong in the fast lane of the queue finding.
- At opening all [game] questions are asked twice (App.tsx:1939-1944) — When the first game arrives, hasGame flips, setColourBlind is sent again and view() fetched, so stories, advisor, armies, agents and fog go out a second time (seen in w-open.json). About 15-50 ms of worker time on the title screen while nobody waits for it.
- The adviser, realm list and event cards are asked for on the title and realm-choice screens, where none is shown — Turn-0 game: a few ms in the worker (all answered within about 50 ms), not in anyone's way.
- Changing screen (title, realm choice, film, game) asks for armies, agents and fog again (App.tsx:1980) — 34-60 ms, once or twice per new game; only the fog really differs between the title and the game.
- The faith map view colours all regions again after every order (App.tsx:1345-1374) — The answer is always a new list, so setRealmColors and setPolitical run again, but the borders are skipped when unchanged (borderKey, mapView3d.ts:2221). Roughly 1-2 ms by reading, only while that view is open.
- The effect on snow, season, causeways, year and river courses after every order (App.tsx:1390-1419) — The map ignores unchanged causeways, season, year and river courses; the rest is a handful of numbers. Rivers carved again when the year changes a course is the lead's 2.
- Texts and lists rebuilt at every redraw: ownersKey (1,516 owners joined), besiegedKey, realmChoices lookups, rollSections, achievementRows (reads localStorage), sentence templates — App's own function is 0.2-0.6 ms per redraw in the recordings (2.3 ms over all redraws of a march).
- moveTargets sorts all towns by distance and name after every change while an army is chosen (App.tsx:2428-2442) — One pass and one sort of at most 1,516 entries, estimated under 1 ms, only with an own army chosen; could be made when the field is used.
- The town list for the . and , keys sorts by name each time (App.tsx:3148-3157) — 123 names; well under 1 ms.
- Emblems for every army and capital (emblemUrl, App.tsx:762) — Remembered per realm and picture; the specification is worked out again only when the year changes.
- Timers and listeners that always run: the sound timer (500 ms), the music timer (200 ms), pointer, key and click listeners, the focus watcher, the size watcher of the top bar — Page logic and sound together are 1.3-2.2 ms in 4 s of standing still (recorded), so under 0.06% of a core. The debug timer runs only with the debug overlay.
- The rally flag's animation (App.tsx:4030-4054) — Moves one element for 1.6 s without redrawing React; already right.
- The list of saves reads every save with its full contents (listSaves in saves.ts, used at App.tsx:830, 2888, 3039, 3550) — With five autosaves an estimated 10-30 ms (single reads of 1.4 MB take 1-16 ms, timed), hidden on the title. It grows with the number of named saves, so for the helper who has saves.ts: keep a small list of names and dates beside the saves.
- putAutosave reads the save back and compares every byte (saves.ts:101-125) — 0.4-0.9 ms to read (timed) and a simple loop over 1.4 MB, long after the turn; it guards the owner's saves.
- The minimap gets another click listener each time it is attached (App.tsx:985, mapView3d.ts:2187) — One more per return to the game screen on the same canvas; no cost that can be felt.
- takeOver, reconnect, join, lobby and hall functions — Rare, and their time is the network's or a single question to the worker.
- Showing a tax or build order at once and correcting it afterwards — Would feel instant, but every order has its own refusals and side effects shown in the window; with the open window answered first the wait is about 60-100 ms, so the risk is not worth it now.

**Earlier work:** Mostly yes: the page still asks for the fingerprint only when the debug overlay, a save or a load needs it, income is worked out for human realms only, and roads, emblems and map borders are still remembered. Three places go round earlier work. (1) Pass 1's 'autosave a quarter of a second later' no longer holds, and did not at speed-pass-3 either: since 3 December (commit 8d50864) worker.save is sent at once at App.tsx:1839 and only the writing waits. The comment above it and docs/ARCHITECTURE.md section 28 still say the opposite. (2) The 'one route question at a time' cure given to fleets on 26 December (seaBusy) was not given to agents, whose routes are new since then, nor to armies; pass 2's remembered dead ends also skip agents ('rivers' only, path.ts). (3) Pass 3 made markers, signs and labels change only when they must, but App still triggers setMarkers, setFog, setRoads and setTradeTraffic after every order, and newer code hung on them (harbour boats, the old-chart edge of unknown land from 6 December, trade travellers) works everything out again each time. Religion and Wonders added two effects that ask their question a second time on opening; small. Migration added nothing to this area.

## 6 windows

The windows themselves are quick. At turn 400 most show in 15-35 ms and drawing them takes only a few milliseconds of page work. The part of that time that can be won is mostly one lost picture (about 15 ms) while a window waits for an answer the worker computes in under 1 ms. The family window is slow because of the worker (lead finding 2). The clearest waste in newer code is the wonder cards, whose pictures are drawn again at every opening. No window style is costly: there is no backdrop blur and no endless animation in the style files. The Ledger and Chronicle were timed while empty, so their real cost in a long campaign is still unknown.

### R51. Wonder pictures are drawn again every time

- **You would notice:** The Wonders window fills in its pictures sooner when opened again, and a town with a wonder settles a little sooner when selected. Scrolling back through the list is unchanged.
- **Where:** packages/ui/src/monuments/Wonder.tsx:64-81 (WonderPicture, the effect that calls monumentCardSvg and encodeURIComponent); packages/ui/src/monuments/card.ts:219 (monumentCardSvg); packages/ui/src/SettlementPanel.tsx:467 (WonderCard in the town window); packages/app/src/App.tsx:4258 (the town window starts afresh for each town)
- **Why:** Each card draws its wonder from nothing, writes it as a long text, then rewrites that text letter by letter as an image address. Nothing is kept: closing the window, or choosing another town, throws it away. Faces, by contrast, are remembered. The texts are big: I counted all 150 finished cards at 31,639-241,038 characters (middle 70,466), growing to a middle of 101,546 as an address. Unfinished ones have a middle of 146,521 and a maximum of 548,511, because the whole monument is written twice. Instead: keep the last 30 or so finished pictures by wonder, rank and state. For unfinished or damaged wonders, write the monument once and refer to it (SVG 'use').
- **Costs today:** Measured (recorded, turn 400): about 15 ms of page work for the wonder pictures after the window opens, 11.6 of it in card.ts, plus 22.6 ms of browser work and 9.2 of layout (shared with the rest of the window). The window settles at 43-45 ms on every later opening, against 17-19 for windows without pictures. (Every opening of the Wonders window, every selection of a town with a wonder, and every change of a wonder's state)
- **Gain:** 10-20 ms of settling per reopening of the Wonders window; 1-3 ms per selection of a town with a wonder. The first opening gains little. (worked out, confidence high)
- **Danger:** none. Display only. The key must include the wonder, its rank and its whole state, and the store needs a limit: all 150 addresses together are 17.6 million characters. The 'write it once' part needs a picture comparison, since the names inside the drawing change.
- **Proof:** The picture text from the store equals a fresh one for all 150 wonders in every state (a simple test). For the 'write it once' part, compare rendered pictures before and after.
- **Size:** small; needs a decision: no; overlaps: Nothing in the lead's list. Same idea as the existing store of faces.

### R52. Windows wait one picture too long before they appear

- **You would notice:** Technology, Ambitions, Ledger, Chronicle, Religion, Wonders and Diplomacy open as promptly as Settings already does. The family window could show its frame at once and fill in after.
- **Where:** packages/app/src/App.tsx:2521 (openLedger); packages/app/src/App.tsx:2602 (openChronicle); packages/app/src/App.tsx:2609 (openTech); packages/app/src/App.tsx:2614-2622 (openReligion, then the effect asks again); packages/app/src/App.tsx:2624-2631 (openWonders, then the effect asks again); packages/app/src/App.tsx:2633 (openAmbitions); packages/app/src/App.tsx:2638 (openFamily); packages/app/src/App.tsx:2715-2719 (refreshDiplomacy, three questions one after another)
- **Why:** Each window asks the worker first and opens only when the answer is back. The worker needs 0.1-0.7 ms for most of these, but the answer reaches the page after 13-15 ms, so the window misses the next picture. Religion and Wonders then ask the very same question again as soon as they open and draw themselves twice. Diplomacy asks three questions in a row and redraws after each. Instead: ask when the mouse button goes down (the click follows some 60-100 ms later), or reuse the last answer while the game has not changed. Skip the second question when the answer is already for the current state. Send Diplomacy's three questions together. For the family window, open the frame at once.
- **Costs today:** Measured, turn 400: these windows show at 31-33 ms (Diplomacy 34-35, or 68 the first time), against 17-18 for Settings and 20-21 for the Encyclopedia, which do not ask. The second question costs another 3-6 ms and a second drawing. (Every opening of one of 7 windows; the double question only for Religion and Wonders)
- **Gain:** About 15 ms per opening (one picture). The family window could show its frame about 80-100 ms sooner, but its contents only come sooner with lead finding 2. (worked out, confidence medium)
- **Danger:** small. Nothing in the game changes. An answer asked for early must be thrown away if an order lands in between, or the window would show old figures. Why the answer takes 13-15 ms is my reading (the browser holding messages until the next picture), not proven, so try one window first.
- **Proof:** Same hashState (these are only questions). For each window, compare its text with today's after an order, after End turn and in hot-seat. Time the opening before and after, interleaved.
- **Size:** small; needs a decision: no; overlaps: Lead finding 2 (the family window's worker time). Fix that first; the early question is then a small extra for that window.

### R53. The store of drawn faces is never emptied

- **You would notice:** Nothing at first; after many hours in one sitting the tab uses less memory.
- **Where:** packages/ui/src/portraits/PortraitOf.tsx:41 (cache); packages/ui/src/portraits/PortraitOf.tsx:65-93 (portraitUrl); packages/app/src/App.tsx:712 (the only place that empties it, once at the start)
- **Why:** Every face shown is kept until the tab closes. The key holds the age band (every year under 22, then every 4 years), the decade and the traits, so the same person gets a new entry every few years and the old one is never used again. Loading another save does not empty it either. Instead: keep the most recent 300 or so and drop the oldest.
- **Costs today:** Worked out: 27-42 KB per face (counted). If 100 different faces are renewed every 4 game years by looking at Diplomacy and the family tree, that is about 3 MB per 4 years, or some 30 MB for 40 years played in one sitting. The browser's own decoded pictures come on top. Not measured. (Grows with every face shown for the first time in an age band or decade, all session long)
- **Gain:** Roughly 10-40 MB in a very long sitting, less in a short one (guessed, confidence medium)
- **Danger:** none. A dropped face is simply drawn again, exactly the same. Drawing one costs a fraction of a millisecond.
- **Proof:** The existing PortraitOf test, plus one that fills the store past its limit and checks that a redrawn face is identical
- **Size:** small; needs a decision: no; overlaps: Any session-memory finding in other areas

### R54. Route lines for armies and agents ask about every square the mouse crosses

- **You would notice:** With an army or an agent selected, the dotted route should keep up on long marches, and an order given right after moving the mouse should not wait behind old route questions.
- **Where:** packages/app/src/App.tsx:2358-2381 (hoverRef, army part); packages/app/src/App.tsx:2309-2325 (hoverRef, agent part); packages/app/src/App.tsx:2330-2352 (the one-at-a-time rule fleets already have); packages/app/src/worker.ts:1414 (planRoute)
- **Why:** Each new square sends a route search to the worker, and a second and sometimes third question when the square cannot be reached. Answers for squares already left are thrown away on arrival, but the worker has still done the work, and it answers strictly in turn. The owner reported exactly this lag for fleets, and it was cured there on 26 December with a one-at-a-time rule that armies and agents did not get. Instead: use the same rule for all three.
- **Costs today:** Measured: 94 questions in one second of mouse movement with an army chosen (turn 400), for 48 map redraws. The map stayed at 60 pictures a second. One nearby route takes 0-6 ms in the timings. How long the line lags for far or unreachable goals was not measured. (All the time the mouse moves over the map with an own army or agent selected)
- **Gain:** Nothing for near squares; for far marches perhaps 10-100 ms less lag of the line and of the next click (guessed, confidence low)
- **Danger:** none. Only the preview line is touched. The order itself asks for its own route again.
- **Proof:** Same hashState (questions only). With an army chosen, sweep the mouse and stop: the final line must equal today's.
- **Size:** small; needs a decision: no; overlaps: Lead finding 8 (route searches), which concerns End turn. The code outside ui belongs to another helper's area too.

**Looked at, not worth listing:**

- Ledger and Chronicle in a long campaign (Ledger.tsx, Chronicle.tsx, chronicleText.ts) — NOT KNOWN. Both test games hold 0 ledger lines and 0 chronicle entries, so the 31-33 ms timings are of empty windows. The Ledger shows 200 lines at a time and keeps 100 turns, so it is probably fine. The Chronicle writes and draws the whole book at once, with justified and hyphenated text, and is never trimmed. The lead should time both with a filled save before ruling them out.
- The treasury figure counting up after each order and turn (Motion.tsx:50 CountUp, used in TopBar.tsx:246) — About 36 tiny redraws over 0.6 s, but only of one number. Page drawing for a whole order is 3-6 ms in all. Removing it would change the look.
- The whole app is redrawn for every worker answer and each time the mouse enters another region (App.tsx:2302-2308) — One full redraw is about 2-3 ms of page work (recorded when closing windows), and the map held 60 pictures a second while hovering. Splitting App.tsx (4,809 lines) would be a large rebuild for little.
- The turn clock redraws the whole app twice a second (Multiplayer.tsx useCountdown, App.tsx:4010 and 4023) — Only with a turn time limit; about 2-3 ms per half second, under 1%. Easy to put right by moving the clock into the players bar if that code is touched anyway.
- The Hall reads every stored Chronicle page just to list the entries (app/src/saves.ts:60 listHall) — Rarely opened and holds few entries. The same pattern in listSaves (saves.ts), which loads all saves to list them, may matter more and belongs to the saves area.
- Encyclopedia list drawn whole (2,838 page parts) — Opens in 20-28 ms and was measured fine. Showing only visible rows would save a few ms on typing in the search box.
- Diplomacy draws a face and emblem for every realm though the list box is only 420 px high — First opening: 4.1 ms for faces, 1.1 for emblems, then remembered. Later openings are 34-35 ms, mostly the wait in finding 2.
- Emblem pictures rebuilt per row (Emblem.tsx) — About 1.1 ms per opening (recorded), right at the limit; could be remembered beside the design in RealmMark.tsx.
- All 401 soldiers are designed at the first soldier shown (simpleArt/soldiers.ts drawAll) — Once per session, and needed whole because each design must differ from all others. Not visible in the recordings.
- Event pictures (up to 161,000 characters, 1,271 shapes) — One at a time, made once per card. The 59 ms event card in the budget includes more than the picture; I could not separate it.
- Picture drawing code inside the main page file (about 860 KB of source for icons, faces, emblems, scenes and simple art, tests left out) — Could be fetched after the title shows, but the main file is 6.0 MB, of which about 3.6 MB is game data. The gain is unknown; it belongs to the opening area.
- Costly styles: blur, big shadows, endless animations — No backdrop-filter and no endless animation in any style file. The war glow runs twice, the attack mark four times, the title dawn once for 14 s.
- The town list on the left (Outliner.tsx, 113-123 rows) — 0.3 ms per redraw (recorded).
- Every text goes through a search-and-replace (i18n.ts t) — 0.1-1.3 ms per window (recorded); skipping it when there is no '{' would be a one-line tidy-up.
- Tooltip texts prepared before they are shown (SettlementPanel.tsx tiles) — Only light descriptions are made; the page parts are not created until the card opens. Under 1 ms.
- Moving focus into a window when it opens (app/src/focus.ts sync, 1.7-4.7 ms) — It forces a layout that must happen anyway, and keyboard users need it.
- Pausing the map while a full window covers it — Already in docs/IDEAS.md.

**Earlier work:** Mostly yes. I found nothing in these files that undoes passes 1-3: portraits are remembered, emblem designs are remembered per year, the encyclopedia is built once, and tooltips are drawn only when open. Newer code goes round the habit in four places. (1) Wonder pictures (monuments/Wonder.tsx, new since speed-pass-3) have no memory, unlike portraits. (2) The Religion and Wonders windows (new) ask the worker the same question twice at every opening (App.tsx:2614-2631). (3) The one-route-at-a-time rule added for fleets on 26 December (App.tsx:2330) was not given to armies (2358) or agents (2311); that gap is older than speed-pass-3, but only fleets were fixed. (4) Correction to the time budget: the roughly 38 redraws after an order are not the wax seal. They come from the treasury figure counting up (motion/Motion.tsx:50, CountUp, 0.6 s, one step per picture). Proof: 'stop building' stamps no seal, yet has 37 redraws in c-orders-150.json. The seal is a plain 0.9 s style animation. Only the number is redrawn each time, not the bar.

## 7 map each frame

When the map stands still, its own code takes only 0.75 ms (middle zoom) to 2.6 ms (near) per picture on the M4. It still draws the whole world 60 times a second, and that keeps 41-48% of a processor core busy (measured) while almost nothing changes. When the map moves or armies walk, the largest removable parts are positions of still things worked out again (17-37% of the map's page work), shadows of still things redrawn (about 25% close in), travellers' heights (about 21% close in), and second copies of all roads and borders that are normally off-screen (about 1.4 of 3.4 million triangles). The camera, minimap, sky, season and occlusion code is already fine.

### R55. The map draws 60 pictures a second while nobody touches it

- **You would notice:** Less heat, quieter fans and longer battery while reading or thinking. Water, clouds, smoke and caravans would move in 30 steps a second instead of 60 until the mouse or keyboard is used
- **Where:** packages/render3d/src/mapView3d.ts:1457-1581 (frame); packages/render3d/src/mapView3d.ts:1576 (post.render every picture); packages/render3d/src/mapView3d.ts:157-185 (adaptScale)
- **Why:** frame() always draws. At rest beyond distance 75 only water, clouds and signs move; closer in also smoke, flags, caravans, ships, herds and birds. After about 1 s without input, camera flight, marching, a season blend or 'dirty', draw every second picture (and cap 120 Hz screens at 60). A skipped picture leaves the last one on screen. adaptScale and the frame-speed watch must not count skipped pictures as slow ones, or the picture would turn blurry.
- **Costs today:** 41% of a core at middle zoom and 48% close in, renderer plus graphics process (measured, turn 150, M4). The map's own code is 5-16% of a core; the rest is per-picture browser and graphics work. 3.4-6.6 million triangles per picture (measured) (60 times a second, all the time a game is open)
- **Gain:** About half: 15-24% of a core, and about half the graphics chip's map work, at rest (worked out, confidence high)
- **Danger:** small. Slightly less smooth ambient movement at rest, and a one-picture delay in waking up. adaptScale must be guarded. Game results untouched
- **Proof:** hashState unchanged; screenshots at a fixed clock identical; count of renderer.render calls at rest halves and returns to full on the first input; render scale stays the same after 60 s at rest
- **Size:** small; needs a decision: yes; overlaps: maxFps already exists as an address option (App.tsx:1050). Helpers on heat or settings may report the same

### R56. The map keeps drawing at full speed behind windows

- **You would notice:** Cooler laptop, and on slow computers windows that open and scroll more easily
- **Where:** packages/render3d/src/mapView3d.ts:1457-1581 (frame); packages/ui/src/ui.module.css:318 (.backdrop); packages/ui/src/ui.module.css:1614 (.handover)
- **Why:** Nothing tells the map that a window covers it. Under the fully opaque hot-seat hand-over card it can stop entirely with no visible change. Behind the half-dark veil (rgba 0,0,0,0.5) the map is still visible, so freezing it or drawing it a few times a second is a small look change.
- **Costs today:** 241 pictures and 671 ms of map work in 4 s with a window open: the same as with no window (measured) (All the time any window, battle card or event card is open)
- **Gain:** 70-100% of the map's cost while a window is open, about 0.17 s of page work per second (671 ms / 4 s) plus the graphics work (worked out, confidence high)
- **Danger:** small. The map must redraw once when its content changes, on resize and at closing. 'Show on map' camera flights must wake it
- **Proof:** Screenshot after closing a window equals today's; picture count behind the hand-over card is 0; hashState unchanged
- **Size:** small; needs a decision: yes; overlaps: docs/IDEAS.md:61 (speed pass 3 leftover) already suggests it; helpers on windows may too. No decision is needed for the hand-over card alone

### R57. Positions of everything are worked out again every picture although nothing moved

- **You would notice:** Smoother map movement on slow computers and a little less heat
- **Where:** packages/render3d/src/mapView3d.ts:271-275 (root groups); packages/render3d/src/mapView3d.ts:232-238 (720 ground pieces); packages/render3d/src/mapView3d.ts:1007-1025, 1803 (town markers); node_modules/three/build/three.core.js:13067-13105 (updateMatrixWorld), :13052
- **Why:** three.js refreshes every object whose matrixAutoUpdate is on, sets matrixWorldNeedsUpdate, and then forces every child too (checked in the library source). The scene, the root groups and the ground pieces are automatic, so all 1,514 town markers (hidden ones too), 720 ground pieces, up to 420 built town models and every built army and agent are multiplied again each picture. Pass 3 switched the markers off, but the parent still forces them. Set matrixAutoUpdate=false on the scene, roots, ground pieces, models and still figures, and refresh only what was placed. Moving parts (walking figures, travellers, sun, camera) keep refreshing.
- **Costs today:** Per picture, measured over about 240 pictures in 4 s: 0.28 ms at middle, 0.56-0.69 ms close in, 0.72 ms while moving near, 1.05 ms while a turn plays out. That is 12-37% of the map's page work (Every picture. Grows with towns visited (models kept up to 420), armies seen and agents)
- **Gain:** 60-90% of it: about 0.2-0.6 ms per picture, up to about 0.9 ms while a turn plays out; roughly four times that on a processor four times slower (worked out, confidence high)
- **Danger:** small. Any object that is moved without a refresh would stay in the old place. A finite list of places set position, rotation or scale, all in render3d
- **Proof:** In a test, compare every visible object's matrixWorld with a forced full update after camera moves, orders, turns, wrap over the date line and marching; screenshots identical
- **Size:** medium; needs a decision: no; overlaps: docs/IDEAS.md:62 (merging models) would cut the same cost another way

### R58. Shadows of still things are drawn again for every picture

- **You would notice:** Less heat and smoother movement when zoomed in
- **Where:** packages/render3d/src/mapView3d.ts:569 (castShadow under distance 60); node_modules/three/build/three.module.js:9146, 9221 (autoUpdate / needsUpdate skip)
- **Why:** Close in, ground, towns and trees are drawn a second time into the 2048x2048 shadow picture for every picture on screen. At rest only caravans, ships, herds and walking figures have moving shadows. Set sun.shadow.autoUpdate=false and needsUpdate=true when the camera moves, anything is dirty or marching, or the season blends; otherwise refresh every second or third picture. The skip happens before the shadow's camera is updated, so shadow and picture stay in step.
- **Costs today:** 0.6-0.65 ms of page work per picture at rest close in, 25% of the map's page work (measured), plus the second drawing on the graphics chip (not measured separately) (Every picture below camera distance 60)
- **Gain:** 12-17% of the map's page work at rest close in; on the graphics chip perhaps 15-30% (guess) (worked out, confidence high)
- **Danger:** small. A small moving shadow may lag one or two pictures (17-33 ms) behind its caravan. A missed wake-up would leave a stale shadow
- **Proof:** Screenshots of still scenes identical; draw calls per picture at rest drop; shadow correct after each order, turn and camera move
- **Size:** small; needs a decision: yes; overlaps: Shares its wake-up conditions with the lower picture rate at rest; the gains do not add up fully

### R59. Travellers' ground height is worked out anew each picture, even off-screen

- **You would notice:** Smoother map when zoomed in, a bit less heat
- **Where:** packages/render3d/src/merchants.ts:173-262 (Traffic.update), :181-188 (rough test), :245 (groundAt)
- **Why:** The first test uses a square with radius max(14, distance x 1.3), so at distance 54 it is about 140 x 140 tiles, plus the whole length of each route. Every caravan and ship that passes looks up its ground height each picture. Heights along a road never change between route builds: remember them per road point and read between them, and leave out travellers outside the camera's view.
- **Costs today:** 0.51-0.58 ms per picture at rest close in, 21-22% of the map's page work, of which height lookups 0.2-0.28 ms (measured) (Every picture close in; grows with the known trade routes (up to 600 travellers))
- **Gain:** 0.3-0.45 ms per picture at rest close in (worked out, confidence high)
- **Danger:** small. Remembered heights must use the same points as the lookup, or a traveller could float or sink slightly. Shadows cast from just outside the view need a margin
- **Proof:** Unit test comparing remembered and direct heights along all routes; screenshots at a fixed clock
- **Size:** small; needs a decision: no; overlaps: None known

### R60. Travellers' routes are rebuilt every 0.7 seconds for ever

- **You would notice:** On slow computers, a small regular hitch disappears
- **Where:** packages/render3d/src/mapView3d.ts:400-420 (rebuildTraffic, :419); packages/render3d/src/mapView3d.ts:363-394 (rebuildWays, :383); packages/render3d/src/mapView3d.ts:1530-1538 (frame); packages/render3d/src/roads.ts:194-232 (seaPath), :374-406 (pathBetween)
- **Why:** When a route has no path yet, the whole list is marked stale and rebuilt 700-900 ms later. But some routes can never be found (seaPath stores null; pathBetween gives null beyond 4 towns or without a road), so it never ends. Rebuild only when roads.work() has finished something new (line 1530 already does that) or when roads, markers or trade change, and do not re-mark for paths known to be impossible.
- **Costs today:** rebuildTraffic 10.6-12.4 ms per 4 s on a still map (measured), about 2 ms per run (worked out from about 6 runs); rebuildWays another 10.4 ms per 4 s close in (measured). Together up to about 4% of the map's page work, plus garbage (Every 0.7-0.9 s for the whole session)
- **Gain:** All of it: about 2-4% of the map's page work at rest close in, and at a processor four times slower a repeated hitch of about 8-10 ms (worked out, confidence high)
- **Danger:** none. The rebuilt list is the same as the one it replaces, provided a rebuild still follows each newly found path
- **Proof:** Count rebuilds on a still map: drops to 0 once roads are done; the traveller list equals today's after roads finish, after a turn and after an order
- **Size:** small; needs a decision: no; overlaps: None known

### R61. Roads, borders and smoke are always drawn twice for the whole world, even when they cannot be seen

- **You would notice:** Less heat and smoother movement, most on computers with weak graphics
- **Where:** packages/render3d/src/roads.ts:476-504 (showMesh, place); packages/render3d/src/borders.ts:219-222; packages/render3d/src/mapView3d.ts:1141-1152 (placing copies), :1651-1655, :2230-2238; packages/render3d/src/mapView3d.ts:589, 595 (smokeShow, roadShow)
- **Why:** The second copy exists only so the map joins up at the date line, and culling is off. Step 1 (small): hide the far copy unless the view reaches the seam; hide roads beyond distance 180 and smoke beyond 42, where they are fully transparent but still drawn. Step 2 (medium): split roads and borders by map area so that only pieces in view are drawn.
- **Costs today:** Roads up to 1.27 million triangles per copy if all 3,738 road pairs are known; borders up to 0.17 million per copy (both counted from the data files, upper bounds). About 2.5 of the measured 3.38 million triangles per picture at middle zoom are left for roads after taking off ground, signs and borders, which agrees (Every picture)
- **Gain:** Step 1: about 1.4 million triangles per picture, about 40% at middle and 20% near. Step 2: most of the rest. Time saved on the graphics chip was not measured (guess: noticeable only on weak graphics) (worked out, confidence high)
- **Danger:** small. If the seam test is too tight, roads would vanish near the date line in the Pacific; use a wide margin or the real view edges
- **Proof:** Screenshots at several zooms, at the seam and away from it, identical; triangles per picture drop as predicted
- **Size:** small; needs a decision: no; overlaps: Not the river or road carving work of earlier passes

### R62. Empty lists sent to the graphics chip every picture, and clouds painted when invisible

- **You would notice:** A little less heat; clouds part helps weak graphics when fully zoomed in or out
- **Where:** packages/render3d/src/merchants.ts:254, 258; packages/render3d/src/wildlife.ts:523-533; packages/render3d/src/wakes.ts:190-195; packages/render3d/src/clouds.ts:59-61; packages/render3d/src/mapView3d.ts:596 (cloudShow)
- **Why:** The full lists of caravans, wakes, herds, birds and boats are flagged for sending each picture, even where all are switched off. three.js sends the whole list unless given a range (checked in its source). Flag only when something is shown, or send only the used part. The cloud layer reads its noise picture 4 times per pixel before discarding, even when cloudShow is 0 (below distance 24, beyond 240, political map): hide the mesh then.
- **Costs today:** 192 KB per picture at rest at middle zoom (measured), about 11.5 MB a second. The list sizes add up to 196,800 bytes = 192.2 KB, so all of it is these lists (worked out). Cloud cost on the chip not measured (Every picture)
- **Gain:** All 192 KB per picture at middle zoom and most of it close in; time saved is probably small, below 5% (guess) (worked out, confidence high)
- **Danger:** none. A list must be sent once more when it goes from shown to empty only if its count is not set to 0; the count already is. Compile the cloud shader early so that showing it does not hitch
- **Proof:** Upload counter reads about 0 KB at rest at middle zoom; screenshots identical
- **Size:** small; needs a decision: no; overlaps: None known

### R63. The final picture is smoothed twice

- **You would notice:** Less graphics memory; perhaps less heat on high-resolution screens
- **Where:** packages/render3d/src/mapView3d.ts:113 (antialias: true); packages/render3d/src/post.ts:140-145 (its own 4x smoothed target), :199-230
- **Why:** The scene is already drawn into a 4x smoothed target. The screen canvas is also created 4x smoothed, although only one full-screen picture is copied onto it. Only the Low level draws straight to the canvas and needs it. Create the canvas without smoothing and give Low its own smoothed target, or choose at start and rebuild when the level changes.
- **Costs today:** At 2880x1800, about 5.2 million pixels x 4 samples: about 80 MB of colour, up to 165 MB with depth (worked out; the browser and chip may use less), plus one merge per picture (Every picture above Low; the memory all the time)
- **Gain:** 80-165 MB of graphics memory; time gain unknown (guess: under 5% of graphics work) (worked out, confidence medium)
- **Danger:** small. Low must keep smooth edges, and it is the level for weak computers, so it must not get slower
- **Proof:** Screenshots at all levels identical at High; compare Low edges closely; measure graphics-process memory before and after
- **Size:** medium; needs a decision: no; overlaps: None known

### R64. Memory not given back during long sessions

- **You would notice:** A long evening of play should not make the browser grow heavier
- **Where:** packages/render3d/src/mapView3d.ts:2035-2045 (setPathPreview), :2428-2479 (pathMesh); packages/render3d/src/mapView3d.ts:1814, 1836, 1843 (siege rings and camps), :1854, 1871 (moods), :2005-2012 (refreshRivers trees), :2026 (causeway); packages/render3d/src/townSigns.ts:100-139; packages/app/src/App.tsx:2277, 2313, 2338, 2367 (route preview while hovering)
- **Why:** Removing an object from the scene does not free it: three.js keeps each shape's record and lists until dispose() is called. The route preview makes 2n-1 separate shapes and materials for an n-tile route at every new square under the pointer and drops the old ones without freeing them. Town signs do the same after every order and turn. Dispose on removal, and draw the preview with one shared sphere and one shared cylinder (or two instanced meshes), which also cuts up to 79 extra draws for a 40-tile voyage.
- **Costs today:** About 11-13 KB per route tile, so about 0.2-0.25 MB per preview of a 20-tile route and 200-250 MB per 1,000 previews (worked out from vertex counts, not measured) (Every new square the pointer crosses with an army, fleet or agent selected; signs after every order and turn)
- **Gain:** All of this growth; perhaps hundreds of MB in a long session (worked out, confidence high)
- **Danger:** small. Shapes shared through a cache (agents, town signs' textures) must not be disposed while still in use
- **Proof:** renderer.info.memory.geometries stays level after 200 previews and 50 orders. The lead should confirm the growth first with the same counter
- **Size:** small; needs a decision: no; overlaps: Helpers on orders and on memory may see the hover part

### R65. Name plates make the browser lay out the page each picture

- **You would notice:** Slightly smoother panning, more on slow computers
- **Where:** packages/render3d/src/mapView3d.ts:1294, 1298 (layoutLabels)
- **Why:** Up to 220 plates are moved with left/top, which makes the browser work out their layout again. Moving them with transform skips layout.
- **Costs today:** Browser layout 0.33 ms per picture while moving near (80.5 ms over about 240 pictures, measured); painting another 0.6 ms, layoutLabels itself 0.26 ms (Every picture while the map moves or anyone walks)
- **Gain:** About 0.3 ms per picture, about 1.3 ms at a processor four times slower. Painting may also fall, but giving each plate its own layer could raise it (worked out, confidence medium)
- **Danger:** small. Text may land on part pixels and look softer; round the positions as today. Existing CSS transforms on the plates must be combined
- **Proof:** Screenshots of plates identical at several zooms; layout time in a recording near 0
- **Size:** small; needs a decision: no; overlaps: None known

**Looked at, not worth listing:**

- Re-placing everything while any army or agent walks (marching.ts sets dirty, mapView3d.ts:1506-1510) — manageChunks, placeAll and layoutLabels together cost about 0.7 ms per picture (measured: 89+105+76 ms over 241 pictures is about 1.1 ms with all children), only for up to about 4 s after an order or turn. Placing only the walkers would save part of it; worth doing together with the positions finding, not alone
- placeAll while moving close in: 592 ms in 4 s, of which 508 ms building town models — The large part is model building as new towns come into view, not per-picture work; belongs to the town-model area
- manageChunks while moving close in: 139 ms in 4 s (70 ground, 36 woods) — Building new pieces, already limited and cached. 23 near pieces wanted against a cache of 40 (worked out), so no pieces are thrown away and rebuilt
- Minimap redraw 4 times a second — 4.1 ms per 4 s, 0.1% (measured)
- Hover, picking and groundPoint garbage — At most once per picture, estimated about 0.05 ms (guess)
- Ambient occlusion and lens blur — Already half-size and only below distance 75; blur only below 22. Changing them changes the look
- Transparent two-sided materials drawn twice by three.js — Checked: roads, borders and rays are ShaderMaterials, which three.js draws in a single pass, so no hidden doubling
- Near ground detail, 34,816 triangles per piece — 0.31 million at middle and 0.80 million near (worked out). A middle level would change the ground slightly for a modest gain; hiding road copies is larger and exact
- 545 draws per picture close in — Breakdown by kind was not measured. Merging models is already in docs/IDEAS.md:62 and is a large change
- Shader switches (17-37 per picture) — Already low (measured)
- Sky, atmosphere, weather, seasons, clearWoods — A few numbers per picture; not visible in the recordings
- Trade view — Only when switched on, one draw per route
- Water and ground shader cost — Needs graphics-chip timings, which I was not allowed to take
- Step-changing render scale (adaptScale) — Works as intended; only a risk to guard if the picture rate is lowered

**Earlier work:** Mostly yes. Pass 3's work on name plates, town signs and empty markers still holds. Its saving on town-marker positions (matrixAutoUpdate=false, mapView3d.ts:1803) holds only partly: the marker's own matrix is no longer rebuilt, but the automatic parent group still forces three.js to multiply all 1,514 of them every picture. Newer or livelier parts go round the passes: the wayfarers' and caravans' routes are rebuilt every 0.7-0.9 s for ever when a path cannot be found; caravans, wakes, herds, birds and boats are sent to the graphics chip every picture even when none are shown; and walking armies and agents trigger a full re-placing of the map while they walk. Religion and wonders add nothing I could see per picture (a wonder's gem is part of the remembered plate text). Migration adds no per-picture work that I found.

## 8 map building

Most of this area's time goes into building towns on the page itself: 508 of 1,431 ms of work in four seconds of moving the map near the ground, and 104 to 191 ms after selecting an own town. After that comes work done again although nothing changed: heights nobody reads, armies, roads, trade traffic and town moods. The lazy building of towns, the shared trees, borders per realm and roads drawn in pieces are sound. What is not fine is that each kind of building has its own time limit in the same picture, and that a small change throws away a whole town, army or road map.

### R66. The map works out three million heights that nobody reads

- **You would notice:** The title screen comes sooner, and a loaded save is ready sooner.
- **Where:** packages/render3d/src/heights.ts:231-240 (setRivers, the double loop); packages/render3d/src/heights.ts:216-217 (buildHeights, arrays y and water); packages/render3d/src/heights.ts:245 (heightAt); packages/render3d/src/relief.ts:20; packages/render3d/src/water.ts:17
- **Why:** After carving the rivers, setRivers fills f.y and f.water for all 2,948,120 samples of the 2880 x 1024 grid. A search of packages and tools found no reader in the real game: f.water is read nowhere, and f.y only as a fallback when there is no landform (heightAt, relief.ts:20, water.ts:17). buildHeights always makes the landform. Leave the loop out and make the two arrays only for fields without a landform (used by tests).
- **Costs today:** About 130 ms per carve: setRivers 224 ms less stampRivers 62 and buildRivers 31 (load t400), and 221 less 61 and 31 (load t150). Opening carves twice: setRivers 443 to 487 ms, of which landHeight 262 to 279 ms. Times recorded by the lead, the subtraction worked out. (Twice at every page opening, once at every load, and whenever a river changes course during play)
- **Gain:** 130 to 280 ms at opening (130 if the second carve is also removed), 120 to 180 ms at each load, and 14.7 MB of memory (worked out, confidence high)
- **Danger:** none. The values are never read when a landform exists. Height questions already go straight to the landform.
- **Proof:** Compare heightAt at a few thousand points, the relief and depth texture bytes, and a near ground block's points before and after: all must be identical. Type check with y and water made optional.
- **Size:** small; needs a decision: no; overlaps: Adds to the lead's findings 3 and 12 (rivers carved twice, and again at loading): this makes each remaining carve about 60% cheaper.

### R67. Towns are built on the page, so the map hitches near the ground

- **You would notice:** Smoother moving close to towns, and no stop of a sixth of a second when choosing a town.
- **Where:** packages/render3d/src/mapView3d.ts:1028-1074 (placeAll); packages/render3d/src/settlements.ts:2355 (settlementModel)
- **Why:** Each town is worked out in one go between two pictures. It is pure arithmetic (its tests run in Node), so a second worker could do it and hand over finished arrays. The worker needs the land arrays (about 50 MB once, worked out from the array sizes) and must be told of river changes. A cheaper half step is to cut one town into stages (plan, houses, worship, merge) over several pictures and keep the old model until the new one is ready.
- **Costs today:** settlementModel 508 of 1,431 ms in about 4 s of moving near; 104 ms (t150) and 191 ms (t400) after selecting an own town; about 21 ms for one town. Recorded by the lead. (Whenever the camera reaches towns not yet built, and after every change to a town in view)
- **Gain:** With a worker 70 to 90% of that leaves the page. With stages the total stays, but the longest stop falls from about 20 to 40 ms to about 5 to 8 ms. (guessed, confidence medium)
- **Danger:** small. Display only, but the worker needs the same land, year and settings as the page. A town could appear one or two pictures later than now.
- **Proof:** Build all towns both ways at several years and compare the position, normal, colour, wave and surface arrays byte for byte.
- **Size:** large; needs a decision: no; overlaps: Do the cheaper town findings below first: they shrink this one.

### R68. Every kind of building has its own time limit in the same picture

- **You would notice:** Fewer single stutters while moving the map and just after loading.
- **Where:** packages/render3d/src/mapView3d.ts:1035 (placeAll, towns); packages/render3d/src/mapView3d.ts:856-925 (manageChunks, BUILDS_PER_FRAME 2); packages/render3d/src/mapView3d.ts:1092-1099 (placeAll, armies); packages/render3d/src/mapView3d.ts:1530-1534 (frame, roads.work and rebuildTraffic)
- **Why:** Towns: the clock is looked at only from the third town on, so two towns (up to about 40 ms) are always built unless the first had over 45,000 corners. Ground, rivers and woods: two builds counted, not timed. Armies: always one, then up to 3 ms. Roads: 3 ms. Traffic: all at once. They can all fall in one picture. Use one shared limit: always build at least one thing, look at the clock after each, let the next kind wait, nearest first.
- **Costs today:** Worst single picture 17.5 to 26.3 ms of drawing work on the map at t150, and pieces of 158 ms (select town, t150) and 311 ms (load t400). Recorded by the lead; the split over the limits was read from the code. (Every picture while something is still to be built)
- **Gain:** Same total work; the worst pictures while moving near perhaps 30 to 50% shorter (guessed, confidence medium)
- **Danger:** small. Display only. Things fill in over a few more pictures, so towns far from the middle appear slightly later.
- **Proof:** When everything has been built the picture is identical. Count the builds per picture in a test with a fake clock.
- **Size:** small; needs a decision: no; overlaps: Works with, and does not replace, the finding about towns built on the page.

### R69. A whole town is rebuilt for a small change

- **You would notice:** No flicker or hitch in a town you give orders to, and calmer pictures after End turn near your towns.
- **Where:** packages/render3d/src/mapView3d.ts:1792-1797 (setMarkers, the key); packages/render3d/src/settlements.ts:1898 (scaffolding); packages/render3d/src/settlements.ts:2707-2757 (banner and ships); packages/render3d/src/settlements.ts:2842 (sackRuin); packages/app/src/App.tsx:593 (liveLook)
- **Why:** The key is the colour, the whole look as text and the major mark. Any difference drops the finished model. Starting a building only adds scaffolding on a spot already kept free. A new owner only changes the banner and ship colours. The years since a sack are sent for 10 years although the drawn ruin ends at 8. Towns going out of sight fall back to their look of the year 1000 and are rebuilt on return. Make scaffolding, banner and ships small separate pieces, put only what is drawn into the key, and keep the old model on screen until the new one is ready.
- **Costs today:** One town about 21 ms (a wonder order at t150: settlementModel 21.1 ms, recorded). Rebuilding several at once costs more: 66 ms after a tax order (recorded, partly towns still waiting from before). (When building starts or ends, prosperity steps, a town is taken, or a town enters or leaves sight)
- **Gain:** About 15 to 25 ms per avoided rebuild; roughly half of the rebuilds avoided (guessed, confidence high)
- **Danger:** small. Display only, but if the key leaves out something that is drawn, a town would keep an old look. A monument's stage and a raised level must stay in the key.
- **Proof:** For every part of the look, change it alone and compare the town made new with the one kept: corner arrays equal wherever the new key says equal.
- **Size:** medium; needs a decision: no; overlaps: None in the lead's list. Makes the town-building finding less urgent.

### R70. The same churches, monuments and ships are made from scratch for every town

- **You would notice:** Towns fill in faster when moving the map near the ground.
- **Where:** packages/render3d/src/settlements.ts:757 (worship); packages/render3d/src/settlements.ts:768 (worshipKit); packages/render3d/src/settlements.ts:2422 (monumentParts call); packages/render3d/src/settlements.ts:2444 (heart.build); packages/render3d/src/settlements.ts:2733 (ship, once per boat); packages/render3d/src/monuments/index.ts:43 (monumentParts); packages/render3d/src/geometry.ts:26 (part)
- **Why:** Every house of worship and every boat is put together again from dozens to hundreds of pieces. Each piece is copied, turned and given five arrays of its own by part(). Boats of one town are identical but made once each. Keep the finished kit, merged into one shape, by its settings (faith, style, culture, size, palette; or monument, stage and state), and copy it into the town. Make the ship once per town and copy it.
- **Costs today:** In 4 s of moving near (t150): worshipKit 94 and worship 73 ms (the recording counts these separately or nested, so 94 to 167), mosque 62, of 508 ms. monumentParts 10.6 to 12.8 ms and ship 12.5 of 88 ms after a tax order at t400. Recorded. (Every town build)
- **Gain:** 15 to 35% of the time to build towns (guessed, confidence medium)
- **Danger:** small. Pieces are changed in place after they are made (put, scale, ageing), so the kept copy must never be handed out itself. The kept shapes need a size limit.
- **Proof:** Build every town of a save with and without the store and compare all corner arrays byte for byte.
- **Size:** medium; needs a decision: no; overlaps: None in the lead's list. Smaller if towns move to a worker.

### R71. Armies are rebuilt after every step though they look the same

- **You would notice:** Smoother pictures after moving armies, after End turn and after loading a late save.
- **Where:** packages/render3d/src/mapView3d.ts:1947-1949 (setArmies, key = JSON.stringify(a)); packages/render3d/src/armies.ts:169 (armyModel); packages/render3d/src/soldiers.ts:970-1000 (the figure store)
- **Why:** The key holds everything about the army, including its square, its trail and the moves spent, which armyModel does not draw. So the figures are thrown away after a move, and again when the trail disappears. Use a look key of what is drawn (soldiers, realm colour, emblem, fleet, pennants), and only move the existing figures when the rest changes. Also let identical armies share one shape, drop the oldest figures instead of emptying the whole store at 600, and do not work out bounding spheres for stored figures.
- **Costs today:** armyModel 69 to 113 ms after loading t400 (first build, partly unavoidable), 40 ms after a deal at t150, 6 to 8 ms over End turn at t150; computeBoundingSphere 44 ms at Continue t400. Recorded. (After every army move and for every army that moved in a turn)
- **Gain:** 5 to 40 ms per order or turn, and 20 to 50 ms after loading a late save (guessed, confidence high)
- **Danger:** small. The marching code reads the army object and its start square, so the figures must go into the new holder correctly, also for armies merging into another.
- **Proof:** Build the figures new and compare with the kept ones for every army of a save after ten turns; check that marches still start from the drawn square.
- **Size:** medium; needs a decision: no; overlaps: None in the lead's list.

### R72. Armies are built for the title screen, where they are hidden

- **You would notice:** The title screen settles a little sooner.
- **Where:** packages/render3d/src/mapView3d.ts:1096 (placeAll, reach cam.dist * 2.2 + 8); packages/render3d/src/mapView3d.ts:467 (armyRoot hidden for the title camera)
- **Why:** The army layer is invisible behind the title, yet armies within the reach are built, and the title camera is so far out (distance about 187, worked out) that the reach of about 420 squares takes in nearly all. They are thrown away when another game starts or loads. Skip building while the layer is hidden. In play, build the nearest first and use the towns' shorter reach.
- **Costs today:** armyModel 43 to 47 ms while opening the page, recorded (Every page opening)
- **Gain:** 40 to 47 ms less work while opening (measured, confidence high)
- **Danger:** none. Nothing hidden is seen. When the title ends the armies fill in as they do now after loading.
- **Proof:** Compare a picture after the title with one from today once everything has settled.
- **Size:** small; needs a decision: no; overlaps: None in the lead's list.

### R73. All roads of the world are redrawn when one road is improved

- **You would notice:** The seconds after End turn are smoother.
- **Where:** packages/render3d/src/roads.ts:236-266 (work); packages/render3d/src/roads.ts:422-442 (startMesh); packages/render3d/src/roads.ts:447-486 (drawSome); packages/render3d/src/mapView3d.ts:1530 (every step marks the traffic and the ways as old)
- **Why:** One changed road level makes the whole road shape again, and the ground height of every point is asked again although neither land nor route moved. It also marks the trade traffic and travellers' ways as old in each picture meanwhile. Keep heights and sideways directions per road, and for a level change rewrite only that road's colour and width. Mark the traffic as old only when a route changed. After a river change the heights must be asked again.
- **Costs today:** 73 to 76 ms in 3 of 4 End turns at t150, 50 to 92 ms after loading, spread at 3 ms a picture (about 25 pictures). Recorded. (In most turns, and after each load)
- **Gain:** 60 to 75 ms per such turn, and 15 to 35 ms of needless traffic work (worked out, confidence high)
- **Danger:** small. Display only. The kept heights must be dropped when the rivers move.
- **Proof:** Compare the finished road arrays with those of a full redraw for the levels of ten turns.
- **Size:** medium; needs a decision: no; overlaps: None in the lead's list.

### R74. Trade caravans' and ships' ways are worked out again after every order and turn

- **You would notice:** One fewer hitch about a second after each order in a late game.
- **Where:** packages/render3d/src/mapView3d.ts:2270-2273 (setTradeTraffic); packages/render3d/src/mapView3d.ts:400-421 (rebuildTraffic); packages/render3d/src/roads.ts:365-407 (pathBetween); packages/render3d/src/merchants.ts:135 (setPaths)
- **Why:** The list is marked as old each time it arrives, even when it is the same. Then a search over the road network, with sorting, runs for every route, and all lengths are measured again, in one picture. Compare the new list with the old one first, and remember each pair's path and its lengths until a route is added.
- **Costs today:** 17 to 18 ms after an order and 34 ms after each End turn at t400 (pathBetween 14 to 16, setPaths 17); 4 to 10 ms at t150. Recorded. (After every order and every turn)
- **Gain:** 15 to 18 ms per order and 20 to 30 ms per End turn at t400 (worked out, confidence high)
- **Danger:** none. Display only and the same input gives the same paths. Paths not yet routed must still be asked for again.
- **Proof:** Compare the paths handed to setPaths with and without the memory over ten turns.
- **Size:** small; needs a decision: no; overlaps: The list is also asked from the worker after every order (213.5 KB at t400); that belongs to the app's areas.

### R75. Travellers and herds: 192 KB is sent to the graphics chip for every picture, even when none are shown

- **You would notice:** Less heat and battery use while looking at the map; slightly smoother near trade roads.
- **Where:** packages/render3d/src/merchants.ts:253-262 (update); packages/render3d/src/merchants.ts:201-245 (groundAt for each caravan); packages/render3d/src/wakes.ts:189-195 (end); packages/render3d/src/wildlife.ts:523-532 (update)
- **Why:** The full buffers are marked as changed in each picture: caravans 600 x 64 bytes, their wakes 600 x 68, three kinds of herd 360 x 76 each, birds 240 x 76, boats 120 x 76, boat wakes 120 x 68. That is 196,800 bytes, or 192 KB. Mark them only when something is shown (or was shown in the picture before), and send only the used part. Caravans also ask the full land height in every picture: keep the heights with the path and blend between them, or ask only every few pictures.
- **Costs today:** 192 KB per picture with the camera still at middle distance (recorded by the lead) equals the 196,800 bytes worked out from the code. merchants.update 139 of 635 ms in about 4 s standing near, of which landHeight 69 (recorded). (Every picture)
- **Gain:** Up to 192 KB less sent per picture, and roughly half of merchants.update when near trade roads (about 0.3 ms per picture) (worked out, confidence high)
- **Danger:** small. If the last picture with travellers is not followed by one that empties the count, a figure could stay on screen; the count is set separately, so this is easy to keep. Heights blended along the path may differ by a hair, so keep exact heights if the look must be identical to the pixel.
- **Proof:** Compare pictures at the same time value with and without the change; count the bytes sent.
- **Size:** small; needs a decision: no; overlaps: Touches the drawing area too (wildlife.ts and wakes.ts are not in this area's list).

### R76. All towns of the world are gone through again after every order

- **You would notice:** Orders feel a touch quicker.
- **Where:** packages/render3d/src/mapView3d.ts:1763-1877 (setMarkers); packages/render3d/src/mapView3d.ts:1628-1660 (rebuildSmoke); packages/render3d/src/wildlife.ts:337-375 (setTowns)
- **Why:** For each town the ground height is asked twice, its look is turned into text, and the fishing boats around it are looked for with up to 32 tries of up to 9 heights each, although towns never move. Remember each town's height and its boats (they depend only on its square, size and port), compare the texts first, and skip smoke, signs and boats when nothing they use has changed. A river change must clear these.
- **Costs today:** setMarkers 8.5 to 11.4 ms per order at t150 and 11 to 12.8 at t400, 10 to 16 ms per End turn; inside it setTowns 6.5 to 9 ms. Recorded. (After every order and every turn)
- **Gain:** 7 to 12 ms per order and per turn (worked out, confidence high)
- **Danger:** none. Display only; the boats come from fixed numbers per square.
- **Proof:** Compare the boats, smoke sources and marker keys with today's over a game of ten turns.
- **Size:** small; needs a decision: no; overlaps: App.tsx asks for the towns' looks again after each order; that belongs to the app's area.

### R77. Town moods and siege camps are built for the whole world at once

- **You would notice:** One shorter stop just after loading a save.
- **Where:** packages/render3d/src/mapView3d.ts:1809-1847 (setMarkers, sieges); packages/render3d/src/mapView3d.ts:1849-1868 (setMarkers, moods); packages/render3d/src/siegeCamp.ts:235 (siegeCamp)
- **Why:** Bunting, fires, tents and engines are made for every such town the moment the list arrives, though they can be seen only near the ground. The towns themselves already wait until the camera is near. Keep the ring as now, and make the mood pieces and the camp when the town's own model is shown.
- **Costs today:** townMood 28 to 30 ms in one piece at loading t150, 14 to 15 ms at opening; siegeCamp 4.8 ms in one of four turns. Recorded. (Every load, every opening, and when a town changes mood or is besieged)
- **Gain:** 25 to 30 ms off the load at t150, about 14 ms off the opening (measured, confidence high)
- **Danger:** small. Display only. The camp must also appear when a besieged town is already in view.
- **Proof:** Compare a picture of a rioting, a content and a besieged town with today's.
- **Size:** small; needs a decision: no; overlaps: None in the lead's list.

### R78. The dotted route of an army is made of new shapes for every square, each time the pointer moves on

- **You would notice:** Smoother pointer movement when choosing where an army goes, and memory that does not grow.
- **Where:** packages/render3d/src/mapView3d.ts:2035-2045 (setPathPreview); packages/render3d/src/mapView3d.ts:2428-2479 (pathMesh)
- **Why:** Each square gets its own ball, bar and two materials: a route of 60 squares is 119 shapes, 119 materials and 119 drawings, made again for each square the pointer crosses. The old ones are removed from the picture but never freed. Share one ball, one bar and seven materials (or draw all balls and all bars in one go each) and set only place, length and colour.
- **Costs today:** Not recorded. Counted from the code: 2n-1 shapes and materials for n squares. My guess is 2 to 6 ms per square crossed on a long route. (For every new square under the pointer while an army is chosen)
- **Gain:** Most of that guess, about 115 fewer drawings while a 60-square route shows, and no leak (guessed, confidence high)
- **Danger:** none. The same shapes, colours and order; only shared.
- **Proof:** Compare a picture of a route with turns, danger and attack ends; watch the renderer's count of shapes stay level over 100 squares.
- **Size:** small; needs a decision: no; overlaps: Part of the finding on shapes left behind.

### R79. Shapes taken off the map are not given back to the graphics chip

- **You would notice:** Long sessions keep their speed; no slow growth of memory.
- **Where:** packages/render3d/src/mapView3d.ts:2005-2012 (refreshRivers: trees and undergrowth); packages/render3d/src/mapView3d.ts:242 (freeWoods, not called there); packages/render3d/src/mapView3d.ts:1814, 1836, 1843, 1854, 1871 (alerts and moods); packages/render3d/src/mapView3d.ts:2026 (causeways); packages/render3d/src/mapView3d.ts:2037 (route preview)
- **Why:** refreshRivers frees only plain shapes; trees and undergrowth are groups, so the test fails and they are merely taken off the map. Moods, camps, rings, causeways and route previews are removed without freeing. The three.js library (version 0.186.1, WebGLBindingStates.js) keeps the drawing state of a shape and its data arrays by the shape's number until dispose is called, so they stay in memory. Call freeWoods and one shared freeing helper.
- **Costs today:** Not measured. Worked out: up to 1,024 squares x 48 trees x 76 bytes = 3.7 MB for one block of dense forest, up to 48 blocks kept, lost at each river change or load. The other pieces are small but frequent. (Each load, each river change, each mood or siege change, each square of a route preview)
- **Gain:** A few to some tens of MB per load or river change, more over long sessions (guessed, confidence high)
- **Danger:** small. Shared shapes and materials must not be freed: the solid tree kinds and the smoke and camp materials are shared.
- **Proof:** Load the same save ten times and watch the renderer's counts of shapes return to the same number; compare pictures.
- **Size:** small; needs a decision: no; overlaps: Goes with the lead's finding 12 (rivers after loading).

### R80. All borders of the world are drawn again when one town changes hands

- **You would notice:** A shorter hitch after a conquest, a deal or a load.
- **Where:** packages/render3d/src/mapView3d.ts:2219-2240 (setRealmColors); packages/render3d/src/borders.ts:32-240 (buildBorders)
- **Why:** All 737,280 squares are read twice, every border edge becomes an object, all lines are chained, rounded and laid on the ground, in one piece. Keep each finished line by its corners and its two colours, and reuse it when the same chain comes again; or do the work in steps over several pictures as the roads do, keeping the old borders until then.
- **Costs today:** buildBorders 31 to 38 ms (recorded at loading and after a deal) (Each load, and each turn or deal in which a region changes owner or colour)
- **Gain:** 15 to 30 ms per change with reuse; with steps the total stays but no single picture holds it (guessed, confidence medium)
- **Danger:** small. Display only. A line must be found by its whole chain, or a gap could appear at a junction.
- **Proof:** Compare the finished border arrays with a full rebuild over ten turns with conquests.
- **Size:** medium; needs a decision: no; overlaps: None in the lead's list.

### R81. Towns take more graphics memory than they need

- **You would notice:** Less memory used after a long journey over the map; safer on small laptops.
- **Where:** packages/render3d/src/settlements.ts:2768 (settlementModel, the merged shape); packages/render3d/src/geometry.ts:26 (part); packages/render3d/src/mapView3d.ts:954 (MODELS_KEPT 420)
- **Why:** Each corner takes 44 bytes: place, direction and colour as three full numbers each, plus sway and surface. Direction, colour, sway and surface fit in one byte per value, about 24 bytes a corner. The store lets go of towns by number (420), not by size, though a great city is many times a village.
- **Costs today:** Worked out: a big city of 45,000 corners is about 2 MB and the tests' limit of 90,000 is about 4 MB, so 420 kept towns can be hundreds of MB. (Whenever many towns have been seen)
- **Gain:** About 40 to 45% less memory per town, and less to send when a town is built (worked out, confidence medium)
- **Danger:** small. Colours and directions are rounded to bytes, which can shift a shade by a hair, so it needs the owner's word.
- **Proof:** Pictures side by side of ten towns near and far, by day and in snow; differences at most one shade step.
- **Size:** medium; needs a decision: yes; overlaps: Best done together with moving towns to a worker.

### R82. Far towns and armies are drawn and built in full detail

- **You would notice:** Zooming out to middle distance fills in faster and runs cooler.
- **Where:** packages/render3d/src/mapView3d.ts:70 (MODEL_DIST 90); packages/render3d/src/mapView3d.ts:1007-1027 (placeAll, reach and fine); packages/render3d/src/settlements.ts:2338 (townDetail); packages/render3d/src/armies.ts:169 (armyModel)
- **Why:** At the farthest distance where towns show as models (90), a town is about 6 to 16 pixels in radius and the reach is 156 squares (90 x 1.6 + 12), so hundreds of full towns are built and only their finest things are left out. Soldiers there are about 9 pixels high and still full figures, though a simpler set exists for Low graphics. A second, plain version of a town (walls, larger roofs, the main building) and the low figures beyond a certain distance would do.
- **Costs today:** 3.38 million triangles and 152 drawings per picture standing at middle distance at t150, recorded; the towns' share was not separated. (Every picture at middle distance)
- **Gain:** 20 to 50% of the triangles there, and most of the building time of far towns (guessed, confidence low)
- **Danger:** real. It changes what is seen; a badly chosen distance shows as popping.
- **Proof:** Pictures side by side at each zoom step for the owner to judge.
- **Size:** large; needs a decision: yes; overlaps: The drawing area probably looks at triangles too.

**Looked at, not worth listing:**

- Roads found again at every opening (route search 59 to 106 ms, roads.ts work and route) — It is spread at 3 ms a picture behind the title, so no one waits. The routes could be baked with the map if opening should get lighter still.
- The blurs at opening (boxBlur 296 to 314 ms) — Already the lead's. For the count: 13 blurs of 2.9 million samples (3 in heights.ts, 2 in relief.ts, 4 for dryness and 4 for ground colour in terrain.ts), so about 23 ms each.
- Rivers carved twice at opening and the whole world again after loading (setRivers, refreshRivers, refreshLandTextures) — Already the lead's findings 3 and 12. The part nobody reads is reported above as a finding of its own.
- Whether the store of near ground (40 blocks) is too small, so blocks are rebuilt for ever — Worked out: blocks are 32 squares and wanted within 92.4, so at most about 26 at once. It holds.
- Woods and undergrowth per block (forestFor, 36 ms in 4 s of moving near) — Built once, kept for 48 blocks, let go properly on a journey. Belongs under the shared time limit.
- River strips (rivers.ts) — Small, made once per block and kept.
- The 150 monument models and the famous buildings while opening the page — Only functions are stored; no shape is made until a town is built. Their code size belongs to the publishing or opening area.
- Tree kinds made at start-up (forests.ts KINDS, 13 small shapes) — A few dozen tiny pieces: far under a millisecond each, once.
- Ground and town photographs (groundTextures.ts, townSurfaces.ts) — Loaded once after the map shows. The page copies (about 16 MB and 8 MB, worked out from the sizes) stay in memory and could be freed, but the picture would be lost if the browser takes the graphics chip away.
- Map arrays kept both on the page and on the chip (relief texture 11.8 MB, coast texture 23.6 MB) — Could save about 35 MB, but the coast is written again when a river moves, and the browser may need them after a lost graphics chip.
- Agents (agentFigures.ts, standing.ts) — All agents share one set of shapes; places are a few dozen cheap checks. Fine.
- Famous buildings checked each new year (restage) — A short text per town, only towns whose buildings change are rebuilt.
- Planning the houses of a town (townPlan.ts) — Each house is compared with the others, but there are at most about 290; small beside the drawing.
- Dust behind marching armies — About 57 KB sent per picture, but only while something marches.
- Finding what is under the pointer (pick, groundPoint) — Once per picture at most and a simple walk over the markers; did not appear in the recordings.
- Closing the map without freeing towns — Happens only when switching between the flat and the 3D map; the whole graphics context goes with it.

**Earlier work:** Mostly yes. Pass 3 still holds: town markers are only moved when they switch to the other copy of the world, empty markers are skipped, the page's copy of a town's shape is freed after sending, and roads are drawn a little per picture. Newer code goes round these in several places. Moving rivers (17c/18a) rebuild all heights and drop all near ground and woods. Moods (17b) and siege camps (14b/18e) are built for the whole world at once instead of when seen. Monuments (19) are built from hundreds of pieces again with every town build, and one step in a town's look rebuilds the whole town. Army figures (18e) are thrown away after every step. Removed moods, camps, route previews and the woods dropped by a river change are never given back to the graphics chip, although towns and armies are. Walking agents are fine: they share one set of shapes. Religion adds nothing here except the town's faith in its look, which rebuilds a town only when the faith changes.

## 9 2D map

The 2D map is well built for sliding the camera: only one group moves, and ground pieces are painted once. But it draws the whole screen about 60 times a second even when nothing has changed, and it lays out every town, name, army and ground piece again for any small change, even the mouse crossing one square. On the owner's M4 (which uses the 3D map) this hardly shows. On computers without a graphics chip, and on GitHub's test machines, the processor does all this drawing, so it matters for weak computers and for publishing time.

### R83. 1. The 2D map draws the whole screen all the time, even when nothing has changed

- **You would notice:** On a computer without a good graphics chip: less heat and fan, a shorter wait after End turn (the drawing competes with the computer realms for the processor), and windows that react faster. Browser tests should finish sooner, so a finished change reaches the website sooner. The owner's own 3D game does not change.
- **Where:** packages/render/src/mapView.ts:203 (app.init: Pixi's own timer draws every picture); packages/render/src/mapView.ts:1537-1571 (ticker: works out whether anything changed, but only skips the layout, not the drawing); node_modules/pixi.js/lib/app/TickerPlugin.mjs (ticker.add(this.render)); packages/render/src/chartLayer.ts:43-60 (the old-chart layer: a shader over the whole world, on top of every picture)
- **Why:** Pixi draws on every screen refresh. Each still picture paints the ground, political tint, snow, fog and old-chart shader over each other, with 4 samples per pixel (antialias: true) and up to 4 times the pixels on a sharp screen. The code already knows when nothing changed (cameraMoved, layoutDirty, texturesPending, glides, snow fade, alerts), but draws anyway. Instead: take Pixi's own drawing off the timer and call app.render() only when one of those is true. Also draw after a resize (Pixi already does that itself) and after the graphics context is restored. While a siege, riot or capture mark that moves is really on the screen, keep drawing; today the marks count up to about 100 squares outside it. Finding 3 must go in first, or one leaked walk keeps the drawing on.
- **Costs today:** About 60 full pictures a second at rest (the timer in the code; no frame cap is set). The time per picture on a machine without a graphics chip was not measured. The nearest measured number is the 3D map: standing still costs about 41% of one processor core on the M4. Browser tests: 1,525 s and 1,214 s (measured), nearly all of them on this map at 1920 x 1080 with software drawing. (Every screen refresh for as long as the page is open, also during End turn and behind windows)
- **Gain:** At rest almost all of the drawing work, unless a moving alert mark is on the screen. Browser tests: perhaps 10-30% shorter (about 2-7 of the 27 minutes). End turn on a computer without a graphics chip: perhaps 10-30% shorter. (guessed, confidence high)
- **Danger:** small. Only pictures are involved; the rules are untouched. The risk is a forgotten case where the picture should have been refreshed (resize, restored graphics context, snow fade, blinking marks).
- **Proof:** The full browser suite on the 2D map; the approved screenshots; a counter test: 0 drawings during 2 quiet seconds, and at least one after each kind of change (select, order, fog, snow, resize). Then time measure-soft with the map set to 2D (it is fixed to 3D now) and one push on GitHub, before and after.
- **Size:** small; needs a decision: no; overlaps: The same idea for the 3D map (standing still costs 41% of a core) belongs to the 3D areas and is harder there, because water and flags move

### R84. 2. Moving the mouse lays out the whole 2D map again at every square, and so does every small change

- **You would notice:** On the 2D map, a smoother pointer and less stutter while moving the mouse, choosing a route or watching an army walk, above all on slower computers.
- **Where:** packages/app/src/App.tsx:2354-2357 (hoverRef: with no army selected, every new square calls showPlan); packages/app/src/App.tsx:2261-2286 (showPlan: setPathPreview(null)); packages/render/src/mapView.ts:1573-1576 (setPathPreview: layoutDirty = true, even for null after null); packages/render/src/mapView.ts:868-895 (frame: one flag redoes tiles, snow, political tint, markers, armies, agents, fog, path and causeways, then the minimap); packages/render/src/mapView.ts:640-713 (placeLabels and layoutMarkers: every name hidden, sorted, tested, shown again); packages/render/src/minimap.ts:69-96 (drawMinimapView: up to three layers of 1,440 x 512)
- **Why:** One layoutDirty flag stands for everything. In the opening view around Constantinople, 805 of the 1,516 towns are laid out (counted from the map data for 1,440 x 900). Each has its dot and name placed, its name hidden, the list sorted, collisions tested, and the winners shown again. Hiding and showing makes Pixi build its whole drawing list again (Container.visible sets structureDidChange). The minimap is then repainted although the camera did not move. The same happens for every picture while ground pieces are still being painted (texturesPending), and four or five times after each order, because armies, agents, fog and routes arrive separately. Instead: ignore null after null; keep separate flags for tiles, markers, armies, agents, fog and path; decide which names fit first and change visibility only where it differs; repaint the minimap only when the camera, snow or knowledge changed, with its layers mixed once.
- **Costs today:** A full layout is perhaps 2-6 ms on the M4 and 8-24 ms at a quarter of the speed (guessed from 805 towns). At the opening zoom a square is 10 pixels wide, so a moving mouse triggers it in almost every picture. (Every square the mouse crosses, every picture while new ground is being painted, 4-5 times per order)
- **Gain:** 70-95% of that work for mouse movement, routes and walking armies (only the changed layer is redone). Zooming still needs a full layout. (guessed, confidence high)
- **Danger:** small. Pictures only. A missing flag could leave an old name or marker on the screen.
- **Proof:** Unit test for the choice of names (same names shown as before for fixed cameras); approved screenshots; browser tests that click on towns, armies and routes; count layouts while the mouse moves over empty land (should be 0).
- **Size:** medium; needs a decision: no; overlaps: Speed pass 3 did this for the 3D map's labels and markers only; the 2D map never got it

### R85. 3. A walk that is interrupted keeps the 2D map busy for the rest of the session

- **You would notice:** In a long session on the 2D map: less heat, and no slow creeping-in of sharp ground while moving the map.
- **Where:** packages/render/src/mapView.ts:1561-1570 (setArmies: walks of armies no longer in the list are never removed); packages/render/src/mapView.ts:1010-1032 (glideAt: a walk is only removed when its army is asked for); packages/render/src/mapView.ts:1563-1570 (ticker: glides.size keeps frame() running and the warm-up waiting); packages/app/src/worker.ts:362-392 and 1981 (noteTrails: every accepted order clears trails and ghosts)
- **Why:** A walk is dropped only when layoutArmies asks for that army after it has arrived. If the army is gone from the next list, nobody asks, so glides.size stays above 0 for good. This happens when an army marches into its own town or joins another and any other order is given before it arrives (0.6-2.5 seconds), or when a walking army is destroyed or goes out of sight. From then on every picture redoes all armies and agents, builds a text key for every town (layoutArmies, line 1057) and repaints the minimap. warmOne, which prepares sharp ground in quiet moments, never runs again. Loading a save or starting a new game does not clear it. Instead: in setArmies, delete walks and armyAt entries of armies not in the new list, as setAgents already does (lines 1580-1585).
- **Costs today:** After it has happened once: all armies, agents, up to 1,516 text keys and up to three minimap layers in every picture. Perhaps 0.5-2 ms per picture on the M4, 2-8 ms on a slow computer. (60 times a second from the first interrupted walk until the page is reloaded)
- **Gain:** All of it, and the preparation of sharp ground works again. It is also needed before finding 1 can work. (guessed, confidence high)
- **Danger:** none. Only forgotten walks of armies that are no longer drawn are removed.
- **Proof:** A test: start a walk, send a list without that army, wait 3 seconds, check that no walk is left and the map is quiet. Existing march and garrison tests stay green.
- **Size:** small; needs a decision: no; overlaps: Needed by finding 1. The leak itself existed at speed-pass-3; the later agent walks clean up after themselves but share the same list

### R86. 4. The old-chart edge is worked out again after every order, although what is known has not changed

- **You would notice:** Every order shows a little sooner on both maps. The 3D map, which the owner uses, gains the same.
- **Where:** packages/app/src/App.tsx:1968-1979 (worker.fog() then setFog after every change of the game); packages/render/src/mapView.ts:1595-1616 (setFog: destroys and rebuilds everything); packages/render/src/chartLayer.ts:123-137 (setFog: knownField and beastGrid); packages/render/src/uncharted.ts:41-74 (knownField: three passes over 737,280 squares); packages/render/src/minimap.ts:45-67 (paintUnknown)
- **Why:** The fog map has three values: seen, known, never known. The parchment edge, the sea creatures and the minimap's blank areas depend only on 'never known', which only shrinks. Tax, building or recruiting change no fog at all, and most marches change only seen/known. Yet all of it is made again. On the 2D map the fog picture (1,440 x 512) and the texture are also thrown away and made again. Instead: compare the new fog with the last one. If it is the same, do nothing; if only seen/known differ, refresh only the fog picture; otherwise do the rest. A second step: knownField's column pass jumps 1,440 numbers at each step; going row by row with one running sum per column gives exactly the same bytes and suits the processor better.
- **Costs today:** Measured on the 3D map, M4: setFog 12.5-19.7 ms per order, of which knownField 11.5-17.7 ms. After End turn setFog 14-28 ms in the recordings I read. The 2D map does the same work plus one more full picture and its upload: perhaps 15-30 ms (guessed). It applies to games with historical starting maps, which are on by default. (Once per order and once per End turn)
- **Gain:** About 12-20 ms of every order that reveals no new land; a comparison of 737,280 bytes should cost under 1 ms. After End turn 10-17 ms when nothing new was discovered. (measured, confidence high)
- **Danger:** none. The same input gives the same picture. Keep one copy of the last fog (0.7 MB), and forget it when the map is made again or the title screen sets it to nothing.
- **Proof:** Unit test: knownField old against new gives the same bytes on random fogs. For the skip: compare the pictures after setFog with and without it in a played game, including a hot-seat change of player.
- **Size:** small; needs a decision: no; overlaps: The time budget lists setFog and knownField for the 3D map (section 2). One comparison in App.tsx or in the two setFog functions serves both maps. The worker could also answer 'unchanged' instead of sending 737 KB

### R87. 5. The political and faith colours are repainted for the whole view when one town changes hands

- **You would notice:** On the 2D map with the political or faith map open: a shorter hitch when a new turn appears, and after every order with the faith map open.
- **Where:** packages/render/src/mapView.ts:1627-1655 (setPolitical: all pieces thrown away); packages/render/src/mapView.ts:485-544 (politicalTexture, layoutPolitical: every piece in view painted in one picture, with no limit); packages/render/src/snow.ts:101-141 (paintPoliticalChunk: a small typed-array copy per square); packages/app/src/App.tsx:1341-1374 (faithView: the faith map is asked for on every change of the game, and a new list triggers setPolitical)
- **Why:** The colours usually differ in only a few regions, but all pieces are destroyed and painted again: 24 pieces at the opening zoom, 128-144 at the widest (counted), each of 4,096 squares, all in the same picture. With the faith map open this happens after every order, and twice after an End turn in which a town changed hands. Instead: compare the new colour list with the old. If it is the same, do nothing; otherwise repaint only pieces that contain a changed region (a list of regions per piece, made once). Write whole pixels through one 32-bit view instead of a small copy per square.
- **Costs today:** Up to 590,000 squares and 144 new textures in one picture at the widest zoom: perhaps 20-60 ms on the M4, 80-240 ms at a quarter of the speed. In colour-blind mode 1-4 times as wide and high, so up to 16 times the pixels per piece. (Every End turn in which a known town changes owner while the political map is open; every order while the faith map is open)
- **Gain:** 80-100% of it: nothing when the colours are the same, a few pieces otherwise (guessed, confidence medium)
- **Danger:** none. The same colours give the same pieces; only unchanged ones are kept.
- **Proof:** Unit test: paint all pieces fresh and through the patch, and compare the bytes. The 2D political screenshot.
- **Size:** small; needs a decision: no; overlaps: The unneeded setPolitical and setRealmColors calls with the faith map open also reach the 3D map (same App.tsx effect), so the check for equal colours helps there too

### R88. 6. Starting the 2D map does several things twice or for nothing

- **You would notice:** On the 2D map the game opens a little sooner and is less busy in the first seconds. Each browser test starts sooner.
- **Where:** packages/render/src/mapView.ts:324-326 (184 far pieces painted and uploaded); packages/render/src/minimap.ts:6-17 (drawMinimapBase paints the same 184 pieces again); packages/render/src/chartLayer.ts:102-108 and uncharted.ts:481-499 (beastAtlas: a 2,048 x 1,024 sheet of drawings made at once, also when nothing is unknown); packages/render/src/mapView.ts:1553 (setMarkers makes three sets of dot and name per town); packages/render/src/mapView.ts:333-354 (warmOne: paints all mid-level ground within one and a half screens, one piece per picture)
- **Why:** (a) The minimap base could copy the 184 far pieces already painted. (b) The sheet of drawings (8 MB, plus its copy on the graphics side) is needed only when some land is unknown, so make it at the first such fog. (c) Three copies of every town, about 4,548 dots and names with all 1,516 towns, although the widest view of a 1,920 x 1,080 screen shows each town once; layoutMarkers already makes more when it needs them. The spares also lengthen every search through Pixi's list. (d) Straight after start, 48 pieces (1,440 x 900) to 77 (1,920 x 1,080) are prepared around the view, while 24 are laid out (counted). This falls in the same seconds as the new game or loaded save; it could wait until the worker is idle.
- **Costs today:** Not measured (the time budget covers the 3D map). Perhaps 50-150 ms on the M4 for a-c, and 200-600 ms of page work spread over the first second or two for d; several times that on GitHub's machines. (Once per opened page on the 2D map; in the browser tests once or more in each of about 75 tests)
- **Gain:** 50-150 ms at opening on a fast computer, perhaps 0.3-1 s per browser test (guessed, confidence medium)
- **Danger:** small. Pictures only. Waiting longer with (d) could show blurred ground for a moment if the player moves the map at once.
- **Proof:** Compare the minimap base bytes from both ways; approved screenshots; count painted pieces and names made after start.
- **Size:** small; needs a decision: no; overlaps: The 3D map also uses drawMinimapBase, once, which is fine. Lead finding 2 (rivers twice at the start) exists here in a tiny form, see lookedAt

### R89. 7. Pixi searches the whole map for something to click at every mouse movement, and nothing uses the answer

- **You would notice:** A slightly lighter pointer on slow computers with the 2D map, also while the mouse moves over windows.
- **Where:** packages/render/src/mapView.ts:203-211 (app.init without eventFeatures); node_modules/pixi.js/lib/events/EventSystem.mjs:221-231 and 342 (listens on the whole page); node_modules/pixi.js/lib/events/EventBoundary.mjs:214-254 (hitTestMoveRecursive visits every child); packages/render/src/mapView.ts:1553 (about 9,100 children because of the three sets per town)
- **Why:** The map listens to the canvas itself and does its own hit tests. Pixi's event system is still on: for each mouse movement anywhere on the page it visits all dots, names, banners and agents, finds nothing clickable and gives up. Instead: pass eventFeatures with move, globalMove, click and wheel off, and mark the map group eventMode 'none'. One line. It also stops Pixi from setting the pointer shape beside the map's own.
- **Costs today:** About 9,100 visits per mouse movement with all 1,516 towns (4,548 dots and as many names, counted from the code). Perhaps 0.2-0.6 ms on the M4 and 1-3 ms at a quarter of the speed. (Every mouse movement on the page while the 2D map is on)
- **Gain:** All of it: up to 1-3 ms per mouse movement on a slow computer, too little to feel on the M4 (guessed, confidence medium)
- **Danger:** none. No object on the map uses Pixi's events; every listener in mapView.ts is on the canvas or the window.
- **Proof:** The browser tests that click, drag, right-click and scroll on the 2D map.
- **Size:** small; needs a decision: no; overlaps: Best done together with findings 1 and 2; small on its own

### R90. 8. The graphics setting does nothing on the 2D map: weak computers always draw at the highest sharpness

- **You would notice:** On a weak computer with a sharp (Retina-type) screen, choosing Low would make the 2D map clearly smoother, at the price of a little sharpness.
- **Where:** packages/render/src/mapView.ts:203-211 (antialias: true, resolution up to 2); packages/render/src/mapView.ts:189 (setGraphics: 'the 2D map ignores it'); packages/app/src/App.tsx:1930 (setGraphics is optional)
- **Why:** The 2D map is what computers without a good graphics chip get. It still draws up to 4 times the pixels on a sharp screen, with 4 samples per pixel, and most of the picture is square ground that gains nothing from smoothing. Instead: on Low, and on Automatic when the browser reports software drawing, use a resolution of 1 and no smoothing.
- **Costs today:** Up to 4 times the pixels of an ordinary screen in every picture, plus 4 samples per pixel (worked out from the settings). The time per picture without a graphics chip was not measured. (Every picture drawn on the 2D map on such a computer)
- **Gain:** Up to about 2-4 times faster pictures on a sharp screen without a graphics chip; nothing on an ordinary screen except the smoothing (guessed, confidence medium)
- **Danger:** none. No effect on the rules or saves, but the picture is less sharp on Low, so the owner should choose. Screenshot tests need new approved pictures if Automatic changes them.
- **Proof:** measure-soft with the map set to 2D, before and after; the owner compares two pictures.
- **Size:** small; needs a decision: yes; overlaps: Finding 1 already removes the cost when nothing moves; this one helps while the map moves

**Looked at, not worth listing:**

- Painting ground pieces in a worker (paintChunk with an off-screen canvas) — One piece per picture is already the limit, and the Phase 1 report measured worst pictures of 22-24 ms, and 23-30 ms with the processor slowed 4 and 6 times. Medium work for little that is felt; put off in finding 6 instead.
- Memory of painted ground (88 mid and 16 near pieces) — The comment says 50 + 64 MB, but Pixi also keeps each source canvas, so it may be about twice that. Those canvases are needed when Pixi uploads again after a minute unused or after a lost graphics context. Freeing them is risky and only helps the 2D map.
- Pixi throws textures unused for 60 seconds off the graphics chip, so prepared ground is uploaded again later — Each mid piece is 0.6 MB, so the later upload is short; I could not show a hitch from it.
- refreshRivers paints the far level again (mapView.ts:1660-1684), and the first game triggers it — The far level draws no rivers at all, so that repaint is pure waste, but only for the few pieces along the moving rivers. Worth one line when the file is open.
- The minimap's snow (paintSnowWorld, mapView.ts:546-550) is painted again each time the season changes — One pass over 737,280 squares once per End turn, probably a few ms (guessed). Keeping one picture per snow level would remove it.
- Snow pieces for the map (snowTexture) — Already remembered per piece and snow level; painted only the first time.
- Zooming with the wheel lays out everything for each step — Sizes and positions really change. Stretching the old layout until the wheel stops would change the look. Finding 2 makes each layout cheaper.
- The land bridge is drawn again in every layout (layoutCauseways, 21 small shapes per segment) — Very few segments in the game; covered by the separate flags in finding 2.
- Hit tests at every mouse movement (agentHit, armyHit, hitTest, mapView.ts:1388-1402) — A few hundred to 1,500 simple distance sums, probably well under 1 ms.
- App.tsx makes emblem pictures and town looks for the 2D map, which ignores them (1295-1296) — Only when owners, sieges or moods change; emblems are for capitals only. Small.
- Splitting Pixi out of the main page file for players who use 3D — App.tsx:4 imports it directly, so 3D players download and read it too. That belongs to the opening and download areas; I did not work out its share of the 6 MB.
- The fixed waits in the browser tests (waitForTimeout in most test files) — They add up, but belong to the publishing area.
- The faint 2D 'far' pieces as one single texture instead of 184 — Would save up to 144 sprites at the widest zoom; Pixi groups them already, so little gain.

**Earlier work:** The earlier passes improved the worker and the 3D map; the 2D map never got pass 3's rule that names, signs and markers are touched only when they change (finding 2). Its sliding camera, remembered ground pieces and once-painted minimap base still hold. Religion added a hole: with the faith map open, every order throws away all political colours (App.tsx:1371-1374), on both maps. Wonders added only a gem after a town's name, which is harmless. Walking agents clean up their own walks, but armies do not (finding 3), and that leak was already there at speed-pass-3. Migration touches nothing here. The old chart over unknown land made each order dearer on both maps (finding 4).

## 10 opening

Opening takes about 1.5 s on later visits. Most of it is the 3D map being built (another helper's area), but about 165-180 ms is the page waiting for the game worker before it starts the map, and it does not need to wait. Another 50-120 ms goes on fetching files one after another, checking data the build already checked, and probably unpacking map files on the page. The rest of the area is sound: compiling the 6 MB scripts, the settings and rules look-ups and the font handling cost little.

### R91. The page waits for the game worker before it starts on the map

- **You would notice:** The title screen, and the moment it answers clicks, come about a sixth of a second sooner at every opening.
- **Where:** packages/app/src/main.tsx:39-62 (loadMap().then(async ... await worker.init)); packages/app/src/worker.ts:1879 (init); packages/app/src/App.tsx:1010-1023 (startGame)
- **Why:** App is drawn, and the 3D map started, only after worker.init has answered. init itself is tiny, but its answer waits until the worker has loaded 6 MB of script, checked all data and built the world. The page does nothing in that time. App uses no result of init, and messages to the worker are handled strictly in the order sent, so newGame would still run after init. Instead: send init without waiting, draw App at once, and keep the catch that shows the 'could not load' text. The map layers are copied when the message is sent, so later changes by the page (river courses) cannot reach the worker.
- **Costs today:** Measured (docs/speed4/budget/w-open.json, init sent and answered): 167, 168, 169, 170, 173, 177 ms on later visits; 223, 225, 238 ms on first visits. (Every opening and every reload (scenario change, new version, a guest's page back in an online game))
- **Gain:** 140-175 ms of about 1,530 ms on later visits, 180-235 ms on first visits. Worked out: the worker still has about 400 ms to do (boot, then newGame 226-257 ms), but the page is then busy with the map for about 760 ms, so it stays hidden. If the map becomes much faster, the worker becomes the slower side and the gain shrinks. (worked out, confidence high)
- **Danger:** small. Same calls in the same order, so the rules see no change. The only new case is a worker that fails to start: the error would appear a moment after the title instead of before it.
- **Proof:** Compare the order of worker calls before and after (init, newGame, setColourBlind). Compare the state fingerprint of a new game with a fixed seed. Make init throw once and check that the 'could not load' text still shows.
- **Size:** small; needs a decision: no; overlaps: Adds to the lead's findings 2 and 3 (rivers, boxBlur), which shorten the map work that follows.

### R92. The opening files are fetched one after another

- **You would notice:** A new player on an ordinary line sees the title and the 3D map sooner; the owner saves a few hundredths of a second at each opening.
- **Where:** packages/app/index.html:18-21; packages/app/vite.config.ts:111-125; packages/app/src/main.tsx:30 (new Worker); packages/app/src/mapData.ts:58 (loadLandShape); packages/app/src/App.tsx:1059-1064 (make)
- **Why:** The built page asks early only for the main script, the style sheet and five 2D-library parts. The worker is asked for when the 6 MB main script has run, the 3D map script when the worker has answered, and the three land files when the 3D script has arrived. On the first visit in w-open.json these requests start at 8, 243, 505 and 565 ms. Instead: a very small first script, or hints written by the build, that starts the worker and asks for the tiles, the 3D script and the three land files at once (the last four only when the 3D map is chosen).
- **Costs today:** Measured between the worker's answer and the start of map building: 74-81 ms on first visits, 25-42 ms on later ones, with the server on the same Mac. On a real line, each step adds its own waiting time and the network stands idle while the page computes. (Every opening; mostly felt on a first visit)
- **Gain:** 20-40 ms on later visits (worked out from those gaps). On a first visit at 20 Mbit/s, perhaps 0.3-0.6 s (guessed: idle network while the page and worker compute, plus 3-4 round trips). (worked out, confidence medium)
- **Danger:** none. The same files, only asked for earlier. The addresses must be the exact hashed names and request kind, or a file would be downloaded twice.
- **Proof:** Check that each file is requested once and that the 2D setting still fetches no 3D files. npm run measure-startup -- --slow-net before and after.
- **Size:** medium; needs a decision: no; overlaps: Independent of the finding above; together they remove both gaps before the map.

### R93. The game data is checked twice at every start and carries source notes nobody can read

- **You would notice:** A slightly faster opening, a lighter download, and less memory in long sessions.
- **Where:** packages/app/src/staticData.ts:162-253 (all the .parse calls); packages/sim/src/data/schemas.ts:76 (fieldProvenance); packages/app/src/App.tsx:338 (settlementView); packages/app/vite.config.ts:95-109 (pageWithoutLanes)
- **Why:** validate-data checks every file before publishing, yet the page and the worker both check everything again at each start. Both also carry the per-field source notes of all towns: 9,122 records, 1,084,212 characters. In the page and worker code only App.tsx:338 touches them, copying them into a view; the town window shows only the town's own note. Files that are objects rather than lists (balance, tile facts, English texts, and regions with 49,539 sea lanes in the worker) are written into the script as JavaScript, which browsers read more slowly than JSON text. Instead: one data file made at build time, already checked, without the per-field notes, read as JSON by both threads. It must hold the checker's output, not the raw files, because checking puts the fields in the schema's order. A one-line first step is Vite's json.stringify setting.
- **Costs today:** Checking: 43-48 ms on the page and 50-57 ms in the worker (measured, time budget section 4, recorded). Size: per-field notes are 1.08 of 6.0 MB in each script (counted). (Every opening, in both threads)
- **Gain:** 40-50 ms on the page, all of it in the waiting path (measured share). 50-60 ms in the worker, felt only while the page waits for it or on slow machines. Memory: some 10-25 MB over both threads (guessed: the scripts contain letters outside Latin-1, so the browser probably keeps their text at 2 bytes a character). Download: about 0.4-0.5 MB of 2.0 MB compressed if one data file serves both threads (worked out from gzip sizes). (measured, confidence high)
- **Danger:** small. Content or field order could change if the file were made from the raw data. Source notes shown in the encyclopedia and town window must stay on the page.
- **Proof:** A test that compares the text of every exported list, field order included, between today's staticData and the baked file. Then compare the fingerprints of all three stored 150-turn games (docs/speed4/hashes).
- **Size:** medium; needs a decision: no; overlaps: Building in vite.config.ts touches publishing. The check of a loaded save (57-96 ms) is separate.

### R94. Map files are probably unpacked on the page's own thread on the real website

- **You would notice:** The opening on the real website is likely a little slower than the lead's timings show; this would remove that extra.
- **Where:** packages/app/src/mapData.ts:13-15 (loadMap); packages/app/src/mapData.ts:50-55 (loadBytes); packages/app/sw/sw.js:22-32 (store)
- **Why:** Three map files are stored gzipped. The test server used for the timings (vite preview) labels .gz files as compressed, so the browser unpacked them itself: w-open.json shows them arriving at full size. As far as I know GitHub Pages sends .gz files as plain files, so the page unpacks them in JavaScript. I did not check the live site. Instead: let the offline store (sw.js) keep the unpacked copy; mapData.ts already accepts both forms, so later visits need no page change. First visits could use the browser's own unpacker.
- **Costs today:** 19.2 MB unpacked: tiles 4.42, relief 2.95, coast 11.80 (counted). At the speed fflate reached on a turn-150 save (5.08 MB in 19.2 ms, recorded, p-load-150.json) that is about 72 ms, all on the page and in the waiting path. Worked out, and only if the live server behaves as I believe. (Every opening with the 3D map on the real website (tiles only on 2D))
- **Gain:** 45-75 ms per later visit; nothing if GitHub Pages already labels the files (worked out, confidence medium)
- **Danger:** small. The bytes are the same. The offline store grows by about 17 MB.
- **Proof:** First look at the content-encoding header of tiles.bin on the live site. Then compare a checksum of the decoded layers from both paths, and run the offline and update browser tests.
- **Size:** small; needs a decision: no; overlaps: Coast and relief also feed buildHeights (3D helper). If the land is baked, these files change anyway.

### R95. After an update, the old version starts first and is then thrown away

- **You would notice:** The first opening after each published change would no longer start twice.
- **Where:** packages/app/src/pwa.ts:46-55 (useStoredUpdate); packages/app/src/main.tsx:14 (registerPwa) and 39 (loadMap)
- **Why:** When a stored new version is waiting, the page tells it to take over and reloads. This starts only after the 6 MB main script has run, and nothing waits for it: the old version goes on to start its worker and build the 3D map. Map building holds the page for about 760 ms from about 300 ms on; if the takeover message arrives in that time, the reload waits until the map is done. Instead: look for a waiting version in parallel with loading the map, and if there is one, keep the loading picture and do not build the map until the reload. If another tab is open the new version says so, or a short time limit passes, and the game starts as now.
- **Costs today:** At least the script start, about 90 ms on later visits (measured, w-open.json), and up to about 1.1 s if the reload lands behind map building (worked out from the same rows). Not timed directly, and I did not verify which case is usual. (The first opening after each published version that the browser has already stored)
- **Gain:** 0.1-1.0 s on those openings (guessed, confidence medium)
- **Danger:** small. No game is running yet. A wrong wait could hold the start, so a time limit is needed.
- **Proof:** Extend tests/e2e/update.spec.ts: the old page must not build a map when an update is waiting, and must still start when a second tab is open.
- **Size:** small; needs a decision: no; overlaps: Came with commit 8c4772f of 28 December 2026.

### R96. Continue is held for 1.5 seconds on purpose, and the save is read only after the click

- **You would notice:** Continue could show the game in well under a second instead of at least 1.5 s.
- **Where:** packages/app/src/App.tsx:4071 (onContinue); packages/app/src/App.tsx:3587-3594 (withLoading); packages/app/src/App.tsx:2995 (doLoad)
- **Why:** withLoading(..., 1500) keeps the loading picture up for at least 1.5 s, like the 1.8 s for New game that the lead noted. While the title is on screen the worker has nothing to do, yet unpacking, checking and fingerprinting the autosave start only at the click. Instead: read the newest autosave in the background while the title shows, keep the result, use it if Continue is clicked, and drop it if the save changes. Then lower the minimum time.
- **Costs today:** 1.5 s minimum (read from the code). The work itself is 698 ms at turn 150 and 1,011 ms at turn 400 (measured, time budget section 4). (Every time a campaign is continued, the owner's usual way in)
- **Gain:** 0.5-0.8 s from lowering the minimum alone (worked out: 1.5 s less the measured work). Reading ahead takes a further 250 ms (turn 150) to 460 ms (turn 400) out of the work (worked out from the recorded unpacking, checking and rules parts), but is not felt while the minimum stays. (worked out, confidence high)
- **Danger:** small. The same function on the same bytes gives the same game. The prepared game takes memory while the title shows, and must not be used if the autosave changed.
- **Proof:** Fingerprint after Continue equal with and without reading ahead, for the turn 5, 150 and 400 saves.
- **Size:** medium; needs a decision: yes; overlaps: Lead findings 7, 12 and 14 (double fingerprint, New game's minimum, rivers after loading).

### R97. The first visit is heavier than it needs to be

- **You would notice:** New players download roughly half a megabyte less before the map shows.
- **Where:** packages/app/src/global.css:8-13 (Alegreya); packages/render3d/assets/terrain/mountains.bin; packages/app/src/App.tsx:3-15 (import from @anno/render); packages/render3d/src/terrain.ts:8, water.ts:5, mapView3d.ts:19-26
- **Why:** Alegreya is sent as a 425,288-byte TTF; its text compresses to 170,944 bytes with brotli, which is roughly what the WOFF2 format would give. mountains.bin is sent at 524,288 bytes and gzips to 254,329. The 2D map library is loaded by everyone: the page takes only a drawing function and four colours from @anno/render, and the 3D map a few helpers. Instead: ship WOFF2 (keep the TTF for the font test), gzip mountains.bin like its neighbours, and load the 2D map only when it is used.
- **Costs today:** Fonts and mountains counted as above. The 2D library is about 214 KB in five parts preloaded by the page (63 KB compressed, counted) plus an estimated 300 KB inside the main script (guessed from the readable build). (First visits; the 2D library again whenever its parts or the main script change)
- **Gain:** About 0.5 MB before the map, 0.2 s at 20 Mbit/s. A few ms of start-up at most on later visits. (worked out, confidence medium)
- **Danger:** none. Same letters, same bytes after unpacking, same 2D map. The switch to the 2D map when 3D fails must still work, also offline.
- **Proof:** packages/app/src/fonts.test.ts on the TTF, equal bytes after unpacking, a screenshot of the title, and the 2D map tests offline.
- **Size:** medium; needs a decision: no; overlaps: Making WOFF2 needs a one-off conversion tool, not a package in the game.

**Looked at, not worth listing:**

- Compile time of the 6 MB scripts and the browser's code cache — Already small: 'reading code' is 3.8-4.7 ms on the page in p-open.json. The page's first long task is 53-55 ms on later visits, most of it the data checks.
- Everything is asked twice when the title opens (App.tsx:1941-1946, setColourBlind then view()) — Real but small: stories, advisor, armies, agents and fog are asked a second time and answered in about 20-45 ms after the title shows. Easy fix: fetch the view again only when the colour-blind setting is on or has changed.
- The worker's distances between every pair of towns at the first newGame (reach.ts, nearOf) — 54-61 ms recorded, but in the worker while the page is busy, so not felt today. If the map gets much faster: only 1.14 of 2.30 million pairs lie within the row distance that can matter (counted), so a row test would halve it with the same result.
- placeRoyals and raiseGuard copying all towns per royal (posts.ts:202) — 44-59 ms recorded, hidden in the worker at opening and behind New game's 1.8 s minimum.
- buildWorld's trade links and sea lanes — 51-55 ms recorded in the worker, hidden like the above. Could go into the baked data file later.
- Snow tiers worked out at each start (climate.ts, snowTiers) — 11-14 ms recorded on the page. Could be baked with the map; worth adding only if the map file is changed anyway.
- Sea lanes packed as numbers — 1,289,150 characters could become 297,234 bytes, but compressed that is 257 against 184 KB and it is worker-only. Part of the data finding at most.
- worker.init copies the map (about 6.6 MB) — One copy, a few ms, once per page. Passing it over instead would take it from the page, which needs it.
- The offline store fetching 67 files after the first start — It starts when the map is ready, only on first visits and updates. Unchanged hashed files are copied from the earlier store, not downloaded.
- Loading pictures refreshed from the network at each start (sw.js:86-96) — One picture in the background, after the stored copy is shown. It delays nothing measurable on later visits.
- The 150 monument models inside the 3D map script — About 666 KB of 2.7 MB in the readable build, always loaded. Loading them by region is possible, but belongs to the 3D and monument helpers.
- The monument card pictures — Already loaded by region when first shown (packages/ui/src/monuments/load.ts).
- Building the 3D map in pieces or in another worker, so the title answers during it — The largest part of opening (822-881 ms recorded), but it belongs to the 3D helper.

**Earlier work:** The earlier passes hold here. The world is still built once and the map only added to it (withMap); steps between towns are still worked out on demand (stepsFrom); the sea lanes are left out of the page's copy, confirmed in the built file; starting treaties still use the neighbour lists. Newer parts make the start heavier without going round those rules. Faith and monument data joined the lists that both threads check, and data/ grew by 375 KB since speed-pass-3. Phase 18a added the coast and mountain files, 12.3 MB unpacked, loaded one step later than they could be. The automatic use of a stored update (28 December 2026) starts after the main script and does not hold back the old version's start.

## 11 saves and long games

A long campaign slows down mainly because of the dead: 14,240 of 16,911 people at turn 400 (84%), about 5.9 of 7.0 MB of people. They are copied after battles and story choices, listed again for every 'who serves this realm' question, walked many times each New Year, and fingerprinted and packed in every save. The rest of the state levels off after about turn 200 (towns 1.5 MB, armies 0.3 MB). Saving and loading are sound but run in one uninterruptible piece (165 ms at turn 150, 292-337 at turn 400). The measured saves are also lighter than the owner's, because the test games hold no 20-turn order log and no news ledger. The Chronicle, Hall, digest and ledger are already fine. On a straight line, turn 1,000 would have about 39,000 people and an 18-19 MB state. Findings 1-5 remove most of that growth without touching results or the save format.

### R98. Every battle copies the list of everyone who ever lived

- **You would notice:** End turn gets slower as a campaign ages, although there are fewer realms and orders. This removes the largest part of that growth.
- **Where:** packages/sim/src/characters/posts.ts:425-428 (afterBattle, setCharacter); packages/sim/src/turn.ts:268 (applyCommandsStep calls afterBattle); packages/sim/src/events/story.ts:164 (applyStoryEffect, 'trait'); packages/sim/src/turn.ts:942 and 982 (resolveTurn copies all people every turn, New Year or not, then drops the lookup); packages/sim/src/indexes.ts:269 (charactersOf); packages/ai/src/militaryAi.ts:310 (each planned order gets a fresh batch); packages/sim/src/characters/posts.ts:339, religion/holyWar.ts:1030, religion/faith.ts:977 and 986, diplomacy/deals.ts:550, agents/agents.ts:725 (same pattern, rarer)
- **Why:** When one general gains a trait, the whole record of people (16,911 at turn 400) is copied. The copy is not announced to the lookups: no code anywhere uses replacedOne or sameKeysAs for people. So the next charactersOf lists, orders and compares all of them again. Pass 3 fixed exactly this for towns, armies and agents, never for people. Do instead: (a) announce single changes with replacedOne or replacedInPlace; (b) let the turn's and the planners' command batch own one copy of the people record and edit it in place, as with towns and agents; (c) on a turn without New Year, hand on the unchanged record at turn.ts:942; (d) let the realm lookup hold only the living. Both users of charactersOf (courtAi.ts:100, diplomacyAi.ts:147) skip the dead themselves, so ids and order stay the same.
- **Costs today:** Measured, average per turn, turns 401-420: copying inside afterBattle 25 ms, charactersOf 31 ms, applyStoryEffect 11 ms (part of it copying): about 65 of 600 ms. Turns 151-174: 16 + 20 + 6 = about 43 of 697 ms. Turns 1-60: about 5 ms. (After every battle that changes a general, every story choice that gives a trait, and at every end of turn.)
- **Gain:** 45-60 ms per turn at turn 400 (8-10%), 25-38 ms at turn 150 (4-5%), about 100-140 ms at turn 1,000 (straight line with the number of people) (worked out, confidence high)
- **Danger:** small. Same ids in the same order, no random draws moved. The risk is editing a record someone else still holds; the rules of ARCHITECTURE §28 and the verify mode exist for this. A chain of announced copies keeps the older ones in memory until the turn ends.
- **Proof:** Fingerprints for 150 turns on 3 seeds and 420 turns from late-400, plus the test suite with verify mode on, which works every carried lookup out again and compares.
- **Size:** medium; needs a decision: no; overlaps: Lead no. 6 (charactersOf), which names the lookup but not the copies or the causes.

### R99. New Year goes through the dead again and again

- **You would notice:** New Year turns (every second turn) are the slow ones; part of the difference disappears, and it stops growing over the centuries.
- **Where:** packages/sim/src/characters/life.ts:690 (yearlyLife, ids: four full listings of everyone); packages/sim/src/characters/life.ts:434 (childrenIndex, built at 654, 743, 773, 846 and 864); packages/sim/src/characters/life.ts:846 (familyIndex builds a children index that is thrown away); packages/sim/src/characters/life.ts:814 and 584-600 (chooseSuccessor calls expectedHeir without an index, so each succession walks everyone and may build another children index)
- **Why:** The steps for deaths, marriages, births and traits each list all people and skip the dead one by one. The list of children per parent is built five times a year for all people, with every family sorted, and again for successions by birth order. Do instead: one list of the living and one list of children per parent, made once at the start of the year, with newborns and new spouses added in their place; pass both to every step and every succession. The children list should hold ids, not people, because people are replaced as they change. Line 846 only needs the grouping by realm.
- **Costs today:** Measured, New Year turns 402-420: yearlyLife 72 ms, of which childrenIndex 18, chooseSuccessor 13 (some of it childrenIndex); sortedIds in the whole turn 27 ms against 5 on other turns. At turn 150 childrenIndex is 7.5 of 64 ms. (Every New Year: every second turn at two turns a year.)
- **Gain:** 25-40 ms per New Year turn at turn 400 (4-6% of that turn), 10-15 ms at turn 150, about 60-90 ms at turn 1,000 (worked out, confidence high)
- **Danger:** small. Order matters here: random draws follow the sorted ids. Newborns get ids that sort into the middle of the list, so they must be put in their sorted place, and each step must see the same people as today (births see spouses made in the same year).
- **Proof:** Fingerprints for 150 and 400 turns on several seeds; in verify mode build the old lists too and compare.
- **Size:** small; needs a decision: no; overlaps: Lead no. 9 (New Year turns are slower); this explains part of it.

### R100. The save blocks everything while it is made

- **You would notice:** After a new turn the map, the panels and your first click answer at once, even late in the game, while the save finishes in the background.
- **Where:** packages/app/src/worker.ts:2358-2383 (save); packages/app/src/worker.ts:453 (currentHash); packages/app/src/App.tsx:1839 (finishTurn asks for it before the screen's questions)
- **Why:** The worker does fingerprint, text and compression in one piece and answers nothing meanwhile. The lead's no. 4 (ask later) helps the map, but a click during those 165-337 ms still waits. Do instead: take hold of the state and of copies of the lists at once (states are replaced, never edited), then work in pieces of about 10 ms, letting waiting questions through in between: the fingerprint part by part (its running value kept per run, not in shared variables), and the compression with fflate's own Gzip class, already in the bundle, which makes one ordinary gzip file that gunzipSync reads. Alternative for the compression: fflate's asynchronous gzip, which runs on another processor core.
- **Costs today:** Measured: the save takes 165 ms at turn 150 and 292-337 ms at turn 400, and the page's 11 questions come back only after 162-504 and 284-551 ms. The owner's real saves are heavier (see the finding about orders). (Every turn, and every save by hand.)
- **Gain:** Up to 150-330 ms sooner for the map and any click just after a turn; the total work stays the same (worked out, confidence high)
- **Danger:** small. The save must hold exactly the turn it was asked for even if orders or another End turn come in between. The state is safe because it is never edited; the log, ledger, Chronicle and scars must be copied at the start (makeSave copies them today).
- **Proof:** The unpacked text of old and new saves of the same state must be identical; a test that gives orders and ends a turn while a save is under way; load every such save and compare fingerprints.
- **Size:** medium; needs a decision: no; overlaps: Lead no. 4 (order of the questions). Do that first, it is one line; this one also covers clicks.

### R101. The fingerprint spells out the dead again every turn

- **You would notice:** Shorter saves after each turn and quicker loading late in the game; less heat over a long session.
- **Where:** packages/sim/src/hash.ts:69-93 (h0-h3, feed, feedText); packages/sim/src/hash.ts:117-164 (walk); packages/sim/src/util/sortedIds.ts:14-29 (sortedIds, called for each of 81,275 objects)
- **Why:** The fingerprint reads the whole state letter by letter: about 9.6 million letters at turn 400, so 13-16 billionths of a second each (worked out from 124-157 ms). For every person it also sorts the same 17 field names three times over (person, abilities, traits) and keeps 25,777 remembered key lists alive for objects with more than 8 fields. Three fixes with the same answer: (1) keep the running value in local variables inside the letter loop and write it back at the end; (2) remember the finished text of a person who has died, by the person object, and feed it in one go: the dead are 62% of the text and never change; (3) reuse the sorted field names of the last object with the same fields. Alternative: a small hand-written WebAssembly loop, which can multiply 64-bit numbers directly.
- **Costs today:** Measured: 64-67 ms per save at turn 150, 124-157 ms at turn 400. Loading: 129 and 248 ms for two rounds. Straight line: about 250-300 ms at turn 1,000. (Every autosave, every load (twice, lead no. 7), every online turn on every laptop.)
- **Gain:** 40-60% less at turn 400 (50-90 ms per save), 25-40% at turn 150 (guessed, confidence medium)
- **Danger:** small. The answer must stay the same to the last digit, or old saves would be refused. Remembering text by person object is right only while a dead person's record is replaced and not edited. About 6 MB of extra memory for the remembered text at turn 400.
- **Proof:** The existing test compares hashState with the two-step form on random values and real games; add the fixture saves v1-v29, late-150 and late-400. In verify mode write the remembered text afresh and compare.
- **Size:** small; needs a decision: no; overlaps: Lead no. 7; IDEAS.md 'Speed pass 2 leftovers: a faster hash with the same output'.

### R102. Every save carries 20 turns of everyone's orders, and memory keeps them all

- **You would notice:** Saves about a third to a half smaller in the busy middle of the game, quicker saving and loading, and less memory in long sessions.
- **Where:** packages/app/src/worker.ts:1850 (resolveTurn, log.push, never trimmed); packages/sim/src/save.ts:664 and 698 (RECENT_LOG_TURNS, makeSave); packages/sim/src/save.ts:1254-1265 and 1294 (knownOrders checks every order, then SaveFileSchema checks each of them again); packages/app/src/worker.ts:2314 (snapshot also sends them to a joining player)
- **Why:** The orders are only for bug reports; the game reads them back solely to save them again, and they cannot be replayed from the save alone because the starting state is not in it. Three separate costs: text and compression in every save; every order checked twice when loading; and the worker's list keeps all turns of the session although only the last 20 are ever used. Do instead: cut the list to 20 when a turn is added (no visible change at all); check each order once when loading; and, if the owner agrees, write an empty list, or only the last turn. An empty list is already valid in today's format, so old and new saves both load.
- **Costs today:** Counted in the owner's exported save of turn 44 (Denmark): 9,319 orders, 1,001 KB of text beside 2,187 KB of state (31% of the file), 184 KB packed beside 265 KB. Measured by the lead: about +33 KB packed per turn. Measured: 991 orders a turn around turn 150, 552 around turn 400. So a real turn-150 save is about 1,340 KB, not 680 (worked out), and carries about 2.2 MB of extra text. (Every autosave, every load, every player joining online; the memory grows every turn of a session.)
- **Gain:** Packing 30-60 ms shorter at turn 150 and 15-30 at turn 400; loading perhaps 50-120 ms shorter; about 0.2-0.4 MB of memory per turn played (20-40 MB in 100 turns) (guessed, confidence high)
- **Danger:** none. The list is outside the state and its fingerprint. The only loss is a record that could help to look into a reported mistake.
- **Proof:** State fingerprints unchanged; save and load tests; a save written with the empty list loads in yesterday's version too.
- **Size:** small; needs a decision: yes; overlaps: Lead no. 9, which I confirm (nothing in the game reads it, not even a debugging replay from a save). New here: the memory that never shrinks, the double check on loading, and the owner's real numbers. Trimming the memory and checking once need no decision; only leaving orders out of the save does.

### R103. Continue is held on the loading picture for 1.5 seconds

- **You would notice:** Continue from the title would open the game about half a second to 0.8 seconds sooner.
- **Where:** packages/app/src/App.tsx:4071 (onContinue: withLoading(() => doLoad(AUTOSAVE), 1500)); packages/app/src/App.tsx:3587 (withLoading)
- **Why:** A minimum showing time of 1,500 ms is set for the loading picture. The load itself is done in less, and the rest is waiting on purpose. Do instead: hide the picture when the map has drawn its first frame, or lower the minimum (say 600 ms) so that it does not merely flash.
- **Costs today:** The load is ready after 698 ms (turn 150) and 1,011 ms (turn 400) (measured); the picture stays until 1,500 ms (read in the code). (Every time the owner continues their campaign from the title.)
- **Gain:** 0.5-0.8 seconds per Continue (worked out, confidence high)
- **Danger:** none. Only the showing time of a picture. The work just after loading (up to 2.3 s, in pieces) would become more visible.
- **Proof:** Time from the click until the picture goes, before and after.
- **Size:** small; needs a decision: yes; overlaps: Lead no. 12 names only the 1.8 s for New game; this is the same function with another number.

### R104. Every save file is read in full just to show its name

- **You would notice:** The title screen, the Load window and the Save window open without reading tens of megabytes; most noticeable with many named saves.
- **Where:** packages/app/src/saves.ts:83-88 (listSaves: getAll, then drops the bytes); packages/app/src/App.tsx:3550 (title: reads all saves to show the date of one autosave); packages/app/src/App.tsx:830 (Save window: needs only the names); packages/app/src/App.tsx:2888 (openLoad: the window waits for it); packages/app/src/App.tsx:3039 (doDelete reads all again)
- **Why:** The browser's store can only return whole records, so listing the saves loads every packed game into the page's memory. Do instead: on the title read only the newest autosave; for the Save window ask only for the names (getAllKeys); for the Load window keep a small second table with name, turn, date and fingerprint, written together with each save and filled once from the existing saves.
- **Costs today:** One read of a 0.7-1.4 MB save takes up to 16 ms (measured during autosaves). Five autosaves of 1.3-2 MB are 7-10 MB, so about 40-80 ms; with 30 named saves about 40-50 MB and perhaps 250-500 ms (worked out; how many saves the owner keeps is not known). (Each time the title shows, the Load or Save window opens, or a save is deleted.)
- **Gain:** 40-80 ms with autosaves only, 0.2-0.5 s with 30 saves, and the memory peak gone (guessed, confidence medium)
- **Danger:** small. The files themselves are untouched. A second table must never disagree with the saves: write both in one transaction and rebuild it if a name is missing.
- **Proof:** Tests that the list shown equals today's list after saving, overwriting, deleting, autosaving and upgrading a browser with old saves.
- **Size:** small; needs a decision: no; overlaps: None known.

### R105. Online: the host's new turn waits for the fingerprint

- **You would notice:** In an online game the host sees the new turn a little sooner after the last player ends the turn.
- **Where:** packages/app/src/net/session.ts:544-547 (host: awaits engine.hash() before hooks.resolved); packages/app/src/net/session.ts:913-926 (guests already show the turn first); packages/app/src/worker.ts:2302 (sharedHash, not remembered); packages/app/src/worker.ts:453-460 (currentHash for the save, worked out again)
- **Why:** The host works out the whole fingerprint, to compare laptops, before showing the turn. Then the autosave works out nearly the same one again, because it differs only in whose turn it is. Do instead: show the turn first, as the guests do, and work out the fingerprint afterwards but still inside the queue, before the next order. Both fingerprints can share one walk: the state's parts are read in alphabetical order, and everything before 'meta' (people, armies, agents: about 7.7 of 9.4 MB at turn 400) is the same for both.
- **Costs today:** Worked out from the measured fingerprint times: 64-67 ms at turn 150 and 124-157 ms at turn 400 before the host's turn shows, and once more on every laptop for the save. (Every online turn.)
- **Gain:** 65-155 ms sooner on the host's screen; 40-120 ms less work per laptop per turn from sharing the walk (worked out, confidence high)
- **Danger:** small. A guest's fingerprint may arrive before the host's own is ready. Today's check at line 638 skips the comparison when the host has none, so it must be done late instead of left out.
- **Proof:** The multiplayer tests, plus one where a guest's fingerprint arrives first and differs: the guest must still be sent the game again.
- **Size:** small; needs a decision: no; overlaps: Probably the online helper's area.

### R106. Old saves are fingerprinted once per version step

- **You would notice:** The first load of a campaign after an update that changes the save format is quicker, above all for saves several versions old.
- **Where:** packages/sim/src/save.ts:1277-1293 (readSave); packages/sim/src/save.ts:721-1239 (each of the 29 migrations ends with hashState(migrated))
- **Why:** Every step from one save version to the next works out the fingerprint of the whole state, though only the last one is used. A save from pass 3 (format 23) takes 7 steps: 1 check of the original, 7 for the steps, 1 at the end and 1 after loading = 10. Do instead: the steps leave the fingerprint out and readSave works it out once after the last step. The check of the original, which catches damaged files, stays.
- **Costs today:** 10 fingerprints of 65 ms (turn 150) to 124 ms (turn 400) = 0.65-1.2 s for a format-23 save; 4 of them (0.26-0.5 s) for a save one version old (worked out from measured fingerprint times). (Once per old save and update; the next autosave is in the new format.)
- **Gain:** 0.45-0.9 s for a format-23 save, 0.07-0.25 s for one version old (worked out, confidence high)
- **Danger:** small. Touches loading of the owner's precious saves, but the state that comes out is the same; only a number used for a check is worked out once.
- **Proof:** The 29 fixture saves must give the same state and fingerprint as today, and a deliberately damaged old save must still be refused.
- **Size:** small; needs a decision: no; overlaps: Lead no. 7 (a current save is fingerprinted twice).

### R107. Let long-dead people nobody can meet again leave the game

- **You would notice:** Saves, loading and turns stay lighter in a 1,000-turn campaign. Distant relatives dead for generations would no longer be kept.
- **Where:** packages/sim/src/state.ts:89-90 (characters: 'the dead stay for the family tree'); packages/sim/src/characters/life.ts:469-497 (primogenitureOrder: up to 6 generations up, all descendants); packages/sim/src/characters/life.ts:653-676 (courtCircle: the ruler's parents and their children); packages/app/src/workerCourt.ts:157-190 (courtView: 2 generations up, 3 down); packages/app/src/chronicle.ts:558-592 (chronicleView: name, birth, death and traits of rulers and family)
- **Why:** The dead are needed in four places: inheritance by birth order looks through dead ancestors and their lines, the court circle uses the ruler's dead parents, the family window shows them, and the Chronicle takes rulers' dates and traits from them. All other code only skips them. I marked as needed: the living, their parents and spouses, and every relative of today's rulers and heirs within 6-7 generations, with all descendants. The rest could go each New Year, after the few facts the Chronicle needs are kept with its entries. The other findings already take away most of the time cost; this one keeps the file and the memory small.
- **Costs today:** Counted in the test saves: 1,292 of 6,975 people (0.5 of 5.0 MB) at turn 150 and 6,193 of 16,911 (2.6 of 9.4 MB) at turn 400 could not be reached by any of the four uses. (Weighs on every save, load and New Year.)
- **Gain:** Save and load work 25-28% less at turn 400, 10% at turn 150, perhaps 40-50% at turn 1,000 (state about 10-11 instead of 18-19 MB) (worked out, confidence medium)
- **Danger:** real. Changes the state, so every fingerprint changes and a new save format is needed. If a needed person went, an heir or a family tree could differ.
- **Proof:** Play the same game with and without it for 400+ turns and compare rulers, heirs, towns and treasuries each turn (only the set of people may differ); a migration with a fixture save; the Chronicle's text the same.
- **Size:** medium; needs a decision: yes; overlaps: Do the findings on battles, New Year and the fingerprint first; what is left to gain here is mostly file size and memory.

**Looked at, not worth listing:**

- Four older autosaves rewritten every turn, and the newest read back (saves.ts:118-130) - lead no. 8 — Agreed. For the owner it is 7-10 MB of disk writes a turn (5 x 1.3-2 MB, worked out). The recorded run at turn 400 had no older autosaves yet, so it wrote only one. Mostly off the page's main thread. Writing over the oldest slot instead changes what 'autosave' means at Continue, the title, recovery and the slot names.
- Compressing the dead once and joining the ready pieces to the rest each turn — Possible without a new format, and could halve packing at turn 400 (guess). But joining gzip pieces by hand is delicate for precious saves, and once the save runs in small pieces it only saves heat.
- The ledger of the last 100 turns in every save — The test saves have none, so its weight is unknown. It holds every realm's battles, sieges, riots and successions; my guess is 100-200 lines a turn, so 1-3 MB of text after 100 turns, which packs well. Worth one count by the lead before anything is done.
- Opening the ledger: all lines sent and dated again (worker.ts:2413) — 31 ms measured with a few turns of lines. Perhaps 60-100 ms with 100 full turns (guess); sending the newest first would fix it if the count above is high.
- addLedger copies and filters the whole ledger each turn; contactsOf per realm (worker.ts:2385-2411) — 0-7 ms measured. Lead no. 11 already covers waiting for it.
- The Chronicle over 500 years: recording, chronicleView, text, window — One event pass a turn; the window opens in 24-53 ms today. About 25 reigns and at most 500 short paragraphs at the end of a campaign.
- Hall of Chronicles: listHall reads whole Chronicle pages (saves.ts:60-65) — Same fault as listSaves, but only a few entries and a window rarely opened.
- digest.ts and chronicleText.ts — Work on one turn's lines, or only while a window is open; under 1 ms or already remembered.
- sackMemory: never cleaned and never read — 24 KB of 9.4 MB at turn 400. Removing it would change every fingerprint for nothing noticeable.
- Other growing parts: relations and memories, story, history, faith, plans, warInfo — All small or steady: relations shrink from 181 to 133 KB, 66 memories in all, faith 94 KB, 72 story flags.
- The state check on loading (GameStateSchema.safeParse) — 58-96 ms measured, once per load. It protects precious saves and also makes the clean copy the game uses. Skipping the check for the dead would save perhaps 30 ms (guess).
- The government and marriage lists scan everyone (candidates in workerCourt.ts:217, dealOptions in workerDiplomacy.ts:155) — A few ms per window at turn 400 (guess). Use charactersOf there when lead nos. 1 and 2 are fixed.
- Sending the state to a second worker that saves on its own — Copying 9.4 MB of objects between workers blocks both for a good part of what the save costs now (guess). Small pieces, or only the compression elsewhere, are better.
- Shorter storage of the state (leaving out empty fields, short names) — A new save format and new fingerprints everywhere, while compression already removes most of the repetition.
- verifySave and findGoodAutosave — Only run after a save has failed to load.
- The memory of quoted key names in hash.ts (up to 100,000) — Has a limit; holds about 20,000 short texts at turn 400.
- Unsorted order of people in the state — Checked: only 5 places out of order among 16,911 at turn 400, so sorting is nearly free.

**Earlier work:** Mostly yes. The one-pass fingerprint (pass 2) still holds, new religion and wonder data is small in it (faith 94 KB), and the save still has its own delay. hash.ts, saves.ts, hall.ts, digest.ts, story.ts and the characters folder are unchanged since the tag speed-pass-3. Three gaps: (1) Pass 3's patched lookups were never used for people. Every copy of the people record goes round them, in older code (afterBattle posts.ts:425, applyStoryEffect story.ts:164, deals.ts:550, agents.ts:725) and in newer code that repeats the pattern (holy wars holyWar.ts:1030, rulers' pilgrimages faith.ts:977 and 986). (2) 'Autosave after a quarter of a second' no longer frees the worker: since Phase 16b the save is asked for at once (App.tsx:1839) and only the writing waits, so the screen's questions queue behind it; the comment there and ARCHITECTURE §28 still say otherwise. (3) Seven save-format steps since pass 3 (23 to 30) each add one more whole fingerprint when an older save is loaded. Religion, wonders, migration and walking agents add little to the state's growth; at turn 400 three quarters of it is people.

## 12 online and sound

Online, the wait after the last player's click is almost all the turn itself, worked out on every laptop at the same time; nobody waits for anyone else's answer or fingerprint match. Avoidable waste sits around it: the host fingerprints the game before showing the new turn (43-174 ms), every order of another player redraws your whole screen, and a returning player always gets the whole game even if nothing changed. Sound costs the page's thread almost nothing (about 1 ms in 4 s when still), but decoded recordings are kept for good (up to about 320 MB) and all of it keeps running when nobody can hear it.

### R108. Online: every order of another player redraws your whole screen

- **You would notice:** While friends give their orders, your own map stutters less and your own clicks answer sooner, most of all late in a game.
- **Where:** packages/app/src/net/session.ts:628 (HostSession.onRelay, 'cmd'); packages/app/src/net/session.ts:872-887 (GuestSession.onRelay, 'seq'); packages/app/src/App.tsx:3692-3703 (netHooksRef.applied); packages/app/src/worker.ts:1963-1988 (command, returns view()); packages/app/src/App.tsx:1947-1980 (armies, agents, fog after every game change)
- **Why:** An accepted order from anyone runs worker.command on every laptop. That builds the full game view, sends it to the page, and applied calls setGame. setGame asks the same 9-11 questions as after your own order (towns, roads, trade, stories, adviser, armies, agents, fog, list) and redraws the map, even for a tax change in a realm you cannot see. The worker answers strictly in order, so your own click waits behind that. Instead: for another player's order only apply it (no view), then refresh once for all orders of the last quarter second or so; new offers, answers and wars still show at once. The walking routes (noteTrails, worker.ts:362, starts from empty on every order) must then be added up between refreshes.
- **Costs today:** Per order from another player: 32-39 ms of the worker at turn 150, 80-123 ms at turn 400 (measured, recorded for one's own order; the same path), plus map drawing of 13-76 ms (measured). About 1.1 MB is copied per refresh (worked out by adding the answer sizes in c-orders-150.json). (Once per accepted order of every other player. With three others giving 20 orders each: 60 refreshes a turn (the number of orders is a guess).)
- **Gain:** 50-90% of that work. In the example at turn 150: 1-2 s less worker time and 1-3 s less page work per turn, spread out in pieces of 50-150 ms. (worked out, confidence high)
- **Danger:** small. The same orders are applied in the same sequence, so results and fingerprints stay. Risk is only on screen: a refresh a moment late, or a march shown without its walk if the routes are not added up.
- **Proof:** tests/multiplayer/online.test.ts and tests/e2e/multiplayer.spec.ts stay green (they check equal fingerprints, and offers showing at once). Add a check that 20 quick orders from one laptop end with the same view as worker.view().
- **Size:** medium; needs a decision: no; overlaps: Findings of the order and click helpers (11 questions per order, adviser cost). If those get cheap, this gains less in time but still removes redraws.

### R109. Online: the host checks the game before showing the new turn

- **You would notice:** The host sees the next turn 0.05-0.15 s sooner, and every guest's map is up to date by the same amount sooner.
- **Where:** packages/app/src/net/session.ts:537-547 (HostSession.resolve); packages/app/src/net/session.ts:912-923 (GuestSession, 'resolve'); packages/app/src/net/session.ts:637-640 (HostSession, 'hash'); packages/app/src/worker.ts:2302 (sharedHash); packages/app/src/App.tsx:1839 (finishTurn, save)
- **Why:** The host waits for engine.turn() and engine.hash() inside the queue step and only then calls resolved, which shows the turn. A guest shows first, but its fingerprint request stands in the worker's queue before the map's questions. Then the autosave makes a second fingerprint of the same game, because the player's seat number is part of the saved one. Instead: show the turn, let the map ask its questions, then the fingerprint, then the save. The host must also keep a guest's fingerprint that arrives before its own is ready and compare it later; today such a fingerprint is dropped without comparing (line 638).
- **Costs today:** The host's wait for the fingerprint: 103, 50, 43 and 174 ms in the four timed turns of a new game (measured, w-online.json; Mac warm, two games on it). A fingerprint takes 64-67 ms at turn 150 and 124-157 ms at turn 400 (measured, single player). (Every online turn, on every laptop.)
- **Gain:** Host: 40-170 ms of 718-3,250 ms early, 65-160 ms late, until the turn shows. Guests: the same for the map's own answers. (measured, confidence high)
- **Danger:** small. The fingerprints and the comparison stay the same. The order must keep the fingerprint before any order of the new turn is applied (the session queue already does this if the step stays in the queue).
- **Proof:** online.test.ts (20 turns, equal fingerprints). Add a test with a guest quicker than the host whose game differs: it must be sent the host's game.
- **Size:** small; needs a decision: no; overlaps: Lead's finding 4 (save asked for before the map's questions) and any finding on fingerprint speed.

### R110. Online: a returning player always gets the whole game, packed anew for each

- **You would notice:** After a short loss of connection you are back at once instead of after a download; the host's game does not freeze for a moment for each guest.
- **Where:** packages/app/src/net/session.ts:654-671 (HostSession.hello); packages/app/src/net/session.ts:647-652 (HostSession.resync); packages/app/src/net/session.ts:568-579 (sendSnapshot); packages/app/src/net/session.ts:819-823 (GuestSession, 'hostBack'); packages/app/src/worker.ts:2309-2355 (snapshot, restore); packages/sim/src/save.ts:679 (makeSave)
- **Why:** A guest whose connection drops says hello, and the host always answers with the whole game, although the guest's copy is normally still right. If the host's connection blips, every guest says hello and the host makes a separate snapshot for each: fingerprint, text, packing. The snapshot also fingerprints the turn's starting state, which is the very fingerprint already kept for that turn. And it carries the last 20 turns of everyone's orders, read by nothing. Instead: hello says which turn, how many orders were seen and the fingerprint; if they fit, the host sends only the missing orders. If a full game is needed, pack it once per moment for all guests and reuse the known fingerprint.
- **Costs today:** Host's worker per returning guest: about what a save costs, 165 ms at turn 150 and 292-337 ms at turn 400 (measured for the save; the snapshot does the same work). Sent: 680 KB and 1,336 KB, a third more as text = 0.9 and 1.8 million characters (worked out). Three guests after a host blip at turn 400: about 1 s of the host's worker and 5.3 MB uploaded, over 4 s at 10 Mbit/s (worked out). The guest then unpacks and checks: at least 300 ms at turn 400 (worked out from the load figures). (Every reconnect of a guest; once per guest whenever the host reconnects or another player takes over as host.)
- **Gain:** Short drop with nothing missed: from 1-5 s to one round trip plus one fingerprint (0.1-0.3 s). Full rejoin: 25-50% less host work, and all but the first copy free. (worked out, confidence high)
- **Danger:** small. If the check for 'still right' were wrong, a laptop would drift; it rests on the same fingerprint as today and the next turn's comparison still catches a difference.
- **Proof:** online.test.ts already drops a player and rejoins: extend it with a drop with nothing missed, with orders missed, and with a turn missed, all ending in equal fingerprints.
- **Size:** medium; needs a decision: no; overlaps: Lead's findings 9 (order log in saves) and 7 (fingerprint made twice when loading). The host and guests always run the same version, so the messages may change freely.

### R111. Online: lost connections are noticed late and retried late

- **You would notice:** After Wi-Fi returns or a laptop wakes, the game reconnects within about a second instead of up to 10; and nobody waits minutes for a player who has silently gone.
- **Where:** packages/app/src/App.tsx:3788-3834 (reconnectRef); packages/app/src/net/link.ts:56-119 (connect); packages/app/src/net/session.ts:110 (ORDER_WAIT_MS); packages/app/src/net/session.ts:525 (HostSession.afterChange); packages/relay/src/cloudflare.ts:39-112 (RelayRoom)
- **Why:** The first retry waits 1.5 s and each next one a second more (2.5, 3.5, up to 10.5 s; 60 s in all, then it gives up), and nothing listens for the browser's 'online' event or for the page being shown again. connect has no time limit of its own, so one hanging attempt blocks the rest. No side sends a sign of life: if a network dies without closing the connection, the player still counts as here (line 525), so the turn waits for them, and an order waits 20 s for 'the host did not answer'. Instead: try at once, again on 'online' and on return to the tab, stop an attempt after about 5 s, and send a tiny ping every 10-15 s that the relay answers by itself.
- **Costs today:** 1.5 s at the very least after every drop; up to 10.5 s of waiting after the network is back (worked out from the code). Noticing a silent loss: up to minutes, depending on the system (guess). (Every dropped connection, laptop sleep or change of network.)
- **Gain:** 1-10 s per drop; up to minutes when a player vanished silently (worked out, confidence medium)
- **Danger:** small. Connection only, no rule touched. Too eager a sign-of-life limit could mark a slow player as away for a turn (the computer would lead their realm), so it must be generous, for example three missed pings.
- **Proof:** The relay test can already cut a guest's connection (drop in local.ts); add one that goes silent instead of closing. Results: equal fingerprints after the return.
- **Size:** medium; needs a decision: no; overlaps: 'A returning player always gets the whole game': together they make a short drop almost unnoticeable. The relay part needs a new publish of the relay.

### R112. Online: a guest's own order travels to the host and back before it shows

- **You would notice:** Guests' clicks (tax, build, recruit) answer as quickly as in a single-player game.
- **Where:** packages/app/src/net/session.ts:784-796 (GuestSession.submit); packages/app/src/net/session.ts:612-631 (HostSession, 'cmd'); packages/app/src/net/session.ts:872-888 (GuestSession, 'seq'); packages/app/src/App.tsx:1882-1906 (send)
- **Why:** The order goes guest, relay, host. The host asks its worker who the players are, applies the order and builds a full view, and only then sends the order back through the relay; the guest applies it, asks its worker for the players once more, and then shows it. If the host's worker is busy (saving after a turn, answering its map), the guest waits for that too. Three steps, cheapest first: (a) play the sound and seal at once; (b) remember the player ids per seat, and send the order on as soon as it is accepted; (c) for orders without chance in them (tax, build, recruit, policy) show the result at once on a copy of the game, and lay the host's sequence under it when it arrives.
- **Costs today:** One round trip through the relay (guess: 40-150 ms) plus the host's 8-18 ms per order (measured), on top of the guest's own order time. In the moment after a turn, up to 165-337 ms more while the host's worker saves (measured save time). (Every order of every guest.)
- **Gain:** (a) the answer feels immediate; (b) 5-20 ms, more when the host is busy; (c) 50-300 ms per order (guessed, confidence medium)
- **Danger:** real. For (c): the host's sequence stays the only truth, so results stay the same, but an order shown at once could be refused a moment later and must be taken back on screen. (a) and (b) are safe.
- **Proof:** online.test.ts with orders given at the same moment on three laptops, some refused: equal fingerprints and equal views afterwards.
- **Size:** large; needs a decision: yes; overlaps: 'Other players' orders redraw your whole screen' (takes away much of the host's being busy).

### R113. Online: the last player's laptop starts the turn a round trip late

- **You would notice:** When a guest is the last to press End turn, the next turn comes one round trip sooner on their screen.
- **Where:** packages/app/src/net/session.ts:798-802 (GuestSession.endTurn); packages/app/src/net/session.ts:632-636 (HostSession, 'end'); packages/app/src/net/session.ts:911-924 (GuestSession, 'resolve'); packages/app/src/worker.ts:1798 (resolveTurn)
- **Why:** The guest's click goes to the host, the host answers 'resolve', and only then does the guest begin the work. The guest already knows from the last status that everyone else is done. The turn's work is a pure function, so the guest can begin at once, keep the result aside, and take it when 'resolve' arrives with no new order in between and the same absent players; otherwise it is thrown away and worked out as today.
- **Costs today:** One round trip through the relay: 40-150 ms (guess), of a wait that is mainly 536-793 ms of turn work (measured). (Every turn in which a guest is last.)
- **Gain:** 40-150 ms per such turn. Nothing when the host is last. (guessed, confidence medium)
- **Danger:** small. A result kept aside must be used only for exactly the same start, orders and absent players.
- **Proof:** online.test.ts with an order arriving between the last End turn and the resolve: the kept result is thrown away and the fingerprints are equal.
- **Size:** medium; needs a decision: no; overlaps: The lead's idea of preparing the turn while the player thinks: the same machinery. Not worth building on its own.

### R114. Online: the guests' new game starts only when the host's is ready

- **You would notice:** Guests come into a new online game about a quarter to half a second sooner.
- **Where:** packages/app/src/net/session.ts:413-422 (HostSession.start)
- **Why:** The host first makes its own new game and only then tells the guests to make theirs. The message holds only choices already known (seed, realms, names), so it can go out first and all laptops work at once.
- **Costs today:** The host's newGame took 585 ms in the timed start (measured, warm Mac, two games on it); 226-257 ms for a new game on a cool Mac (measured, opening). (Once per online game.)
- **Gain:** 0.2-0.6 s for the guests (worked out, confidence high)
- **Danger:** none. Same input, same game on each laptop. The guest's fingerprint may then arrive before the host's own, so the host must keep it for later comparison (see the fingerprint finding).
- **Proof:** online.test.ts and multiplayer.spec.ts: equal fingerprints after the start.
- **Size:** small; needs a decision: no; overlaps: Needs the kept fingerprint from 'The host checks the game before showing the new turn'.

### R115. Heard sounds are kept in memory for good

- **You would notice:** The game's tab uses less memory in long sessions, up to a few hundred MB less; helps most on computers with 8 GB.
- **Where:** packages/audio/src/engine.ts:227 (buffers); packages/audio/src/engine.ts:243-261 (loadRecording); packages/audio/src/engine.ts:552-558 (updateAmbience, stopping a loop); packages/audio/src/engine.ts:238-242 (variant)
- **Why:** Each recording is unpacked to full-size stereo sound and kept in the buffers map until the page closes. When a background loop falls silent, its player is stopped but the unpacked sound stays. Loops with two versions pick one at random at every restart, so both end up in memory. Instead: let a loop's unpacked sound go a few minutes after it fell silent (or keep only the newest 60 MB or so) and unpack it again when needed; the file itself is stored by the offline store after its first use, and unpacking is not done on the page's thread. The short interface sounds stay.
- **Costs today:** All 33 recordings: 835 s x 48,000 x 2 channels x 4 bytes = 320 MB; the 18 loops alone 268 MB; winter wind alone 49 MB; the title screen's wind, sea and gulls 41-43 MB (all worked out from recordings.json, for a 48 kHz sound card). The game's state is 5.0-9.4 MB (measured). (Grows as the player hears new places and seasons, up to that ceiling; never shrinks.)
- **Gain:** 100-250 MB after a long, varied session (worked out, confidence high)
- **Danger:** none. Display only. A sound let go too early would start a little later when it is heard again.
- **Proof:** Unit test of the 'which to let go' rule; sound.spec.ts stays green; memory of the tab before and after flying over the world in both seasons.
- **Size:** small; needs a decision: no; overlaps: 'Big sound files are fetched for sounds too quiet to hear' lowers the same total.

### R116. Big sound files are fetched for sounds too quiet to hear

- **You would notice:** Less to download in the first minutes and when flying over the map, and small pieces of work gone just after a game opens.
- **Where:** packages/audio/src/ambience.ts:97-100 (put, threshold 0.01); packages/audio/src/engine.ts:532-551 (updateAmbience); packages/audio/src/engine.ts:162-192 (measureLevelsInSlices); packages/app/src/App.tsx:3484-3530 (twice-a-second timer)
- **Why:** A loop's whole file is fetched as soon as its wanted loudness passes 1% at one half-second check. Two snowy tiles among the 81 looked at give the winter wind a loudness of 1.2%: 1.6 MB fetched and 49 MB unpacked for a sound about 68 dB below full scale. Flying across the map fetches the sounds of every place passed for half a second. After unpacking, the page goes through every sample to measure the loudness, which is the same every time. Instead: begin fetching only when a sound is wanted at two or three checks in a row and is louder than about 3%, and store each file's loudness in recordings.json.
- **Costs today:** Sound is 4.6-5.1 MB of the first 15 seconds (given in the brief; 4.6 in the Phase 16a report). Measuring loudness: 56 ms of page time in small pieces after Continue at turn 150, about 14-22 ms on other occasions (measured, p-load and p-endturn recordings). (At the start of each session and in every new kind of place; the download itself only the first time.)
- **Gain:** 1-3 MB less in the first 15 seconds (guess); the 14-56 ms of measuring gone (measured) (guessed, confidence medium)
- **Danger:** none. Display only. The very quietest beginnings of a sound (below about -60 dB) would be left out and a new sound would start about a second later.
- **Proof:** Pure rule, so a unit test; npm run measure-download before and after; sound.spec.ts stays green.
- **Size:** small; needs a decision: yes; overlaps: 'Heard sounds are kept in memory for good'.

### R117. Sound works on when nobody can hear it

- **You would notice:** Less battery use while the game's tab is in the background, and nothing downloaded for players who keep the sound off.
- **Where:** packages/audio/src/engine.ts:341-354 (applyLevels, onVisibility); packages/audio/src/engine.ts:637 (setInterval scheduleMusic, 200 ms); packages/audio/src/engine.ts:510 (updateAmbience); packages/app/src/App.tsx:3484-3530 (500 ms timer)
- **Why:** With the tab hidden, the window in the background, or a volume at 0, only the volume is turned down. Music is still written and its notes made, background loops are still fetched, unpacked and mixed, and two timers keep running. Instead: a second or so after the volume has reached 0, pause the sound system (AudioContext.suspend) and skip both timers' work; resume on return. With only the music or only the background sound at 0, skip that part alone.
- **Costs today:** The browser's sound service takes about 1% of a core (measured, heat in c-map-150.json); the mixing inside the game's own process was not measured apart (guess: 1-2% more). For a player with sound off: the full 5 MB at the start and up to 320 MB of memory (worked out). (All the time the tab is hidden, in the background or muted.)
- **Gain:** 1-3% of a core while unheard; all sound downloads and memory for players with sound off (guessed, confidence medium)
- **Danger:** none. Display only. The music goes on from where it stopped instead of from further on. The pause must wait until the fade to 0 has ended, or a sliver of sound stays.
- **Proof:** sound.spec.ts already checks silence at volume 0 and sound returning; add one for hiding and showing the tab.
- **Size:** small; needs a decision: no; overlaps: Findings on the map drawing while hidden or covered.

**Looked at, not worth listing:**

- Do players wait for the slowest laptop or for fingerprints to match? — No. Each laptop works out the turn by itself as soon as 'resolve' arrives, and the new turn's clock starts when the host is done. A slower laptop only delays its own player.
- CORRECTNESS HOLE for the lead: a guest quicker than the host can lose its first click of a new turn (session.ts:616-620, 632-634, 498-503) — Not speed. An order carries no turn number: if it arrives while the host still works out the old turn, it is noted with the old number and refused as 'the turn has already ended'. An End turn sent that early is dropped, or wiped by beginTurn. Fix with the turn number in the message, held until the host is there.
- CORRECTNESS HOLE for the lead: after a resync the guest's screen is not refreshed (session.ts:867-868, App.tsx:3710-3721) — Not speed. The restored game's view is dropped and only a notice shows, so the old picture stays until the next order or turn.
- Hidden host tab and slow timers — Messages from the relay and promises are not slowed in a hidden tab, and the turn clock is a single timer started from a message, so it should be at most about a second late (browser knowledge, not tried).
- 20 s wait before a guest takes over from a host who has gone (SUCCESSION_MS) — The owner's own request of 24 December 2026; a choice, not a fault.
- Status and 'heirs' (names, realms, tokens) sent to all at every End turn — Under about 1 KB per message; not felt.
- Base64 text for a sent game, and the relay unpacking and packing each message again — Binary messages would save a quarter of the size, but need a new relay; the returning-player finding removes most of these sendings altogether.
- players() and turn() asked of the worker for every order (session.ts:468, 554, 621, 881) — 1-5 ms when the worker is free (measured); named inside 'A guest's own order travels to the host and back'.
- The autosave is made on every laptop every online turn, and fingerprints the game a second time — Guests need it to host the saved game later. The two fingerprints differ by the seat number in the middle of the text, so one cannot be made from the other without changing what the save records. Side note: online autosaves share the five autosave slots with single-player games, so five online turns push a guest's own autosaves out.
- The turn clock redraws the App twice a second while it runs (useCountdown, Multiplayer.tsx:389) — Only in games with a time limit; no measured cost. A redraw every full second inside the clock's own small component would be tidier.
- The first click on the title waits 98 ms for sound — Lead's finding 10. All of the 98.5 ms is inside engine.ts unlock itself: no composing or note-making shows below it, so it is most likely the browser opening the sound system. Waiting until after the next picture helps; making notes elsewhere would not.
- Notes made that nobody hears (tension and triumph layers in peace; queuePrerender, engine.ts:417) — Counted: in the first two bars 22-57% of the seconds of notes made are for silent layers, but only 4-5 different notes per region (0.9-4.4 MB), made once in a worker on another core. They are ready if war comes, which avoids making them on the page.
- Code-made notes kept for good (the notes map, engine.ts:264) — Limited: 21-156 notes, 5-19 MB per region over 20 sections (counted by running the composer). It could follow the same letting-go rule as the recordings.
- Interface sounds fetched only when first played, so the first bell, coin or page comes late — All ten files are 588 KB; once per sound per session, a tenth of a second or two late (guess). Could be fetched quietly a few seconds after the first click.
- listenerFor and regionNear going through every town twice a second, scheduleMusic five times a second — Recorded together: about 1.3 ms of the page in 4 s while the map stands still (p-still-150).
- playBuffer making new sound nodes for each note, and volume changes sent for silent loops — No trace of it in any recording above 0.1-0.4 ms; the browser clears finished nodes.
- The adhan, bells and thunder unpacked whole although at most 14 s play — The files were already cut to 16.5 s; 2.7-6.3 MB each, covered by the memory finding.

**Earlier work:** The sound part of pass 2 still holds: music notes are made in the worker, and loudness is measured in slices; audioDirector.ts changed by only 4 lines since speed-pass-3 and packages/audio not at all. 'One copy per batch of orders' and 'a turn played once' hold online too, because resolveOnline uses the same resolveTurn. Three places go round earlier work online: (1) the pass 1 rule 'fingerprint only when asked' is undone by asking for one on every laptop every turn, before the turn shows on the host, and another for the autosave; the remembered fingerprint (hashCache) serves neither sharedHash nor snapshot. (2) The pass 1 idea that the save should not hold up the picture fails twice online: the fingerprint and the save both stand before the map's questions. (3) Orders of other players come one at a time and each gets a full view and refresh, not one per batch. Religion, wonders, migration and walking agents add no online messages of their own; they make each refresh, fingerprint and sent game bigger.

## 13 tests and publishing

Every publication waits for the slower half of the browser tests. In the last 15 runs of the publishing workflow (GitHub's records), the middle value from the start until live or failed was about 21 minutes (14 to 36). The browser halves took 1,162 s and 807 s (middle values), the unit-test machine 509 s in all, and publishing itself 7 s. The tests are divided by number, not length. All 73 browser tests outside the 3D map file also draw the full map on a machine without a graphics chip, and tight time limits made whole tests run twice in 7 of the 15 runs. With the same tests, about 8 to 11 minutes looks reachable (worked out), and less if the map drawing proves to be the main cost.

### R118. Share the browser tests by length, over more machines

- **You would notice:** A finished change reaches the website in about 9 to 11 minutes instead of about 21
- **Where:** .github/workflows/ci.yml:55 (matrix shard: [1, 2]); .github/workflows/ci.yml:69 (npm run e2e -- --shard); playwright.config.ts:81 (defineConfig: no fullyParallel, workers left at the default); node_modules/playwright/lib/runner/index.js (filterForShard: counts tests, not time)
- **Why:** The tool splits the list into neighbouring pieces with an equal number of tests, and keeps each file in one piece. The two 3D tests always come last on machine 2, so one worker often waits for them. Use about six machines and give each a share by measured length: a small committed list of lengths, longest first, with unknown tests added by a default length. Let tests of one file run apart from each other. This is safe because each test opens its own browser profile and each online game has its own code. Give the two 3D tests different machines. More machines cost nothing: the repository is public (checked), and GitHub's standard machines are free there, with about 20 at once on the free plan (from memory, to be confirmed). Each extra machine repeats about 85 s of set-up, at the same time as the others.
- **Costs today:** Measured over 14 earlier runs: part 1 took 1,162 s (777 to 1,917), part 2 took 807 s (639 to 1,556). The 74 tests add up to 3,781 s (middle values). (Every push to the website)
- **Gain:** Browser part from about 20 minutes to 7 to 9. Worked out from the middle values, longest worker without set-up: 2 machines by length 952 s, 4 by length 474 s, 6 by length 319 s, 8 by length 294 s. Just adding machines and splitting files, still by number: 4 gives 660 s, 6 gives 507 s, 8 gives 384 s. Above 6 machines the 294 s hot-seat test is the limit. (worked out, confidence high)
- **Danger:** small. A hand-made division could leave out a new test. The game itself is untouched. GitHub's machines also differ about twofold in speed, and the slowest one decides.
- **Proof:** A check in the workflow that the shares together equal the full list from 'playwright test --list', and that the number of tests run equals today's 74
- **Size:** small; needs a decision: no; overlaps: The unit-test machine (509 s, middle value) becomes the slowest part, so do 'Unit tests share one machine' as well

### R119. The map is drawn at full speed in tests that never look at it

- **You would notice:** Shorter publishing and fewer false alarms
- **Where:** packages/render/src/mapView.ts:231 (createMapView: maxFps exists); packages/render/src/mapView.ts:1517 (ticker: skips the layout when nothing changed, but Pixi still draws every picture); packages/app/src/App.tsx:1050 (maxFps read from ?maxfps); playwright.config.ts:4 (mapSetting); tests/e2e/screens.visual.spec.ts:23-28 (uses ?maxfps=1 and says why)
- **Why:** GitHub's machines have no graphics chip, so the processor draws the 1,920 × 1,080 map again and again while the test and the game wait for it. The screenshot tests already found this: with the map at full speed 'every picture took about 15 s', so they hold it to one picture a second. The push tests never got that switch, and the online tests draw three maps at once. Set the cap (for example 5 to 10 pictures a second) through the browser storage already prepared in playwright.config.ts, so that it survives reloads. Leave it off for the panning test, the 3D tests and any test that checks movement.
- **Costs today:** Not measured directly. Opening the game and doing one thing takes 25 s there (middle value of 'New game offers only 6- and 18-month turns', 15 runs), against 1.8 s for opening and 1.8 s for a new game on the owner's Mac (time budget). (73 of the 74 browser tests, on every push (all but the test in map.3d.spec.ts start on the 2D map or draw at full speed))
- **Gain:** 15 to 50% of the browser test time, 9 to 30 machine-minutes per push (guessed, confidence medium)
- **Danger:** small. Only test runs change. Tests that read a position after a 400 ms pause need a new picture within that time, so the cap must not be too low.
- **Proof:** Run the workflow by hand on a branch with and without the cap, twice each because the machines differ, and compare lengths and results test by test
- **Size:** small; needs a decision: no; overlaps: If the map stops drawing when nothing has changed (standing still costs 41% of a core in the time budget), much of this gain comes by itself

### R120. Time limits so tight that slow machines run whole tests twice

- **You would notice:** Fewer publications that take 28 to 36 minutes
- **Where:** tests/e2e/armies.spec.ts:168 (120 s limit; normally 84 s); tests/e2e/map.3d.spec.ts:22 (300 s; normally 204 s, up to 276 s); tests/e2e/multiplayer.spec.ts:30 (300 s; normally 234 s, up to 276 s); tests/e2e/multiplayer.spec.ts:49 (90 s for the invite code); playwright.config.ts:86-88 (timeout, retries)
- **Why:** On a slow machine these tests run out of time close to the end, and everything starts again. In the last run the 3D test reached its last step (choosing the 2D map, line 184) when the 300 s ended, then ran another 222 s while the second worker had nothing to do. Raise the limits to about twice the normal length: a limit costs nothing when the test passes. Also split the 3D test in two (map and orders; films and settings), so that a rerun is shorter.
- **Costs today:** Measured: 7 of the last 15 runs had a test that failed and then passed, 10 cases in all. Seven of the ten were an overall time limit and one was the 90 s wait. The failed attempts took 1,870 s together, and the reruns another 1,621 s. (About every second push)
- **Gain:** 2 to 6 minutes on an affected run, 1 to 2.5 minutes on average (worked out, confidence high)
- **Danger:** small. A test that truly hangs would be noticed a few minutes later. Nothing in the game changes.
- **Proof:** The same 74 tests pass, and later logs show fewer cases marked 'flaky'
- **Size:** small; needs a decision: no; overlaps: Less drawing and more machines also give these tests more room

### R121. Publish first, run the browser tests afterwards

- **You would notice:** A change is live about 9 minutes after the push, but a mistake only the browser tests find would be live for a while
- **Where:** .github/workflows/ci.yml:79 (deploy needs: [test, e2e])
- **Why:** The website waits for the slowest browser machine. Publishing could wait only for formatting, types, data, unit tests and the build, with the browser tests finishing behind it. A middle way keeps the safety: run everything on a branch first, and move the tested version to the website without testing it again.
- **Costs today:** Measured: the unit-test machine finished after 509 s (340 to 664), and all browser tests after about 1,250 s (middle values, 15 runs) (Every push)
- **Gain:** 9 to 14 minutes with today's division, but only 0 to 2 once the browser tests take 7 to 9 minutes (worked out, confidence high)
- **Danger:** real. Measured: 2 of the 15 runs truly failed in the browser tests (the Idle list, 27 December) and would have been published. Players could meet a broken page, though saves are covered by the unit tests.
- **Proof:** Not a matter of proof: it is a choice about risk. Recommendation: keep testing first, and shorten the tests instead.
- **Size:** small; needs a decision: yes; overlaps: Mostly unnecessary if the browser tests are shared by length

### R122. Unit tests share one machine, with the long games under measuring instruments

- **You would notice:** Nothing at first. This becomes the longest part once the browser tests are quicker
- **Where:** vitest.config.ts:3-21; .github/workflows/ci.yml:29-38 (lint, types and data before the tests, one after another); node_modules/vitest/dist/chunks/index.Di8au7q4.js:1630 (getDefaultMaxWorkers: processors minus one)
- **Why:** Vitest uses 3 of the 4 processors, and they are full: 737 s of tests plus about 1 s per file, divided by 3, gives the 295 s seen. So a better order would not help, but more capacity would. Three long games (slice, knowledge, trespass) make up 464 s of the 737 and run with line-coverage counting, which the project's own comment calls several times slower. Run the five longest rule tests on a machine of their own without coverage, and the other 134 files with coverage as now. Run formatting and types beside them. The smallest step is to allow 4 workers.
- **Costs today:** Measured: unit-test step 414 s (259 to 539), the whole machine 509 s (340 to 664), of which formatting, types and data about 38 s (Every push)
- **Gain:** 4 workers: 295 to about 220 to 240 s on a quick machine. Two machines: 295 to about 210 s or less, and about 40 s more by running the checks beside them. The gain from leaving out coverage was not measured. (worked out, confidence high)
- **Danger:** small. Coverage is counted over fewer tests. It is 97.6% now against the 80% rule, so it should hold, but that must be seen. No test is dropped.
- **Proof:** The number of tests on both machines adds up to 1,122, and the coverage report stays above 80%
- **Size:** small; needs a decision: no; overlaps: The next finding shortens the two longest of these games

### R123. The second game of each twin test checks everything again

- **You would notice:** Nothing. The checks before publishing become shorter
- **Where:** tests/sim/slice.test.ts:136 ('is deterministic over 100 turns (twin run)'); tests/sim/knowledge.test.ts:195 ('keeps the computer to towns it knows, and replays exactly'); tests/setup/verify.ts:7 (setVerifyCaches(true)); packages/sim/src/util/verify.ts:23 (remembered)
- **Why:** These tests play the same game twice and compare. In both games every remembered answer is worked out again as a check, which the test file itself says costs 'several times the turn'. The second game asks the same questions, so its checks add almost nothing. Play the first with the checks and the second without. The comparison then also shows that the game as players run it gives the same result as the checked game, which these long tests do not show today.
- **Costs today:** Measured, middle of 15 runs: 284 s for the 200 turns in slice, 230 s for the 24 world turns in knowledge (Every push, and every full test run on the owner's Mac)
- **Gain:** About 35 to 45% of these two tests: 100 to 125 s and 80 to 100 s. On the wall this only shows together with the previous finding, because three workers share the rest. (guessed, confidence medium)
- **Danger:** small. One checked game instead of two identical ones. Answers remembered from the first game would no longer be checked while the second runs.
- **Proof:** The fingerprints of all 100 turns must be equal, as the test already demands. Breaking a remembered lookup on purpose must still fail the first game.
- **Size:** small; needs a decision: no; overlaps: Unit tests share one machine

### R124. Every browser test is filmed, though the film is almost always thrown away

- **You would notice:** Shorter publishing. A test that fails only once would leave no film of that first failure
- **Where:** playwright.config.ts:93 (trace: 'retain-on-failure'); node_modules/playwright/lib/worker/workerProcessEntry.js:561 (startIfNeeded: screenshots and snapshots on by default); node_modules/playwright-core/lib/coreBundle.js:23671 (_startScreencast)
- **Why:** This setting records every test, a stream of 800 × 450 pictures plus a copy of the page at each step, and deletes it when the test passes. On a machine without a graphics chip, with a map that redraws all the time, the stream never pauses. Since every failed test is run a second time anyway, 'on-first-retry' would film only that second run. Or keep the page copies and drop only the pictures.
- **Costs today:** Not measured. All 74 tests are recorded and about one per run is kept. (Every browser test on every push)
- **Gain:** 5 to 20% of the browser test time (guessed, confidence medium)
- **Danger:** small. Less evidence when a test fails once and then passes. The error text and the list of what was on the page stay.
- **Proof:** Run the workflow by hand with and without it, twice each, and compare the total test time. All 74 must pass.
- **Size:** small; needs a decision: no; overlaps: The slower map (above) also slows the film, so the two gains do not add up

### R125. The same tools are installed afresh on every machine

- **You would notice:** About 45 to 60 seconds sooner on the website
- **Where:** .github/workflows/ci.yml:25 and :63 (npm ci); .github/workflows/ci.yml:67 (npx playwright install --with-deps chromium)
- **Why:** The download is already kept between runs (80 MB, restored in 1 to 2 s), but unpacking and checking still takes most of a minute each time. Keep the finished node_modules folder instead, under a name made from the lock file, the Node version and the system, and run npm ci only when that name is new. The browser step also downloads the full Chrome (199 MB) beside the small one the tests use: '--only-shell' leaves it out, and the browser folder can be kept as well. The system packages it adds are nearly all fonts; the needed libraries were already there in the log.
- **Costs today:** Measured, middle of 14 runs: npm ci 50 s on browser machines (37 to 63) and 59 s on the unit machine; browser 18 s (14 to 143). All set-up before the first browser test: 85 s (66 to 218). (On all three machines at every push; more machines repeat it)
- **Gain:** 35 to 50 s from npm ci and 5 to 15 s from the browser on every machine, so also on the total. It also avoids the odd slow download (65 and 143 s seen). (worked out, confidence high)
- **Danger:** small. A stale folder could hide a wrong lock file. The exact name prevents that. A missing font could change the width of some foreign letters in the layout tests.
- **Proof:** The build gives the same file names (they contain a fingerprint of the contents), and all tests pass
- **Size:** small; needs a decision: no; overlaps: Matters more with six machines

### R126. Eight pictures nobody looks at, and fixed waits

- **You would notice:** Half a minute to a minute sooner
- **Where:** tests/e2e/settings.spec.ts:23 and :38, pseudo.spec.ts:41 (twice), encyclopedia.spec.ts:22, tutorial.spec.ts:57, armies.spec.ts:240 and :267 (page.screenshot); .github/workflows/ci.yml:70-76 (only playwright-report is kept, not test-results); tests/e2e/tutorial.spec.ts:32 and religion.spec.ts:131 (up to 3 s for a card that may not come); tests/e2e/smoke.spec.ts:173 (3 × 2.5 s); tests/e2e/armies.spec.ts:72-77 and :205-210 (0.8 + 0.4 + 1.5 s per turn); packages/app/src/net/session.ts:155 (SUCCESSION_MS: 20 s before a new host takes over)
- **Why:** Eight full-screen pictures are saved to a folder that is deleted with the machine. A picture is slow there: the settings test with two of them takes 84 s, its three neighbours in the same file 16, 28 and 39 s. Take them only when asked, as most other pictures in the tests already are. The fixed waits can become waits for the thing itself, and the online test could use a shorter hand-over time through a test address (the session already accepts one, successionMs).
- **Costs today:** Pictures about 80 to 160 s of test time (guessed from the settings test). Fixed waits about 75 s (added up from the code), and about 20 s for the new host. (Every push)
- **Gain:** 150 to 250 s of 3,781 s test time, which is 30 to 60 s of waiting with four workers (guessed, confidence medium)
- **Danger:** small. The pictures check nothing. A shortened wait can make a test unsteady on a slow machine, so replace it with a real condition, never with a smaller number.
- **Proof:** The same tests with the same checks pass several times in a row on GitHub
- **Size:** small; needs a decision: no; overlaps: With a slower map the pictures become much cheaper by themselves

**Looked at, not worth listing:**

- Building the site once and handing it to the other machines — The build step takes 3 to 5 s on each machine. Waiting for another machine to build it would cost more than a minute.
- Running the longest unit tests first (remembering earlier lengths) — The three workers are already full until the end (292 s worked out, 295 s measured), so the order changes nothing until there is more capacity
- The hot-seat test (294 s) — 60 real End turns, as the brief asks. It is the floor for any division, and fewer turns would be fewer tests.
- The minimum of 1.8 s on the loading picture (withLoading) — Only the few tests that go through the realm chooser meet it; most start from the New game window. Under 15 s of test time in all.
- Every test stores the whole game for offline play (about 22 MB, startServiceWorker in pwa.ts) — Local copying that probably costs 1 to 2 s per test (guessed). Worth trying 'serviceWorkers: block' for all but the offline, update and save tests in the same trial as the map cap.
- Starting each test from one saved, already opened game — The page must still load and build its map for every test, which is the slow part. Sharing a page between tests would let one test disturb the next.
- More than two tests at once on one machine — The machines have 4 processors, and each test already uses the page, the game worker and the software drawing. The 3D test takes longer beside another one. Try it only after the map cap.
- A smaller window than 1,920 × 1,080 for the tests — 1,280 × 720 has 44% of the points to draw, but the layout being tested would change. The map cap gives the gain without that.
- Moving tests from the push to the nightly run — The nightly run no longer has a schedule (owner's choice, 14 December), so a moved test would hardly ever run
- Skipping the tests for changes to texts in docs/ — Only 5 of the last 60 commits on main touched only documents, and '[skip ci]' already covers them
- A new push cancels the run before it (cancel-in-progress) — 5 of the last 30 runs were cancelled, 4 of them after 12 to 25 minutes. Right for testing, and shorter runs make it rarer.
- The route and sea comparisons (speedPass2, pathReference), 54 s together — They guard the earlier speed passes against the old code. Checking fewer tiles or routes would be fewer tests.
- Data checks, size check, saved games in the tests — About 1 s or less each
- Publishing itself (7 s) and packing the site (3 s) — Already short

**Earlier work:** No test goes round the earlier speed passes. The extra checks on remembered answers are on for every unit test (tests/setup/verify.ts); only the timed 50-turn run in slice.test.ts:75 switches them off, on purpose. The comparisons with the old code still run and passed in the last run. What has grown is the browser suite: since speed-pass-3, 16 browser test files gained 832 lines. The new ones include a second 3D test (126 s) and tests for religion, wonders, agents and updates, all placed in the same two halves. The longer 3D test now sits so close to its 300 s limit that it ran out of time in both of the slow runs on 28 December.
