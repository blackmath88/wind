"""python lab/reference.py SITE CELL_M [threads] : the same box with no buildings. Shows how much the wind changes on its own on the way through.
Crown speeds are then also given against this empty box at the same place and height, which removes that drift."""
import json, sys
from pathlib import Path
import numpy as np
sys.path.insert(0, 'lab'); import turntable as tt
from flow import run
site, dx = sys.argv[1], float(sys.argv[2]); R, PRE, POST, WIDE, TALL = tt.SITES[site][2:]; nx, ny, nz = int((PRE + 2 * R + POST) / dx), int(WIDE / dx), int(TALL / dx) + 2
s = np.zeros((nx, ny, nz), bool); s[:, :, 0] = True; z = (np.arange(nz) - .5) * dx; u = .06; prof = tt.inflow(z) * u; prof[0] = 0; rms = np.where(z > 0, .15, 0) * np.clip(2 - z / 60, 0, 1) * u; ft = nx / u; a, b = (2, 3) if dx < 3 else (3, 4)
m, log = run(s, prof, int((a + b) * ft), int(a * ft), 10, tt.TAU[site], .12, 0, 0, int(sys.argv[3]) if len(sys.argv) > 3 else 4, z0=tt.ROUGH / dx, rms=rms, eddy=20 / dx); m = m / u
U = np.linalg.norm(m[:3], axis=0).mean(1)                       # mean over the width, by distance and height
pos = (np.arange(nx) + .5) * dx - PRE - R; out = dict(site=site, cell=dx, x=pos.round(1).tolist(), z=z[1:].tolist(), speed=U[:, 1:].round(4).tolist(), rms=m[3].mean(1)[:, 1:].round(4).tolist(), steps=log[-1]['step'])
crowns = {}
for p in sorted(Path('results/turntable').glob(f'{site}-*-{dx:g}.json')):
    r = json.loads(p.read_text()); d, _ = tt.frame(r['windFrom']); q = {}
    for t in tt.city['trees']:
        v = r['crowns'].get(t[6])
        if v is None: continue
        h = [t[3] * l / 8 for l in range(4, 9)]; i = int(np.argmin(abs(pos - (np.array(t[:2]) - tt.SITES[site][:2]) @ d))); free = np.mean([np.interp(y, z[1:], U[i, 1:]) / tt.inflow(y) for y in h]); q[t[6]] = round(float(v / free), 4)
    crowns[str(r['windFrom'])] = q
out['crownsAgainstEmptyBox'] = crowns; Path(f'results/empty-{site}-{dx:g}.json').write_text(json.dumps(out))
k = lambda y: int(np.argmin(abs(z[1:] - y)))
for y in (6, 10, 14, 30): print(f'{y} m:', [(int(pos[i]), round(float(U[i, 1 + k(y)] / tt.inflow(z[1 + k(y)])), 3)) for i in (2, nx // 4, nx // 2, 3 * nx // 4, nx - 3)])
print({k: v.get('BS016287') for k, v in crowns.items()})
