import { Flow2D } from '../flow2d.mjs'
// One cell is one metre. After a change the flow settles for one and a half passes before the average starts.
let f, settle = 0, on = false, chunk = 12
const wall = tops => (i, j) => j > 0 && j - .5 < tops[i]
onmessage = ({ data: m }) => {
  if (m.type === 'start') { f = new Flow2D(m.nx, m.ny, { u: .1, tau: .503, cs: .17, inflow: z => (z / 30) ** .22 }); f.setSolid(wall(m.tops)); f.reset(); settle = f.steps + 1.5 * m.nx / f.u }
  if (m.type === 'walls') { f.setSolid(wall(m.tops)); settle = f.steps + 1.5 * m.nx / f.u }
  if (m.type === 'run') { if (m.on && !on) { on = true; loop() } on = m.on }
}
function loop() {
  if (!on || !f) return
  const t = performance.now(); f.step(chunk, f.steps >= settle); const ms = performance.now() - t; chunk = Math.max(4, Math.min(40, Math.round(chunk * 22 / Math.max(4, ms))))
  const ok = Number.isFinite(f.ux[f.nx * 20 + (f.nx >> 1)]); if (!ok) { f.reset(); settle = f.steps + 1.5 * f.nx / f.u }
  const c = 1 / f.u, n = f.count, ux = f.ux.map(v => v * c), uy = f.uy.map(v => v * c), mx = n ? Float32Array.from(f.mx, v => v * c / n) : null, my = n ? Float32Array.from(f.my, v => v * c / n) : null
  postMessage({ ux, uy, mx, my, passes: n * f.u / f.nx, settling: Math.max(0, (settle - f.steps) * f.u / f.nx / 1.5), steps: f.steps, restarted: !ok }, [ux.buffer, uy.buffer, ...(n ? [mx.buffer, my.buffer] : [])]); setTimeout(loop, 4)
}
