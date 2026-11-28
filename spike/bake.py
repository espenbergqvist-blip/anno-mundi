"""Prototype map bake for Anno Mundi (throwaway spike, not Phase 1 tooling).
Grid: 0.5 deg tiles, 72N..56S (256 rows) x 180W..180E (720 cols).
Land is rasterised at 0.05 deg (10x10 samples per tile)."""
import json, math, base64, gzip
import numpy as np
from PIL import Image, ImageDraw
from scipy.spatial import cKDTree

ROWS, COLS, SS = 256, 720, 10
TOP, LEFT, RES = 72.0, -180.0, 0.5
H, W = ROWS * SS, COLS * SS

def to_px(lon, lat):
    return ((lon - LEFT) / RES * SS, (TOP - lat) / RES * SS)

def polys(geom):
    if geom is None: return []
    t = geom['type']
    if t == 'Polygon': return [geom['coordinates']]
    if t == 'MultiPolygon': return geom['coordinates']
    return []

def raster(files, filt=None):
    img = Image.new('L', (W, H), 0)
    d = ImageDraw.Draw(img)
    for f in files:
        for feat in json.load(open(f))['features']:
            if filt and not filt(feat['properties']): continue
            for poly in polys(feat['geometry']):
                ext = [to_px(*p[:2]) for p in poly[0]]
                if len(ext) > 2: d.polygon(ext, fill=255)
                for hole in poly[1:]:
                    h = [to_px(*p[:2]) for p in hole]
                    if len(h) > 2: d.polygon(h, fill=0)
    a = (np.asarray(img) > 127).astype(np.float32)
    return a.reshape(ROWS, SS, COLS, SS).mean(axis=(1, 3))  # coverage 0..1

print('rasterising land...')
land_cov = raster(['ne_10m_land.geojson', 'ne_10m_minor_islands.geojson'])
lake_cov = raster(['ne_50m_lakes.geojson'], lambda p: (p.get('scalerank') or 9) <= 4 or p.get('featurecla') == 'Lake')
ice_cov = raster(['ne_50m_glaciated_areas.geojson'])
geo = 'ne_10m_geography_regions_polys.geojson'
mtn_cov = raster([geo], lambda p: p['FEATURECLA'] == 'Range/mtn')
HIGH = {'HIMALAYAS', 'KARAKORAM RA.', 'PAMIRS', 'HINDU KUSH'}
high_cov = raster([geo], lambda p: p['FEATURECLA'] == 'Range/mtn' and p['NAME'] in HIGH)
tibet_cov = raster([geo], lambda p: p['FEATURECLA'] == 'Plateau' and 'TIBET' in (p['NAME'] or '').upper())
plat_cov = raster([geo], lambda p: p['FEATURECLA'] in ('Plateau', 'Foothills'))
des_cov = raster([geo], lambda p: p['FEATURECLA'] == 'Desert')
wet_cov = raster([geo], lambda p: p['FEATURECLA'] in ('Wetlands',))
tun_cov = raster([geo], lambda p: p['FEATURECLA'] == 'Tundra')

S = json.load(open('settlements.json'))
def tile_of(lat, lon):
    return int((TOP - lat) // RES), int(((lon - LEFT) // RES) % COLS)

# ---- island rule ----
land_net = land_cov - np.minimum(lake_cov, land_cov)
base = land_net >= 0.35
def neighbours_any(mask):
    out = np.zeros_like(mask)
    for dr in (-1, 0, 1):
        for dc in (-1, 0, 1):
            if dr == 0 and dc == 0: continue
            sh = np.roll(mask, dc, axis=1)
            if dr == -1: sh = np.vstack([sh[1:], np.zeros((1, COLS), bool)])
            elif dr == 1: sh = np.vstack([np.zeros((1, COLS), bool), sh[:-1]])
            out |= sh
    return out
island = (land_net > 0) & ~base & ~neighbours_any(base)
land = base | island
forced_settle = []
for s in S['settlements']:
    r, c = tile_of(s['lat'], s['lon'])
    s['tile'] = [c, r]
    if not land[r, c]:
        forced_settle.append(s['id']); land[r, c] = True
    s['landForced'] = bool(island[r, c]) or s['id'] in forced_settle
lake = (lake_cov >= 0.5) & ~land

# ---- distance to land on the sphere (km) ----
rr, cc = np.mgrid[0:ROWS, 0:COLS]
lat = TOP - (rr + 0.5) * RES
lon = LEFT + (cc + 0.5) * RES
def xyz(la, lo):
    la, lo = np.radians(la), np.radians(lo)
    return np.stack([np.cos(la) * np.cos(lo), np.cos(la) * np.sin(lo), np.sin(la)], -1)
P = xyz(lat, lon)
tree = cKDTree(P[land])
dist_chord, _ = tree.query(P.reshape(-1, 3))
dist_km = (2 * np.arcsin(np.clip(dist_chord / 2, 0, 1)) * 6371).reshape(ROWS, COLS)
dist_km[land] = 0

# ---- terrain ----
T = {'open_ocean': 0, 'sea': 1, 'coastal': 2, 'lake': 3, 'plains': 4, 'grassland': 5, 'steppe': 6,
     'desert': 7, 'forest': 8, 'jungle': 9, 'hills': 10, 'mountains': 11, 'impassable': 12,
     'marsh': 13, 'tundra': 14, 'ice': 15}
def noise(seed, scale):
    rng = np.random.default_rng(seed)
    g = rng.random((ROWS // scale + 2, COLS // scale + 2))
    img = Image.fromarray((g * 255).astype(np.uint8)).resize(((COLS // scale + 2) * scale, (ROWS // scale + 2) * scale), Image.BICUBIC)
    return np.asarray(img)[:ROWS, :COLS] / 255.0
n1, n2 = noise(7, 6), noise(11, 3)
def box(la0, la1, lo0, lo1):
    return (lat >= la0) & (lat <= la1) & (lon >= lo0) & (lon <= lo1)
n3 = noise(23, 2)
def soft(la0, la1, lo0, lo1, m=3.5):
    inner = np.minimum.reduce([lat - la0, la1 - lat, lon - lo0, lo1 - lon])
    return (inner / m + (n3 - 0.5) * 1.3) > 0.35

ter = np.full((ROWS, COLS), T['plains'], np.uint8)
alat = np.abs(lat)
# temperate default: mix of plains, grassland, forest
ter[(n1 > 0.55)] = T['forest']
ter[(n1 < 0.35)] = T['grassland']
# boreal
ter[(lat >= 52) & (lat < 66) & (n2 > 0.25)] = T['forest']
# steppe bands
steppe = (soft(43, 54, 28, 125) | soft(28, 38.5, 45, 62) | soft(30, 50, -106, -97) | soft(11, 17.5, -17, 40, 2)
          | soft(-40, -30, 120, 150) | soft(-52, -40, -72, -63) | soft(-34, -25, 16, 28) | soft(37.5, 41, 30, 39, 1.5))
ter[steppe & (n2 > 0.2)] = T['steppe']
ter[soft(-38, -30, -66, -57)] = T['grassland']
ter[soft(-30, -15, 120, 145) & (n2 > 0.3)] = T['steppe']
# jungle
jung = (soft(-15, 8, -80, -45, 5) | soft(-6, 6, 8, 32, 4) | soft(-10, 12, 95, 155, 3) | soft(4, 8.5, -13, 8, 1.5) | soft(7, 18, -92, -77, 2) | soft(6, 13, 74, 77, 1))
ter[jung] = T['jungle']
ter[(des_cov >= 0.4)] = T['desert']
ter[(plat_cov >= 0.4) & (ter != T['desert'])] = T['hills']
ter[(mtn_cov >= 0.15) & (mtn_cov < 0.45)] = T['hills']
ter[(mtn_cov >= 0.45) | (tibet_cov >= 0.5)] = T['mountains']
core_high = (high_cov >= 0.9)
interior = core_high.copy()
for dr in (-1, 0, 1):
    for dc in (-1, 0, 1):
        interior &= np.roll(np.roll(core_high, dr, 0), dc, 1)
ter[interior] = T['impassable']
ter[wet_cov >= 0.4] = T['marsh']
ter[(lat >= 64 + 4 * n1) | (box(55, 72, -100, -60) & (lat >= 58 + 3 * n2)) | (tun_cov >= 0.4) | (lat <= -53)] = T['tundra']
ter[(ice_cov >= 0.5)] = T['ice']
# water classes
OPEN_KM = 400
ter[~land] = T['sea']
ter[(~land) & (dist_km >= OPEN_KM)] = T['open_ocean']
coastal = (~land) & neighbours_any(land)
ter[coastal] = T['coastal']
ter[lake] = T['lake']
# settlement tiles are never impassable
for s in S['settlements']:
    c, r = s['tile']
    if ter[r, c] in (T['impassable'], T['ice']): ter[r, c] = T['hills']
    s['terrain'] = [k for k, v in T.items() if v == ter[r, c]][0]

# ---- rivers ----
riv = json.load(open('ne_50m_rivers_lake_centerlines.geojson'))
river_mask = np.zeros((ROWS, COLS), bool)
lines = []
def simplify(pts, tol):
    if len(pts) < 3: return pts
    a, b = np.array(pts[0]), np.array(pts[-1])
    ab = b - a; L = np.hypot(*ab) or 1e-9
    d = [abs(ab[0] * (p[1] - a[1]) - ab[1] * (p[0] - a[0])) / L for p in pts[1:-1]]
    i = int(np.argmax(d)) + 1
    if d[i - 1] > tol: return simplify(pts[:i + 1], tol)[:-1] + simplify(pts[i:], tol)
    return [pts[0], pts[-1]]
for f in riv['features']:
    if (f['properties'].get('scalerank') or 9) > 6: continue
    g = f['geometry']
    segs = [g['coordinates']] if g['type'] == 'LineString' else g['coordinates']
    for seg in segs:
        pts = [p[:2] for p in seg if TOP - RES * 0 >= p[1] >= -56]
        if len(pts) < 2: continue
        for lo, la in pts:
            r, c = tile_of(la, lo)
            if 0 <= r < ROWS and land[r, c]: river_mask[r, c] = True
        sp = simplify(pts, 0.06)
        lines.append([[round((lo - LEFT) / RES, 2), round((TOP - la) / RES, 2)] for lo, la in sp])

# ---- row widths ----
row_pct = [max(25, int(round(100 * math.cos(math.radians(TOP - (r + 0.5) * RES))))) for r in range(ROWS)]

# ---- checks ----
def tiles_in(name, la0, la1, lo0, lo1, extra=None):
    m = box(la0, la1, lo0, lo1) & ~land
    if extra is not None: m &= extra
    return int((m & (ter == T['open_ocean'])).sum()), int(m.sum())
med_mask = ~(box(30, 47, -10, -5.6))  # exclude Atlantic approach west of Gibraltar
seas = {
    'Mediterranean': tiles_in('med', 30, 46, -5.6, 36.5, med_mask & ~box(40.5, 47, 26.5, 42)),
    'Black Sea': tiles_in('black', 40.5, 47, 27, 42),
    'Red Sea': tiles_in('red', 12.5, 30, 32, 44),
    'Persian Gulf': tiles_in('gulf', 23.5, 30.5, 47.5, 57),
    'Baltic': tiles_in('baltic', 53, 66, 9.5, 30.5),
    'South China Sea': tiles_in('scs', 3, 23, 105, 121),
    'Bay of Bengal': tiles_in('bob', 5, 22, 80, 95),
}
spacing = []
ids = S['settlements']
for i in range(len(ids)):
    for j in range(i + 1, len(ids)):
        a, b = ids[i]['tile'], ids[j]['tile']
        dc = min(abs(a[0] - b[0]), COLS - abs(a[0] - b[0])); dr = abs(a[1] - b[1])
        if max(dc, dr) < 2: spacing.append([ids[i]['id'], ids[j]['id']])
report = {
    'landTiles': int(land.sum()), 'islandTiles': int(island.sum()),
    'settlementTilesForced': forced_settle,
    'settlementsOnIslandTiles': [s['id'] for s in ids if island[s['tile'][1], s['tile'][0]]],
    'openOceanKm': OPEN_KM, 'seas': seas, 'spacingViolations': spacing,
    'rowWidthPct': {'0': row_pct[144], '30N': row_pct[84], '45N': row_pct[54], '60N': row_pct[24]},
    'terrainCounts': {k: int((ter == v).sum()) for k, v in T.items()},
}
print(json.dumps(report, indent=1))

flags = ter.astype(np.uint8) | (river_mask.astype(np.uint8) << 4) | ((island | False).astype(np.uint8) << 5)
for s in ids:
    if s['id'] in forced_settle:
        c, r = s['tile']; flags[r, c] |= (1 << 6)
dist_q = np.clip(dist_km / 10, 0, 255).astype(np.uint8)
out = {
    'rows': ROWS, 'cols': COLS, 'terrain': list(T.keys()),
    'tiles': base64.b64encode(gzip.compress(flags.tobytes(), 9)).decode(),
    'dist': base64.b64encode(gzip.compress(dist_q.tobytes(), 9)).decode(),
    'rowWidthPct': row_pct, 'rivers': lines, 'report': report,
    'factions': S['factions'], 'settlements': ids,
}
json.dump(out, open('mapdata.json', 'w'), ensure_ascii=False, separators=(',', ':'))
print('mapdata.json', round(len(open('mapdata.json', 'rb').read()) / 1024), 'KB')
