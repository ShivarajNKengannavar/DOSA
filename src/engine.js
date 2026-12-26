import { explain } from './explain.js'
import { instrument, analyze, checkExpression } from './instrument.js'
import { Asks, Typed } from './typed.js'

const TRACE = 2000
const LIMIT = 200000
class Halt extends Error { halt = true }
const HIDDEN = ['self', 'postMessage', 'fetch', 'XMLHttpRequest', 'WebSocket', 'importScripts', 'indexedDB', 'caches']

let inputs = new Set()
export const input = a => { inputs.add(a); return a }
const LETTERS = 'abcdefghijklmnopqrstuvwxyz'
const fill = (n, f) => { const a = []; for (let i = 0; i < n; i++) a[i] = f(i); return a }
export class ListNode { constructor (val = 0, next = null) { this.val = val; this.next = next } }
export class TreeNode { constructor (val = 0, left = null, right = null) { this.val = val; this.left = left; this.right = right } }

// Inputs of any size, the same ones the Python side has.
export const helpers = {
  ordered: n => input(fill(n, i => i)),
  range: n => input(fill(n, i => i)),
  descending: n => input(fill(n, i => n - i)),
  shuffled: n => {
    const a = fill(n, i => i)
    let seed = 7
    for (let i = n - 1; i > 0; i--) {
      seed = (seed * 16807) % 2147483647
      const j = seed % (i + 1)
      const t = a[i]
      a[i] = a[j]
      a[j] = t
    }
    return input(a)
  },
  word: n => { let s = ''; for (let i = 0; i < n; i++) s += LETTERS[i % 26]; return input(s) },
  brackets: n => { let s = ''; for (let i = 0; i < n; i++) s += '()'[i % 2]; return input(s) },
  same: n => { let s = ''; for (let i = 0; i < n; i++) s += 'a'; return input(s) },
  words: n => input(fill(n, i => LETTERS[i % 26] + LETTERS[(i * 7 + (i / 26 | 0)) % 26] + LETTERS[(i / 26 | 0) % 26])),
  square: n => input(fill(n, () => input(fill(n, () => 1)))),
  pairs: n => input(fill(n, i => input([i * 2, i * 2 + 1]))),
  graph: n => input(fill(n, i => { const a = []; for (const j of [i * 2 + 1, i * 2 + 2]) if (j < n) a[a.length] = j; return input(a) })),
  linked: x => {
    const values = typeof x === 'number' ? fill(x, i => i + 1) : x
    let head = null
    for (let i = values.length - 1; i >= 0; i--) head = input(new ListNode(values[i], head))
    return head
  },
  tree: n => {
    const build = (lo, hi) => {
      if (lo > hi) return null
      const mid = (lo + hi) >> 1
      return input(new TreeNode(mid, build(lo, mid - 1), build(mid + 1, hi)))
    }
    return build(1, n)
  },
  ListNode,
  TreeNode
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

function snapshotter (view) {
  const ids = new WeakMap()
  let next = 1
  return function snapshot (root) {
    let budget = 500
    const path = new Set()
    const idOf = o => { if (!ids.has(o)) ids.set(o, next++); return ids.get(o) }
    const go = (v, depth) => {
      const own = v
      if (view) v = view(v)
      if (v?.p !== undefined) return { k: 'p', t: v.t || 'object', v: v.p }
      if (v === null || typeof v !== 'object') {
        return { k: 'p', t: typeof v, v: typeof v === 'string' ? JSON.stringify(v.length > 60 ? v.slice(0, 60) + '…' : v) : typeof v === 'function' ? 'function' : typeof v === 'bigint' ? v + 'n' : Object.is(v, -0) ? '-0' : String(v) }
      }
      const id = idOf(own)
      if (path.has(own)) return { k: 'ref', id }
      if (depth > 24 || --budget < 0) return { k: 'more', id }
      path.add(own)
      let out
      if (Array.isArray(v)) {
        out = { k: 'a', id, n: v.full || v.length, items: [] }
        for (let i = 0; i < Math.min(v.length, 60); i++) out.items[i] = i in v ? go(v[i], depth + 1) : { k: 'p', t: 'empty', v: '' }
      } else if (v instanceof Set || v instanceof Map) {
        out = { k: v instanceof Set ? 's' : 'm', id, n: v.size, items: [] }
        for (const e of v) {
          if (out.items.length === 60) break
          out.items[out.items.length] = v instanceof Set ? go(e, depth + 1) : [go(e[0], depth + 1), go(e[1], depth + 1)]
        }
      } else if (v.fields) {
        out = { k: 'o', id, name: v.name || 'Entry', items: v.fields.slice(0, 30).map(([key, x]) => [key, go(x, depth + 1)]) }
      } else {
        out = { k: 'o', id, name: v.constructor?.name || 'Object', items: [] }
        for (const key in v) {
          if (out.items.length === 30) break
          if (typeof v[key] !== 'function') out.items[out.items.length] = [key, go(v[key], depth + 1)]
        }
      }
      path.delete(own)
      return out
    }
    return go(root, 0)
  }
}

function same (a, b, depth = 0) {
  if (Object.is(a, b)) return true
  if (depth > 2000 || typeof a !== 'object' || typeof b !== 'object' || !a || !b) return a === b
  if (a instanceof Set || a instanceof Map) return b instanceof a.constructor && a.size === b.size && same([...a], [...b], depth + 1)
  if (Array.isArray(a) !== Array.isArray(b)) return false
  const keys = Object.keys(a)
  return keys.length === Object.keys(b).length && keys.every(k => k in b && same(a[k], b[k], depth + 1))
}

// Typed input in JavaScript, the ways a browser, Node and contest sites offer it.
function reading (typed) {
  const prompt = () => typed.line()
  const fs = { readFileSync: from => { if (![0, '/dev/stdin'].includes(from)) throw new Error('DOSA has no files. Only typed input can be read, with readFileSync(0)'); typed.ask(); const rest = typed.text.slice(typed.at); typed.at = typed.text.length; return rest } }
  return {
    prompt,
    require: name => {
      if (/^(node:)?fs$/.test(name)) return fs
      if (name === 'prompt-sync') return () => prompt
      throw new Error(`DOSA can’t load “${name}”. To read typed input, use prompt() or require('fs').readFileSync(0, 'utf8')`)
    }
  }
}

export function execute (program, call, { record, limit, ms = Infinity, typed: text = '' }) {
  const typed = new Typed(text)
  inputs = new Set()
  const steps = []
  const hits = {}
  const logs = []
  const frames = [{ name: 'main' }]
  const { tables, parts } = program
  const snapshot = snapshotter(program.view)
  const deadline = performance.now() + ms
  let ops = 0
  let recorded = 0
  let space = 0
  let line = 0
  let nextLook = 0
  let looks = 0
  const sites = []
  let quiet = false
  let halted = false

  const halt = () => { halted = true; throw new Halt() }
  const charge = n => {
    if (quiet) return
    ops += n
    if (ops > limit) halt()
  }
  const quietly = f => { quiet = true; try { return f() } finally { quiet = false } }

  function measure (answer) {
    const seen = new Set()
    const todo = [answer]
    let total = frames.length - 1
    let top = 1
    for (const f of frames) {
      if (!f.read) continue
      for (let k = 0; k < tables[f.id].length; k++) try { todo[top++] = f.read(k) } catch { top-- }
    }
    while (top > 0) {
      const v = todo[--top]
      if (typeof v === 'string') { if (v.length > 1 && !seen.has(v) && !inputs.has(v)) { seen.add(v); total += v.length } continue }
      if (!v || typeof v !== 'object' || seen.has(v) || inputs.has(v)) continue
      seen.add(v)
      const own = parts?.(v)
      if (own) {
        total += own[0]
        for (const x of own[1]) if (typeof x === 'object' || typeof x === 'string') todo[top++] = x
      } else if (Array.isArray(v)) {
        total += v.length
        for (let i = 0; i < v.length; i++) if (typeof v[i] === 'object' || typeof v[i] === 'string') todo[top++] = v[i]
      } else if (v instanceof Map) {
        total += v.size
        for (const x of v.values()) if (typeof x === 'object') todo[top++] = x
      } else if (v instanceof Set) total += v.size
      else for (const key in v) { total++; if (typeof v[key] === 'object') todo[top++] = v[key] }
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
      if (ops >= nextLook) { nextLook = ops + 1 + (ops >> 5); quietly(() => measure()) }
      return
    }
    // Two statements can share a line, so a line ran as often as its busiest statement.
    sites[id] = (sites[id] || 0) + 1
    if (!(hits[at] >= sites[id])) hits[at] = sites[id]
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
  const enter = name => { if (!quiet) { frames[frames.length] = { name }; if (frames.length > 6000) { if (program.lib) throw new RangeError('stack'); halt() } } }
  const leave = () => {
    if (quiet) return
    // One exact look as the outermost call ends, when its lists are usually fullest.
    if (!record && frames.length === 2 && looks++ < 40) quietly(() => measure())
    frames.length--
  }
  const lib = {
    __s: step,
    __in: enter,
    __out: leave,
    __f: (name, run) => { enter(name); try { return run() } finally { leave() } },
    __sp: v => { charge(sizeOf(v)); return v },
    console: Object.fromEntries(['log', 'info', 'warn', 'error', 'table'].map(k => [k, (...a) => { if (logs.length < 200) logs[logs.length] = quietly(() => a.map(x => snapshot(x))) }])),
    ...helpers,
    ...(program.lib || reading(typed))
  }
  program.begin?.({ charge, typed, print: line => { if (logs.length < 200) logs[logs.length] = line.map(x => ({ k: 'p', t: 'text', v: x.text })) } })
  const keys = Object.keys(lib)
  let value
  let error = null
  // The Java library charges for its own loops.
  const restore = program.lib ? () => {} : chargeBuiltins(charge)
  try {
    const run = new Function(...keys, ...HIDDEN, `return (()=>{${program.js}\n;return (${call || 'undefined'}\n)})()`) // eslint-disable-line no-new-func
    value = run(...keys.map(k => lib[k]))
    if (!record) quietly(() => measure(value))
    program.end?.()
    if (typeof value?.then === 'function') throw new Error('Async code is not supported yet')
  } catch (e) {
    error = e
  } finally {
    quiet = true
    restore()
  }
  if (typed.blank && typed.asked) error = new Asks()
  if (halted) error = new Halt()
  return { steps, hits, logs, ops, recorded, space, line, value, error, snapshot, typed: typed.report() }
}

const clean = e => e.message.replace(/ \(\d+:\d+\)$/, '')
export const kindOf = r => r.error instanceof Asks ? 'asks' : r.error instanceof Halt ? 'halt' : r.error instanceof RangeError && /stack/i.test(r.error.message) ? 'recursion' : r.error ? 'error' : 'done'
const cache = { code: null, program: null }
function prepare (code) {
  if (cache.code !== code) Object.assign(cache, { code, program: instrument(code) })
  return cache.program
}

export const jsTool = {
  analyze (code) {
    try { return { ...analyze(code), pointers: prepare(code).pointers, lines: explain(code) } } catch (e) { return { syntax: true, line: e.loc?.line, message: clean(e) } }
  },
  cook (code, call, expect, typed) {
    try {
      if (call) call = checkExpression(call)
      if (expect) expect = checkExpression(expect)
    } catch (e) { return { kind: 'syntax', field: true, message: clean(e) } }
    const r = execute(prepare(code), call, { record: true, limit: LIMIT, ms: 1500, typed })
    const kind = kindOf(r)
    const out = { kind, steps: r.steps, hits: r.hits, recorded: r.recorded, ops: r.ops, logs: r.logs, typed: r.typed, line: r.recorded ? r.line : null }
    if (kind === 'error') return { ...out, message: r.error?.message ?? String(r.error) }
    if (kind !== 'done') return out
    out.got = r.snapshot(r.value)
    if (!expect) return out
    const want = execute({ js: '', tables: [] }, expect, { limit: LIMIT })
    if (want.error) return { kind: 'syntax', field: true, message: clean(want.error) }
    return { ...out, want: want.snapshot(want.value), same: same(r.value, want.value) }
  },
  probe (code, call, n, typed) {
    const r = execute(prepare(code), call && `((n) => (${checkExpression(call)}))(${n})`, { limit: 2500000, ms: 500, typed })
    return { kind: kindOf(r), ops: r.ops, space: r.space, message: r.error?.message }
  }
}
