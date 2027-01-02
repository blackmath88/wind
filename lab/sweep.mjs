// node lab/sweep.mjs : geometry of every crown over 36 directions, and how fragile it is. Deterministic, no random numbers.
import { writeFileSync } from 'node:fs'
import { look, roofLookup, DEFAULTS, spearman } from '../geometry.mjs'
import { json, blob, flatRoofs } from './data.mjs'
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads'
const t0 = performance.now(), city = json('data/city.json'), old = json('data/scene01.json')
const roof = roofLookup(blob('data/roof.gz', Uint16Array), city.domain), flat = flatRoofs(old.buildings), dirs = [...Array(36).keys()].map(i => i * 10)
const round = (x, n = 3) => x == null ? null : +x.toFixed(n), mean = a => a.reduce((s, x) => s + x, 0) / a.length
const run = (trees, o, at = roof) => trees.map(t => dirs.map(d => { const r = look(t, d, at, o); return { f: r.clear / r.total, a: r.angle, off: r.off } }))
const trees = city.trees, base = run(trees, DEFAULTS)
const variants = { 'fan ±6°': { half: 6 }, 'fan ±24°': { half: 24 }, '11 rays': { rays: 11 }, 'single ray': { rays: 1 }, 'step 0.5 m': { step: .5 }, 'step 4 m': { step: 4 }, 'reach 50 m': { reach: 50 }, 'reach 200 m': { reach: 200 },
  'crown 30 to 80%': { levels: [.3, .425, .55, .675, .8] }, 'top of crown only': { levels: [1] }, 'tree 20% lower': { scale: .8 }, 'tree 20% taller': { scale: 1.2 } }
const one = v => {
  const o = { ...DEFAULTS, ...v }, got = run(v.scale ? trees.map(t => [t[0], t[1], t[2], t[3] * v.scale]) : trees, o), a = [], b = []
  got.forEach((r, i) => r.forEach((x, k) => { if (!x.off && !base[i][k].off) { a.push(base[i][k].f); b.push(x.f) } }))
  return { pairs: a.length, excludedOffSurvey: trees.length * 36 - a.length, meanChange: round(mean(b.map((x, i) => x - a[i]))), meanAbsChange: round(mean(b.map((x, i) => Math.abs(x - a[i])))), flipped: round(b.filter((x, i) => (x > .5) !== (a[i] > .5)).length / a.length), rho: round(spearman(a, b)) }
}
const names = Object.keys(variants), N = 4   // independent variants, split over workers, merged in a fixed order
if (!isMainThread) { parentPort.postMessage(names.filter((_, i) => i % N === workerData).map(n => [n, one(variants[n])])); process.exit() }
const jobs = [...Array(N).keys()].map(i => new Promise((ok, no) => new Worker(new URL(import.meta.url), { workerData: i }).once('message', ok).once('error', no)))
// same trees, same rays, 01 flat roofs against measured roofs
const shared = old.trees.filter(t => trees.some(u => u[6] === t[6])), A = run(shared, DEFAULTS, flat), B = run(shared, DEFAULTS), fa = A.flat().map(x => x.f), fb = B.flat().map(x => x.f)
const roofs = { trees: shared.length, pairs: fa.length, meanAbsChange: round(mean(fa.map((x, i) => Math.abs(x - fb[i])))), flipped: round(fa.filter((x, i) => (x > .5) !== (fb[i] > .5)).length / fa.length), rho: round(spearman(fa, fb)) }
const parts = Object.fromEntries((await Promise.all(jobs)).flat()), sens = Object.fromEntries(names.map(n => [n, parts[n]]))
const byDir = dirs.map((d, k) => ({ d, clear: round(mean(base.map(r => r[k].f))), open: base.filter(r => r[k].f === 1).length, blocked: base.filter(r => r[k].f === 0).length }))
const spread = trees.map((t, i) => ({ id: t[6], street: t[5], height: t[3], variance: round(mean(base[i].map(x => (x.f - mean(base[i].map(y => y.f))) ** 2))), reversal: round(Math.max(...dirs.map((_, k) => Math.abs(base[i][k].f - base[i][(k + 18) % 36].f)))), mean: round(mean(base[i].map(x => x.f))) }))
const sorted = [...spread].sort((a, b) => a.variance - b.variance)
const krim = old.trees.find(t => t[6] === 'BS016287'), now = trees.find(t => t[6] === 'BS016287'), pick = (t, d, r) => { const x = look(t, d, r); return { clear: x.clear, total: x.total, first: x.first && { d: x.first.d, above: round(x.first.above, 1) }, angle: round(x.angle, 1) } }
const out = { version: 'rauschen-geometry/1', algorithm: 'sightlines', config: DEFAULTS, trees: trees.length, directions: 36, kind: 'geometry, no velocity',
  regression01: { tree: 'BS016287', at221: pick(krim, 221, flat), at41: pick(krim, 41, flat) }, measuredRoofs: { at221: pick(now, 221, roof), at41: pick(now, 41, roof) },
  sensitivity: sens, flatAgainstMeasuredRoofs: roofs, byDirection: byDir, fullReversal: spread.filter(s => s.reversal === 1).length, stable: [sorted[0], sorted[1]], sensitive: [sorted.at(-1), sorted.at(-2)] }
writeFileSync(new URL('../results/geometry.json', import.meta.url), JSON.stringify(out, null, 1))
console.log(JSON.stringify({ ...out, byDirection: undefined, config: undefined }, null, 1).replace(/\n\s{3,}/g, ' ')); console.log('ms', Math.round(performance.now() - t0))
