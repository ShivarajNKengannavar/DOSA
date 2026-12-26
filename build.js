import { build } from 'esbuild'
import { readFileSync, writeFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'

const shared = { bundle: true, minify: true, target: 'es2022', loader: { '.woff2': 'dataurl', '.py': 'text' }, logLevel: 'warning' }
const text = async (entry, banner = '') => (await build({ ...shared, format: 'iife', banner: { js: banner }, entryPoints: [entry], write: false, external: ['node:*', 'ws'] })).outputFiles[0].text

// Pyodide refuses to start if its worker can load scripts. Ours never needs to.
const NO_SCRIPTS = "self.importScripts=()=>{throw new Error('Loading scripts is switched off here')};"

// Workers are embedded as text so the page also works when opened straight from disk.
const [js, py] = await Promise.all([text('src/worker.js'), text('src/worker-python.js', NO_SCRIPTS)])
await build({
  ...shared,
  format: 'iife',
  entryPoints: { intro: 'src/main.js', play: 'src/play.js' },
  outdir: 'dist',
  define: { WORKER_SOURCE: JSON.stringify(js) }
})

const file = name => readFileSync(new URL(`node_modules/pyodide/${name}`, import.meta.url))
const pack = name => gzipSync(file(name), { level: 9 }).toString('base64')
writeFileSync('dist/python.js', `window.DOSA_PYTHON=${JSON.stringify({
  worker: py,
  parts: { wasm: pack('pyodide.asm.wasm'), library: pack('python_stdlib.zip'), glue: pack('pyodide.asm.mjs'), lock: JSON.stringify({ ...JSON.parse(file('pyodide-lock.json')), packages: {} }) }
})}`)
