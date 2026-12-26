import { loadPyodide } from 'pyodide'
import { pythonTool } from './python-tool.js'
import { cook } from './session.js'
import source from './py/dosa.py'

const post = self.postMessage.bind(self)
let tool = null
let next = null
let busy = false

const unpack = async text => {
  const packed = Uint8Array.from(atob(text), c => c.charCodeAt(0))
  return new Uint8Array(await new Response(new Blob([packed]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer())
}

// Python arrives as packed text, so it works offline and from disk. Nothing is downloaded.
async function boot (parts) {
  const files = {
    'pyodide.asm.wasm': ['application/wasm', await unpack(parts.wasm)],
    'python_stdlib.zip': ['application/zip', await unpack(parts.library)]
  }
  self.fetch = async url => {
    const file = files[String(url.url || url).split('/').pop()]
    if (!file) throw new TypeError('The network is switched off here')
    return new Response(file[1], { headers: { 'Content-Type': file[0] } })
  }
  // Browsers refuse module workers on pages opened from disk, so the module is turned into a plain function.
  const glue = new TextDecoder().decode(await unpack(parts.glue)).replaceAll('import.meta.url', '"https://dosa.invalid/"').replace(/export default (\w+);?\s*$/, 'return $1')
  const createPyodideModule = new Function(glue)() // eslint-disable-line no-new-func
  const pyodide = await loadPyodide({ createPyodideModule, indexURL: 'https://dosa.invalid/', lockFileContents: parts.lock, packageBaseUrl: 'https://dosa.invalid/' })
  tool = pythonTool(pyodide, source)
}

async function work () {
  if (busy || !tool) return
  busy = true
  while (next) {
    const job = next
    next = null
    await cook(tool, job, m => post({ id: job.id, ...m }), () => next !== null)
    post({ id: job.id, finished: true })
  }
  busy = false
}

self.onmessage = async ({ data }) => {
  if (data.parts) {
    try { await boot(data.parts) } catch (e) { return post({ failed: String(e?.message || e) }) }
    post({ ready: true })
  } else next = data
  work().catch(e => post({ crashed: String(e?.message || e) }))
}
