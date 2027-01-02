import * as T from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { city } from './data.js'
import { heading } from '../geometry.mjs'
const DAY = { air: 0xd9e0e2, wall: 0xf3f3f0, land: '#cfd6d4', road: '#bcc6c7', water: '#4d6a76', sky: 0xffffff, under: 0x8fa0a8, sun: 2.3, amb: 1.75, line: 0x14232b }
const NIGHT = { air: 0x0a1115, wall: 0x18252c, land: '#0b1317', road: '#0c151a', water: '#081015', sky: 0x3b4f5c, under: 0x0a1115, sun: .25, amb: 1.1, line: 0xeaf0f1 }
export const OPEN = new T.Color('#e2562c'), SHUT = new T.Color('#1d5484'), MIDTONE = new T.Color('#b9b3a4')
export const hue = f => f < .5 ? SHUT.clone().lerp(MIDTONE, f * 2) : MIDTONE.clone().lerp(OPEN, f * 2 - 1)

export function makeCity(canvas, D, reduced) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(36, 1, 1, 4000), orbit = new OrbitControls(camera, canvas)
  Object.assign(orbit, { maxPolarAngle: 1.5, minDistance: 24, maxDistance: 1500, enableDamping: !reduced, dampingFactor: .09, zoomToCursor: true })
  scene.background = new T.Color(DAY.air); scene.fog = new T.Fog(DAY.air, 700, 1700)
  const sun = new T.DirectionalLight(0xfff6e8, DAY.sun), amb = new T.HemisphereLight(DAY.sky, DAY.under, DAY.amb); scene.add(sun, sun.target, amb)
  sun.position.set(625 - 420, 620, 550 + 330); sun.target.position.set(625, 0, 550); sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); Object.assign(sun.shadow.camera, { left: -760, right: 760, top: 620, bottom: -620, near: 50, far: 1700 }); sun.shadow.normalBias = .5; sun.shadow.radius = 2
  const mat = (o = {}) => new T.MeshStandardMaterial({ roughness: 1, flatShading: true, side: T.DoubleSide, ...o })
  const put = (g, m, shade = true) => { const o = new T.Mesh(g, m); o.castShadow = o.receiveShadow = shade; scene.add(o); return o }
  // ---- buildings: measured roof triangles, walls dropped from every roof edge that is not shared
  const M = D.mesh, px = i => M[3 * i] / 20 - 100, pz = i => M[3 * i + 1] / 20, py = i => M[3 * i + 2] / 20
  function building(b) {
    const out = [], edges = new Map(), base = city.buildings[b][1] - 1
    for (let i = city.start[b]; i < city.start[b + 1]; i += 3) {
      for (let k = 0; k < 3; k++) { out.push(px(i + k), py(i + k), pz(i + k)); const a = i + k, c = i + (k + 1) % 3, A = M[3 * a] + ',' + M[3 * a + 1], B = M[3 * c] + ',' + M[3 * c + 1]; if (A === B) continue; const key = A < B ? A + ';' + B : B + ';' + A; edges.has(key) ? edges.set(key, null) : edges.set(key, [a, c]) }
    }
    for (const e of edges.values()) if (e) { const [a, c] = e; out.push(px(a), py(a), pz(a), px(a), base, pz(a), px(c), py(c), pz(c), px(c), py(c), pz(c), px(a), base, pz(a), px(c), base, pz(c)) }
    return out
  }
  const all = [], first = [0]; for (let b = 0; b < city.buildings.length; b++) { const g = building(b); for (const v of g) all.push(v); first.push(all.length / 9) }
  const ug = new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(all, 3)); ug.computeVertexNormals(); const wall = mat({ color: DAY.wall }), urban = put(ug, wall)
  const mark = put(new T.BufferGeometry(), mat({ color: '#9fb6c6', polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), false); mark.visible = false
  // ---- ground
  const [X0, Z0, X1, Z1] = city.domain, lg = new T.PlaneGeometry(X1 - X0, Z1 - Z0, 250, 180); lg.rotateX(-Math.PI / 2).translate(625, 0, 550); D.terrain.forEach((y, i) => lg.attributes.position.setY(i, y / 10)); lg.computeVertexNormals()
  const plan = document.createElement('canvas'); plan.width = 4096; plan.height = 2949; const tex = new T.CanvasTexture(plan); tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 8
  function paint(c) { const g = plan.getContext('2d'), k = 4096 / 1250; g.setTransform(k, 0, 0, k, 0, -Z0 * k); g.fillStyle = c.land; g.fillRect(0, 0, 1250, 1100); for (const [polys, col] of [[city.roads, c.road], [city.water, c.water]]) { g.fillStyle = col; for (const poly of polys) { g.beginPath(); for (const r of poly) { g.moveTo(...r[0]); r.forEach(p => g.lineTo(...p)); g.closePath() } g.fill('evenodd') } } tex.needsUpdate = true }
  const land = put(lg, mat({ map: tex, flatShading: false })); paint(DAY)
  // ---- crowns: soft clusters like the foam trees on a model
  const trees = city.trees, blob = new T.IcosahedronGeometry(1, 1), bp = blob.attributes.position; for (let i = 0; i < bp.count; i++) { const v = new T.Vector3().fromBufferAttribute(bp, i), k = 1 + .11 * Math.sin(v.x * 7.1 + v.y * 5.3) * Math.sin(v.z * 6.7 - v.y * 4.1); bp.setXYZ(i, v.x * k, v.y * k, v.z * k) } blob.computeVertexNormals()
  const inst = (g, c) => { const o = new T.InstancedMesh(g, mat({ color: c }), trees.length); o.castShadow = o.receiveShadow = true; scene.add(o); return o }, crowns = inst(blob, 0xffffff), trunks = inst(new T.CylinderGeometry(.16, .3, 1, 6), 0x5d5a52), dummy = new T.Object3D()
  function shape(i, h = trees[i][3]) { const [x, z, b] = trees[i], r = Math.min(5.6, h * .27); dummy.position.set(x, b + h * .7, z); dummy.scale.set(r, h * .31, r * .95); dummy.rotation.y = i * 2.4; dummy.updateMatrix(); crowns.setMatrixAt(i, dummy.matrix); dummy.position.y = b + h * .25; dummy.scale.set(1, h * .5, 1); dummy.updateMatrix(); trunks.setMatrixAt(i, dummy.matrix); crowns.instanceMatrix.needsUpdate = trunks.instanceMatrix.needsUpdate = true }
  trees.forEach((_, i) => shape(i))
  // ---- wind ring on the ground around the selected tree
  const ring = new T.Group(), rm = new T.MeshBasicMaterial({ color: DAY.line, transparent: true, opacity: .85, depthTest: false, depthWrite: false }), faint = rm.clone(); faint.opacity = .3
  const flat = g => g.rotateX(-Math.PI / 2), add = (g, m, n = 6) => { const o = new T.Mesh(g, m); o.renderOrder = n; ring.add(o); return o }; add(flat(new T.RingGeometry(.992, 1.008, 128)), rm)
  for (let a = 0; a < 360; a += 15) { const g = flat(new T.PlaneGeometry(.007, a % 90 ? .035 : .09)); g.translate(0, 0, a % 90 ? -1.03 : -1.055).rotateY(-a * Math.PI / 180); add(g, a % 90 ? faint : rm) }
  const north = new T.Shape(); north.moveTo(-.035, 0); north.lineTo(0, .1); north.lineTo(.035, 0); add(flat(new T.ShapeGeometry(north)).translate(0, 0, -1.12), rm)
  const arrow = new T.Group(), ah = new T.Shape(); ah.moveTo(-.1, .0); ah.lineTo(0, -.2); ah.lineTo(.1, 0); ah.lineTo(0, -.045); ah.closePath(); const am = new T.MeshBasicMaterial({ color: OPEN, depthTest: false, depthWrite: false, side: T.DoubleSide }), head = new T.Mesh(flat(new T.ShapeGeometry(ah)), am); head.position.z = -1.1; head.renderOrder = 7; arrow.add(head); const grip = new T.Mesh(flat(new T.CircleGeometry(.24, 24)), new T.MeshBasicMaterial({ visible: false })); grip.position.z = -1.13; arrow.add(grip); ring.add(arrow); scene.add(ring)
  // ---- where the tower of 2001 and 2002 stood: 32 m, six ultrasonic anemometers, 3 m off the north wall
  const TW = [891.4, 639], tower = new T.Group(), tm = new T.MeshBasicMaterial({ color: DAY.line }), tg = D.ground(...TW); { const pole = new T.Mesh(new T.CylinderGeometry(.22, .3, 32, 8), tm); pole.position.y = 16; tower.add(pole); for (const z of [3.6, 11.3, 14.7, 17.9, 22.4, 31.7]) { const arm = new T.Mesh(new T.BoxGeometry(.16, .16, 2.4), tm); arm.position.set(0, z, 1); const end = new T.Mesh(new T.SphereGeometry(.5, 10, 8), new T.MeshBasicMaterial({ color: OPEN })); end.position.set(0, z, 2.3); tower.add(arm, end) } } tower.position.set(TW[0], tg, TW[1]); tower.rotation.y = -.4; scene.add(tower)
  // ---- sightlines
  const sight = new T.LineSegments(new T.BufferGeometry(), new T.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: .9 })); scene.add(sight); sight.frustumCulled = false
  const hits = new T.Points(new T.BufferGeometry(), new T.PointsMaterial({ color: SHUT, size: 5, sizeAttenuation: false, depthTest: false })); hits.frustumCulled = false; scene.add(hits)
  function sightlines([x, z, b, h], deg, o) {
    const p = [], c = [], e = []; for (let r = 0; r < o.rays; r++) { const [ux, uz] = heading(deg - o.half + 2 * o.half * r / (o.rays - 1)); for (const l of o.levels) { const y = b + h * l; let d = o.step, hit = false; for (; d <= o.reach; d += o.step) { const roof = D.roofAt(x + d * ux, z + d * uz); if (roof === null) break; if (roof >= y) { hit = true; break } } d = Math.min(d, o.reach); const q = [x + d * ux, y, z + d * uz], k = hit ? SHUT : OPEN; p.push(x, y, z, ...q); c.push(k.r, k.g, k.b, k.r, k.g, k.b); if (hit) e.push(...q) } }
    sight.geometry.dispose(); sight.geometry = new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(p, 3)).setAttribute('color', new T.Float32BufferAttribute(c, 3)); hits.geometry.dispose(); hits.geometry = new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(e, 3)); hits.visible = sight.visible && e.length > 0
  }
  // ---- air threads inside a computed disc
  const N = innerWidth < 820 ? 420 : 820, L = 30, GAP = 2.4, pos = new Float32Array(N * L * 3), age = new Float32Array(N), spd = new Float32Array(N), run = new Float32Array(N)
  const ia = new Float32Array(N * (L - 1) * 8), ib = new T.InstancedInterleavedBuffer(ia, 8, 1).setUsage(T.DynamicDrawUsage), rg = new T.InstancedBufferGeometry(); rg.setAttribute('position', new T.Float32BufferAttribute([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0], 3)); rg.setIndex([0, 1, 2, 0, 2, 3]); rg.setAttribute('a', new T.InterleavedBufferAttribute(ib, 4, 0)); rg.setAttribute('b', new T.InterleavedBufferAttribute(ib, 4, 4)); rg.instanceCount = N * (L - 1)
  const threads = new T.Mesh(rg, new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { size: { value: new T.Vector2(1, 1) }, width: { value: 1.5 } },
    vertexShader: `attribute vec4 a, b; uniform vec2 size; uniform float width; varying float v, e; void main() { vec4 p = projectionMatrix * viewMatrix * vec4(a.xyz, 1.), q = projectionMatrix * viewMatrix * vec4(b.xyz, 1.); v = mix(a.w, b.w, position.x); e = position.y; if (p.w < 1. || q.w < 1.) { gl_Position = vec4(2., 2., 2., 1.); return; } vec2 d = (q.xy / q.w - p.xy / p.w) * size; d = dot(d, d) < 1e-6 ? vec2(1., 0.) : normalize(d); vec4 o = mix(p, q, position.x); o.xy += vec2(-d.y, d.x) * position.y * width * clamp(190. / o.w, .45, 1.25) * (.45 + v) / size * 2. * o.w; gl_Position = o; }`,
    fragmentShader: `varying float v, e; void main() { float k = 1. - e * e; gl_FragColor = vec4(mix(vec3(.02, .075, .11), vec3(.055, .16, .22), 1. - v), v * k * .6); }` })); threads.frustumCulled = false; threads.renderOrder = 3; scene.add(threads)
  const edge = new T.LineLoop(new T.BufferGeometry(), new T.LineDashedMaterial({ color: DAY.line, dashSize: 3, gapSize: 4, transparent: true, opacity: .45 })); scene.add(edge)
  let air = null, seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, tmp = []
  function birth(i) { for (let t = 0; t < 12; t++) { const r = air.r * Math.sqrt(rnd()), a = rnd() * 6.2832, x = air.cx + r * Math.cos(a), z = air.cz + r * Math.sin(a), y = air.flat ? air.height : 1.5 + 38 * rnd() ** 1.5, g = D.ground(x, z); if (!air.sample(x, y, z, tmp) || D.roofAt(x, z) > g + y) continue; for (let k = 0; k < L; k++) { const o = (i * L + k) * 3; pos[o] = x; pos[o + 1] = g + y; pos[o + 2] = z } age[i] = 6 + rnd() * 9; run[i] = 0; return } age[i] = .2 }
  function setAir(f) { if (f === air) return; air = f; threads.visible = edge.visible = !!f; if (!f) return; seed = 7; for (let i = 0; i < N; i++) { birth(i); age[i] *= rnd() } const pts = []; for (let a = 0; a < 360; a += 2) { const x = f.cx + f.r * Math.cos(a * Math.PI / 180), z = f.cz + f.r * Math.sin(a * Math.PI / 180); pts.push(new T.Vector3(x, D.ground(x, z) + .8, z)) } edge.geometry.dispose(); edge.geometry = new T.BufferGeometry().setFromPoints(pts); edge.computeLineDistances(); if (reduced) for (let k = 0; k < 200; k++) blow(.05); else for (let k = 0; k < 90; k++) blow(.05) }
  const speed = 13
  function blow(dt) {
    if (!air) return
    for (let i = 0; i < N; i++) {
      const h = (i * L) * 3; let x = pos[h], y = pos[h + 1], z = pos[h + 2]; const g = D.ground(x, z), v = age[i] > 0 ? air.sample(x, Math.max(.4, y - g), z, tmp) : null; age[i] -= dt
      if (!v) birth(i); else { const q = dt * speed, nx = x + v[0] * q, ny = Math.max(D.ground(x, z) + .5, y + v[1] * q), nz = z + v[2] * q; spd[i] = Math.hypot(v[0], v[1], v[2]); if (D.roofAt(nx, nz) > ny) age[i] = Math.min(age[i], .5); else { run[i] += spd[i] * q; if (run[i] >= GAP) { run[i] = 0; pos.copyWithin(h + 3, h, h + (L - 1) * 3) } pos[h] = nx; pos[h + 1] = ny; pos[h + 2] = nz } }
      const f = Math.max(0, Math.min(1, age[i] * .9)), s = .3 + .7 * Math.min(1, spd[i] / .9)
      for (let k = 0; k < L - 1; k++) { const o = (i * (L - 1) + k) * 8, s0 = h + k * 3, w = f * s; ia[o] = pos[s0]; ia[o + 1] = pos[s0 + 1]; ia[o + 2] = pos[s0 + 2]; ia[o + 3] = w * (1 - k / (L - 1)); ia[o + 4] = pos[s0 + 3]; ia[o + 5] = pos[s0 + 4]; ia[o + 6] = pos[s0 + 5]; ia[o + 7] = w * (1 - (k + 1) / (L - 1)) }
    }
    ib.needsUpdate = true
  }
  // ---- long exposure: one light trail per crown and reading, additive
  let trails = null, counts = []
  function buildTrails(clearOf) {
    const S = city.wind.length, p = new Float32Array(trees.length * S * 6), c = new Float32Array(trees.length * S * 6), cold = new T.Color(.10, .42, .85), warm = new T.Color(1, .36, .07); let o = 0; counts = trees.map(() => 0)
    city.wind.forEach(([, deg, mean], s) => trees.forEach((t, i) => { const r = clearOf(i, deg), [ux, uz] = heading(deg), y = t[2] + t[3] * .75, q = cold.clone().lerp(warm, Math.min(1, Math.max(0, (mean - 14) / 30))).multiplyScalar(.0085 + .00022 * mean); if (r >= 100) counts[i] += 1; p.set([t[0], y, t[1], t[0] + ux * r, y, t[1] + uz * r], o); c.set([q.r, q.g, q.b, q.r * .1, q.g * .1, q.b * .1], o); o += 6 }))
    trails = new T.LineSegments(new T.BufferGeometry().setAttribute('position', new T.BufferAttribute(p, 3)).setAttribute('color', new T.BufferAttribute(c, 3)), new T.LineBasicMaterial({ vertexColors: true, transparent: true, blending: T.AdditiveBlending, depthWrite: false, fog: false })); trails.frustumCulled = false; trails.visible = false; scene.add(trails)
  }
  const expose = n => trails.geometry.setDrawRange(0, Math.floor(n) * trees.length * 2)
  function night(on) { const c = on ? NIGHT : DAY; scene.background.set(c.air); scene.fog.color.set(c.air); wall.color.set(c.wall); amb.color.set(c.sky); amb.groundColor.set(c.under); amb.intensity = c.amb; sun.intensity = c.sun; tm.color.set(c.line); rm.color.set(c.line); faint.color.set(c.line); edge.material.color.set(c.line); paint(c); if (trails) trails.visible = on }
  // ---- leaves
  const ls = new T.Shape(); ls.moveTo(0, -1); ls.bezierCurveTo(.75, -.55, .65, .45, 0, 1); ls.bezierCurveTo(-.65, .45, -.75, -.55, 0, -1); const leaves = new T.InstancedMesh(new T.ShapeGeometry(ls, 8), new T.MeshStandardMaterial({ color: '#d8481f', side: T.DoubleSide, roughness: .8 }), 220); leaves.frustumCulled = false; leaves.count = 0; leaves.castShadow = false; scene.add(leaves)
  const path = new T.Line(new T.BufferGeometry(), new T.LineBasicMaterial({ color: '#d8481f', transparent: true, opacity: .75 })); path.frustumCulled = false; scene.add(path)
  const many = new T.LineSegments(new T.BufferGeometry(), new T.LineBasicMaterial({ color: '#d8481f', transparent: true, opacity: .2 })); many.frustumCulled = false; scene.add(many)
  // ---- camera moves
  let move = null; const ease = t => t < .5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2
  function fly(target, offset, ms = 1600) { const to = new T.Vector3(...target), cam = to.clone().add(new T.Vector3(...offset)); if (reduced || !ms) { orbit.target.copy(to); camera.position.copy(cam); orbit.update(); move = null; return } move = { t: 0, ms, a: orbit.target.clone(), b: to, c: camera.position.clone(), d: cam } }
  orbit.addEventListener('start', () => { move = null })
  // weaker graphics: lower the pixel count in steps, never the numbers
  let slow = 0, ratio = Math.min(devicePixelRatio, 2)
  function govern(ms) { slow = slow * .96 + ms * .04; if (slow > 42 && ratio > .7) { ratio = Math.max(.7, ratio * .8); renderer.setPixelRatio(ratio); renderer.setSize(innerWidth, innerHeight, false); slow = 20 } }
  function frame(dt, ms) { govern(ms); if (move) { move.t += dt * 1000 / move.ms; const k = ease(Math.min(1, move.t)); orbit.target.lerpVectors(move.a, move.b, k); camera.position.lerpVectors(move.c, move.d, k); if (move.t >= 1) move = null } orbit.update(); const s = Math.max(14, Math.min(150, camera.position.distanceTo(ring.position) * .17)); ring.scale.setScalar(s); leaves.visible = leaves.count > 0; renderer.render(scene, camera) }
  const ray = new T.Raycaster(), ndc = e => { const r = canvas.getBoundingClientRect(); ray.setFromCamera({ x: 2 * (e.clientX - r.left) / r.width - 1, y: 1 - 2 * (e.clientY - r.top) / r.height }, camera); return ray }
  return { T, tower: [TW[0], tg + 33, TW[1]], scene, camera, orbit, renderer, ring, arrow, crowns, sight, hits, threads, edge, leaves, path, many, counts: () => counts, shape, sightlines, setAir, blow, buildTrails, expose, night, fly, frame, hasAir: () => !!air,
    colour(list) { list.forEach((f, i) => crowns.setColorAt(i, hue(f))); crowns.instanceColor.needsUpdate = true }, crownColour(f) { trees.forEach((_, i) => crowns.setColorAt(i, f(i))); crowns.instanceColor.needsUpdate = true },
    highlight(b) { mark.visible = b > 0; if (b > 0) { mark.geometry.dispose(); mark.geometry = new T.BufferGeometry().setAttribute('position', new T.BufferAttribute(ug.attributes.position.array.slice(first[b - 1] * 9, first[b] * 9), 3)); mark.geometry.computeVertexNormals() } },
    pick(e) { const r = ndc(e), a = r.intersectObject(crowns)[0], b = r.intersectObject(urban)[0]; if (a && (!b || a.distance < b.distance + 3)) return { tree: a.instanceId }; if (b) { let lo = 0, hi = first.length - 1; while (lo < hi - 1) { const m = lo + hi >> 1; first[m] <= b.faceIndex ? lo = m : hi = m } return { building: lo + 1, point: b.point } } return null },
    overGrip: e => ndc(e).intersectObject(grip).length > 0, onPlane(e, y) { const p = new T.Vector3(); return ndc(e).ray.intersectPlane(new T.Plane(new T.Vector3(0, 1, 0), -y), p) },
    project(x, y, z) { const v = new T.Vector3(x, y, z).project(camera); return { x: (v.x + 1) / 2 * innerWidth, y: (1 - v.y) / 2 * innerHeight, ok: v.z < 1 } },
    resize() { renderer.setSize(innerWidth, innerHeight, false); threads.material.uniforms.size.value.set(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.fov = innerWidth < innerHeight ? 50 : 36; const w = innerWidth, wide = w > 820; camera.setViewOffset(w, innerHeight, wide ? w * .07 : 0, wide ? innerHeight * .05 : innerHeight * .19, w, innerHeight); camera.updateProjectionMatrix() }, shade() { renderer.shadowMap.needsUpdate = true } }
}
