"""Does the 01 idea work? Upwind sightlines and obstruction angle against MEASURED speeds in AIJ case C."""
import csv, json, numpy as np
r = list(csv.reader(open('data/aij/RS_caseC.csv', encoding='utf-8-sig')))[1:]; D = .2
def rank(v): v = np.asarray(v, float); o = np.sort(v); return (np.searchsorted(o, v, 'left') + np.searchsorted(o, v, 'right') - 1) / 2
def rho(a, b): a, b = rank(a), rank(b); return float(np.corrcoef(a, b)[0, 1]) if a.std() and b.std() else None
def height(x, y, cb):
    i, j = np.round(x / .4), np.round(y / .4); inside = (abs(x - .4 * i) < D / 2 - 1e-9) & (abs(y - .4 * j) < D / 2 - 1e-9) & (abs(i) < 2) & (abs(j) < 2); return np.where(inside, np.where((i == 0) & (j == 0), cb * D, D), 0)
def desc(x, y, deg, sign, cb, reach=5, half=12):
    op, ang = [], []
    for o in np.linspace(-half, half, 5):
        a = np.radians(sign * deg + o); d = np.arange(.05, reach, .05) * D; h = height(x - d * np.cos(a), y - d * np.sin(a), cb) - .02
        op.append(h.max() <= 0); ang.append(max(0, np.degrees(np.arctan2(h, d).max())))
    return np.mean(op), -np.mean(ang)
res = []
if __name__ != "__main__": r = []
for wd in ("0", "22.5", "45") if __name__ == "__main__" else ():
    for cb in ('0D', '1D', '2D'):
        q = [t for t in r if float(t[1]) == float(wd) and t[2] == cb]; v = np.array([float(t[6]) for t in q]) / 2.434   # approach flow measured at the same height, 0.02 m
        for sign in ((1,) if wd in ('0',) else (1, -1)):
            g = np.array([desc(float(t[3]), float(t[4]), float(wd), sign, int(cb[0])) for t in q]); clear = g[:, 0] >= .8; blocked = g[:, 0] <= .2   # at most one of five lines open
            none = g[:, 0] == 0
            res.append(dict(wind=float(wd), centre=cb, sign=sign, n=len(q), nNoneOf5=int(none.sum()), noneOf5FasterThanApproach=int((v[none] > 1).sum()), rhoOpen=rho(g[:, 0], v), rhoAngle=rho(g[:, 1], v), medianClear=float(np.median(v[clear])) if clear.any() else None, medianBlocked=float(np.median(v[blocked])) if blocked.any() else None, nClear=int(clear.sum()), nBlocked=int(blocked.sum()),
                fasterThanApproachWhileBlocked=int((v[blocked] > 1).sum()),
                fastestBlocked=float(v[blocked].max()) if blocked.any() else None, blockedFasterThanMedianClear=float((v[blocked] > np.median(v[clear])).mean()) if clear.any() and blocked.any() else None))
for x in res: print({k: round(v, 3) if isinstance(v, float) else v for k, v in x.items()})
if __name__ == "__main__": json.dump(res, open('results/geometry-vs-tunnel.json', 'w'), indent=1)
