// The browser solver, tested headless: cavity against Ghia et al. (1982), then mass balance and grid dependence behind one block.
import { writeFileSync } from 'node:fs'
import { Flow2D } from '../flow2d.mjs'
const Y = [.0547,.0625,.0703,.1016,.1719,.2813,.4531,.5,.6172,.7344,.8516,.9531], G = [-.03717,-.04192,-.04775,-.06434,-.1015,-.15662,-.2109,-.20581,-.13641,.00332,.23151,.68717]
function cavity(n) { const u = .1, f = new Flow2D(n + 2, n + 2, { u, tau: .5 + 3 * u * n / 100, cs: 0, mode: 'cavity' }); f.solid.forEach((_, k) => { const i = k % (n + 2), j = Math.floor(k / (n + 2)); if (!i || !j || i > n || j > n) f.solid[k] = 1 }); f.step(20 * n / u, false)
  const d = Y.map((y, k) => { const p = y * n + .5, i = (n + 1) / 2, a = Math.floor(p), h = p - a, at = j => (f.ux[j * f.nx + Math.floor(i)] + f.ux[j * f.nx + Math.ceil(i)]) / 2; return (at(a) * (1 - h) + at(a + 1) * h) / u - G[k] }); return { cells: n, rmse: +Math.sqrt(d.reduce((s, x) => s + x * x, 0) / d.length).toFixed(4) } }
function block(H) { const nx = 16 * H, ny = 6 * H, f = new Flow2D(nx, ny, { inflow: z => (z / H / 1.5) ** .22 }); f.setSolid((i, j) => i >= 4 * H && i < 5 * H && j <= H); const t = performance.now(), ft = nx / f.u; f.step(Math.round(2 * ft), false); f.step(Math.round(3 * ft)); let L = null
  for (let i = 5 * H + 1; i < nx - 2; i++) if (f.mx[nx + i] < 0) L = (i - 5 * H) / H
  return { cellsPerHeight: H, steps: f.steps, wakeLengthOverH: L, fluxOutOverIn: +(f.flux(nx - 3) / f.flux(2)).toFixed(4), fluxMidOverIn: +(f.flux(4 * H + 2) / f.flux(2)).toFixed(4), mlups: +(nx * ny * f.steps / 1e3 / (performance.now() - t)).toFixed(1) } }
const r = { solver: 'D2Q9 regularised, browser code', cavityRe100: [cavity(24), cavity(48)], block: [block(8), block(14)], note: 'two-dimensional numerical checks, no measurement involved' }
writeFileSync(new URL('../results/flow2d.json', import.meta.url), JSON.stringify(r, null, 1)); console.log(JSON.stringify(r))
