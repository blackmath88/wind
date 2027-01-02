// The whole journey in a real browser, offline. Needs playwright-core and Chrome:
// npm i --no-save playwright-core && node lab/browser.mjs [screenshot folder] [journey walk phone calm]
import { chromium } from 'playwright-core'
import { mkdirSync } from 'node:fs'
import { json } from './data.mjs'
const out = process.argv[2] ?? 'cache/browser', only = process.argv.slice(3); mkdirSync(out, { recursive: true }); const page03 = new URL('../Rauschen-03.html', import.meta.url).href, geo = json('results/geometry.json'), log = [], bad = []
const browser = await chromium.launch({ executablePath: process.env.CHROME ?? '/usr/bin/google-chrome-stable', args: ['--use-angle=gl-egl', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] })
const check = (name, ok, info = '') => { log.push([ok ? 'ok ' : 'BAD', name, info].join(' ')); if (!ok) bad.push(name) }
async function open(name, w, h, o = {}, hash = '') {
  const c = await browser.newContext({ viewport: { width: w, height: h }, offline: true, ...o }), p = await c.newPage(); p.on('console', m => ['error', 'warning'].includes(m.type()) && check(`${name} console`, false, m.text().slice(0, 200))); p.on('pageerror', e => check(`${name} page error`, false, e.message)); p.on('request', r => /^(file|blob|data)/.test(r.url()) || check(`${name} network`, false, r.url()))
  const t = Date.now(); await p.goto(page03 + hash); await p.waitForFunction(() => document.body.dataset.ready, null, { timeout: 60000 }); log.push(`    ${name}: ready after ${Date.now() - t} ms`); await p.waitForTimeout(1200); return p }
const big = p => p.textContent('#panel .big'), snap = (p, n) => p.screenshot({ path: `${out}/${n}.png` }), act = (p, a) => p.click(`#panel [data-act="${a}"]`)
async function journey() {
  const p = await open('desktop', 1440, 900); await snap(p, 'city')
  check('opens on the Krim-Linde, 25 of 25', /^25 of 25/.test(await big(p))); check('14:00 CET row', /^14:00, 51 km\/h mean, 104 km\/h gust/.test(await p.textContent('#clock')))
  const fps = await p.evaluate(() => new Promise(r => { let n = 0, t = performance.now(); const f = () => { n++; performance.now() - t > 2000 ? r(n / 2) : requestAnimationFrame(f) }; f() })); log.push(`    frames per second: ${fps}`)
  await act(p, 'flip'); await p.waitForTimeout(1500); check('reversed: 0 of 25', /^0 of 25/.test(await big(p))); check('scenario is labelled', /turned by you/.test(await p.textContent('#where'))); await snap(p, 'reversed')
  const par = await p.evaluate(() => { const { D, look, trees } = window.rauschen, k = trees.findIndex(t => t[6] === 'BS016287'); return [221, 41].map(d => look(trees[k], d, D.roofAt)).map(r => [r.clear, +r.angle.toFixed(1)]) }); check('browser equals headless', JSON.stringify(par) === JSON.stringify([geo.measuredRoofs.at221, geo.measuredRoofs.at41].map(r => [r.clear, r.angle])), JSON.stringify(par))
  const spot = await p.evaluate(() => { const { S, C, results } = window.rauschen, b = results()[S.tree].first, d = b.d; const [x, z] = window.rauschen.trees[S.tree], a = S.deg * Math.PI / 180; const y = window.rauschen.D.roofAt(x + (d + 3) * Math.sin(a), z - (d + 3) * Math.cos(a)); return C.project(x + (d + 3) * Math.sin(a), y, z - (d + 3) * Math.cos(a)) })
  await p.mouse.click(spot.x, spot.y); await p.waitForTimeout(400); check('click on the blocking roof shows the building', /Highest point/.test(await p.textContent('#panel')), await p.textContent('#panel h2')); await snap(p, 'building')
  await p.keyboard.press('Escape'); await p.waitForTimeout(200); await act(p, 'recorded'); await p.waitForTimeout(1300); check('back to the record', /recorded at 14:00/.test(await p.textContent('#where')))
  await p.focus('#city'); await p.keyboard.press('ArrowRight'); check('arrow keys turn the wind', /226/.test(await p.textContent('#windLabel')))
  const a0 = await p.evaluate(() => window.rauschen.S.tree); await p.keyboard.press('n'); await p.waitForTimeout(1900); check('n selects the next tree', await p.evaluate(() => window.rauschen.S.tree) !== a0)
  await p.focus('#time'); await p.keyboard.press('Home'); check('time strip by keyboard', /^01:00/.test(await p.textContent('#clock'))); await p.evaluate(() => { const t = document.querySelector('#time'); t.value = 78; t.dispatchEvent(new Event('input')) })
  await p.click('[data-place=rhein]'); await p.click('[data-mode=tunnel]'); { const t = Date.now(); await p.waitForFunction(() => window.rauschen.W.state()?.mx, null, { timeout: 60000 }); log.push(`    tunnel: first average after ${Date.now() - t} ms`) } await p.waitForTimeout(2500); await snap(p, 'tunnel')
  await act(p, 'demolish'); await p.waitForTimeout(600); check('a changed street throws the old average away', await p.evaluate(() => !window.rauschen.W.state().mx || window.rauschen.W.state().passes < 1)); await act(p, 'blocks'); await act(p, 'bw45'); await p.waitForTimeout(200); check('90 blind points, 8 faster', /^90 points see no wind. 8/.test(await big(p))); await snap(p, 'blocks')
  await act(p, 'tower'); await p.waitForTimeout(200); await snap(p, 'tower')
  await p.click('[data-mode=leaf]'); await p.waitForTimeout(3500); check('leaf flies', await p.evaluate(() => window.rauschen.flights()[0].path.length > 20)); await snap(p, 'leaf'); await act(p, 'many'); await p.waitForTimeout(9000); await snap(p, 'leaves')
  await p.click('[data-mode=exposure]'); await p.waitForFunction(() => window.rauschen.S.shutter >= 131, null, { timeout: 40000 }); await p.waitForTimeout(1500); await snap(p, 'exposure')
  await p.click('#sound'); await p.waitForTimeout(300); check('sound is opt-in', await p.textContent('#sound') === 'Sound on'); await p.click('#sound'); await p.click('#info'); await snap(p, 'about'); await p.keyboard.press('Escape'); check('about closes', !(await p.isVisible('#about'))); await p.close()
}
async function walk() {
  const p = await open('walk', 1024, 768); await p.evaluate(() => window.rauschen.turn(100)); await p.click('#guide'); await p.waitForTimeout(2200); await snap(p, 'walk-1'); const say = async i => { await p.click(`#lesson [data-say="${i}"]`); await p.waitForTimeout(1500) }, next = async () => { await p.click('#lesson [data-next]'); await p.waitForTimeout(1500) }
  await say(1); await next(); await say(1); await snap(p, 'walk-2'); check('walk reverses the wind', await p.evaluate(() => window.rauschen.S.deg) === 41); await next(); await say(2); await snap(p, 'walk-3'); await next(); await say(0); await p.waitForTimeout(800); await snap(p, 'walk-4'); await next(); await next(); check('walk restores the earlier wind', await p.evaluate(() => window.rauschen.S.deg) === 100 && !(await p.isVisible('#lesson')))
  await p.setViewportSize({ width: 1280, height: 640 }); await p.waitForTimeout(600); await snap(p, 'short'); check('panel stays on screen after resize', await p.evaluate(() => { const r = document.querySelector('#panel').getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight && r.right <= innerWidth })); await p.close()
}
async function phone() {
  const p = await open('phone', 390, 844, { hasTouch: true, isMobile: true, deviceScaleFactor: 2 }); await snap(p, 'phone-city'); await p.tap('#panel [data-act=flip]'); await p.waitForTimeout(1500); check('touch reverses the wind', /^0 of 25/.test(await big(p))); for (const m of ['exposure', 'tunnel', 'leaf']) { await p.tap(`[data-mode=${m}]`); await p.waitForTimeout(3500); await snap(p, 'phone-' + m) }
  check('no sideways scrolling', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); await p.close()
}
async function calm() {
  const p = await open('reduced motion', 1280, 800, { reducedMotion: 'reduce' }); const pos = () => p.evaluate(() => [...window.rauschen.C.camera.position.toArray(), window.rauschen.C.threads.geometry.attributes.a.data.array[0]]); const a = await pos(); await p.waitForTimeout(700); check('reduced motion: nothing moves', JSON.stringify(a) === JSON.stringify(await pos())); await snap(p, 'calm-city'); await p.click('[data-mode=leaf]'); await p.waitForTimeout(600); await snap(p, 'calm-leaf'); await p.click('[data-mode=exposure]'); await p.waitForTimeout(600); check('reduced motion: plate is ready at once', /^131 of 131/.test(await big(p))); await p.close()
  const q = await open('no WebGL', 1280, 800, {}, '#plan'); check('plan without WebGL', await q.evaluate(() => document.body.dataset.ready) === 'fallback' && /^25 of 25/.test(await big(q))); await snap(q, 'plan'); await q.close()
}
const on = f => !only.length || only.includes(f.name); await Promise.all([on(journey) && journey().catch(e => check('journey', false, e.message.slice(0, 400))), (async () => { for (const f of [walk, phone, calm].filter(on)) await f().catch(e => check(f.name, false, e.message.slice(0, 400))) })()]); await browser.close()
console.log(log.join('\n')); console.log(bad.length ? `${bad.length} BAD` : 'all ok'); process.exit(bad.length ? 1 : 0)
