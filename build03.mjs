// node build03.mjs : bundle src/ and data/ into one offline file, Rauschen-03.html. Same inputs give the same bytes.
import { build } from 'esbuild'
import { readFileSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
const read = f => readFileSync(f, 'utf8'), base = { bundle: true, minify: true, write: false, format: 'iife', target: 'es2022', legalComments: 'none' }
const worker = { name: 'worker', setup(b) { b.onResolve({ filter: /^worker:/ }, a => ({ path: new URL('src/' + a.path.slice(9), import.meta.url).pathname, namespace: 'worker' })); b.onLoad({ filter: /.*/, namespace: 'worker' }, async a => ({ contents: (await build({ ...base, entryPoints: [a.path] })).outputFiles[0].text, loader: 'text' })) } }
const js = (await build({ ...base, entryPoints: ['src/main.js'], loader: { '.gz': 'base64', '.html': 'text' }, plugins: [worker] })).outputFiles[0].text.replaceAll('</script', '<\\/script')
const css = read('src/style.css').replace('/*FONT*/', readFileSync('src/schibsted.woff2').toString('base64')), licences = `<!--\nThree.js, MIT, (c) 2010-2025 three.js authors\n${read('node_modules/three/LICENSE')}\nSchibsted Grotesk\n${read('src/schibsted-OFL.txt').replaceAll('--', '- -')}\n-->`
const html = read('src/index.html').replace('/*CSS*/', () => css).replace('/*JS*/', () => js) + licences; writeFileSync('Rauschen-03.html', html)
console.log('Rauschen-03.html', (html.length / 1e6).toFixed(2), 'MB', createHash('sha256').update(html).digest('hex').slice(0, 16))
