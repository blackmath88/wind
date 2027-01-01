// Live two-dimensional flow (D2Q9 lattice Boltzmann, regularised collision, Smagorinsky). Runs in the browser and in Node.
// Row j = 0 is the ground or bottom wall. Values are in units of the reference inflow speed after mean().
const CX = [0, 1, 0, -1, 0, 1, -1, -1, 1], CY = [0, 0, 1, 0, -1, 1, 1, -1, -1], W = [4/9, 1/9, 1/9, 1/9, 1/9, 1/36, 1/36, 1/36, 1/36]
export class Flow2D {
  /** mode 'wind': inlet left, outlet right, slip top, ground bottom. mode 'cavity': closed box whose top wall moves. */
  constructor(nx, ny, { u = .08, tau = .505, cs = .16, inflow = () => 1, mode = 'wind' } = {}) {
    Object.assign(this, { nx, ny, u, tau, cs, mode }); const n = this.n = nx * ny
    this.a = new Float32Array(9 * n); this.b = new Float32Array(9 * n); this.ux = new Float32Array(n); this.uy = new Float32Array(n); this.rho = new Float32Array(n)
    this.mx = new Float64Array(n); this.my = new Float64Array(n); this.count = 0; this.steps = 0; this.solid = new Uint8Array(n)
    this.inlet = Float32Array.from({ length: ny }, (_, j) => mode === 'wind' && j ? inflow(j - .5) * u : 0); this.reset()
  }
  eq(q, r, x, y) { const c = 3 * (CX[q] * x + CY[q] * y); return W[q] * r * (1 + c + .5 * c * c - 1.5 * (x * x + y * y)) }
  reset() { for (let j = 0; j < this.ny; j++) for (let i = 0; i < this.nx; i++) { const k = j * this.nx + i; this.ux[k] = this.solid[k] ? 0 : this.inlet[j]; this.uy[k] = 0; this.rho[k] = 1; for (let q = 0; q < 9; q++) this.a[q * this.n + k] = this.b[q * this.n + k] = this.eq(q, 1, this.ux[k], 0) } this.clear(); this.steps = 0 }
  clear() { this.mx.fill(0); this.my.fill(0); this.count = 0 }
  /** New walls. The old average no longer belongs to this geometry, so it is thrown away. */
  setSolid(f) { for (let j = 0; j < this.ny; j++) for (let i = 0; i < this.nx; i++) { const k = j * this.nx + i, s = f(i, j) ? 1 : 0; if (this.solid[k] && !s) for (let q = 0; q < 9; q++) this.a[q * this.n + k] = this.eq(q, 1, 0, 0); this.solid[k] = s; if (s) this.ux[k] = this.uy[k] = 0 } this.clear() }
  step(times = 1, average = true) {
    const { nx, ny, n, solid, ux, uy, rho, mx, my } = this, cavity = this.mode === 'cavity', K = 18 * Math.SQRT2 * this.cs ** 2, t0 = this.tau, lid = cavity ? 6 * this.u / 36 : 0
    for (let s = 0; s < times; s++) {
      const a = this.a, b = this.b, n2 = 2 * n, n3 = 3 * n, n4 = 4 * n, n5 = 5 * n, n6 = 6 * n, n7 = 7 * n, n8 = 8 * n
      for (let j = 0; j < ny; j++) {
        const up = j + 1 < ny ? nx : -j * nx, dn = j ? -nx : (ny - 1) * nx, top = j === ny - 1
        for (let i = cavity ? 0 : 1, end = cavity ? nx : nx - 1; i < end; i++) {
          const k = j * nx + i, e = i + 1 < nx ? 1 : 1 - nx, w = i ? -1 : nx - 1
          const g0 = a[k], g1 = a[n + k + w], g2 = a[n2 + k + dn], g3 = a[n3 + k + e], g4 = a[n4 + k + up], g5 = a[n5 + k + w + dn], g6 = a[n6 + k + e + dn], g7 = a[n7 + k + e + up], g8 = a[n8 + k + w + up]
          if (top && !cavity) { b[k] = g0; b[n + k] = g1; b[n2 + k] = g4; b[n3 + k] = g3; b[n4 + k] = g2; b[n5 + k] = g8; b[n6 + k] = g7; b[n7 + k] = g6; b[n8 + k] = g5; ux[k] = ux[k - nx]; continue }
          if (j === 0 || solid[k]) { const l = top ? lid : 0; b[k] = g0; b[n + k] = g3 + 4 * l; b[n2 + k] = g4; b[n3 + k] = g1 - 4 * l; b[n4 + k] = g2; b[n5 + k] = g7 + l; b[n6 + k] = g8 - l; b[n7 + k] = g5 - l; b[n8 + k] = g6 + l; continue }
          const r = g0 + g1 + g2 + g3 + g4 + g5 + g6 + g7 + g8, x = (g1 - g3 + g5 - g6 - g7 + g8) / r, y = (g2 - g4 + g5 + g6 - g7 - g8) / r
          const X = 3 * x, Y = 3 * y, q = 1 - 1.5 * (x * x + y * y), A = r / 9, D = r / 36, P = X + Y, M = X - Y
          const f1 = A * (q + X + .5 * X * X), f3 = A * (q - X + .5 * X * X), f2 = A * (q + Y + .5 * Y * Y), f4 = A * (q - Y + .5 * Y * Y), f5 = D * (q + P + .5 * P * P), f7 = D * (q - P + .5 * P * P), f8 = D * (q + M + .5 * M * M), f6 = D * (q - M + .5 * M * M)
          const d5 = g5 - f5, d6 = g6 - f6, d7 = g7 - f7, d8 = g8 - f8, dd = d5 + d6 + d7 + d8, xx = g1 - f1 + g3 - f3 + dd, yy = g2 - f2 + g4 - f4 + dd, xy = d5 - d6 + d7 - d8
          const keep = 1 - 2 / (t0 + Math.sqrt(t0 * t0 + K * Math.sqrt(xx * xx + yy * yy + 2 * xy * xy) / r)), h = keep * .5, t = (xx + yy) / 3
          b[k] = 4 * A * q - 4 * h * t; const hx = h * (xx - t), hy = h * (yy - t), d = keep * .125
          b[n + k] = f1 + hx; b[n3 + k] = f3 + hx; b[n2 + k] = f2 + hy; b[n4 + k] = f4 + hy
          const o = d * (xx + yy - t), v = 2 * d * xy; b[n5 + k] = f5 + o + v; b[n7 + k] = f7 + o + v; b[n6 + k] = f6 + o - v; b[n8 + k] = f8 + o - v
          ux[k] = x; uy[k] = y; rho[k] = r
        }
      }
      if (!cavity) for (let j = 0; j < ny; j++) {
        const l = j * nx, p = l + 1, o = l + nx - 1, m = o - 1
        for (let q = 0; q < 9; q++) { b[q * n + l] = this.eq(q, rho[p] || 1, this.inlet[j], 0); b[q * n + o] = b[q * n + m] - this.eq(q, rho[m], ux[m], uy[m]) + this.eq(q, 1, ux[m], uy[m]) }
        ux[l] = this.inlet[j]; ux[o] = ux[m]; uy[o] = uy[m]
      }
      this.a = b; this.b = a; this.steps++
      if (average) { for (let k = 0; k < n; k++) { mx[k] += ux[k]; my[k] += uy[k] } this.count++ }
    }
  }
  /** Bilinear sample at cell coordinates. Returns [u, v] in units of the reference speed, or null inside walls and outside the box. */
  at(x, y, mean = false) {
    const i = Math.floor(x), j = Math.floor(y); if (i < 0 || j < 0 || i + 1 >= this.nx || j + 1 >= this.ny || this.solid[Math.round(y) * this.nx + Math.round(x)]) return null
    const X = mean ? this.mx : this.ux, Y = mean ? this.my : this.uy, c = this.u * (mean ? this.count || 1 : 1), f = x - i, h = y - j, k = j * this.nx + i
    const m = A => ((A[k] * (1 - f) + A[k + 1] * f) * (1 - h) + (A[k + this.nx] * (1 - f) + A[k + this.nx + 1] * f) * h) / c; return [m(X), m(Y)]
  }
  flux(i) { let s = 0; for (let j = 1; j < this.ny - 1; j++) if (!this.solid[j * this.nx + i]) s += this.mx[j * this.nx + i] / (this.count || 1); return s / this.u }
}
