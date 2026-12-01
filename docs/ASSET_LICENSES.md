# Asset and data licences

Every external asset or dataset used by the game or its tools is listed here. Nothing without an entry may be committed.

| Asset | Source URL | Licence | Used for | Credit required | Added |
|---|---|---|---|---|---|
| Natural Earth 1:10m physical vectors (land, minor islands, geography regions incl. wetlands) and 1:50m lakes, rivers, glaciated areas | https://www.naturalearthdata.com (files from https://github.com/nvkelso/natural-earth-vector) | Public domain | Map bake (spike; Phase 1) | No (credited anyway) | 2026-11-28 |
| NOAA ETOPO 2022, 60 arc-second surface elevation GeoTIFF | https://www.ncei.noaa.gov/products/etopo-global-relief-model (file from https://www.ngdc.noaa.gov/mgg/global/relief/ETOPO2022/data/60s/60s_surface_elev_gtif/) | US federal government data. NOAA's ISO metadata (opened 2026-11-28) lists no use restrictions beyond liability disclaimers and "not to be used for navigation"; it does not use the words "public domain" | Elevation and relief in the map bake; the 3D map's relief and sea depth (Phase 10, `relief.bin.gz`) | No (credited anyway: NOAA NCEI) | 2026-11-28 |
| Beck et al. 2018, "Present and future Köppen-Geiger climate classification maps at 1-km resolution", V1 (title as in the figshare record; present-day map at 0.0833° used) | https://www.gloh2o.org/koppen/ (file from figshare article 6396959, https://ndownloader.figshare.com/files/12407516) | CC BY 4.0 (confirmed in figshare's record for the article, 2026-11-28) | Climate in the map bake | **Yes**, credits screen (Phase 8) | 2026-11-28 |
| Alegreya and Alegreya Sans fonts | https://fonts.google.com | SIL Open Font License 1.1 | Spike UI only (Phase 1 game uses the system's Georgia/serif fonts; nothing bundled) | Licence text in credits if adopted | 2026-11-28 |
| Poly Haven ground textures (colour and OpenGL normal maps, 1k, resized to 512 px): Leafy Grass and Grass Ground (Charlotte Baglioni); Forest Leaves 02, Aerial Rocks 02, Aerial Beach 01, Dry Ground Rocks and Snow 02 (Rob Tuytel); Farm Soil (Amal Kumar) | https://polyhaven.com/textures (licence page https://polyhaven.com/license, opened 2026-12-01) | CC0 1.0 | 3D map ground materials (art upgrade step 1, `packages/render3d/assets/terrain/`) | No (credited anyway, with the authors) | 2026-12-01 |
| game-icons.net icons | https://game-icons.net | CC BY 3.0 | Candidate UI icons | **Yes**, per author | planned |

Rule: before adding a row marked "planned" to real use, open the source page, confirm the licence, and record the date.
