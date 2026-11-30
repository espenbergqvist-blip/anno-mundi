# Phase 10b prompt — A living 3D map

*Written 30 November 2026 at the owner's request ("write a prompt that improves the look… the map changes depending on what you build… showing trade routes and other unique details from each culture"), then carried out in the same session.*

## The prompt

You are improving the 3D campaign map of Anno Mundi (`packages/render3d`). The game rules must not change: everything here is display only, and the 2D map stays as it is. Follow `CLAUDE.md`:
- no new dependencies;
- original shapes built in code;
- sober, respectful depiction;
- tests green before every commit.

### 1. The map shows what each realm has built
A town's model must change as the game goes on, not stay as it was in 1000.
- **Size:** the town grows (houses and radius) with its current size tier.
- **Walls:** follow the current walls level: no walls, a low wall, then a high wall with towers.
- **Farms:** fields around the town, more with each farm level, laid out in the local manner:
  - European strip fields;
  - wet rice paddies in East and Southeast Asia and the Tamil south;
  - stepped terraces in the Andes and Tibet;
  - palm-shaded oasis gardens in the dry Islamic lands and the Sahel;
  - chinampa plots in the Valley of Mexico;
  - maize and milpa mounds in the Americas;
  - millet and sorghum in the Sahel and eastern and southern Africa;
  - taro gardens in the Pacific;
  - grazing herds on the steppe.
- **Markets:** stalls with coloured awnings in the town square; at higher levels, a covered market or caravanserai.
- **Ports:** more piers and ships with each level, and a lighthouse at the highest.
- **Roads:** paved roads leading out of the town.
- **Military buildings:**
  - **Barracks:** a training yard with tents.
  - **Archery range:** butts.
  - **Stables:** a paddock with horses.
  - **Elephant stables:** elephants.
  - **Siege works:** a trebuchet frame.
- **Mines:** a headframe and spoil heaps outside the town.
- **Schools:** a culture-appropriate school (cloister, madrasa or academy).
- **Building work:** a building under construction shows as scaffolding.
- **Hidden information:** the town as built shows only where the player can see it, or for the player's own towns. Elsewhere the map shows what the player last knew: the town as it stood in 1000.

### 2. Trade routes
- **Display:** the player's active trade links are drawn on the map:
  - land routes follow the ground in amber;
  - sea routes arc over the water in blue.
- **Motion:** small markers flow along each route to show goods moving.
- **Strength:** a route's thickness grows with its yearly value.
- **Toggle:** routes are switched on and off with a top-bar button and the **R** key, and remembered for the session.

### 3. Each culture's own details
Add small landmarks around towns that make each culture recognisable at a glance:
- **Wine and palms:** vineyards in Mediterranean Latin, Greek and Andalusi lands; palm groves in the Arab, Berber, Persian and Sahel dry lands.
- **Steppe:** horse and sheep herds, and ovoo cairns.
- **Aksum:** standing stelae.
- **Rapa Nui:** moai on stone platforms.
- **Tibet:** chortens with prayer-flag lines.
- **Theravada lands:** stupa fields, as at Bagan.
- **The North:** rune stones and longships drawn up on the shore.
- **Africa:** baobab trees in the Sahel and East Africa.
- **The Americas:** white causeways (sacbeob) linking Maya towns.
- **Persia:** qanat lines of well-shafts leading into Persian towns.
- **Japan:** torii gates on the shore.

### 4. Acceptance
- **The map changes with building:** a test raises a town's farms, markets, ports and walls, and its model gains fields, stalls, piers and higher walls.
- **Trade routes:** they appear for the player's realm, can be switched off, and follow land or water as their kind says.
- **Culture details:** every culture group has at least one detail of its own.
- **Speed:** panning stays at 50+ fps on an Apple M4.
- **Tests:** all unit and browser tests pass, in 2D and 3D.

## How it was carried out
See `docs/PHASE10_REPORT.md`, section "Phase 10b", and `PROGRESS.md`.
