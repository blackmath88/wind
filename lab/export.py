"""Collect results into data/app.json and data/fields.gz for the browser. Uses whatever solver results exist."""
import csv, gzip, json, sys
from pathlib import Path
import numpy as np
sys.path.insert(0, 'lab'); import turntable as tt
from geometry_vs_tunnel import desc
fields, chunks, off = [], [], 0
def add(name, step, levels, flat):
    global off
    j = json.loads(Path(f'results/turntable/{name}.json').read_text()); m = np.load(f'cache/fields/{name}.npz')['m'].astype(np.float32); dx, site, deg = j['cell'], j['site'], j['windFrom']
    cx, cz, R, PRE, POST, WIDE, TALL = tt.SITES[site]; d, e = tt.frame(deg); n = 2 * int(np.ceil(R / step)) + 1; g = (np.arange(n) - (n - 1) / 2) * step; X, Z = np.meshgrid(g, g); A = X * d[0] + Z * d[1]; B = X * e[0] + Z * e[1]
    out = np.full((levels, n, n, 2 if flat else 4), -128, np.int8)
    for k in range(levels):
        y = 10. if flat else (k + .5) * step; P = np.stack([(A + PRE + R) / dx - .5, (B + WIDE / 2) / dx - .5, np.full_like(A, y / dx + .5)]); I = np.floor(P).astype(int); F = P - I; ok = (X**2 + Z**2 <= (R + step)**2) & (I >= 0).all(0) & (I + 1 < np.array(m.shape[1:])[:, None, None]).all(0)
        I = np.where(ok, I, 0); S = np.zeros((4, n, n)); W = np.zeros((n, n))
        for c in range(8):
            o = np.array([c & 1, c >> 1 & 1, c >> 2]); w = np.prod([F[a] if o[a] else 1 - F[a] for a in range(3)], 0); v = m[:, I[0] + o[0], I[1] + o[1], I[2] + o[2]]; f = np.isfinite(v[0]); S += np.where(f, v, 0) * w; W += f * w
        ok &= W > .5; S = S / np.maximum(W, 1e-9); u = S[0] * d[0] + S[1] * e[0]; s = S[0] * d[1] + S[1] * e[1]
        q = [u, s] if flat else [u, s, S[2], S[3]]
        out[k] = np.where(ok[..., None], np.clip(np.round(np.stack(q, -1) * 50), -127, 127), -128)
    b = out.tobytes(); fields.append(dict(site=site, windFrom=deg, cell=dx, step=step, levels=levels, n=n, cx=cx, cz=cz, r=R, offset=off, flat=flat, height=10 if flat else None)); chunks.append(b); off += len(b)
have = lambda n: Path(f'results/turntable/{n}.json').exists()
for site, dx in (('rhein', '2.5'), ('sperr', '2')):
    for deg in (221, 41):
        n = next((n for n in (f'{site}-{deg:03d}-{dx}', f'{site}-{deg:03d}-4') if have(n)), None)
        if n: add(n, 4, 16, False)
for deg in range(0, 360, 15):
    if have(f'rhein-{deg:03d}-4'): add(f'rhein-{deg:03d}-4', 4, 1, True)
for p in sorted(Path('results/turntable').glob('sperr-*-2.json')):
    d = int(p.name[6:9])
    if d not in (221, 41): add(p.name[:-5], 4, 1, True)
Path('data/fields.gz').write_bytes(gzip.compress(b''.join(chunks), 9, mtime=0))
# ---- AIJ case C: measured speeds, sightlines, computed speeds where a run exists
af = {r[0]: float(r[1]) for r in list(csv.reader(open('data/aij/AF_caseC.csv', encoding='utf-8-sig')))[1:]}; ref = af['0.02']; UH = af['0.2']; rows = list(csv.reader(open('data/aij/RS_caseC.csv', encoding='utf-8-sig')))[1:]; blocks = []
for wd in ('0', '22.5', '45'):
    for cb in ('0D', '1D', '2D'):
        f = Path(f'results/aij-C-{int(float(wd))}-{cb}-{"p" if wd == "0" else "m"}-10.json'); sim = {(p[0], p[1]): p[3] for p in json.loads(f.read_text())['points']} if f.exists() else {}
        P = []
        for r in rows:
            if float(r[1]) != float(wd) or r[2] != cb: continue
            x, y = float(r[3]), float(r[4]); s = sim.get((x, y)); P.append([x, y, round(float(r[6]) / ref, 3), round(float(desc(x, y, float(wd), -1 if wd != '0' else 1, int(cb[0]))[0]) * 5), None if s is None else round(s * UH / ref, 3)])
        blocks.append(dict(wind=float(wd), centre=int(cb[0]), points=P, score=json.loads(f.read_text())['speed'] if f.exists() else None))
geo = json.loads(Path('results/geometry-vs-tunnel.json').read_text())
# ---- Sperrstrasse tower. Digitised by eye from Christen (2005), Fig. 4.8 a and c, p. 53, about +-0.02. lo/hi: lowest and highest wind sector.
tower = dict(source='Christen 2005, Fig. 4.8, 994 h, neutral, normalised at 29.2 m', z=[3.6, 11.3, 14.7, 17.9, 22.4, 31.7], u=[.12, .22, .34, .55, .79, 1.07], uLo=[-.15, -.02, .04, .22, .58, None], uHi=[.34, .44, .51, .76, .90, None], m=[.36, .37, .43, .60, .81, 1.07])
run = Path('results/tower.json'); tower['computed'] = json.loads(run.read_text()) if run.exists() else None
crowns = {p.name[:-5]: json.loads(p.read_text())['crowns'] for p in sorted(Path('results/turntable').glob('*.json'))}
best = {}
for k, v in crowns.items():
    site, deg, dx = k.split('-'); key = f'{site}-{int(deg)}'
    if key not in best or float(dx) < best[key][0]: best[key] = (float(dx), v)
aij = lambda n: (lambda p: {k: v for k, v in json.loads(p.read_text()).items() if k != 'points'} if p.exists() else None)(Path(f'results/{n}.json'))
app = dict(version='rauschen-app/1', fields=fields, blocks=blocks, blockStats=[g for g in geo if g['wind'] == 0 or g['sign'] == -1], tower=tower, crowns={k: v[1] for k, v in best.items()}, caseA=[a for a in (aij('aij-A-6'), aij('aij-A-8'), aij('aij-A-12')) if a], agreement=json.loads(Path('results/agreement.json').read_text()) if Path('results/agreement.json').exists() else None)
Path('data/app.json').write_text(json.dumps(app, separators=(',', ':'))); print(len(fields), 'fields', Path('data/fields.gz').stat().st_size, 'bytes', [(f['site'], f['windFrom'], f['cell']) for f in fields if not f['flat']])
