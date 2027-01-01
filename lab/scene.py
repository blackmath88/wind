"""Build data/ for RAUSCHEN 03 from cached public surveys (see lab/fetch.sh). Local frame as in 01:
x = E - 2611000 east, z = 1269000 - N south, metres, heights minus 240 m (LN02)."""
import csv, gzip, hashlib, json
from pathlib import Path
import numpy as np, rasterio
from rasterio.features import rasterize
from shapely.geometry import box, shape
from shapely.affinity import affine_transform
from pyproj import Transformer
X1, Z0, Z1 = 1250, 100, 1000
C = Path('cache'); D = Path('data'); D.mkdir(exist_ok=True)
def tiles(p): return np.hstack([rasterio.open(C / f'{p}_{e}-1268.tif').read(1) for e in (2611, 2612)])
surf, ground = tiles('surf') - 240, tiles('alti') - 240            # 0.5 m, row 0 = z 0
def blob(name, a): (D / name).write_bytes(gzip.compress(a.tobytes(), 9, mtime=0)); return [str(a.dtype), *a.shape]
# ---- buildings: measured roof triangles, heights from swissBUILDINGS3D 3.0
B = [b for q in (34, 43) for b in json.loads((C / f'roofs_{q}.json').read_text())]
H = Z1 - Z0
def raster(step):
    """Highest roof at each cell centre, 0 where there is no roof."""
    R = np.zeros((int(H / step), int(X1 / step)), np.float32); own = np.full(R.shape, -1, np.int32)
    for bi, b in enumerate(B):
        for t in b['roof']:
            (x0, y0, h0), (x1, y1, h1), (x2, y2, h2) = t
            d = (y1 - y2) * (x0 - x2) + (x2 - x1) * (y0 - y2)
            if abs(d) < 1e-6: continue                              # vertical or degenerate
            i0, i1 = max(0, int(min(x0, x1, x2) / step)), min(R.shape[1], int(max(x0, x1, x2) / step) + 1)
            j0, j1 = max(0, int((min(y0, y1, y2) - Z0) / step)), min(R.shape[0], int((max(y0, y1, y2) - Z0) / step) + 1)
            if i0 >= i1 or j0 >= j1: continue
            X, Y = np.meshgrid((np.arange(i0, i1) + .5) * step, Z0 + (np.arange(j0, j1) + .5) * step)
            a = ((y1 - y2) * (X - x2) + (x2 - x1) * (Y - y2)) / d; c = ((y2 - y0) * (X - x2) + (x0 - x2) * (Y - y2)) / d
            h = np.where((a >= 0) & (c >= 0) & (a + c <= 1), a * h0 + c * h1 + (1 - a - c) * h2, 0)
            s = np.s_[j0:j1, i0:i1]; up = h > R[s]; R[s][up] = h[up]; own[s][up] = bi
    return R, own
R1, own = raster(1.0); Rh, _ = raster(.5)
np.save(C / 'roof_half.npy', Rh)
pos, start, meta = [], [0], []
for b in B:
    pos += [q for t in b['roof'] for q in t]; start.append(len(pos))
    c = np.array([q for t in b['roof'] for q in t]); i, j = np.clip((c[:, 1] * 2).astype(int), 0, 1999), np.clip((c[:, 0] * 2).astype(int), 0, 3999)
    base = float(ground[i, j].min()); meta.append([b['id'][3:11], round(base, 1), round(float(c[:, 2].max()), 1), b['kind'], int(b['year'])])
P = np.array(pos); P = np.stack([P[:, 0] * 20 + 2000, P[:, 1] * 20, P[:, 2] * 20], 1).round().clip(0, 65535).astype('<u2')
# ---- ground plan
def polys(layer):
    d = json.loads((C / layer).read_bytes()); assert len(d['features']) == int(d['numberMatched'])
    for f in d['features']:
        g = affine_transform(shape(f['geometry']), [1, 0, 0, -1, -2611000, 1269000]).intersection(box(0, Z0, X1, Z1))
        for p in getattr(g, 'geoms', [g]):
            if p.geom_type == 'Polygon' and p.area > 2: yield p.simplify(.25)
rings = lambda p: [[[round(x, 1), round(y, 1)] for x, y in r.coords[:-1]] for r in [p.exterior, *p.interiors]]
foot = list(polys('Gebaeude_Gebaeude'))
mask = rasterize([(p, 1) for p in foot], out_shape=surf.shape, transform=rasterio.Affine(.5, 0, 0, 0, .5, 0)).astype(bool)
# ---- trees, same rules as 01, wider core
proj = Transformer.from_crs(4326, 2056); trees, omitted, cand = [], dict(height=0, planting=0, samples=0), 0
for r in csv.DictReader(open(C / 'trees', encoding='utf-8-sig'), delimiter=';'):
    if not r['geo_point_2d']: continue
    e, n = proj.transform(*map(float, r['geo_point_2d'].split(','))); x, z = e - 2611000, 1269000 - n
    if not (100 <= x < X1 - 100 and 200 <= z < 900): continue
    cand += 1; i, j = int(z * 2), int(x * 2); s = np.s_[i - 5:i + 6, j - 5:j + 6]; h = (surf[s] - ground[s])[~mask[s]]
    if len(h) <= 20: omitted['samples'] += 1; continue
    if (r['timeposition'] or '')[:4] > '2023': omitted['planting'] += 1; continue
    h = float(np.percentile(h, 90))
    if not 3 <= h <= 45: omitted['height'] += 1; continue
    trees.append([round(x, 1), round(z, 1), round(float(ground[i, j]), 1), round(h, 1), r['baumart_deutsch'], r['ba_strasse'], r['ba_baumnr']])
T = ground[2 * Z0:2 * Z1:10, :2 * X1:10]; T = np.pad(T, ((0, 1), (0, 1)), 'edge')
T = (np.pad(T[:180, :250], ((0, 1), (0, 1)), 'edge') * 10).round().astype('<i2')
wind = json.loads((D / 'scene01.json').read_text())['wind']
sha = lambda p: hashlib.sha256(Path(p).read_bytes()).hexdigest()[:16]
city = dict(version='rauschen-scene/1', crs='EPSG:2056', origin=[2611000, 1269000], axes='x east, z south, y up', units='m', datum='LN02 minus 240 m',
    domain=[0, Z0, X1, Z1], core=[100, 200, X1 - 100, 900], raster=dict(step=1, type='u16 dm, 0 = no roof', shape=blob('roof.gz', (R1 * 10).round().astype('<u2'))),
    owner=blob('owner.gz', (own + 1).astype('<u2')), mesh=blob('mesh.gz', P), terrain=dict(step=5, shape=blob('terrain.gz', T)), start=start, buildings=meta, trees=trees, treeCandidates=cand, omitted=omitted,
    wind=wind, water=[rings(p) for p in polys('Gewaesser_fliessendes')], roads=[rings(p) for p in polys('befestigt_StrasseWeg')],
    epochs=dict(roofs='swissBUILDINGS3D 3.0, release 2024, source year 2021', surface='swissSURFACE3D Raster 2023', ground='swissALTI3D 2025', trees='Basel 100052, retrieved 1 Jan 2027', plan='Basel-Stadt WFS, retrieved 1 Jan 2027', wind='MeteoSwiss BAS, 1 Jan 2027'),
    inputs={p.name: sha(p) for p in sorted(C.iterdir()) if p.suffix not in ('.json', '.npy', '.zip')})
(D / 'city.json').write_text(json.dumps(city, separators=(',', ':'), ensure_ascii=False))
# ---- how good were the flat roofs of 01? compare on the shared domain at 0.5 m against the 2023 surface
old = json.loads((D / 'scene01.json').read_text()); F = np.zeros((1800, 1800), np.float32)
from shapely.geometry import Polygon
for roof, base, rg in sorted(old['buildings']):
    m = rasterize([(Polygon(rg[0], rg[1:]), 1)], out_shape=F.shape, transform=rasterio.Affine(.5, 0, 0, 0, .5, Z0)); F[m > 0] = roof
L = Rh[:, :1800]; S = surf[2 * Z0:2 * Z1, :1800]; G = ground[2 * Z0:2 * Z1, :1800]; both = (F > 0) & (L > 0) & (S - G > 2)
st = lambda d: dict(bias=round(float(d.mean()), 2), mae=round(float(np.abs(d).mean()), 2), p95=round(float(np.percentile(np.abs(d), 95)), 2))
rep = dict(cells=int(both.sum()), flat01=st((F - S)[both]), lod2=st((L - S)[both]), roofOnlyIn01=int(((F > 0) & (L == 0)).sum()), roofOnlyInLod2=int(((F == 0) & (L > 0)).sum()),
    buildings=len(B), trees=len(trees), candidates=cand, omitted=omitted, sizes={p.name: p.stat().st_size for p in D.iterdir()})
Path('results').mkdir(exist_ok=True); Path('results/roofs.json').write_text(json.dumps(rep, indent=1)); print(json.dumps(rep))
