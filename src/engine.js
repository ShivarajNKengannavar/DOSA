import { instrument, checkExpression } from './instrument.js'
import { fit } from './fit.js'

const TRACE = 2000
const LIMIT = 200000
class Halt extends Error {}
const HIDDEN = ['self', 'postMessage', 'fetch', 'XMLHttpRequest', 'WebSocket', 'importScripts', 'indexedDB', 'caches']

const inputs = new WeakSet()
const input = a => { inputs.add(a); return a }
export const helpers = {
  range: n => { const a = []; for (let i = 0; i < n; i++) a[i] = i; return input(a) },
  reversed: n => { const a = []; for (let i = 0; i < n; i++) a[i] = n - i; return input(a) },
  shuffled: n => {
    const a = []
    let seed = 7
    for (let i = 0; i < n; i++) a[i] = i
    for (let i = n - 1; i > 0; i--) {
      seed = (seed * 16807) % 2147483647
      const j = seed % (i + 1)
      const t = a[i]
      a[i] = a[j]
      a[j] = t
    }
    return input(a)
  }
}

const sizeOf = v => v == null ? 0 : typeof v === 'string' || Array.isArray(v) ? v.length : v.size ?? 0
const log2 = n => Math.ceil(n * Math.log2(Math.max(2, n)))

// Built-ins hide loops, so each one is charged for the values it goes through.
function chargeBuiltins (charge) {
  const undo = []
  const wrap = (owner, name, cost) => {
    const original = owner[name]
    if (!original) return
    const value = function (...args) {
      const before = sizeOf(this)
      const result = original.apply(this, args)
      charge(cost(this, args, result, before))
      return result
    }
    const old = Object.getOwnPropertyDescriptor(owner, name)
    Object.defineProperty(owner, name, { value, configurable: true, writable: true, enumerable: false })
    undo.push(() => Object.defineProperty(owner, name, old))
  }
  const whole = self => sizeOf(self)
  const made = (self, args, result) => sizeOf(result)
  const found = (self, args, result) => typeof result === 'number' && result >= 0 ? result + 1 : sizeOf(self)
  wrap(Array.prototype, 'includes', (self, [x], hit) => {
    if (!hit) return self.length
    for (let i = 0; i < self.length; i++) if (self[i] === x) return i + 1
    return self.length
  })
  for (const m of ['indexOf', 'lastIndexOf']) { wrap(Array.prototype, m, found); wrap(String.prototype, m, found) }
  for (const m of ['slice', 'concat', 'toReversed', 'with']) wrap(Array.prototype, m, made)
  for (const m of ['reverse', 'join', 'fill']) wrap(Array.prototype, m, whole)
  for (const m of ['shift', 'unshift', 'splice']) wrap(Array.prototype, m, (self, args, result, before) => m === 'splice' ? Math.max(1, before - Math.max(0, args[0] < 0 ? before + args[0] : args[0] || 0)) : before)
  for (const m of ['sort', 'toSorted']) wrap(Array.prototype, m, self => log2(self.length))
  for (const m of ['slice', 'substring', 'repeat', 'toLowerCase', 'toUpperCase']) wrap(String.prototype, m, made)
  for (const m of ['split', 'includes', 'replace', 'replaceAll']) wrap(String.prototype, m, whole)
  for (const m of ['keys', 'values', 'entries', 'assign']) wrap(Object, m, (self, args, result) => sizeOf(result))
  wrap(Array, 'from', made)
  return () => undo.reverse().forEach(f => f())
}

function snapshotter () {
  const ids = new WeakMap()
  let next = 1
  return function snapshot (root) {
    let budget = 500
    const path = new Set()
    const idOf = o => { if (!ids.has(o)) ids.set(o, next++); return ids.get(o) }
    const go = (v, depth) => {
      if (v === null || typeof v !== 'object') {
        return { k: 'p', t: typeof v, v: typeof v === 'string' ? JSON.stringify(v.length > 60 ? v.slice(0, 60) + '…' : v) : typeof v === 'function' ? 'function' : typeof v === 'bigint' ? v + 'n' : Object.is(v, -0) ? '-0' : String(v) }
      }
      const id = idOf(v)
      if (path.has(v)) return { k: 'ref', id }
      if (depth > 24 || --budget < 0) return { k: 'more', id }
      path.add(v)
      let out
      if (Array.isArray(v)) {
        out = { k: 'a', id, n: v.length, items: [] }
        for (let i = 0; i < Math.min(v.length, 60); i++) out.items[i] = i in v ? go(v[i], depth + 1) : { k: 'p', t: 'empty', v: '' }
      } else if (v instanceof Set || v instanceof Map) {
        out = { k: v instanceof Set ? 's' : 'm', id, n: v.size, items: [] }
        for (const e of v) {
          if (out.items.length === 60) break
          out.items[out.items.length] = v instanceof Set ? go(e, depth + 1) : [go(e[0], depth + 1), go(e[1], depth + 1)]
        }
      } else {
        out = { k: 'o', id, name: v.constructor?.name || 'Object', items: [] }
        for (const key in v) {
          if (out.items.length === 30) break
          if (typeof v[key] !== 'function') out.items[out.items.length] = [key, go(v[key], depth + 1)]
        }
      }
      path.delete(v)
      return out
    }
    return go(root, 0)
  }
}

function same (a, b, depth = 0) {
  if (Object.is(a, b)) return true
  if (depth > 200 || typeof a !== 'object' || typeof b !== 'object' || !a || !b) return a === b
  if (a instanceof Set || a instanceof Map) return b instanceof a.constructor && a.size === b.size && same([...a], [...b], depth + 1)
  if (Array.isArray(a) !== Array.isArray(b)) return false
  const keys = Object.keys(a)
  return keys.length === Object.keys(b).length && keys.every(k => k in b && same(a[k], b[k], depth + 1))
}

function execute (program, call, { record, limit, ms = Infinity }) {
  const steps = []
  const hits = {}
  const logs = []
  const frames = [{ name: 'main' }]
  const { tables } = program
  const snapshot = snapshotter()
  const deadline = performance.now() + ms
  let ops = 0
  let recorded = 0
  let space = 0
  let line = 0
  let quiet = false
  let halted = false

  const halt = () => { halted = true; throw new Halt() }
  const charge = n => {
    if (quiet) return
    ops += n
    if (ops > limit) halt()
  }
  const quietly = f => { quiet = true; try { return f() } finally { quiet = false } }

  function measure () {
    const seen = new Set()
    let total = frames.length - 1
    for (const f of frames) {
      if (!f.read) continue
      for (let k = 0; k < tables[f.id].length; k++) {
        let v
        try { v = f.read(k) } catch { continue }
        if (!v || typeof v !== 'object' || seen.has(v) || inputs.has(v)) continue
        seen.add(v)
        total += sizeOf(v)
        if (Array.isArray(v)) { if (typeof v[0] === 'object') for (let i = 0; i < v.length; i++) { const row = v[i]; if (row && !inputs.has(row) && !seen.has(row)) { if (typeof row === 'object') seen.add(row); total += sizeOf(row) } } } else if (v.size === undefined) for (const _ in v) total++ // eslint-disable-line
      }
    }
    if (total > space) space = total
  }

  function step (at, id, read) {
    if (quiet) return
    line = at
    if (++ops > limit || halted || ((ops & 1023) === 0 && performance.now() > deadline)) halt()
    const frame = frames[frames.length - 1]
    frame.id = id
    frame.read = read
    if (!record) {
      if (ops < 512 || (ops & 63) === 0) quietly(measure)
      return
    }
    hits[at] = (hits[at] || 0) + 1
    recorded++
    if (steps.length >= TRACE) return
    quietly(() => {
      const vars = []
      tables[id].forEach((name, k) => {
        let v
        try { v = read(k) } catch { return }
        if (typeof v !== 'function' && v !== undefined) vars[vars.length] = [name, snapshot(v)]
      })
      steps[steps.length] = { line: at, vars, stack: frames.map(f => f.name), logs: logs.length }
    })
  }
  const enter = name => { if (!quiet) { frames[frames.length] = { name }; if (frames.length > 6000) halt() } }
  const leave = () => { if (!quiet) frames.length-- }
  const lib = {
    __s: step,
    __in: enter,
    __out: leave,
    __f: (name, run) => { enter(name); try { return run() } finally { leave() } },
    __sp: v => { charge(sizeOf(v)); return v },
    console: Object.fromEntries(['log', 'info', 'warn', 'error', 'table'].map(k => [k, (...a) => { if (logs.length < 200) logs[logs.length] = quietly(() => a.map(x => snapshot(x))) }])),
    ...helpers
  }
  const keys = Object.keys(lib)
  let value
  let error = null
  const restore = chargeBuiltins(charge)
  try {
    const run = new Function(...keys, ...HIDDEN, `return (()=>{${program.js}\n;return (${call || 'undefined'}\n)})()`) // eslint-disable-line no-new-func
    value = run(...keys.map(k => lib[k]))
    if (typeof value?.then === 'function') throw new Error('Async code is not supported yet')
  } catch (e) {
    error = e
  } finally {
    quiet = true
    restore()
  }
  if (halted) error = new Halt()
  return { steps, hits, logs, ops, recorded, space, line, value, error, snapshot }
}

// Names the loop variables that stood still while the code was going round in circles.
function frozenNames (steps) {
  const tail = steps.slice(-120)
  if (tail.length < 120) return []
  const last = tail[tail.length - 1]
  const still = list => ([name, v]) => v.k === 'p' && list.every(s => {
    const hit = s.vars.find(x => x[0] === name)
    return !hit || hit[1].v === v.v
  })
  const frozen = last.vars.filter(still(tail))
  const moved = frozen.filter(x => !still(steps)(x))
  return (moved.length ? moved : frozen).map(x => x[0])
}

export function runCode ({ code, call, expect }) {
  let program
  try {
    program = instrument(code)
  } catch (e) {
    return { status: 'syntax', line: e.loc?.line, message: e.message.replace(/ \(\d+:\d+\)$/, '') }
  }
  let want
  try {
    if (call?.trim()) call = checkExpression(call)
    if (expect?.trim()) want = execute({ js: '', tables: [] }, checkExpression(expect), { limit: LIMIT }).value
  } catch (e) {
    return { status: 'syntax', field: true, message: e.message.replace(/ \(\d+:\d+\)$/, '') }
  }
  const r = execute(program, call, { record: true, limit: LIMIT, ms: 1500 })
  const base = { steps: r.steps, hits: r.hits, total: r.recorded, ops: r.ops, logs: r.logs, pointers: program.pointers }
  if (r.error instanceof Halt || r.error instanceof RangeError) return { ...base, status: 'stuck', line: r.line, frozen: frozenNames(r.steps), deep: r.error instanceof RangeError || r.steps.at(-1)?.stack.length > 500 }
  if (r.error) return { ...base, status: 'error', line: r.line, message: r.error?.message ?? String(r.error) }
  const result = { ...base, got: r.snapshot(r.value) }
  if (!expect?.trim()) return { ...result, status: 'done' }
  return { ...result, status: same(r.value, want) ? 'pass' : 'wrong', want: r.snapshot(want) }
}

export function measureGrowth ({ code, grow }) {
  if (!grow?.trim()) return null
  const program = instrument(code)
  const expression = checkExpression(grow)
  const sample = sizes => {
    const points = []
    for (const n of sizes) {
      const r = execute(program, `(${expression})(${n})`, { limit: 2500000, ms: 500 })
      if (r.error instanceof Halt || r.error instanceof RangeError) return { points, broke: n }
      if (r.error) throw r.error
      points.push({ n, ops: r.ops, space: r.space })
    }
    return { points, broke: null }
  }
  let { points, broke } = sample([16, 32, 64, 128, 256, 512, 1024])
  const dense = points.length < 4
  if (dense) ({ points, broke } = sample(Array.from({ length: 22 }, (_, i) => i + 3)))
  if (points.length < 4) return { points, broke, time: null, space: null }
  return { points, broke, time: fit(points.map(p => [p.n, p.ops]), dense), space: fit(points.map(p => [p.n, p.space]), dense) }
}
