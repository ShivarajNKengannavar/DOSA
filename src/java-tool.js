import { compile } from './java/compile.js'
import * as runtime from './java/lib.js'
import { classes, errors, statics, begin, takeInput, view, parts, alike, Base, Record, Enum, $flush, $str } from './java/lib.js'
import { execute, kindOf, input } from './engine.js'
import { explain } from './explain.js'

const lib = { ...Object.fromEntries(Object.entries(runtime).filter(([k]) => k[0] === '$')), $K: statics, $C: classes, $E: errors, $Base: Base, $Record: Record, $Enum: Enum }
const hooks = { lib, view, parts, end: $flush, begin: h => { takeInput(input); begin(h) } }
const cache = new Map()
function prepare (code, friendly = false) {
  const key = friendly + code
  if (!cache.has(key)) {
    if (cache.size > 40) cache.clear()
    cache.set(key, { ...compile(code, { friendly }), ...hooks })
  }
  return cache.get(key)
}
const HELPED = /\b(shuffled|word)\(\d+\)/
const said = e => e instanceof errors.Throwable ? $str(e).replace(/^java\.\w+\.(\w+\.)?/, '') : e?.message ?? String(e)

// What to feed each parameter, read straight from its type.
function kind (p, name, uses) {
  const t = p.n === 'Integer' || p.n === 'Long' ? { n: 'int' } : p
  if (t.c) { const own = [...t.c.fields].filter(([, f]) => f.t.c === t.c).map(([k]) => k); return own.includes('left') ? 'tree' : own.length ? 'linked' : 'none' }
  if (['int', 'long', 'double', 'float', 'short', 'byte', 'Double'].includes(t.n)) return 'int'
  if (t.n === 'boolean' || t.n === 'Boolean') return 'flag'
  if (t.n === 'String' || t.n === 'CharSequence') return 'word'
  if (t.n === 'char' || t.n === 'Character') return 'letter'
  const of = t.of || (['List', 'ArrayList', 'LinkedList', 'Collection', 'Queue', 'Deque', 'Set', 'Iterable'].includes(t.n) && t.a?.[0])
  if (!of) return 'none'
  if (of.n === 'char') return 'word'
  if (of.n === 'String') return 'words'
  if (of.of || of.a) {
    if (/^(graph|adj|adjacency|neighbou?rs)$/i.test(name)) return 'graph'
    return /^(edges|intervals|pairs|points|meetings|prerequisites)$/i.test(name) ? 'pairs' : of.of || uses ? 'grid' : 'graph'
  }
  return ['int', 'long', 'double', 'Integer', 'Long', 'Double'].includes(of.n) ? 'list' : 'none'
}

function walk (n, see) {
  if (!n || typeof n !== 'object') return
  if (Array.isArray(n)) return n.forEach(x => walk(x, see))
  if (n.type) see(n)
  for (const k in n) if (!['loc', 'cls', 'sig', 'typ', 'mods', 'returns'].includes(k)) walk(n[k], see)
}

function describe (code) {
  const program = prepare(code)
  const { top, main, tree } = program
  const found = []
  const from = (c, head) => { for (const m of c.methods) if (m.node && !m.abstract && m !== main) found.push({ m, head: head(m) }) }
  from(top, m => m.name)
  const named = program.classes.filter(c => c.outer === top && c.kind === 'class' && !c.mods.has('abstract'))
  const holders = named.filter(c => c.name === 'Solution' || c === main?.cls || (!found.length && named.length === 1 && ![...c.fields.values()].some(f => !f.static)))
  for (const c of holders) from(c, m => m.static ? `${c.name}.${m.name}` : c.makes.some(x => !x.params.length) ? `new ${c.name}().${m.name}` : null)
  const called = new Map(found.map(f => { const set = new Set(); walk(f.m.node.value.body, n => { if (n.type === 'CallExpression') set.add(n.callee.name || n.callee.property?.name) }); return [f, set] }))
  const functions = found.filter(f => f.head).map(f => ({
    name: f.m.name,
    head: f.head,
    params: f.m.node.value.params.map((p, i) => ({ name: p.name, kind: kind(f.m.params[i], p.name, called.get(f).has('get')) })),
    helper: found.some(o => o !== f && called.get(o).has(f.m.name))
  }))
  const literals = []
  const body = main ? main.node.value.body.body : tree.body
  for (const s of body) {
    if (s.type !== 'VariableDeclaration') continue
    for (const d of s.declarations) {
      const e = d.init
      if (!e) continue
      const flat = e.type === 'ArrayExpression' ? e : e.type === 'NewArray' && e.init
      const of = d.typ.of?.n
      const k = flat && ['int', 'long', 'double', 'Integer'].includes(of) && flat.elements.length && flat.elements.every(x => x.type === 'Literal') ? 'list' : e.kind === 'String' && e.value.length > 1 ? 'word' : e.kind === 'int' ? 'int' : null
      if (k) literals.push({ name: d.id.name, kind: k, at: [e.start, e.end] })
    }
  }
  const lines = explain(code, tree)
  for (const n of program.textual) {
    const line = Object.keys(lines).findLast(k => +k <= n)
    if (line) lines[line] += ' Careful: real Java compares two Strings with ⟦==⟧ as objects, so it can say false for the same text. Use ⟦equals⟧.'
  }
  return { functions, literals, callsOwn: !!main || program.loose > 0, pointers: program.pointers, lines }
}

export const javaTool = {
  analyze (code) {
    try { return describe(code) } catch (e) { return { syntax: true, line: e.loc?.line, message: e.message } }
  },
  cook (code, call, expect, typed) {
    const program = prepare(code)
    let run
    let want
    try {
      run = call ? program.expression(call) : { js: program.mainJs, t: null }
      if (expect) want = program.expression(expect, { want: !run.t || run.t.n === 'void' ? undefined : run.t })
    } catch (e) { return { kind: 'syntax', field: true, message: e.message } }
    const r = execute(program, run.js, { record: true, limit: 200000, ms: 1500, typed })
    const kind = kindOf(r)
    const out = { kind, steps: r.steps, hits: r.hits, recorded: r.recorded, ops: r.ops, logs: r.logs, typed: r.typed, line: r.recorded ? r.line : null }
    if (kind === 'error') return { ...out, message: said(r.error) }
    if (kind !== 'done') return out
    const quiet = !call || run.t?.n === 'void'
    out.got = quiet ? null : r.snapshot(r.value)
    if (!expect) return out
    const answer = execute(prepareEmpty(program), want.js, { limit: 200000 })
    if (answer.error) return { kind: 'syntax', field: true, message: said(answer.error) }
    // The two runs have their own classes, so a list or a tree is compared by what is in it.
    return { ...out, want: answer.snapshot(answer.value), same: alike(r.value, answer.value) }
  },
  probe (code, call, n, typed) {
    const program = prepare(code, HELPED.test(code))
    const run = call ? `((n) => (${program.expression(call, { n: true }).js}))(${n})` : program.mainJs
    const r = execute(program, run, { limit: 2500000, ms: 500, typed })
    return { kind: kindOf(r), ops: r.ops, space: r.space, message: r.error && said(r.error) }
  }
}
const prepareEmpty = program => ({ ...program, js: program.js.replace(/\/\*run\*\/[\s\S]*$/, '') })
