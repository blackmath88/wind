// The live tunnel: a real street section, cut from the surveyed roofs along the wind, in a two-dimensional flow.
import workerCode from 'worker:./worker.js'
import { heading } from '../geometry.mjs'
export const NX = 260, NY = 78, TREE = 165
export const inflow = z => (Math.max(z, .01) / 30) ** .22
export function makeTunnel(canvas, D, { onChange, reduced }) {
  const g = canvas.getContext('2d'), smoke = document.createElement('canvas'), sg = smoke.getContext('2d')
  let w, tops = new Float32Array(NX), orig = [], blocks = [], F = null, tree = null, view = {}, drag = null, parts = [], on = false, probes = []
  const spawn = () => { w?.terminate(); const url = URL.createObjectURL(new Blob([workerCode], { type: 'text/javascript' })); w = new Worker(url); w.onmessage = e => { F = e.data; if (F.restarted) parts = [] } }
  function cut(t, deg) {                                    // wind blows left to right, the tree stands at TREE
    tree = t; const [ux, uz] = heading(deg); tops.fill(0); blocks = []; let last = null
    for (let i = 0; i < NX; i++) { const d = TREE - i - .5, x = t[0] + d * ux, z = t[1] + d * uz, r = D.roofAt(x, z), o = D.ownerAt(x, z), h = r ? Math.max(0, r - D.ground(x, z)) : 0; if (i < 24 || i > NX - 18 || h < 2 || Math.abs(i - TREE) < 2) { last = null; continue } tops[i] = Math.min(h, NY - 22); if (last && last.o === o && last.b === i - 1) last.b = i; else { last = { o, a: i, b: i, k: 1 }; blocks.push(last) } }
    blocks = blocks.filter(b => { if (b.b > b.a) return true; tops[b.a] = 0; return false }); orig = Float32Array.from(tops); blocks.forEach(b => { b.top = Math.max(...orig.slice(b.a, b.b + 1)) })
    const near = blocks.filter(b => b.b < TREE).at(-1); probes = [{ x: TREE, y: t[3] * .75, name: 'Crown' }, { x: near ? Math.min(TREE - 4, near.b + 6) : 60, y: 3, name: 'Street' }, { x: near ? (near.a + near.b) / 2 : 110, y: (near?.top ?? 15) + 6, name: near ? 'Above the roof' : 'Open air' }]
    F = null; parts = []; spawn(); w.postMessage({ type: 'start', nx: NX, ny: NY, tops }); w.postMessage({ type: 'run', on })
  }
  const apply = () => { tops.fill(0); blocks.forEach(b => { for (let i = b.a; i <= b.b; i++) tops[i] = b.k > .04 ? orig[i] * b.k : 0 }); w.postMessage({ type: 'walls', tops }); if (F) F = { ...F, mx: null, my: null, passes: 0, settling: 1 }; onChange() }
  const samp = (A, x, y) => { const i = Math.floor(x), j = Math.floor(y); if (i < 0 || j < 0 || i >= NX - 1 || j >= NY - 1) return 0; const f = x - i, h = y - j, k = j * NX + i; return (A[k] * (1 - f) + A[k + 1] * f) * (1 - h) + (A[k + NX] * (1 - f) + A[k + NX + 1] * f) * h }
  const inWall = (x, y) => y < 0 || y < tops[Math.max(0, Math.min(NX - 1, Math.floor(x)))]
  function read(p) { const wall = inWall(p.x, p.y); let block = null; for (let d = 1; d <= 100 && p.x - d >= 0; d++) if (tops[Math.floor(p.x - d)] >= p.y) { block = d; break } if (wall || !F?.mx) return { wall, block }; const u = samp(F.mx, p.x, p.y + .5), v = samp(F.my, p.x, p.y + .5); return { block, u, v, ratio: Math.hypot(u, v) / inflow(p.y) } }
  const X = x => view.x + x * view.s, Y = y => view.y - y * view.s
  function size() { const r = Math.min(devicePixelRatio, 2); canvas.width = smoke.width = innerWidth * r; canvas.height = smoke.height = innerHeight * r; const phone = innerWidth <= 820, W = phone ? innerWidth - 16 : innerWidth - 400, top = phone ? 90 : 120, base = innerHeight - (phone ? innerHeight * .36 + 135 : 205), s = Math.min(W / NX, (base - top) / (NY - 4)); view = { s, x: (phone ? 8 : 28) + (W - NX * s) / 2, y: base - Math.max(0, base - top - NY * s) * .38, r } }
  function draw(dt, colours) {
    const { s, r } = view; g.setTransform(r, 0, 0, r, 0, 0); g.clearRect(0, 0, innerWidth, innerHeight)
    if (F && !reduced || F && parts.length === 0) {
      sg.setTransform(1, 0, 0, 1, 0, 0); sg.globalCompositeOperation = 'destination-out'; sg.fillStyle = `rgba(0,0,0,${Math.min(.5, dt * 2.1)})`; sg.fillRect(0, 0, smoke.width, smoke.height); sg.globalCompositeOperation = 'source-over'; sg.setTransform(r, 0, 0, r, 0, 0); sg.lineWidth = 1.25
      const times = reduced ? 160 : 1, step = reduced ? .05 : dt
      for (let q = 0; q < times; q++) { const need = 1500; for (let n = 0; n < 14 && parts.length < need; n++) parts.push([q + parts.length < 900 && parts.length < 900 ? Math.random() * NX : 1, (1 + Math.floor(Math.random() * 24)) * 3 - 1.5 + (Math.random() - .5) * .5])
        const path = [new Path2D(), new Path2D(), new Path2D()]
        parts = parts.filter(p => { const u = samp(F.ux, p[0], p[1] + .5), v = samp(F.uy, p[0], p[1] + .5), k = 46 * step, a = p[0] + u * k, b = p[1] + v * k, m = Math.hypot(u, v); if (a > NX - 2 || a < 0 || b > NY - 3 || inWall(a, b) || (m < .015 && Math.random() < .02)) return false; const q = m / inflow(p[1]), t = path[q < .5 ? 0 : q < 1.25 ? 1 : 2]; t.moveTo(X(p[0]), Y(p[1])); t.lineTo(X(a), Y(b)); p[0] = a; p[1] = b; return true })
        ;['#1d5484', '#14323f', '#d8481f'].forEach((c, i) => { sg.strokeStyle = c; sg.globalAlpha = i === 1 ? .6 : .8; sg.stroke(path[i]) }); sg.globalAlpha = 1 }
    }
    g.drawImage(smoke, 0, 0, innerWidth, innerHeight); g.font = '500 13px SG,sans-serif'
    g.fillStyle = colours.ink; g.globalAlpha = .55; g.fillRect(X(0), Y(0), NX * s, 1.5); g.globalAlpha = 1
    for (const b of blocks) { g.beginPath(); g.moveTo(X(b.a), Y(0)); for (let i = b.a; i <= b.b; i++) { g.lineTo(X(i), Y(orig[i] * b.k)); g.lineTo(X(i + 1), Y(orig[i] * b.k)) } g.lineTo(X(b.b + 1), Y(0)); g.closePath(); g.fillStyle = '#f7f8f6'; g.fill(); g.strokeStyle = colours.ink; g.lineWidth = drag?.b === b ? 2 : 1; g.stroke()
      const cx = X((b.a + b.b + 1) / 2), cy = Y(b.top * b.k); g.fillStyle = colours.ink; g.beginPath(); g.moveTo(cx - 5, cy - 7); g.lineTo(cx, cy - 13); g.lineTo(cx + 5, cy - 7); g.moveTo(cx - 5, cy - 4); g.lineTo(cx, cy + 2); g.lineTo(cx + 5, cy - 4); g.globalAlpha = drag?.b === b ? 1 : .55; g.fill(); g.globalAlpha = 1; if (drag?.b === b) g.fillText(`${Math.round(b.top * b.k)} m`, cx + 10, cy - 8) }
    if (tree) { const h = tree[3]; g.strokeStyle = '#4c6b4f'; g.lineWidth = 1.5; g.setLineDash([3, 3]); g.beginPath(); g.ellipse(X(TREE), Y(h * .7), h * .27 * s, h * .31 * s, 0, 0, 7); g.moveTo(X(TREE), Y(0)); g.lineTo(X(TREE), Y(h * .4)); g.stroke(); g.setLineDash([]) }
    const q = probes.map(read); probes.forEach((p, i) => { const a = X(p.x), b = Y(p.y), v = q[i], yes = v.block === null; g.strokeStyle = g.fillStyle = yes ? '#d8481f' : '#1d5484'; g.setLineDash([2, 4]); g.lineWidth = 1; g.beginPath(); g.moveTo(a, b); g.lineTo(X(Math.max(0, p.x - (v.block ?? 100))), b); g.stroke(); g.setLineDash([]); g.beginPath(); g.arc(a, b, 6, 0, 7); g.fill(); g.lineWidth = 2; g.strokeStyle = '#f7f8f6'; g.stroke()
      const label = v.wall ? 'inside a wall' : v.ratio === undefined ? 'settling' : `${v.ratio.toFixed(2)}×${v.u < -.03 ? ', reversed' : ''}`; g.font = '650 15px SG,sans-serif'; g.lineWidth = 4; g.strokeStyle = colours.air; g.strokeText(label, a + 11, b - 8); g.fillStyle = colours.ink; g.fillText(label, a + 11, b - 8); g.font = '500 12px SG,sans-serif'; g.strokeText(p.name, a + 11, b + 7); g.fillStyle = colours.soft; g.fillText(p.name, a + 11, b + 7) })
    g.fillStyle = colours.soft; g.font = '500 13px SG,sans-serif'; g.fillText('wind', X(0), Y(0) + 18); g.textAlign = 'right'; g.fillText(`${NX} m`, X(NX), Y(0) + 18); g.textAlign = 'left'
  }
  const local = e => [(e.clientX - view.x) / view.s, (view.y - e.clientY) / view.s]
  const find = e => { const [x, y] = local(e), rad = 16 / view.s; const p = probes.find(p => Math.hypot(p.x - x, p.y - y) < rad); if (p) return { p }; const b = blocks.find(b => x >= b.a - 1 && x <= b.b + 2 && y < b.top * b.k + 12 / view.s + 3 && y > -3); return b ? { b, y, k: b.k } : null }
  canvas.onpointerdown = e => { drag = find(e); if (drag) canvas.setPointerCapture(e.pointerId) }
  canvas.onpointermove = e => { if (!drag) { const f = find(e); canvas.style.cursor = f?.p ? 'grab' : f ? 'ns-resize' : ''; return } const [x, y] = local(e); if (drag.p) { drag.p.x = Math.max(2, Math.min(NX - 3, x)); drag.p.y = Math.max(.6, Math.min(NY - 6, y)); onChange() } else { const k = Math.max(0, Math.min(Math.min(2.6, (NY - 20) / drag.b.top), drag.k + (y - drag.y) / drag.b.top)); drag.b.k = k < .08 ? 0 : k } }
  canvas.onpointerup = canvas.onpointercancel = () => { if (drag?.b) apply(); drag = null }
  return { cut, draw, size, read, probes: () => probes, blocks: () => blocks, state: () => F, run(v) { on = v; w?.postMessage({ type: 'run', on: v }) }, reset() { blocks.forEach(b => { b.k = 1 }); apply() }, demolish(i) { const b = i ?? blocks.filter(b => b.b < TREE).at(-1); if (b) { b.k = b.k ? 0 : 1; apply() } }, changed: () => blocks.some(b => b.k !== 1) }
}
