# Phase 5 report — Diplomacy and religion

Date: 29 November 2026 · Status: **built and tested; deployed once merged; waiting for the owner's playtest and "approved"**

## What was built

- **Treaties and stances (brief §5.10):**
  - Stances: war, neutral, ceasefire (4 years), peace, alliance and overlordship.
  - The world of 1000 starts with its known treaties and wars:
    - Fatimid overlordship of the Zirids, and the Byzantine–Fatimid truce;
    - Basil II's war with Bulgaria, and Córdoba's war with León;
    - Byzantium allied with Rus' (and tied by marriage);
    - Otto III allied with the Pope and with Poland;
    - Denmark allied with Sweden and Lade;
    - Venice trading under Byzantine privileges.
  - Every other pair of realms starts with trade rights, as trade flowed before treaties existed.
- **Deals:** a deal bundles any of these:
  - peace, ceasefire or alliance;
  - trade rights, military access, shared maps;
  - payments, once or yearly, either way;
  - overlordship;
  - a **marriage** between the houses (your decision);
  - a settlement exchange, a demand, joining a war, breaking an alliance.

  How deals work:
  - **Before you send:** a computer realm accepts only if the deal's value, adjusted by its attitude towards you, beats a threshold. The window tells you *Likely*, *Possible* or *Unlikely* before you send, using exactly the rule that decides.
  - **Yearly payments** are treaty items: they create no vassalage (the Chanyuan rule).
  - **Vassals** pay their overlord a yearly tribute (15% of income), follow it into defensive wars, and are protected by it.
- **Attitude and reputation:**
  - **Attitude** (−100 to +100) is the sum of listed reasons: shared faith and culture, border friction, strength, reputation, treaties, marriages, grievances, recent wars and religious standing. The window shows every reason.
  - **Reputation** (Untrustworthy to Exemplary) falls when you break treaties, sack cities or get caught assassinating, and rises slowly with kept treaties.
- **War now has consequences:**
  - Declaring war breaks your treaties with the target. Its allies join, unless that would mean a third war; if you are the ally, you are asked. Its overlord and vassals are drawn in too.
  - A neutral realm's land is closed to your armies without military access.
  - Trade needs trade rights, and stops in war.
  - Shared maps and alliances share fog-of-war sight.
- **Religion (brief §5.11):**
  - Every year, people's faith shifts under pressure from places of worship, neighbouring cities, the governor's Piety and trade. The city panel shows this year's pull and its causes.
  - Public order now includes your standing with your faith's authority: the Papacy, the Ecumenical Patriarchate, the Abbasid Caliphate, or the Fatimid Imamate (held by the Fatimids). Islamic cultures' protected-minority custom halves the order cost of other faiths.
- **Sanctioned Wars:**
  - Authorities call them against nearby cities of another faith, or against realms of their own faith in bad standing.
  - Realms of the faith may join: +1 morale against the target's owner and 20% cheaper recruits. Turning back costs men and standing.
  - Taking the target brings coin and Piety.
  - As you chose, buttons say "Sanctioned War" and the description uses each faith's own words.
- **Computer players:**
  - They seek trade, alliances and marriages, demand vassalage from much weaker enemies, and join Sanctioned Wars of their faith.
  - They keep their treaties when choosing wars.
  - They only propose deals the other side accepts. Offers to you are rationed: one open offer per realm.
- **Screens:**
  - A new Diplomacy window (**G**):
    - realms with stance and attitude, and the reasons behind attitude;
    - the treaties in force, and a deal builder that shows the answer as you build;
    - offers to you, with Accept and Decline, and a Sanctioned War section.
  - Faith pressure in the city panel.
  - Turn-summary lines for deals, offers, broken treaties, allies, payments, tribute, ceasefires and Sanctioned Wars.

## Owner requests during this phase

- **Multi-turn march orders, coloured by turn:**
  - Right-clicking beyond this turn's reach now keeps the rest of the route as the army's order, and it carries on each turn until it arrives or is stopped (contact, closed border, battle).
  - Orders can be given with no movement left; they start next turn. This was the "broken" right-click.
  - The route is drawn as a trail coloured by turn: green for this turn, then yellow, orange, red, purple and blue, with a larger dot where each turn ends.
- **One-page city panel built from icons:**
  - **Header:** a crown for a capital, a size badge (more towers for bigger cities) and an anchor for ports.
  - **Top rows:** governor; population and growth; public order and income as headline numbers, with the breakdown on hover; tax buttons; faiths in one line, with the details on hover.
  - **Icon grids:** buildings, what can be built, garrison, what can be recruited, and agents.
  - **Queues:** queued buildings and units fill with green as they progress; click one to cancel it.
  - The Overview tab is gone. Its local names and sources moved into a small **ⓘ** hover in the title (see deviations).

## Playtest changes (owner, 29 November 2026)

- **Construction you can see:** buildings under construction (hammer mark) and units in training get their own green-edged rows, with the turns left and green progress.
- **Hover cards:** hovering any building, unit or agent icon shows its name and what it does: the building's role and its level's effects in words, the unit's kind and role, the agent's job, plus cost and time.

## Brief §10 Phase 5 acceptance

| Criterion | Result | Evidence |
|---|---|---|
| Every diplomatic item can be proposed and executed | ✅ | `diplomacy.test.ts`: peace, ceasefire, alliance, trade rights, access, map information, payments (once and yearly), overlordship with tribute, marriage, settlement exchange, joining a war, breaking an alliance |
| Chanyuan-style payments create no vassal link (test) | ✅ | A 10-year annual payment leaves both realms without an overlord, and the relation is not overlordship |
| The AI follows the acceptance threshold (tests) | ✅ | For a range of offers, acceptance is exactly value + attitude > threshold, and the preview's likelihood matches |
| Religion shares sum to 100% within rounding | ✅ | Property test over random places of worship and 5 years of conversion: every share is a whole basis point, and the total is exactly 10,000 |
| A Sanctioned War can be declared, joined and resolved | ✅ | Test: joining starts the war and raises standing; taking the target ends it with coin; turning back costs men |

## Test results

- **Unit, property and determinism tests:** 279 pass, with line coverage of 97%.
- **Browser tests:** 12 pass with no console errors. The new diplomacy test shows relations, builds a deal with its live answer and proposes it.
- **Data checks pass,** now including treaties and religious authorities.
- **Long runs** (3 seeds × 200 turns, then 2 × 120 after the final fixes):
  - no invariant failures;
  - about 120 accepted deals and 7 Sanctioned Wars per 50 years;
  - 7–15 alliances standing at the end;
  - 0–2 dynasties ending per century.

## Performance (brief §10.1, your Mac, 60 Hz, CPU slowed ×4)

- **Panning:** 57 fps (worst frame 21 ms) at medium zoom and 56 fps (22 ms) close in.
- **First load:** 0.54 s.
- **Download:** 0.52 MB of JavaScript.
- **Slowest full computer turn:** about 0.8 s.
  - Closed borders had sent it to 9 s: the computer kept searching for routes through land it may not enter.
  - A quick check on the map of about 100 regions now skips those searches.

## Known issues

- **No calling Sanctioned Wars yourself in this slice:** a ruler may only call one where his faith has no authority. Every playable faith in the regional slice has one, so the option first appears with the full world (Phase 6a). The rule itself is tested.
- **No tribute missions yet:** East Asian tribute missions wait for the East Asian courts of Phase 6a.
- **Turning down an ally's call costs nothing yet:** the summary asks, but there is no penalty. Breaking an alliance outright does cost reputation.
- **No ceasefire guarantee:** a ceasefire expires to neutral rather than peace. You can propose peace any time.
- **The computer judges garrisons through the fog** when choosing targets (unchanged from Phase 4).
- **Unchanged:** simplified fleets (Phase 6b), and the development-only lint warnings.

## Deviations, and why

- **The Overview tab became a hover:** you asked for it to go. The brief (§10 Phase 1) requires settlements to show their provenance, so it now sits in a small ⓘ hover in the city's title. **Please tell me if you'd rather drop it entirely.** That would need a decision against the brief.
- **Two religious authorities were added** as non-playable seats with no armies: the Ecumenical Patriarchate and the Abbasid Caliphate. (Stated at the start of the phase.)
- **Starting trade rights for every pair at peace,** so the economy doesn't drop suddenly now that trade needs a treaty.
- **Save format 6,** with a migration from format 5 and a fixture-save test. Format-5 saves load with free trade between realms at peace and no treaties.
- **Data:**
  - New files: `data/diplomacy/treaties_1000.json` and `data/authorities/authorities.json`.
  - Cultures gained a protected-minority flag.
  - `balance.json` gained diplomacy, religion and AI entries, each with a reason.
  - Nothing was deleted or bulk-rewritten.

## How to playtest

Follow `docs/PLAYTEST_PHASE_5.md` (about 40 minutes, 25 steps). It also covers your two new requests: right-click far away to see the coloured route, and click any city for the one-page panel.

## Next: Phase 6a in one paragraph

The full world:
- about 250 settlements (up from 103) and every faction of the brief, as data with sources;
- all four kinds of regions;
- ocean-navigation rules and cultural lands across the whole map;
- a provenance report to review together.

East Asian tribute missions and the "call a Sanctioned War" option for faiths without an authority become playable there.
