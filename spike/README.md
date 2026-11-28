# Map spike (throwaway prototype, pre-Phase 0)

Built on 28 November 2026 to test map rules on real data before writing the brief's Phase 1. **Not production code.** Phase 1 reimplements these checks in TypeScript under `/tools`.

Published version: https://claude.ai/artifact/XkeePmXKUWsqoW7LVdVYfE

| File | What it is |
|---|---|
| `bake.py` | Python bake: rasterises Natural Earth land at 0.05°, applies the island rule, classifies approximate terrain, computes great-circle distance to land, row widths, and a check report |
| `settlements.json` | 67 anchor settlements and their factions (model knowledge, all `estimated`) |
| `template.html` | The map page before data injection (Canvas 2D, deterministic turn core, save/replay check) |
| `anno-mundi-map.html` | The built page with baked data embedded; open it in a browser |

## Rebuilding (optional, needs Python 3 with numpy, scipy, pillow)
1. Download into this folder from `https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/`: `ne_10m_land`, `ne_10m_minor_islands`, `ne_50m_lakes`, `ne_50m_rivers_lake_centerlines`, `ne_50m_glaciated_areas`, `ne_10m_geography_regions_polys` (each `.geojson`).
2. Run `python3 bake.py` to produce `mapdata.json` and print the report.
3. Replace `/*MAPDATA*/` in `template.html` with the JSON (escape `<` as `\u003c`).

## Results it produced
See `docs/PHASE0_REPORT.md` §4.
