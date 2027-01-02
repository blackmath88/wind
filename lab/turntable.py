"""Numerical turntable: Kleinbasel roofs inside a disc, rotated into a fixed inflow.
python lab/turntable.py SITE WIND_FROM_DEG CELL_M [threads]
Flat ground, no vegetation, no thermal effects, impermeable blocky walls.
Inflow: power law 0.22, synthetic turbulence 0.15 U(30 m) per component, eddies around 20 m. All three are assumptions.
Result is relative mean velocity, U / U_inflow(30 m). It has not been validated for Basel."""
import sys, json, gzip, time
from pathlib import Path
import numpy as np
sys.path.insert(0, 'lab'); from flow import run
# centre x, z, disc radius, free length before and after the disc, width, height
SITES = dict(rhein=(230., 740., 170, 80, 120, 400, 120), sperr=(891., 632., 110, 60, 80, 264, 100)); ALPHA = .22; ROUGH = .1   # inflow exponent and ground roughness (m) are assumptions
city = json.loads(Path('data/city.json').read_text())
roof = np.frombuffer(gzip.decompress(Path('data/roof.gz').read_bytes()), '<u2').reshape(900, 1250) / 10.
ter = np.frombuffer(gzip.decompress(Path('data/terrain.gz').read_bytes()), '<i2').reshape(181, 251) / 10.
TAU = dict(rhein=.5005, sperr=.503)   # sperr at .5005 diverges for wind from 221 degrees, twice, on two machines
TOWER = (891.4, 639.0)   # sonic booms, 1.7 m north of the canyon centreline beside Sperrstrasse 97 (Christen 2005, p. 26). Grid point 890/635 lies on the facade.
def frame(deg):
    a = np.radians(deg); return np.array([-np.sin(a), np.cos(a)]), np.array([np.cos(a), np.sin(a)])   # downwind, cross in (x, z)
def heights(x, z):
    i, j = np.clip(np.floor(z - 100).astype(int), 0, 899), np.clip(np.floor(x).astype(int), 0, 1249)
    g = ter[np.clip(np.round((z - 100) / 5).astype(int), 0, 180), np.clip(np.round(x / 5).astype(int), 0, 250)]
    h = roof[i, j]; return np.where(h > 0, np.maximum(h - g, 0), 0)
def case(site, deg, dx):
    c, (d, e) = np.array(SITES[site][:2]), frame(deg); R, PRE, POST, WIDE, TALL = SITES[site][2:]
    nx, ny, nz = int((PRE + 2 * R + POST) / dx), int(WIDE / dx), int(TALL / dx) + 2
    k = (np.arange(3) + .5) / 3
    X = ((np.arange(nx)[:, None] + k).ravel()) * dx - PRE - R; Y = ((np.arange(ny)[:, None] + k).ravel()) * dx - WIDE / 2
    A, B = np.meshgrid(X, Y, indexing='ij'); h = heights(c[0] + A * d[0] + B * e[0], c[1] + A * d[1] + B * e[1]); h[A**2 + B**2 > R * R] = 0
    h = h.reshape(nx, 3, ny, 3).transpose(0, 2, 1, 3).reshape(nx, ny, 9); n = (h > 0).sum(2)
    top = np.where(n >= 5, h.sum(2) / np.maximum(n, 1), 0)
    zc = (np.arange(nz) - .5) * dx                              # layer 0 is the ground wall, its face lies at 0 m
    s = (zc[None, None] < top[..., None]); s[:, :, 0] = True; s[0] = s[-1] = False; s[0, :, 0] = s[-1, :, 0] = True
    return s, zc, top
def sample(m, dx, a, b, z, site):
    """Trilinear at downwind a, cross b (metres from the disc centre), height z. Solid neighbours are left out, NaN when they carry half the weight."""
    R, PRE, _, WIDE, _ = SITES[site][2:]; p = np.array([(a + PRE + R) / dx - .5, (b + WIDE / 2) / dx - .5, z / dx + .5]); i = np.floor(p).astype(int); f = p - i
    if (i < 0).any() or (i + 1 >= np.array(m.shape[1:])).any(): return np.full(4, np.nan)
    v = m[:, i[0]:i[0]+2, i[1]:i[1]+2, i[2]:i[2]+2]; w = np.einsum('i,j,k->ijk', *[np.array([1 - t, t]) for t in f]); ok = np.isfinite(v[0])
    return (np.where(ok, v, 0) * w).sum((1, 2, 3)) / (w * ok).sum() if (w * ok).sum() > .5 else np.full(4, np.nan)
def inflow(z): return (np.maximum(z, 0) / 30) ** ALPHA
def main(site, deg, dx, threads=4, tag='', through=(3, 4)):
    t0 = time.time(); s, zc, top = case(site, deg, dx); nx, ny, nz = s.shape; u = .06
    prof = inflow(zc) * u; prof[0] = 0; ft = nx / u; rms = np.where(zc > 0, .15, 0) * np.clip(2 - zc / 60, 0, 1) * u; spin, steps = int(through[0] * ft), int(sum(through) * ft)
    m, log = run(s, prof, steps, spin, 10, TAU[site], .12, 0, 0, threads, z0=ROUGH / dx, rms=rms, eddy=20 / dx); m = m / u; m[:, s] = np.nan
    c, (d, e), R = np.array(SITES[site][:2]), frame(deg), SITES[site][2]; crowns = {}
    for t in city['trees']:
        v = np.array(t[:2]) - c; a, b = v @ d, v @ e
        if a * a + b * b > (R - 20) ** 2: continue
        q = [sample(m, dx, a, b, t[3] * l / 8, site) for l in range(4, 9)]; r = [np.linalg.norm(x[:3]) / inflow(t[3] * l / 8) for x, l in zip(q, range(4, 9))]
        crowns[t[6]] = None if np.isnan(r).any() else round(float(np.mean(r)), 4)
    towers = {}
    if site == 'sperr':
        for k, p in dict(tower=TOWER, paper=(910.3, 634.7)).items():
            v = np.array(p) - c; towers[k] = [[z, *[None if np.isnan(x) else round(float(x), 4) for x in sample(m, dx, v @ d, v @ e, z, site)]] for z in (3.6, 7.1, 11.3, 14.7, 17.9, 22.4, 26.1, 29.2, 31.7)]
    fl = [float(np.nansum(m[0, x, :, 1:-1])) for x in (2, nx // 4, nx // 2, 3 * nx // 4, nx - 3)]
    name = f'{site}-{deg:03d}-{dx:g}{tag}'; out = dict(site=site, windFrom=deg, cell=dx, shape=[nx, ny, nz], steps=steps, spinup=spin, averagingFlowThroughs=through[1], refHeight=30, alpha=ALPHA, groundRoughness=ROUGH, inflowRms=.15, eddyMetres=20, smagorinsky=.12, tau0=TAU[site], uLattice=u,
        solidFraction=round(float(s[:, :, 1:].mean()), 4), frontalMaxHeight=round(float(top.max()), 1), meanFluxByPlane=[round(f / fl[0], 4) for f in fl], maxSpeed=round(float(np.nanmax(np.linalg.norm(m[:3], axis=0))), 3),
        crowns=crowns, towers=towers, log=[{k: l[k] for k in ('step', 'energy')} for l in log], solverSeconds=log[-1]['seconds'], mlups=log[-1]['mlups'], memoryMB=round(s.size * (19 * 8 + 17) / 1e6))
    Path('cache/fields').mkdir(parents=True, exist_ok=True); np.savez_compressed(f'cache/fields/{name}.npz', m=m.astype(np.float16), zc=zc)
    Path('results/turntable').mkdir(exist_ok=True); json.dump(out, open(f'results/turntable/{name}.json', 'w'))
    v = [x for x in crowns.values() if x is not None]; print(name, s.shape, 'sec', round(time.time() - t0), 'flux', out['meanFluxByPlane'], 'max', out['maxSpeed'], 'crowns', len(v), '/', len(crowns), 'median', round(float(np.median(v)), 3), flush=True)
if __name__ == '__main__': main(sys.argv[1], int(sys.argv[2]), float(sys.argv[3]), int(sys.argv[4]) if len(sys.argv) > 4 else 4, through=(2, 3) if float(sys.argv[3]) < 3 else (3, 4))
