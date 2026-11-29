# Phase 5 plan — Diplomacy and religion

Started 29 November 2026 after the owner approved Phase 4 (with playtest changes). Brief sections: §5.10 (diplomacy), §5.11 (religion), §5.15 (AI: allies, peace, attitude), §10 Phase 5 acceptance.

## Restated in plain language
Realms deal with each other through treaties instead of only war and peace.
- **Stances:** war, neutral, ceasefire (4 years), peace, alliance and overlordship.
- **Offers:** a deal can bundle several things:
  - payments, one-time or yearly, in either direction (Chanyuan-style payments create no vassalage);
  - trade rights, military access, alliance, peace, ceasefire and overlordship;
  - marriage, map information, a settlement exchange, demands, joining a war and breaking an alliance.
- **Vassals:** a vassal pays its overlord every year, follows it into defensive wars, and is protected.
- **Reputation:** every realm has one, from Untrustworthy to Exemplary. Broken treaties, assassinations, sacking and betraying allies lower it; years of kept treaties raise it.
- **Attitude:** each computer realm has an attitude (−100 to +100) towards every other realm, built from listed modifiers. It accepts an offer only when the offer's value, adjusted by attitude, beats a threshold. The screen shows *Unlikely*, *Possible* or *Likely* before you send.

Religion becomes active:
- **Spread:** faith shares in each settlement shift each year under pressure from places of worship, clerics, neighbours, the governor's faith and Piety, and (weakly) trade.
- **Order:** public order falls as the ruler's faith loses ground, softened by tolerance traits and culture flags (for example protected-minority status in Islamic realms).
- **Authorities:** the Papacy, the Ecumenical Patriarchate, the Abbasid Caliphate and the Fatimid Imamate (held by the playable Fatimids) have attitudes towards rulers of their faith.
- **Standing:** good standing gives order and diplomacy bonuses; bad standing risks a declaration against the realm.
- **Sanctioned War:** an authority, or a ruler with Piety ≥ 7 where a faith has no authority, may declare one against a settlement held by another faith or by a realm in bad standing.
  - Joiners gain morale and recruitment bonuses, and lose men to desertion if they turn back.
  - Rewards are coin and Piety.
  - Text stays factual and even-handed.

## Assumptions (stated; I continue unless the owner objects)
1. **East Asian tribute missions** are built as a mechanic now. They only appear in play when East Asian courts arrive with the full world (Phase 6a); the regional slice has none.
2. **New non-playable seats:** the Ecumenical Patriarchate and the Abbasid Caliphate are added as religious authorities (no armies, one seat each: Constantinople and Baghdad), like the Papacy. The Fatimid Imamate is the Fatimid player faction itself.
3. **Map information** shares fog-of-war sight for as long as the treaty lasts. **Military access** lets armies pass through the other's land; without it, entering a neutral realm's land is refused.
4. **Settlement exchange** swaps settlements between the two realms, or gives one in return for other items.
5. **The 1000 starting treaties** come from data with provenance:
   - Fatimid overlordship of the Zirids (the brief's reference case);
   - peace between Byzantium and the Fatimids (the truce of the 990s, [U]);
   - war between Byzantium and Bulgaria (Basil II's campaigns).
6. **The First Crusade call of 1095** is an event for Phase 7. The Sanctioned War mechanic is built now.

## Owner decisions (29 November 2026)
1. **Marriages are a diplomatic choice:**
   - The player offers a family member to another house, as a deal item.
   - Marriage ties raise attitude and can come with an alliance.
   - The computer still arranges its own matches, and now also marries across houses.
2. **Sanctioned War wording:** buttons and summaries say "Sanctioned War". The description names each faith's own term (for example "a call to arms by the Pope", "a call to jihad").

## Task list (milestones; each ends with tests green and a commit)
- **5a Diplomatic state:**
  - stances per pair, treaties with items and durations, reputation, grievances, starting treaties from data;
  - save format 6 plus migration;
  - the old war/peace data moves into stances.
- **5b Offers and acceptance:**
  - the `ProposeDeal` command with item bundles;
  - value scoring per item;
  - attitude from listed modifiers, a threshold rule, and an Unlikely / Possible / Likely preview from the same function;
  - treaties executed: payments yearly, overlordship duties, ceasefire expiry, alliance calls, military access, map information;
  - treaty breaking with reputation penalties.
- **5c Religion:**
  - yearly conversion pressure (places of worship, clerics, neighbours, governor, trade);
  - order from faith share with tolerance traits and culture flags;
  - religious authorities and standing (gained by piety, buildings and obedience; lost by attacking co-religionists or ignoring calls).
- **5d Sanctioned War:**
  - declaration rules, joining, morale and recruitment bonuses, desertion for turning back, rewards;
  - factual event text.
- **5e AI diplomacy:**
  - offers and replies by rule, alliances honoured (joining wars unless it breaks the 2-war limit), peace seeking;
  - overlords calling vassals, joining sanctioned wars when devout;
  - all within work units.
- **5f Screens:**
  - a diplomacy window with relations, stance, attitude and its reasons, reputation, and a deal builder with the likelihood shown live;
  - treaty list, religion panel (shares, pressure and its causes, standing), Sanctioned War notices;
  - turn-summary lines.
- **5g Balance and acceptance:**
  - every item proposable and executable (tests);
  - Chanyuan-style payment creates no vassal link (test);
  - AI follows the threshold (tests);
  - religion shares sum to 100% (property test);
  - a Sanctioned War can be declared, joined and resolved (test);
  - long runs, docs, checklist, report, deploy.
