// Renderer-independent geometry, shared by the browser and the headless sweep.
// Local frame: x east, z south, metres. Bearings are "wind from", clockwise from grid north.
export const DEFAULTS = { half: 12, rays: 5, levels: [4, 5, 6, 7, 8].map(l => l / 8), reach: 100, step: 1 }
export const heading = deg => { const a = deg * Math.PI / 180; return [Math.sin(a), -Math.cos(a)] }   // unit vector pointing upwind

/** Roof lookup on the 1 m raster. Returns metres, 0 for no roof, null outside the surveyed domain. */
export function roofLookup(raster, [x0, z0, x1, z1]) {
  const w = x1 - x0
  return (x, z) => x < x0 || z < z0 || x >= x1 || z >= z1 ? null : raster[Math.floor(z - z0) * w + Math.floor(x - x0)] / 10
}
/** Sightlines from a crown into the wind. Geometry only: says nothing about speed.
 *  clear/total: lines that pass above every roof. angle: mean over the fan of the steepest roof seen from the crown centre, degrees above horizontal.
 *  first: nearest roof on the centre line. tallest: the roof that fills the largest angle there. off: part of the fan leaves the survey. */
export function look([x, z, base, height], deg, roofAt, o = DEFAULTS) {
  const mid = base + height * .75, section = []
  let clear = 0, sum = 0, first = null, tallest = null, off = false
  for (let r = 0; r < o.rays; r++) {
    const offset = o.rays === 1 ? 0 : -o.half + 2 * o.half * r / (o.rays - 1), [ux, uz] = heading(deg + offset)
    let top = -Infinity, steep = 0
    for (let d = o.step; d <= o.reach + 1e-9; d += o.step) {
      const roof = roofAt(x + d * ux, z + d * uz)
      if (roof === null) { off = true; if (Math.abs(offset) < 1e-9) section.push(null); continue }
      if (roof > top) top = roof
      const angle = roof > mid ? Math.atan2(roof - mid, d) * 180 / Math.PI : 0
      if (angle > steep) steep = angle
      if (Math.abs(offset) < 1e-9) {
        section.push(roof)
        if (roof > 0) { first ??= { d, above: roof - base }; if (!tallest || angle > tallest.angle) tallest = { d, above: roof - base, angle } }
      }
    }
    for (const l of o.levels) if (base + height * l > top) clear++
    sum += steep
  }
  return { clear, total: o.rays * o.levels.length, angle: sum / o.rays, section, first, tallest, off }
}
export function rank(v) {
  const idx = v.map((_, i) => i).sort((a, b) => v[a] - v[b]), r = Array(v.length)
  for (let i = 0; i < idx.length;) { let j = i; while (j + 1 < idx.length && v[idx[j + 1]] === v[idx[i]]) j++; for (let k = i; k <= j; k++) r[idx[k]] = (i + j) / 2; i = j + 1 }
  return r
}
export function spearman(a, b) {
  const x = rank(a), y = rank(b), m = (a.length - 1) / 2; let p = 0, q = 0, s = 0
  x.forEach((u, i) => { p += (u - m) * (y[i] - m); q += (u - m) ** 2; s += (y[i] - m) ** 2 }); return q && s ? p / Math.sqrt(q * s) : null
}
