import { build } from 'esbuild'

const shared = { bundle: true, minify: true, format: 'iife', target: 'es2022', loader: { '.woff2': 'dataurl' }, logLevel: 'warning' }

// The worker is embedded as text so the page also works when opened straight from disk.
const worker = await build({ ...shared, entryPoints: ['src/worker.js'], write: false })
await build({
  ...shared,
  entryPoints: { intro: 'src/main.js', play: 'src/play.js' },
  outdir: 'dist',
  define: { WORKER_SOURCE: JSON.stringify(worker.outputFiles[0].text) }
})
