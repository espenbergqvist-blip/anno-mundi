# Phase 4 plan — Characters and agents

Started 28 November 2026 after the owner approved Phase 3. Brief sections: §5.6 (characters, family trees, traits), §5.7 (agents), §5.1 (ageing by calendar year), §5.4 (governor effects on income and corruption), §5.5 (governor traits in order), §6 (commanders), §10 Phase 4 acceptance.

## Restated in plain language
Every faction gets a ruling family:
- **The family:** a ruler, a spouse, heirs and relatives, with their real names in 1000 where known, and generated relatives where not.
- **Attributes:** each character has Command, Administration, Piety and Influence (0–10) and Renown (Feared −5 to Honoured +5).
- **Life:** characters age by calendar year, marry, have children and die. When the ruler dies, the culture's succession law picks the heir:
  - Primogeniture
  - Seniority
  - Designation (the ruler names an heir; an Influence check prevents disputes)
  - Elective or Tanistry (a council weighs relatives by Influence and Renown)
- **End of a dynasty:** with no eligible heir the faction is destroyed and its cities become Independent. Women can rule where the culture's data allows.
- **Traits and retinue:** characters gain and lose original traits from what they do, such as winning battles, governing well or poorly, or building. They collect up to 8 retinue members.
- **Generals and governors:** family members lead armies (their Command replaces today's unnamed captains). As governors they change a city's income, corruption and order.
- **Adoption:** a non-family captain who wins a major battle may be offered adoption.

Five kinds of agents are recruited from buildings, cost upkeep, are capped by the number of settlements, and move on the map. Each action shows its success chance first, from a formula clamped to 5–95%:
- **Diplomat:** bribes armies and settlements.
- **Spy:** reveals what is hidden and helps open gates in sieges.
- **Assassin:** kills characters or sabotages buildings.
- **Merchant:** earns coin on resources.
- **Cleric:** spreads its faith and raises order.

## Assumptions (stated; I continue unless the owner objects)
1. **Starting families:** real rulers of 1000 with their known spouses and children where they are reasonably well known, marked *estimated* ("model knowledge — needs verification") and `[U]` where shaky. Other relatives are generated and marked *invented*. Childless historical rulers (Basil II, Otto III) get their real succession situations: Basil's brother Constantine; an elective succession for the HRE (a faction override, with the rationale in HISTORY_NOTES).
2. **Traits:** about 50 original traits and 15 retinue types now. The brief's full ~80 (including 3 unique traits per playable faction) completes in Phase 6b with the equal-depth rule.
3. **Personal events only:** marriage offers, births, coming of age, deaths, adoption offers and retinue arrivals are simple rule-based character events. The historical events system stays in Phase 7.
4. **Diplomat scope:** bribery now. "Opens diplomacy" means the diplomacy window as it stands (war and peace). Full treaties come in Phase 5.
5. **Clerics** shift religion shares with the existing faith data. Religious authorities, standing and Sanctioned War stay in Phase 5.
6. **Fleets** remain simplified (Phase 6b).

## Questions for the owner
1. **Fog of war?** Spies only matter if some things are hidden. Proposal: you see the land near your own cities, armies and agents. Elsewhere you see the map and who owned it when you last looked, but not enemy armies. This changes the feel of the game: today you see everything.
2. **Rulers on screen:** a family-tree window opened from the top bar (with the ruler's portrait as a coloured initial, no artwork), plus a character card wherever a character appears (army panel, city panel). OK, or do you want something else?

## Task list (milestones; each ends with tests green and a commit)
- **4a Character core:**
  - character state with stable ids (save format 5 plus migration);
  - attributes, age and health, ageing by calendar year, lifespan roll, natural death;
  - coming of age by culture;
  - starting families in `data/characters/*.json` with provenance;
  - tests: ageing is independent of pacing; no NaN or negative values.
- **4b Family and succession:**
  - marriages (rule-based offers), births by age and traits, the family tree data;
  - the 4 succession laws, faction overrides and female rulers by culture data;
  - designation and elective council checks;
  - dynasty death sends cities to Independent;
  - tests for all 4 laws and a 3-generation run.
- **4c Traits and retinue:**
  - `data/traits/*.json` with triggers in a small whitelisted condition language, validated and never `eval`;
  - levels, opposing traits, attribute effects; retinue with up to 8 slots;
  - tests: each trigger fires as defined.
- **4d Generals and governors:**
  - armies are led by a character, or a captain with experience only;
  - Command feeds the battle resolver;
  - governors affect income, corruption and order;
  - battle trait triggers; adoption offer after a major win.
- **4e Agents:**
  - agent state, recruitment from buildings, upkeep, cap per settlement count, map movement;
  - the 5 types with their actions; formulas in `balance.json`, clamped to 5–95%;
  - the success preview uses the same formula as the roll;
  - tests: chances match the formula and the clamp.
- **4f Fog of war** (if the owner agrees): per-faction visibility and seen-before bitsets; the screen and the AI read only `viewFor(faction)`; spies widen sight.
- **4g Computer players:** AI families (marriages, designation), governors and generals assigned, agents recruited and used within work-unit budgets.
- **4h Screens:**
  - family tree (3+ generations), character card, agent panel, agent action dialog with chances;
  - turn-summary lines (births, deaths, successions, marriages, traits, agent results).
- **4i Balance and acceptance:**
  - long runs (no dynasty collapse cascade, sensible lifespans);
  - docs, playtest checklist, report, deploy.

## Open risks
- **Data effort:** starting families for 46 factions is a big job. Smaller AI factions get a generated family with only the ruler's historical name.
- **Collapse cascades:** dynasty-death cascades could empty the map; long runs will watch the extinction rate, and balance can tune fertility.
