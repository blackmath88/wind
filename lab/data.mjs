import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
const at = f => new URL('../' + f, import.meta.url)
export const json = f => JSON.parse(readFileSync(at(f), 'utf8'))
export const blob = (f, T) => { const b = gunzipSync(readFileSync(at(f))); return new T(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)) }
/** Roof lookup for the frozen 01 scene: flat footprints, tested point by point, no canvas needed. */
export function flatRoofs(buildings) {
  const grid = new Map()
  for (const [roof, , rings] of buildings) {
    const xs = rings[0].map(p => p[0]), zs = rings[0].map(p => p[1]), b = { roof, rings }
    for (let i = Math.floor(Math.min(...xs) / 20); i <= Math.max(...xs) / 20; i++) for (let j = Math.floor(Math.min(...zs) / 20); j <= Math.max(...zs) / 20; j++) { const k = i + ',' + j; grid.has(k) ? grid.get(k).push(b) : grid.set(k, [b]) }
  }
  const inside = (x, z, rings) => { let c = false; for (const r of rings) for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [a, b] = r[i], [d, e] = r[j]; if (b > z !== e > z && x < (d - a) * (z - b) / (e - b) + a) c = !c } return c }
  return (x, z) => { let m = 0; for (const b of grid.get(Math.floor(x / 20) + ',' + Math.floor(z / 20)) ?? []) if (b.roof > m && inside(x, z, b.rings)) m = b.roof; return m }
}
