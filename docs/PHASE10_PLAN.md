# Phase 10 plan — The world in 3D

Started 30 November 2026, at the owner's request: "recreate this entire game with 3d Graphics, add as much detail as possible, in particular reflecting different cultures… only the grand strategy part… keep the 2d version as a fallback".

## Restated in plain language
- **What changes:** the campaign map becomes a 3D world in the spirit of grand-strategy campaign maps: real mountains and valleys, rivers, coasts and a moving sea, seasons and snow, fog of war and borders.
- **Camera:** you can tilt, turn and zoom from a whole continent down to a single province.
- **Settlements:** each one is a small 3D town whose buildings show its culture and size:
  - Latin cathedral towns and castles;
  - Norse longhouses and stave churches;
  - Rus' wooden kremlins with onion domes;
  - Byzantine domes;
  - Islamic domes, minarets and flat roofs;
  - Persian turquoise domes and iwans;
  - steppe yurt camps;
  - Sahelian mud-brick mosques;
  - Ethiopian rock churches and round houses;
  - Swahili coral-stone towns;
  - Indian temple towers;
  - Chinese and Korean walled cities with curved roofs, and Japanese halls and pagodas;
  - Khmer temple-mountains;
  - Maya and Toltec pyramids;
  - Andean terraces;
  - Mississippian mounds and Puebloan great houses;
  - Polynesian marae and thatched houses.
- **Settlement details:** walls, harbours and landmarks show on the model. Each of the 47 regional cultures has its own colours and variants within its group's style.
- **Armies, fleets and agents:** armies are small 3D bodies of soldiers under their realm's banner. Fleets are ships of their culture: longships, galleys, dhows, junks, canoes. Agents are small figures.
- **The game itself does not change:** same rules, same windows and panels, same saves. Battles stay automatic.
- **The 2D map stays as a fallback,** chosen in Settings. The game also falls back to 2D on its own on computers that cannot show 3D.

## Owner decisions (30 November 2026)
1. Rebuild the map in 3D with as much detail as possible, especially by culture.
2. Grand strategy only: no 3D battles.
3. Keep the 2D map as a fallback.

## Assumptions (stated; I continue unless the owner objects)
1. **New dependency: Three.js** (`three` 0.186.1, MIT licence, released 24 September 2026; types `@types/three` 0.186.0).
   - I recommended it when we discussed 3D, and the owner went ahead with 3D. The brief's stack (§3) named PixiJS for the map, so this is a recorded deviation.
   - PixiJS stays for the 2D fallback.
2. **Look:** natural, painted-looking terrain, with models built in code from simple shapes (a clean, detailed low-poly style).
   - No images or models are copied from any game.
   - No model files need downloading or licensing: everything is generated in code, so the credits stay complete.
3. **Map shape:** a flat map like a campaign map, not a globe. It wraps east–west, as the 2D map does.
4. **Detail on the ground:** a new relief bake at 0.125° (twice the tile resolution) from the same NOAA ETOPO 2022 data gives smooth mountains and sea depth, within the map download budget.
5. **Default map:** 3D on computers with WebGL 2 once the phase is accepted. Until then, 3D is an option in Settings, so the live game stays playable throughout.

## Task list (milestones; each ends with tests green and a commit)
- **10-1 Foundations:**
  - the `render3d` package with the same map interface as the 2D one;
  - Settings: Map 3D / 2D, with automatic fallback;
  - the relief bake;
  - terrain in chunks with levels of detail, wrapping east–west;
  - a camera that pans, zooms, tilts and rotates;
  - clicking and hovering on tiles, settlements, armies and agents;
  - simple markers.
- **10-2 The land:**
  - terrain shading by climate and height with fine detail;
  - sea and lakes with depth colours, waves and shore foam;
  - rivers;
  - forests as instanced trees by biome (broadleaf, conifer, palm, jungle), plus farmland near towns;
  - snow by season and winter;
  - fog of war;
  - the political map with borders;
  - sun, shadows and sky.
- **10-3 Settlements by culture:**
  - an architecture kit for each of the 16 culture groups;
  - palettes and variants for the 47 cultures;
  - growth through the 6 sizes;
  - walls by level, harbours, capitals and the 8 Great Cities as landmarks;
  - siege and capture effects;
  - names as labels that hide when crowded.
- **10-4 Armies, fleets and agents:**
  - soldiers and banners by culture group (shield shapes, colours);
  - mounted and foot armies;
  - ships by culture;
  - royal crowns;
  - selection rings;
  - route previews coloured by turn;
  - agents.
- **10-5 Finishing:**
  - minimap;
  - performance (instancing, levels of detail, a frame budget);
  - browser tests in both 3D and 2D;
  - docs, checklist, report and deployment;
  - then stop for "approved".

## Acceptance (proposed)
- Every map feature of the 2D map works in 3D:
  - selecting and ordering;
  - routes;
  - sieges and captures;
  - fog of war, the political map and snow;
  - hot-seat;
  - tutorial;
  - minimap;
  - tests' screen positions.
- All browser tests pass with the 3D map, and with the 2D fallback.
- Every culture group has its own settlement style. Each of the 47 regional cultures differs visibly (palette or variant). The 8 Great Cities have landmarks.
- Speed on the owner's MacBook Air (M4):
  - at least 50 fps when panning at province and continent zoom;
  - at least 30 fps at the widest zoom;
  - the first frame within 5 s of loading.
- Downloads stay within the brief's budgets (code under 3 MB compressed, map data under 15 MB).
- Without WebGL 2, the game starts on the 2D map with a short notice.
