# Anno Mundi — Data specification

Status: Phase 0 draft for owner approval · 28 November 2026

All game content lives in `/data` as JSON. Every file is checked by a Zod schema when you run `npm run validate-data`, and the build fails if any check fails. This document explains each kind of record in plain English and shows one example. Numbers follow the integer units in `ARCHITECTURE.md` §6: percentages in basis points (37.5% = 3750), multipliers in hundredths (×1.7 = 170).

---

## Shared building blocks

**IDs** are lowercase slugs (`a–z`, `0–9`, `_`), unique within their kind and never renamed once used, because saves refer to them. Display names come from the record or from `locales/en.json`.

**Provenance** appears on every historical record and on key fields:

```json
{ "status": "estimated", "sourceIds": [], "note": "model knowledge — needs verification" }
```

- `status`: `documented` (a named source the agent actually opened, or one the owner supplied), `estimated` (reasoned; the reasoning goes in `note`), or `invented` (a game necessity such as a unit's attack value).
- `sourceIds`: ids from `data/sources.json`. Required and non-empty when `status` is `documented`.
- `note`: free text. Must contain `[U]` when the item is uncertain or contested; the provenance report collects these.

**Localised names** are a list: `[{ "lang": "ar", "name": "al-Qāhira", "script": "Latn" }]`. `lang` is an ISO 639 code (639-3 where 639-1 has none, e.g. `ang` Old English, `orv` Old East Slavic); `script` is ISO 15924 and optional. A name in its original script (`"القاهرة"`, `"Arab"`) may sit beside its romanisation.

---

## 1. `data/balance.json` — every tunable number

Each entry: a value and a `why`. Grouped by system.

```json
{
  "economy.taxFactor.high": { "value": 140, "why": "Multiplier ×1.4 for High tax (brief 5.4)." },
  "map.openOceanKm": { "value": 400, "why": "Spike showed 400 km keeps all enclosed seas coastal (brief §4)." },
  "ai.budget.fullWorld.pathNodes": { "value": 120000, "why": "Calibrated to ~150 ms per faction; recalibrate in Phase 6b." }
}
```

Rules: keys are dotted paths; values are integers or integer arrays; every change after Phase 2 is logged in `PROGRESS.md` (old value, new value, reason).

## 2. `data/sources.json` — bibliography

```json
{
  "id": "ncmh3",
  "author": "Timothy Reuter (ed.)",
  "title": "The New Cambridge Medieval History, Volume 3: c.900–c.1024",
  "year": 1999,
  "publisher": "Cambridge University Press",
  "url": null,
  "accessed": null,
  "consultedBy": "owner"
}
```

`consultedBy` is `owner` (the owner has it), `agent-web` (the agent opened `url` on `accessed` date), or `listed` (a recommended reference nobody has checked yet; cannot back a `documented` status).

## 3. `data/factions/*.json` — factions

```json
{
  "id": "fatimids",
  "name": "Fatimid Caliphate",
  "endonyms": [{ "lang": "ar", "name": "al-Khilāfa al-Fāṭimiyya", "script": "Latn" }],
  "tier": "playable",
  "culture": "arab_andalusi",
  "religion": "shia_islam",
  "religionSubtype": "ismaili",
  "ruler1000": "al_hakim",
  "capital": "cairo",
  "heartland": ["cairo", "alexandria", "damascus"],
  "rivals": ["byzantium", "abbasid_authority"],
  "personality": "devout",
  "successionLaw": null,
  "lineage": "patrilineal",
  "femaleRulersAllowed": false,
  "startingTech": ["paper", "astrolabe_improvements"],
  "emblem": "emblems/fatimids.svg",
  "color": "#2e8f4f",
  "religiousAuthority": "fatimid_imamate",
  "provenance": { "status": "estimated", "sourceIds": [], "note": "model knowledge — needs verification" }
}
```

- `tier`: `playable`, `ai_major`, or `religious_authority` (non-playable seat such as the Papacy). Independent polities are not factions; see settlements.
- `successionLaw`: `null` means "use the culture's law"; set it to override for one faction (proposed change, see `PHASE0_REPORT.md`).
- `lineage`: `patrilineal`, `matrilineal`, or `bilateral` (proposed change).
- Validation: capital and heartland settlements exist and are owned by this faction in 1000; at least 2 settlements for playable factions; rivals exist.

## 4. `data/cultures/*.json` — culture groups

```json
{
  "id": "sahelian",
  "name": "Sahelian West Africa",
  "successionLaw": "seniority",
  "comingOfAge": 16,
  "castleName": { "default": "tata" },
  "learningBuildingName": "House of Learning",
  "hasHorses": true,
  "hasCamels": true,
  "hasElephants": false,
  "deepWater": false,
  "uniqueBuilding": "sahel_caravan_market",
  "unitRoster": "roster_sahelian",
  "namePools": { "male": ["…"], "female": ["…"] },
  "provenance": { "status": "estimated", "sourceIds": [], "note": "[U] castle name is a placeholder pending research" }
}
```

`successionLaw` is one of `primogeniture`, `seniority`, `designation`, `elective`. `deepWater` true for Norse, Polynesian and Indian Ocean monsoon cultures.

## 5. `data/religions/*.json`

```json
{
  "id": "buddhism",
  "name": "Buddhism",
  "subtypes": ["theravada", "mahayana", "vajrayana"],
  "clericName": "monk",
  "placeOfWorshipChain": "chain_buddhist_worship",
  "authority": null,
  "minorityOnly": false,
  "toleranceFlags": [],
  "description": "locale:religion.buddhism.desc",
  "provenance": { "status": "estimated", "sourceIds": [], "note": "model knowledge — needs verification" }
}
```

`authority` names a religious-authority faction id where one exists. `minorityOnly` is true for Judaism, Zoroastrianism and Jainism in v1. Labels such as "pagan" are rejected by a word-list check in the validator.

## 6. `data/settlements/<region>.json` — settlements

One file per world region, a list of records with the fields from brief §7.3. **Phase 1 validates a subset** (identity, place, type, tier, owner, port/river/capital flags, founding year, provenance with `fieldProvenance` for `owner1000`, `foundedYear` and `localNames`); the economy fields below become required in Phase 2:

```json
{
  "id": "anuradhapura",
  "name": "Anuradhapura",
  "localNames": [{ "lang": "si", "name": "Anurādhapura", "script": "Latn" }],
  "modernName": "Anuradhapura, Sri Lanka",
  "lat": 8.31, "lon": 80.40,
  "regionName": "Rajarata",
  "type": "city", "tier": 3,
  "gamePopulation": 2400,
  "historicalPopulationEstimate": null,
  "owner1000": "chola",
  "localPolityName": null,
  "culture": "south_asia",
  "religionShares": { "buddhism": 8000, "hinduism": 2000 },
  "startingBuildings": [["core_government", 2], ["walls", 2], ["buddhist_worship", 3]],
  "resources": ["pearls", "grain"],
  "isPort": false, "onRiver": false, "wallLevel": 2,
  "isCapital": false, "heartlandOf": ["sinhalese"], "greatCity": false,
  "foundedYear": null,
  "provenance": { "status": "estimated", "sourceIds": [], "note": "model knowledge — needs verification" },
  "fieldProvenance": {
    "owner1000": { "status": "estimated", "sourceIds": [], "note": "[U] Chola conquest of the north usually dated c. 993; v1 brief listed it as Sinhalese" },
    "gamePopulation": { "status": "invented", "sourceIds": [], "note": "game scale" },
    "religionShares": { "status": "estimated", "sourceIds": [], "note": "[U] proportions are illustrative" },
    "foundedYear": { "status": "estimated", "sourceIds": [], "note": "ancient foundation; null used" },
    "localNames": { "status": "estimated", "sourceIds": [], "note": "model knowledge — needs verification" }
  }
}
```

Derived at bake time (not written by hand): `tile`, `regionType`, `landForced`.

Validation: unique id; land tile after the island rule; at least 2 tiles (Chebyshev, with wrap; tiles are 0.25°, about 28 km) from every other settlement; owner exists or is `independent` with `localPolityName`; religion shares sum to exactly 10000; `fieldProvenance` present for `gamePopulation`, `owner1000`, `foundedYear`, `religionShares`, `localNames`; tier within the city or castle range.

**Adding a settlement:** add a record to the right regional file → `npm run bake-regions` → `npm run validate-data` → check the bake report for spacing and forced tiles.

## 7. `data/map/` — baked map and region inputs

- `tiles.bin.gz`, `tiles.meta.json`, `bake_report.md`/`.json`: produced by `npm run bake-map`; never edited by hand. Layout in `ARCHITECTURE.md` §10. `tiles.meta.json` also records each settlement's derived tile and `landForced` flag.
- `named_seas.json`: boxes used by the bake report to count open-ocean tiles per sea; `mustHaveNoOpenOcean` seas fail the build if any appear.
- `region_polygons.geojson`: hand-drawn polygons for cultural-land, uninhabited and wilderness regions. Properties: `id`, `name`, `type` (`cultural` | `uninhabited` | `wilderness`), `peoples` (for cultural lands, the names of the peoples), `settledBy` (event id that can settle an uninhabited region), `provenance`.
- `region_overrides.json`: corrections to the flood fill, as `{ "tile": [col, row], "region": "id" }` or `{ "tile": [col, row], "force": "land" | "water" }`.

```json
{ "id": "aotearoa", "name": "Aotearoa", "type": "uninhabited", "settledBy": "evt_polynesian_aotearoa",
  "provenance": { "status": "estimated", "sourceIds": [], "note": "[U] settlement c. 1250–1300 per current dating" } }
```

## 8. `data/resources.json`

```json
{ "id": "silk", "name": "Silk", "baseValue": 40, "kind": "luxury", "mineable": false,
  "provenance": { "status": "invented", "sourceIds": [], "note": "game value" } }
```

Enslaved people are not a resource. Historical slave trading may appear only as context text in events and encyclopedia entries.

## 9. `data/units/*.json` — units and rosters

```json
{
  "id": "nubian_archers",
  "name": "Nubian Archers",
  "culture": "nile_horn",
  "era": "early",
  "men": 120,
  "attack": 4, "defence": 3, "armour": 1, "morale": 7,
  "missile": 9, "charge": 0,
  "upkeep": 60, "cost": 320, "turns": 1,
  "tags": ["infantry", "missile"],
  "recruitFrom": ["missile", 1],
  "requiresTech": [],
  "description": "locale:unit.nubian_archers.desc",
  "provenance": { "status": "estimated", "sourceIds": [], "note": "reputation of Nubian archery is well attested; stats invented" }
}
```

A roster file lists unit ids per culture and era. Validation: 10–16 units per culture group, every playable faction reaches at least 10 recruitable units, no cavalry tags for cultures with `hasHorses: false`, gunpowder tags only with a gunpowder tech requirement.

## 10. `data/buildings/*.json` — building chains

```json
{
  "id": "chain_markets",
  "name": "Markets",
  "levels": [
    { "level": 1, "name": "Market Square", "minTier": 2, "cost": 400, "turns": 2,
      "requires": { "culture": null, "religion": null, "tech": [] },
      "effects": [{ "kind": "tradeBp", "value": 1000 }, { "kind": "taxBp", "value": 500 }] },
    { "level": 2, "name": "Covered Market", "minTier": 3, "cost": 900, "turns": 3,
      "requires": {}, "effects": [{ "kind": "tradeBp", "value": 2000 }] }
  ],
  "cityOnly": false, "castleOnly": false, "coastal": false,
  "provenance": { "status": "invented", "sourceIds": [], "note": "game structure" }
}
```

Effect kinds are a closed list in the schema (`taxBp`, `tradeBp`, `growthBp`, `orderBp`, `squalorBp`, `recruitSlots`, `wallLevel`, `agentRecruit`, `conversionBp`, `techDiffusionBp`, `supplyTurns`, …). Culture-specific names use `nameByCulture: { "arab_andalusi": "Madrasa" }`.

## 11. `data/traits/*.json` — traits and retinue

```json
{
  "id": "shrewd_administrator",
  "name": "Shrewd Administrator",
  "levels": [
    { "level": 1, "label": "Careful Steward", "effects": { "administration": 1 } },
    { "level": 2, "label": "Shrewd Administrator", "effects": { "administration": 2 } }
  ],
  "opposes": ["spendthrift"],
  "triggers": [
    { "when": "governorEndTurn", "if": "settlement.incomeGrowthBp >= 500", "chanceBp": 800, "gain": 1 }
  ],
  "description": "locale:trait.shrewd_administrator.desc",
  "provenance": { "status": "invented", "sourceIds": [], "note": "original trait" }
}
```

Trigger conditions use a small whitelisted expression language parsed at validation time, never `eval`. Retinue records are similar, with `slotKind` and `gainedBy` (event ids).

## 12. `data/events/*.json` — historical events

```json
{
  "id": "evt_black_death_onset",
  "kind": "historical_force",
  "window": { "fromYear": 1346, "toYear": 1360 },
  "chanceBpPerYear": 4000,
  "conditions": ["tradeRouteExists('black_sea')"],
  "effects": [{ "kind": "startPlague", "origin": "kaffa", "severityBp": 3000, "years": 5 }],
  "text": "locale:event.black_death_onset",
  "provenance": { "status": "estimated", "sourceIds": [], "note": "onset 1346–47 in the Black Sea region; spread mechanics invented" },
  "historyNotesAnchor": "#black-death"
}
```

`kind`: `fixed`, `historical_force` or `diffusion`. Chances are per year and converted by pacing. Effects are a closed list.

## 13. `data/tech/*.json` — technologies

```json
{
  "id": "counterweight_trebuchet",
  "name": "Counterweight trebuchet",
  "originRegion": "eastern_mediterranean",
  "startYear": 1150,
  "unlocks": ["unit:siege_counterweight", "equipment:counterweight"],
  "provenance": { "status": "estimated", "sourceIds": [], "note": "[U] origin and date debated" }
}
```

Each faction's `startingTech` carries its own provenance in the faction file.

## 14. `locales/en.json` — player-facing text

Flat keys: `"unit.nubian_archers.desc": "…"`. No player-facing string appears in TypeScript. A validator checks that every `locale:` reference resolves and that no banned term appears outside an attributed quotation.

## 15. Saves

Defined in `ARCHITECTURE.md` §13. Validated by a Zod schema on load; failure shows "This save could not be read" plus the reason, never a crash.

## 16. Phase 2 additions

- `data/scenarios/<id>.json` — a playable scenario: `settlements` (ids taking part), `playableFactions`, `defaultFaction`, `startingTreasury` (coin for every faction holding a settlement in it). Validation: every playable faction holds at least 2 of the scenario's settlements; every owner has a treasury.
- `data/map/regions.json` — produced by `npm run bake-regions`: one region per settlement (`region` index used in the tile layer, `tiles`), `adjacency` (settlement pairs), `seaLanes` (port pairs with route length in tiles). Never edited by hand.
- Settlements now require the full §6 record: `gamePopulation` must reach the city tier's minimum (`settlement.cityTierMinPop`) or stay within the castle cap; `startingBuildings` must include `core_government` at the settlement's tier, `walls` at `wallLevel`, and respect coast, resource, faith, culture and tier requirements.
- Building chains (`data/buildings/*.json`) follow §10 with `years` (build time in years; turns = years × pacing) and a closed effect list in `packages/sim/src/data/schemas.ts`. Level *n* of `core_government` is built from tier *n*−1 and needs tier *n*'s population.
- Units (`data/units/<culture>.json`) follow §9 with `recruitFrom: [chain, minLevel]`; rosters are per culture group in Phase 2.

## 17. Phase 4 additions — characters

`data/characters/*.json` — the people of 1000:

```json
{
  "id": "basil_ii",
  "faction": "byzantium",
  "name": "Basil II",
  "female": false,
  "birthYear": 958,
  "deathYear": null,
  "father": "romanos_ii",
  "mother": null,
  "spouse": null,
  "role": "ruler",
  "heir": false,
  "attributes": { "command": 9, "administration": 8, "piety": 6, "influence": 7, "renown": 1 },
  "provenance": { "status": "estimated", "sourceIds": [], "note": "emperor 976–1025; unmarried; model knowledge — needs verification" }
}
```

- `role`: `ruler` (one per faction), `family` (relative or spouse) or `captain` (a commander outside the family, such as al-Mansur in Córdoba).
- `deathYear` is set only for ancestors who died before 1000, so family trees reach back.
- A `family` record with a spouse, no parents and `heir: false` is treated as having married into the dynasty, so it cannot inherit.
- Attributes are game values (0–10; Renown −5 to +5). Identities, dates and relationships are historical estimates; uncertain items carry `[U]`.
- Validation: links exist; spouses name each other; a father is male and a mother female, each at least 12 years older than the child; no living person over 95 in 1000; one ruler per faction.
- At game start each person gets a rolled lifespan. A faction with no records gets a generated family. A dynasty with fewer than `character.minStartingHeirs` possible heirs gets generated adult cousins.

`data/names/*.json` — given names per culture group (`culture`, `male`, `female`; at least 5 each), used for people born or generated in play. Validation: every culture of a faction in a scenario has a list.

`data/traits/traits.json` and `data/traits/retinue.json` follow §11, with these Phase 4 details:

- **Trait effects** are a closed list: `command`, `administration`, `piety`, `influence`, `renown` (attribute points), `lifespan` (years), `governorOrderBp`, `governorIncomeBp` and `morale` (points added to every unit of a general's army).
- **Trigger moments** (`when`): `yearly`, `governor` (yearly, for a settlement's governor) and `battle` (after a battle, for its general).
- **Conditions** use the whitelisted language in `packages/sim/src/characters/conditions.ts`, whose variable list is the only vocabulary. `validate-data` parses every condition.
- **Opposites:** gaining a trait first removes a level of an opposing trait.
- **Retinue:** at most one new retinue member per check, and at most 8 in all.
- **Text:** descriptions are locale keys (`trait.<id>.desc`, `retinue.<id>.desc`) in `locales/en.json`.

## 18. Phase 5 additions — diplomacy and religion

- **`data/diplomacy/*.json`** — treaties and wars in force at the start: `a`, `b`, `stance` (`war`, `neutral`, `ceasefire`, `peace`, `alliance` or `overlordship`), optional `overlord` (one of the two), `tradeRights` and `marriages`, and `provenance`.
  - Every pair of realms not listed and not at war starts with trade rights (trade flowed before treaties existed).
  - Validation: the factions exist, and no pair is listed twice.
- **`data/authorities/authorities.json`** — religious authorities: `id`, `name`, `religion`, `seat` (settlement), `holder` (the faction holding the office, or null), `callTerm` (the faith's own words for a sanctioned war, used in descriptions), and `provenance`.
  - Validation: the religion, seat and holder exist.
- **Cultures:** a culture may set `protectedMinorities: true`, a protected-minority custom such as dhimmi status. It halves the order cost of other faiths.
- **Deal items:** `peace`, `ceasefire`, `alliance`, `tradeRights`, `access` (grantor), `mapInfo`, `payment` (from, amount, years; 0 = once), `overlordship` (overlord), `marriage` (one person from each house), `settlement` (from, settlementId), `joinWar` (who, against) and `breakAlliance` (who, with). The schema is in `packages/sim/src/diplomacy/deals.ts`.
- **Balance:** `diplomacy.*` holds deal values, thresholds, reputation costs, tribute and ceasefire length. `diplomacy.attitudeModifiers` is an ordered list. `religion.*` holds conversion, standing and Sanctioned War numbers.

## 19. Phase 6a additions — the whole world

- **`data/map/region_polygons.geojson`:** a FeatureCollection with `keepClearTiles` and Polygon or MultiPolygon features in [lon, lat]. Each feature's properties are:
  - `id`
  - `name`
  - `type`: `uninhabited`, `wilderness` or `cultural` (unused after the owner decision)
  - `why`
  - optionally `terrain`, a list of terrain keys it may take

  Earlier features win where they overlap. After editing the file, run `npm run bake-regions`.
- **`data/map/regions.json`:**
  - Each region has a `type`; special regions have `settlement: null`, an `id` and a `name`.
  - `seaLanes` entries are `[a, b, tiles]`, or `[a, b, tiles, 1]` for a deep-water lane.
  - `rules` holds `islandCost`, `straitTiles` and `acrossWildernessTiles`.
- **Village settlements (owner decision):** a tier-1 Independent city of 150–450 people, with only `core_government`.
  - Its `provenance.note` begins "Village settlement standing for a thinly peopled land". The provenance report counts villages apart from the brief's §7.2 targets.
  - Name a village after a real place or people, describe it respectfully, and say what it stands for.
- **Scenario `world_1000`:** every settlement and every faction.
  - Starting treasuries of factions in the regional slice are unchanged.
  - Every other faction starts with 500 + 150 × tier² per settlement held, capped at 8,000.
  - Playable factions need at least 2 settlements (validated).
- **New faith `south_american_lowland_traditions`,** with the chain `worship_south_american_lowland`.
- **Validation changes:**
  - A scenario settlement needs a neighbouring region or a sea lane.
  - Region overrides accept tiles up to 1439 × 511.

## 20. Phase 6b additions — depth and fleets

- **`data/events/*.json` (realm events):**
  - Fields: `id`, `faction` (or `null` with `cultures`), `title`, `text` (original, at least 40 characters), `yearFrom`, `yearTo`, `chancePerYearBp`, `once`, `conditions[]`, 2–3 `choices[]` (`id`, `label`, `effects[]`, `ai` weight 0–100), and `provenance`.
  - Conditions: `holds`, `notHolds`, `atWar`, `atPeace`, `atWarWith`, `treasuryAtLeast`, `settlementsAtLeast`, `rulerAttrAtLeast`, `building`.
  - Effects: `treasury`, `reputation`, `standing`, `trait` (ruler or heir, gain ±1), `population` (%), `buildingLevel`, `units`, `faith` (basis points), `grievance`.
  - A place is `capital` or a settlement id.
  - Validation: every reference exists, and every playable faction has at least 2 events.
- **Traits:** `cultures` and `factions` limit who may gain a trait.
  - Files: `data/traits/culture_traits.json` (3 per culture group) and `data/traits/realm_traits.json` (3 per playable realm).
  - Descriptions live in `locales/en.json` under `trait.<id>.desc`.
- **Units:** an optional `fromYear` (a later unit) and `capacity` (a ship's carrying space, for units tagged `naval`). Every culture has at least 10 recruitable units (validated).
- **Buildings:** an optional `requiresFaction` marks a realm landmark. Every culture has a unique building, and every playable faction has a landmark (validated).
- **`data/fleets/*.json`:** each entry has `faction`, `port`, `ships[]` (the culture's ship ids) and `provenance`. The port must be the faction's in 1000.
- **`data/map/regions.json`:** `ports` lists settlements that may build harbours. Region overrides now accept force-water tiles for straits.

## 21. Phase 7 additions — history in motion

- **`data/technologies/technologies.json`:**
  - Fields: `id`, `name`, `era` (early, high, late or gunpowder), `holders1000` (culture groups), `origins` (`{culture, year}`), `effects` (building-effect kinds plus `deepWater`), `description`, an optional `spreadPct` (default 100), an optional `byEvent`, and `provenance`.
  - Units and building levels may name `requiresTech`.
- **`data/events/world_events.json`:** fields are `id`, `kind`, `title`, `text` (original), `yearFrom`, `yearTo`, `chancePerYearBp`, `params` and `provenance`. The kinds and their params:

  | Kind | Params |
  |---|---|
  | `spawn` | `faction`, `candidates`, `weakAt`, `orAtWar`, `blockedBy`, `treasury`, `units` |
  | `schism` | none |
  | `littleIceAge` | `winterSeverityBp` |
  | `blackDeath` | `origins`, `years`, `yearlyLossPct`, `spreadBp` |
  | `treasureFleets` | `ports`, `minSettlements`, `ships` |
  | `atlanticContact` | `ports`, `americasLossPct` |
  | `polynesian` | `settlement`, `polity`, `population`, `units` |
  | `mongolSplit` | `faction`, `minSettlements`, `heirInfluenceBelow`, `successors` (bands) |

- **Factions:** tier `emergent` marks a power that holds nothing in 1000. Its `capital` is the site it rises at.
- **Settlements:** `dormant: true` marks a settlement uninhabited at the start (Aotearoa, Rapa Nui).
- **Balance:**
  - `tech.*` (diffusion);
  - `difficulty.aiIncomePct` and `difficulty.aiAggressionPct`;
  - two new attitude modifiers (`schism`, `treasureFleet`) at the end of `diplomacy.attitudeModifiers`.

## 22. Phase 9 additions — the bigger world
- **Culture groups:** `Culture.group` (optional). A regional culture names its group, which is one of the 16 cultures of Phases 1–8 (`data/cultures/cultures.json`). A group has no `group` itself.
  - Units, names, traits, story events, technologies (`holders1000`, `origins`) and buildings with `requiresCulture` that are defined for a group apply to every culture in it.
  - Regional cultures live in `data/cultures/regional.json`.
- **Regional content files:** `data/{names,traits,buildings,units}/regional_<cluster>.json`. Every regional culture has:
  - its own names;
  - 3 or more traits;
  - its unique building (the id in `uniqueBuilding`);
  - 2 or more units of its own; with its group's roster it has at least 10.
- **New realms of 1000:** `data/factions/factions_1000_<region>.json`, all tier `ai_major`.
- **Settlements:** the 10 regional files hold 1,516 settlements. Two settlements must be at least 2 tiles apart. `npx tsx tools/check-places.ts [file]` checks land, spacing and ports before a bake.
- **Balance:** `construction.demolishRefundPct` (Phase 8, the owner's tear-down request) and the fleet value in `fog.sightTiles`.

## 23. Phase 10 additions — the 3D map
- `data/map/relief.bin.gz` (made by `npm run bake-relief`, after `npm run bake-map` has cached ETOPO):
  - 2,880 × 1,024 samples (two per tile edge), one byte each, rows from 72° N;
  - 128 + round(√(h / 8900) × 127) for heights h ≥ 0 m;
  - 127 − round(√(−h / 11000) × 127) below sea level.
  - Display only: the game rules never read it.
- Settings in the browser gained `map: '3d' | '2d'` (not in saves); not read any more since 1 January 2027, when the 2D map was removed.
