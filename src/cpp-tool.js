import { compile } from './cpp/compile.js'
import * as runtime from './cpp/lib.js'
import { types, begin, takeInput, view, parts, alike, $flush, $said } from './cpp/lib.js'
import { execute, kindOf, input } from './engine.js'
import { explain } from './explain.js'

const lib = { ...Object.fromEntries(Object.entries(runtime).filter(([k]) => k[0] === '$')), ...types }
const hooks = { lib, view, parts, end: $flush, begin: h => { takeInput(input); begin(h) } }
const cache = new Map()
function prepare (code, friendly = false) {
  const key = friendly + code
  if (!cache.has(key)) {
    if (cache.size > 40) cache.clear()
    cache.set(key, Object.assign(compile(code, { friendly }), hooks))
  }
  return cache.get(key)
}
const HELPED = /\b(shuffled|word)\(\d+\)/

// What to feed each parameter, read straight from its type.
const number = t => t?.k === 'b' && !['bool', 'char', 'uchar', 'void'].includes(t.n)
function kind (t, name) {
  if (t.k === 'r') t = t.of
  if (t.k === 't') return 'int'
  if (t.k === 'p' && t.of.k === 'c') { const { c } = t.of; const own = [...c.fields.values()].filter(f => f.t.k === 'p' && f.t.of.c === c).map(f => f.name); return own.includes('left') ? 'tree' : own.length ? 'linked' : 'none' }
  if (number(t)) return 'int'
  if (t.k === 'b') return t.n === 'bool' ? 'flag' : t.n === 'void' ? 'none' : 'letter'
  if (t.n === 'string') return 'word'
  if (t.k === 'p' && t.of.n === 'char') return 'word'
  const of = t.k === 'p' || t.k === 'a' ? t.of : ['vector', 'list', 'deque', 'queue', 'stack', 'set', 'multiset', 'unordered_set'].includes(t.n) ? t.a[0] : null
  if (!of) return 'none'
  if (of.n === 'char') return 'word'
  if (of.n === 'string') return 'words'
  if (of.n === 'pair') return number(of.a[0]) && number(of.a[1]) ? 'pairs' : 'none'
  if (of.k === 's' || of.k === 'a') {
    if (/^(graph|adj|adjacency|neighbou?rs|g)$/i.test(name)) return 'graph'
    return /^(edges|intervals|pairs|points|meetings|prerequisites)$/i.test(name) ? 'pairs' : 'grid'
  }
  return number(of) ? 'list' : 'none'
}

function walk (n, see) {
  if (!n || typeof n !== 'object') return
  if (Array.isArray(n)) return n.forEach(x => walk(x, see))
  if (n.type) see(n)
  for (const k in n) if (!['loc', 'typ', 'mods', 'returns', 'template'].includes(k)) walk(n[k], see)
}

function describe (code) {
  const program = prepare(code)
  const { main, tree } = program
  const found = program.functions.filter(m => /^\w+$/.test(m.name)).map(m => ({ m, head: m.name }))
  const holders = program.classes.filter(c => !c.outer && !c.args.length && (c.name === 'Solution' || (!found.length && ![...c.fields.values()].some(f => !f.static) && program.classes.length === 1)))
  for (const c of holders) for (const m of [...c.methods.values()].flat()) if (m.body && m.access === 'public' && /^\w+$/.test(m.name)) found.push({ m, head: m.static ? `${c.name}::${m.name}` : c.makes.length && !c.makes.some(x => !x.params.length) ? null : `${c.name}().${m.name}` })
  const called = new Map(found.map(f => { const set = new Set(); walk(f.m.body, n => { if (n.type === 'CallExpression') set.add(n.callee.name || n.callee.property?.name) }); return [f, set] }))
  const types = m => { if (!m.tparams) return program.sign(m).ps; return m.params.map(p => templated(p.typ)) }
  const functions = found.filter(f => f.head).map(f => ({
    name: f.m.name,
    head: f.head,
    params: types(f.m).map((t, i) => ({ name: f.m.params[i].name, kind: kind(t, f.m.params[i].name) })),
    helper: found.some(o => o !== f && called.get(o).has(f.m.name))
  }))
  const literals = []
  for (const s of main ? main.body.body : tree.body) {
    if (s.type !== 'VariableDeclaration') continue
    for (const d of s.declarations) {
      let e = d.init
      if (!e || !d.typ) continue
      if (e.type === 'Construct' && e.declared && e.brace) e = { ...e, type: 'ArrayExpression', elements: e.arguments }
      const of = d.typ.arr?.n || (d.typ.n === 'vector' && d.typ.a?.[0]?.n)
      const k = e.type === 'ArrayExpression' && ['int', 'll', 'double'].includes(of) && !d.typ.size && e.elements.length && e.elements.every(x => x.type === 'Literal') ? 'list' : e.kind === 'string' && d.typ.n === 'string' && e.value.length > 1 ? 'word' : e.kind === 'int' && !d.typ.arr ? 'int' : null
      if (k) literals.push({ name: d.id.name, kind: k, at: [e.start, e.end] })
    }
  }
  return { functions, literals, callsOwn: !!main || program.loose > 0, pointers: program.pointers, lines: explain(code, tree) }
}
// A template parameter reads as a whole number.
function templated (t) {
  if (t.ref || t.ptr) return t.ref ? templated(t.ref) : { k: 'p', of: templated(t.ptr) }
  if (t.arr) return { k: 'a', of: templated(t.arr) }
  if (t.a) return { k: 's', n: t.n, a: t.a.map(x => x.value ? {} : templated(x)) }
  return t.n === 'string' ? { k: 's', n: 'string', a: [] } : { k: 'b', n: 'int' }
}

const bare = program => ({ ...program, js: program.js.replace(/\/\*run\*\/[\s\S]*$/, '') })
const quietly = t => !t || (t.k === 'b' && t.n === 'void')
export const cppTool = {
  analyze (code) {
    try { return describe(code) } catch (e) { return { syntax: true, line: e.loc?.line, message: e.message } }
  },
  cook (code, call, expect, typed) {
    const program = prepare(code)
    let run
    let want
    try {
      run = call ? program.expression(call) : { js: program.mainJs, t: null }
      if (expect) want = program.expression(expect, { want: quietly(run.t) ? undefined : run.t })
    } catch (e) { return { kind: 'syntax', field: true, message: e.message } }
    const r = execute(program, run.js, { record: true, limit: 200000, ms: 1500, typed })
    const kind = kindOf(r)
    const out = { kind, steps: r.steps, hits: r.hits, recorded: r.recorded, ops: r.ops, logs: r.logs, typed: r.typed, line: r.recorded ? r.line : null }
    if (kind === 'error') return { ...out, message: $said(r.error) }
    if (kind !== 'done') return out
    out.got = !call || quietly(run.t) ? null : r.snapshot(r.value)
    if (!expect) return out
    const answer = execute(bare(program), want.js, { limit: 200000 })
    if (answer.error) return { kind: 'syntax', field: true, message: $said(answer.error) }
    return { ...out, want: answer.snapshot(answer.value), same: alike(r.value, answer.value) }
  },
  probe (code, call, n, typed) {
    const program = prepare(code, HELPED.test(code))
    const run = call ? `((n) => (${program.expression(call, { n: true }).js}))(${n})` : program.mainJs
    const r = execute(program, run, { limit: 2500000, ms: 500, typed })
    return { kind: kindOf(r), ops: r.ops, space: r.space, message: r.error && $said(r.error) }
  }
}
