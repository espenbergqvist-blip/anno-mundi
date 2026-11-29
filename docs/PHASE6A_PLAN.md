# Phase 6a plan — World data (the full world)

Started 29 November 2026 after the owner approved Phase 5. Brief sections: §4 (region types), §5.8 (ocean navigation), §7.1–7.6 (factions, settlements, fields, cultures, provenance, representation), §10 Phase 6a acceptance.

## Restated in plain language
The game grows from the regional slice to the whole inhabited world of 1000:
- **Settlements:** about 250, at least 200, spread by region roughly as the brief's table, and every faction in §7.1 as data. At least 30 factions are playable.
- **Land:** every land tile belongs to one of four kinds of region:
  - **settled:** around a settlement;
  - **cultural land:** named after the peoples who live there, never captured, and the game says plainly this is a limit of its design, not a historical claim;
  - **uninhabited:** Aotearoa and Rapa Nui at the start;
  - **wilderness:** the deep Sahara, interior Greenland and the high Arctic, crossable with attrition.
- **Ocean navigation:** open ocean needs deep-water skill, and the brief's named seas stay crossable.
- **Equipment for every culture:** each of the 16 culture groups gets given names and a basic troop roster; each faith gets a place of worship. The full equal-depth rosters, unique traits, faction events and unique buildings are Phase 6b.
- **Provenance:** a provenance report lists every uncertain item, and each has an entry in the history notes. We review it together at the end.

## Assumptions (stated; I continue unless the owner objects)
1. **Playable factions:** the brief's ★ list, verified, with each change of tier justified.
2. **Data honesty:** historical fields are *estimated* ("model knowledge — needs verification") unless a source was actually opened, and uncertain items carry `[U]`.
3. **Rulers:** new playable factions get their ruler of 1000 by name, and an heir where well known; other relatives are generated and marked as such.
4. **Starting treaties:** the 1000 treaties are extended where well established, for example the Song–Liao war (ended by the Chanyuan treaty of 1005, which is a later event) and Fatimid suzerainty in the Hejaz.
5. **The regional slice stays** as a smaller, faster scenario.

## Owner decisions (29 November 2026)
1. **The full world is the default scenario;** the regional slice stays selectable in the New game window.
2. **No closed cultural lands (an owner change to brief §4 and §10 Phase 6a):** Aboriginal lands and other thinly peopled areas become small, poor village settlements that can be conquered like the rest of the game.
   - The villages are Independent, named after real places and peoples, and described respectfully (rule 12).
   - Truly empty land stays wilderness: polar ice, interior Greenland, the deep Sahara and other desert cores.
   - Aotearoa and Rapa Nui stay uninhabited at the start (people arrived c. 1150–1300), settleable later by events (Phase 7).
   - The region types in play are therefore settled, uninhabited and wilderness. The cultural-land type remains in the schema, unused.

## Task list (milestones; each ends with tests green and a commit)
- **6a-1 Region types:**
  - `data/map/region_polygons.geojson` for uninhabited regions and wilderness;
  - the bake assigns every land tile to exactly one region: settled regions spread to all other land, so remote villages hold large, thinly peopled regions;
  - region types in `regions.json`, validated;
  - movement and attrition rules per type;
  - the screen shows wilderness and uninhabited regions by name.
- **6a-2 Cultures and faiths:**
  - given-name lists for all 16 culture groups;
  - a generic troop roster for the 10 groups that have none (about 6 units each);
  - a place of worship for every religion that lacks one.
- **6a-3 Factions:** the full §7.1 list as data (tiers, cultures, religions, succession, lineage, female rulers, colours, endonyms), and rulers of 1000 for the playable factions.
- **6a-4 Settlements:**
  - about 150 new settlements, plus small village settlements across Australia, Siberia, the Americas, the Sahara's oases and other thinly peopled lands (owner decision), with every §7.3 field and per-field provenance, in the per-region files;
  - re-bake the map (island rule) and the regions;
  - check the regional distribution within ±20%.
- **6a-5 The world scenario:** `world_1000` with all settlements, playable factions, starting treasuries and treaties; a scenario choice in the New game window; AI budgets checked with about 60 realms.
- **6a-6 Ocean navigation:** sea lanes and sailing respect open ocean (deep-water cultures only); sea trade the same.
- **6a-7 Acceptance:**
  - the provenance report, with a history-notes entry for every `[U]`;
  - long runs on the full world and performance;
  - docs, checklist, report, deploy;
  - the provenance review with the owner.

## Open risks
- **Data volume:** about 150 settlements × about 15 checked fields. Everything is model knowledge, marked estimated, and needs the owner's or a scholar's review over time.
- **AI turn time:** about 60 realms; budgets may need tuning to stay under the brief's limits.
- **Map at 0.25°:** islands and coasts in Southeast Asia and Oceania may need region overrides.
