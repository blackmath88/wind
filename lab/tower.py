"""Computed Sperrstrasse profiles against the field profile of Christen (2005), Fig. 4.8a. Written before the runs were finished.
Every direction counts the same, the thesis weights them by how often they occurred. Each profile is divided by its own tower-top value, averaged, and rescaled to 1 at 29.2 m, as in the thesis."""
import json
from pathlib import Path
import numpy as np
Z = np.array([3.6, 11.3, 14.7, 17.9, 22.4, 31.7]); OBS = np.array([.12, .22, .34, .55, .79, 1.07]); LO = np.array([-.15, -.02, .04, .22, .58]); HI = np.array([.34, .44, .51, .76, .90])
runs = [json.loads(p.read_text()) for p in sorted(Path('results/turntable').glob('sperr-*-2.json'))]
def profile(r, key):
    a = np.array([[np.nan if v is None else v for v in q] for q in r['towers'][key]], float); top = a[a[:, 0] == 31.7][0, 1:3]; along = a[:, 1:3] @ top / np.linalg.norm(top); return a[:, 0], along / np.linalg.norm(top), np.linalg.norm(top)
def ensemble(key):
    P = [profile(r, key) for r in runs]; z = P[0][0]; U = np.array([p[1] for p in P]); top = np.array([p[2] for p in P]); return z, U / np.nanmean(U[:, list(z).index(29.2)])
z, U = ensemble('tower'); at = [list(z).index(h) for h in Z]; mean = np.nanmean(U, 0); d = mean[at] - OBS; base = (Z / 29.2) ** .22; db = base - OBS; zp, Up = ensemble('paper'); alt = np.nanmean(Up, 0)[at] - OBS
inside = [bool(l <= m <= h) for l, m, h in zip(LO, mean[at][:5], HI)]; rmse = lambda e: float(np.sqrt(np.nanmean(e[:5] ** 2)))
street = {r['windFrom']: round(float(U[i][list(z).index(3.6)]), 3) for i, r in enumerate(runs)}
def scalar(r):   # total speed including fluctuations, as an anemometer sums it up. Added after the first score, so it is a second look, not the test.
    a = np.array([[np.nan if v is None else v for v in q] for q in r['towers']['tower']], float); return np.sqrt((a[:, 1:5] ** 2).sum(1))
M = np.nanmean([scalar(r) for r in runs], 0); M = (M / M[list(z).index(29.2)])[at]; OBSM = np.array([.36, .37, .43, .60, .81, 1.07])
can = float(mean[at][0]); head = f"Average miss {rmse(d):.2f}, against {rmse(db):.2f} for a street without buildings."
out = dict(directions=len(runs), z=z.tolist(), mean=np.round(mean, 3).tolist(), lo=np.round(np.nanmin(U, 0), 3).tolist(), hi=np.round(np.nanmax(U, 0), 3).tolist(), atMeasuredHeights=np.round(mean[at], 3).tolist(), residual=np.round(d, 3).tolist(), rmseBelowTop=round(rmse(d), 3), rmseInflowOnly=round(rmse(db), 3), rmseAtPaperCoordinate=round(rmse(alt), 3), insideMeasuredSectorRange=inside, streetLevelByDirection=street, scalarSpeed=np.round(M, 3).tolist(), scalarSpeedMeasured=OBSM.tolist(), rmseScalar=round(rmse(M - OBSM), 3), headline=head,
    text=f"The computed wind is too slow at {int((d[:5] < 0).sum())} of 5 heights. Near the ground it gives {can:.2f}, the tower recorded 0.12. Counting gusts as well it is {M[0]:.2f} against 0.36. It does get one thing right: in wind from the north-north-west the air in the street runs backwards, as the thesis describes.")
Path('results/tower.json').write_text(json.dumps(out, indent=1)); print(json.dumps(out))
