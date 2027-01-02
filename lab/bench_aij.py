"""The solver against wind tunnel measurements (AIJ benchmark cases A and C, Zenodo, CC BY 4.0).
python lab/bench_aij.py A CELLS_PER_B | C CELLS_PER_D WIND_DEG CENTRE(0D,1D,2D) SIGN"""
import csv, json, os, sys, time
from pathlib import Path
import numpy as np
sys.path.insert(0, 'lab'); from flow import run
TAU = float(os.environ.get('TAU', .5005))
def table(f): r = list(csv.reader(open('data/aij/' + f, encoding='utf-8-sig'))); return r[0], r[1:]
def score(p, o, W=.05, D=.25):
    """Inputs already divided by the reference speed. W is our choice, D = 0.25 follows VDI 3783-9. Not a certification."""
    p, o = np.asarray(p, float), np.asarray(o, float); ok = np.isfinite(p) & np.isfinite(o); p, o = p[ok], o[ok]; d = p - o; a = np.abs(o) > 1e-3
    hit = (np.abs(d) <= W) | (a & (np.abs(d) <= D * np.abs(o)))
    return dict(n=int(ok.sum()), excluded=int((~ok).sum()), bias=round(float(d.mean()), 4), mae=round(float(np.abs(d).mean()), 4), rmse=round(float(np.sqrt((d**2).mean())), 4),
        hitRate=round(float(hit.mean()), 3), fac2=round(float(((p[a] / o[a] >= .5) & (p[a] / o[a] <= 2)).mean()), 3) if a.any() else None, r=round(float(np.corrcoef(p, o)[0, 1]), 3) if len(p) > 2 and p.std() > 0 and o.std() > 0 else None)
def pair(a, b, tol=1e-6):
    """Match two lists of readings by position. Refuses different units or places instead of guessing."""
    if len(a) != len(b): raise ValueError('position lists differ in length')
    for p, q in zip(a, b):
        if p['unit'] != q['unit']: raise ValueError(f"unit mismatch: {p['unit']} and {q['unit']}")
        if max(abs(p[k] - q[k]) for k in 'xyz') > tol: raise ValueError('position mismatch')
    return [p['v'] for p in a], [q['v'] for q in b]
def interp(m, x, y, z):
    p = np.array([x, y, z]); i = np.floor(p).astype(int); f = p - i; v = m[:, i[0]:i[0]+2, i[1]:i[1]+2, i[2]:i[2]+2]
    w = np.einsum('i,j,k->ijk', *[np.array([1 - t, t]) for t in f]); ok = np.isfinite(v[0]); return (np.where(ok, v, 0) * w).sum((1, 2, 3)) / (w * ok).sum() if (w * ok).sum() > .3 else np.full(4, np.nan)
def rough(af):
    """Roughness length from the two lowest MEASURED inflow heights above 0.01 m, log law. Not fitted to the results."""
    (a, u), (b, v) = [(h, x) for h, x in af[:, :2] if h >= .01][:2] if len(af) > 20 else [af[1, :2], af[3, :2]]; s = (v - u) / np.log(b / a); return float(a * np.exp(-u / s))
def solve(s, zs, prof, uref, scale, z0, turb, size, up=.06, through=(3, 6), threads=4):
    """turb: (height, rms per component) as measured in the tunnel. size: building height, sets the eddy size."""
    nx, ny, nz = s.shape; u = np.interp(zs, *prof) / uref * up; u[0] = 0; q = np.interp(zs, *turb) / uref * up; q[0] = 0; ft = nx / up
    m, log = run(s, u, int(sum(through) * ft), int(through[0] * ft), 10, TAU, .12, 0, 0, threads, z0=z0 / scale, rms=q, eddy=size / scale); m = m / up; m[:, s] = np.nan; return m, log
if __name__ == '__main__' and sys.argv[1] == 'A':
    n = int(sys.argv[2]); b = .08; dx = b / n; cx, cy = int(5 * n), int(4.5 * n); s = np.zeros((int(14 * n), 2 * cy, int(6 * n) + 2), bool); s[:, :, 0] = True
    X = (np.arange(s.shape[0]) + .5 - cx) * dx; Y = (np.arange(s.shape[1]) + .5 - cy) * dx; Z = (np.arange(s.shape[2]) - .5) * dx
    s[np.ix_(abs(X) < b / 2, abs(Y) < b / 2, Z < 2 * b)] = True
    _, af = table('AF_caseA.csv'); af = np.array(af, float); UH = float(np.interp(.16, af[:, 0], af[:, 1])); m, log = solve(s, Z, (af[:, 0], af[:, 1]), UH, dx, rough(af), (af[:, 0], np.sqrt(2 / 3 * af[:, 5])), 2 * b)
    _, r = table('RS-caseA.csv'); r = np.array(r, float); at = lambda q: interp(m, q[1] / dx + cx - .5, q[2] / dx + cy - .5, q[3] / dx + .5)
    P = np.array([at(q) for q in r]); O = r[:, 4:7] / UH; prof = np.interp(r[:, 3], af[:, 0], af[:, 1]) / UH; sp = lambda a: np.linalg.norm(a[:, :3], axis=1)
    out = dict(case='AIJ A, isolated 1:1:2 block', cellsPerWidth=n, shape=list(s.shape), steps=log[-1]['step'], seconds=log[-1]['seconds'], inflow='measured mean profile, synthetic turbulence with the measured intensity', ground='rough-wall stress', z0=rough(af), U=score(P[:, 0], O[:, 0]), V=score(P[:, 1], O[:, 1]), W=score(P[:, 2], O[:, 2]), speed=score(sp(P), sp(O)),
        baselineProfileOnly=dict(U=score(prof, O[:, 0]), speed=score(prof, sp(O))), planes={k: score(sp(P[q]), sp(O[q])) for k, q in dict(centre=r[:, 2] == 0, near_ground=np.isclose(r[:, 3], .01) & (r[:, 2] != 0), z0625H=np.isclose(r[:, 3], .1) & (r[:, 2] != 0)).items()},
        points=[[*map(float, q[1:4]), *np.round(o, 3).tolist(), *[None if np.isnan(v) else round(float(v), 3) for v in p[:3]]] for q, o, p in zip(r, O, P)])
    g = [(x, interp(m, x / dx + cx - .5, cy - .5, .01 / dx + .5)[0]) for x in np.arange(.045, .4, .005)]; out['reattachmentXoverB'] = round(next((x for (x, u) in g if u > 0), np.nan) / b, 2)
    o0 = sorted((q[1], q[4]) for q in r if q[2] == 0 and q[3] == .01 and q[1] > .04); k = next(i for i in range(1, len(o0)) if o0[i][1] > 0); (xa, ua), (xb, ub) = o0[k-1], o0[k]; out['measuredZeroCrossingXoverB'] = round((xa - ua * (xb - xa) / (ub - ua)) / b, 2)
    Path('cache').mkdir(exist_ok=True); Path(f'results/aij-A-{n}.json').write_text(json.dumps(out)); np.savez_compressed(f'cache/aijA-{n}.npz', m=m.astype(np.float16)); print({k: v for k, v in out.items() if k != 'points'}, flush=True)
if __name__ == '__main__' and sys.argv[1] == 'C':
    n, wd, cb, sign = int(sys.argv[2]), float(sys.argv[3]), sys.argv[4], int(sys.argv[5]); D = .2; dx = D / n; a = np.radians(wd) * sign
    cx, cy = int(5.5 * n), int(5.5 * n); s = np.zeros((int(14 * n), 2 * cy, int(5 * n) + 2), bool); s[:, :, 0] = True
    A, B = np.meshgrid((np.arange(s.shape[0]) + .5 - cx) * dx, (np.arange(s.shape[1]) + .5 - cy) * dx, indexing='ij'); x = A * np.cos(a) - B * np.sin(a); y = A * np.sin(a) + B * np.cos(a); Z = (np.arange(s.shape[2]) - .5) * dx
    for i in (-1, 0, 1):
        for j in (-1, 0, 1): h = D * (int(cb[0]) if i == j == 0 else 1); s |= ((abs(x - .4 * i) < D / 2) & (abs(y - .4 * j) < D / 2))[..., None] & (Z < h)[None, None]
    _, af = table('AF_caseC.csv'); af = np.array(af, float); UH = float(np.interp(D, af[:, 0], af[:, 1])); m, log = solve(s, Z, (af[:, 0], af[:, 1]), UH, dx, rough(af), (af[:, 0], af[:, 2] * .8), D, through=(3, 5))
    _, r = table('RS_caseC.csv'); r = [q for q in r if float(q[1]) == wd and q[2] == cb]; P, V = [], []   # thermistors read scalar speed: P = sqrt(mean u^2) is close to it, V leaves the fluctuations out
    for q in r:
        px, py = float(q[3]), float(q[4]); p = interp(m, (px * np.cos(a) + py * np.sin(a)) / dx + cx - .5, (-px * np.sin(a) + py * np.cos(a)) / dx + cy - .5, .02 / dx + .5); P.append(np.sqrt((p**2).sum())); V.append(np.linalg.norm(p[:3]))
    O = [float(q[6]) / UH for q in r]; base = float(np.interp(.02, af[:, 0], af[:, 1])) / UH
    out = dict(case='AIJ C, 3 x 3 blocks', windDeg=wd, centre=cb, sign=sign, cellsPerD=n, z0=rough(af), shape=list(s.shape), steps=log[-1]['step'], seconds=log[-1]['seconds'], speed=score(P, O), speedOfMeanVector=score(V, O), baselineProfileOnly=score([base] * len(O), O), points=[[float(q[3]), float(q[4]), round(o, 3), None if np.isnan(p) else round(float(p), 3)] for q, o, p in zip(r, O, P)])
    Path(f'results/aij-C-{int(wd)}-{cb}-{"p" if sign > 0 else "m"}-{n}.json').write_text(json.dumps(out)); print({k: v for k, v in out.items() if k != 'points'}, flush=True)
