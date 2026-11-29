# Phase 4 report — Characters and agents

Date: 28 November 2026 · Status: **built and tested; deployed once merged; waiting for the owner's playtest and "approved"**

## What was built

Every realm now has a ruling family that lives, marries, has children and dies, and the culture's law decides who inherits. Family members serve as generals and governors, and five kinds of agents work on the map. As you chose, there is fog of war and a family-tree window.

- **The people of 1000:**
  - 90 historical people for the 25 realms in play: rulers, spouses, heirs, relatives, and a few famous commanders such as al-Mansur in Córdoba.
  - Each has attributes (Command, Administration, Piety, Influence, and Renown from Feared to Honoured). The best known start with traits that fit their reputation (Basil II, Robert *the Pious*, Otto III and so on).
  - Thin dynasties get generated cousins, clearly marked as not historical.
- **Family life (brief §5.6):**
  - Characters age by the calendar year, so turn length never changes lifespans.
  - Lifespans are rolled at birth: some die young, many reach middle age, a few grow old. Health traits shorten or lengthen life.
  - Families marry and have children; the child's house follows the realm's lineage rule.
  - An heirless ruler whose wife can no longer bear children may have the marriage annulled (as Robert II did).
- **Succession by four laws:**
  - **Primogeniture:** the eldest son's line first.
  - **Seniority:** the eldest grown man of the house.
  - **Designation:** the ruler names the heir; a low-Influence heir may lose a disputed succession to a stronger rival.
  - **Election:** a council weighs grown relatives by Influence and Renown.
  - Women rule where the realm's data allows (Byzantium).
  - A house with no possible heir dies out and its lands become Independent. Offices like the papacy elect someone new.
- **Traits and retinue:**
  - 50 original traits with 1–3 levels and opposites (gaining *Skilled Commander* first wears away *Coward*), plus 15 retinue members (up to 8 each).
  - Triggers are checked once a year, for governors, and after every battle, written in a small safe condition language.
- **Generals and governors:**
  - A general's Command and morale traits now count in battle.
  - A governor's Administration raises income and cuts corruption, and their traits change income and order.
  - A captain who wins a great victory becomes a named character and may be adopted into the family. A general whose army is destroyed falls.
- **Agents (brief §5.7):**
  - The five kinds:
    - **Diplomat:** bribes armies and settlements.
    - **Spy:** sees far, infiltrates (opens the gates for two turns) and exposes agents.
    - **Assassin:** kills generals or governors, or sabotages buildings.
    - **Merchant:** earns from resources and buys out rival merchants.
    - **Cleric:** spreads the faith; named by religion: priest, imam, rabbi and so on.
  - Agents are recruited from buildings, cost upkeep, and are capped by the number of settlements.
  - Every action shows its chance first, from one formula clamped to 5–95%.
- **Fog of war:**
  - You see around your cities (10 tiles), armies (8), agents (6) and spies (12). Elsewhere the map is dimmed, enemy armies and agents are hidden, and cities show the owner you last saw.
  - The computer realms play by the same sight for armies.
- **Computer players** appoint governors and generals, adopt proven captains when their house is thin, and recruit and use agents, all within counted work units.
- **Screens:**
  - Family window (**F**) with generations and character cards.
  - Governor menu in a city's Economy tab, agent recruitment in its Garrison tab.
  - General menu in the army panel, and an agent panel with actions and chances.
  - Turn-summary lines for births, deaths, marriages, successions, traits and agent results.

## Playtest changes (owner, 29 November 2026)

- **Troop icons:** every unit shows a small original icon for its kind wherever troops are listed: spearmen, levy, infantry, heavy infantry, archers, skirmishers, light and heavy cavalry, horse archers, camel riders, war elephants, siege engines, sailors, and a leader's guard.
- **Royals in the field:**
  - At the start of a game each realm's ruler and adult heir stand on the map with a small guard (40 picked men, one guard unit per culture, never recruitable): the ruler in the capital, the heir in another city.
  - Any adult of the family, or a captain, can **Take the field** from their character card. They gather a guard in the capital (or the city they govern) and lead it like any army.
  - Armies led by a family member carry a small gold crown on their banner.
  - If a leader's guard is cut down in battle, the leader falls.
- **Leader quality boosts battles:**
  - Each point of the leader's Command adds 4% fighting strength (`battle.leaderPctPerCommand`); Basil II's Command 9 adds 36%. An unnamed captain counts as Command 2 per point of their 1–3.
  - The attack window now shows each side's leader and what they add. The odds and the computer's estimate include it.
- **Fixes found along the way:**
  - Clicking a city dot always selects the city, even with an army in it.
  - An army moves at the pace of its slowest unit when troops join it.
  - A merged army keeps its general.
- **Long-run check:** 2 seeds × 100 turns with kings in the field gave no dynasties ended and no invariant failures.

## Brief §10 Phase 4 acceptance

| Criterion | Result | Evidence |
|---|---|---|
| Succession works for all 4 laws (tests) | ✅ | `life.test.ts`: primogeniture (a grandson through the eldest line beats his uncle), seniority, designation with disputes (≈60% at Influence 0 against a strong rival; ≤10% at Influence 10), election weighted by Influence and Renown; female rulers; child heirs only where allowed; dynasty death; papacy |
| The family tree shows 3+ generations | ✅ | Byzantium at the start: Romanos II, Basil and Constantine, and Constantine's daughters. The window shows grandparents to great-grandchildren; a 100-year test reaches 3+ generations |
| Traits trigger as defined | ✅ | `traits.test.ts` checks **every** trigger in the data (61): it fires when its condition holds and stays quiet when it does not |
| Agent chances match the formula and are clamped to 5–95% | ✅ | `agents.test.ts`: exact formula values for several actions, the 95% cap and the 5% floor; the preview and the roll use the same function |

## Test results

- **Unit, property and determinism tests:** 248 pass, with line coverage around 97%. The 100-turn twin run and the injected-delay test include the new court and agent AI.
- **Browser tests:** 11 pass with no console errors. The new test opens the family tree, appoints a governor, recruits and selects a merchant, and plays turns.
- **Data checks:** `npm run validate-data` passes. It now also checks:
  - **Characters:** links, spouses, parents' ages, and one ruler per realm.
  - **Names:** given-name lists exist for every culture in play.
  - **Traits:** every trait condition parses, opposites exist, and every description has its text.
- **Long runs:** 3 seeds × 200 turns (100 years) with no invariant failures. Each run had:
  - about 100 successions and 760–800 living characters at the end;
  - 225–245 agents recruited;
  - 270–330 battles and 43–50 captures.

## Performance (brief §10.1, your Mac, 60 Hz, CPU slowed ×4)

- **Panning, with the fog layer on:** 57 fps (worst frame 34 ms) at medium zoom and 56 fps (25 ms) close in.
- **First load:** 0.54 s.
- **Download:** 0.49 MB of JavaScript and 0.28 MB of map data.
- **Slowest full computer turn** over 200-turn runs: 0.85–1.15 s, against a limit of 3 s. It had reached 2.4 s, because idle agents searched for impossible routes; they no longer do.

## Known issues

- **Some dynasties still end:** about 1–2 of 25 per century, sometimes large ones (Buyids, Fatimids). Historically houses did end (the Ottonian line in 1024). This is tunable in `balance.json` if you find it too harsh.
- **No marriage choice:** marriages happen automatically. A "choose a match" window could come with Phase 5 diplomacy.
- **Agents have skill only, not traits:** the brief gives agents traits as well. Skill rises with success.
- **Diplomats only bribe:** opening diplomacy is the existing war-and-peace window. Treaties come in Phase 5.
- **Generals take up their post instantly,** wherever the army is; there is no travel time.
- **The computer sees through the fog** when judging a settlement's garrison strength. Its armies only attack what is in sight.
- **Clerics raise order only indirectly,** by raising the faction's faith share; the faith term of public order already rewards that.
- **The richest realms still hoard coin** (from Phase 3). Agents now give them something to buy.
- **Unchanged:** simplified fleets (planned for Phase 6b), and the development-only lint warnings.

## Deviations, and why

- **50 traits and 15 retinue members** instead of about 80 traits. The rest, including 3 unique traits per playable faction, are part of the equal-depth rule in Phase 6b. (Stated at the start of the phase.)
- **Rule-based character events** (births, marriages, adoption offers, retinue arrivals) instead of the event system, which is Phase 7. (Stated at the start of the phase.)
- **The court circle:** only the ruler's close family marries and has children. Without this, long runs grew to 10,000 living characters. Distant relatives still count as heirs.
- **Generated cousins and distant relatives** for thin houses, so one unlucky death does not end a realm in the first years. They are marked "not a historical person".
- **Fog of war** was added in this phase by your decision.
- **Save format 5,** with a migration from format 4 and a fixture-save test. Phase 3 saves load with the 1000 families placed into the save's year.
- **Data:**
  - New files: `data/characters/families_1000.json`, `data/names/names.json`, `data/traits/traits.json`, `data/traits/retinue.json` and `data/agents/agents.json`.
  - `balance.json` gained about 40 entries, each with a reason.
  - No data file was deleted or bulk-rewritten.

## How to playtest

Follow `docs/PLAYTEST_PHASE_4.md` (about 40 minutes, 28 steps). New keys: **F** for your family; click a diamond to select an agent, then right-click to move it.

## Next: Phase 5 in one paragraph

Full diplomacy and religion:
- every treaty type, including payments, overlordship and tribute missions;
- reputation and attitude, and AI acceptance by rule;
- religions that spread, religious authorities and standing;
- Sanctioned War, with careful, factual event text.

The AI will start using diplomacy, and marriages could become a diplomatic choice.
