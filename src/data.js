import city from '../data/city.json'
import roofB from '../data/roof.gz'
import ownerB from '../data/owner.gz'
import meshB from '../data/mesh.gz'
import terrainB from '../data/terrain.gz'
import app from '../data/app.json'
import fieldsB from '../data/fields.gz'
import { roofLookup } from '../geometry.mjs'
const bytes = s => Uint8Array.from(atob(s), c => c.charCodeAt(0))
const inflate = async s => new Response(new Blob([bytes(s)]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
export { city, app }
export async function load() {
  const [roof, owner, mesh, ter, fld] = await Promise.all([roofB, ownerB, meshB, terrainB, fieldsB].map(inflate))
  const own = new Uint16Array(owner), terrain = new Int16Array(ter), field = new Int8Array(fld), [x0, z0, x1, z1] = city.domain
  const ground = (x, z) => { const a = Math.max(0, Math.min(249.999, x / 5)), b = Math.max(0, Math.min(179.999, (z - z0) / 5)), i = Math.floor(a), j = Math.floor(b), f = a - i, g = b - j, k = j * 251 + i; return ((terrain[k] * (1 - f) + terrain[k + 1] * f) * (1 - g) + (terrain[k + 251] * (1 - f) + terrain[k + 252] * f) * g) / 10 }
  const ownerAt = (x, z) => x < x0 || z < z0 || x >= x1 || z >= z1 ? 0 : own[Math.floor(z - z0) * (x1 - x0) + Math.floor(x - x0)]
  return { roofAt: roofLookup(new Uint16Array(roof), city.domain), ownerAt, ground, mesh: new Uint16Array(mesh), terrain, fields: app.fields.map(f => makeField(f, field)) }
}
/** A computed air volume on a world-aligned grid. Returns null outside the disc, inside walls and above the top. Never zero for "unknown". */
function makeField(f, all) {
  const { n, levels, step, cx, cz, r, offset, flat } = f, c = flat ? 2 : 4, d = all.subarray(offset, offset + n * n * levels * c), half = (n - 1) / 2
  const at = (i, j, k) => ((k * n + j) * n + i) * c
  return { ...f, sample(x, y, z, out) {                       // y is height above ground
    const a = (x - cx) / step + half, b = (z - cz) / step + half, h = flat ? 0 : Math.max(0, y / step - .5); if ((x - cx) ** 2 + (z - cz) ** 2 > r * r || a < 0 || b < 0 || a >= n - 1 || b >= n - 1 || (!flat && h >= levels - 1)) return null
    const i = Math.floor(a), j = Math.floor(b), k = Math.floor(h), p = a - i, q = b - j, s = h - k; let W = 0, u = 0, v = 0, w = 0, e = 0
    for (let m = 0; m < (flat ? 4 : 8); m++) { const t = (m & 1 ? p : 1 - p) * (m & 2 ? q : 1 - q) * (m & 4 ? s : 1 - s), o = at(i + (m & 1), j + (m >> 1 & 1), k + (m >> 2)); if (d[o] === -128 || !t) continue; W += t; u += t * d[o]; v += t * d[o + 1]; if (!flat) { w += t * d[o + 2]; e += t * d[o + 3] } }
    if (W < .5) return null
    out ??= []; const g = 1 / (W * 50); out[0] = u * g; out[1] = w * g; out[2] = v * g; out[3] = e * g; return out } }
}
