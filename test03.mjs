// node --test test03.mjs : fast checks of geometry, data contract, station record, leaf and live solver. No network, no browser.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { look, roofLookup, heading, spearman, DEFAULTS } from './geometry.mjs'
import { json, blob, flatRoofs } from './lab/data.mjs'
import { Flow2D } from './flow2d.mjs'
import { flight } from './src/leaf.js'
const city = json('data/city.json'), app = json('data/app.json'), raster = blob('data/roof.gz', Uint16Array), roof = roofLookup(raster, city.domain)
const box = (d, h, w = 60) => (x, z) => Math.abs(x) <= w && z <= -d && z >= -d - 10 ? h : 0      // a wall d metres north of a tree at 0/0
const tree = [0, 0, 0, 12]

test('bearings are "wind from", clockwise from north', () => {
  const near = (a, b) => a.forEach((v, i) => assert.ok(Math.abs(v - b[i]) < 1e-12)); near(heading(0), [0, -1]); near(heading(90), [1, 0]); near(heading(180), [0, 1]); near(heading(270), [-1, 0])
  near(heading(-15), heading(345))
})
test('sightlines on fixtures: open, blocked, low wall, distance', () => {
  assert.equal(look(tree, 0, () => 0).clear, 25)
  assert.equal(look(tree, 0, box(20, 30)).clear, 0); assert.equal(look(tree, 0, box(20, 30)).first.d, 20)
  assert.equal(look(tree, 180, box(20, 30)).clear, 25)
  assert.equal(look(tree, 0, box(20, 8)).clear, 15)                     // levels 6, 7.5, 9, 10.5, 12 m against an 8 m wall
  assert.ok(look(tree, 0, box(20, 30)).angle > look(tree, 0, box(60, 30)).angle + 15)      // the angle knows about distance, the count does not
  const far = box(150, 60, 200); assert.equal(look(tree, 0, far).clear, 25, 'a 60 m wall at 150 m is outside the 100 m reach'); assert.equal(look(tree, 0, far, { ...DEFAULTS, reach: 200 }).clear, 0)
})
test('outside the survey is unknown, never open ground', () => {
  const r = look([1200, 500, 0, 12], 90, roof); assert.ok(r.off); assert.ok(r.section.includes(null)); assert.equal(roof(1250, 500), null); assert.equal(roof(-1, 500), null)
})
test('01 regression: Krim-Linde BS016287 on the frozen scene and on measured roofs', () => {
  const s = json('data/scene01.json'), old = flatRoofs(s.buildings), t = s.trees.find(t => t.includes('BS016287')); const a = look(t, 221, old), b = look(t, 41, old)
  assert.equal(a.clear, 25); assert.equal(b.clear, 0); assert.equal(b.first.d, 25); assert.ok(Math.abs(b.first.above - 22.6) < .15)
  const n = city.trees.find(t => t[6] === 'BS016287'); assert.equal(look(n, 221, roof).clear, 25); assert.equal(look(n, 41, roof).clear, 0); assert.equal(look(n, 41, roof).first.d, 23)
})
test('station record: 131 rows, 14:00 CET, same numbers as station.csv', () => {
  const rows = readFileSync('station.csv', 'utf8').trim().split(/\r?\n/).slice(1); assert.equal(city.wind.length, 131); assert.equal(rows.length, 131)
  const w = city.wind.find(w => w[0].endsWith('13:00')); assert.equal(w[1], 221); assert.ok(Math.abs(w[2] - 51.1) < .05 && Math.abs(w[3] - 103.7) < .05)     // 13:00 UTC is 14:00 CET
  assert.equal(Math.max(...city.wind.map(w => w[3])), w[3]); assert.ok(city.wind.every(w => w[3] >= w[2] && w[1] >= 0 && w[1] <= 360))
})
test('scene contract', () => {
  assert.equal(city.version, 'rauschen-scene/1'); assert.equal(city.crs, 'EPSG:2056'); assert.deepEqual(city.origin, [2611000, 1269000]); for (const k of ['axes', 'units', 'datum', 'domain', 'epochs', 'inputs']) assert.ok(city[k], k)
  const [x0, z0, x1, z1] = city.domain; assert.equal(raster.length, (x1 - x0) * (z1 - z0)); assert.equal(city.start.length, city.buildings.length + 1); assert.equal(blob('data/mesh.gz', Uint16Array).length, city.start.at(-1) * 3)
  const ids = city.trees.map(t => t[6]); assert.equal(new Set(ids).size, ids.length); assert.ok(city.trees.every(t => t[3] >= 3 && t[3] <= 45 && t[0] >= 100 && t[0] < 1150))
  assert.equal(city.treeCandidates, city.trees.length + Object.values(city.omitted).reduce((a, b) => a + b))
})
const raw = blob('data/fields.gz', Int8Array)
test('computed fields: complete, labelled, no-data stays no-data', () => {
  assert.equal(app.version, 'rauschen-app/1'); let end = 0
  for (const f of app.fields) { const c = f.flat ? 2 : 4; assert.equal(f.offset, end); end += f.n * f.n * f.levels * c; for (const k of ['site', 'windFrom', 'cell', 'step', 'cx', 'cz', 'r']) assert.ok(f[k] !== undefined, k)
    const k = f.offset; assert.equal(raw[k], -128, 'the corner of the square lies outside the disc and must not read as calm') }
  assert.equal(raw.length, end)
})
test('every solver run carries its settings and conserves mass within 1 %', () => {
  for (const f of app.fields.filter(f => !f.flat)) { const r = json(`results/turntable/${f.site}-${String(f.windFrom).padStart(3, '0')}-${f.cell}.json`); assert.ok(r.meanFluxByPlane.every(q => Math.abs(q - 1) < .01)); for (const id in r.crowns) assert.ok(city.trees.some(t => t[6] === id), id) }
})
test('headless sweep and browser module agree on the same scene', () => {
  const g = json('results/geometry.json'); for (const [d, want] of [[221, g.measuredRoofs.at221], [41, g.measuredRoofs.at41]]) { const r = look(city.trees.find(t => t[6] === 'BS016287'), d, roof); assert.equal(r.clear, want.clear); assert.ok(Math.abs(r.angle - want.angle) < .06) }
  const row = g.byDirection.find(b => b.d === 220); const all = city.trees.map(t => look(t, 220, roof)); assert.equal(all.filter(r => r.clear === 25).length, row.open); assert.equal(all.filter(r => r.clear === 0).length, row.blocked)
})
test('leaf: same seed same path, ends at walls, ground or edge', () => {
  const field = { cx: 0, cz: 0, r: 100, sample: (x, y, z, o = []) => Math.hypot(x, z) > 100 || y > 60 ? null : (o[0] = .5, o[1] = 0, o[2] = 0, o[3] = .1, o) }, D = { ground: () => 0, roofAt: x => x > 30 && x < 40 ? 20 : 0 }
  const a = flight(field, D, [0, 10, 0], 4), b = flight(field, D, [0, 10, 0], 4), c = flight(field, D, [0, 10, 0], 5); assert.deepEqual(a.path, b.path); assert.notDeepEqual(a.path, c.path); assert.ok(['wall', 'ground', 'edge'].includes(a.end)); assert.ok(a.path.every(p => !(p[0] > 30 && p[0] < 40 && p[1] < 20)))
})
test('live solver: mass balance, and a wall leaves slower air behind it', () => {
  const f = new Flow2D(120, 40, { u: .08, tau: .51, inflow: z => (Math.max(z, .01) / 30) ** .22 }); f.setSolid((i, j) => i >= 40 && i < 46 && j <= 10); f.step(2500, false); f.step(1500, true)
  const mean = (i, j) => f.mx[j * 120 + i] / f.count; const q = i => { let s = 0; for (let j = 1; j < 39; j++) s += mean(i, j); return s }
  assert.ok(Math.abs(q(100) / q(20) - 1) < .03, `flux ${q(100) / q(20)}`); assert.ok(mean(50, 5) < .5 * mean(20, 5)); assert.equal(mean(42, 5), 0)
})
test('Spearman handles ties and constants', () => { assert.ok(Math.abs(spearman([1, 2, 3], [2, 4, 9]) - 1) < 1e-12); assert.equal(spearman([1, 1, 1], [1, 2, 3]), null); assert.ok(Math.abs(spearman([1, 2, 2, 3], [1, 2, 2, 3]) - 1) < 1e-12) })
test('01 is untouched', () => { assert.equal(createHash('sha256').update(readFileSync('Rauschen.html')).digest('hex'), '82071c3745cd2e5b9b10e313cee8b6da9ab346212d2093dbcf38a963d5a92df5') })
