"""Lid-driven cavity at Re 100 against Ghia, Ghia & Shin (1982), J. Comput. Phys. 48, Table I and II."""
import sys, json, numpy as np
sys.path.insert(0, 'lab'); from flow import run
Y = [.0547,.0625,.0703,.1016,.1719,.2813,.4531,.5,.6172,.7344,.8516,.9531,.9609,.9688,.9766]
U = [-.03717,-.04192,-.04775,-.06434,-.10150,-.15662,-.21090,-.20581,-.13641,.00332,.23151,.68717,.73722,.78871,.84123]
n = int(sys.argv[1]); u = .1; L = n                     # n fluid cells between the walls
s = np.zeros((n + 2, 1, n + 2), np.uint8); s[0] = s[-1] = 1; s[:, :, 0] = s[:, :, -1] = 1
tau = .5 + 3 * u * L / 100; steps = int(25 * L / u)
m, log = run(s, np.zeros(n + 2), steps, steps - 10, 10, tau, 0, 2, u, threads=2)
z = (np.arange(n) + .5) / n; prof = (m[0, n // 2, 0, 1:-1] + m[0, n // 2 + 1, 0, 1:-1]) / 2 / u if n % 2 == 0 else m[0, n // 2 + 1, 0, 1:-1] / u
got = np.interp(Y, z, prof); d = got - U
r = dict(case='cavity Re 100', cells=n, steps=steps, rmse=round(float(np.sqrt((d**2).mean())), 5), worst=round(float(abs(d).max()), 5), umin=round(float(prof.min()), 5), ghia_umin=-.2109, massDrift=abs(log[-1]['mass'] / log[0]['mass'] - 1), seconds=log[-1]['seconds'])
json.dump(r, open(f'results/cavity-{n}.json', 'w'), indent=1); print(r)
