# Anno Mundi — Architecture

Status: Phase 0 draft for owner approval · 28 November 2026

The game is a static web app with two threads: the **main thread** draws the map and the panels, and a **Web Worker** owns the game state and runs the simulation and AI. The worker only changes state by applying `Command` objects in a pure, deterministic turn processor. Everything historical or tunable is JSON data checked by Zod schemas, and the map is baked offline into a compact binary file.

---

## 1. Plain-language summary for the owner

Think of the game as three layers. The **data** layer is a library of facts and numbers (settlements, units, buildings, balance). The **simulation** layer is a rulebook: given the world and everyone's orders, it works out the next turn, always the same way for the same inputs. The **presentation** layer is the map and the windows you click. The rulebook never looks at the screen, which is why we can run thousands of AI-only games in tests without a browser, and why a saved game always reloads exactly.

---

## 2. Pinned toolchain

Checked against the npm registry on 28 November 2026; each version is the newest at least 14 days old, except where noted.

| Tool | Version | Notes |
|---|---|---|
| Node.js | 24 LTS | Vitest 5 needs Node ^22.12 or ^24 |
| TypeScript | 6.0.3 | **Not 7.x:** typescript-eslint 8.72 supports TypeScript < 6.1 only. Revisit when typescript-eslint adds 7.x |
| Vite | 8.3.8 | 8.4.0 is under 14 days old |
| @vitejs/plugin-react | 6.3.0 | |
| React / React DOM | 19.3.1 | Brief v2 allows current stable |
| three / @types/three | 0.186.1 / 0.186.0 | the map (Phase 10, owner decision; released 24 September 2026). PixiJS, which drew the 2D map, went with it on 1 January 2027 (§56) |
| Comlink | 4.4.2 | |
| Zod | 4.6.7 | |
| idb | 8.0.4 | |
| fflate | 0.8.3 | |
| Vitest / @vitest/coverage-v8 | 5.1.0 | |
| fast-check | 4.10.2 | |
| @playwright/test | 1.65.1 | |
| ESLint | 10.15.0 | |
| typescript-eslint | 8.72.2 | |
| Prettier | 3.10.1 | |
| tsx | 4.23.15 | runs TypeScript tools in Node |
| geotiff | 3.0.5 | tools only (ETOPO, Köppen rasters) |
| shapefile / topojson-client | 0.6.6 / 3.1.0 | not installed: Phase 1 reads Natural Earth as GeoJSON |
| @types/react, @types/react-dom, @types/node, @eslint/js | 19.3.0, 19.3.0, 24.19.2, 10.0.1 | type definitions and ESLint's base rules; companions of the stack above (added Phase 1) |
| @turf/turf | — | not installed: the bake's own rasteriser and k-d tree were enough |

`package-lock.json` is committed. Upgrades happen deliberately (once per phase at most), never by `npm update`.

---

## 3. Module map

```mermaid
graph TD
  data["/data: JSON + baked map"] --> sim
  data --> tools
  tools["tools: bake + validate scripts"] --> data
  sim["packages/sim<br/>pure rules"] --> ai["packages/ai<br/>decisions"]
  sim --> app
  ai --> app["packages/app<br/>worker + saves + wiring"]
  app --> ui["packages/ui<br/>React panels"]
  app --> render["packages/render<br/>map interface, names, minimap"]
  app --> render3d["packages/render3d<br/>three.js map"]
  render --> render3d
  ui -.reads view models.-> app
  render3d -.reads view models.-> app
```

Dependency rules, enforced by ESLint `import/no-restricted-paths` equivalents in config:

| Package | May import | Must not import |
|---|---|---|
| `sim` | `data` types, its own modules | DOM, three.js, React, `ai`, `app`, `ui`, `render` |
| `ai` | `sim` (read-only views and command constructors) | DOM, three.js, React, `app`, `ui`, `render` |
| `render` | its own modules (what the page and the map share) | `sim`, `ui`, React |
| `render3d` | three.js, `render` | `sim` internals, React |
| `ui` | React, view-model types from `app` | `sim` internals, three.js, `render` |
| `app` | everything above | — |
| `tools` | Node APIs, geo libraries, `sim` schemas | browser APIs |

---

## 4. Threads and the worker boundary

```mermaid
graph LR
  subgraph Main thread
    R["render3d: three.js canvas"]
    U["ui: React panels"]
    VM[view-model cache]
  end
  subgraph Worker
    S[GameState]
    TP[turn processor]
    AI[AI brains]
    FOG[fog per faction]
  end
  U -- submitCommand --> TP
  U -- endTurn --> TP
  TP --> S
  AI -- commands --> TP
  S --> FOG
  FOG -- viewFor faction --> VM
  VM --> R
  VM --> U
```

- The worker exposes one Comlink API: `newGame`, `load`, `save`, `submitCommand`, `previewCommand`, `endTurn`, `viewFor(factionId)`, `battlePreview`.
- The main thread never holds the full `GameState`. It receives a **faction view**: only what that faction can see. This is what makes hot-seat hand-over safe.
- Large arrays (tile visibility, ownership overlays) cross the boundary as transferable `ArrayBuffer`s, not as JSON.
- Commands submitted during a player's turn are validated immediately (so the UI can reject an illegal move) and stored in the turn's command list; their effects apply in order as they are submitted, exactly as the processor would apply them.

---

## 5. Commands and the turn pipeline

### 5.1 Commands
A `Command` is a plain JSON object: `{ type, factionId, ...fields }`. Examples:

```ts
type Command =
  | { type: 'MoveArmy'; factionId: string; armyId: string; path: TileId[] }
  | { type: 'QueueBuilding'; factionId: string; settlementId: string; buildingId: string; level: number }
  | { type: 'RecruitUnit'; factionId: string; settlementId: string; unitId: string }
  | { type: 'SetTaxRate'; factionId: string; settlementId: string; rate: 'low' | 'normal' | 'high' | 'veryHigh' }
  | { type: 'ProposeTreaty'; factionId: string; targetId: string; items: TreatyItem[] }
  | { type: 'AgentAction'; factionId: string; agentId: string; action: AgentActionKind; targetId: string }
  | { type: 'ResolveCapture'; factionId: string; settlementId: string; choice: 'occupy' | 'sack' }
  | { type: 'EndTurn'; factionId: string };
```

Each command type has: a Zod schema, a `validate(state, cmd)` function returning a reason when illegal, and an `apply(state, cmd, rng)` function. Illegal commands are rejected and logged, never partially applied.

### 5.2 End of turn

```mermaid
sequenceDiagram
  participant P as Players
  participant W as Worker
  participant A as AI in faction-id order
  participant G as Global resolution
  P->>W: commands during turn
  P->>W: EndTurn
  loop each AI faction in id order
    W->>A: faction view + work budget
    A-->>W: commands
    W->>W: validate + apply
  end
  W->>G: economy → growth → order → construction → recruitment → ageing → events → diffusion
  G-->>W: events list
  W-->>P: turn summary + new faction view
```

The global resolution order is fixed and listed in `packages/sim/turn/order.ts`; changing it is a save-format change.

### 5.3 The pure processor
```ts
function processTurn(state: GameState, commands: Command[], rng: RngState):
  { state: GameState; events: GameEvent[]; rng: RngState }
```
It never mutates its input. Internally it uses an immer-free "copy on write" approach: systems receive draft copies of only the slices they change. (Immer is not in the stack; plain structural copying is enough at this scale.)

---

## 6. State model and integer units

`GameState` holds: `meta` (seed, pacing, turn, saveVersion), `rng`, `factions`, `settlements`, `regions` (static, referenced by id), `characters`, `armies`, `fleets`, `agents`, `diplomacy` (pairwise records keyed `a|b` with `a < b`), `religion` (per settlement shares), `events` (cooldowns, fired flags), `tech` (per faction known set).

Entities live in `Record<Id, Entity>` objects, but every system iterates through `sortedIds(record)`, a helper that returns keys sorted once per turn and cached.

| Quantity | Stored as | Example |
|---|---|---|
| Coin | integer coins | `1250` |
| Population | integer game-population units | `6400` |
| Percentages and shares | integer basis points (1/100 of 1%) | 37.5% → `3750` |
| Multipliers | integer hundredths | ×1.7 → `170` |
| Movement costs | integer hundredths of a movement point | 2.13 → `213` |
| Probabilities | basis points, rolled as `rng.int(10000) < p` | 60% → `6000` |
| Per-year rates | basis points per year; converted with `perTurn(rate, pacing)` integer division, remainder carried | growth |

Rounding rule: always floor toward zero after multiplying, and do the division last (`(a * b) / 100` via `Math.trunc`). Products stay below 2^53, which the schema ranges guarantee.

---

## 7. Determinism strategy

1. **One RNG in state.** xoshiro128** with four 32-bit words, implemented with `Math.imul` and `>>> 0`. Every random draw takes from `state.rng` in the order systems run.
2. **Derived streams.** The battle preview and AI battle estimates must not consume the game RNG. They use `derive(state.rng, salt)`: splitmix32 over the four words plus a salt (battle id, sample index). Derivation does not advance the game RNG.
3. **Bans enforced by lint.** `no-restricted-globals` (`Date`, `performance`, `setTimeout` in sim/ai), `no-restricted-properties` (`Math.random`, `Math.sin`, `Math.cos`, `Math.pow`, `Math.exp`, `Math.log`, `Math.sqrt`, `Math.atan2`), and `no-restricted-syntax` against `for…in` over records and `Object.keys(...).forEach` without `sortedIds`.
4. **Baked tables.** Anything that would need trigonometry (row widths, distances on the sphere) is computed offline by the bake tools and stored as integers.
5. **State hash.** FNV-1a 64-bit (two 32-bit halves) over a canonical serialisation (sorted keys, integers only). Shown in the debug overlay and in saves.
6. **Tests.**
   - *Golden run:* seed 1, scripted commands, 100 turns, hash compared with a stored value. Any change to the hash must be explained in the commit message.
   - *Twin run:* two independent runs of the same seed must match turn by turn.
   - *Injected delay:* one twin runs with an artificial busy-wait inside the AI; commands must be identical (proves no timing dependence).
   - *Replay:* `replay(seed, log)` reproduces the saved state hash.

---

## 8. AI structure

Each AI faction has a **brain** run once per turn:

1. **Perceive:** build the faction view (fog-filtered) — the same function the UI uses.
2. **Assess:** threat per settlement (enemy strength within 10 tiles vs. local defence), economy state, war weariness.
3. **Plan:** diplomacy (accept/propose), war targets, army tasks (defend, attack, besiege, garrison), build and recruit lists by personality priority.
4. **Act:** emit commands.

A `Budget` object is passed down and decremented by every expensive operation:

| Work unit | Default cap per faction per turn (regional / full world) |
|---|---|
| Pathfinding node expansions | 40,000 / 120,000 |
| Targets scored | 200 / 600 |
| Battle resolves | 64 / 160 |

When a cap is hit, the brain switches to its **fallback rules** for the rest of the turn: hold positions, garrison threatened settlements, build the next item on the personality list, accept no new wars. Caps live in `balance.json` and are calibrated in Phase 3 and 6b so a typical faction takes about 40 ms (regional) or 150 ms (full world) on the reference laptop. Milliseconds are measured and reported by the harness only.

**Battle estimates:** analytic strength ratio first (unit strength × terrain × stance × wall multiplier, all integer). If the estimated win chance is between 40% and 75%, run the real resolver up to 16 times on derived streams.

**Independent controller:** one cheap brain for all Independent settlements and armies: defend, spawn by rule, never declare war.

---

## 9. Fog of war

Visibility is a bitset per faction: 184,320 bits = 23 KB. Recomputed at the start of each faction's turn and after moves, from settlements, armies, fleets, agents (spies widen it) and map-information treaties. "Seen before" is a second bitset that keeps terrain and last-known ownership visible in grey. The AI and the UI both consume only `viewFor(faction)`.

---

## 10. Map data pipeline

```mermaid
graph LR
  NE["Natural Earth 10m<br/>land, lakes, rivers, islands"] --> B
  ET["NOAA ETOPO 2022<br/>elevation"] --> B
  KG["Köppen-Geiger 2018<br/>climate"] --> B
  ST["data/settlements/*.json"] --> B
  OV["region_overrides.json<br/>region_polygons.geojson"] --> B
  B["tools/bake-map + bake-regions"] --> T["data/map/tiles.bin"]
  B --> M["data/map/tiles.meta.json"]
  B --> RP[bake report]
```

Layers in `tiles.bin` (row-major, 256 × 720). The file is committed gzipped as `data/map/tiles.bin.gz` (about 100 KB) and the browser gunzips it with `fflate`:

| Layer | Type | Content |
|---|---|---|
| terrain | u8 | 16 terrain classes |
| climate | u8 | Köppen class id + hemisphere bit |
| flags | u8 | river on east edge, river on south edge, river crossing, island-rule tile, forced land, coastal |
| distLand | u8 | great-circle km to nearest land ÷ 10, capped 255 |
| region | u16 | region id (0 = water; all 0 until Phase 2 bakes regions) |

`tiles.meta.json` holds `rowWidthPct[256]`, terrain and climate tables, the bake date and source versions.

Rules from the brief (island rule, 400 km open ocean, region types, row widths) are implemented in the bake and checked by the bake report, which CI compares with the expectations in brief §10 Phase 1. The map spike in `/spike` already demonstrates them in Python; Phase 1 ports them to TypeScript tools.

---

## 11. Rendering

The campaign map is the 3D map, `packages/render3d` (§27 and the later sections about it). `packages/render` holds what the map and the page share: the `MapView` interface (`mapView.ts`), the view models (`types.ts`), the layout of the names, the minimap's ground, the old chart over unknown land, the camera's keys. Where the map cannot be shown, the page says so (§56). There is no second map.

Until 1 January 2027 there was also a 2D map, drawn with PixiJS in chunks of 64 × 64 tiles. The dated notes below (§§17–55) still describe it where they speak of "the 2D map", "both maps", `names2d.ts`, `chartLayer.ts`, `chunkPainter.ts` or `@anno/render/map2d`; none of that is in the game any more.

---

## 12. UI

React renders panels over the canvas. The UI reads from a small store of view models updated after each worker call and sends commands back through `app`. Every string comes from `locales/en.json`. Panels: top bar, settlement, army, character, family tree, diplomacy, religion, agents, turn summary, battle report, encyclopedia (Phase 8), settings. Keyboard shortcuts are registered centrally so the tutorial and the settings screen can list them.

---

## 13. Saves

```ts
interface SaveFile {
  saveVersion: number;     // format version
  gameVersion: string;     // git tag or commit
  createdAtTurn: number;
  seed: number;
  pacing: 1 | 2;
  stateHash: string;       // hash of state below
  state: GameState;
  recentLog: Command[];    // always an empty list since speed pass 5 (§51); nothing read it
}
```

- Stored in IndexedDB (`idb`) as gzip bytes (`fflate`), several named slots plus an autosave every turn.
- Export and import as `anno-mundi-<faction>-<year>.json.gz`.
- `migrations/` holds `vN → vN+1` functions. A test loads a fixture save of every previous version, migrates it, and checks the invariants.
- Size target: under 1 MB gzipped after 50 turns of the regional slice.

---

## 14. Performance budgets

| Budget | Target (reference laptop, Chrome) | Checked |
|---|---|---|
| Map pan | ≥ 50 fps average, no frame > 50 ms | Phase 1 onward, manual + Playwright trace |
| UI click response | ≤ 100 ms | Phase 2 onward |
| First load | < 8 s at 50 Mbit/s; JS < 3 MB gz; map data < 15 MB compressed | every build (size check in CI) |
| AI turn, regional slice | < 3 s | Phase 2–3 |
| AI turn, full world | < 10 s | Phase 6b |
| Battle preview (200 resolves) | < 50 ms | Phase 3 |
| Pathfinding | < 5 ms per path | Phase 3 |
| Memory after 100 turns | < 1.5 GB | Phase 6b |

---

## 15. Testing and CI

| Layer | Tool | Where |
|---|---|---|
| Unit and property tests | Vitest + fast-check | `packages/*/src/**/*.test.ts` |
| Simulation tests (golden, twin, delay, replay) | Vitest in Node | `tests/sim/` |
| Data validation | Zod via `npm run validate-data` | `tools/validate.ts` |
| Browser smoke tests | Playwright | `tests/e2e/` |
| Long runs (balance, diffusion, 200–350 turns) | Node script `npm run longrun` | nightly workflow |

GitHub Actions workflows:
- **ci.yml** (every push and pull request): four kinds of job side by side, and `deploy` to GitHub Pages from `main` when all have passed.
  - `.github/actions/tools` sets up Node and keeps the finished `node_modules` between runs (they belong to the lock file and to every `package.json`), so each job begins its own work after seconds.
  - `checks`: lint, typecheck, validate-data. `build`: build, bundle-size check and the package for the website.
  - `test`: the unit, property, golden, twin and delay tests on three machines. `tools/unit-share.ts N` runs one share: 1 the rules and the computer realms with the covered lines counted (the 80% limit is applied here), 2 the long test games without counting, 3 everything else. Each share checks that it ran exactly its own files, and `tools/unit-share.test.ts` that every file has one share and `ci.yml` a machine for every share.
  - `e2e`: the Playwright tests on twelve machines. `tools/e2e-share.ts N/12` runs one share; the shares are packed by the lengths in `tests/e2e/lengths.json` (seconds on GitHub's machines). A test that is not in the list counts as an ordinary one and still runs; `tools/e2e-share.test.ts` checks that the shares together hold every test once. Measure the lengths again when tests have been added for a while. A test that needs a new game starts it with `tests/e2e/startGame.ts`, or waits for the new game's seed in the status line: a first game already stands behind the new-game window, and clicks on it are lost. A forgotten `.only` fails here.
- **nightly.yml** (scheduled and manual): matrix of 20 seeds, one job each, running the long suite; uploads a report artifact.

---

## 16. Repository layout

```
/CLAUDE.md  /PROGRESS.md
/docs/      BRIEF.md ARCHITECTURE.md DATA_SPEC.md HISTORY_NOTES.md RISKS.md
            SETUP_GUIDE.md ASSET_LICENSES.md IDEAS.md PHASE0_REPORT.md PLAYTEST_PHASE_N.md
/data/      balance.json sources.json factions/ settlements/ cultures/ religions/
            units/ buildings/ traits/ events/ tech/ map/
/locales/   en.json
/packages/  sim/ ai/ render/ render3d/ ui/ app/ audio/ relay/
/tools/     bake-map.ts bake-regions.ts validate.ts provenance-report.ts longrun.ts
/tests/     sim/ e2e/ fixtures/
/spike/     the pre-Phase-0 map prototype (Python bake + HTML), kept for reference
```

---

## 17. Phase 1 implementation notes (28 November 2026)

What Phase 1 built differs from the plan above in these small ways:

- **EndTurn carries a `playerId`, not a `factionId`.** Phase 1 has no faction choice, so the one player is an observer (`factionId: null`). `GameState.players` lists player slots. `processTurn` advances the calendar only when every slot has ended the turn, which is the hot-seat rule from day one.
- **Phase 1 schemas are subsets.** Settlements and factions validate the identity, place, owner and provenance fields. Economy, culture, religion and succession fields become required when Phase 2 adds them (DATA_SPEC §3 and §6 unchanged as the target).
- **Water terrain classes.** Terrain id 3 is `lake`, making 16 classes (brief §4 lists 15 plus lakes). Deep ocean, sea and coastal water are colours only; movement will use `distLand`.
- **Rendering uses one PixiJS render group for the whole map.** Panning moves only the group (a GPU transform). Chunk sprites and markers are laid out again only when zoom changes or the view crosses into a new chunk. Labels are bitmap text from one atlas. Marker shapes are shared `GraphicsContext`s. This brought the worst pan frame from about 470 ms to under 35 ms (see PROGRESS.md).
- **Levels of detail:** far = 1 texture pixel per tile (nearest-neighbour), mid = 6, near = 16. Mid textures are prepared in quiet frames after load; near textures are made on demand (at most 2 per frame) and cached up to 20, never evicting one on screen.
- **Saves:** IndexedDB holds named slots plus `autosave` after every turn. Each save is the gzipped `SaveFile` JSON from §13 (`recentLog` held a list of per-turn command lists until speed pass 5, §51; it is an empty list now). Export and import of files are Phase 2.
- **No AI and no fog of war yet.** The injected-delay AI determinism test arrives with the first AI (Phase 2 economy AI). The golden, twin, replay and property determinism tests run now.
- **Save format 2 (owner changes after the Phase 1 playtest):** `GameState.meta.winterSeverity` (0–3, rolled every turn from the game RNG) and `GameState.rules.winterSeverityBp` (copied from `balance.json` at game start, so a save replays with its own rules). Migration 1→2 sets a normal winter and the default weights; `tests/fixtures/save_v1.json` is migrated in a unit test. The snow rule `snowTier(climate, terrain, row)` lives in `sim/climate.ts` so Phase 3 winter attrition uses the same zones the player sees.
- **Default pacing is 2 turns per year** (owner decision, 28 November 2026), overriding brief §5.1's default of 1. One turn per year remains available in New game.
- **Grid is 0.25° (owner decision, 28 November 2026), overriding brief §4's 0.5°:** 1,440 × 512 = 737,280 tiles of about 28 km. The grid size lives only in `TILES_PER_DEG` in `sim/data/mapFormat.ts`; the bake, row widths, climate rule and renderer all derive from it. Rules read latitude as an exact integer (`rowLatUnits`, 1/8° units). The bake samples 100 points per tile (0.025°), 15 × 15 ETOPO cells and 3 × 3 Köppen cells. `tiles.bin.gz` is about 280 KB. Settlement spacing stays "at least 2 tiles", now about 55 km. Phase 3 pathfinding and AI budgets must be calibrated for 4× the tiles.
- **Texture memory on the bigger map:** far chunks (1 pixel per tile) are all built at load; mid chunks are prepared in quiet frames outward from the view, capped at 88 (about 50 MB); near chunks are capped at 16. Textures are uploaded to the GPU when made. The minimap's world image is painted once (a re-render bug that repainted it on every React render, causing about 60 ms stalls on a slowed CPU, was fixed).

## 18. Phase 2 implementation notes (28 November 2026)

- **World + state.** `processTurn(world, state, commands, rng)`: `World` (built once from /data and `data/map/regions.json`) holds settlements, buildings, units, cultures, factions, region steps, neighbours and trade links; it is not saved. `GameState` (save format 3) adds `factions` (treasury, bankruptcy counters, last income) and full settlement state (owner, type, tier, population, tax rate, buildings, queues, garrison, religion shares, order, rioting).
- **Commands:** `SetTaxRate`, `QueueBuilding`, `CancelBuilding`, `RecruitUnit`, `CancelRecruit` (all carry `factionId`), `EndTurn` (carries `playerId`). Coin is paid on queueing and refunded in full on cancelling (cancelling a level also cancels later queued levels of that chain).
- **Resolution order** (`sim/turn.ts`): order + riot/revolt rolls → income and upkeep → bankruptcy → growth → construction → recruitment → order recomputed for display → calendar and winter roll.
- **AI** (`packages/ai`): `playTurn` applies the players' commands, then each AI faction's `decideEconomy` in faction-id order (each sees the state after the previous), then resolves; it returns the full command log, which replays exactly. Work units: build/recruit options scored, cap in `balance.json`; `Budget` takes an `onWork` hook used by the injected-delay tests.
- **Worker** keeps the state at the start of the turn plus the player's pending commands (applied immediately for feedback). Saves store the current state (pending commands included), and until speed pass 5 (§51) the last 20 turns of full logs; loading passes a migration context (world + scenario) so old formats can be rebuilt.
- **Regions** (`tools/lib/regions.ts`): weighted multi-source Dijkstra over land from each settlement tile (terrain costs; impassable peaks block; reach 150 cost units); adjacency from shared edges plus straits ≤ 4 water tiles; sea lanes by BFS over non-open-ocean water. Written into the region layer of `tiles.bin.gz` and `regions.json`; runs after every `bake-map`.
- **Rendering:** region borders are painted into mid/near terrain chunks; the political tint is a separate 1-pixel-per-tile layer under the snow, rebuilt when owners change.

## 19. Phase 3 implementation notes (28 November 2026)

- **State (save format 4):** `armies` (id, owner, tile index, units with men and experience, an auto captain with Command, movement points left), `wars` (sorted `a|b` keys), `warInfo` (since turn, men and settlements lost per side), `sackMemory` (culture, sacker, until year; read by Phase 5 diplomacy), `meta.nextArmyId`, and per settlement `siege` (besieging army, supplies left, equipment) and `conquest` (fading order penalty). Migration 3→4 adds empty values; fixture `tests/fixtures/save_v3.json`.
- **World** gains the tile map (terrain, river flags, region index, row-width table, snow tiers), settlement tiles, sea lanes per port, and rule blocks read from `balance.json`: `army`, `battle`, `siege`, `war`, `independent`. Unit cost and upkeep are scaled once in `buildWorld` by `economy.unitCostPct` and `economy.unitUpkeepPct`.
- **Movement** (`sim/military/movement.ts`, `path.ts`): step cost = terrain cost × row width ÷ 100 (diagonals ×141/100), ×150% on snow this turn, impassable water and peaks; crossing a river ends the move. A* with an admissible heuristic and a node-expansion cap (work units). Zones of control: the 8 tiles around a hostile army stop a move unless the next step is the attack target. Attrition outside own territory on snow or in summer desert (3%, or 5% in a cold or harsh winter).
- **Commands:** `FormArmy`, `MoveArmy` (explicit tile path; the move stops on movement, ZOC, river, contact or a merge onto an own army), `GarrisonArmy`, `DisbandUnit`, `SailArmy` (simplified fleets: own port → port along a sea lane within `army.sailTilesPerTurn`, whole turn), `DeclareWar`, `ProposePeace` (the receiver decides by rule), `AttackArmy`, `AttackSettlement` (stance, assault or besiege, occupy or sack), `Sally`.
- **Battles** (`sim/battle/resolver.ts`): one integer resolver behind the `BattleResolver` interface (12 rounds: deployment, missiles, charge, melee with matchups, mounted multipliers, flanking, morale and rout, pursuit). `battleInputs()` builds both sides and the field for any combat command and is used by the real battle and the preview alike. The preview runs 200 resolves on RNG streams derived from the game RNG and a salt, so it never advances the game RNG; the AI uses an analytic estimate and spends a few real resolves only for close calls.
- **Sieges** resolve at end of turn: lifted when the besieger leaves; equipment grows; supplies fall and then the garrison starves. Capture applies Occupy or Sack.
- **Resolution order** adds, after recruitment: army upkeep (field armies pay full upkeep), desertion on bankruptcy, sieges, Independent bands, conquest fade, attrition, movement reset.
- **Military AI** (`ai/militaryAi.ts`) runs after each faction's economy AI and applies its commands to a working copy as it goes, so later choices see earlier battles exactly as the game will. Its war rolls use a stream derived from the game RNG and the faction. Budgets: target scoring, path nodes (`ai.budget.regional.pathNodes`) and battle resolves.
- **Worker API** adds `armies`, `armyDetail`, `planRoute` (route preview, reachable steps, attack target), `battlePreview`, `diplomacy`; `command` now returns the events so the screen can open the battle report at once.
- **Rendering:** army banners and the route preview are drawn in the same render group as markers; clicks report army, settlement or tile with the mouse button (right-click = order).

## 20. Phase 4 implementation notes (28 November 2026)

- **State (save format 5):**
  - `characters` (everyone ever in play; the dead stay for the family tree) and `courts` (ruler and heir per faction).
  - `agents`, and `intel` (per human player's faction: the last owner seen of each settlement).
  - `meta.nextCharacterId` and `meta.nextAgentId`.
  - Per settlement: `governor`, a cached `governorBonus`, `builtThisYear` and `infiltrated`.
  - Per army: `general` and `landed`.
  - Migration 4→5 places the 1000 families into the save's year using a derived RNG, so the save's own RNG is untouched. Fixture: `tests/fixtures/save_v4.json`.
- **Family life** (`sim/characters/life.ts`) runs once per calendar year, at the turn that starts a new year, so pacing never changes lifespans. The steps, in order:
  1. Natural deaths (lifespan plus health traits).
  2. Annulment for heirless rulers.
  3. Marriages (court circle only).
  4. Births (lineage rule for the child's dynasty).
  5. Yearly trait triggers.
  6. Successions by the four laws.
  7. Distant relatives for thin dynasties.
  8. The expected heir.
  
  The **court circle** is the ruler and heir, the ruler's parents, children and siblings, the heir's children, and their spouses. It bounds family growth, while distant relatives can still inherit.
- **Traits** (`characters/traits.ts`, `conditions.ts`): a whitelisted condition language parsed when the world is built (never `eval`). Triggers are checked at three moments: `yearly`, `governor` (yearly, with settlement variables) and `battle` (after each battle, for its generals). Effective attributes and lifespan add the trait and retinue effects.
- **Posts** (`characters/posts.ts`): commands `AssignGeneral`, `AssignGovernor`, `DesignateHeir` and `AdoptCharacter`.
  - A general's battle command is Command ÷ 3 (at most 3, like an unnamed captain's 1–3), and trait morale points add to every unit. A garrison fighting alone is led by its governor.
  - A governor adds Administration × 1.5% to gross income and cuts corruption by Administration × 1 point; their traits add income and order (cached on the settlement, refreshed yearly).
  - After a battle (`afterBattle`): an unnamed captain who wins decisively becomes a named, adoptable character, and a general whose army is destroyed falls.
- **Agents** (`agents/agents.ts`): commands `RecruitAgent`, `MoveAgent`, `AgentAction` and `SetAgentTask`.
  - `RecruitAgent` puts the agent in the town's `recruitQueue` (an item with `agent`) for `agent.trainTurns`; it takes no soldier's place there, and `enrolAgent` brings it into play at the end of the turn. Caps count those in training (`agentsHeld`).
  - `MoveAgent` with `onward` keeps what the agent cannot walk this turn in `plan`; `resolveAgents` walks it on at every end of turn. An empty path gives the journey up. The player's screen sends `onward`; computer realms do not, since they choose a way anew every turn.
  - Clerics have a standing `task` (`calm` or `spread`) instead of actions. `clericTasks` (`agents/clericTasks.ts`) does it first thing in every end of turn, for the clerics a town has room for. Each success at calming is kept in `faith.calm[town]` with the turn it ends; `calmBpOf` adds them up to `faith.calmMaxBp`.
  - Success chance = base + skill × perSkill − penalty × per, clamped to 5–95%. The one function `agentChance` serves the preview and the roll.
  - End-of-turn effects (`resolveAgents`, run first in resolution): merchants earn from resources, clerics convert (shares stay exact), infiltrations expire, and movement resets. Agent upkeep is part of expenses.
- **Fog of war** (`sim/fog.ts`): sight is computed on demand from settlements, armies and agents (radii in `balance.json`). `knownOwners` gives the believed political map. `updateIntel` runs after a human player's own orders and at the end of each turn. The worker sends the player only visible enemy armies and agents, believed owners, and a one-byte-per-tile visibility array that the renderer draws as one dimming texture.
- **AI** (`ai/courtAi.ts`): court decisions (adoption, generals, governors) run before the military AI, and agent decisions run after it. All of it counts work units; route searches skip other land masses and use a quarter of the path budget.

## 21. Phase 5 implementation notes (29 November 2026)

- **State (save format 6):**
  - `relations` per pair `a|b`: peace-time stance, ceasefire end, overlord, trade rights, access granted, map sharing, annual payments, marriages, grievances, and the turn the last war ended. War itself stays in `wars`/`warInfo` from Phase 3.
  - `reputation`, `offers` (deals awaiting a human answer), `sanctionedWars`, `meta.nextDealId`, and `FactionState.standing`.
  - Migration 5→6 gives every pair not at war trade rights and nothing else. Fixture: `tests/fixtures/save_v5.json`.
- **Deals** (`sim/diplomacy/deals.ts`):
  - `ProposeDeal` carries a list of items.
  - An AI receiver decides with `valueDeal`: item values plus attitude × weight, plus fear of a stronger proposer (only to offset what the receiver gives up), against `diplomacy.acceptThreshold`. The same function gives the player's Unlikely/Possible/Likely preview.
  - A human receiver gets an entry in `offers` and answers with `AnswerOffer`. `applyDeal` carries out the items.
  - Annual payments are relation items, never vassalage.
- **Attitude** (`diplomacy/attitude.ts`) sums listed modifiers and returns each part, so the screen can explain the number.
- **Upkeep** (`diplomacy/upkeep.ts`):
  - `onWarDeclared` breaks treaties (reputation, grievance, standing for attacking a co-religionist). The target's overlord and vassals are drawn in; AI allies join unless it would be a third war; human allies get an `AllyCalled` notice.
  - `turnlyDiplomacy` ends ceasefires and drops expired offers.
  - `yearlyDiplomacy` pays annual payments and tribute (failure breaks the payment), lets kept treaties raise reputation and fades grievances.
- **Effects elsewhere:**
  - `mayEnter` closes neutral land to armies without access, in both `moveArmy` and `findPath`.
  - `tradeAllowed` filters trade links (an optional predicate in `tradeLinks` and `settlementIncomeYear`).
  - `sharesMap` widens fog-of-war sight.
  - Standing adds order, and protected minorities halve the faith term.
- **Religion** (`sim/religion/religion.ts`):
  - Yearly conversion moves the strongest net pull (worship, neighbours, governor's Piety, trade) up to `religion.maxYearBp`, using the exact-share `convert`.
  - Yearly standing comes from the ruler's Piety and places of worship, drifting back towards 0.
  - Sanctioned Wars are called by authorities (yearly chance when a lawful target exists) or by a ruler with Piety ≥ 7 where the faith has no authority. Joiners gain +1 morale against the target's owner and 20% cheaper recruits; turning back costs men and standing. Taking the target ends the war with coin and Piety; otherwise it runs out.
- **Order of end-of-turn resolution:** after the calendar and family life: ceasefires/offers → (new year: payments, tribute, reputation, grievances → conversion → standing) → Sanctioned Wars (RNG) → fog memory.
- **AI** (`ai/diplomacyAi.ts`) runs first in each faction's turn: trade, alliances, marriages, overlordship demands, joining Sanctioned Wars, and calls by devout rulers. It only proposes what the receiver accepts, except rationed offers to humans. The military AI keeps its treaties when choosing wars.

## 22. Phase 6a implementation notes (29 November 2026)

- **Region bake (`tools/lib/regions.ts`):**
  - Polygons in `data/map/region_polygons.geojson` reserve uninhabited and wilderness land first. A `terrain` filter can limit a polygon to some terrains, and wilderness keeps `keepClearTiles` away from every settlement.
  - Settled regions then flood-fill the rest of their land mass with no cost cap.
  - Islands without a settlement join the nearest settled region across a little water (`ISLAND_COST`). Anything still left becomes one "Remote islands" wilderness region.
  - Only impassable peaks stay region 0.
  - `regions.json` entries carry `type`. Special regions have `settlement: null` and an `id`.
  - Two settled regions touching the same wilderness are neighbours when their settlements are within 40 tiles.
- **Region types in play:**
  - `WorldMap.regionType[index]` is optional, so old fixtures still work.
  - Wilderness always applies the harsh attrition rate to armies standing in it.
  - The map shows the hovered region's name, with a note for wilderness and uninhabited land.
- **Ocean navigation (brief §5.8):**
  - The bake emits coastal lanes, which avoid open ocean. It adds a deep-water lane `[a, b, tiles, 1]` where open ocean is the only route or at least 20% shorter.
  - `World.seaLanes[...].deep` and `TradeLink.deep` carry the flag. `canSailDeep(world, faction)` reads the culture's `deepWater`.
  - `SailArmy` rejects deep lanes for other realms, and the AI filters them out.
  - A deep trade link needs a deep-water culture on at least one side.
  - Coastal and deep sea links are chosen separately (`seaLanesPerPort` each), so ocean routes never crowd out coastal partners.
  - Ports reach the sea through coastal water up to 3 tiles away (`PORT_REACH`), which covers fjords and river ports.
- **Scenarios:**
  - `data/scenarios/world_1000.json` (every settlement, 33 playable realms) is the default.
  - The page reads `?scenario=` in both the main thread and the worker; changing scenario in the New game window reloads the page.
  - A save from the other scenario is parked in IndexedDB (`__scenario_switch`), and the page reloads into that scenario with `?resume=` and loads it there.
  - `npm run longrun -- --scenario world_1000` runs the long suite on the world.
- **Realms without land (owner request):**
  - `destroyLandless` runs at the end of `resolveTurn`. A faction holding no settlement (religious authorities excepted) is removed.
  - Its armies and agents disband. Its court, relations, wars, war records, offers and Sanctioned War memberships end.
  - A human player who led it becomes an observer. The event is `FactionDestroyed` with `reason: 'landless'`.
- **River crossings (owner decision, changes brief §5.8):**
  - `moveStepCost` = `stepCost` + `riverCost`. A step across a river costs an extra `army.riverCrossingCost`, unless the region city on either bank has the top roads level.
  - Crossings no longer end movement. An army with its full movement may always take one step.
  - `findPath` costs and the worker's route turns use `moveStepCost`, so planning and preview match `moveArmy` exactly.
- **Computer route searches:** `findPath(..., heuristicPct)`. The AI passes `ai.pathHeuristicPct` (150), and its distance estimate uses the cheapest row width within 40 rows of start and goal. This is weighted A*: deterministic and much faster, with routes occasionally slightly longer. Player previews use 100, the exact search with the whole-map width.
- **Provenance report:** `npm run provenance-report` writes `docs/PROVENANCE_REPORT.md` with status counts, settlements per region against brief §7.2 (villages counted apart), and every [U] item grouped by file.

## 23. Phase 6b implementation notes (29 November 2026)

- **Ports and reach (owner requests):**
  - `regions.json.ports` lists every settlement next to sea or a large lake, plus the data's river ports. Loaders mark them `isPort`.
  - `buildOptions` hides harbour buildings inland, and other cultures' and realms' unique buildings.
  - `SailArmy` needs a built harbour and a carrying fleet.
  - `diplomacy/reach.ts`: `inContact(world, state, a, b)` holds for any of these:
    - **distance:** settlements within `reachKm` plus `reachKmPerRoad` per road level and `reachKmPerMarket` per market level, measured with `distanceKm` (an integer octile distance scaled by row width);
    - **sea:** sea lanes within `reachSeaTiles × (1 + harbour level)`, with deep lanes only for deep-water cultures;
    - **relations:** war, a treaty, a marriage, or a shared faith with an authority.

    Contact is cached per `state.settlements` object. It gates deals, declarations of war, computer diplomacy, starting trade rights and the Diplomacy window.
- **Realm events (`events/story.ts`):**
  - `data/events/*.json` uses the brief §5.12 format, with a closed list of conditions and effects.
  - `resolveStories` runs each turn after Sanctioned Wars. The chance per turn is the yearly chance divided by the pacing, and a certain event stays certain.
  - A human realm gets `state.story.pending`, answered with `ChooseEvent`. An unanswered event expires after 2 turns and takes the first choice.
  - A computer realm takes the highest `ai` weight, the first on ties.
  - The UI shows a floating card that never blocks the map.
- **Traits:** `cultures` and `factions` limit who can gain a trait (`traitAllowed`). Trait data comes from every file in `data/traits/` except `retinue.json`.
- **Units and buildings:**
  - `Unit.fromYear` gates later units until Phase 7 technology, and `Unit.capacity` is a ship's carrying space.
  - `BuildingChain.requiresFaction` marks a realm landmark, built once in the realm (`checkBuild` with `allSettlements`).
- **Fleets (`military/fleets.ts`):**
  - `state.fleets` holds `FleetState`: tile, ships, movement, `carrying` (the army aboard is off the map) and `plan`.
  - `harbourTile` is the nearest sea tile within 3 tiles of the port. `findSeaPath` is a deterministic A* over sea tiles, open ocean only for deep-water cultures. Fleets sail past one another (since 27 December 2026); no two end a turn on the same tile, so a fleet stops at the last free tile within reach and keeps the rest of its `plan`.
  - Commands: `MoveFleet`, `AttackFleet` (the battle resolver with ships as units; a ship left with under a quarter of its crew is lost), `EmbarkArmy` and `DisembarkArmy`.
  - Recruited ships go to `launchShip`, not the garrison.
  - `fleetUpkeep` (end of turn) restores movement, continues voyages and sets `SettlementState.blockaded` when a hostile fleet lies within 2 tiles of the harbour. A blockaded harbour has no sea trade.
  - Fleets of 1000 come from `data/fleets/`.
  - `WorldMap` gained `distLand` and `openOceanTens`.
  - Three straits narrower than a tile are opened by region overrides: the Bosphorus, the Dardanelles and Gibraltar.
- **Fleet AI (`ai/fleetAi.ts`):** a realm at war keeps up to `ai.shipsPerRealm` ships, transports first. A fleet attacks an adjacent enemy fleet when it has at least 130% of its strength; otherwise it sails to blockade the nearest enemy harbour, with one route search per fleet from the shared budget.
- **Save format 8:** v6→v7 adds `story`, and v7→v8 adds `fleets` and `meta.nextFleetId`. There are fixtures `save_v6.json` and `save_v7.json`.
- **Long runs** now report realm events, sea battles, blockades, fleets, the highest realm's average AI work as % of its calibrated budget, and memory.

## 24. Phase 7 implementation notes (29 November 2026)

- **Difficulty (owner request):**
  - `state.rules` holds `difficulty`, `aiIncomePct` and `aiAggressionPct`, so a save keeps its own difficulty.
  - Computer realms add `aiIncomePct` to their income. War-declaration chances and vassal demands scale by `aiAggressionPct`.
  - The balance lists are `difficulty.aiIncomePct` and `difficulty.aiAggressionPct` (Easy, Normal, Hard, Very hard).
- **Sieges and captures on the map (owner request):**
  - `Marker.besieged` draws a red disc, crossed swords and an expanding ripple. `Marker.flash` makes a ring in the new owner's colour fade over 6 s.
  - Both are drawn in `alertLayer` and animated only while some are shown.
  - The App compares owners between views to find captures and shows `Notices` for the player's losses, gains and new sieges.
  - `WorkerGameView.besieged` lists only sieges the player can see.
- **Joint sieges (owner request):** `siege.joined` lists further besieging armies. Who storms is `townBattleArmies` (§31): since January 2027 every army beside the walls, in the siege or not. In `resolveSieges`, armies that left drop out, and a joined army takes over a leaderless siege.
- **Agents' routes:** `findPath(…, rivers = false)` ignores river costs, borders and armies, and accepts any goal.
- **Technology (`tech/tech.ts`):**
  - `FactionState.techs` and the cached `SettlementState.techBonus` feed `effect()`, which now adds technology effects.
  - `yearlyTech` (once a year) runs inventions from `origins`, then diffusion. `diffusionChance` adds base, partners, border, war and learning, but only with some contact with a holder (diplomatic reach counts), and is scaled by the technology's `spreadPct`.
  - `techContext` is computed once per realm per year.
  - `eraOf` needs the year and `tech.eraTechs` technologies of the era.
  - Units and building levels may have `requiresTech`. `canSailDeep(world, faction, state)` also counts Ocean Navigation.
- **World events (`events/world.ts`):**
  - `data/events/world_events.json` holds kind and params. `resolveWorldEvents` runs each turn after realm events; `fireWorldEvent` skips the roll for the test harness.
  - `state.history` keeps flags (fired events, `schism`, `treasureFleets:<faction>`, the founders of emergent realms) and the plague.
  - Emergent factions (tier `emergent`) take a site, a garrison, a treasury, technologies (their culture's plus the land's), a family (`generateFamily`) and wars.
  - The Mongol split happens when the founder's successor has Influence below 7 and the empire holds 8 or more settlements. Its lands divide by longitude and latitude bands.
  - Dormant settlements (`dormant`) have no garrison and cannot be attacked, and are hidden; they wake on the Polynesian events. The bake leaves an uninhabited polygon that holds a settlement to it.
- **Victory (`victory.ts`):**
  - `meta.campaign`, `meta.humanFactions` and `meta.outcome`.
  - `checkOutcome` runs at the end of `resolveTurn`, after the destruction of realms, and records the outcome once.
  - `scoreOf` and `ranking` produce the final score. The UI has a goal chip and `EndScreen`.
- **Save format 9:** difficulty, campaign, outcome, `history`, `techs` and `techBonus`, and `dormant`. Saves from format 8 gain their technologies of 1000 and continue at Normal.
- **Long runs:** `--pacing 1`, plus the gunpowder year, the largest realm's share and playable survival at turn 100. `npm run phase7-check <dir>` checks the brief's criteria over the nightly artifacts. The nightly `phase7` job runs 20 whole-world runs (5 of them to 1360).

## 25. Phase 8 implementation notes (29 November 2026)
- **Hot-seat:** `state.players` holds 1–8 human slots in play order. The worker keeps `active` (the index of the player at the keyboard); every view and order uses `playerFaction()`. `endTurn` advances to the next live player and returns `handover: true`; after the last one it runs `playTurn` with every player's EndTurn. Orders are applied immediately (as before) and kept in `pending` for the turn log. `meta.activePlayer` (save format 10) restores whose turn it is; the debug state hash includes it so save/load hashes match.
- **Encyclopedia:** `packages/app/src/encyclopedia.ts` builds sections from the bundled data (no hand-written entries); `Encyclopedia` in `ui` renders tabs, search, list and entry with provenance.
- **Settings:** `packages/app/src/settings.ts` (localStorage, guarded). Interface size sets `--ui-scale`; every child of `.app` except the map host uses CSS `zoom`. The top bar reports its height as `--topbar-h` so panels sit below it when it wraps. Scroll speed goes to `MapView.setScrollSpeed`. The colour-blind palette lives in `colors.ts` (`factionColor`), used by both threads; the worker is told with `setColourBlind`. Display only, never in the game state.
- **Tutorial:** `packages/app/src/tutorial.ts` (steps per turn, ticked by signals for orders sent, selection and windows opened). Started from New game; on another scenario the page reloads with `?scenario=regional_slice&tutorial=1`.
- **Credits:** `packages/app/src/credits.ts`; a Vite plugin builds `licenses.txt` from the LICENSE files of the runtime dependencies. `credits.test.ts` fails if a dependency is missing or its licence differs from the installed package.

## 26. Phase 9 implementation notes (29 November 2026)
- **Culture groups:** `packages/sim/src/culture.ts` holds `groupOf`, `inCulture`, `cultureKinship` and `namesOf`.
  - Every check that used to compare culture ids now goes through these functions: rosters, starting garrisons, bodyguards, unique buildings, names, traits, story events, technologies, world events and fleet AI.
  - Kinship: the same culture counts fully for attitude, and the same group counts half. Culture difference in public order follows the same rule.
- **Save format 11:** migration 10 → 11 adds settlements that are in the world but not in the save, using `initialSettlement` (factored out of `newGame`). A settlement whose realm of 1000 is not in the saved game starts independent.
- **Performance:**
  - `sortedIds` remembers the sorted keys of each record object. It reuses them only when the keys are exactly the same, in the same order, so results are unchanged and deterministic.
  - The turn time limit is 20 s (owner decision).
  - Long runs report the live heap after a forced garbage collection (`node --expose-gc`) and the compressed save size.
- **Map labels:** names are placed in priority order: selected, then capitals and great cities, then by tier. A name that would overlap an already placed name is hidden; a spatial hash of 64-pixel cells keeps this linear.
- **Scenarios:** `world_1000` lists all 1,516 settlements. `regional_slice` (252) adds every settlement within 150 km of one of its original 76, inside their bounding box.

## 27. Phase 10 implementation notes (30 November 2026): the 3D map
- **Package:** `packages/render3d` implements the same `MapView` interface as the 2D `packages/render`. `App` chooses between them by the *Map* setting and WebGL 2 support, and falls back to 2D on any failure. The 3D package is loaded with a dynamic import, so the 2D map never downloads three.js.
- **World units:** one tile is one unit. x is the column (wrapping every 1,440), z is the row, and y is height. The camera keeps a target point, a distance (zoom), a yaw and a tilt; its pitch grows with distance. The depth range follows the zoom, so the sea never shows through low land.
- **Relief:** `tools/bake-relief.ts` writes `data/map/relief.bin.gz`, one byte per 0.125° sample from NOAA ETOPO 2022 (square-root encoding above and below sea level).
  - `heights.ts` turns it into world heights, exaggerated: 4,000 m is one tile.
  - Coastlines follow the real elevation along shores. A land tile loses a corner only to water deeper than 150 m, and a sea tile gains land only above 20 m. A land tile the elevation would drown stays wholly land.
- **Terrain:** chunks of 32 × 32 tiles at two levels of detail, with skirts hiding cracks and normals taken from the height field.
  - **Colour:** vertex colours are the terrain colours blurred over about a tile.
  - **The shader adds:** fine detail that fades out at a distance, rock on steep slopes, snow above about 5,500 m, seasonal snow from the simulation's snow tiers, the political tint with realm and province borders, and the fog of war. It reads data textures for region, palette, fog and snow.
- **Water:** one wrapping plane at height 0, coloured by depth from a depth texture, with noise waves, a fresnel sky reflection, sun glints and shore foam.
- **Rivers:** ribbons along the river tile edges.
- **Forests:** instanced trees per chunk (conifer, broadleaf, jungle, palm), chosen by terrain, latitude and height.
- **Towns:** `settlements.ts` builds each town from simple shapes, merged into one mesh per town (one draw).
  - **What varies:** the architecture family comes from the culture group (25 families, including the Pueblo and Australian variants). The palette comes from the regional culture (47). The faith decides the main religious building. Capitals and castles get a palace or keep. Size sets the number of houses and the radius. Walls follow the culture's material. Harbours face the water. The eight Great Cities have their own landmarks.
  - **Scale:** towns are modelled small and shown 2.2 times larger.
  - **When built:** lazily, near the camera, a few per frame.
- **Armies, fleets and agents:** `armies.ts`.
  - **Soldiers** dress by culture group (body, headgear, shield shape), with riders by the army's mounted share, the realm's banner, and a crown for the ruling family.
  - **Ships** by culture group: galley, longship, dhow, junk, canoe.
  - **Number plates** are sprites.
  - **Scale:** armies, fleets and agents grow with distance so they stay readable. Armies standing in a town are drawn at its edge.
- **Labels:** HTML spans over the canvas, placed by priority, with crowded names hidden, as in the 2D map.
- **Minimap:** the 2D minimap image, with the 3D view's footprint on the ground.
- **Picking:** a ray-march against the height field for tiles. Settlements, armies and agents are found by screen distance; the nearest wins, with armies and agents slightly preferred.
- **Performance:**
  - Detailed chunks, rivers and trees build at most two per frame; towns at most six per frame.
  - Shadows only within 60 units of the camera.
  - Measured on an Apple M4 (Metal): 60 fps while panning at province, continent and world zoom, worst frame 17 ms.
- **Tests:** the Playwright project `chromium` runs the game suite on the 2D map (its browser storage chooses the map). The project `chromium-3d` runs `*.3d.spec.ts` on the 3D map. (Since 1 January 2027 both run on the one map: §56.)

## 28. Speed pass (1 December 2026): how the simulation stays fast, and the rules that keep it right
The pass changed how results are worked out, never what they are: the same scenario, seed and number of turns end in the same state hash as before (`npm run bench` prints it). The rules below are what new simulation code must follow to keep that true.

- **Key lists (`util/sortedIds.ts`):**
  - `sortedIds(record)` is safe anywhere. It lists the record's keys again on every call to check its remembered answer, which costs about 25 µs for the 1,500 settlements.
  - `stableIds(record)` remembers the sorted keys by the record object alone and returns one shared, frozen list. **Use it only on a record that will not gain or lose a key afterwards:** a field of a state the function was handed, or the world's static data. Never on a record a function is still building.
  - `sameKeysAs(copy, original)` hands the remembered keys on to a copy that only replaces a value.
  - `maxKey(record)` gives the largest value's key (ties to the smaller key) without sorting.
- **Lookups by record (`indexes.ts`):** who holds which settlements (`settlementsOf`, `settlementsByOwner`), a realm's armies, agents and characters, armies by tile, where each character serves (`postsOf`), a town's building effects by kind (`buildingEffects`). Each is worked out once per record object and remembered in a cache made with `derivedCache()` (`util/verify.ts`).
- **State is replaced, not edited.** A remembered lookup is only right while its record does not change. Three places edit records in place, and each says so to the caches:
  1. **Command batches (`CommandBatch` in `commands.ts`):** one batch serves a whole turn (`TurnInProgress.batch`, speed pass 5). The first order that changes a town, a realm or an agent copies that register; later orders of the batch write into the copy through `withEntry` (`indexes.ts`), which tells the caches what changed. A batch never touches the state it was handed. Armies and people are still copied by every order. **Whoever adds an order or a planner must read the rules at `CommandBatch`:** an order writes last, and nobody may keep a state in between and go back to it.
  2. **The end-of-turn steps (`resolveTurn`, `yearlyLife`)** edit their own working copies; when they are done, `forgetIndexes` drops anything looked up from those copies while they were changing.
  3. **A new list instead of an edit:** a finished building makes a new `buildings` record for its town, so the effects remembered for the old one are never mistaken for the new one's.
- **Speed pass 3 (22 December 2026): lookups carried over small changes.**
  - `replacedOne(copy, original, id)` (`util/sortedIds.ts`) says that a copy differs from the original in one entry only. A lookup asked of the copy then patches the original's (`rememberedIndex` in `indexes.ts`, at most `CARRY_BACK` steps back) instead of building it again. Use it wherever a command copies a record to replace one value; `replacedSome(copy, original, ids)` says the same for a few entries.
  - `replacedInPlace(record, id, before)` (`indexes.ts`) is the same for a batch's own copy edited in place: lookups whose key did not change are kept or patched, the rest are dropped with `forgetDerived`.
  - **Battle and end-of-turn working copies are edited without telling the caches.** Code that runs there (combat, trespass, fleets) must keep scanning (`occupancy`, `hostileZocLazy` without `complete`); only army orders use the remembered `occupancyOf` and `hostileZocLazy(…, true)`. A verify run catches a mistake here: the sealed record throws on the in-place delete.
- **The reach cache is older and special:** it is kept by the settlements record (`derivedCache('keep')`) through the end-of-turn steps exactly as before the pass, because dropping it there would change which realms count as in contact in rare cases, and so the game. `forgetDerived` (batches) drops it, which matches the fresh copy a command used to make. Since speed pass 5 (number 26) it also hangs on what the realm knows of the world (`state.knowledge`): new acquaintances from a trade of maps count at once.
- **A turn is played once (`TurnInProgress` in `turn.ts`):** `playTurn` applies each realm's orders as they are chosen and resolves the turn from the state they arrive at. The planners that try orders one by one (`planMilitary`, `planCourt`, `planAgents`) hand back that state and its events. `processTurn(world, start, log)` is built on the same class and gives the same result, so a command log still replays exactly (tested in `tests/sim/speedPass.test.ts`).
- **Route search (`military/path.ts`):** flat number arrays indexed by tile, kept between searches and stamped with the search's number, and a heap in two number arrays. The search order, ties and costs are those of the Map-and-Set search it replaced, which is kept in `tests/sim/pathReference.ts` and compared on 300 random searches. Static tables per world: cost per terrain, settlements by tile.
- **Worked out when needed, not up front:** steps from a settlement along land borders (`stepsFrom`, asked from capitals), each settlement's neighbours within diplomatic reach, a culture's unit roster, the building chains a town lists for an owner. The world is not rebuilt when the map arrives (`withMap`).
- **The form check of orders:** seven common orders that the computer itself makes (`plainForm` in `commands.ts`) skip the Zod check of their form; `validateCommand` still judges them. Orders of players, replays and saves are always checked. With `setVerifyCaches(true)` the check runs for all, and a malformed order of a planner throws.
- **Checks (`setVerifyCaches(true)`, on in the whole test suite through `tests/setup/verify.ts`, and with `npm run bench -- --verify`):**
  - every remembered answer is worked out again and compared on each use, and a difference throws;
  - a record read with `stableIds` is sealed, so adding or deleting a key afterwards throws where it happens;
  - reach compares the neighbour lists with the full scan.
  The checks are off in the game, where they would cost the time the fast paths save.
- **The screen (`packages/app`):**
  - The view sent after every order carries a `revision` counter instead of the state hash. The hash is asked for only by the debug overlay, saves and loads, and is remembered per state.
  - Income per turn is added up for the human players' realms only.
  - What a realm sees (`workerVis.ts`) is worked out once per state.
  - The autosave follows a quarter of a second after a turn, so the screen's own requests reach the worker first. Saves are gzipped at level 4.
- **Measuring:** `npm run bench -- --turns 120` (headless turn times and the hash). For a profile with the source's own line numbers, run `node --cpu-prof --import tsx tools/bench.ts --turns 130`.

## 29. Phase 10d implementation notes (1 December 2026): the 3D map's look
- **Render path (`post.ts`):** the scene is drawn into a multisampled half-float target at the render scale, with tone mapping off. One full-screen pass then applies depth of field (12 taps, strength by camera distance), grading, vignette, tone mapping and sRGB onto the canvas. At **Low** the scene draws straight to the canvas.
- **Render scale (`mapView3d.ts`):** this is the target's size per CSS pixel.
  - **Automatic:** starts at min(1.5, devicePixelRatio). Every 45 frames it steps down by 0.125 when frames average over 18.5 ms, and climbs back below the last level that was too slow after six quick windows. The range is 0.7 to min(2, devicePixelRatio).
  - **High / Medium / Low** fix it.
  - The canvas stays at the device's pixel ratio, and the HTML labels are unaffected.
- **Relief (`relief.ts`):** one RGBA texture at the relief's resolution: slope east–west and north–south (exaggerated 2.6× for the light), occlusion, and prominence. The terrain shader takes its lighting normal from it on land, then adds bumps (crags, gullies along the slope, dunes, canopy, grass).
- **Terrain mesh (`terrain.ts`):** near chunks use step 0.5 with Catmull-Rom heights (smooth coasts). Normals come from the chunk's own height grid, so a chunk costs one smooth height per vertex. Far chunks keep step 4.
- **Terrain shader:**
  - Each detail family is computed only where it shows: green-land detail where the ground is green, close-in grass where `fine` > 0, dunes on dry ground, gullies on mountains, canopy in woods.
  - The **parchment atlas** (`paperMix`, by camera distance 215–320) replaces the albedo and flattens the light. It sits before the political tint, so realms wash over the paper.
  - The **fog of war** mutes and cools the colour, or darkens the paper on the atlas.
  - The **snowline** blends the snow state of the four nearest tiles and breaks it up with noise.
- **Water (`water.ts`):** the depth texture is softened. Wave slopes come from a precomputed slope texture (one fetch per octave). It also draws Schlick fresnel toward a sky gradient, sun glitter, caustics in the shallows, and surf as moving bands by depth.
- **Clouds (`clouds.ts`):** `CLOUD_GLSL` is shared by the cloud plane at height 4.5 and by the cloud-shadow lookups in the terrain and water. Clouds are hidden in the political view, at Low, and close in.
- **Borders (`borders.ts`):** land tile edges between different realm colours are chained into lines that break at junctions and at changes of the realm pair. Each line is smoothed by three rounds of Chaikin corner cutting and drawn as a four-vertex-wide ribbon, one realm's colour each side. The shader sets the width and lift from the camera distance. There are two copies, one either side of the date line. The shader's stepped realm lines are off in 3D.
- **Life:**
  - `geometry.ts` parts carry a `wave` attribute, and `cloth()` builds flags whose free end sways in `swayMaterial`. Town materials add smooth weathering and roof-tile rows close in, and wall bases are darkened per vertex (`groundShade`).
  - Smoke (`smoke.ts`) is one Points object: puff paths come from seed and time in the vertex shader, and puffs show only close in.
  - The sky (`sky.ts`) is a back-faced dome at the far plane.
- **Measuring:** `__anno.view.debugGfx({...})` switches parts off, fixes the render scale, or turns the fog off (tests and measuring only).


## 30. Roads, trade traffic and troop figures (1 December 2026)
- **Roads (`render3d/src/roads.ts`):**
  - The worker's `roads()` gives neighbour pairs of live towns with their road level. `RoadNetwork` routes each pair by A* over a per-terrain cost grid (water impassable), inside a box around the two towns with an expansion cap. Routes are smoothed (Chaikin) and drawn as one ribbon mesh, twice for the dateline.
  - Routing runs in the frame loop within a 3 ms budget per frame, so start-up is not held up.
  - Sea lanes (`seaPath`) are routed on demand by the same search over water costs.
  - `pathBetween(a, b)` joins road polylines across up to four hops for land trade.
- **Trade view (`trade.ts`):** land routes follow `pathBetween`, sea routes follow `seaPath`. The worker marks `crossRealm` (gold) and `mine` (full strength; other realms' routes are fainter).
- **Traffic (`merchants.ts`):** two InstancedMeshes (caravans and ships, at most 600 each). Positions are worked out each frame from wall-clock time along each route's cumulative length (there and back). This is presentation only: nothing reaches the simulation.
- **Army figures (`armies.ts`):** the worker gives `ArmyMarker.kinds` (one per unit, by tags). `formation()` sorts the kinds (foot, archers, riders, beasts, engines) and samples 3–8 figures, with at most two elephants or engines, in ranks. Tunics are the culture's dress mixed 75% toward the realm colour.
- **Unit badges (`ui/src/UnitIcon.tsx`):** a coloured disc for each arm, with the white line drawing scaled inside.

## 31. Joined battles, a movable capital, communication technologies (1 December 2026)
- **Joined battles (`sim/military/combat.ts`):**
  - `fieldBattleArmies(world, state, attackerId, defenderId, max)` lists the armies on each side: the main army first, then those standing within one tile of either army.
    - Joiners are sorted by distance (×10 to the nearer army, plus the distance to the target), then by id.
    - An army joins a side if it belongs to that side's owner or one of its allies and is hostile to the other side's owner.
  - `battleInputs` and `applyCombatCommand` (AttackArmy) concatenate the armies' units and split the losses back with `splitLosses`. Beaten armies retreat in battle order.
  - `BattleRecord.joined` lists the joiners. The AI's `winChance` uses the same lists.
- **Battles for a town (owner request, 1 January 2027: "every soldier adjacent to the besieged city should be involved in the battle"):** `townBattleArmies(world, state, settlementId, besiegerId)` lists who fights in every attack on a town that leads to a battle (walled or not, besieged or not) and in every sally.
  - *Who:* every army with units within one tile of the town. Besiegers: the realm of the main army and its allies, if at war with the town's owner. Defenders: the owner's armies and its allies', if at war with the main besieger's realm. Both or neither: stays out. No limit on the number (`battle.reinforceMaxArmies` is for field battles only).
  - *Order:* the main besieger, then by id; the garrison, then armies inside the town, then those beside it by id. `splitLosses` gives the losses back in that order.
  - *Who leads:* the army that storms, or the siege's leader in a sally; for the town the army inside, else the governor with the garrison. Only with neither does the first army beside the town lead. `battleInputs` names both (`attackerArmy`, `defenderArmy`).
  - *Walls* (`stormWallPct`) help the share of the defenders' men who stand inside. With nobody inside there is no wall bonus, no siege works are needed, and the battle is recorded as `field`. An empty town with no defender near falls without a battle.
  - *Siege works:* engines of every army that would storm count in `stormNeeds`. Only the siege's own armies build works and keep the siege going (`siegeCamp`, `resolveSieges`).
  - *Winners* keep their place and gain experience. Armies of the siege spend their turn on a won storm, as before; armies that only came up keep their movement. If the commander's army is wiped out in a won storm, another of its realm goes in, else an ally's, which only occupies.
  - *Beaten armies* fall back in battle order by the rule of field battles, or are destroyed. An army inside is lost when the town falls; after a lost sally it goes back inside, its turn over. Armies beside the town fall back after the capture.
  - *The siege:* a won sally ends it, unless an army of the siege that was not in the battle still stands there. After a lost storm it ends at once if none of its armies is left, and otherwise at the turn's end if they were driven from the walls. Sieges that a beaten army led elsewhere are lifted.
  - *Sally* (`canSally`) needs a garrison or an army inside. It meets the siege's leader; if that army has marched off, fallen or made peace earlier in the turn, the first of the siege's other armies still at the walls (`besiegerOf`), and with none left there is no sally.
  - *Agreement:* the preview, the siege badges and the AI (storm and sally) all use these functions. The save format stays 31.
- **Capital:**
  - `FactionState.capital` and `FactionState.capitalMovedTurn` are optional.
  - `capitalOf(world, factions, f)` returns the moved capital, else the data capital; every reader in sim and app uses it.
  - The `MoveCapital` command is an economy command, checked by `moveCapitalCheck`. Its numbers are `capital.moveCost` and `capital.moveCooldownYears`.
  - `settlementIncomeYear` takes `factions` as an optional fifth argument; without it, it uses the data capital.
- **Communication technologies:**
  - The effect kind `distanceCutBp` (from technologies via `techBonus`) scales the order and corruption distance terms by `distanceLeftBp`, which is capped by `order.distanceMaxCutBp`.
  - The five technologies are in `data/technologies/technologies.json`.

## 32. Phase 11 implementation notes (2 December 2026): sound and the front door

**The `audio` package (`packages/audio`).** A new workspace with no dependencies, display only. It never reads or changes the game state, and it is outside the determinism rules because nothing it does reaches `sim` or `ai`. Inside:
- `synth.ts` renders instruments into sample buffers at 32 kHz:
  - plucked strings (Karplus–Strong with a fractional-delay tuning);
  - bowed, blown and sung voices (additive partials with vibrato and breath noise);
  - struck metal (inharmonic partials for bells, gongs and saron);
  - drums;
  - a formant chant.
- `instruments.ts` names 37 instruments.
- `music.ts` holds 11 regional palettes, one per world region in `WORLD_REGIONS`. Each palette has scales, tempo, metre, drone or ostinato, melody instruments and rhythms.
- `composeBar(palette, bar, mood, seed)` is a pure function that returns the notes of one bar. The phrase form is A A′ B A. A section runs 28 bars, followed by 4 bars of rest. Five layers (drone, pulse, melody, counter, percussion) are mixed by mood. The 8 moods are title, peace, tension, war, siege, plague, victory and defeat.
- `ambience.ts`: `ambienceMix(listener)` is a pure function. It maps the camera's view (zoom band, land under the view, season, hemisphere, nearby towns and armies) to gains for 19 loops. `sacredCue` picks a bell, call to prayer, temple bell or gong from a nearby town's majority faith. It plays at province zoom or closer, at most once every 75 s, quietly, filtered as if heard from a distance, and only when Settings allows it.
- `sfx.ts` defines the 21 interface sounds and the battle sting (won/lost/drawn × small/large). Each sound uses a recording when one exists, otherwise synthesis.
- `engine.ts` is the only file that touches Web Audio:
  - buses run master → music, ambience, ui and voice, plus a duck on music;
  - a look-ahead scheduler fills the next 0.8 s every 200 ms;
  - recordings come from `public/audio/recordings.json` and are fetched only when first heard, then level-matched by RMS;
  - mute on blur;
  - the AudioContext unlocks on the first click or key press.
- The app side is `packages/app/src/audioDirector.ts`. Every half-second it picks the region and mood from the game view (`WorkerGameView.music` reports war, siege and plague) and builds the ambience listener from the camera. Music follows the camera's region after 6 s at continent zoom or closer, otherwise the player's region. Accepted commands play their sound; refused ones play `error`.

**The front door.**
- `App.tsx` has a `screen` state with four values: `title` → `choose` → `tour` → `game`. The game interface is gated on `game`, and clicks on the map pick a realm only on `choose`. `?notitle=1` (all browser tests), `?tutorial` and `?resume` skip the title.
- The title is a looping camera flight over 16 cities. It uses `MapView.flyTo` and `setCinematic('title')`, which hides labels, signs, armies, borders and towns. The 2D map jumps instead of flying.
- Realm cards live in `data/presentation/realm_cards.json`: 33 cards, one per playable realm, checked by `RealmCardFileSchema`. `validate-data` checks one card per playable realm and that each tour stop is the realm's own settlement in 1000.
- Loading pictures are in `data/presentation/vignettes.json` plus `public/art/vignettes/*.jpg`. They are loaded with an optional `import.meta.glob`, so the game still builds without them.
- Fonts (OFL) are bundled from `packages/app/src/fonts` with relative URLs, so they work under the Pages subpath.
- Window layers: chooser 30, title 40, loading 50, dialogs 60. Dialogs must sit above the title, because Settings, Load, Encyclopedia and Credits open from it.

**Budgets.** `check-size` adds two limits: sound ≤ 60 MB and pictures ≤ 15 MB. `measure-pan` reports how much sound is fetched on the title screen (limit 3 MB).

## 33. Phase 12a implementation notes (2 December 2026): design tokens, emblems and icons

**Design tokens.** `packages/ui/src/theme.css` (imported by `packages/ui/src/index.ts`) defines every colour, font, frame, radius, shadow and motion time as CSS custom properties on `:root`, with three looks selected by `<html data-theme="lacquer|vellum|clean">`. Lacquer is the default and also applies with no attribute. `main.tsx` sets the attribute from saved settings before the first render; `App.tsx` updates it when Settings changes.
- Tokens ending in `-rgb` hold bare `r, g, b` for `rgba(var(--x-rgb), a)`.
- `--parchment` may be a gradient: use it only as a background, never as `color`.
- Text on accent buttons uses `--on-accent`; headings use `--heading`, `--heading-font` and `--heading-weight`.
- New CSS must use tokens, never literal colours, so all three looks keep working. `tools/ui-shots.ts` photographs ten screens per look for review.

**Fonts.** `packages/app/src/fonts.test.ts` parses Alegreya's cmap (formats 4 and 12) and fails if any Latin-script character in `/data` or `/locales` is missing, apart from three listed gaps.

**Emblems** (`packages/ui/src/emblems/`). Display only, outside `sim`.
- `emblemSpec(input)` is pure and deterministic: it hashes the realm id (FNV) and picks a system by culture group, religion and year.
- `emblemSvg(spec, size)` returns an SVG string; `<Emblem>` renders it.
- `RealmMark` is the component windows use. The app registers a lookup with `setEmblemSource` and the game year with `setEmblemYear`; results are cached per realm and year. Without a source it falls back to a colour dot.
- 3D name plates take an emblem as a data URL (`Marker.emblem`), for capitals only.
- Rules and uncertainties: `docs/mockups/phase12a/EMBLEMS.md` and `docs/HISTORY_NOTES.md`.

**Icons** (`packages/ui/src/icons/`).
- `glyphs.ts` holds 223 drawings as inner SVG for a 24×24 view box. The main ink is `currentColor`; the second tone is `var(--icon-accent)`. No fixed colours, enforced by a test.
- `iconFor.ts` maps data to glyph ids with structural input types, so `ui` still never imports `sim`. It covers buildings (by chain, then faith, then category), units (by tags and name), resources, technologies, traits (by retinue role, keyword, effects, category), agents, statuses and the five figures. Unknown input gets `generic`.
- `<Icon name size title>`: decorative without a title, `role="img"` with one.
- `icons.test.ts` reads every data file and fails if a building chain, unit, resource or technology has no specific icon, or if more than 5% of traits fall back to `generic`. It also checks every path is well formed.
- `tools/icon-sheet.ts` renders the contact sheets.

## 34. Phase 12b implementation notes (2 December 2026): cards, outliner, ledger, keys, accessibility

**Ledger in the save envelope.** `SaveFile.ledger` (`packages/sim/src/save.ts`) holds `LedgerEntry {turn, faction, kind, text, mine, realms?, global?}` beside the state, not inside it, so the state hash never sees it. `trimLedger` keeps `LEDGER_TURNS` (100). The worker holds the list; the app sends lines after each resolved turn for every human faction (`addLedger`) and reads them per faction (`ledgerOf`). SAVE_VERSION 12; migration 11→12 adds `ledger: []`. Texts are stored already translated (English), a known limit.

**Tooltip cards** (`packages/ui/src/tips/`). `Tip` renders its card through a portal into `document.body` (so it scales with `--ui-scale` through calc(), not the `.app` zoom). A `ChainContext` lets a child card hold its parents open. `openStack` and `closeTopTip()` make Escape close the top card first; the app calls `closeTopTip()` before its own Escape handling. `Term` reads `term.<id>.title/body` from the locale; bodies link other terms with `[[id|text]]`, checked by `Term.test.ts`. `Breakdown` renders a list of signed parts with optional `sub` lists; the worker supplies parts (`OrderView.parts[].sub`, `FactionSummaryView.parts`, `CharacterView.attrParts`).

**Outliner.** `worker.outliner()` returns the player's armies, fleets, agents and settlements with status flags and a tile. `Outliner.tsx` renders it; the open state is in localStorage (`anno-mundi.outliner`) and sets `--outliner-w`. It is refetched when `game.revision` changes.

**Keys.** `packages/app/src/keymap.ts` defines `ActionId`, defaults and clash swapping, stored in settings. `keyboard.ts` `handleGameKey` maps a key to an action, ignoring typing fields; a window's own key closes it (`WINDOW_OF`). `focus.ts` handles focus order and return in windows. Camera keys stay in the map views.

**Accessibility.** Interface sizes 75–200% via CSS `zoom` on `.app > :not(.mapHost)`; viewport units are divided by `--ui-scale`. Atkinson Hyperlegible loads only when Settings → Readable font is on. Colour-blind mode uses the palette in `colors.ts` (checked with `colourVision.ts` simulations, matrices from model knowledge, need verification) plus per-realm patterns (`packages/render/src/patterns.ts`, also used by 3D). `tests/e2e/a11y.spec.ts` reads the accessibility tree through CDP.

**Motion and test languages.** `packages/ui/src/motion/Motion.tsx`: `SealStamp`, `CountUp`, both respect `reducedMotion()`. The treasury exposes its true value in `data-value` for tests. `setPseudoLocale('long')` in `i18n.ts`, set from `?pseudo=long|rtl` in `main.tsx`; rtl also sets `dir="rtl"`.

**Attack alerts.** `attacksOn(events, me)` in `packages/app/src/military.ts` picks Battle events where the player defended and did not attack, with outcome text and losses; `AttackAlert.tsx` shows them after a non-handover end of turn. Display only.

**Governor rule.** `GovernorRules.orderBp = governor.orderBp + administration × governor.orderBpPerAdmin + effects` (`packages/sim/src/characters/posts.ts`), numbers in `data/balance.json`.

**Movement after a won battle** (owner request). `movementAfterVictory(world, army)` in `packages/sim/src/military/combat.ts` returns `movement − trunc(full × army.battleCostPct / 100)`, floored at 0. It applies to the attacking army after a won field battle, a won assault and a capture of an empty settlement. A lost battle, starting or joining a siege, sailing and landing still set movement to 0. The military AI still issues one attack per army per turn.

## 35. Phase 13a implementation notes (3 December 2026): a harder computer, portraits, event pictures

**Computer war planning** (`packages/ai/src/militaryAi.ts`, `playTurn.ts`). The military planner has its own work budget (`ai.budget.military.targetsScored`), so the economy cannot starve it. Declaring war compares *front strength*: garrisons of settlements bordering the target plus field armies within `ai.frontRadiusTiles` of them; the target's strength is discounted by `ai.enemyWarDiscountPct` per other war; a realm will not declare on one more than `100 / ai.declareWarMinTotalPct` times its whole strength, and needs `ai.declareWarReserveTurns` turns of expenses in the treasury and income at least equal to expenses. Difficulty (`difficulty.aiAggressionPct`) scales the war roll and the strength threshold (`ai.aggressionThresholdPct`); per-difficulty arrays set the attack threshold (`ai.attackMinBpByDifficulty`), wall storming (`ai.assaultMaxWallPctByDifficulty`) and actions per army per turn (`ai.armyActionsPerTurn`), which uses `movementAfterVictory` (§34). Independents are penalised as targets (`ai.independentTargetPenaltyTiles`). Everything stays a pure function of the state and the seed; no memory outside `GameState`.

**War alerts.** `warsOn(events, me)` in `packages/app/src/military.ts` picks `WarDeclared` on the player (with the player's `AllyJoined`/`AllyCalled`), allies of a realm the player attacked joining against the player, and `SanctionedWarDeclared` on a player town; `WarAlert.tsx` shows them before the attack cards.

**Portraits** (`packages/ui/src/portraits/`). `portraitSpec(input)` → `portraitSvg(spec, size)`: pure, seeded by FNV of the character id; parts in `face.ts`, `head.ts`, `dress.ts`, `attire.ts`; culture group, religion, rank, sex, age band and decade select the parts. `PortraitOf` renders an `<img>` with an SVG data URL, cached per person, rank, age band, decade, traits and crop; the app registers a lookup (like `setEmblemSource`). The worker view lists each realm's living ruler (`rulers`). Display only; `sim` untouched.

**Event pictures** (`packages/ui/src/illustrations/`). 25 scene functions × 22 settings, drawn as SVG with a seed from the event id. `data/presentation/event_pictures.json` maps every event to scene, setting and options (Zod schema in `packages/sim/src/data/schemas.ts`); `validate-data` fails on a missing or duplicate mapping; `tools/lib/eventPictures.test.ts` keeps the schema's names and the drawing code's names identical.

**Negotiate from a town.** `EconomyActions.onNegotiate(factionId, name)`: the app checks `worker.relations()` for the realm, then opens Diplomacy with it selected, or flashes that it is out of reach.

## 36. Phase 13b implementation notes (3 December 2026): battle pages, "while you waited", the Chronicle

**Battle pages** (`packages/app/src/battlePage.ts` → `BattleReportView`; `packages/ui/src/battle/diagram.ts`, `BattlePage.tsx`). Built only from the `Battle` event (the `BattleRecord`): units, per-round `strength`, turning-point `events`, terrain, river, walls, kind and winner. Nothing is re-simulated. The name and prose choose among `bpage.*` variants with a seed from the battle's turn and tile, so the same battle always gets the same name. `diagram.ts` is pure: blocks per unit, shrunk by the recorded strength each round (tested). The full page, with plan, portraits and prose, is shown only for battles the player fought on either side, allies who joined included (owner decision 2b). Test hook: `__anno.showBattle(rec, me, turn)`.

**"While you waited"** (`packages/ui/src/digest.ts`). `digestScore(line, standing)` = kind weight (`KIND_WEIGHT`) + realm weight from the player's `Standing {enemies, friends, neighbours, contacts}` (enemy 60, friend 55, neighbour 35, contact 15, world events 45). `rankDigest` sorts by score, then by the original order, so it is stable. The top `DIGEST_TOP` (3) lines with a score of at least `DIGEST_TOP_MIN_SCORE` (50) are highlighted. The "Most important" filter keeps near lines plus any line at or above that score. `standingOf(state, me)` in the worker builds `Standing` from alliances, vassals, overlord and `world.neighbours`. Display only; these weights are presentation, not balance, so they live in the UI module and not in `balance.json`.

**The Chronicle** (`packages/app/src/chronicle.ts`, `packages/ui/src/chronicleText.ts`, `Chronicle.tsx`). After each turn the worker compares the state before and after with the turn's events and appends compact `ChronicleEntry` records `{turn, kind, realm?, a?, b?, c?, settlement?, character?, name?, n?}`. Kinds: reigns, deaths, heirs, births, marriages, wars, peaces, alliances, holy wars, captures and sieges of capitals, great battles (≥ `GREAT_BATTLE_MEN` 3,000 men), revolts, technologies invented, notable buildings, great cities, story choices, fallen realms, world events, plague, harsh winters, eras, goals and the campaign outcome. Each entry belongs to one human realm (hot-seat: every human realm has its own Chronicle) and records what touched that realm, plus world events. They live in the save envelope beside the ledger (`SaveFile.chronicle`), outside the hashed `GameState`, so determinism and the golden hash are untouched. Text is produced at display time from `chronicle.*` strings, with variants chosen by a hash of the entry, so the same game always reads the same. Chapters follow reigns, and an obituary closes each ended reign. Export writes a self-contained HTML page (print styles) to a new tab or to a download.

**Save format 13.** `MIGRATIONS[12]` adds an empty `chronicle`; fixture `tests/fixtures/save_v12.json`. The golden hash changed (now `c8727c04f0809d47`) only because of the version number (checked).

## 37. Phase 14a implementation notes (3 December 2026): a living landscape

Everything here is display only, in `packages/render3d` and the app. `sim` and `ai` are untouched except for the save envelope (below).

**Photographed vegetation** (`tools/bake-trees.ts`, `tools/treebake/`, `packages/render3d/src/treeImpostors.ts`, `forests.ts`). `npm run bake-trees` downloads CC0 Poly Haven models into `tools/.cache/polyhaven` (ignored by git) and photographs 14 variants in headless Chromium from 8 azimuths × 2 elevations (0.35 and 1.0 rad) into two opaque WebP sheets: colour (albedo × baked crown shade) and shape (view-space normal xy, coverage in blue). They are opaque because canvas premultiplication would lose the bled colours. `treeSheet.json` indexes rows, half-sizes and centres. At runtime every plant is one instance of a 2 × 2 card in an `InstancedMesh` per chunk, with a `MeshStandardMaterial` patched in `onBeforeCompile`: spherical billboard, frame chosen by azimuth relative to the instance's turn and by elevation, lighting normals from the shape sheet, crisp coverage via `fwidth`, plus a `customDepthMaterial` for shadows. Fog of war, snow and seasonal grade share the terrain's uniform objects (`linkTreeFog`, `linkTreeSeasons`). The palm is procedural, built from Poly Haven bark and leaf textures. `PHOTO` in `forests.ts` maps vegetation kinds to variants and heights; reeds stay primitive.

**Town surfaces** (`tools/fetch-town-textures.ts`, `townSurfaces.ts`, `geometry.ts`). Eight CC0 photographs (plaster, clay tiles, thatch, stone, planks, mud plaster, slate, brick) form one `DataArrayTexture`. `part()` writes a per-vertex `surf` attribute from `SURFACE`, a `WeakMap` keyed by the colour array's identity. Palette slots are copied and classified by hue, saturation and value (`surfaceFor`); named colours are registered with `named()`. The town shader samples triplanar and multiplies the culture's colour by the photograph's brightness relative to its own mean (`(lum/mean)^1.5`, half its hue), fading with distance. Roofing layers apply only on sloping faces. `setTownSurfaces(on)` downloads the photographs on first use, after the ground textures, and never on Low.

**Seasons and weather** (`seasons.ts`, `atmosphere.ts`, `terrain.ts`). Snow levels blend over 2.5 s, tier by tier (continuous in the shader); the first `setSnow` jumps. A seasonal colour grade by hemisphere, with tropics getting only a dry-season tint. The sim has only summer and winter turns, so turn changes pass through autumn or spring over about 3 s; `view.setSeason()` previews any season. Also: weather fronts (noise in the terrain shader), river mist (a `riverNearness` texture built at load), a desert heat haze and northern lights (a mesh above about 68° N in northern winter). On Low: no fronts, mist or haze; the lights stand still.

**The world remembers** (`settlements.ts`, `packages/app/src/worker.ts`, `prosperity.ts`). `sackRuin(yearsAgo)` = 1 − years/8, clamped to 0–1, drives a scorched ground disc, burnt shells for a share (ruin × 0.6) of ordinary houses (chosen by a hash of town id and house index, not by the town's random stream, so its plan is unchanged), extra smoke under 1.5 years, and scaffolding while 0.05 < ruin < 0.9. Landmarks and worship buildings never burn. Burnt colour is mixed in linear light (3% of the old colour, 97% char), and its photographed surface is removed. Prosperity is 0–3: 0 if rioting, besieged, under plague or sacked under 4 years ago; otherwise from population towards the next size (castles: towards their cap), ≥ 0.4 → 2, ≥ 0.8 → 3. It adds or removes fields (±2 per level), moored boats (2 per level above 1) and market stalls. Both reach the renderer through `SettlementLook.sackedYearsAgo` / `prosperity`; the model cache key is the whole look, so changes rebuild the model. `debugGfx({ruins, prosperity})` forces them for screenshots.

**Save format 14.** `SaveFile.scars: Record<settlementId, turnOfLastSack>` lives in the save envelope beside the ledger and Chronicle, outside the hashed state, recorded by the worker from `SettlementCaptured` events with `sacked`. `trimScars` keeps the last `SCAR_TURNS` (40) turns, in sorted id order. `MIGRATIONS[13]` adds `{}`; fixture `tests/fixtures/save_v13.json`. The golden hash changed (now `cb5d2630110b0292`) only because of the version number (checked by running the golden run with `SAVE_VERSION = 13`).

**Speed.** At most 2 town models are built per frame (was 6); with the extra surface data, 6 builds made the near-zoom worst frame about 50–58 ms. On Low: no building photographs (never fetched) and no undergrowth. Tools: `npm run landscape-shots [-- --only a,b --out dir]` takes fixed views for judging the look.

## 38. Phase 14b implementation notes (3 December 2026): things that move

Display only, in `packages/render3d` and the app. `sim`, `ai` and the save format are untouched (still format 14); the golden hash is unchanged.

**Marching** (`packages/app/src/trails.ts`, `worker.ts`, `packages/render3d/src/marching.ts`). The worker rebuilds the routes walked this turn from the turn log (`MoveArmy` / `MoveFleet` paths, players' and the computer's) and from the start-of-turn march plans. `walkedRoute(start, end, segments, cols)` joins them and backs up to eight-way adjacency across the date line. Army and fleet markers carry `trail`. In `setArmies`, a marker whose trail starts at the tile it was last drawn on is handed to `Marches`. `Marches` moves it along the trail at 0.32 s a tile (1–4 s in all), turned the way it goes. A boat appears while it crosses a river edge (`crossesRiver`: diagonals count only if both ways round meet water). It raises dust on dry ground and leaves dark marks on snow, from a 2,400-point ring buffer (`Puffs`; the size attribute is `aSize`, because `size` clashes with three.js). Marching fleets leave wakes. Flags are a separate group, turned to face the camera in `placeAll`, with the realm's emblem (its SVG drawn to a 128 px canvas texture) on both faces of the cloth.

**Siege camps** (`siegeCamp.ts`). Under the siege ring sit 26 tents in two loose rows (a quarter of them pavilions with pennants in the besieger's colour, `Marker.siegeColor`), 5 campfires sharing the town smoke system, and 3 trebuchets facing the walls, on land only (none for peoples without such engines: §48). They are drawn 2.6 times life size, like the towns. The red warning ring fades close in (`0.18 + close × 0.67`). `debugGfx({ siege: id })` forces a camp for screenshots.

**Ships, wakes and wildlife** (`SHIP_KINDS` and `shipKindFor` in `armies.ts`, `wakes.ts`, `wildlife.ts`, `merchants.ts`). Dromons (Byzantine), cogs (Latin west) and outrigger canoes (South-East Asia and Oceania) join longships, galleys, dhows and junks, for fleets and trade ships alike. Wakes are foam quads that fade behind moving hulls. Wildlife appears close in only (under 24 world units; herds under 15): bird flocks over marshes, river mouths and coasts; herds on steppe and grassland; fishing boats off coastal towns. Their places come from tile hashes and their motion from time, at most a few hundred instances in five instanced meshes. Nothing is drawn on Low or in unseen land.

**Event cinematics** (`packages/app/src/cinematics.ts`, `App.tsx`, `CinematicCaption` in `packages/ui/src/FrontDoor.tsx`, `data/presentation/cinematics.json`). After a resolved turn (not on a hot-seat handover), on the 3D map, with `settings.cinematics` on, `pickCinematic(events, context)` picks at most one moment, in this order (visits to the player's wonders follow it, see §49):
1. the player's capital lost, then a capital the player took;
2. a new ruler of the player's realm (not the first);
3. the player's town reaching tier 5 (`GREAT_CITY_TIER`);
4. a world event at its settlement, its place in the data, or its realm's capital;
5. a sky event whose year the turn crossed.

The camera flies there (`flyTo`, locked, 3.2 s, ppt 30, or 14 for the sky). Letterbox bars and a caption show; sky events add a night band and an SVG comet or star. The turn summary, war and attack cards, realm events, outliner, legend, minimap and help line wait. The cinematic ends after 4.8 s, or on Escape (a capturing key listener) or a click. Sky events (Halley's comet returns and the new star of 1054) and world event places are data, validated by `CinematicsFileSchema` and `validate-data`. The test hook `__anno.cinematic(events, yearBefore?, yearAfter?, ms?)` plays one for browser tests and screenshots.

## 39. Phase 15a implementation notes (3 December 2026): ambitions, era crises, rulers with memory

Game rules change in this phase. **Save format 15** (`MIGRATIONS[14]`: grievances become `old` memories, and empty `ambitions` and `crises` are added; fixture `tests/fixtures/save_v14.json`). The golden hash is now `325d7a90a0c2eeef`: the test world has no ambitions or crises, so the hash changed only because the state has the new `memories`, `ambitions` and `crises` fields.

**Rulers with memory** (`packages/sim/src/diplomacy/memory.ts`). `Relation.memories[faction]` is a list of `{kind, amount (signed attitude points), turn, place?}`, at most `memory.maxPerPair` per pair (the weakest goes first).
- Grudges: `warDeclared`, `treatyBroken`, `landTaken`, `sacked`, `assassination`, `event`, `old`.
- Gratitude: `defended`, `gift`, `landGiven`.
- Callers: captures, assassins and successions (`turn.ts`); war declarations, allies joining and the yearly fade (`diplomacy/upkeep.ts`); gifts and towns given (`deals.ts`); story effects (`story.ts`).
- `memoryParts` turns memories into attitude parts (`memory.<kind>`), grudges and gratitude each capped at `memory.cap`.
- A ruler's **temperament** comes from trait tags (`temperament.grudge` and `temperament.gratitude` in `traits.json`). It sets how fast grudges and gratitude fade each year (`softPct` and `hardPct` of the steady speed).
- A new ruler lets `successionForgetPct` of every memory go. Winning a town back forgets its `landTaken` memory.

**Ambitions** (`events/ambitions.ts`, data in `data/ambitions/`, schema `AmbitionSchema`).
- Each ambition has an era (`ambition.eraYears`: 1000, 1150, 1350), 1–4 steps, and needs the game can test: `holds`, `holdsSome`, `settlements`, `settlementsPct`, `cityTier`, `treasury`, `incomePct`, `alliances`, `vassals`, `ships`, `building`, `standing`, `tech` and `cultureLands`.
- `ambitionsOf` gives a realm its own ambitions; a realm with fewer than 2 of its own also gets the generic ones that fit it (`eligible`: any, coastal, or authority).
- All are open once their era begins (owner decision). `resolveAmbitions` runs after the world events each turn. A done step stays done, and several can be done in one turn.
- A baseline (settlements and income when first seen) gives "twice the realm" its meaning.
- A finished ambition pays coin (`incomeTurns` × last income), reputation and standing once. Its `bonus` effects join the realm-wide bonus in `refreshTechBonus`, like a technology's.
- 158 ambitions: 150 for the 33 featured realms (4–5 each) and 8 generic. `validate-data` checks places, buildings, technologies and realms, and requires 3–5 for each featured realm.

**The computer pursues them** (`packages/ai/src/militaryAi.ts`). `ambitionTargets` lists the places its current steps name. Its armies count those places as `ai.ambitionTargetPullTiles` nearer. A neighbour holding one scores `ai.ambitionWarBonusPct` higher as a war target. The strength test and every other rule still apply, so an out-of-reach ambition simply has no effect, and the computer is never stuck pursuing it. Diplomacy shows the same list as "Wants:".

**Era crises** (`events/crises.ts`, data in `data/crises/crises.json`, schema `CrisisSchema`). A crisis wraps a world event, which then no longer fires by itself (`crisisOfEvent`). Its stages:
1. **Warning** in its window: a yearly chance, certain in the last year. The realms with a town in its region are threatened, except those of `spareReligions`. For a crusade, realms of `callReligions` are called. Computer realms choose at once (`aiChoice`); players choose with the `PrepareForCrisis` command, which costs `costIncomeTurns` × last income.
2. **Outbreak** `warningYears` later. Realms that never chose take the free choice. The world event fires; a new power passes over towns whose owners fortified (`avoid` in `fireWorldEvent`). Realms that submitted pay `crisis.tributePct` of a year's income for `crisis.tributeYears` and stay at peace; the other threatened realms are at war with the power. The crusader host gains `crisis.answerUnits` per realm that answered, and called realms gain or lose standing.
3. **Raging** for `ragingYears`. A horde gains its `reinforce` units each year. The plague uses the crisis's `plagueLossPct`; care cuts losses to `crisis.carePct`, and quarantine cuts spread into the realm to `crisis.quarantinePct`. Granaries give `preparedBonus`.
4. **Aftermath** for `aftermathYears`: `aftermathBonus` for the realms that were threatened.

Severity scales losses and reinforcements by difficulty (`crisis.severityPct` 60/100/115/130; owner decision: historically brutal, softened on Easy). There are five crises: the Seljuk and Mongol hordes, the call to the crusade (a new spawn event `first_crusade` and emergent realm `latin_jerusalem`), the Great Mortality, and the cold years. `validate-data` checks that each wraps a world event of the right kind, that its choices fit the kind, that units and faiths exist, and that every role has a free choice.

**Interface.**
- The Ambitions window (`packages/ui/src/Ambitions.tsx`, J, top bar), from `ambitionsView` (`packages/app/src/workerAmbitions.ts`).
- Crisis cards reuse the realm event card (`StoryDialog`, key `crisis:<id>`, with a note line and unaffordable choices greyed).
- Diplomacy shows "Wants:" and the memories with the ruler's temperament.
- Turn summary lines (`court.ts`) and a Chronicle kind `ambition`.
- The console hook `__anno.crisis(id)` announces a crisis at once, for checks and screenshots; it is not part of the turn log.

## 40. Phase 15b implementation notes (3 December 2026): policies, templates, the advisor, pacing

Game rules change in this phase. **Save format 16** (`MIGRATIONS[15]` adds an empty `policies`; fixture `tests/fixtures/save_v15.json`). The golden hash is now `c9d6ee66ea7d5434`: only the new empty `policies` field changed it (no rule changed for computer realms).

**Town policies** (`packages/sim/src/policy.ts`). `policies[faction] = { default, towns, spendPct }`:
- `towns[id]` is a policy (`grow`, `fortify`, `money`, `order`) or `'none'` (kept in the player's hands). Towns without an entry follow `default` (null: no automation).
- Commands: `SetPolicy {factionId, settlementId | null, policy | 'none' | null}` (null settlement = the realm default; null policy = follow the default again) and `SetPolicySpend {factionId, pct 0–100}`.
- Each human realm has its own entry, so hot-seat works.

**The planner** (`packages/ai/src/policyAi.ts`, `planPolicies`). Pure; towns in id order. The worker runs it for every human realm at End Turn and appends its commands to the turn's log before the turn is processed, so the turn stays pure and replayable.
- **Money:** a share (`spendPct`) of last turn's income, and never below a reserve of `policy.reserveTurns` turns of expenses.
- **Tax:** one step a turn towards the policy's rate (`policy.taxRate`). It is lowered whatever the policy below `policy.orderFloorBp`. "Make money" raises it only above `policy.orderMoneyBp`.
- **Building:** one item when a queue is empty. The policy's wishes (`POLICY_BUILDS`) come first, then any other useful building, the most wanted the money allows.
- **Garrison:** "fortify" keeps tier + `policy.fortifyExtraUnits` units (the strongest affordable infantry). "Keep order" trains the cheapest infantry below `policy.orderRecruitBp`.
- **Notes:** each action carries a `PolicyNote {settlement, policy, kind, what}`. The turn summary (`court.ts`) shows them. Builds and recruits are listed per town (the first 6, then "N more towns…"). Tax steps are gathered into one line each. When money ran short, one line says so.

**Templates** (`packages/app/src/templates.ts`). They are kept in this browser (`anno-mundi.templates`, at most 40), not in saves.
- `build` templates list building chains; `army` templates list unit ids, one per unit.
- The worker's `templatePlan` checks each command in turn against a scratch state with `applyCommands`. It returns the commands that would succeed and, for the rest, the reason.
- For army templates, `missingUnits` subtracts the garrison and the training queue first ("recruit to template").
- Interface: the template row in the town window and "Save this army's make-up…" in the army panel.

**The advisor** (`packages/app/src/advisor.ts`; display only).
- `advisorFacts` reads the state for the player's realm. `advisorHints` turns the facts into hints, ranked by urgency: debt or an empty treasury ahead, hostile troops within 3 tiles of a town, riots, towns near the riot line, crises on their way, no heir, idle queues the treasury could pay for, ambitions ¾ done, and standing orders for realms of 8+ towns.
- A hint's id names its situation, so a dismissed hint returns only when the situation changes.
- `pickCounsellor` picks the living adult of the realm, other than the ruler, with the highest administration + influence.
- The card is `AdvisorCard` (`packages/ui/src/Advisor.tsx`). Settings → "Advisor's hints" switches it off (on by default). It is hidden in the tutorial game, which keeps its checklist.

**Pacing.**
- `tools/lib/pacing.ts` (`PacingTracker`) measures three things in the long run: quiet realm-turns per 100 turns, the longest quiet stretch, collapses (a peak of 8+ towns halved within 50 turns), and the largest realm's share of towns in 1350.
- "Quiet" means no notable event touched the realm. A realm event the computer answers itself (`StoryResolved`, not by default) counts, as it would be a choice for a player.
- Ten recurring realm events (`once: false`, every culture group, 1000–1500) keep the later centuries eventful; before, every realm event ended by 1200. Recurring events are not added to `story.fired`, so saves do not grow.
- Event pictures may say `ownSetting: true`. `pictureFor` (`workerDiplomacy.ts`) then draws them in the setting of the player's culture or culture group.

**Fix.** A realm in debt could not take a crisis's free choice, so `aiChoice` found no choice and the turn stopped. Free choices are now always open (`affordable`).

**Policy check.** `npx tsx tools/policy-check.ts --seeds 3 --turns 50 [--spend 50] [--faction byzantium]` plays the same game twice: once with the realm on each policy, once run by the computer. It compares the realm's towns held in both games.

## 41. Phase 16a implementation notes (3 December 2026): safe and installable
No game rule changed: `packages/sim`, `packages/ai` and `/data` are untouched, the golden hash is unchanged and the save format is still 16.

**Rolling autosaves** (`packages/app/src/saves.ts`).
- `AUTOSAVE_SLOTS` = `autosave`, `autosave-2` … `autosave-5`; the newest is `autosave`, the names of the others say nothing about their age since speed pass 5 (§51). `putAutosave` moves the former newest to the place of the oldest in one IndexedDB transaction, then reads the newest back and compares it byte for byte. A failure flashes "status.autosaveFailed".
- A save is labelled from the state actually saved: `worker.save` returns its own turn, year and season. The autosave runs a moment after the turn (`AUTOSAVE_DELAY_MS`), so a quick second End turn could otherwise label a turn-6 save "turn 5" (found in WebKit).
- `worker.verifySave(bytes)` checks a save without loading it (unpack, fingerprint, migration). When a load fails, `RecoverDialog` names the reason and offers the newest autosave that verifies (`findGoodAutosave`).

**Offline and install.**
- `packages/app/public/manifest.webmanifest` and icons (`tools/make-icons.ts` draws the PNGs from `icons/icon.svg`).
- `packages/app/sw/sw.js` is hand-written. The vite plugin `serviceWorker()` in `vite.config.ts` fills in `__VERSION__` and `__SHELL__` (every built file except art, sound and text files; the sound list `audio/*.json` is included).
  - The page: the stored `index.html` of this version at once, whatever the network does (28 December 2026; before, it waited for the newest version). Never overwritten by a newer page.
  - An update takes unchanged files (hash in the name) from what is stored and downloads only the rest.
  - Everything else: the stored copy first (`ignoreSearch`, `ignoreVary`); files with a hash in their name are never fetched again; others refresh in the background; music range requests pass through.
  - Offline and never stored: `Response.error()`, never an empty answer.
  - A new version is stored in the background and waits; `UpdateBanner` offers "Reload to update", which posts `skipWaiting`. The next start uses it by itself (`useStoredUpdate`), unless the game is open in another tab. Test: `tests/e2e/update.spec.ts` (from one version to another whose files have other names).
  - *A version is stored only with its own page* (`isOwnPage`, 30 December 2026): every file of the game's own `assets/` folder that `index.html` names must be in the list. Otherwise the install fails, the version before stays, and the next opening of the page tries again. (The website's delivery network keeps each file for some minutes by itself and could hand out the older page beside the newer `sw.js`; once stored, that mixture opened as an empty page for good.) The page is stored last, so a store that has it is whole. The build stops when its own page would be refused, for then no player would ever get another version.
  - *An update that finds no room* is taken away again file by file, because the autosaves need that room. (Deleted as a whole, a store went on counting for more than 12 s in Chromium.) One that a bad line cut off keeps what it has, and one whose store was cleared away meanwhile, by a version that took over, does not count as stored.
- `packages/app/src/pwa.ts`: `registerPwa()` keeps the browser's install offer (Install button on the title screen). A first visit stores the game when the map stands (`startServiceWorker`), or 4 s after the start has failed (`startServiceWorkerSoon`), so that its many files do not compete with the first start. A later visit looks for a newer version 4 s after the page's load event or when the map stands, whichever comes first.

**Error reports** (`packages/app/src/errorReport.ts`).
- `catchErrors(worker)` listens for page errors, unhandled promise rejections and errors in the game worker.
- Settings → "Offer to report problems" (`offerReports`, off by default). When it is on, an error shows `ErrorNotice`. Settings → "Report a problem" always works.
- `buildReport` writes the message, a shortened stack (`cleanStack` keeps file names only), version, browser, graphics, scenario, seed, pacing, turn, realm id and state fingerprint. It never includes save names, paths or addresses.
- `issueUrl` opens a prefilled GitHub issue (body capped at 7,500 characters). "Download this save" attaches the game.

**Measuring tools.**
- `npm run measure-startup [-- --engine firefox|webkit] [--slow-net] [--runs N]`: 5 cold and 5 warm starts. Warm starts wait until the offline store is active. It reports when the loading picture and the title were first drawn (watched in the page) and when the page answers again.
- `npm run measure-download`: what a new player downloads with the map at Low, Medium and High (Chromium, by kind), plus the offline store.
- `npm run measure-pan -- --engine firefox|webkit --tier high|medium|low`. The test-only 60 fps cap (`?maxfps=`) in `mapView3d.ts` keeps a steady schedule (`due`, `FRAME_CAP_SLACK_MS`). It used to drop frames that came a millisecond early, which read as about 45 fps on a 120 Hz screen.

**Other browsers.** `npm run e2e:browsers` (`ALL_BROWSERS=1`) runs the smoke, save, front-door and offline tests in Playwright's Firefox and WebKit. They also run in the long-run workflow (`browsers` job; alone with `gh workflow run nightly.yml --ref <branch> -f only=browsers`), not on every push. WebKit reports pictures and music that cannot load offline as page errors; the offline test allows exactly those two messages.

**Credits roll** (`packages/ui/src/CreditsRoll.tsx`).
- Credits on the title screen opens it. `rollSections()` in `credits.ts` groups the data credits by `group` (map, art, font, sound) and adds the software.
- It scrolls at 38 px/s. A wheel, key, touch or any outside scroll pauses it for 4 s; with reduced motion it does not move by itself.
- "All licences" opens `CreditsWindow`, which returns to the roll (`creditsBack`).
- The test checks that every credit appears exactly once.

## 42. Phase 16b implementation notes (3 December 2026): ready for players
No game rule changed: `packages/sim` and `packages/ai` are untouched, the golden hash is unchanged and the save format is still 16. The only data added is `data/presentation/achievements.json`.

**Achievements.**
- 35 entries in `data/presentation/achievements.json`, checked by `AchievementsFileSchema` (`packages/sim/src/data/schemas.ts`); `validate-data` also checks duplicate ids and named settlements.
- Checked in the worker after each turn (`packages/app/src/achievements.ts`): `achievementFacts` reads the realm's state, `metAchievements` tests every condition against the facts and the turn's events, for every human realm. Determinism is unaffected: nothing is written back to the game.
- Size, population and treasury goals measure growth beyond the realm's start (`startTowns`, a town grown past the mark, treasury relative to income), so a large realm earns nothing on turn 1.
- Earned achievements live in this browser (`localStorage` `anno-mundi.achievements`), with realm, year and difficulty. `AchievementNotice` (top right) and `AchievementsWindow` (title screen, Settings, the notice).

**Hall of Chronicles.**
- IndexedDB `anno-mundi` version 2 adds the store `hall` (key `id` = `${scenario}-${seed}-${realm}`). Version 1 databases upgrade in place; a browser test opens a version 1 database first.
- `hall.ts`: `hallEntry` keeps the exported Chronicle page, a 360×180 JPEG of the realm's part of the world (the minimap cropped by `hallView`, with the realm's towns) and its numbers; `hallOutcome` names the ending.
- A game enters by itself when its outcome arrives, for every human realm; "Place in the Hall" in the Chronicle adds or updates any game. `HallWindow` reads (new tab), downloads and removes (two steps).
- The worker now plays the scenario named in the address: `main.tsx` passes it as the worker's `name`, and `staticData` falls back to `globalThis.name`. Before, the worker always played `world_1000`, so browser tests that asked for `regional_slice` were playing the whole world.

**Sound tests.**
- `packages/app/src/sounds.test.ts`: every `data-sound` value and every `audio.play('…')` in the interface is a member of `SOUND_EVENTS` (an unknown name would fall back to the click unnoticed).
- `tests/e2e/sound.spec.ts`: every recording is decoded in the browser and measured; after matching each reaches its target level or its loudest sample reaches full scale, and none goes past it (`test-results/loudness.json` keeps the table). A second test sets the main volume to 0 and reads `outputPeak`, the loudest sample leaving the game in the last ~46 ms (an `AnalyserNode` after the master gain, `__annoAudio.debug()`).
- Loudness matching (`normaliseGain(rms, kind, peak)`): towards `TARGET_RMS`, never past `PEAK_CEILING` (1), at most `MAX_LIFT` (20). `measureLevels` reads RMS from every 16th value of the first channel and the peak of every channel.

**Screenshot tests.**
- `tests/e2e/screens.visual.spec.ts`, project `visual` in `playwright.config.ts`, only with `VISUAL=1`. 1280×800, reduced motion, CSS animations off, the caret hidden; the approved pictures live in `tests/visual/` (`VISUAL_DIR` overrides it for trial runs). Every page opens with `?maxfps=1`.
- Windows and screens (22) are compared with approved pictures (`maxDiffPixelRatio` 0.001), the map hidden behind them (`tests/e2e/visual-panels.css`). `tests/e2e/visual-common.css` hides what fades on a timer (`status`, `achievement-notice`) and the title footer with the build's version code.
- Map views (7 since January 2027: Low, Medium and High at Constantinople and Venice, and the political map at Low) are written to `test-results/map-views/` (uploaded as the `map-views` artifact) and checked to draw: the PNG must be over twice the size of the same screen with the map hidden. They are not compared: software drawing on GitHub's machine places clouds, water and smoke differently in every run (simplification log in `PROGRESS.md`).
- `.github/workflows/visual.yml`: nightly and by hand it compares; started by hand with `refresh` it takes new pictures on GitHub's Linux machine and commits them to the branch. Pictures are only approved from that machine (fonts and software drawing differ on a Mac).

**Playtest kit** (`docs/playtest/`): README, recruiting note, observation script, note sheet, player's form, findings template.

## 43. Multiplayer implementation notes (19 December 2026)
- **Lockstep, host-sequenced.** Each laptop's worker holds the whole game. `HostSession` (`packages/app/src/net/session.ts`) applies every order (its own and the guests') through one queue and broadcasts each accepted one as `seq`; guests apply the sequence in order (`GuestSession`). The `resolve` message is sent from the same queue, so every order applied before it reaches the guests first. All laptops then run `worker.resolveOnline(away)`.
- **Ownership.** `worker.command(cmd, playerId)` refuses orders that are not for the player's realm (`ownershipProblem` in `packages/sim/src/seats.ts`) before applying them; `newGame` refuses two players on one realm (`seatsProblem`).
- **Clock.** The host's main thread keeps the deadline (`Clock`); nothing in sim or ai reads time. The limit is stored in `meta.session.turnLimitSec` so a saved game keeps it. Timer expiry ends every unfinished turn. On one computer, App keeps a per-player countdown that starts after the hand-over screen.
- **Absent players.** A seat with no connection counts as done; its realm goes in `away`, and `playTurn` lets the computer lead it for that turn only (the seat stays the player's).
- **Checks and repair.** After the start and every resolve each guest sends `worker.sharedHash()` (fingerprint without `activePlayer`, which differs per laptop); a mismatch, a refused `seq`, or a rejoin makes the host send `worker.snapshot()` (turn-start save + orders so far, gzipped, base64 in 500 000-character parts), restored by `worker.restore`.
- **Relay.** `packages/relay/src/room.ts` (admit, route, arrival/departure notices; at most 7 guests; ~1 MB messages; host key for reconnecting). `cloudflare.ts`: one Durable Object per game code, WebSocket hibernation, origin allow-list (`ALLOWED_ORIGINS` in `wrangler.toml`), only the host key stored, deleted when the room empties. `local.ts`: the same rooms on `node:http` with a hand-written RFC 6455 frame reader.
- **Versions.** A guest whose game version differs from the host's is refused (determinism needs identical builds).
- **Privacy.** The relay sees game messages and the typed display names; no other personal data is sent. Seat tokens and the last name typed live in `localStorage`.

## 44. Phase 18a implementation notes (26 December 2026): land, water, light
Display only, in `packages/render3d`, `packages/render` types and the app's map loading. `sim`, `ai`, `/data` and the save format are untouched.

- **One land surface** (`landform.ts`). `landHeight(l, x, z)` is used by the ground mesh, by picking and to stand objects on. It joins the real elevation, the drawn shoreline, the mountain detail (scaled per tile by `amp`), river valleys and level ground under towns.
- **Shoreline** (`tools/bake-coast.ts`, `shore.ts`). `coast.bin.gz` holds 4 samples per tile edge, from ETOPO, held so that the middle of every tile is on its own side (tested). Ground and water decide land or sea per pixel from the same texture (`uCoast`: R shore, G river nearness).
- **Finer shoreline and coasts** (January 2027, `shoreData.ts`, `tools/lib/coastKinds.ts`). `shore.bin.gz` holds the same line at 12 samples per tile edge, only in blocks of 2 × 2 tiles with a shore, as the distance from it (±0.7 tile), and for every 2 × 2 tiles eight numbers about the coast (rock, sand, mud, colour of the strand, openness to the waves, reef, silt, ice-cut) and the colour of the sea at the shore, over the shelf and in the deep. Display only; tile middles keep their side and water tiles side by side stay joined (tested). On the graphics chip it lies under the coarse line in the same texture (`uCoast`), so the ground shader needs no further slot. Coasts are classed by the rule in `docs/LANDSCAPE_ART_GUIDE.md` §6 from elevation, climate and latitude: general knowledge, `estimated`. A bake takes five to fifteen minutes; `COAST_CACHE=<file>` keeps the unpacked elevation between runs.
- **Rivers** (`riverNetwork.ts`, `riverColour.ts`). Width grows with the water gathered upstream; the last stretches of the Amazon and the Congo, which the tiles lack, are added for drawing only (`LAST_MILES`).
- **Mountains** (`tools/bake-mountains.ts`). A 512² tile carved by a stream-power erosion model, repeated every 14.4 tiles so it meets itself at 180°, and laid down bent by slow waves (`BEND`) so no pattern shows. The shader and `mountAt` must bend alike.
- **Rivers** (`riverNetwork.ts`, `rivers.ts`). River edges are joined upstream from their mouths into streams; width grows with the edges gathered; points are kept outside town walls. When a river moves (`refreshRivers`), valleys and chunks are rebuilt.
- **Beside towns** (`standing.ts`). `besideTown` and `clearOfWalls` choose where armies and fleets are drawn. Their tile is unchanged.
- **Trees.** Tree variants are grown leaf by leaf in `tools/treebake/bake.ts` (`grow()`), placed by climate, height, river, shore and town in `forests.ts`; each has its own tint and ruffled outline in the shader.
- **Light** (`post.ts`). Ambient occlusion from the depth texture at half size with a depth-aware blur, faded out with distance; not on Low. Shadow maps move in whole pixels.
- **Texture units.** The ground shader is close to WebGL's guaranteed 16 textures: mountain height is in the relief texture's alpha and river nearness in the coast texture. Reuse a channel before adding a texture.
- **Town models** are built nearest first, at least two a frame and more while under 5 ms.
- **Pictures:** `npm run landscape-shots -- --bare --only p18_…` and `npx tsx tools/picture-pairs.ts <before> <after> <out>`.

## 45. Phase 18b implementation notes (26 December 2026): religious life
- **Where:** rules in `packages/sim/src/religion/faith.ts` (state `faithState.ts`, numbers `faithRules.ts` from `faith.*` in `balance.json`); computer rulers in `packages/ai/src/faithAi.ts`; views in `packages/app/src/workerFaith.ts`; window in `packages/ui/src/Religion.tsx`; data in `data/authorities` and `data/faith`.
- **One measure:** `FactionState.standing` (−100 to 100) for every realm: with the head of its faith (`leaderOf`), or with its institutions. `standingParts` serves both the rules and the screen, so the reasons shown always add up. Use `changeStanding(s, f, n, cause)`; the last eight causes are kept.
- **Offices:** `authorityOf` is the office that may call a holy war; `leaderOf` is the one a realm looks to. An office with a `holder` realm mirrors that realm's ruler.
- **One command:** `FaithAction` with an `action`. Uncertain results use `deriveRng` with a salt of realm, action, target and turn, so order of play between online players does not matter.
- **Cached on towns and realms:** `pilgrimCoin` (each New Year), `holyOrderBp` and `faithOrderBp` (each turn, `refreshFaith`), so income and order stay cheap to read.
- **Order in a turn:** yearly standing → `yearlyFaith` (leaders, censures, figures, repairs, pilgrims) → `turnlyFaith` (returns, cached order) → holy wars → technology bonus.

## 46. Phase 18d implementation notes (26 December 2026): holy wars, movements, schism, policy
- **Where:** `packages/sim/src/religion/holyWar.ts` (holy wars), `rulings.ts` (movements, schism, claimants, policy, conversion), `realmReligion.ts`; computer rulers in `packages/ai/src/rulingsAi.ts`; views and cards in `packages/app/src/workerRulings.ts` and `faithCards.ts`; window part in `packages/ui/src/Rulings.tsx`; data in `data/faith/{calls,movements,claimants}.json`.
- **The crown's faith can change.** Never read `world.factions[f].religion` in rules or views: use `religionOf(world, state, f)`.
- **One command:** `FaithRuling` with a `ruling` (answerCall, petition, defend, spoils, movement, schism, recognise, council, policy, convert), a `target` and sometimes a `choice` and an `other`. Uncertain results use `deriveRng` with a salt, as in 18b. `JoinSanctionedWar`, `LeaveSanctionedWar` and `DeclareSanctionedWar` stay for marching, turning back and rulers who call a war themselves.
- **A holy war** (`SanctionedWar`) keeps its reason, answers, score per realm, defences, the turn a host arrives, and `spoils` while the victor decides. Deeds are counted from the turn's own events (`countDeeds`). It ends by its goal falling, by agreement, or by time.
- **History's calls** replace the scripted crusade crisis of Phase 15a. A call fires only when its goal is not held by the caller's faith; `certain` ones fire by the last year of their window. A host realm (`first_crusade`) comes only with a call, never by its date alone.
- **The window is one shape:** sections → matters → choices, each with its cost, reason and hint from the rules. Cards reuse the same choices, so a card can never offer what the window would refuse.
- **Order, tax, learning and pull** from movements and policies are cached with 18b's holy order (`refreshFaith`).
- **Achievements and Chronicle** read the events only; `EventLabels.faiths` carries each human realm's present faith to the text layer.
- **Save format 25**, migration `MIGRATIONS[24]`, fixture `tests/fixtures/save_v24.json` (made with the 18b code).
- `?seed=` in the address fixes a new game's seed (for tests of online games).

## 47. Phase 18c implementation notes (26 December 2026): towns, landmarks, life

- Display only: `packages/render3d`. `townPlan.ts` lays out a town from its id, culture, size, land and roads (the same town always gives the same plan); `townBuild.ts` draws it with the pen of `pen.ts`; `settlements.ts` joins the pieces.
- `landmarks.ts` holds the famous buildings as kits, each with the year it appears (`landmarkStage`). When a stage changes, the map drops that town's model and builds it again.
- Town materials share the ground's season, snow and fog values (`linkTownSeasons`), so roofs and fields follow the land.
- `wayfarers.ts` moves pilgrims and carts along the drawn roads from the clock alone; nothing is simulated.
- A town's shapes are freed from the page's memory once the graphics chip has them; `MODELS_KEPT` limits how many towns stay built.

## 48. Phase 18e implementation notes (26 December 2026): armies, ships, effects, windows

- `soldiers.ts` builds figures from limbs; `DRESS` gives each culture group its clothes. Finished figures are stored by kind, dress, colour and variant and copied into armies. The `gait` attribute tells the shader how each point swings; `marching.ts` switches an army between the standing and walking materials.
- `armies.ts`: `ranks` places the troops, `lazyArmy` waits until the camera comes near, and the map builds at least one army a picture and more only for 3 ms. `dropArmy` frees the shapes of an army that leaves the map.
- **New soldiers (2 January 2027, branch `soldiers`; job: `docs/SOLDIERS_PROMPT.md`, rules of dress: `docs/SOLDIERS_ART_GUIDE.md`).** Armies, agents and the crews of siege camps no longer use the figures of `soldiers.ts`; only the crews of ships still do (agents and camps borrow its `limb` and `ball` for small things):
  - `packages/render/src/unitLook.ts` tells from a unit's tags and armour its rank, armour worn and weapon; the worker puts them in `ArmyMarker.looks` (beside `kinds`) and the year of the last change of dress in `ArmyMarker.year`, both for armies in sight only.
  - `sculpt.ts` models in centimetres (four levels of detail: to camera distance 11, 26, 68 and beyond); `skeleton.ts` holds bones and movements, worked out once into a small texture; `bodies.ts` makes people and mounts; `dress.ts` joins the tables `dressWest.ts` and `dressEast.ts`, whose names of gear are made in `gear.ts`, `gearWest.ts` and `gearEast.ts`.
  - `crowd.ts` draws all soldiers who share a look, of whatever army, in one call. A shape is made when somebody in sight needs it, 3 ms of them a picture (the next level of detail stands in). An army's group holds only its flag, pole and signs; its people are `userData.men`, how they go `userData.going` (set by `marching.ts`: turns of the gait follow the distance walked, so feet do not slide).
  - **Cost close by:** a fine figure carries the plainest one (detail 3) behind it in the same shape, and only that one throws the shadow (`withShade`, by `drawRange` in `onBeforeShadow`). With more than 130 people in the picture (`THRONG`) each level of detail ends at 40 per cent of its distance, until fewer than 100 are left. People are sorted among the transparent things but not blended (`NoBlending`), so the chip can leave out what is hidden.
  - Draw order: people (`PEOPLE_ORDER`), poles and tents are drawn among the transparent things, after roads and borders, which lie nearer to the eye than the ground. They need `forceSinglePass`, or three.js draws them twice. Flags lean up the screen (`uMast`), clear above their army, and from distance 9 to 20 the plates come before all flags (`uOver` in `standards.ts`), so that no flag hides a number.
  - **Clicks on signs** (`pick` in `mapView3d.ts`, `signAt` in `standards.ts`, `tests/e2e/flags.spec.ts`): a left click goes to a town's name first, then to a flag or plate (`ArmyField.flagAt`; plates before flags, then whichever is nearest to the eye), then to the nearest body, then to the land. A town's own houses, and an agent, win over a flag that hangs in front of them, and over a plate near their middle. A right click (an order) never sees signs: it goes to the land behind. `debugSigns()` says where all signs are on the screen.
  - **Peoples without iron, horses or siege engines** (Mesoamerica, the Andes, the Americas and Oceania): no name of a weapon in `dressEast.ts` leads to steel for them, and their siege camps (`NO_ENGINES` in `siegeCamp.ts`, by `Marker.siegeGroup`) show mantlets and ladders only. A test in `figures.test.ts` watches this. An army without a realm (`independent`) is dressed by the culture of its first unit.
  - **Natural dyes:** the colour slot `dyes` of `sculpt.ts` gives each man madder, undyed wool, walnut or dull indigo by lot, and wool where that would be too near the owner's colour.
  - Shaders made ready beforehand need a stand-in shape with the same attributes as the real one (`STAND_IN` has normals): otherwise the browser makes them again at the first army. Without a graphics chip they are made once the map shows.
  - **The army as a whole:** `armyField.ts` draws all armies of a picture: their size at this zoom, room for neighbours (each down to half its size, never less), people who sink away between distance 84 and 150, and only those in the picture. `formations.ts` chooses who is shown (every kind the army has, never more beasts or engines than it has) and where they stand, in six ways by culture group. `standards.ts` draws all poles, all flags (emblems on one shared sheet, turned and leaned towards the viewer, light that does not change with that) and all plates in three calls. Plate light: ready; dark with an hourglass: no moves left; crown: led by the ruling family; pennant over the flag: holy war. `underfoot.ts` has the shade at the feet and the ring round whoever is chosen. Within `COMPANY_DIST` trees give way where an army stands (`clearWoods` in mapView3d.ts).
- `ships.ts`: hulls are lofted from ribs, sails from a grid. Harbours, trade routes and fleets use the same ships.
- `siegeCamp.ts`: `siegeStage` turns the per cent of siege works into five stages (`WORKS_AT`).
- `weatherFx.ts`: `Precipitation` keeps 2,600 drops in a box round the camera and shows them only where `weatherAt` (the ground's own weather) says there is a front. `squall` is the weather over one army or fleet, from `FleetStorm` and `WeatherLoss` events through `struckBy`.
- `ArmyMarker.holy` names the faith of a holy war the owner has joined (public knowledge); `SettlementMarker.siegeWorks` the besiegers' progress. Both are display only.
- `Pen.fill` in the portraits and event pictures lays a gradient per colour; skin uses the gentler `soft` mode.

## 49. Phase 19 implementation notes (28 December 2026): wonders

- **Data:** `data/monuments/<region>.json` (150, one per town, Zod-checked), numbers under `monuments.*` in `data/balance.json`.
- **Rules:** `packages/sim/src/monuments/`. A town's `monument` record holds `stage` (0–3), the works under way (`works`: the stage or a repair and the turns left) and `damaged`. The one order is `WorkOnMonument` (`build` for the next stage, `repair`, or `undo` in the same turn), checked by `monumentProblem`. A player pauses by not starting the next stage; siege and unrest halt a stage. Works run beside the building queue.
- **Effects** are worked out for the whole world into `wonderBonus` on each town (`wonderBonus` in `monuments.ts`), with reach and stacking caps, and read through the ordinary `effect()`; nothing else needs to know about wonders. The cache is rebuilt after loading.
- **Realm landmarks** that are the same building as a monument (`replaces`) are in `world.retiredLandmarks`: they stay where built, are no longer offered, and what was paid is credited once.
- **Computer realms:** `packages/ai/src/monumentAi.ts`; numbers `monuments.ai.*`. It plans within the same work limit as the rest of the economy.
- **Save format 30**, migration `MIGRATIONS[29]`, fixture `tests/fixtures/save_v29.json` (made with the version before).
- **Worker to windows:** `packages/app/src/workerMonuments.ts` gives the town card and the Wonders window; it keeps unknown towns out and says "unknown" for the state of towns out of sight.
- **Visits at the start of a turn** (owner, 29 December 2026: "make it easier to stay on top of the wonders and build them at a steady rate"). `resolveTurn` in the worker compares the game as the last turn began with the game now (`wonderNews` in `workerMonuments.ts`): a step, a repair or a whole wonder finished; a next step that can be ordered now and could not then (`ready`); and those that could have been ordered before (`waiting`). `pickWonders` (`cinematics.ts`) chooses up to three for the camera, what was finished first; the same step not again within ten turns. When there is nothing newer it takes one waiting wonder: one that a ruler of this game has begun, or, at most once in five turns, one that nobody has begun (in a young game half a dozen of those can be paid for at once, so the same one comes again only after forty turns). `App.tsx` plays them as further stops (`CineStop`), after the turn's great moment and once its alarms (war, attacks, fallen realms) have been read (a finished wonder's full-screen card comes last); the words come from `wonderCaption` (`packages/ui/src/monuments/moment.ts`) for the treasury of that moment, and its button sends the ordinary `WorkOnMonument`. A visit counts as made when the camera sets out (`noteShown`), so one that is dropped comes another time: because the player went to look at a war instead, gave the order elsewhere, or can no longer pay for it. A stop with an order to give waits for the answer (the others end by themselves), and every stop waits behind an open window. A stop hears no clicks in its first 0.4 s: they were meant for what was there before. The end of a turn drops what was not shown, so that on a shared computer nothing stays for the next player. The turn report has a line for every step that can be ordered since this turn. Nothing of this is in the state or in saves.
- **Cards:** `packages/ui/src/monuments/`. `art<Region>.ts` holds the pictures, loaded one region at a time by `load.ts`; `card.ts` adds the frame, scaffolding, weathering and damage.
- **Models:** `packages/render3d/src/monuments/`. `models<Region>.ts` holds one builder per monument, made of the parts in `kit.ts` (each part belongs to a stage); `settlements.ts` sets it in the town at 1.25 times its size, and its smallest pieces are left undrawn from afar (`MONUMENT_FINE`).
- **Contact sheets:** `npx tsx tools/monument-sheet.ts` (cards), `npx tsx tools/monument-models.ts` (models); `npx tsx tools/monument-run.ts --seed 1` plays 500 years and counts wonders.
- **A place on the map:** `settlements.ts` gives the monument the first choice of ground: outside the walls the most level of up to 13 places, and if a small town or island has no room, a smaller size. `tools/monumentPlaces.test.ts` checks all 150 on the real map.
- **Pictures for the other cards:** `packages/ui/src/simpleArt/` (owner, 28 December 2026: simple drawings, no two alike; it replaced the detailed pictures of W13). `buildings.ts` gathers one picture for each level of every building (`BuildingIcon` with `level`): `chains.ts` (ordinary buildings and 8 faiths), `faiths.ts` (the other faiths and the great foundations) and `regions.ts` (landmarks and regional buildings; `over()` sets a building's sign above a hall of its region). A building added later shows its glyph from `icons/glyphs.ts` until it is drawn, and the test asks for the drawing. `soldiers.ts` puts together each soldier's picture from `soldierParts.ts`, `heads.ts` and `mounts.ts` after the short descriptions in `looks/`, and gives everyone the simplest design nobody else has. `UnitIcon` shows them. Holes and edges use `--icon-ground` (the colour behind the drawing). Sheet and look-alike check: `npx tsx tools/simple-sheet.ts <folder>`. Event scenes: `illustrations/scenes*.ts`; traits: `icons/traitGlyphs.ts`.
- **Download size:** the page's own copy of `regions.json` leaves out the neighbour lists, which only the worker needs (`pageWithoutLanes` in `packages/app/vite.config.ts`, about 170 KB).

## 50. Speed pass 4 (29 December 2026): the coming turn is prepared, work comes in bites

As in §28, results are the same as before after every turn; only when and how they are worked out has changed. `npx tsx tools/turn-check.ts --against <hashes.json>` plays a game (`--seed`, `--region`, `--maps`, or `--save` for a long campaign) and compares the fingerprint after every turn. The fingerprints of 29 December 2026 are in `docs/speed4/hashes/`, and those of three games with starting maps in `docs/speed5/hashes/`; make new ones when a rule changes.

- **Work in steps (`util/steps.ts`).** Long pieces of work are generators (`Steps<T>`): `yield` marks a place where they may pause. `runSteps` runs one to its end at once; that is what `resolveTurn`, `playTurn`, `yearlyLife`, `planMilitary` and the others still do for everybody who calls them. A pause must fall where no half-made record can be seen by others: **a turn never changes the state it began from** (tested with a deep-frozen state), so questions of the page can be answered from that state between two steps.
- **The coming turn is prepared (`worker.ts`, `background.ts`).** A third of a second after an order (0.4 s after a turn, 2.5 s after opening, at least 2.5 s online) the worker begins the computer realms' turn with the orders given so far, in bites of 8 ms between the page's questions. End turn takes the finished result, or finishes what is left. Every change of the game (`changed()`) throws the prepared turn away, so it can never be out of date. It is prepared only when the next End turn really ends the round (the last hot-seat player), and not for the world behind the title screen.
  - *New code that changes the game in the worker must call `changed()`.*
  - Every attempt starts from its own copy of the register of towns, because some lookups kept by that record also hung on other parts of the state (`diplomacy/reach.ts` on what a realm knows; since speed pass 5 it watches that itself, so the copy is a second safeguard). `worker.test.ts` plays turns with many kinds of orders between attempts that are thrown away.
  - The bites follow each other by a message (`byMessage`), not by a timer. Browsers hold back timers that follow each other by 4 ms, and macOS puts such a stop-and-go worker on a slow core: a turn that then had to be worked out at once took 1.0 s instead of 0.4.
  - A piece longer than about 16 ms delays the answer to a click: add a `yield` (`npx tsx tools/turn-check.ts --pieces` lists the longest).
- **Saves** are taken down at once (states are never edited, so this costs nothing) and fingerprinted and packed in the background, before the coming turn. A save that still waits when the next turn is ended is finished first, so quick turns never pile up unsaved, and the page stores one autosave after another.
- **Marches without hope (`military/pockets.ts`).** Four of five squares searched for routes belonged to searches that found none: towns in a pocket closed by others' borders. Such a pocket is now walked once from the goal's side and remembered for the state; later searches into it answer at once. Verify mode searches as well and must agree.
- **Records with a few changes (`withPeople`, `keysWith`).** Changing some people makes one copy with the changes, and the sorted ids and lookups are carried over. Never copy the register of people in a loop: late in a game it holds 17,000 entries, most of them dead. The New Year goes through `yearBook(life)`: the living and their children, looked up once.
- **The page and its map.** The worker's answers are compared, and the map is told only what is new (roads, trade, markers, fog, armies). After an order the open window is asked for first, the adviser last. Rivers are carved once at opening.
- **The 3D map.** All building in one picture shares one time limit (`timeToBuild`). Things that stand still keep their matrices (`still`, `moveTo`), and the second copy of the world is skipped when it is out of view (`wholeWorldBall`). A changed town keeps its old model until the new one is made; borders are traced a little in each picture. Trade lines (`trade.ts`) are one shape for each part of the world, made a few in each picture; the graphics chip makes them thicker as the camera pulls back, so zooming builds nothing. Their form is exactly that of three.js's tubes (a test compares them). With automatic graphics `sharpness.ts` sets how sharply the map is drawn: it no longer rests where the graphics chip leaves out a picture now and then (129 late pictures in a minute of moving → 27 on an M4 at turn 150, with 1.38 instead of 1.50 image points per screen point), and tries what was too sharp less and less often. What leaves the map goes through `takeOff`, which gives its shapes back (shared shapes must not go through it).
- **The 2D map** draws only when something has changed, and once a second for its flames and flags.
- **Opening.** `earlyFiles` in `vite.config.ts` puts a short script in the page that names the map's files at once, so they arrive beside the page's own script; the browser's `DecompressionStream` unpacks them (fflate where there is none). The names and the kind of request must stay those of the real requests, or files would be fetched twice.
- **Sound.** Decoded recordings are kept up to 96 MB, the last heard first.
- **Measuring in the browser:** `npx tsx tools/speed4-waits.ts --part endturn --save <file> [--dist <folder>]` times what a player waits for (see the head of the file); with `--trace` it splits the wait. Compare two builds in turns, never at the same time.

## 51. Speed pass 5 (29 December 2026): the numbered list built

The 27 numbers of `docs/SPEED_SEARCH_4.md` that the owner chose. As in §28 and §50, games play out as before.

- **The page draws only the parts that changed (`packages/ui/src/steady.ts`, `quiet.ts`).** `App` holds about a hundred pieces of state, and each change of one of them used to draw the whole page again. The parts that stay on the page while others change are taken from `quiet.ts`, where `steady(Part)` wraps them:
  - A handler (`onPick`, `onClose`, …) is replaced by a stand-in that stays the same for good and calls the handler of the latest drawing. So a handler made anew does not draw the part again, and a click never acts on old values. *Handlers must be named `on…`; any other function counts as something shown and draws the part when it is another one.*
  - *What a part shows must reach it through its props.* What parts read behind their props' back (the year and the rulers behind coats of arms, the player's keys) hangs on `DrawnFrom`: when `App` hands down a new value there, every part is drawn again.
  - A value that changes with every move of the pointer (the land under it) is a `watched` value: only the label that shows it is drawn. The clocks of a game with a time limit count in `ClockBar` by themselves.
  - Answers of the worker that say the same as the ones already shown are dropped (`ifNew`, `sameData`).
  - `tests/e2e/redraws.spec.ts` counts the parts drawn while the pointer crosses the map (at most 2).
- **Saves** (numbers 3, 7, 14 and 22; the format stays number 30, and an older version still opens a new save).
  - *The fingerprint (`hash.ts`)* gives the same answer for two fifths less work: records that are alike share one order of their field names. Nothing is remembered between two fingerprints.
  - *What a save holds:* everyone's orders of the last twenty turns are gone; nothing ever read them. `recentLog` is always written as an empty list, and whatever an older save has there is dropped unread. It makes a late save about a third smaller.
  - *Packing (`packing.ts`, `packer.ts`, `browserPack.ts`):* the game's worker writes the text, a small worker of its own packs it with the browser's `CompressionStream` and unpacks it again before the file is given out. Wherever that does not work (no such packer, no worker within a worker, an error, ten seconds without an answer) the save is packed as before, and so are all that follow. While a player ends turn after turn it is packed in the game's worker, in bites: *each autosave is ready before the next turn is worked out* (`finishNow`).
  - *Continue:* while the title is shown the page unpacks the newest autosave and the worker reads it in bites (`prepare`, `saveText.ts`, `readSaveSteps`). `load` uses it only for the very same bytes; whatever else begins a game forgets it, *and a new way into a game must do so too* (`behindTitle = false`, `forgetPrepared` in `worker.ts`), or a late game stays in memory beside the one that is played. `readSave` runs the same steps to the end: there is one way of reading a save. *A rule about a whole save (a Zod check on the outer object or on a whole list) makes the save be checked in one go.*
  - *Five autosaves (`saves.ts`):* the newest is always `autosave`; the one that was the newest takes the place of the oldest of the other four, so one save is moved instead of five. *The names of the other four say nothing about their age: go by `savedAt`* (`autosaves()`, `slotLabel`). *A row of a list stands for the save it showed, not for its place:* another autosave, another tab or an older version of the game may have moved it, so whoever clicked "Load" or "Delete" a moment later used to get another save. The page hands over the row itself (`getListed`, `deleteListed`); a save that is gone is neither replaced by another nor deleted in another's stead. *A save whose file the browser has lost* ("Failed to read large IndexedDB value") hides no other save, its place is free for the next autosave (before, none was ever stored again), and loading it opens the recover window. An autosave that cannot be written, on a full disk for example, is told ("status.autosaveFailed"); before, it was only an error in the console.
  - *Lists of saves:* names, turns, dates and fingerprints are kept beside the store in `localStorage` (`anno-mundi.saves`), as a memory aid only. A row is taken out before its save is written and put back afterwards; when rows are missing, damaged, of another version or do not fit the store, the saves themselves are read. A save is always loaded from the store.
- **Small things** (numbers 8, 12 and 23, and parts of 10).
  - *Wonder pictures (`monuments/pictures.ts`)*: the last 40, at most 6 million letters, are kept by wonder, rank and state. An unfinished or damaged wonder is written once into its picture and referred to.
  - *Ruins (`ruinYears` in `prosperity.ts`)* age in steps, so a sacked town is built anew 7 times in ten years instead of 20.
  - *Roads (`roads.ts`)*: a new level paints only that road's part of the shape and sends only that part to the graphics chip. A new road or a moved river takes the long way. `work` says what it has done (`RoadNews`): the travellers' ways are made again only when a way has been found. *Roads that the newest list lacks (another game, another player at the same computer) are hidden; their ways stay known.*
  - *Sound (`packages/audio/src/engine.ts`)* rests a second and a half after nobody can hear it (hidden tab, "quiet in the background", volume 0): the browser's sound system is paused and nothing is fetched or written. When the browser refuses to start it again, the game asks ever more seldom, and at every click. Background sounds are fetched from 3% loudness (was 1%), and only when two looks in a row want them. While they are switched off the music still follows the land. The loudness of every recording is stored in `recordings.json` for 44,100 and 48,000 samples a second; *a new recording needs its figures there* (the browser test `sound.spec.ts` checks them).
- **The 2D map** (numbers 11 and 25; `packages/render/src/mapView.ts`).
  - Each of its eleven layers has a flag of its own (`redo('towns')`, …) and is laid out only when something of its own is new or the camera leaves the area laid out. *Whatever changes a value that a layer shows must name every layer that shows it.*
  - Realm and faith colours (`tint.ts`) are painted again only in the pieces that hold a changed region, at most four pictures long. `names.ts` chooses the names before anything on the map is touched. The sheet of sea monsters is made at the first unknown land.
  - *Graphics "Low"* (`graphics.ts`), and "Automatic" where the browser draws on the processor, mean one image point per screen point and no smoothing.
  - *The store of painted ground* (`pieces.ts`) lets go of what was used longest ago, but never of a piece on the screen nor of the newest. A window wider than about 2,130 points needs more pieces than are kept as a rule; the map used to stop there, in the versions before too.
  - *What a map is told* (`App`): its towns after every change of the game and of the settings that show on it (`setMarkers` only when something in them is new), and whatever is chosen once more when another map is opened (`mapReady`). The flat map asks the worker for the finished wonders only. Without WebGL, Pixi cannot draw the old chart over unknown land: plain parchment lies there instead. A flash begins when its colour is new, on both maps.
- **The start of the page** (numbers 5, 6 and 13).
  - *One data file:* the build runs every dataset through its Zod checker once, writes the result as one JSON file that page and worker both fetch (a second one, for the worker alone, holds neighbours and sea lanes), and stops if anything is wrong with it (`gameDataPlugin.ts`, `loadGameData.ts`). In development and in the tests `gameData.ts` checks the files of `/data` at the start, as before. The page's copy has `null` in place of the neighbours and sea lanes, so using them there fails at once.
  - *Small first scripts:* `entry.ts` (page) and `workerEntry.ts` (worker) run at once and fetch the data while the large script is on its way; the worker keeps what the page asks meanwhile.
  - *Smaller downloads:* fonts as WOFF2 (`npx tsx tools/pack-fonts.ts` after a font has changed; a test unpacks each and compares it), the mountains packed like the coast (`mountains.bin.gz`, the same content), and the 2D map as a script of its own (`@anno/render/map2d`). *Import from `@anno/render` only what does not need Pixi.*
  - *Updates:* when a newer version is stored and waits, the old page starts nothing until the reload comes (`pwa.ts`). It starts after all when another tab is open, or after two seconds (the question whether there is a newer version counts too). *When the newer version takes over later than that, the page reloads by itself only as long as no map is there; a game under way gets the banner instead.* "Reload now" in a tab reloads at once when another tab has switched already (`switchTo`). A tab that plays on with the older version can store its saves, but not load what it has not yet seen (the 3D map's script, a picture of a wonder).
- **The title before the map, and loading pictures** (numbers 20 and 21).
  - The title is painted first. Then the 3D map is built in steps with pauses between them (`packages/render/src/pause.ts`), in which the page paints and answers clicks. The pauses are messages, not timers, so a tab that nobody looks at goes on too. *All steps come before the map enters the page; from there on it is one piece.* *A map given up on the way gives back what it holds: whatever a step takes for longer (graphics chip, workers) goes into `undo` as well (`createMapView3D`).*
  - What is asked of the map before it exists goes to a stand-in (`mapStandIn.ts`). It keeps where to look and what is chosen; everything else is told to a new map again (App's effects hang on `mapReady`). *A setter that is told only once must be kept by the stand-in, or hang on `mapReady`.*
  - A loading picture stays for 0.4 s at least, and until `MapView.settled(true)` answers: the map has drawn a picture in which nothing is missing (towns, borders, roads, photographs), or 2.5 s have passed. Meanwhile the map draws at full pace and builds in bigger pieces (`settling.ts`). *The game behind the picture is there already, so keys are no orders while it stands* (`keyHandler` in `App.tsx`), its buttons cannot be reached (`inert`), and a turn clock begins when the picture goes.
  - *Every way into a game goes through `behindPicture`* (tutorial, a save from the list or a file, a game that its host begins): as long as the first map is not there it waits behind a picture as well. The one exception is `?notitle=1` (browser tests). The picture carries `data-modal`, which `focus.ts` treats like a window; it is not a dialog, so tests that look for one do not find it.
  - The opening by the address (`?tutorial`, `?resume`) and the title's flight are layout effects on purpose: the title's own world must be asked for before anything can be clicked, and the flight must not outlive the title. *The map is set up after them and reads the address too, so the address is tidied only when the game is there.* A game begun from the title opens where the chooser's flight ends (`REALM_PPT`), the tutorial a little nearer, so that the towns have their names.
- **Another game in the same visit** (30 December 2026).
  - *Every way in calls `forgetGame`* (`startGame`, `loadBytes`, `enterOnlineGame`), and nothing else does. What the page notes about one game and must not carry into the next belongs there: owners of towns, offers told, losses, chosen fleets, achievements for the end screen. `stopCinematics` is for a change of the screen: it takes the cards away and forgets nothing. The tutorial's card is the one exception: it goes on in a save of the tutorial (told by its seed).
  - *Whoever gives the game's worker another game waits for `leaveOnline()` first.* It closes the online session and answers when the session's queue is empty; from then on nothing of the online game reaches the worker or the page. Before, that game went on underneath and played the player's own campaign.
  - Behind the hand-over card no key works but the card's own, and the end screen waits for it.
- **The 3D map at rest** (numbers 4, 9, 19, 24 and 27).
  - *`rhythm.ts`* decides at every refresh of the screen whether a picture is drawn. A second after the last touch there are 30 a second, 15 behind the half-dark veil of a window, and none under the hand-over card. Every call of a view method wakes the map, but for the questions listed at `wakeOnCalls`. *What still has to be built, or moves the whole view by itself, must be named in `frame` (`working`, `moving`). Whatever moves takes its place from the clock, never from the count of pictures.*
  - *Shadows* are drawn again when something has changed, otherwise in every second or third picture.
  - *`sharpness.ts`* asks the screen for its own pace before it blames the graphics chip: a few pictures are left out and the refreshes are listened to. A browser's energy saver (30 pictures a second) no longer makes the map dull. A rest ends the row of late pictures (every click holds up one or two), but the time that pictures take goes on being added up: with a wholly new look at each rest, a chip that became too slow would never be noticed while the player only clicks.
  - *`post.ts`*: only a map opened at Low has a canvas that smooths edges. When another map turns to Low, its scene is drawn into a smoothed image that is merged onto the canvas.
  - The names on the map are placed by `transform` alone, so moving them does not lay out the page.
  - *Putting a 3D map away (`destroy`):* whatever listens to its canvas goes through `listen()` or the signal of `gone`, and whatever is put on a part of the page that stays (the small map) is taken off again. Shapes that all maps share know the chip they were drawn on, that its canvas, and the canvas's listeners the whole map: each change to 2D and back used to keep about 290 MB (921 → 378 MB after two changes in the small Mediterranean game).
  - *Camera keys* that are held down are remembered by their place on the keyboard (`HeldKeys`, both maps), so letting go of Option or AltGr first no longer leaves the map turning. Shortcuts with Command or Ctrl do not move the 3D map.
  - `packages/render3d/src/testing/page.ts` lets the real 3D map run in Node, on a stand-in for the page and the chip that counts what is given back.
- **Towns** (numbers 17 and 18, and the shared shapes of 10).
  - `townWorker.ts` builds them beside the page. Each order brings the few tiles of land round its town along (`landPiece.ts`). *A builder may ask for the land no further than 5.5 tiles from the town.* `townMaker.ts` keeps eight orders under way, and builds on the page with the very same file when there is no worker. `towns.ts` puts finished ones on the map and says which model a town shows. *The builder must stay a single file without imports:* the page keeps its text in memory once a worker has started (`keepBuilder`), for the maps that a tab makes after an update has taken its version off the website. While neither worker nor page has a builder, the towns' signs stand in for them near by too.
  - Every change of a town gives its look a new number; an answer for an older number is thrown away.
  - Each town has two models: the whole one, the same to the last byte as before, and a plainer one of about half the faces where a tile covers fewer than 32 points of the screen (`plainer.ts`, `Pen.far`). It is whole again from 36 points on. The selected town is always whole. *A new kind of house or monument is drawn by the pen and gets its plain form by itself; `plainer.test.ts` compares pictures of both.*
- **Online games** (number 1; `net/session.ts`, `reopen.ts`, `retry.ts`, `standing.ts`, `concern.ts`).
  - The host shows a new turn first and works out its fingerprint afterwards; fingerprints of quicker guests are kept and compared then. The last player's laptop begins the turn at once. A new game is made on all laptops at the same time.
  - Another player's order is applied at once, but the page is drawn once for all orders of a quarter of a second, or at once when one concerns the player here.
  - Every order carries its turn and its place in it. Who comes back says where they stand (the turn, its fingerprint, the orders they have) and is sent the missing orders; only a game that differs is sent whole, packed once for all who need it.
  - A lost line is opened again at once, then after growing waits for about five minutes, and at once when the browser is online again or the page is shown. Host and guests ask each other for a sign of life every 15 seconds; three unanswered questions in a row count as gone. *A host that comes back takes only the answer to its question for an answer (`reopen.ts`); any other message once made it a guest of its own line, or let it call a line fine that its session had given up.*
  - *The newest game counts* (30 December 2026). A host whose game is behind a guest's asks for that one (`give`) and goes on from it, if it continues the host's own: every laptop keeps the fingerprints of the turns its game has gone through (`Past`; the last 60 travel with a whole game). Games that have gone different ways are never mixed: then the host's counts. Before, a former host with an old game set everybody back.
  - *A turn is worked out only while somebody is here whose realm still stands* (`live`), and the host looks once more right before it begins whether everybody here has ended theirs. When the time runs out and only watchers are there, it begins anew with the first player who is back.
  - *An End turn counts only in the game it was given in:* it goes out behind the orders given before it, and on a new line only when the host has said that the game is the same (`fit`); a whole game that is sent takes it back. Orders wait behind the word of where the laptop stands.
  - *Limits:* a try to open a line may take 5, 5, 10, then 20 s, a takeover 20 s. A guest who waits for the first whole game leaves 16 questions unanswered (about four minutes), otherwise three. When the relay is full, the old line is asked once more before it is let go. In the lobby of a new game a silent player keeps seat and realm until the relay says that the line has closed. An heir who has had no answer from the host yet takes over last.
  - *Left as it is:* a host who comes back with an old game and ends that turn before the others have been heard, or while the player who took over is away, has a game that has gone a different way; the host's counts, and what the others played meanwhile is lost (seen in three of the simulated evenings on bad lines; it happened before too, and more often). A laptop on which an order does not fit asks for the whole game again and again until the turn ends; the turn itself goes on.
  - *The relay is unchanged, and so is its cost.* Cloudflare counts 20 incoming messages as one request, and an idle room costs no time (its pages, read on 29 December 2026). Three players send 12 signs of life a minute together, about 36 requests an hour; the free plan has 100,000 a day.
- **The rules** (numbers 15 and 26).
  - The turn writes into registers it has made itself (`withEntry`, `CommandBatch` in `commands.ts`) instead of copying all towns, realms or agents for every order. *Never write into a register that the batch does not own; every copy says which entry changed, so that remembered answers carry over.*
  - The computer's own orders to build, recruit, name, march and attack skip the form check, which guards against damaged orders from players and saves. In the tests it still runs, and a malformed order stops them.
  - Sums that many towns share (a realm's lasting bonuses, a wonder's reach, main faiths, places of worship) are worked out once. In the tests every such answer is compared with one worked out afresh (`setVerifyCaches`).
  - *Number 26, wanted:* with starting maps, a realm can deal with those it has just heard of in a trade of maps in the same turn, not only after the next one. Games without starting maps play out as before.

## 52. Troops march straight out of a garrison (30 December 2026)
Owner request: no button to form an army first; highlighted troops go where the player right-clicks.
- **The order.** `FormArmy` has two optional fields, `path` and `garrison` (as for `MoveArmy`). With a path the troops leave as an army that never stands on the town's square (`marchOut` in `armyCommands.ts`, which walks them with the same `moveArmy` as every march). So an army in the town does not matter, and it never joins them by accident. If they cannot take even the first step the order is refused and they stay. The event `MarchedOut` names the army, because in an online game a laptop cannot know its number beforehand; by then it may have joined another army or a garrison. The computer's armies still form up in the town first.
- **What is highlighted** is a small store (`picks`, a `Watched` value) of the town and the places in its garrison. It belongs to the page, not to the town window, because the map asks for it. `picks.ts` holds the limit of one army. When the garrison changes (a unit has finished its training as the turn ended) they stay highlighted as long as they are still there; if one has gone, the player is told and nobody is. The window clears it when it closes. The value also holds what stands at those places (`seen`: unit and men), and so does the order: an order given while a turn is being worked out, or on a slow line, is refused by the rules if others stand there by then.
- **Planning.** The worker's `planRoute`, `boardPlan` and `battlePreview` take an army's id or `Troops` (a town and places in its garrison). `marcher()` turns either into the army it is or would be. A test compares all three answers for troops with those for the same troops once formed up.
- **An enemy beside the town** opens the attack window for troops that are still in the garrison (`from` in the battle order). They form up only when the attack is ordered. That needs the town's square, so with an army there the player is told to send it out or join it.
- **A fleet in the harbour while an army stands in the town:** the troops go aboard from the shore beside it.
- **On the map** an army whose marker says `setOut` has just left a garrison: its walk begins at the town (both maps), once; on the 3D map at the walls, on the side of its way (`wayOut` in `standing.ts`). If it has already joined an army or a garrison it is a ghost, as merged armies are.
- **Walks go on** (both maps; armies, fleets and agents). An order to somebody else, or the next turn, does not end a walk under way. Who is ordered on goes on from where the figures are, by way of what is left of the last order. A ghost is seen to the end of its way, although the game tells of it only once. `forgetWalks` ends them all when another game, or the next player at the same computer, is shown. The 2D map's walks are in `glides.ts`.
- **The arrow asks what the click asks.** With the square under the pointer both maps hand over what a click there would be (`MapHover.click`): the town whose houses or name lie there, or the army whose figures stand beside their own square. The page works out arrow and order from it with the same two functions (`intoTown`, `onWater`). Before, the arrow led to the ground under a town's name while the click sent them into the town.
- **No rally point by accident.** With nobody highlighted a right-click sets the town's rally point, as before. Not while troops are being sent off nor for 0.6 seconds after (a double click), not on the square where they were sent until the pointer has left it (into a town near by nobody is seen going), and not with the first click after highlighted troops have gone from the garrison.
- **On the 3D map** anywhere among a town's houses means the town for highlighted troops, as for agents: a right-click on the houses of their own town lets them form up there. For an army in hand it is the square under the pointer, as before.
- **Keyboard:** the list of places to march to (`MoveTo`) is in the town window too while somebody is highlighted, but is seen only while it has the focus (`.keyOnly`). Its first entry is the town itself, unless the army there has no room for them. It lies over the window, and the hint under the garrison always keeps the height of two lines, so nothing moves away from under the pointer.

## 53. Three faults of the rules (30 December 2026)

- `GarrisonUnit.movement` (optional): what is left of this turn's movement, set by `intoGarrison` when an army that has marched joins a garrison, read by `garrisonMovement` (the rules and the worker's `marcher` alike), and taken away where the armies' movement is restored, before the standing marches of the new turn. **Save format 31**, migration `MIGRATIONS[30]` (nothing to change), fixture `tests/fixtures/save_v30.json` (made with the version before).
- `moveArmy`: `mayStep` is one rule for every step, also into an army or a garrison: affordable, or the army has its full movement. An army never counts as standing in its own way, and a way whose next square does not touch the army ends the order.
- `combat.ts`: all four places that put a beaten army on its place of retreat drop its `plan`.
- `marchOut`: troops without enough movement for the first step become an army in the town with a standing order, when its square is free.
- Hover: both maps ask again what is under a resting pointer when the camera, armies or agents move.

## 54. The map's views and the realm under the pointer (31 December 2026)

- **One state**, `mapMode` in `App.tsx` (`land`, `political`, `relations`, `faith`, `culture`), and one effect that colours the regions. `packages/ui/src/MapViews.tsx` holds the button with its list, the legend (`MapKey`) and the note beside the pointer (`MapNote`, which follows the pointer without the page being drawn again).
- **Relations** come from `realmTies` in `workerDiplomacy.ts`: the stances of the rules, and for a pair without a treaty the attitude towards the player (friendly from +30, hostile from -30, the bounds of the Diplomacy window). Of another realm only wars and treaties are told, and only if the player is in contact with it. An answer for another player at the same computer is never shown.
- **The lit realm.** `setRealms` writes each region's realm as a number into the palette's second row (green and blue; red is the pattern). `setLitRealm` then sets one uniform, `uPoliticalLit`. The 2D map paints a pale layer with a second `TintPieces`. Regions the player knows nothing of have no realm there.
- **Colours over the fog:** in the coloured views unseen land keeps more of its colour, so that it can be told from the legend; `uPoliticalCover` is higher in the views that have one.
- **Keys:** a stored key map from before gives a new view a free digit if the player has used 1 or 2 for something else (`parseKeyMap`).

## 55. Names on the map, holy buildings and wonders in the landscape (31 December 2026)

Display only: no rule, command or save change. The only addition to `packages/sim` is the Zod schemas of three data files.

- **Names:** the layout is a pure function (`packages/render/src/mapNames.ts`), worked out only when owners, knowledge or a river's course change, never per frame. `names3d.ts` draws all names in one mesh laid on the ground; `names2d.ts` shows the same layout on the 2D map. In 3D the work is spread over pictures by `workTime` (`rhythm.ts`): a share of the real time a picture takes, so a computer that draws a picture in two seconds has its names after about a dozen pictures, not after a hundred; borders and trade lines use it too. Data: `data/presentation/place_names.json` and `realm_short_names.json`.
- **Signs of towns far out** (`townSigns.ts`): `signRole` says what a town is to the map (urgent, great, own, town, village) and `signShare` how much of its sign is left at a camera distance; at 0 it is neither drawn nor picked. The rings of a siege, a riot, a capture and of the chosen town grow with the signs. `Marker.mine` marks the towns of the player who looks. 3D map only; the 2D map keeps all its dots.
- **Holy buildings:** `data/presentation/sacred_places.json` gives each building its town, years (`from`, `until`), place and form, and, where it came with a conquest, the faiths under which it shows. `packages/render3d/src/sacredPlaces.ts` picks what stands in the year. A finished wonder takes the place of its scenery, so both never show. They are not buildings of the game. `packages/app/sacredPlacesPlugin.ts` leaves names and provenance out of the published download.
- **Wonders in the landscape:** `packages/render3d/src/monuments/ground.ts` replaces the plate under a model on the map (the gallery keeps it): the surroundings follow the land, and a bank coloured like the ground carries the main building. Only towns with a wonder draw this ground.

## 56. One map: the 2D map removed (1 January 2027)

Owner decision: "The 2D map has become redundant as the 3d map is now very good. Let's remove it from the game." Display only: no rule, command, balance or save change.

- **Gone:** `createMapView` with its layers, its tests and the package PixiJS (with the eleven packages that only it brought along); *Settings → Map*; the worker's `finishedWonders`. A stored `map: '2d'` in the settings is not read any more, and `?map=2d` in the address means nothing: both get the 3D map.
- **When there is no map** (`MapTrouble.tsx`; the state `trouble` in `App.tsx`) a message covers the page, the loading picture too. Three kinds: `unsupported` (no WebGL 2), `failed` (a file did not come, or building the map failed) and `lost`. It says what helps and offers *Try again*, the game under way as a save or a file, and every stored save as a file. The game itself stays in the worker, untouched: after *Try again* the map is opened anew in place (`mapTry`), looks where the last one looked, and is told everything again (`mapReady`). Only where no map has stood on the page and no game is shown is the page loaded afresh instead, which also helps when the website has newer files.
- **What is asked of the map meanwhile** is kept by one stand-in (`waitingMap`) until there is a map, however many tries that takes.
- **A graphics chip taken away** (`webglcontextlost`): three.js asks for it back and fills it again. If it has not come back after 4 seconds in which the page can be seen (`LOST_LIMIT_MS`), the map calls `onLost(true)` and the message appears; if it comes back later, `onLost(false)` takes the message away.
- **The browser tests draw the map lightly** (`tests/e2e/light.ts`, `playwright.config.ts`). GitHub's machines have no graphics chip: a picture of 1920 × 1080 takes seconds there, nearly all of it for its points. So all tests but `*.3d.spec.ts` store `anno-mundi.testDrawing` = `light` in their browser. `testDrawing()` in `settings.ts` reads it and sets `MapViewOptions.light`: a sixteenth of the points, no woods, at most five pictures a second, and one a second at rest. Nothing in the game writes that entry, so players never have it. The camera's flights to great moments are off in those tests, by the ordinary setting. *A test that reads the map (an arrow, what the pointer is over) must let the pointer rest for a moment: the map tells of it with its next picture.* `mapScript()` finds the script that brings the map, for tests that hold it back.
- While the message shows, the page behind it is `inert`, no game key works, and the turn clock of a game on one computer stands still. An online game goes on: the others play.

## 57. The new landscape (January 2027, branch `landscape`)

Display only: `packages/render3d`, `packages/render` types and the app's loading. Tiles, rules and saves are untouched. The order of work is in `docs/LANDSCAPE_PROMPT.md`, the look in `docs/LANDSCAPE_ART_GUIDE.md`.

- **What covers the land** is worked out once (`landCover.ts`, from `landPalette.ts`) and read by the ground shader and by everything that stands on it: wood, dryness, sand sea, real height, tree line, snow line, rock and the kind of field. The third number of `cover` has two uses: above 128 sand sea, below it the nearness of a town (`townNear`). `clime` has one free fourth number left (sheet 8); sheet 7 holds the woods without the clearings round the towns, for the view from afar. Colours are carried three tiles out to sea, because the shader reads them up to two tiles aside. The ground shader uses all 16 textures there are.
- **Real mountains** (`fineRelief.ts`, `fine.bin.gz`): valleys and ridges at 8 samples per tile edge, only where the land is rugged. `tools/bake-relief-fine.ts` makes them (about 3 minutes) from the measured heights, worn down by running water and landslides (`tools/lib/erode.ts`), because heights are drawn nine times too tall for their width and the measured ridges would stand as needles. The drawn rivers are fixed valley floors in it: **bake again when `riverNetwork.ts` changes their bends.**
- **Great volcanoes** (`cones.ts`): 56 clean cones with a rim, kept clear of the towns. `bare` and `snow` say how much of the top is rock and white; `landCover.ts` lowers the tree and snow lines there. Heights and places are estimated (model knowledge, needs verification).
- **Rock** is drawn from the side on steep ground (`rockSide` in `terrain.ts`), so nothing is stretched. Its bumps are measured for each side before the sides are mixed (`gCragD`): mixed first, the few levels of the slope picture show as contour lines. Snow lies where `hold` lets it.
- **Changing detail:** the finest mesh settles into the next coarser one between 15 and 34 tiles from the camera (`SETTLE`, attribute `aFar`), corner by corner, so no range changes all at once.
- **Trees:** `treeSheet.json` holds each row's mean colour. Broadleaved trees swap to a row of bare trees in winter (`BARE` in `treeImpostors.ts`), each on its own day. `npm run bake-trees` needs the cached models.
- **Fields** (`farmOf`): strips, plots, paddies or watered plots round the towns, drawn in the ground shader, whole blocks at a time; they melt into one tone with distance. `townSurfaces.ts` gives the fields that are models most of the local ground's colour.
- **Roads** (`roads.ts`, `throughHills`): where a road has to climb, a second search over the ground as drawn (5 places per tile, at most 1.5 tiles from the way over the tiles) leads it along valleys and over passes. Cost of movement is the tiles' as before. The roads read snow, season and dryness from the ground's own uniforms (`linkLand`).
- **Trees and rivers:** `riverEdge` says how near to a river trees stand; the shader has the same number. Change both.
- **The ridges' light** (`fineAtlasSteps`) is worked out by a worker (`fineAtlas.ts`, `fineAtlasWorker.ts`) while the page goes on with the rest of the map. If the worker cannot start, the page does it itself. `fineRelief.ts` therefore must not import three.js.
- **Snowy woods from afar** (`terrain.ts`, `laden`): the snow on the crowns. Without it the winter woods are a black mass at distances 65 to 150. Trees also keep clear of the near bank of a river (`forests.ts`), because the camera always looks north over their crowns.
- **Roads are found beforehand, all together** (`tools/lib/roadWeb.ts`, `roadFile.ts`, `roads.bin.gz`, format RD2; `npm run bake-roads`, about 2 minutes): the same pairs of towns are joined as by the page's own search, but a road that is already there is cheaper to walk on and the ground right beside it dearer, in four rounds, so near-parallel roads become one trunk. The file keeps each shared stretch once, which pairs run over it, and the bridges; `roads.ts` draws a stretch once, a tenth wider for each further road on it. The page searches itself only for a pair that is missing from the file (a road that changes in play). **The ways follow the land and the rivers as drawn: run `bake-roads` again after `bake-relief-fine` or a change to `riverNetwork.ts`.**
- **Where roads end** (`roadEnds.ts`): `TownEdges` tells how far a place lies outside the nearest walls; the road's ribbon fades out there (corner attribute `town`), and `leaves` tells the town where to put its gates. **Bridges** (`bridges.ts`): one shared model, drawn close in (fades at 34 to 46), not without a graphics chip. A river too broad for one (half width over 0.085) gets none: there the river runs over the road, as at a ferry.
- **The cover of the land is found beforehand** too (`cover.bin.gz`, 3.2 MB): on a computer four times slower than a MacBook Air it took six seconds of the start. **Run `npm run bake-cover` after any change to `landCover.ts` or `landPalette.ts`, and after every other bake**; a test (`landCoverFile.test.ts`) fails if it was forgotten. Order of the bakes: coast, relief-fine, roads, cover. Without the file the page works it out.
- **Water** (`water.ts`, `rivers.ts`, `riverNetwork.ts`, `riverColour.ts`; `npm run bake-coast`): silt tints the sea only at a mouth. A river that runs along a shore is not drawn there, or it would show as a hair line in the lake. Brooks are added at the source of long rivers only, and not in desert or steppe. `NOT_JOINED` and `LAST_MILES` in `riverNetwork.ts` part and join streams the tiles run together (the upper Yangtze, Mekong and Salween lie beside each other). `stampFans` lays green fans on the great deltas (estimated outlines, model knowledge). Near shores the sea's waves are two trains of long crests (`train` in `water.ts`), at four sizes that follow the zoom.
- **Small coasts** (`tools/bake-coast.ts`, about 9 minutes, `COAST_CACHE` keeps the unpacked heights): where only the tiles make the shore, it is rounded (`blurred`), then the middles of tiles are held once more; two land tiles that the real coast parts are joined by a neck only. Every river's mouth is open water to the nearest tile of sea. Order of the bakes: coast, relief-fine, roads, cover.
- **The far view** (`atlas.ts`): land and sea of the parchment view; `paperMix` takes it in between 165 and 335. The map's upper edge is a bank of cloud near by (`polarMist`, `polarTone`) and a ruled frame with a mark for every five degrees on the far page. The camera keeps that edge in the top tenth of the picture (`updateCamera`), so a view centred far north settles further south the further out it is.
- **Clouds** (`clouds.ts`) are heaped and lit from the sun's side (`heap`), and thin over towns and armies (`calmOver`). Without a graphics chip (`PLAIN`) the plain bank of old is drawn.
- **Shaders are made before they are needed** (`warmup.ts`): a stand-in of each material that appears later goes to the browser with the first picture's. A new material with a shader of its own belongs in that list. Two things once made every shader anew in play: shadows switched off at a distance (they fade by `sun.shadow.intensity` now; never switch `castShadow` with the camera), and `PCFSoftShadowMap`, which three.js replaces at its first picture.
- **Winter** (`seasonalSnow` in `seasons.ts`): the edge wanders, but the middle of a tile the game calls snowy stays white and a free tile gets a dusting at most. Roofs, ploughland and roads show through.
- **The snow's border** (`SNOW_BELT` in `seasons.ts`, `gBelt` in `terrain.ts`): a wide belt of patchy snow with brown dead grass beside it. The belt reaches 2 to 4 tiles each way and is moved by noise, or the squares of the tiles would show. Only the ground has it, and only on Medium and High: Low and a computer without a graphics chip have the plain wandering edge, and so have trees, roads and town models.
- **Woods from afar** (`crownsAt` in `terrain.ts`): crowns of the same size on the screen at every distance, lit from the west. Woods beside dry land thin out over a wide belt. `woodShare` has a last number, `soft` (0 near, 1 far), that takes the small jagged holes away with distance.
- **The rock's light** (`rockFace` in `terrain.ts`) is measured by reading the height beside the place, not with `dFdx`: that works in blocks of 2 by 2 pixels and drew stairs on steep walls.
- **Ink strokes off:** the ground passes 0 to `atlasLand` for the height, because the strokes of the far view read as hatching over Tibet and the Andes.
- **Streams of dry land** (`drainAt` in `landCover.ts`, once in TypeScript and once for the shader: change both). Long beds lie side by side, short side beds join them on a slant, so no line can close in a ring. `valley` is the greener ground beside them. The trees along them stand where the TypeScript says.
- **Deserts** (`terrain.ts`): two sizes of dunes (`duneField`), each field with its own direction, fading out at its edges; tables of rock (`TABLE`) with a lit west wall and a shadow in the east, gone where the walls would be thin lines; and long swells of the land (`SWELLS`) that carry the view from distance 65 to 330.
- **Steppe and snow close in:** bunches of grass (`tufts`, one chance per cell of a turned grid), tracks (`trackAt`) and wind drifts. Medium and High only.
- **Towns are easy to find:** a pale, ragged ring of trodden ground round the walls with a dark line at their foot (`terrain.ts`), brighter tiles between distances 14 and 44 (`townSurfaces.ts`), small towns drawn up to half as large again from distance 22 to 62 (`townGrowth` in `towns.ts`; only the model grows, not its place, its click area or the game's tile), and signs with a light outer rim (`townSigns.ts`).
- **Groups of fields** are mostly one crop (`rule`, `sown` in `terrain.ts`), so the patchwork still shows at distance 65.
- **Calmed in the last pass (2 January 2027):** the long swells of the deserts are weaker from distance 150 on (they looked like folded cloth); the sea has three trains of waves instead of four; the winter woods are grey rather than black; the clouds begin at distance 33. A river's ribbon is at least as wide as the eye needs (`uMin` in `rivers.ts` and `bridges.ts`: change both).
- **Cones above 6,000 m** (`tall` in `landCover.ts`): heights are kept in one byte that ends at `METRES_MAX`, so a higher cone is reckoned lower as a whole. Without this the Andes' volcanoes were white to the foot.
- **Wonders across a river** (`firm` in `landmarks.ts`): the pyramids look for dry ground on the far bank of the Nile.
- **Pictures:** `sh tools/landscape-set.sh <build> <folder>` and `tools/landscape-moves.ts` (movement sheets and flagged pops, also steps that change twice as much as those beside them).

**Without a graphics chip (2 January 2027).** The browser then draws on the processor, for all its pages in one queue. What is left out there (`soft` in `mapView3d.ts`): the finer shoreline and the ridge atlas, the finer mountain mesh, the river banks, and the slow movements of the title and the loading picture (`data-no-chip` on the page). An open map that only moves by itself orders its next picture when the last one is finished, and then waits as long again (`Turns` in `rhythm.ts`); new things and a hand on the map are never kept back. On GitHub's machines two more maps beside an open one come in half the time of the version before the landscape update, one map alone in about the same time (2 to 10% longer); the price is fewer pictures a second at rest. Any new layer has to be measured there: this cost does not show on a computer with a graphics chip.
