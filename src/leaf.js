// Leaves in a computed mean flow. Mean velocity and fluctuation size come from the solver, the flutter and sinking are drawn.
export const UREF = 8, SINK = .55
const rng = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 }
const gauss = r => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(6.28318 * r())
/** Whole flight at a fixed time step, so the same seed always gives the same path. */
export function flight(field, D, [x, y, z], seed, { limit = 120, dt = .05 } = {}) {
  const r = rng(seed), path = [[x, y, z]], e = [0, 0, 0], v = [], keep = Math.exp(-dt / 2); let end = 'time', speed = 0
  for (let t = 0; t < limit; t += dt) {
    const g = D.ground(x, z), h = y - g; if (h <= .12) { end = 'ground'; break }
    if (!field.sample(x, Math.max(h, .5), z, v)) { end = Math.hypot(x - field.cx, z - field.cz) > field.r - 1 ? 'edge' : 'wall'; break }
    const s = v[3] * UREF / Math.sqrt(3) * Math.sqrt(1 - keep * keep); for (let i = 0; i < 3; i++) e[i] = e[i] * keep + s * gauss(r)
    const nx = x + (v[0] * UREF + e[0]) * dt, ny = y + (v[1] * UREF + e[1] - SINK) * dt, nz = z + (v[2] * UREF + e[2]) * dt
    if (D.roofAt(nx, nz) > ny) { end = 'wall'; break }
    speed = Math.max(speed, Math.hypot(nx - x, ny - y, nz - z) / dt); x = nx; y = Math.max(ny, D.ground(nx, nz)); z = nz; path.push([x, y, z])
  }
  return { path, end, dt, speed }
}
