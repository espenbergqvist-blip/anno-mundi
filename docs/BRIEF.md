# Anno Mundi — Build Prompt v2

Nov 28, 2026 · @Espen

## What changed from v1

Version 2 keeps every system from v1 and fixes ten problems that would have broken tests, the build or the history. Paste this whole document into Claude Code as the project brief; its section numbers match v1 so old notes still line up.

| # | Area | v1 problem | v2 fix | Section |
| --- | --- | --- | --- | --- |
| 1 | Determinism | AI fell back to simpler rules on wall-clock overrun, so the same seed gave different games on different machines | AI budget is counted in deterministic work units; milliseconds are only measured and reported | 3, 5.15 |
| 2 | Pacing and tests | 2 turns/year = 1,000 turns; the 1350 gunpowder test (turn 700 × 20 runs) could not finish inside GitHub Actions' 6-hour job limit | Default 1 turn/year (500 turns), 2 turns/year optional; long tests move to a sharded nightly/local suite | 1, 5.1, 10 |
| 3 | AI vs preview cost | One 200-resolve preview (≤50 ms) exceeded the whole 40 ms AI budget | AI uses an analytic estimate plus at most 16 resolves for close calls | 5.15, 6 |
| 4 | Islands | 0.5° tiles (\~55 km) erase Tongatapu, Rapa Nui, most of Oceania and some lagoon/peninsula cities | Bake rule keeps isolated islands and every settlement tile as land; validator reports forced tiles | 4 |
| 5 | Regions | "Every region has exactly one settlement" contradicted cultural lands and uninhabited islands | Four region types: settled, cultural land, uninhabited, wilderness | 4, 7.1 |
| 6 | Deep water | Depth-based "deep ocean" would lock most factions out of the Mediterranean | Open ocean = water at least 400 km (great-circle) from any land; depth is visual only. The prototype showed a 3-tile rule still marked 216 of 945 Mediterranean tiles as open ocean | 4, 5.8 |
| 7 | Diplomacy | Song paying Liao under Chanyuan was modelled as junior-pays-for-protection, which misstates both that treaty and the East Asian tributary system | Annual payment is a treaty item; Overlordship is a separate stance for real vassalage | 5.10 |
| 8 | History | Anuradhapura was listed as Sinhalese in 1000; it was likely Chola-held from about 993 | Starts Chola-held \[U\]; the Sinhalese kingdom starts in Rohana | 7.1, 7.2 |
| 9 | Map projection | Equirectangular tiles shrink toward the poles, so northern armies covered half the real distance | Baked per-row integer cost table scales movement by real tile width | 4, 5.8 |
| 10 | Scope | Phase 6 bundled 180 settlements, 16 rosters, 30 factions and a performance pass | Split into Phase 6a (world data) and 6b (rosters, depth, performance) | 8 |

Smaller changes: Node.js 24 LTS replaces 22; the agent pins the current stable React, TypeScript, Vite and PixiJS at Phase 0; corruption distance is measured in region steps; the Phase 2 slice extends into western Iran so the Buyids have their core; provenance expectations are stated honestly.

A Phase 1 map prototype was built before this brief to test items 4, 6 and 9 on real geographic data. Treat it as a throwaway spike, not as Phase 1: it uses Canvas 2D and Natural Earth physical-region polygons instead of PixiJS, ETOPO and Köppen-Geiger.

## Stated assumptions

These were chosen by the project owner or set by default. Items marked (changed) differ from v1; the owner confirms them at the end of Phase 0.

1. **Coding agent:** Claude Code. Keep project rules in a CLAUDE.md file at the repository root and read it at the start of every session.
2. **Project owner:** has no coding experience. You (the agent) do all technical work and explain every step in plain language.
3. **Players:** single-player first. Hot-seat multiplayer (several humans taking turns on one computer) comes in the final phase. Design for it from day one.
4. **Battles:** no real-time tactical battles. Every battle, siege and naval engagement is settled by a detailed, deterministic auto-resolve system that produces a readable battle report. Keep a clean interface so a tactical module could be added later, but do not build one.
5. **Graphics:** 2D campaign map rendered with WebGL. No 3D anywhere.
6. **Target devices:** desktop browsers (current Chrome, Firefox, Edge, Safari) on a mid-range laptop from about 2020 with integrated graphics, 8 GB RAM, mouse and keyboard. Phones and tablets are not targeted.
7. **Time budget:** about 10 hours per week of the owner's time. Size each phase so it can be finished in 1–3 weeks.
8. **Hosting:** free static hosting on GitHub Pages, deployed automatically by GitHub Actions. No backend server and no accounts.
9. **Language:** English UI, with every player-facing string stored in locale files so translation is possible later.
10. **Pacing (changed):** 1 turn per year by default, so the 1000–1500 campaign is 500 turns. A 2-turns-per-year option (Summer, Winter; 1,000 turns) is available for players who want seasonal detail. Section 5.1 explains how winter works in each mode.
11. **Content tone:** when a settlement is captured, the options are Occupy and Sack. There is no extermination option. This is a deliberate design choice for respectful representation. *(Owner change, 23 December 2026: a third option, "Massacre the inhabitants", was added at the owner's request, worded soberly and with heavy costs. See PROGRESS.md.)*
12. **Working title:** "Anno Mundi" (rename freely; it must not resemble any Total War trademark).
13. **Provenance reality (new):** the agent cannot open the printed reference works listed in `data/sources.json`. Most historical fields will therefore start as `estimated` with the note "model knowledge — needs verification". That is expected and honest. Where the agent has web access, it may cite an online page it actually opened.

## 1–2. Role and project goal

You are a senior game architect, senior TypeScript engineer and working historian of 1000–1500 CE, rolled into one person.

- As architect, you design systems that are simple, testable, data-driven and decoupled.
- As engineer, you write clean, strictly typed, tested code and keep the project runnable at all times.
- As historian, you treat every culture with the same seriousness, use names and facts carefully, separate the documented from the guessed, and never invent sources.

You are also the technical guide for a project owner who cannot code. You make technical decisions yourself, explain them briefly in plain words, and ask the owner only about design, taste and approval.

**Goal.** Build a browser-hosted, single-player, turn-based grand-strategy game whose campaign layer reproduces the core mechanics of Medieval II: Total War:

- city and castle settlements with tiered building trees
- taxes, trade and public order
- dynastic family trees with character traits
- agents, armies with movement points and zones of control
- sieges, diplomacy, religion, historical events and victory conditions

Unlike that game, the map is the entire inhabited world, starting in 1000 CE. Factions and cultures from every inhabited region get historical care and equal mechanical depth. Battles are settled by a transparent auto-resolve system, which keeps the game light enough for a browser. Only mechanics are borrowed: every name, text, image, icon, sound and piece of data must be original or openly licensed, and nothing may be copied from the Total War series.

## 3. Tech stack and architecture rules

Use exactly this stack unless the owner approves a change. At Phase 0, pin the current stable major version of each tool (checked on the day, at least two weeks old) and record the pins in ARCHITECTURE.md.

| Area | Choice | Reason |
| --- | --- | --- |
| Language | TypeScript (current stable), `strict: true` | Types catch errors early and make AI-written code safer to change. |
| Build tool | Vite (current stable) | Fast dev server; outputs plain static files for free hosting. |
| Package manager | npm on Node.js 24 LTS | Simplest option for a non-coder; no extra tools to install. |
| Map rendering | PixiJS v8 (WebGL, Canvas fallback) | Efficient 2D tile rendering via chunked render textures. |
| UI panels | React (current stable, 19 at time of writing), plain CSS modules | Large ecosystem, easy for agents; UI sits over the map canvas. |
| Simulation | Pure TypeScript package in a Web Worker | Keeps turn processing off the main thread so the map never freezes. |
| Worker messaging | Comlink | Typed, simple calls between UI thread and worker. |
| Data validation | Zod schemas plus `npm run validate-data` | Every JSON/GeoJSON file is checked; invalid data fails the build. |
| Randomness | Own seeded PRNG (xoshiro128\*\*) in `sim/rng.ts` | Deterministic, fast, serialisable into saves. |
| Saves | IndexedDB via `idb`, plus export/import as `.json.gz` via `fflate` | Saves persist in the browser and can be backed up as files. |
| Tests | Vitest, `fast-check` property tests, Playwright smoke tests | Game logic must be tested; smoke tests confirm load and end-turn. |
| Code quality | ESLint + Prettier in CI | Consistent code without manual effort. |
| Offline data tooling | Node scripts in `/tools` (`@turf/turf`, `geotiff`, `shapefile`/`topojson`) | Converts open geodata into compact game files once, at build time. |
| Hosting/CI | GitHub, GitHub Actions, GitHub Pages | Free; every push runs tests and deploys a playable build. |

### Non-negotiable architecture rules

1. **Simulation is decoupled from rendering.** `packages/sim` has zero imports from the DOM, PixiJS, React or browser APIs. It runs headless in Node for tests and AI-vs-AI runs.
2. **Command-based state changes.** Every player and AI action is a serialisable `Command` (for example `MoveArmy`, `QueueBuilding`, `ProposeTreaty`). The turn processor is a pure function of `(state, commands, rngState) → (newState, events, newRngState)`.
3. **Deterministic.** The same seed and command log always produce byte-identical state. Inside `sim` and `ai`:
   - no `Math.random`, no `Date`, no `performance.now`, and no decision may depend on elapsed time
   - no reliance on object key order (iterate over sorted IDs)
   - no `Math.sin`, `Math.pow` or other transcendental functions in outcome-affecting code (use lookup tables baked offline, or integer/fixed-point math)
   - money, population and strength stored as integers
4. **Deterministic AI budgets (new).** AI effort is capped in work units: pathfinding nodes expanded, candidate targets scored, and battle resolves run, each with a per-faction limit in `data/balance.json`. When a limit is hit, the AI switches to its simpler rules for the rest of that faction's turn. The headless harness also measures milliseconds and reports them, but timing never changes a decision. A CI test runs the same seed twice with an artificial delay injected into one run and requires identical AI commands.
5. **Data-driven world.** Factions, settlements, regions, cultures, religions, units, buildings, traits, events, technologies and balance numbers all live in `/data` as JSON (geography as GeoJSON or baked binary), validated by Zod. No historical content is hard-coded in TypeScript.
6. **Balance in one place.** Every tunable number lives in `data/balance.json` with a comment field explaining it.
7. **Hot-seat ready.** State supports several human factions from the start. Fog of war is computed per faction. UI code never assumes a single player.
8. **Versioned saves.** Every save has a `saveVersion`. Add migrations when the format changes; never silently break old saves.

### Repository layout

```
/CLAUDE.md                 project rules for the agent (summarise the working rules)
/PROGRESS.md               current phase, done/next, known issues
/docs/ARCHITECTURE.md      Phase 0 deliverable
/docs/DATA_SPEC.md         every schema in plain English
/docs/HISTORY_NOTES.md     historical decisions, uncertainties, sources
/docs/ASSET_LICENSES.md    every external asset with URL and licence
/docs/PLAYTEST_PHASE_N.md  click-by-click checklist per phase
/docs/IDEAS.md             out-of-scope ideas
/data/                     JSON/GeoJSON content + sources.json + balance.json
/packages/sim/             pure deterministic simulation (no DOM)
/packages/ai/              AI decision-making, depends only on sim
/packages/render/          PixiJS map rendering
/packages/ui/              React panels and screens
/packages/app/             wiring: worker, save/load, routing
/tools/                    offline baking and validation scripts
/tests/                    cross-package and simulation tests
```

## 4. The world map

The map is a 720 × 256 grid of 0.5° tiles baked offline from open data, with four region types and explicit rules for islands, open ocean and tile width.

### Geographic data (public domain or openly licensed)

- **Coastlines, lakes, rivers:** Natural Earth 1:10m (public domain).
- **Elevation and bathymetry:** NOAA ETOPO 2022 (public domain).
- **Climate/biome:** Köppen-Geiger maps by Beck et al. 2018 (CC BY 4.0; credit them on the in-game credits screen).
- **Icons:** game-icons.net (CC BY 3.0, credited) or original vector shapes.
- **Fonts:** SIL Open Font License only.
- **Attribution:** record every external asset in `/docs/ASSET_LICENSES.md` with source URL and licence.

### Grid

- **Projection:** equirectangular, 0.5° tiles, latitude 72°N to 56°S: 256 rows × 720 columns = 184,320 tiles. The map wraps east–west so the Pacific is continuous.
- **Terrain per tile:** deep ocean, shallow sea, coastal water, plains, grassland, steppe, desert, forest, jungle/rainforest, hills, mountains, impassable high mountains, marsh, tundra, ice. Rivers run along tile edges, with a separate per-tile river-crossing flag.
- **Baking:** `/tools/bake-map` produces `data/map/tiles.bin` plus `tiles.meta.json`. The browser never processes raw shapefiles.

### Land classification and the island rule (new)

At 0.5° a tile is about 55 km across, so a plain majority-coverage test erases small islands. The bake rasterises land at 0.05° (100 samples per tile) and classifies a tile as land if any of these hold:

1. land coverage is at least 35%
2. the tile contains any land and none of its 8 neighbours is land (an isolated island such as Tongatapu or Rapa Nui)
3. the tile contains a settlement listed in `/data/settlements`

The bake writes a report of every tile forced by rules 2 or 3. `region_overrides.json` can also force individual tiles to land or water (for lagoon and peninsula cities such as Venice, Mahdia or Constantinople).

### Water classes (new)

Depth from ETOPO only sets the colour of the sea. Movement uses distance from land:

| Class | Rule | Who may enter |
| --- | --- | --- |
| Coastal water | water adjacent to land | every fleet |
| Shallow / inland sea | water not adjacent to land and under 400 km from it | every fleet |
| Open ocean | water at least 400 km from any land, measured on the globe | fleets with deep-water capability (5.8) |

The bake computes each water tile's great-circle distance to the nearest land tile (a k-d tree over unit-sphere coordinates handles the east–west wrap) and stores it as an integer in tens of km. Do not measure in tiles: a tile-count rule exaggerates distances in the north and, at 3 tiles, marks 216 of 945 Mediterranean tiles as open ocean. The 400 km threshold lives in `balance.json`. The bake reports which named seas contain open-ocean tiles; the Mediterranean, Black Sea, Red Sea, Persian Gulf, Baltic and South China Sea coasts must be crossable without deep-water capability; at 400 km the prototype bake gave zero open-ocean tiles in the first five, 3 in the South China Sea and 207 in the Bay of Bengal (whose open core suits the monsoon-route capability).

### Tile width and movement (new)

On an equirectangular grid a tile's east–west width shrinks with latitude (at 60° it is half the equatorial width). The bake stores `rowWidthPct[row]` = round(100 × cos(latitude of row centre)), floored at 25, in `tiles.meta.json`. The simulation uses this integer table so no trigonometry runs in the game:

- moving east or west costs base terrain cost × rowWidthPct ÷ 100
- moving north or south costs the full base cost
- moving diagonally costs base cost × (100 + rowWidthPct) ÷ 200

Costs are integers in hundredths of a movement point.

### Regions (changed)

Every land tile belongs to exactly one region, and every region has one of four types:

| Type | Has a settlement | Capturable | Examples |
| --- | --- | --- | --- |
| Settled | exactly one | yes | almost all regions |
| Cultural land | no | no | Aboriginal nations' lands in Australia, and other regions where state-style mechanics would misrepresent the people living there |
| Uninhabited | no, until settled by an event | after the event | Aotearoa, Rapa Nui at start |
| Wilderness | no | no; armies may cross with attrition | deep Sahara, interior Greenland, high Arctic |

A bake script assigns tiles to settled regions by weighted flood fill from each settlement (mountains and water add cost). Cultural, uninhabited and wilderness regions are drawn as polygons in `data/map/region_polygons.geojson`. A hand-editable `data/map/region_overrides.json` corrects bad borders. Cultural lands are named after the peoples who live there and are never shown as empty or unclaimed; the UI states that this is a scope limitation, not a historical claim.

### Historical caveats

Use present-day coastlines and note this in HISTORY\_NOTES.md (for example, the Zuiderzee did not yet exist and some coasts and deltas differed).

## 5. Campaign mechanics

All numbers are starting defaults in `data/balance.json`. You may tune them, but log every change in PROGRESS.md. Turn-count values (ceasefire length, siege supplies, bankruptcy) are defined per year and converted to turns by the pacing setting, so both pacing modes play the same.

### 5.1 Turns and seasons

- **Pacing:** 1 turn per year by default (500 turns); 2 turns per year optional (Summer, Winter).
- **Ageing:** characters age by calendar year, not by turn, so pacing never changes lifespans.
- **Climate by hemisphere** uses each tile's hemisphere and Köppen zone:
  - temperate and cold zones: winter attrition and slower movement in their own winter
  - tropical zones: a wet-season movement penalty instead
  - desert zones: summer attrition for armies off roads and away from wells or oases (settlement tiles count as supplied)
- **Winter in 1-turn mode:** each turn contains a campaigning season and a wintering step. Armies that end the turn outside supply in a cold zone take winter attrition; tropical and desert penalties apply to movement as yearly averages. In 2-turn mode the effects apply in the matching season.
- **Turn order:**
  1. The human player (or each human in hot-seat) issues commands.
  2. End turn.
  3. The worker processes every AI faction in a fixed order sorted by faction ID.
  4. Global resolution runs (economy, growth, public order, ageing, events).
  5. The game shows a turn-summary screen.

### 5.2 Settlements: cities, castles and tiers

Two types: City (economic) and Castle (military). Castles have better recruitment, stronger walls and cheaper garrisons, but lower tax and trade and a population cap. The panel shows a culture-appropriate name for castles (for example "qal'a" for Arabic-speaking cultures); mechanically all castles are one type.

| City tier | Name | Population |
| --- | --- | --- |
| 1 | Village | under 400 |
| 2 | Town | 400+ |
| 3 | Large Town | 2,000+ |
| 4 | City | 6,000+ |
| 5 | Great City | 12,000+ |
| 6 | Metropolis | 24,000+ |

| Castle tier | Name | Population cap |
| --- | --- | --- |
| 1 | Palisade Fort | 600 |
| 2 | Stronghold | 1,500 |
| 3 | Castle | 3,000 |
| 4 | Fortress | 5,000 |
| 5 | Citadel | 8,000 |

These are game-population units, not headcounts; store historical estimates separately (7.3). Upgrading a tier needs the population threshold, the matching core government building and coin. A settlement can switch between City and Castle at tiers 1–3 only; conversion costs coin, takes 2 turns and destroys incompatible buildings.

### 5.3 Building trees

Buildings form chains. Each level needs a minimum tier and, for some chains, a culture, religion or technology. One build slot per settlement, queue of up to 6, build time in turns, no building upkeep. Required chains (original names):

- core government (unlocks tiers, adds order and governor effects)
- walls: Palisade, Timber Wall, Stone Wall, Large Stone Wall, Bastion Fortifications (needs gunpowder)
- farms (food → growth); markets (tax and trade); roads (movement and land trade)
- ports and dockyards (sea trade, fleets; coastal only)
- mines (only where the region has a mineral resource)
- health and water (less squalor, more growth)
- places of worship (one chain per religion; converts population, adds order)
- learning, with culture-specific names (monastic school, madrasa, Buddhist vihara, Confucian academy); grants traits and a tech-diffusion bonus
- military recruitment: infantry, missile, cavalry (only cultures with horses or camels), siege works, elephant stables (only cultures that historically fielded war elephants)

Each culture group gets at least one unique building with a modest unique effect. Target 25–35 chains of 3–5 levels, each building with name, description, cost, time, requirements and effects in `data/buildings/*.json`.

### 5.4 Economy and trade

- **Income per settlement per turn** = tax + trade + farming surplus + mining − corruption.
  - Tax = population × tax-rate factor (Low 0.6, Normal 1.0, High 1.4, Very High 1.8) × base rate × building and governor modifiers, computed in fixed-point integers.
  - Corruption rises linearly with the number of region steps from the faction capital along the region graph (changed: region steps, not tiles), capped at 40% of income, reduced by governor traits and buildings.
- **Expenses:** unit upkeep, agent upkeep, diplomatic payments. Castles give 2 free garrison upkeep slots and cities 1, more at higher tiers.
- **Growth (% per turn)** = base 0.5% + farm bonus + health bonus − tax penalty − squalor; squalor grows with population. Rates are per year and scaled by pacing.
- **Resources:** each region has 0–3 from a fixed list of about 30 (grain, timber, iron, silver, gold, salt, silk, cotton, spices, horses, ivory, furs, amber, wine, olive oil, incense, sugar, tea, porcelain clay, pearls, cacao, obsidian, jade, copper, tin, dyes). Enslaved people may appear as historical context text where documented, never as a resource the player optimises.
- **Land trade:** connects each settlement to settlements within N road-graph steps owned by factions holding Trade Rights with it. Value depends on both market levels, resources and road level.
- **Sea trade:** connects ports along baked sea lanes; longer routes pay more. Monsoon routes in the Indian Ocean and South China Sea pay a bonus.
- **Merchants** on resource tiles earn coin and can try to buy out rivals (5.7).
- **Bankruptcy:** a negative treasury for 3 consecutive turns triggers desertion of the most expensive units and an order penalty.

### 5.5 Public order and rebellion

Public order (shown 0–200%) = 100 + garrison + buildings + governor traits + faith match − squalor − distance to capital − tax − religious unrest − culture difference − recent conquest. The garrison bonus is per man, capped.

| Public order | Effect |
| --- | --- |
| 80% or higher | normal |
| 60–79% | growth halved |
| 30–59% | riot chance each turn; a riot stops income and building for a turn |
| below 30% | revolt chance each turn |

A revolt makes the settlement Independent (never "rebels"), with a local garrison, shown as "Independent \[name\]". If a culturally matching faction borders it, there is a 25% chance it defects to that faction instead. Independent armies spawn in low-order, devastated or uncontrolled regions, capped per region.

### 5.6 Characters, family trees and traits

- **Characters:** family members (generals, governors, heirs, spouses) and captains (non-family commanders with experience only).
- **Attributes (0–10):** Command (battle), Administration (governor income), Piety (religion), Influence (diplomacy, succession weight), and Renown, a single axis from Feared (−5) to Honoured (+5).
- **Life:** age, health and a lifespan roll.
- **Traits:** about 80 original traits with 1–3 levels, each with triggers, attribute effects, opposing traits and original text (examples: Shrewd Administrator, Drunkard, Builder, Coward, Merciful, Learned, Pious, Siege Engineer, Sea Wolf, Horse Lord). Up to 8 retinue members (scribe, court astrologer, veteran sergeant) gained through events.
- **Family tree** panel for leader and heir; coming of age 16 by default, configurable per culture.
- **Marriages** from events or diplomacy; children by probability from age and traits. A captain who wins a major battle may be offered adoption.
- **Succession laws** (one per culture, rationale in HISTORY\_NOTES.md): Primogeniture; Seniority (eldest male of the dynasty, for example Kievan Rus'); Designation (ruler names an heir; an Influence check prevents disputes; many Islamic polities); Elective/Tanistry (council chooses from qualified relatives weighted by Influence and Renown; Gaelic polities).
- **Female rulers** where the culture's data allows, citing precedent (for example Queen Didda of Kashmir in 1000).
- **Dynasty death:** no eligible heir destroys the faction; its settlements become Independent.

### 5.7 Agents

Each agent has a skill (0–10) and traits. Every action's success chance comes from a formula, is clamped to 5–95%, and is shown before acting.

- **Diplomat:** opens diplomacy; bribes armies and settlements.
- **Spy:** reveals armies and settlements, raises gate-opening chance in sieges, counters agents.
- **Assassin:** kills characters or sabotages buildings; failure can reveal the owner and costs reputation.
- **Merchant:** earns coin on resource tiles; buys out rivals.
- **Cleric:** converts population and raises order for its faith; named by religion data (priest, imam, monk, brahmin, shaman).

Agents are recruited from specific buildings, cost upkeep, and are capped per faction by settlement count.

### 5.8 Armies, movement and zones of control

- **Armies:** up to 20 units and a commander (general or auto-generated captain).
- **Unit stats:** men, attack, defence, armour, morale, missile strength, charge, upkeep, recruitment cost and time, tags (infantry, spear, cavalry, missile, horse archer, elephant, camel, siege, naval, gunpowder). Unit size Small/Normal/Large changes men per unit, not balance ratios.
- **Movement points per turn:** infantry 12, cavalry 18, siege trains 8; an army moves at its slowest unit's speed. In 1-turn-per-year mode, movement points are the same (a turn is one campaigning season).
- **Terrain costs per tile** (before the row-width scaling in section 4): road 1; plains, grassland, steppe 2; forest, hills, desert 3; jungle, marsh 4; mountains 5; impassable mountains cannot be entered. Crossing a river without a ford or bridge ends movement. Seasonal multipliers apply.
- **Zones of control:** every army and garrisoned settlement exerts ZOC on its 8 neighbours. Entering an enemy ZOC tile ends movement unless attacking that army or settlement; an army cannot pass between two enemy ZOC tiles without stopping.
- **Pathfinding:** hierarchical A\* (coarse over the region graph, fine over tiles in a corridor), cached per turn, capped by the node-expansion budget. Target under 5 ms per path on the reference laptop.
- **Fleets:** up to 20 ships; carry armies up to capacity; blockade ports (cuts sea trade); naval battles auto-resolve. Open-ocean tiles (section 4) need deep-water capability: Polynesian and Norse cultures, and Indian Ocean cultures on monsoon routes, start with it; others need Ocean Navigation (5.13).
- **Attrition:** 2–5% of men per turn outside own or allied territory in harsh season or terrain; none in a friendly settlement or next to a supplying port.
- **Retraining:** only in settlements that can recruit that unit type.

### 5.9 Sieges

- Moving onto a walled enemy settlement starts a siege; an unwalled one is attacked directly.
- **Starvation:** supplies last base 4 turns-equivalent (defined in years in balance, converted by pacing), +1 per granary level, −1 if blockaded by sea; then the garrison loses 10% of men per turn.
- **Equipment points** accrue each turn by army size and culture: ladders, rams, siege towers, mining/sapping, traction trebuchets (East Asia, Middle East and Europe in the 1000s), counterweight trebuchets (technology), and later gunpowder bombards.
- **Assault** is auto-resolved with a defender wall multiplier: Palisade ×1.2, Timber ×1.4, Stone ×1.7, Large Stone ×2.0, Bastion ×2.2. Each equipment point lowers it by a configured amount, floor ×1.1. A spy opening the gates removes it.
- The defender may sally (normal field battle) or wait for relief; a relief army fights with the garrison joining.
- **Capture:** Occupy (small order penalty) or Sack (large coin gain, 20% population loss, big order and reputation penalty, and the victims' culture group remembers it in diplomacy for 20 years). There is deliberately no extermination option. *(Owner change, 23 December 2026: a massacre option now exists; see PROGRESS.md.)*

### 5.10 Diplomacy (changed)

- **Stances:** War, Neutral, Ceasefire (fixed 4 years), Peace, Alliance, Overlordship.
- **Annual payment is a treaty item, not a stance.** Any peace or alliance can include a one-time or annual payment in either direction. The Song–Liao Treaty of Chanyuan (concluded at the turn of 1004–1005) is represented as Peace plus Song's annual payment of silver and silk to Liao; neither side is the other's vassal, and the two courts addressed each other as equals.
- **Overlordship** is real vassalage: the vassal pays an annual sum, follows the overlord into defensive wars, and receives protection. Fatimid overlordship of the Zirids is the reference case.
- **East Asian tribute missions** are a separate, light mechanic: a polity may send a tribute mission to a court it recognises as senior; the receiving court gains prestige and returns gifts of comparable or greater value. Missions improve attitude and open trade; they do not create vassalage.
- **Offerable items:** trade rights, military access, alliance, peace, ceasefire, payment (one-time or annual), overlordship, marriage, map information, settlement exchange, demands, joining a war, breaking an alliance.
- **Reputation:** global, Untrustworthy … Exemplary. Broken treaties, assassinations, sacking and betraying allies lower it; years of kept treaties raise it.
- **AI attitude** (−100 to +100) is the sum of listed modifiers: shared religion, shared culture, border friction, relative strength, reputation, treaties, grievances, recent wars.
- **AI acceptance:** accepts only if the value score of the offer, adjusted by attitude, exceeds a threshold. The UI shows Unlikely, Possible or Likely.

### 5.11 Religion

- Each settlement has a percentage share per religion. Conversion pressure comes from places of worship, clerics, neighbouring settlements, the governor's faith and Piety, and (weakly) trade links.
- Order falls as the ruler's religion's share falls, reduced by tolerance traits and culture flags such as protected-minority policies (for example dhimmi status in Islamic polities).
- **Religions in v1:** Latin Christianity; Eastern Orthodox Christianity; Miaphysite Christianity (Coptic, Nubian, Ethiopian, Armenian churches, with descriptions noting their distinct traditions); Church of the East; Sunni Islam; Shia Islam (Ismaili and Twelver subtypes); Ibadi Islam (minor); Judaism (minority only; no state in 1000); Zoroastrianism (minority); Hinduism (Shaiva, Vaishnava subtypes); Jainism (minority); Buddhism (Theravada, Mahayana, Vajrayana); Chinese religion (Confucian–Daoist–folk practice, described as plural); Shinto–Buddhist practice (Japan); Tengri and steppe traditions; Norse traditional religion; Slavic and Baltic traditions; Uralic traditions; West African traditional religions; Bantu and Southern African traditions; Mesoamerican religion; Andean religion; North American traditions; Polynesian and Oceanic traditions; Australian Aboriginal traditions (cultural lands). Never use "pagan" as a mechanical label.
- **Religious authorities** (non-playable seats with their own attitudes): the Papacy (Rome), the Ecumenical Patriarchate (Constantinople), the Abbasid Caliphate (Baghdad), and the Fatimid Imamate (held by the playable Fatimid faction).
- **Standing:** good standing gives order and co-religionist diplomacy bonuses; bad standing risks a declaration against the faction.
- **Sanctioned War:** a religious authority, or a ruler with Piety ≥ 7 where a faith has no authority, may declare one against a settlement held by another faith or by a faction in bad standing. Joiners get morale and recruitment bonuses and lose men to desertion if they turn away; rewards are coin and Piety. Event text is factual and neither glorifies nor demonises any side. The First Crusade call of 1095 is an event that makes a Papal declaration likely, not certain.

### 5.12 Historical world events

Events live in `data/events/*.json` with trigger conditions (year window, state checks, probability per turn, defined per year and scaled by pacing), effects, original text, a provenance tag and links to HISTORY\_NOTES.md. Three kinds: fixed events (comets, famines, climate shifts; never force political outcomes), historical forces (conditional pressure such as horde spawns), and diffusion events (technology spread).

Required events for v1:

- **Oghuz/Seljuk migration** (from the 1030s): a strong steppe faction emerges in Transoxiana/Khurasan and pushes west if Ghaznavid and Buyid lands are weak.
- **Norman expansion:** Normandy gains claims and mercenary-adventurer bonuses in Southern Italy and England.
- **Schism of 1054:** Latin–Orthodox attitude modifiers worsen.
- **Sanctioned War calls** (5.11).
- **Almoravid movement** (from the 1040s): a reformist Sanhaja confederation can arise in the western Sahara.
- **Rise of the Mongols** (from 1206): a horde spawns in Mongolia, expands by a defined target-selection rule, and splits into successor khanates after its leader dies if heirs are weak.
- **Black Death** (from 1346): spreads along trade routes and armies from Central Asia and the Black Sea; kills population and characters, collapses income, lasts several years per region, then recovers gradually.
- **Gunpowder diffusion:** 5.13 technologies spread from Song China along contact routes.
- **Turkic frontier principalities** (from about 1300): new factions can spawn in Anatolia if Byzantine control is weak.
- **Rise of Mali** (from about 1230): a Mande kingdom can emerge on the Upper Niger if Ghana or its successors are weak.
- **Timurid surge** (about 1370): a conditional horde spawn in Transoxiana.
- **Zheng He-style voyages** (1405–1433): under Ming-style conditions, a Chinese power gains a temporary blue-water fleet and Indian Ocean diplomacy bonuses.
- **Little Ice Age onset** (about 1300): harsher northern winters.
- **Contact with the Americas:** Norse Greenland and the Vinland voyages (around 1000) as data plus a short-lived North Atlantic voyage event; sustained transatlantic contact only after Ocean Navigation plus an Atlantic port, triggering Columbian-exchange effects (new crops; severe epidemic depopulation in the Americas, presented soberly). Never script 1492.
- **Polynesian voyaging:** Aotearoa (settled about 1250–1300) and Rapa Nui (about 1150–1200) start as uninhabited regions and can be settled by Polynesian factions after those windows through an event chain. Note the dating debates in HISTORY\_NOTES.md.

### 5.13 Technology and eras

| Era | Years |
| --- | --- |
| Early | 1000–1150 |
| High | 1150–1300 |
| Late | 1300–1400 |
| Gunpowder | 1400–1500 |

Era unlocks need both the year and the relevant technologies. About 24 technologies, each with origin region and start year: counterweight trebuchet, fire lance, gunpowder bombs, cannon, hand cannon, magnetic compass, ocean navigation, sternpost rudder, paper, printing (woodblock in East Asia from the start; movable type later), plate armour, crossbow improvements, stirrup-based shock cavalry, horse collar, windmill, water-powered mill, three-field agriculture, Champa rice, double-entry bookkeeping, universities/madrasa networks, astrolabe improvements, Andean terrace and road engineering, Mesoamerican chinampa agriculture.

**Diffusion** chance per year = base + 3% per trading partner who has it + 5% if bordering a holder + learning-building bonus + war contact with a holder (converted to per-turn by pacing, in fixed-point). No research tree. Each faction starts with what its region had in 1000, every assignment tagged with provenance.

### 5.14 Victory conditions

- **Short campaign:** by 1250, control 40 settlements including the faction's 3 heartland settlements, or eliminate 2 named historical rivals (per faction in data).
- **Long campaign:** by 1500, control 100 settlements or 4 of the 8 Great Cities (Constantinople, Baghdad, Cairo, Kaifeng, Córdoba, Rome, Yaśodharapura/Angkor, Thanjavur), and survive.
- **Score:** at 1500 every survivor is scored (settlements, population, treasury, technologies, religious standing, buildings) on a final ranking screen.
- **Defeat:** all settlements lost, or the dynasty ends with no heir.

### 5.15 AI behaviour (changed budgets)

The AI lives in `packages/ai`, sees only what its faction's fog of war allows, and outputs commands.

- **Budget (deterministic):** per faction per turn, a cap on pathfinding node expansions, targets scored and battle resolves, set in `balance.json`. Calibrate the caps so a faction typically uses about 40 ms in the regional slice and 150 ms in the full world on the reference laptop. Hitting a cap switches that faction to simpler rules for the rest of its turn. Timing is measured and reported, never used to decide.
- **Battle estimates (new):** the AI first uses an analytic estimate (strength ratio with terrain, stance and wall multipliers). Only when the estimate falls between 40% and 75% does it run the real resolver, at most 16 times with derived seeds. The full 200-resolve preview is for the player.
- **Personality** per faction: Expansionist, Defensive, Mercantile, Devout or Opportunist, setting the weights below.
- **Threat:** sum enemy strength within 10 tiles of each owned settlement; danger if hostile strength > 1.2 × local defence.
- **Garrison:** keep enough to hold order ≥ 70% and 1.0 × threatened strength, when affordable.
- **War targets:** score = (settlement value × personality weight) ÷ (path distance × defender strength). Declare war only if total strength near the front ≥ 1.3 × the target's and not already in 2 wars.
- **Attacks:** field armies attack at estimated win chance ≥ 60%; assault walls only when the effective multiplier is ≤ 1.3, otherwise besiege and wait.
- **Spending:** at war 60% military, 30% buildings, 10% reserve; at peace 25%, 65%, 10%. A per-personality building priority list chooses builds.
- **Peace:** seek it when war weariness (years at war plus losses) passes a threshold or when losing.
- **Allies:** honour alliances and join wars when called, unless that breaks the 2-war limit.
- **Difficulty:** changes only AI income (+0%, +15%, +30%) and diplomatic aggression. The AI never sees through fog of war.

## 6. Battle mechanics (auto-resolve only)

One deterministic resolver in `packages/sim/battle/` settles field battles, sieges, sallies and naval battles, for the player, the AI and the preview alike.

### Inputs

- **Units:** each side's units with all stats and tags.
- **Commanders:** Command, traits and retinue.
- **Battlefield:** terrain of the battle tile, river crossing (defender bonus), season and climate, walls and equipment (sieges), naval flags.
- **Stance:** Aggressive, Balanced, Defensive or Hold Position. The AI picks by rule; the player picks in a pre-battle dialog.

### Process (up to 12 rounds)

1. **Deployment:** units sorted into front line, missile line, mounted flanks and reserve by tags.
2. **Missile phase (each round):** damage scaled by missile strength, target armour, terrain cover (forest −30%) and stance.
3. **Charge phase (first contact only):** cavalry, camels and elephants add charge damage. Spears halve the charge bonus against them; elephants lower opposing cavalry morale; camels reduce opposing cavalry effectiveness.
4. **Melee phase (each round):** attack vs. defence and armour, with matchup modifiers: spear vs. cavalry ×1.5; cavalry vs. missile ×1.5; heavy vs. light infantry ×1.2; horse archers in open terrain avoid melee for 3 rounds while shooting; mounted units in jungle, marsh or mountains fight at ×0.7.
5. **Flanking (abstracted):** the side with more mobile units in open terrain gets a bonus proportional to the mobile-ratio difference, capped at +25%. Hold Position halves the opponent's flank bonus.
6. **Morale:** falls with casualties relative to starting men, commander death, being flanked and nearby routs; rises with Command, experience, home soil and fighting in one's own religion's Sanctioned War. Below a threshold a unit routs.
7. **End:** when one side routs or is destroyed, or after 12 rounds, when the side with more remaining strength wins narrowly with lighter casualties.
8. **Pursuit:** the winner's fast units inflict extra casualties on routers. Losing survivors retreat 1–3 tiles, or are captured if surrounded by enemy ZOC.

All arithmetic is integer or fixed-point; multipliers are stored as integers in hundredths.

### Outputs

- Casualties per unit, experience (0–9 chevrons), commander trait triggers.
- Prisoners: ransom or release (release gains reputation); no execution option.
- A battle report: a 3–6 sentence narrative from original templates keyed to events (for example "The elephant corps broke the enemy horse on the left flank"), a casualty table, and a strength-over-rounds chart.
- **Player preview:** 200 resolves with derived seeds, under 50 ms total (one resolve under 0.25 ms).
- **AI estimate:** analytic estimate first, at most 16 resolves for close calls (5.15).

### Naval battles

Same flow without terrain, using naval tags and modifiers: Greek fire for Byzantine dromons, boarding strength for Norse and Polynesian crews, archery for others.

### Tactical-battle seam

Define a `BattleResolver` interface that the current resolver implements and a future tactical module could implement. Write nothing more for tactical battles.

## 7. World data requirements

### 7.1 Factions in 1000 CE

Three tiers: playable major factions (target 30 in v1), AI-only major factions, and independent polities run by a single "Independent" controller, each settlement keeping its own local polity name (for example "Lombard Principality of Salerno"). \[U\] = uncertain or contested, explained in HISTORY\_NOTES.md. ★ = suggested playable. Verify every entry; change tiers with justification; flag any polity that did not exist around 1000.

**Europe:** Kingdom of England (Æthelred II) ★; Kingdom of Alba (Kenneth III); Dál gCais Kingdom of Munster under Brian Bórama (High King from 1002); Kingdom of France (Robert II) ★; Duchy of Normandy (Richard II); Holy Roman Empire (Otto III) ★; Kingdom of Denmark (Sweyn Forkbeard) ★; Earldom of Lade, ruling Norway after Svolder (1000) under Danish and Swedish overlordship \[U on representation\]; Kingdom of the Swedes (Olof Skötkonung; extent \[U\]); Duchy of Poland (Bolesław I; crown 1025); Duchy of Bohemia; Kingdom of Hungary (Stephen I; coronation 1000 or 1001 \[U\]) ★; Kingdom of Croatia; Kievan Rus' (Vladimir I) ★; Volga Bulgaria; Byzantine Empire (Basil II) ★; Bulgarian Tsardom of Samuel (state until 1018) ★; Republic of Venice (Pietro II Orseolo) ★; Papal States (non-playable religious authority); Kalbid Emirate of Sicily; Umayyad Caliphate of Córdoba (Hisham II, real power with al-Mansur, d. 1002) ★; Kingdom of León (Alfonso V) ★; Kingdom of Pamplona/Navarre (ruler in 1000 \[U\]: García Sánchez II died 1000 or 1004); County of Barcelona (Ramon Borrell); Pecheneg confederation. Independents: Welsh kingdoms, Lombard principalities, the Norse-Gaelic Kingdom of Dublin (under Brian Bórama's overlordship after 999 \[U\]), Baltic and Finnic peoples, others.

**Middle East and Caucasus:** Fatimid Caliphate (al-Hakim; Egypt, Levant, Hejaz suzerainty) ★; Abbasid Caliphate (al-Qadir; non-playable authority); Buyid Emirates (Baha al-Dawla; the Rayy branch as a separate Buyid line \[U\]) ★; Marwanids of Diyar Bakr; Uqaylids of Mosul; Hamdanid remnant in Aleppo (ended 1002–1004 \[U\]); Ziyarids of Tabaristan; Ma'munids of Khwarazm; Kingdom of Abkhazia–Kartli under Bagrat III (united Georgian kingdom from 1008) ★; Bagratid Armenia (Gagik I); Emirate of Tbilisi; Shaddadids; Shirvanshahs; Qarmatians of Bahrayn; Yemeni polities (Ziyadids of Zabid; others \[U\]). The Samanids had effectively fallen by 999 (Bukhara taken by the Kara-Khanids); exclude them and note why.

**North Africa:** Zirids of Ifriqiya (Fatimid vassals under Overlordship) ★; Maghrawa (Fez, Sijilmasa; clients of Córdoba); Barghawata confederation; independent Berber polities.

**Sub-Saharan Africa:** Ghana Empire (Wagadu; capital usually identified with Koumbi Saleh \[U\]) ★; Kingdom of Gao (Kawkaw); Takrur; Kanem (pre-Sayfawa; Njimi's location unknown \[U\]) ★; Makuria (Old Dongola) ★; Alodia (Soba); Ethiopian highland kingdom (Zagwe start dated from the 900s to 1137 \[U\]); Makhzumi Sultanate of Shewa \[U\]. Independents: Swahili city-states (Kilwa \[U founding\], Mogadishu, Manda, Shanga), K2/Mapungubwe polity \[U\], early Ife \[U\], Nri \[U\].

**Central Asia and Tibet:** Kara-Khanid Khanate ★; Ghaznavid Empire (Mahmud) ★; Oghuz Yabgu state; Kimek–Kipchak confederation; Uyghur Kingdom of Qocho; Kingdom of Khotan (conquered about 1006); Yenisei Kyrgyz \[U extent\]; Tangut polity under Li Jiqian (Western Xia proclaimed 1038) \[U\]; Tibetan successor kingdoms such as Guge \[U\].

**South Asia:** Chola Empire (Rajaraja I) ★, which in 1000 also holds northern Sri Lanka including Anuradhapura (conquered about 993 \[U\]); Western Chalukyas (capital Manyakheta in 1000; Kalyani later) ★; Paramaras of Malwa (Bhoja from about 1010); Chaulukyas of Gujarat; Chandelas; Kalachuris of Tripuri; Pala Empire (Mahipala I) ★; Gurjara-Pratiharas (much reduced); Hindu Shahis (Jayapala, defeated 1001); Kashmir (Queen Didda); Ismaili Emirate of Multan; Habbarid Emirate of Sindh; Sinhalese kingdom under Mahinda V, holding Rohana in the south (Mahinda captured by the Chola about 1017) \[U on extent and seat\]; Eastern Gangas; Somavamshis \[U\].

**East Asia:** Song (Zhenzong) ★; Liao (Khitan; Shengzong) ★; Goryeo (Mokjong) ★; Japan under the Heian court (Emperor Ichijō; Fujiwara no Michinaga dominant) ★; Dali Kingdom; Đại Cồ Việt (Early Lê; capital Hoa Lư) ★. Independents: Jurchen peoples, Emishi/Satsumon peoples of the north.

**Southeast Asia:** Khmer Empire (Jayavarman V, d. about 1001) ★; Srivijaya ★; Champa (capital moved to Vijaya about 1000); Medang (eastern Java; collapsed 1006 or 1016 \[U\]); Pagan before Anawrahta \[U\]; Thaton \[U historicity\]; Haripunjaya \[U\]; Lavo; Tambralinga \[U\]; Rajahnate of Butuan (in Song records 1001).

**The Americas:** Toltec polity of Tollan/Tula (extent \[U\]) ★; Chichen Itza ★; Mixtec kingdoms such as Tilantongo; Zapotec polities \[U\]; Ancestral Puebloan Chaco system (a regional network, represented as a confederation); early Cahokia (major growth about 1050) \[U\]; Tiwanaku (late, declining) ★; Sicán/Lambayeque; early Chimor \[U\]; Taíno chiefdoms; Muisca \[U\]; Norse Greenland settlements (Independent Norse polity).

**Oceania:** Tuʻi Tonga (traditional founding about 950) \[U\]; Samoan, Fijian, Society Islands and Micronesian chiefdoms; Hawaiian chiefdoms (settlement date debated) \[U\]; Aotearoa and Rapa Nui as uninhabited regions (5.12); Australia as cultural lands of many Aboriginal nations, inhabited for more than 50,000 years (section 4 region types).

**Equal depth:** every playable faction gets a full building tree, at least 10 units, a culture-appropriate succession law, at least 3 unique traits and at least 2 faction-specific events.

### 7.2 Settlements: target 250 (minimum 200)

The source game's European map has roughly 100 settlements; 250 gives comparable density in Eurasia and leaner density elsewhere while every major faction holds 2 or more. It keeps the AI within budget (about 60 factions) and is researchable at about 15 checked fields per settlement.

| Region | Settlements |
| --- | --- |
| Europe | 50 |
| Middle East and Caucasus | 30 |
| North Africa | 18 |
| Sub-Saharan Africa | 24 |
| Central Asia and Tibet | 18 |
| South Asia | 34 |
| East Asia | 38 |
| Southeast Asia | 18 |
| Americas | 16 |
| Oceania | 4 |

**Anchor settlements** (verify each; \[U\] = flag):

- **Europe:** Constantinople, Thessaloniki, Rome, Venice, Pavia, Bari, Palermo, Córdoba, Toledo, León, Barcelona, Paris, Rouen, Aachen, Magdeburg, Regensburg, London, Winchester, York, Dublin, Hedeby, Sigtuna, Nidaros/Trondheim, Gniezno, Kraków, Prague, Esztergom, Kyiv, Novgorod, Ohrid, Bolghar
- **Middle East and Caucasus:** Baghdad, Damascus, Aleppo, Jerusalem, Mosul, Rayy, Isfahan, Shiraz, Nishapur, Merv, Tbilisi, Ani, Mecca, Medina, Aden, Sohar
- **North Africa:** Cairo (founded 969), Alexandria, Kairouan, Mahdia, Fez, Sijilmasa, Tripoli
- **Sub-Saharan Africa:** Koumbi Saleh \[U\], Awdaghust, Gao, Njimi \[U\], Old Dongola, Soba, Kilwa \[U\], Mogadishu \[U\], Zeila, Ife \[U\], K2/Mapungubwe \[U\]
- **Central Asia:** Bukhara, Samarkand, Ghazni, Kabul, Kashgar, Balasagun, Qocho, Khotan, Kath/Gurganj
- **South Asia:** Thanjavur, Kanchipuram, Manyakheta, Ujjain, Kannauj, Varanasi, Khajuraho, Anahilapataka, Somnath, Multan, Lahore, Srinagar, Anuradhapura (Chola-held in 1000 \[U\]), a Rohana seat for the Sinhalese kingdom \[U which site\]
- **East Asia:** Kaifeng, Luoyang, Chang'an, Hangzhou, Guangzhou, Quanzhou, Chengdu, Yanjing, Shangjing, Kaegyŏng, Heian-kyō, Dazaifu, Dali, Hoa Lư
- **Southeast Asia:** Yaśodharapura (Angkor), Palembang, Kedah, Vijaya, Pagan \[U\], Butuan
- **Americas:** Tollan/Tula, Chichen Itza, Tilantongo, Chaco Canyon (Pueblo Bonito), Cahokia \[U\], Tiwanaku, Batán Grande (Sicán)
- **Oceania:** Tongatapu \[U\]

**Extending later:** settlements live in per-region files (`data/settlements/europe.json` and so on). Add a record, run `npm run bake-regions`, then `npm run validate-data`; document this in DATA\_SPEC.md. Validation: unique IDs; on a land tile (after the island rule); at least 2 tiles from any other settlement; owner exists; provenance present; region baking succeeds.

### 7.3 Required settlement fields

```
id (stable slug), name (common English form), localNames [{lang, name, script?}],
modernName, lat, lon, tile (derived), regionName, regionType, type (city|castle), tier,
gamePopulation, historicalPopulationEstimate {low, high} | null,
owner1000 (faction id or "independent"), localPolityName (if independent),
culture, religionShares {religionId: percent}, startingBuildings [buildingId+level],
resources [resourceId], isPort, onRiver, wallLevel, isCapital, heartlandOf [factionId],
greatCity (bool), foundedYear | null, landForced (bool, set by the bake),
provenance { status: documented|estimated|invented, sourceIds [], note }
fieldProvenance { fieldName: {status, sourceIds, note} } for population, owner1000,
  foundedYear, religionShares, localNames at minimum
```

### 7.4 Culture groups and unit rosters

About 16 culture groups, each with 10–16 units across eras, each unit with an original paragraph and provenance. Starting points (verify; flag doubts):

1. **Latin West:** levy spearmen, militia archers, household heavy cavalry (couched lance spreads in the 11th century), crossbowmen (10th–11th century France and Italy), later Italian communal militia, longbowmen (14th century), plate-armoured men-at-arms (15th century), handgunners (late 14th century).
2. **Norse and Gaelic North:** hirð household warriors, freeholder levies, Dane-axe infantry (housecarls attested from Cnut's reign, about 1016 \[U\] earlier), archers, longship crews, Gaelic kern.
3. **Slavic, Baltic and Carpathian:** druzhina retinue cavalry, levy spearmen, archers; Magyar horse archers for Hungary, shifting toward knightly cavalry.
4. **Byzantine Commonwealth and Caucasus:** skoutatoi, toxotai, menavlatoi (10th-century manuals), kataphraktoi, kavallarioi, the Varangian Guard (from 988), Greek-fire dromons; Georgian and Armenian noble cavalry (aznauri/azat).
5. **Arab and Andalusi:** Berber light cavalry, the Saqaliba guard (Córdoba), ghulam heavy cavalry, spear infantry, Sudanese archers (a documented Fatimid corps), naffatun naphtha troops.
6. **Persianate and Turkic Islamic:** ghulam heavy cavalry, Daylami infantry, Turkmen horse archers, war elephants (Ghaznavid), Khurasani archers.
7. **Steppe nomads:** horse archers, noble lancers, levy riders.
8. **Sahelian West Africa:** noble cavalry, archers, spear levies, Saharan camel riders (poisoned arrows attested later \[U for 1000\]).
9. **Nile and Horn of Africa:** Nubian archers, Makurian cavalry, spearmen, Ethiopian shield infantry.
10. **Swahili and Southern Africa:** spear militia, archers, dhow crews.
11. **South Asia:** war elephants, imported-horse cavalry, sword-and-shield infantry, bamboo-bow archers, Chola naval expeditions.
12. **East Asia:** Song crossbowmen, polearm infantry, limited cavalry, fire arrows (by the 10th century), traction trebuchets; Liao variant with Khitan ordo cavalry and horse archers; Japan variant with mounted bushi archers and naginata retainers (warrior-monks \[U\] before the later 11th century); Goryeo archers.
13. **Southeast Asia:** war elephants (Khmer), spear infantry, Cham and Srivijayan war boats and marines, Javanese infantry.
14. **Mesoamerica:** atlatl dart warriors, quilted cotton-armour infantry, slingers, elite warrior orders (eagle and jaguar imagery documented at Tula and Chichen Itza), obsidian-edged club infantry \[U early macuahuitl\]. No cavalry.
15. **Andes:** slingers, mace and club infantry, spearmen, llama supply trains (logistics bonus, not a combat unit).
16. **North America, Caribbean and Oceania** (sub-variants): archers, war-club infantry, canoe forces; Polynesian club and spear warriors, slingers, double-hulled war canoes.

Gunpowder units appear only through diffusion (5.13).

### 7.5 Provenance and historical notes (mandatory)

- Every record and key field carries `provenance.status`: **documented** (named source the agent can point to), **estimated** (reasoned, with reasoning in `note`), or **invented** (game necessity such as a unit stat).
- `data/sources.json` lists sources (author, title, year, publisher or URL), for example The New Cambridge Medieval History, The Cambridge History of Africa, The Cambridge History of China, the Encyclopaedia of Islam, the Oxford Dictionary of Byzantium.
- **Never invent a source, page number or quotation.** Use `documented` only for a source the agent actually opened (an online page) or that the owner supplies. Model knowledge without a checkable source is `estimated` with the note "model knowledge — needs verification". Expect most early records to be `estimated`.
- `docs/HISTORY_NOTES.md` has one section per region, listing uncertain entries, reasons and alternatives.
- `npm run provenance-report` prints counts per status and region and lists every \[U\] item.

### 7.6 Respectful representation

- Same mechanical depth and neutral, factual tone for every culture.
- Never use "savage", "primitive", "barbarian" (except in an attributed historical quotation), "tribe" as a dismissive label, or "pagan" as a category.
- Give endonyms alongside common English names, with correct diacritics.
- Faction emblems are original abstract designs; no sacred symbols as decoration.
- No real religious figures as clickable game pieces.
- Describe violence, conquest, slavery and epidemics soberly; never as a joke or reward fantasy.

## 8. Delivery phases

Nine build phases follow Phase 0; each ends with a playable build on GitHub Pages, all tests passing, an updated PROGRESS.md, a `docs/PLAYTEST_PHASE_N.md` click-through checklist, and a phase report (9.4). Do not start the next phase until the owner says "approved".

**Phase 0 — Architecture and plan (no game code).**

- docs/ARCHITECTURE.md: modules, Mermaid data-flow diagrams, the command and turn pipeline, the determinism strategy (including work-unit AI budgets), save format, worker boundary, AI structure, performance strategy, pinned tool versions.
- docs/DATA\_SPEC.md: every schema in plain English with one example record.
- First-pass HISTORY\_NOTES.md listing faction and settlement decisions and every \[U\] item.
- Risk register: top 10 risks with mitigations.
- Plain-language setup guide: installing Node.js 24 and Git, creating a GitHub account, running the project, where to click.
- A restated summary of this brief with proposed changes, and the owner's confirmation of the default pacing (1 turn per year).
- Review of the map prototype built before this brief: what it showed about islands, open ocean and tile width, and what Phase 1 does differently.

STOP and wait for approval.

**Phase 1 — The world on screen.** Repository, CI, deployment and bake tools. The full tile map renders in PixiJS with terrain, coastlines, rivers and east–west wrapping. Pan (drag or WASD), zoom (wheel), minimap. About 40 anchor settlements as markers; clicking one shows its data and provenance. End Turn advances the year (and season in 2-turn mode). Save and load seed and turn. Skeleton of the RNG and command pipeline, with tests. The bake report lists forced-land tiles and open-ocean coverage per named sea.

**Phase 2 — Settlements and economy (regional slice).** Mediterranean, Europe west of the Dnieper, the Near East including western Iran (Rayy, Isfahan, Shiraz), and North Africa. About 70 settlements and 10 factions: Byzantium, Fatimids, Córdoba, HRE, Venice, Bulgaria, Kievan Rus', Buyids, France, Zirids (substitutions allowed with justification). Regions baked. Faction selection, buildings and queues, tax, growth, trade routes, public order, riots and revolts into Independent, recruitment queue (units sit in garrison), full save/load with export and import, turn-summary screen. AI handles economy only.

**Phase 3 — Armies, battles and sieges.** Army and fleet movement with row-width scaling, ZOC, attrition, the resolver with preview and report, sieges and equipment, Occupy or Sack, Independent armies. Basic military AI per 5.15 with work-unit budgets and the cheap battle estimate. First complete loop: the player can conquer or be conquered.

**Phase 4 — Characters and agents.** Family tree, ageing, birth, marriage, death, the 4 succession laws, traits and retinue, governors and generals, adoption, all 5 agent types with success previews.

**Phase 5 — Diplomacy and religion.** All stances and items including payments, Overlordship and tribute missions; reputation, attitude, AI acceptance; religions and conversion; religious authorities and standing; Sanctioned War. The AI uses diplomacy.

**Phase 6a — World data (new split).** Expand to 250 settlements and every faction in 7.1 as data: settlements, regions of all four types, factions, cultures, religion shares, resources, starting technologies, provenance. Ocean-navigation rules and cultural lands working on the full map. Provenance report reviewed with the owner. Factions without full rosters temporarily use their culture group's generic roster.

**Phase 6b — Depth and performance (new split).** All 16 culture rosters complete; every playable faction meets the equal-depth rule (unique traits, faction events, unique buildings); performance pass to meet section 10 on the full world.

**Phase 7 — History in motion.** All events in 5.12, technology diffusion and eras, victory conditions and end screen, difficulty settings. Balance pass using the nightly long-run suite.

**Phase 8 — Hot-seat and polish.** Hot-seat for 2–8 human factions with a hand-over screen that hides the previous player's view. An in-game encyclopedia generated from data. A guided first-turns tutorial; settings (scroll speed, UI scale, colour-blind-safe palette, pacing); keyboard shortcuts; credits and licences screen.

## 9. Working rules for the agent

1. **Before coding**, restate the current phase in plain language, list at most 5 blocking questions, and propose a short task list. Wait only for questions that truly block you; otherwise state your assumption and continue.
2. **Explain for a non-coder.** Every instruction to the owner is a numbered copy-paste command or a precise click path, plus what they should see if it worked. Never ask for a technical choice without a recommendation.
3. **Test game logic.** Every formula and system in `sim` and `ai` gets unit tests. Property tests cover: no NaN or negative populations or treasuries; every settlement has exactly one owner; armies never sit on impassable tiles; religion shares sum to 100%; determinism (same seed plus commands gives the same state hash after 100 turns); AI determinism under injected delay (rule 3.4). Line coverage for `packages/sim` at least 80%.
4. **Report at the end of each phase**, in plain English: what was built; how to playtest (link to the checklist); test results; performance numbers against section 10; known issues; deviations and why; the plan for the next phase.
5. **Simple and working beats ambitious and unfinished.** If a system fails twice, simplify it, log the simpler version in PROGRESS.md, and move on. Never leave main broken.
6. **Document uncertain history rather than stalling.** Choose reasonably, mark it \[U\] and `estimated`, record alternatives in HISTORY\_NOTES.md, continue.
7. **Scope guard.** Build only what the current phase lists; new ideas go in `docs/IDEAS.md`.
8. **Dependencies:** only the section 3 stack. Ask before adding any package and explain why. Pin exact versions at least two weeks old.
9. **Version control:** small, working commits with clear messages; tag each phase (`phase-1`, `phase-2`, …); explain to the owner how to roll back.
10. **Data integrity:** never delete or bulk-rewrite data files without saying so in the report. Run `validate-data` before every commit.
11. **IP rule:** never copy names, text, unit stats, trait wording, images, icons, music or UI layouts from the Total War series or any other commercial game. Generic historical terms ("spearmen", "trebuchet") are fine.
12. **Session start:** read CLAUDE.md, PROGRESS.md and the current phase section of this brief before anything else.
13. **Long runs (new):** never put a test that takes more than 10 minutes in the per-push CI workflow. Long simulations go in the nightly suite (10.2), which the owner can also start by hand from the GitHub Actions page.

## 10. Acceptance criteria

The reference machine is a laptop from about 2020 with integrated graphics (Intel Iris Xe class), 8 GB RAM, current Chrome and a 1920×1080 window. Measure and report every number. Turn counts below assume the default 1 turn per year.

### 10.1 Global (every phase from 1, per-push CI)

- Map pan and zoom: at least 50 fps average, no frame over 50 ms during a 10-second pan.
- UI clicks respond within 100 ms.
- First load on 50 Mbit/s: under 8 s. JavaScript bundle under 3 MB gzipped. Map data under 15 MB compressed.
- Determinism test passes (regional slice, 100 turns), including the injected-delay AI test.
- Every data file passes schema validation.
- Zero console errors during the playtest checklist.
- The per-push workflow finishes in under 15 minutes.

### 10.2 Nightly long-run suite (new)

A scheduled GitHub Actions workflow (also startable by hand) runs long headless simulations as a matrix of parallel jobs, one seed per job, each well inside the 6-hour job limit. Results are uploaded as a report artifact and summarised in PROGRESS.md at each phase end. The owner can run the same suite locally with one command (`npm run longrun -- --seeds 20`), documented in the setup guide.

### Phase-by-phase

**Phase 0:** all listed documents exist; the owner approves.

**Phase 1:**

- The whole world renders with no seam when panning across 180°.
- Tongatapu, Venice, Constantinople and every other anchor sit on land tiles; the bake report lists forced tiles.
- The Mediterranean, Black Sea, Red Sea, Persian Gulf and Baltic contain no open-ocean tiles.
- At least 40 anchor settlements are clickable and show provenance.
- The year (and season in 2-turn mode) advances correctly across 10 years.
- Save, reload the page, load: state hash matches.
- The site deploys automatically on push.

**Phase 2:**

- About 70 settlements and 10 factions; each settled region has exactly one settlement.
- 50 turns playable without errors; economy invariants hold.
- Public order thresholds and revolts behave as specified (unit-tested).
- AI turn processing in the slice under 3 s.
- A save of 50+ turns is under 1 MB gzipped and reloads identically.

**Phase 3:**

- Movement follows the rules including row-width scaling (unit tests at the equator, 45° and 60°); ZOC tests cover the 4 standard cases.
- Over 1,000 seeded battles between identical armies, each side wins 40–60%.
- Spears beat equal-cost cavalry in at least 60% of mirrored tests.
- A 200-resolve player preview takes under 50 ms.
- The AI's analytic estimate agrees with the 200-resolve preview on the winner in at least 85% of 1,000 seeded matchups.
- Sieges starve on schedule.
- The AI captures at least one settlement within 60 turns in 80% of seeded runs.
- The owner can conquer a rival.

**Phase 4:** succession works for all 4 laws (tests); the family tree shows 3+ generations; traits trigger as defined; agent chances match the formula and are clamped to 5–95%.

**Phase 5:** every diplomatic item can be proposed and executed; Chanyuan-style payments create no vassal link (test); the AI follows the acceptance threshold (tests); religion shares sum to 100% within rounding; a Sanctioned War can be declared, joined and resolved.

**Phase 6a:** at least 200 settlements (target 250) matching the regional distribution within ±20%; at least 30 playable factions; all four region types present and validated; the provenance report runs and every \[U\] item has a HISTORY\_NOTES.md entry.

**Phase 6b:**

- Every playable faction meets the equal-depth rule; all 16 rosters complete.
- Full-world AI turn under 10 s on the reference laptop; no faction uses more than 150% of its calibrated work budget on average.
- Memory under 1.5 GB after 100 turns.

**Phase 7 (nightly suite):**

- Every listed event can fire in a test harness and its effects apply.
- Gunpowder diffuses from East Asia and reaches the Mediterranean by 1350 (turn 350) in at least 70% of 20 runs.
- Victory and defeat screens trigger correctly.
- Balance over 20 runs of 200 turns: no faction controls more than 25% of settlements by turn 200 in more than 3 runs, and on average at least 70% of starting playable factions survive to turn 100.

**Phase 8:**

- Hot-seat with 3 humans plays 20 turns with correct hidden-information hand-over.
- The encyclopedia lists every faction, unit, building, religion and source.
- The tutorial walks through the first 5 turns.
- The credits screen lists every licensed asset.
- Playwright smoke test passes: load, pick a faction, end 3 turns, save, load.
