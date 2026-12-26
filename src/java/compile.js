// Checks Java types and turns the code into JavaScript that records every step and behaves like Java.
import { parser, JavaError, PRIMS } from './parse.js'
import { checkAssigned } from './assigned.js'
import { lib, FIELDS, INTERFACES, parseType } from './sigs.js'

const T = n => ({ n })
const ANY = T('?')
const [INT, LONG, DOUBLE, CHAR, BOOL, VOID, STRING, OBJECT, NULL, LIT] = ['int', 'long', 'double', 'char', 'boolean', 'void', 'String', 'Object', 'null', 'lit'].map(T)
const BOX = { int: 'Integer', long: 'Long', double: 'Double', float: 'Float', char: 'Character', boolean: 'Boolean', byte: 'Byte', short: 'Short' }
const UNBOX = Object.fromEntries(Object.entries(BOX).map(([a, b]) => [b, a]))
const RANK = { byte: 1, short: 2, char: 2, int: 3, long: 4, float: 5, double: 6 }
const RESERVED = new Set('let var function in of delete typeof arguments eval await yield with export debugger async get set undefined NaN Infinity Math Number BigInt String Object Array Map Set Symbol name'.split(' '))
const q = JSON.stringify
const prim = t => PRIMS.has(t.n)
const numeric = t => t.n in RANK
const loose = t => t.n === '?' || t.tv
const array = t => t.n === '[]'
const plainOf = t => prim(t) ? t : UNBOX[t.n] ? T(UNBOX[t.n]) : null
const boxed = t => prim(t) ? T(BOX[t.n]) : t
export const show = t => t.n === '[]' ? show(t.of) + '[]' : t.n === '?' ? 'Object' : t.n === 'null' ? '<null>' : t.n === 'lit' ? 'list' : t.a?.length ? `${t.n}<${t.a.map(show).join(',')}>` : t.n
const subst = (t, map) => !t ? t : t.tv || (map && t.n in map && !t.c) ? (map && map[t.n]) || t : t.of ? { ...t, of: subst(t.of, map) } : t.a ? { ...t, a: t.a.map(x => subst(x, map)) } : t

const HELPERS = { ordered: LIT, range: LIT, descending: LIT, shuffled: LIT, word: STRING, brackets: STRING, same: STRING, square: LIT, pairs: LIT, graph: LIT, linked: LIT, tree: LIT, words: LIT }
const NODES = {
  ListNode: 'class ListNode { int val; ListNode next; ListNode() {} ListNode(int val) { this.val = val; } ListNode(int val, ListNode next) { this.val = val; this.next = next; } }',
  TreeNode: 'class TreeNode { int val; TreeNode left; TreeNode right; TreeNode() {} TreeNode(int val) { this.val = val; } TreeNode(int val, TreeNode left, TreeNode right) { this.val = val; this.left = left; this.right = right; } }'
}

export function compile (code, { friendly = false } = {}) {
  const tree = parser(code, { friendly }).program()
  const textual = new Set()
  const fail = (m, node) => { throw new JavaError(m, node?.loc?.start.line ?? node?.line ?? 1) }
  const classes = new Map()
  const all = []
  const tables = []
  const pointers = {}
  const captured = []
  let unique = 0
  let source = code
  let recording = true
  let cls = null
  let fn = null
  let scopes = []
  let hoisted = null
  let element = null

  // ---- classes and types
  const newClass = (name, kind, outer, extra) => ({ name, js: `${name || 'Anonymous'}$${++unique}`, kind, outer, fields: new Map(), methods: [], makes: [], vars: [], generics: {}, inner: new Map(), static: true, base: null, faces: [], mods: new Set(), ...extra })
  const top = newClass('Main', 'class', null, { top: true })

  function findClass (name, from = cls) {
    const parts = name.split('.')
    let c = null
    for (let k = from; k && !c; k = k.outer) for (let b = k; b && !c; b = b.base?.c) c = b.inner.get(parts[0]) || (b.name === parts[0] && !b.top ? b : null)
    for (const s of [...scopes].reverse()) if (!c && s.classes?.has(parts[0])) c = s.classes.get(parts[0])
    c ||= classes.get(parts[0])
    for (const p of parts.slice(1)) c = c?.inner.get(p)
    return c || null
  }
  const typeVar = (name, from = cls) => {
    for (let f = fn; f; f = f.outer) if (f.generics?.[name]) return f.generics[name]
    for (let k = from; k; k = k.outer) if (k.generics[name]) return k.generics[name]
    return null
  }
  function type (t, from = cls) {
    if (t.of) return { n: '[]', of: type(t.of, from) }
    if (PRIMS.has(t.n) || t.n === 'void' || t.n === '?') return T(t.n)
    const v = typeVar(t.n, from)
    if (v) return v
    const a = Array.isArray(t.a) ? t.a.map(x => { if (PRIMS.has(x.n)) fail(`unexpected type: ${x.n} can’t go inside < >. Use ${BOX[x.n]}`, t); return type(x, from) }) : undefined
    const c = findClass(t.n, from)
    if (c) return { n: c.name, c, a }
    if (!lib[t.n] || (lib[t.n].tool && !lib[t.n].makes)) {
      if (t.n === 'Scanner' || t.n === 'BufferedReader') fail(`DOSA can’t read typed input, so ${t.n} doesn’t work here. Put the values straight into the code`, t)
      fail(`cannot find symbol: class ${t.n}`, t)
    }
    return { n: t.n, a }
  }

  // Direct supertypes, with type arguments filled in.
  function supers (t) {
    if (t.tv) return [t.bound || OBJECT]
    if (t.c) {
      const map = {}
      t.c.vars.forEach((v, i) => { map[v] = t.a?.[i] || ANY })
      const up = [...(t.c.base ? [t.c.base] : []), ...t.c.faces]
      return (up.length ? up : [OBJECT]).map(x => subst(x, map))
    }
    if (t.n === '[]' || !lib[t.n]) return t.n === 'Object' ? [] : [OBJECT]
    const map = {}
    lib[t.n].vars.forEach((v, i) => { map[v] = t.a?.[i] || ANY })
    return lib[t.n].up.map(x => subst(x, map))
  }
  const same = (a, b) => a.c || b.c ? a.c === b.c : a.n === b.n
  function asSuper (t, want) {
    if (same(t, want)) return t
    for (const s of supers(t)) { const hit = asSuper(s, want); if (hit) return hit }
    return null
  }

  function methodsOf (t, name, out = []) {
    const map = {}
    if (t.c) {
      t.c.vars.forEach((v, i) => { map[v] = t.a?.[i] || (cls && inside(t.c) ? t.c.generics[v] : ANY) })
      for (const m of t.c.methods) if (m.name === name) out.push({ m, map })
    } else if (lib[t.n]) {
      lib[t.n].vars.forEach((v, i) => { map[v] = t.a?.[i] || ANY })
      for (const m of lib[t.n].methods) if (m.name === name) out.push({ m, map, on: t })
    }
    for (const s of supers(t)) methodsOf(s, name, out)
    return out
  }
  const inside = c => { for (let k = cls; k; k = k.outer) if (k === c) return true; return false }
  function fieldOf (t, name) {
    if (!t.c) return null
    const f = t.c.fields.get(name)
    if (f) { const map = {}; t.c.vars.forEach((v, i) => { map[v] = t.a?.[i] || (inside(t.c) ? t.c.generics[v] : ANY) }); return { ...f, t: subst(f.t, map) } }
    for (const s of supers(t)) { const hit = fieldOf(s, name); if (hit) return hit }
    return null
  }
  // The single method a lambda has to provide.
  function lambdaOf (t) {
    if (t.c) {
      if (t.c.kind !== 'interface') return null
      const open = t.c.methods.filter(m => m.abstract)
      if (open.length === 1) { const map = {}; t.c.vars.forEach((v, i) => { map[v] = t.a?.[i] || ANY }); return { params: open[0].params.map(p => subst(p, map)), returns: subst(open[0].returns, map), user: open[0], c: t.c } }
      for (const s of t.c.faces) { const l = lambdaOf(s); if (l) return l }
      return null
    }
    const l = lib[t.n]?.lambda
    if (!l) return null
    const map = {}
    lib[t.n].vars.forEach((v, i) => { map[v] = t.a?.[i] })
    if (t.n === 'UnaryOperator') map.R = map.T
    if (t.n === 'BinaryOperator') { map.U = map.T; map.R = map.T }
    return { params: l.params.map(p => subst(p, map)), returns: subst(l.returns, map) }
  }
  const open = t => !t || t.tv || (/^[A-Z]$/.test(t.n) && !t.c)
  const closed = t => !t ? ANY : open(t) && !t.tv ? ANY : t.of ? { ...t, of: closed(t.of) } : t.a ? { ...t, a: t.a.map(closed) } : t

  // ---- conversions
  const word = t => t.n === 'null' ? '<null>' : show(t)
  const because = (node, text) => {
    const src = source.slice(node.start, node.end).replace(/\s+/g, ' ')
    return q(`${text} because ${node.type === 'CallExpression' ? `the return value of "${src}"` : `"${src}"`} is null`)
  }
  function castPrim (js, from, to) {
    if (from === to) return js
    const whole = from !== 'double' && from !== 'float' && from !== 'long'
    if (to === 'double') return from === 'long' ? `Number(${js})` : js
    if (to === 'float') return `$fr(${from === 'long' ? `Number(${js})` : js})`
    if (to === 'long') return whole ? `BigInt(${js})` : `$toLong(${js})`
    if (to === 'int') return whole ? js : from === 'long' ? `Number(BigInt.asIntN(32,${js}))` : `$toInt(${js})`
    const i = castPrim(js, from, 'int')
    return to === 'char' ? `(${i}&65535)` : to === 'byte' ? `(${i}<<24>>24)` : `(${i}<<16>>16)`
  }
  const wrap = (js, t) => t.n === 'char' ? `$c(${js})` : t.n === 'double' ? `$d(${js})` : t.n === 'float' ? `$f(${js})` : js
  const fitsConst = (v, to) => typeof v === 'number' && (to === 'char' ? v >= 0 && v <= 65535 : to === 'byte' ? v >= -128 && v <= 127 : to === 'short' && v >= -32768 && v <= 32767)

  // How far an argument is from what a method wants. Null means it can't be used.
  function distance (from, to, value) {
    if (loose(to) || open(to)) return prim(from) ? 12 : 3
    if (from.n === '?' && to.n === 'Object') return 3
    if (from.n === '?' || from.tv) return prim(to) ? 6 : from.bound && asSuper(from.bound, to) ? 1 : 4
    if (from.n === 'lit') return prim(to) || to.n === 'String' ? null : 1
    if (from.n === 'null') return prim(to) ? null : to.n === 'Object' ? 2 : 1
    if (prim(from) && prim(to)) return from.n === to.n ? 0 : numeric(from) && numeric(to) && RANK[from.n] < RANK[to.n] && to.n !== 'char' ? RANK[to.n] - RANK[from.n] : value !== undefined && fitsConst(value, to.n) ? 5 : null
    if (prim(from)) { const up = asSuper(boxed(from), to); return up ? (to.n === 'Object' ? 12 : 10) : null }
    if (prim(to)) { const p = plainOf(from); const d = p && distance(p, to); return d === null ? null : 10 + d }
    if (array(from) && array(to)) return prim(from.of) || prim(to.of) ? (from.of.n === to.of.n ? 0 : null) : distance(from.of, to.of)
    if (friendly && from.n === 'String' && array(to) && to.of.n === 'char') return 5
    if (array(from)) return to.n === 'Object' ? 3 : null
    if (same(from, to)) return 0
    const steps = (t, k) => { let best = null; for (const s of supers(t)) { const d = same(s, to) ? k : steps(s, k + 1); if (d !== null && (best === null || d < best)) best = d } return best }
    return steps(from, 1) ?? (lambdaOf(to) && lambdaOf(from) ? 5 : null)
  }

  function conv (e, to, node) {
    const { js, t } = e
    if (t.n === 'void') fail("incompatible types: this method gives nothing back ('void' type not allowed here)", node)
    if (t.n === 'lit' || (friendly && t.n === 'String' && array(to))) { if (prim(to) || to.n === 'String') fail(`incompatible types: a list cannot be converted to ${show(to)}`, node); return `$lit(${js},${describe(to)})` }
    if (prim(t) && prim(to)) {
      if (t.n === to.n) return js
      if (t.n === 'boolean' || to.n === 'boolean') fail(`incompatible types: ${t.n} cannot be converted to ${to.n}`, node)
      if ((RANK[t.n] < RANK[to.n] && to.n !== 'char') || (['int', 'char', 'short', 'byte'].includes(t.n) && fitsConst(e.value, to.n))) return castPrim(js, t.n, to.n)
      fail(`incompatible types: possible lossy conversion from ${t.n} to ${to.n}`, node)
    }
    if (prim(t)) {
      if (distance(t, to) === null) {
        if (UNBOX[to.n] && fitsConst(e.value, UNBOX[to.n])) return wrap(js, T(UNBOX[to.n]))
        fail(`incompatible types: ${t.n} cannot be converted to ${show(to)}`, node)
      }
      return wrap(js, t)
    }
    if (prim(to)) {
      if (t.n === 'null' || (!loose(t) && distance(t, to) === null)) fail(`incompatible types: ${word(t)} cannot be converted to ${to.n}`, node)
      const p = plainOf(t)
      const text = node?.start !== undefined && node.end ? because(node, `Cannot invoke "${p ? `java.lang.${t.n}.${p.n}Value()` : 'the value'}"`) : '""'
      return p ? castPrim(`$un(${js},${q(p.n)},${text})`, p.n, to.n) : `$un(${js},${q(to.n)},${text})`
    }
    if (distance(t, to) === null) fail(`incompatible types: ${word(t)} cannot be converted to ${show(to)}`, node)
    return js
  }
  // A type written as data, so literals such as [1, 2] can become the right Java value.
  function describe (t) {
    if (t.of) return `{n:"[]",of:${describe(t.of)}}`
    if (t.c) return `{n:${q(t.n)},c:${t.c.js}}`
    return t.a ? `{n:${q(t.n)},a:[${t.a.map(describe)}]}` : `{n:${q(t.tv ? '?' : t.n)}}`
  }

  // ---- names
  const push = () => scopes.push({ vars: new Map() })
  const pop = () => scopes.pop()
  function declare (name, t, node, extra = {}) {
    for (const s of scopes) { const old = s.vars.get(name); if (old && old.fn === fn.root && !old.bind) fail(`variable ${name} is already defined in ${fn.root.label}`, node) }
    let js = RESERVED.has(name) || name.includes('$') ? `${name}$` : name
    if (extra.bind) js = `${name}$${++unique}`
    const v = { name, t, js, writes: 0, depth: fn.depth, fn: fn.root, line: node, ...extra }
    scopes.at(-1).vars.set(name, v)
    return v
  }
  function local (name, node, writing) {
    for (let i = scopes.length - 1; i >= 0; i--) {
      const v = scopes[i].vars.get(name)
      if (!v) continue
      if (writing) v.writes++
      if (v.depth < fn.depth) captured.push({ v, node, how: fn.how })
      return v
    }
    return null
  }
  // How to reach the object of an enclosing class from here.
  function self (target) {
    let path = 'this'
    for (let k = cls; k; k = k.outer) {
      if (k === target || extendsClass(k, target)) return path
      if (k.static && !k.local) return null
      path = k.local ? k.outerThis : `${path}.$o`
      if (!path) return null
    }
    return null
  }
  const extendsClass = (c, target) => { for (let b = c; b; b = b.base?.c) if (b === target) return true; return false }
  function member (name) {
    for (let k = cls; k; k = k.outer) {
      const f = fieldOf({ n: k.name, c: k }, name)
      if (f) return { f, k }
    }
    return null
  }
  function field (name, node) {
    const hit = member(name)
    if (!hit) return null
    const { f, k } = hit
    if (f.static) return { js: f.js, t: f.t, place: 'plain', final: f.final, f }
    const path = fn.static && k === cls ? null : self(k)
    if (!path) fail(`non-static variable ${name} cannot be referenced from a static context`, node)
    return { js: `${path}.${f.js}`, t: f.t, place: 'plain', final: f.final && !fn.making, f }
  }

  // ---- recording
  function step (node) {
    if (!recording) return ''
    const names = []
    const reads = []
    const seen = new Set()
    const add = (name, js, t) => {
      if (seen.has(name)) return
      seen.add(name)
      names.push(name)
      reads.push(['char', 'double', 'float'].includes(t.n) ? `$bx(${q(t.n)},${js})` : js)
    }
    for (let i = scopes.length - 1; i >= 0; i--) for (const v of scopes[i].vars.values()) if (!v.hidden) add(v.name, v.js, v.t)
    for (let k = cls; k; k = k.outer) {
      const path = fn.static ? null : self(k)
      for (const [name, f] of k.fields) if (f.static ? !f.constant : path) add(name, f.static ? f.js : `${path}.${f.js}`, f.t)
      if (k.local) continue
    }
    const id = tables.push(names) - 1
    return `__s(${node.loc.start.line},${id},k=>${reads.map((r, i) => `k===${i}?${r}:`).join('')}void 0)`
  }

  // ---- expressions. Each gives { js, t } and, for constants, their value.
  const ex = (node, want) => {
    const f = EX[node.type]
    if (!f) fail('illegal start of expression', node)
    return f(node, want)
  }
  const to = (node, want) => conv(ex(node, want), want, node)
  const text = e => prim(e.t) ? e.t.n === 'char' ? `String.fromCharCode(${e.js})` : e.t.n === 'double' || e.t.n === 'float' ? `$num(${e.js}${e.t.n === 'float' ? ',true' : ''})` : `String(${e.js})` : e.value !== undefined ? e.js : `$str(${e.js})`
  const badOperands = (op, a, b, node) => fail(`bad operand types for binary operator '${op}': ${word(a.t)} and ${word(b.t)}`, node)

  function arith (op, a, b, node) {
    if (a.t.n === 'void' || b.t.n === 'void') fail("'void' type not allowed here", node)
    if (op === '+' && (a.t.n === 'String' || b.t.n === 'String')) {
      const value = a.value !== undefined && b.value !== undefined && [a, b].every(e => e.t.n === 'String' || e.t.n === 'int') ? `${a.value}${b.value}` : undefined
      return value !== undefined ? { js: q(value), t: STRING, value } : { js: `$cat(${text(a)},${text(b)})`, t: STRING }
    }
    const [p, r] = [plainOf(a.t), plainOf(b.t)]
    if (!p || !r) {
      if ((!p && !loose(a.t)) || (!r && !loose(b.t))) badOperands(op, a, b, node)
      const js = `$dyn(${q(op)},${prim(a.t) ? wrap(a.js, a.t) : a.js},${prim(b.t) ? wrap(b.js, b.t) : b.js})`
      return { js, t: ['<', '>', '<=', '>='].includes(op) ? BOOL : ANY }
    }
    const shift = op === '<<' || op === '>>' || op === '>>>'
    if (p.n === 'boolean' && r.n === 'boolean' && '&|^'.includes(op)) { const [x, y] = [conv(a, p, node.left), conv(b, r, node.right)]; return { js: op === '^' ? `(${x}!==${y})` : `!!(${x}${op}${y})`, t: BOOL } }
    if (p.n === 'boolean' || r.n === 'boolean') badOperands(op, a, b, node)
    const kind = shift ? (p.n === 'long' ? 'long' : 'int') : RANK[p.n] > RANK[r.n] ? (RANK[p.n] > 3 ? p.n : 'int') : RANK[r.n] > 3 ? r.n : 'int'
    const x = castPrim(conv(a, p, node.left), p.n, kind)
    let y = castPrim(conv(b, r, node.right), r.n, shift ? 'int' : kind)
    if (['<', '>', '<=', '>='].includes(op)) return { js: `(${x}${op}${y})`, t: BOOL }
    const real = kind === 'double' || kind === 'float'
    if (real && '&|^'.includes(op)) badOperands(op, a, b, node)
    if (shift && kind === 'long') y = `BigInt(${y}&63)`
    const t = T(kind)
    let value
    if (kind === 'int' && typeof a.value === 'number' && typeof b.value === 'number') {
      const [m, n] = [a.value, b.value]
      value = { '+': (m + n) | 0, '-': (m - n) | 0, '*': Math.imul(m, n), '/': n ? (m / n) | 0 : undefined, '%': n ? m % n : undefined, '<<': m << n, '>>': m >> n, '&': m & n, '|': m | n, '^': m ^ n }[op]
    }
    const js = real ? (kind === 'float' ? `$fr(${x}${op}${y})` : `(${x}${op}${y})`)
      : kind === 'long' ? op === '/' ? `$divL(${x},${y})` : op === '%' ? `$modL(${x},${y})` : op === '>>>' ? `$shrL(${x},${y})` : '+-*<<'.includes(op) ? `$L(${x}${op}${y})` : `(${x}${op}${y})`
        : op === '*' ? `$imul(${x},${y})` : op === '/' ? `$div(${x},${y})` : op === '%' ? `$mod(${x},${y})` : `(${x}${op}${y}|0)`
    return { js, t, value }
  }

  function equality (op, a, b, node) {
    const not = op === '!=' ? '!' : ''
    const [p, r] = [plainOf(a.t), plainOf(b.t)]
    if (prim(a.t) || prim(b.t)) {
      if (p && r) {
        if ((p.n === 'boolean') !== (r.n === 'boolean')) badOperands(op, a, b, node)
        const kind = p.n === 'boolean' ? 'boolean' : RANK[p.n] > RANK[r.n] ? p.n : r.n
        return { js: `(${castPrim(conv(a, p, node.left), p.n, kind === 'char' ? 'int' : kind)}${op}=${castPrim(conv(b, r, node.right), r.n, kind === 'char' ? 'int' : kind)})`, t: BOOL }
      }
      if (![a, b].some(e => loose(e.t) || e.t.n === 'Object')) badOperands(op, a, b, node)
      return { js: `${not}$same(${prim(a.t) ? wrap(a.js, a.t) : a.js},${prim(b.t) ? wrap(b.js, b.t) : b.js})`, t: BOOL }
    }
    if (a.t.n !== 'null' && b.t.n !== 'null' && distance(a.t, b.t) === null && distance(b.t, a.t) === null && !(a.t.c?.kind === 'interface' || b.t.c?.kind === 'interface' || INTERFACES.has(a.t.n) || INTERFACES.has(b.t.n))) fail(`incomparable types: ${word(a.t)} and ${word(b.t)}`, node)
    if (p && r) return { js: `${not}$ref(${a.js},${b.js})`, t: BOOL }
    return { js: `(${a.js}${op}=${b.js})`, t: BOOL }
  }

  // Something that can be written to: its value, and how to store or update it.
  function place (node, writing) {
    if (node.type === 'Identifier') {
      const v = local(node.name, node, writing)
      if (v) { if (writing && v.final && (v.set || v.writes > 1)) fail(`cannot assign a value to final variable ${node.name}`, node); return { js: v.js, t: v.t, v, store: x => `${v.js}=${x}` } }
      const f = field(node.name, node)
      if (!f) fail(`cannot find symbol: variable ${node.name}`, node)
      if (writing && f.final && !(fn.making)) fail(`cannot assign a value to final variable ${node.name}`, node)
      return { js: f.js, t: f.t, store: x => `${f.js}=${x}` }
    }
    if (node.computed) {
      const a = ex(node.object)
      const known = array(a.t)
      if (!known && !loose(a.t)) fail(`array required, but ${show(a.t)} found`, node)
      const item = known ? a.t.of : ANY
      const any = known ? '' : 'Any'
      const i = to(node.property, INT)
      if (node.object.type === 'Identifier' && node.property.type === 'Identifier') point(node.object.name, node.property.name)
      const why = k => because(node.object, `Cannot ${k} ${prim(item) ? item.n : 'object'} array`)
      return { js: `$at${any}(${a.js},${i},${why('load from')})`, t: item, store: x => `$set${any}(${a.js},${i},${x},${why('store to')})`, update: (f, post) => `$up${any}(${a.js},${i},${f},${post},${why('load from')})` }
    }
    const f = EX.MemberExpression(node)
    if (!f.f) fail(f.length ? 'cannot assign a value to final variable length' : 'unexpected type: this can’t be changed', node)
    if (writing && f.f.final && !fn.making) fail(`cannot assign a value to final variable ${node.property.name}`, node)
    if (f.f.static || node.object.type === 'ThisExpression') return { js: f.js, t: f.t, store: x => `${f.js}=${x}` }
    const why = because(node.object, `Cannot assign field "${node.property.name}"`)
    return { js: f.js, t: f.t, store: x => `$nn(${f.on},${why}).${f.f.js}=${x}`, update: (g, post) => `$upf(${f.on},${q(f.f.js)},${g},${post},${why})` }
  }
  const point = (list, i) => { const p = (pointers[list] ||= []); if (!p.includes(i)) p.push(i) }

  function change (target, make, post) {
    const p = place(target, true)
    const next = make({ js: '$v', t: p.t })
    if (p.update) return { js: p.update(`$v=>${next}`, post ? 1 : 0), t: p.t }
    const now = make({ js: p.v?.blank ? `$def(${p.js},${q(p.v.name)})` : p.js, t: p.t })
    return { js: post === 2 ? `(${p.store(now)})` : post ? `($t=${p.js},${p.store(now)},$t)` : `(${p.store(now)})`, t: p.t }
  }
  // Back to the target's own type, as `x += 1.5` does without asking.
  const narrow = (e, t, node) => {
    const p = plainOf(t)
    if (!p || t.n === 'String') return conv(e, t, node)
    const from = plainOf(e.t)
    if (!from) return conv(e, t, node)
    if ((from.n === 'boolean') !== (p.n === 'boolean')) fail(`incompatible types: ${from.n} cannot be converted to ${p.n}`, node)
    const js = castPrim(conv(e, from, node), from.n, p.n)
    return prim(t) ? js : wrap(js, p)
  }

  function common (list, want) {
    const real = list.filter(e => e.t.n !== 'null')
    if (!real.length) return want || OBJECT
    const plain = real.map(e => plainOf(e.t))
    if (plain.every(Boolean) && (real.length === list.length ? real.some(e => prim(e.t)) : false)) {
      if (plain.every(p => p.n === plain[0].n)) return plain[0]
      if (plain.some(p => p.n === 'boolean')) return ANY
      const narrowest = plain.find(p => p.n === 'char')
      if (narrowest && list.every(e => plainOf(e.t).n === 'char' || fitsConst(e.value, 'char'))) return CHAR
      return plain.reduce((a, b) => RANK[a.n] > RANK[b.n] ? a : RANK[b.n] < 3 ? INT : b)
    }
    if (want && !prim(want)) return want
    const first = boxed(real[0].t)
    return real.every(e => same(boxed(e.t), first)) ? first : real.map(e => boxed(e.t)).find(t => real.every(e => distance(e.t, t) !== null)) || ANY
  }

  const EX = {
    Literal (n) {
      const v = n.value
      if (n.kind === 'null') return { js: 'null', t: NULL }
      if (n.kind === 'long') return { js: v < 0n ? `(${v}n)` : `${v}n`, t: LONG }
      if (n.kind === 'String') return { js: q(v), t: STRING, value: v }
      if (n.kind === 'float') return { js: String(Math.fround(v)), t: T('float') }
      return { js: typeof v === 'number' && v < 0 ? `(${v})` : String(v), t: T(n.kind), value: n.kind === 'boolean' || n.kind === 'double' ? undefined : v }
    },
    ListLiteral (n) { return { js: `[${n.elements.map(e => { const x = ex(e); return prim(x.t) ? wrap(x.js, x.t) : x.js })}]`, t: LIT } },
    Identifier (n) {
      const v = local(n.name, n)
      if (v) return { js: v.blank ? `$def(${v.js},${q(v.name)})` : v.js, t: v.t, value: v.value }
      const f = field(n.name, n)
      if (f) return { js: f.js, t: f.t, value: f.f.constant }
      return fail(`cannot find symbol: variable ${n.name}`, n)
    },
    ThisExpression (n) {
      if (fn.static) fail('non-static variable this cannot be referenced from a static context', n)
      return { js: 'this', t: { n: cls.name, c: cls, a: cls.vars.map(v => cls.generics[v]) } }
    },
    ClassLiteral: n => ({ js: `$class(${q(n.of.name || '')})`, t: T('Class') }),
    BinaryExpression (n) {
      const a = ex(n.left)
      const b = ex(n.right)
      if ((n.operator === '==' || n.operator === '!=') && a.t.n === 'String' && b.t.n === 'String') textual.add(n.loc.start.line)
      return n.operator === '==' || n.operator === '!=' ? equality(n.operator, a, b, n) : arith(n.operator, a, b, n)
    },
    LogicalExpression: n => ({ js: `(${to(n.left, BOOL)}${n.operator}${to(n.right, BOOL)})`, t: BOOL }),
    UnaryExpression (n) {
      if (n.operator === '!') return { js: `!${to(n.argument, BOOL)}`, t: BOOL }
      const e = ex(n.argument)
      const p = plainOf(e.t)
      if (!p && loose(e.t)) return { js: `$dyn("-",0,${e.js})`, t: ANY }
      if (!p || p.n === 'boolean') fail(`bad operand type ${word(e.t)} for unary operator '${n.operator}'`, n)
      const t = RANK[p.n] < 3 ? INT : p
      const x = castPrim(conv(e, p, n.argument), p.n, t.n)
      const value = typeof e.value === 'number' ? (n.operator === '-' ? -e.value | 0 : n.operator === '~' ? ~e.value : e.value) : undefined
      if (n.operator === '+') return { js: x, t, value }
      if (n.operator === '~') return { js: t.n === 'long' ? `(~${x})` : `(~${x})`, t, value }
      return { js: t.n === 'int' ? `(-${x}|0)` : t.n === 'long' ? `$L(-${x})` : `(-${x})`, t, value }
    },
    UpdateExpression (n) {
      return change(n.argument, old => { if (!plainOf(old.t) || plainOf(old.t).n === 'boolean') fail(`bad operand type ${word(old.t)} for unary operator '${n.operator}'`, n); return narrow(arith(n.operator[0], old, { js: '1', t: INT }, { left: n.argument, right: n.argument }), old.t, n) }, n.prefix ? 0 : n.quiet ? 2 : 1)
    },
    AssignmentExpression (n) {
      if (n.operator === '=') {
        const p = place(n.left, true)
        if (p.v) p.v.set = true
        const value = n.right.type === 'ArrayExpression' ? fail('illegal start of expression: use new before { }', n.right) : to(n.right, p.t)
        return { js: `(${p.store(value)})`, t: p.t }
      }
      const op = n.operator.slice(0, -1)
      return change(n.left, old => narrow(arith(op, old, ex(n.right), { ...n, left: n.left, right: n.right, loc: n.loc }), old.t, n), 0)
    },
    ConditionalExpression (n, want) {
      const test = to(n.test, BOOL)
      const [a, b] = [ex(n.consequent, want), ex(n.alternate, want)]
      const t = common([a, b], want)
      return { js: `(${test}?${conv(a, t, n.consequent)}:${conv(b, t, n.alternate)})`, t }
    },
    CastExpression (n) {
      const t = type(n.typ)
      const lambda = ['ArrowFunctionExpression', 'MethodRef'].includes(n.argument.type)
      const e = ex(n.argument, lambda ? t : undefined)
      if (prim(t)) {
        const p = plainOf(e.t)
        if (p && prim(e.t)) {
          if ((p.n === 'boolean') !== (t.n === 'boolean')) fail(`incompatible types: ${p.n} cannot be converted to ${t.n}`, n)
          return { js: castPrim(e.js, p.n, t.n), t, value: typeof e.value === 'number' ? (t.n === 'char' ? e.value & 65535 : t.n === 'int' ? e.value : undefined) : undefined }
        }
        return { js: conv(e.t.n === 'Object' ? { ...e, t: ANY } : e, t, n.argument), t }
      }
      if (prim(e.t)) return { js: conv(e, t, n.argument), t }
      if (loose(t) || array(t) || lambda) return { js: e.js, t }
      if (!loose(e.t) && distance(e.t, t) === null && distance(t, e.t) === null && !(e.t.c?.kind === 'interface' || t.c?.kind === 'interface' || INTERFACES.has(e.t.n) || INTERFACES.has(t.n))) fail(`incompatible types: ${show(e.t)} cannot be converted to ${show(t)}`, n)
      return { js: lambdaOf(t) ? e.js : `$cast(${e.js},${q(t.n)}${t.c ? `,${t.c.js}` : ''})`, t }
    },
    InstanceOf (n) {
      const e = ex(n.left)
      const t = type(n.typ)
      const test = js => t.c?.kind === 'interface' ? `$has(${js},${t.c.js})` : array(t) ? `Array.isArray(${js})` : `$is(${js},${q(t.n)}${t.c ? `,${t.c.js}` : ''})`
      if (!n.bind) return { js: test(e.js), t: BOOL }
      const v = declare(n.bind.name, t, n, { bind: true, set: true })
      hoisted.push(v.js)
      return { js: `(${test(`$t=${e.js}`)}&&(${v.js}=$t,true))`, t: BOOL }
    },
    MemberExpression (n) {
      if (n.computed) return place(n)
      const name = n.property.name
      const c = typeName(n.object)
      if (c) {
        if (name === 'length' && !c.c) fail(`cannot find symbol: variable length in ${c.n}`, n)
        if (c.c) {
          const f = fieldOf(c, name)
          if (name === 'this') { const path = self(c.c); return { js: path, t: c } }
          if (!f) fail(`cannot find symbol: variable ${name} in class ${c.n}`, n)
          if (!f.static) fail(`non-static variable ${name} cannot be referenced from a static context`, n)
          return { js: f.js, t: f.t, f, value: f.constant }
        }
        const hit = FIELDS[`${c.n}.${name}`]
        if (!hit) fail(`cannot find symbol: variable ${name} in class ${c.n}`, n)
        const t = parseType(hit[0])
        return { js: hit[1], t, value: t.n === 'int' ? Number(hit[1]) : undefined }
      }
      const e = n.object.type === 'Super' ? { js: 'this', t: cls.base } : ex(n.object)
      if (array(e.t)) {
        if (name !== 'length') fail(`cannot find symbol: variable ${name}`, n)
        return { js: `$nn(${e.js},${because(n.object, 'Cannot read the array length')}).length`, t: INT, length: true }
      }
      let t = e.t
      if (loose(t) && !t.bound) { const owner = all.find(k => k.fields.has(name)); if (owner) t = { n: owner.name, c: owner } } else if (t.bound) t = t.bound
      const f = fieldOf(t, name)
      if (!f) fail(name === 'length' && t.n === 'String' ? 'cannot find symbol: variable length. For text, use length() with brackets' : name === 'length' ? `cannot find symbol: variable length. For a ${show(t)}, use size()` : `cannot find symbol: variable ${name} in class ${show(t)}`, n)
      if (f.static) return { js: f.js, t: f.t, f }
      return { js: n.object.type === 'ThisExpression' || n.object.type === 'Super' ? `this.${f.js}` : `$nn(${e.js},${because(n.object, `Cannot read field "${name}"`)}).${f.js}`, t: f.t, f, on: e.js }
    },
    NewArray (n) {
      const base = type(n.typ)
      const total = n.sizes.length + n.depth
      let t = base
      for (let i = 0; i < total; i++) t = { n: '[]', of: t }
      if (n.init) return EX.ArrayExpression(n.init, t)
      return { js: `$arr(${q(n.depth || !prim(base) ? 'ref' : base.n)},[${n.sizes.map(s => to(s, INT))}])`, t }
    },
    ArrayExpression (n, want) {
      if (!want || !array(want)) fail(want ? `illegal initializer for ${show(want)}` : 'illegal start of expression', n)
      const { of } = want
      return { js: `$of(${q(prim(of) ? of.n : 'ref')},[${n.elements.map(e => e.type === 'ArrayExpression' ? EX.ArrayExpression(e, of).js : to(e, of))}])`, t: want }
    },
    NewExpression (n, want) {
      const from = n.outer && ex(n.outer)
      let t = from ? type({ ...n.typ, a: undefined }, from.t.c) : type({ ...n.typ, a: n.typ.a === 'infer' ? undefined : n.typ.a })
      if (n.typ.a === 'infer' && want && !loose(want) && !prim(want)) {
        // new ArrayList<>() takes its types from where it is going.
        const generic = { ...t, a: (t.c ? t.c.vars : lib[t.n].vars).map(v => ({ n: v })) }
        const map = {}
        const up = asSuper(generic, want)
        if (up && want.a) unify(up, want, map)
        t = { ...t, a: generic.a.map(v => map[v.n] || ANY) }
      }
      if (n.body) return anonymous(n, t)
      if (t.c) {
        if (t.c.kind === 'interface' || t.c.mods.has('abstract')) fail(`${t.n} is abstract; cannot be instantiated`, n)
        const map = {}
        t.c.vars.forEach((v, i) => { map[v] = t.a?.[i] || ANY })
        const { m, js, bound } = pick(t.c.makes.map(x => ({ m: x, map })), n.arguments, n, `constructor ${t.n}`)
        if (n.typ.a === 'infer' && !want) t = { ...t, a: t.c.vars.map(v => bound[v] || ANY) }
        const outer = !t.c.static && !t.c.local ? from ? from.js : self(t.c.outer) || fail(`non-static class ${t.n} cannot be created from a static method. Make it static`, n) : ''
        return { js: `new ${t.c.js}(${outer}).${m.js}(${js})`, t }
      }
      const { makes } = lib[t.n]
      if (!makes) fail(`${t.n} is abstract; cannot be instantiated`, n)
      const map = {}
      lib[t.n].vars.forEach((v, i) => { map[v] = t.a?.[i] || (n.typ.a === 'infer' ? undefined : ANY) })
      const { m, js, bound } = pick(makes.map(x => ({ m: x, map })), n.arguments, n, `constructor ${t.n}`)
      if (n.typ.a === 'infer') t = { ...t, a: lib[t.n].vars.map(v => bound[v] || ANY) }
      return { js: `$new(${q(t.n)}).${m.js ? '$i_' + m.js : '$i'}(${js})`, t: t.n === 'StringBuffer' ? t : t }
    },
    CallExpression: (n, want) => call(n, want),
    ArrowFunctionExpression: (n, want) => lambda(n, want || ANY),
    MethodRef (n, want) {
      const l = want && lambdaOf(want)
      if (!l) fail('a method reference is not expected here', n)
      const at = { start: n.start, end: n.end, loc: n.loc }
      const id = name => ({ type: 'Identifier', name, ...at })
      const names = l.params.map((_, i) => `$${i}`)
      const c = n.object.type === 'TypeName' ? type(n.object.typ) : typeName(n.object)
      let body
      if (n.name === 'new') {
        body = array(c) ? { type: 'NewArray', typ: base(c), sizes: names.map(id), depth: depth(c) - 1, init: null, ...at } : { type: 'NewExpression', callee: id(c.n), typ: { ...c, a: c.a || 'infer', line: n.loc.start.line }, arguments: names.map(id), ...at }
      } else {
        const statics = c && (c.c ? c.c.methods.filter(m => m.static && m.name === n.name) : lib[c.n]?.statics.filter(m => m.name === n.name))
        const isStatic = statics?.some(m => m.params.length === names.length || m.rest)
        const object = c ? isStatic ? n.object.type === 'TypeName' ? id(c.n) : n.object : c && { type: 'CastExpression', typ: { ...c, line: n.loc.start.line }, argument: id(names[0]), ...at } : n.object
        body = { type: 'CallExpression', callee: { type: 'MemberExpression', object: c && !isStatic && lambdaKnown(l.params[0]) ? id(names[0]) : object, property: id(n.name), computed: false, ...at }, arguments: names.slice(c && !isStatic ? 1 : 0).map(id), ...at }
      }
      return lambda({ type: 'ArrowFunctionExpression', params: names.map(id), body, ref: true, ...at }, want)
    },
    SwitchExpression (n, want) {
      if (!want) {
        const kept = [recording, tables.length]
        const seen = []
        switchOf(n, null, seen)
        tables.length = kept[1]
        want = common(seen, null)
      }
      return { js: `(()=>{${switchOf(n, want)};return $err("IllegalStateException","no case matched")})()`, t: want }
    }
  }
  const lambdaKnown = t => t && !loose(t) && !open(t) && t.n !== 'Object'
  const base = t => t.of ? base(t.of) : t
  const depth = t => t.of ? 1 + depth(t.of) : 0

  // A name such as Integer or Node that stands for a class rather than a value.
  function typeName (n) {
    if (n.type === 'Identifier') {
      if (scopes.some(s => s.vars.has(n.name)) || member(n.name)) return null
      const c = findClass(n.name)
      return c ? { n: c.name, c } : lib[n.name] ? { n: n.name } : null
    }
    if (n.type === 'MemberExpression' && !n.computed) {
      if (n.property.name === 'Entry' && n.object.name === 'Map') return { n: 'Entry' }
      if (n.object.name === 'java' || n.object.object?.name === 'java') return lib[n.property.name] ? { n: n.property.name } : null
      const o = typeName(n.object)
      const c = o?.c?.inner.get(n.property.name)
      return c ? { n: c.name, c } : null
    }
    return null
  }

  function unify (p, a, map) {
    if (!p || !a || a.n === '?' || a.n === 'null' || a.n === 'lit' || a.n === 'void') return
    if (open(p) && !p.tv) { map[p.n] ||= boxed(a); return }
    if (p.tv) { map[p.n] ||= boxed(a); return }
    if (p.of) { if (a.of && !prim(a.of)) unify(p.of, a.of, map); return }
    if (!p.a) return
    const up = asSuper(a, p)
    if (up?.a) p.a.forEach((x, i) => unify(x, up.a[i], map))
  }

  // Chooses between methods with the same name, then converts the arguments.
  function pick (options, args, node, what) {
    const poly = a => ['ArrowFunctionExpression', 'MethodRef'].includes(a.type)
    const fresh = a => (a.type === 'NewExpression' && a.typ.a === 'infer' && !a.arguments.length) || (a.type === 'ConditionalExpression' && [a.consequent, a.alternate].some(x => poly(x) || fresh(x)))
    const early = args.map(a => poly(a) || fresh(a) ? null : ex(a))
    let best = null
    for (const { m, map, on } of options) {
      for (const spread of m.rest ? [false, true] : [false]) {
        const { params } = m
        if (spread ? args.length < params.length - 1 : args.length !== params.length) continue
        const want = i => subst(spread && i >= params.length - 1 ? params.at(-1).of : params[i], map)
        let cost = spread ? 100 : 0
        const ok = args.every((a, i) => {
          const p = want(i)
          if (poly(a)) {
            if (loose(p) || p.n === 'Object') return true
            const l = lambdaOf(p)
            if (!l || (a.params && a.params.length !== l.params.length)) return false
            if (a.type === 'MethodRef' && what === 'method thenComparing' && p.n === 'Comparator') return false
            return true
          }
          if (!early[i]) { cost += 1; return !prim(p) && p.n !== 'String' }
          const d = distance(early[i].t, p)
          if (d === null) return false
          cost += d
          return true
        })
        if (ok && (!best || cost < best.cost)) best = { m, map, on, cost, want, spread }
      }
    }
    if (!best) {
      const given = args.map((a, i) => early[i] ? show(early[i].t) : 'lambda').join(',')
      if (options.length === 1 || options.every(o => o.m.params.length === options[0].m.params.length)) {
        const { m, map } = options[0]
        if (m.params.length === args.length) args.forEach((a, i) => { if (early[i]) conv(early[i], subst(m.params[i], map), a) })
        fail(`${what} cannot be applied to given types. Required: ${m.params.map(p => show(subst(p, map))).join(',') || 'no arguments'}. Found: ${given || 'no arguments'}`, node)
      }
      fail(`no suitable ${what} found for (${given})`, node)
    }
    const map = { ...best.map }
    // Each generic method works its own types out from what it is given.
    const own = { ...best.map }
    if (best.m.generics) for (const g of Object.keys(best.m.generics)) delete own[g]
    const names = best.m.generics || {}
    const bound = {}
    const see = (p, a) => { const got = {}; unify(p, a, got); for (const k in got) if (!map[k] || map[k].n === '?') { if (!(k in best.map) || !best.map[k]) { map[k] ||= got[k]; bound[k] ||= got[k] } } else if (bound[k] && distance(got[k], map[k]) === null) map[k] = bound[k] = distance(map[k], got[k]) === null ? ANY : got[k] }
    args.forEach((a, i) => { if (early[i]) see(best.want(i), early[i].t) })
    const out = args.map((a, i) => {
      let p = subst(best.want(i), map)
      if (early[i]) return prim(p) || !open(p) ? conv(early[i], closed(p), a) : prim(early[i].t) ? wrap(early[i].js, early[i].t) : early[i].js
      if (what === 'method Collectors' && element && ['Function', 'ToIntFunction', 'Predicate'].includes(p.n)) p = { ...p, a: [element, ...(p.a || []).slice(1)] }
      const e = ex(a, poly(a) ? p : closed(p))
      if (e.returns) { const l = lambdaOf(best.want(i)); if (l) see(l.returns, e.returns) } else see(best.want(i), e.t)
      return conv(e, closed(p), a)
    })
    const k = best.m.params.length - 1
    const js = best.spread ? [...out.slice(0, k), `$of(${q(prim(best.m.params[k].of) ? best.m.params[k].of.n : 'ref')},[${out.slice(k)}])`] : out
    const back = subst(best.m.returns, map)
    return { m: best.m, on: best.on, js: js.join(','), args: js, t: back && (Object.keys(names).length ? closed(subst(back, Object.fromEntries(Object.keys(names).filter(g => !map[g]).map(g => [g, ANY])))) : closed(back)), bound }
  }

  function call (n) {
    const { callee } = n
    if (callee.type === 'ThisExpression' || callee.type === 'Super') return makeCall(n)
    if (callee.type === 'Identifier') {
      for (let k = cls; k; k = k.outer) {
        const options = methodsOf({ n: k.name, c: k, a: k.vars.map(v => k.generics[v]) }, callee.name)
        if (!options.length) continue
        const r = pick(options, n.arguments, n, `method ${callee.name}`)
        if (r.m.static) return { js: `${r.m.cls.js}.${r.m.js}(${r.js})`, t: r.t }
        const path = fn.static && k === cls ? null : self(k)
        if (!path) fail(`non-static method ${callee.name}(${r.m.params.map(show)}) cannot be referenced from a static context`, n)
        return { js: r.m.js === 'getClass' ? `$call(${path},"getClass")` : `${path}.${r.m.js}(${r.js})`, t: r.t }
      }
      if (friendly && HELPERS[callee.name]) return { js: `${callee.name}(${n.arguments.map(a => { const e = ex(a); return e.js })})`, t: HELPERS[callee.name] }
      fail(`cannot find symbol: method ${callee.name}(${n.arguments.map(a => a.type === 'ArrowFunctionExpression' ? 'lambda' : show(ex(a).t))})`, n)
    }
    const name = callee.property.name
    const where = callee.property.loc ? callee.property : n
    const c = typeName(callee.object)
    if (c) {
      if (c.c) {
        const r = pick(some(methodsOf(c, name).filter(o => o.m.static || o.m.cls), name, show(c), where), n.arguments, n, `method ${name}`)
        if (!r.m.static) fail(`non-static method ${name}(${r.m.params.map(show)}) cannot be referenced from a static context`, n)
        return { js: `${r.m.cls.js}.${r.m.js}(${r.js})`, t: r.t }
      }
      const r = pick(some(lib[c.n].statics.filter(m => m.name === name).map(m => ({ m, map: {} })), name, c.n, where), n.arguments, n, c.n === 'Collectors' ? 'method Collectors' : `method ${name}`)
      if (c.n === 'Arrays' && r.m.name === 'fill') {
        const a = ex(n.arguments[0])
        if (array(a.t)) r.args[r.args.length - 1] = to(n.arguments.at(-1), a.t.of)
      }
      return { js: `$K[${q(c.n)}].${r.m.js}(${r.args})`, t: r.t }
    }
    const up = callee.object.type === 'Super'
    const e = up ? { js: 'super', t: cls.base || OBJECT } : ex(callee.object)
    if (e.t.n === 'void') fail('void cannot be dereferenced', n)
    if (prim(e.t)) fail(`${e.t.n} cannot be dereferenced`, n)
    if (e.t.n === 'lit') fail(`a list literal has no method ${name}`, n)
    if (['get', 'charAt'].includes(name) && callee.object.type === 'Identifier' && n.arguments[0]?.type === 'Identifier') point(callee.object.name, n.arguments[0].name)
    if (array(e.t)) {
      if (name === 'clone') return { js: `$clone(${e.js})`, t: e.t }
      if (name === 'length') fail('cannot find symbol: method length(). For an array, use length without brackets', n)
      if (!['equals', 'hashCode', 'getClass', 'toString'].includes(name)) fail(`cannot find symbol: method ${name}() in ${show(e.t)}`, n)
    }
    let options = methodsOf(e.t, name)
    let { t } = e
    if (!options.length && loose(t)) {
      // The type is unknown here, so look for any class that has this method.
      const user = all.find(k => k.methods.some(m => m.name === name && m.params.length === n.arguments.length))
      const known = ['String', 'Entry', 'List', 'Map', 'Deque', 'TreeMap', 'TreeSet', 'StringBuilder', 'Stream', 'Optional', 'Integer'].flatMap(k => methodsOf(T(k), name).filter(o => o.m.params.length === n.arguments.length))
      if (user) { t = { n: user.name, c: user }; options = methodsOf(t, name) } else options = known
    }
    const kept = element
    if (name === 'collect') element = asSuper(e.t, T('Stream'))?.a?.[0] || null
    const r = pick(some(options, name, show(e.t), where), n.arguments, n, name === 'thenComparing' ? 'method thenComparing' : `method ${name}`)
    element = kept
    const why = because(callee.object, `Cannot invoke "${show({ ...t, a: undefined })}.${name}()"`)
    const recv = up || callee.object.type === 'ThisExpression' || e.value !== undefined ? e.js : `$nn(${e.js},${why})`
    if (r.m.cls) return { js: r.m.static ? `${r.m.cls.js}.${r.m.js}(${r.js})` : `${recv}.${r.m.js}(${r.js})`, t: r.t }
    if (t.n === 'String' && r.m.js in STRING_METHODS) return { js: `$S.${r.m.js}(${[recv, ...r.args]})`, t: r.t }
    const l = lib[t.n]?.lambda || (['UnaryOperator', 'BinaryOperator'].includes(t.n) && lib[t.n].lambda)
    if (l && l.js === r.m.js && !['Comparable', 'Iterable'].includes(t.n)) return { js: `$fn(${recv})(${r.js})`, t: r.t }
    const direct = up || (t.c && !(r.m.js in { equals: 1, hashCode: 1, toString: 1, getClass: 1 } && t.c.kind === 'interface')) || (!t.tv && lib[t.n]?.makes && !['Object', 'String'].includes(t.n)) || ['Collection', 'List', 'Queue', 'Deque', 'Set', 'Map', 'Iterator', 'Entry', 'Stream', 'IntStream', 'PrintStream', 'Optional'].includes(t.n)
    if (direct && r.m.js !== 'getClass' && !(r.m.js in { equals: 1, hashCode: 1, toString: 1 } && !up)) return { js: `${recv}.${r.m.js}(${r.js})`, t: r.t }
    return { js: `$call(${[recv, q(r.m.js), ...r.args]})`, t: r.t }
  }
  const some = (options, name, on, node) => options.length ? options : fail(`cannot find symbol: method ${name}() in ${on}`, node)

  function makeCall (n) {
    if (!fn.making) fail('a constructor can only be called from the first line of another constructor', n)
    if (n.callee.type === 'ThisExpression') { const r = pick(cls.makes.map(m => ({ m, map: {} })), n.arguments, n, `constructor ${cls.name}`); return { js: `this.${r.m.js}(${r.js})`, t: VOID } }
    const b = cls.base
    if (!b) return { js: 'void 0', t: VOID }
    const map = {}
    ;(b.c ? b.c.vars : lib[b.n].vars).forEach((v, i) => { map[v] = b.a?.[i] || ANY })
    const r = pick((b.c ? b.c.makes : lib[b.n].makes).map(m => ({ m, map })), n.arguments, n, `constructor ${b.n}`)
    return { js: `super.${b.c ? r.m.js : r.m.js ? '$i_' + r.m.js : '$i'}(${r.js})`, t: VOID }
  }

  function enter (next, run) {
    const kept = [fn, scopes, hoisted]
    fn = { ...next, outer: kept[0] }
    fn.root = next.root || fn
    if (!next.root) scopes = next.keep ? [...scopes] : []
    push()
    try { return run() } finally { if (next.root) pop(); [fn, scopes, hoisted] = kept }
  }

  function lambda (n, want) {
    const l = loose(want) || want.n === 'Object' ? { params: n.params.map(() => ANY), returns: ANY } : lambdaOf(want)
    if (!l) fail(`incompatible types: ${show(want)} is not a functional interface`, n)
    if (l.params.length !== n.params.length) fail('incompatible types: incompatible parameter types in lambda expression', n)
    const seen = []
    const quiet = want.n === '?'
    return enter({ ...fn, root: fn.root, depth: fn.depth + 1, how: 'a lambda expression', returns: l.returns, seen, isLambda: true }, () => {
      const head = []
      const params = n.params.map((p, i) => {
        const given = closed(l.params[i])
        const t = p.typ ? type(p.typ) : given
        const v = declare(p.name, t, n, { set: true, hidden: n.ref })
        v.writes = 1
        if (p.typ && prim(t) !== prim(given)) head.push(`${v.js}=${conv({ js: v.js, t: given }, t, undefined)};`)
        return v.js
      })
      const isVoid = l.returns?.n === 'void'
      let body
      if (n.body.type === 'BlockStatement') body = `{${head.join('')}${recording ? '__in("lambda");try{' : ''}${block(n.body)}${recording ? '}finally{__out()}' : ''}}`
      else {
        const e = ex(n.body, open(l.returns) || isVoid ? undefined : l.returns)
        if (!isVoid && e.t.n === 'void') { if (!quiet) fail('incompatible types: bad return type in lambda expression', n.body) }
        seen.push(e)
        const value = isVoid || e.t.n === 'void' ? e.js : open(l.returns) || loose(l.returns) ? (prim(e.t) ? wrap(e.js, e.t) : e.js) : conv(e, l.returns, n.body)
        body = recording && !n.ref ? `${head.length ? '{' + head.join('') + 'return ' : ''}__f("lambda",()=>(${step(n.body)},${value}))${head.length ? '}' : ''}` : head.length ? `{${head.join('')}return ${value}}` : `(${value})`
      }
      const js = `(${params})=>${body}`
      const returns = isVoid || !seen.length ? undefined : common(seen, null)
      return { js: l.user ? `$lam(${l.c.js},${q(l.user.js)},${js})` : `(${js})`, t: want, returns: returns || (isVoid ? VOID : ANY) }
    })
  }

  // ---- statements
  const forever = n => !n || (n.type === 'Literal' && n.value === true)
  function breaks (n, label, nested = false) {
    if (!n || typeof n !== 'object') return false
    if (Array.isArray(n)) return n.some(x => breaks(x, label, nested))
    if (n.type === 'BreakStatement') return n.label ? n.label.name === label : !nested
    if (['ArrowFunctionExpression', 'ClassDeclaration', 'NewExpression'].includes(n.type)) return false
    const inner = nested || /^(For|While|DoWhile|Switch)/.test(n.type)
    return ['body', 'consequent', 'alternate', 'cases', 'block', 'handlers', 'finalizer'].some(k => breaks(n[k], label, inner))
  }
  function completes (n, label) {
    switch (n.type) {
      case 'ReturnStatement': case 'ThrowStatement': case 'BreakStatement': case 'ContinueStatement': case 'YieldStatement': return false
      case 'BlockStatement': return n.body.every(s => completes(s))
      case 'IfStatement': return !n.alternate || completes(n.consequent) || completes(n.alternate)
      case 'WhileStatement': case 'ForStatement': return !forever(n.test) || breaks(n.body, label)
      case 'DoWhileStatement': return !forever(n.test) || breaks(n.body, label)
      case 'LabeledStatement': return completes(n.body, n.label.name) || breaks(n.body, n.label.name, true)
      case 'SwitchStatement': return !n.cases.some(c => c.other) || breaks(n.cases.map(c => c.consequent)) || (n.arrow ? n.cases.some(c => c.consequent.every(s => completes(s))) : n.cases.at(-1).consequent.every(s => completes(s)))
      case 'TryStatement': return (!n.finalizer || completes(n.finalizer)) && (completes(n.block) || n.handlers.some(h => completes(h.body)))
      default: return true
    }
  }

  function block (n, tick = '') {
    push()
    const kept = hoisted
    hoisted = []
    const js = list(n.body)
    const lets = hoisted.length ? `let ${hoisted.join(',')};` : ''
    hoisted = kept
    pop()
    return lets + tick + js
  }
  function list (body) {
    for (const s of body) if (s.type === 'ClassDeclaration') localClass(s)
    let js = ''
    body.forEach((s, i) => {
      if (i && !completes(body[i - 1])) fail('unreachable statement', s)
      js += statement(s)
    })
    return js
  }
  const inner = (n, tick = '') => `{${n.type === 'BlockStatement' ? block(n, tick) : block({ body: [n] }, tick)}}`
  const mark = n => { const s = step(n); return s && s + ';' }
  const checked = (test, n) => { const s = step(n); return s ? `(${s},${test})` : test }

  function statement (n) {
    switch (n.type) {
      case 'EmptyStatement': return ';'
      case 'BlockStatement': return `{${block(n)}}`
      case 'VariableDeclaration': {
        const at = mark(n)
        return at + n.declarations.map(d => {
          let t = d.typ.n === 'var' && !findClass('var') ? null : type(d.typ)
          if (t?.n === 'void') fail("illegal start of expression: a variable can't be void", d)
          let value
          if (!t) {
            if (!d.init) fail(`cannot infer type for local variable ${d.id.name}: give it a value`, d)
            if (d.init.type === 'ArrayExpression' || d.init.type === 'ArrowFunctionExpression') fail(`cannot infer type for local variable ${d.id.name}`, d)
            const e = ex(d.init)
            if (e.t.n === 'null' || e.t.n === 'void') fail(`cannot infer type for local variable ${d.id.name}`, d)
            t = e.t
            value = conv(e, t, d.init)
          }
          const v = declare(d.id.name, t, d, { final: n.final, blank: !d.init, set: !!d.init })
          if (d.init) v.writes = 1
          if (d.init && value === undefined) {
            const e = d.init.type === 'ArrayExpression' ? EX.ArrayExpression(d.init, t) : ex(d.init, t)
            value = conv(e, t, d.init)
            if (n.final && (prim(t) || t.n === 'String')) v.value = e.value
          }
          return `let ${v.js}${value !== undefined ? '=' + value : ''};`
        }).join('')
      }
      case 'ExpressionStatement': {
        const at = mark(n)
        if (n.expression.type === 'UpdateExpression') n.expression.quiet = true
        return `${at}${ex(n.expression).js};`
      }
      case 'IfStatement': {
        const at = mark(n)
        const test = to(n.test, BOOL)
        return `${at}if(${test})${inner(n.consequent)}${n.alternate ? 'else' + inner(n.alternate) : ''}`
      }
      case 'WhileStatement': return `while(${checked(to(n.test, BOOL), { loc: n.test.loc })})${inner(n.body)}`
      case 'DoWhileStatement': { const body = inner(n.body); return `do${body}while(${checked(to(n.test, BOOL), { loc: n.test.loc })});` }
      case 'ForStatement': {
        push()
        let init = ''
        if (n.init) {
          if (n.init.type === 'VariableDeclaration') {
            const kept = recording
            recording = false
            init = n.init.declarations.map(d => statement({ ...n.init, declarations: [d] }).replace(/^let /, '').replace(/;$/, '')).join(',')
            recording = kept
            init = init ? 'let ' + init : ''
          } else init = exprs(n.init)
        }
        const test = n.test ? checked(to(n.test, BOOL), { loc: n.test.loc }) : ''
        const update = n.update ? exprs(n.update) : ''
        const body = inner(n.body, n.test ? '' : mark(n))
        pop()
        return `for(${init};${test};${update})${body}`
      }
      case 'ForOfStatement': {
        const d = n.left.declarations[0]
        const e = ex(n.right)
        let item
        if (array(e.t)) item = e.t.of
        else { const it = asSuper(e.t, T('Iterable')); if (!it && !loose(e.t)) fail(`for-each not applicable to expression type: required array or java.lang.Iterable, found ${show(e.t)}`, n); item = it?.a?.[0] || ANY }
        push()
        const t = d.typ.n === 'var' ? item : type(d.typ)
        const v = declare(d.id.name, t, n, { set: true })
        v.writes = 1
        const id = ++unique
        const value = conv({ js: array(e.t) ? `$a${id}[$i${id}]` : `$x${id}`, t: item }, t, undefined)
        const body = inner(n.body, `let ${v.js}=${value};${mark(n)}`)
        pop()
        return array(e.t) ? `for(let $i${id}=0,$a${id}=$nn(${e.js},${because(n.right, 'Cannot read the array length')});$i${id}<$a${id}.length;$i${id}++)${body}` : `for(const $x${id} of $each(${e.js}))${body}`
      }
      case 'ReturnStatement': {
        const at = mark(n)
        if (fn.seen) {
          if (!n.argument) return `${at}return;`
          const e = ex(n.argument, open(fn.returns) ? undefined : fn.returns)
          fn.seen.push(e)
          return `${at}return ${open(fn.returns) || loose(fn.returns) ? (prim(e.t) ? wrap(e.js, e.t) : e.js) : conv(e, fn.returns, n.argument)};`
        }
        if (fn.making) return `${at}return this;`
        if (!fn.returns) return fail('return outside method', n)
        if (fn.returns.n === 'void') { if (n.argument) fail('incompatible types: unexpected return value. This method is void', n); return `${at}return;` }
        if (!n.argument) fail('incompatible types: missing return value', n)
        return `${at}return ${to(n.argument, fn.returns)};`
      }
      case 'BreakStatement': return `${mark(n)}break${n.label ? ' ' + n.label.name + '$L' : ''};`
      case 'ContinueStatement': return `${mark(n)}continue${n.label ? ' ' + n.label.name + '$L' : ''};`
      case 'ThrowStatement': return `${mark(n)}throw $nn(${ex(n.argument).js});`
      case 'LabeledStatement': return `${n.label.name}$L:${statement(n.body)}`
      case 'YieldStatement': {
        const e = ex(n.argument, fn.yields || undefined)
        fn.yielded?.push(e)
        return `${mark(n)}return ${fn.yields ? conv(e, fn.yields, n.argument) : e.js};`
      }
      case 'SwitchStatement': return mark(n) + switchOf(n)
      case 'TryStatement': {
        let js = `try{${block(n.block)}}`
        if (n.handlers.length) {
          js += 'catch($e){$e=$wrap($e);'
          for (const h of n.handlers) {
            push()
            const types = h.types.map(t => type(t))
            for (const t of types) if (!asSuper(t, T('Throwable'))) fail(`incompatible types: ${show(t)} cannot be converted to Throwable`, h)
            const v = declare(h.param.name, types.length > 1 ? T('Exception') : types[0], h, { set: true })
            js += `if(${types.map(t => `$e instanceof ${t.c ? t.c.js : `$E.${t.n}`}`).join('||')}){let ${v.js}=$e;${block(h.body)}}else `
            pop()
          }
          js += 'throw $e}'
        }
        return js + (n.finalizer ? `finally{${block(n.finalizer)}}` : '')
      }
      case 'ClassDeclaration': return classJs(n.cls)
    }
    return fail('not a statement', n)
  }
  const exprs = n => (n.type === 'SequenceExpression' ? n.expressions : [n]).map(e => { if (e.type === 'UpdateExpression') e.quiet = true; return ex(e).js }).join(',')

  function switchOf (n, yields, seen) {
    const e = ex(n.discriminant)
    const p = plainOf(e.t)
    const isEnum = e.t.c?.kind === 'enum'
    if (!p && !isEnum && e.t.n !== 'String' && !loose(e.t)) fail(`DOSA can’t switch on ${show(e.t)} yet`, n)
    const on = p ? conv(e, p, n.discriminant) : `$nn(${e.js})`
    const kept = [fn.yields, fn.yielded]
    if (yields !== undefined) [fn.yields, fn.yielded] = [yields, seen]
    push()
    const heard = new Set()
    const cases = n.cases.map(c => {
      const heads = c.tests.map(t => {
        if (isEnum) { const f = e.t.c.fields.get(t.name || t.property?.name); if (!f) fail(`an enum switch case label must be the unqualified name of an enumeration constant: ${t.name}`, t); return `case ${f.js}:` }
        const v = ex(t)
        if (v.value === undefined) fail('constant expression required', t)
        if (heard.has(v.value)) fail('duplicate case label', t)
        heard.add(v.value)
        return `case ${conv(v, p || STRING, t)}:`
      })
      if (c.other) heads.push('default:')
      const body = n.arrow ? `{${block({ body: c.consequent })}${c.consequent.every(s => completes(s)) ? 'break;' : ''}}` : list(c.consequent)
      return heads.join('') + body
    })
    pop()
    if (yields !== undefined) [fn.yields, fn.yielded] = kept
    if (yields !== undefined && !n.cases.some(c => c.other) && !(isEnum && n.cases.flatMap(c => c.tests).length >= e.t.c.constants.length)) fail('the switch expression does not cover all possible input values', n)
    return `switch(${on}){${cases.join('')}}`
  }

  // ---- class bodies
  // First pass: names, fields and method signatures, so classes can mention each other in any order.
  function outline (decl, outer, local) {
    const c = newClass(decl.id.name, decl.kind, outer, { decl, mods: decl.mods, local, static: decl.mods.has('static') || decl.kind !== 'class' || !!outer?.top || outer?.kind === 'interface' })
    decl.cls = c
    c.vars = decl.generics.map(g => g.name)
    for (const m of decl.body.body) if (m.type === 'ClassDeclaration') { const k = outline(m, c); if (c.inner.has(k.name)) fail(`class ${k.name} is already defined`, m); c.inner.set(k.name, k) }
    all.push(c)
    return c
  }
  const sign = (c, f) => { const kept = cls; cls = c; try { return f() } finally { cls = kept } }
  const generics = list => { const out = {}; for (const g of list) out[g.name] = { n: g.name, tv: true }; return out }
  const bounds = (list, map) => { for (const g of list) if (g.bound) map[g.name].bound = type(g.bound) }

  function signatures (c) {
    const { decl } = c
    sign(c, () => {
      c.generics = generics(decl.generics)
      bounds(decl.generics, c.generics)
      if (decl.base) c.base = type(decl.base)
      c.faces = decl.faces.map(t => type(t))
      if (c.base && !c.base.c && !lib[c.base.n].makes) fail(`DOSA can’t extend ${show(c.base)} yet`, decl)
      if (c.base?.c?.kind === 'interface') fail('no interface expected here: use implements', decl)
      for (const f of c.faces) if (f.c ? f.c.kind !== 'interface' : !INTERFACES.has(f.n)) fail(`interface expected here: ${show(f)}`, decl)
    })
  }
  function members (c) {
    const { decl } = c
    sign(c, () => {
      const add = (name, t, isStatic, extra = {}, node = decl) => {
        if (c.fields.has(name)) fail(`variable ${name} is already defined in class ${c.name}`, node)
        c.fields.set(name, { t, static: isStatic, js: isStatic ? `${c.js}$${name}` : name, ...extra })
      }
      c.constants = decl.body.constants
      for (const k of c.constants) add(k.name.name, { n: c.name, c }, true, { final: true, constant: undefined, enum: true })
      for (const p of decl.components || []) add(p.name, type(p.typ), false, { final: true })
      const counts = {}
      const methods = decl.body.body.filter(m => m.type === 'MethodDefinition')
      for (const m of methods) { const k = `${m.key.name}/${m.value.params.length}`; counts[k] = (counts[k] || 0) + 1 }
      for (const m of decl.body.body) {
        if (m.type === 'FieldDeclaration') for (const d of m.declarations) add(d.id.name, type(d.typ), m.mods.has('static'), { final: m.mods.has('final') || c.kind === 'interface' }, d)
        if (m.type !== 'MethodDefinition') continue
        const own = generics(m.generics)
        const kept = fn
        fn = { generics: own, outer: fn }
        bounds(m.generics, own)
        const params = m.value.params.map(p => type(p.typ))
        const returns = type(m.returns)
        fn = kept
        const made = m.kind === 'constructor'
        const tag = counts[`${m.key.name}/${params.length}`] > 1 ? '$' + params.map(p => show({ ...p, a: undefined }).replace(/\[\]/g, 'A').replace(/\W/g, '')).join('$') : ''
        const sig = { name: made ? c.name : m.key.name, params, returns, rest: m.value.params.at(-1)?.rest, static: m.mods.has('static') || !!c.top, js: `${made ? '$i' : m.key.name}$${params.length}${tag}`, cls: c, generics: own, abstract: !m.value.body, node: m }
        m.sig = sig
        const list = made ? c.makes : c.methods
        if (list.some(x => x.js === sig.js)) fail(`${made ? 'constructor' : 'method'} ${sig.name}(${params.map(show)}) is already defined in class ${c.name}`, m)
        list.push(sig)
        if (!made && !m.value.body && c.kind !== 'interface' && !m.mods.has('abstract') && !m.mods.has('native')) fail('missing method body, or declare abstract', m)
      }
      if (c.kind === 'record') {
        const params = decl.components.map(p => type(p.typ))
        if (!c.makes.some(m => m.params.length === params.length)) c.makes.push({ name: c.name, params, js: `$i$${params.length}`, cls: c, canonical: true, returns: VOID })
        for (const p of decl.components) if (!c.methods.some(m => m.name === p.name && !m.params.length)) c.methods.push({ name: p.name, params: [], returns: type(p.typ), js: `${p.name}$0`, cls: c, generics: {}, accessor: true })
      } else if (!c.makes.length && c.kind !== 'interface') c.makes.push({ name: c.name, params: [], js: '$i$0', cls: c, implicit: true, returns: VOID })
      if (c.kind === 'enum') {
        const t = { n: c.name, c }
        c.methods.push({ name: 'values', params: [], returns: { n: '[]', of: t }, js: '$values', static: true, cls: c, generics: {} }, { name: 'valueOf', params: [STRING], returns: t, js: '$valueOf', static: true, cls: c, generics: {} },
          { name: 'ordinal', params: [], returns: INT, js: 'ordinal', cls: c, generics: {} }, { name: 'name', params: [], returns: STRING, js: 'name', cls: c, generics: {} }, { name: 'compareTo', params: [t], returns: INT, js: 'compareTo', cls: c, generics: {} })
      }
      // A field that shares its name with a library method would hide it, so it is stored under another name.
      for (const [name, f] of c.fields) if (!f.static && (c.kind === 'enum' || c.faces.some(x => !x.c) || (c.base && !c.base.c) || ['name', 'constructor', 'equals', 'toString', 'hashCode'].includes(name))) f.js = name + '_'
    })
  }
  const parents = c => [c.base?.c, ...c.faces.map(f => f.c)].filter(Boolean)
  function checkComplete (c) {
    if (c.kind === 'interface' || c.mods.has('abstract') || (c.kind === 'enum' && c.constants.some(k => k.body))) return
    const need = []
    const have = []
    const walk = k => { for (const m of k.methods) (m.abstract ? need : have).push(m); parents(k).forEach(walk) }
    walk(c)
    const missing = need.find(m => !have.some(h => h.name === m.name && h.params.length === m.params.length) && !['equals', 'hashCode', 'toString'].includes(m.name))
    if (missing) fail(`${c.name || 'this class'} is not abstract and does not override abstract method ${missing.name}(${missing.params.map(show)}) in ${missing.cls.name}`, c.decl)
    for (const f of c.faces) { const l = !f.c && lib[f.n].lambda; if (l && !have.some(h => h.name === l.name)) fail(`${c.name || 'this class'} is not abstract and does not override abstract method ${l.name} in ${f.n}`, c.decl) }
  }

  const path = c => (c.outer && !c.outer.top ? path(c.outer) + '$' : '') + (c.local ? '1' : '') + c.name
  const params = (list, sig) => list.map((p, i) => { const v = declare(p.name, sig.params[i], p, { set: true }); v.writes = 1; return v.js })
  const framed = (name, body) => recording ? `__in(${q(name)});try{${body}}finally{__out()}` : body
  const alias = '$self'

  function classJs (c) {
    const { decl } = c
    const kept = [cls, fn]
    const outerThis = c.local && !kept[1].static ? alias + kept[0].js : null
    cls = c
    c.outerThis = outerThis
    const base = c.kind === 'enum' ? '$Enum' : c.kind === 'record' ? '$Record' : c.base ? c.base.c ? c.base.c.js : `$C.${c.base.n}` : '$Base'
    const me = `const ${alias + c.js}=this;`
    const parts = []
    const statics = []
    const out = []
    const ctx = (extra = {}) => ({ static: false, keep: c.local, label: `class ${c.name}`, how: 'an inner class', ...extra, depth: c.local ? kept[1].depth + 1 : 0 })
    const own = [...c.fields].filter(([, f]) => !f.static)
    const zero = t => t.n === 'long' ? '0n' : t.n === 'boolean' ? 'false' : prim(t) ? '0' : 'null'
    parts.push(`constructor($o){super(${c.base?.c && !c.base.c.static ? '$o' : ''});${!c.static && !c.local ? '$hide(this,$o);' : ''}${own.map(([, f]) => `this.${f.js}=${zero(f.t)};`).join('')}}`)
    parts.push(`static $path=${q(path(c))};static get $types(){return {${own.map(([n, f]) => `${q(f.js)}:[${q(n)},${describe(f.t.c ? { n: '@' + f.t.n } : f.t)}]`)}}}`)
    // Field starting values and { } blocks run in order, after super().
    let init = ''
    enter(ctx({ making: true }), () => {
      for (const m of decl.body.body) {
        if (m.type === 'FieldDeclaration' && !m.mods.has('static')) for (const d of m.declarations) if (d.init) { const f = c.fields.get(d.id.name); init += `${mark(d)}this.${f.js}=${d.init.type === 'ArrayExpression' ? EX.ArrayExpression(d.init, f.t).js : to(d.init, f.t)};` }
        if (m.type === 'Initializer' && !m.mods.has('static')) init += `{${block(m.block)}}`
      }
    })
    if (init) parts.push(`$f${c.js}(){${me}${init}}`)
    const ready = init ? `this.$f${c.js}();` : ''
    const parentMake = node => {
      const b = c.base
      if (!b || c.kind === 'enum') return ''
      if (!b.c) return 'super.$i();'
      const m = b.c.makes.find(x => !x.params.length)
      if (!m) fail(`constructor ${b.n} in class ${b.n} cannot be applied to given types. Call super(...) first`, node)
      return `super.${m.js}();`
    }
    const compact = decl.body.body.find(m => m.type === 'Compact')
    for (const sig of c.makes) {
      if (sig.implicit) { parts.push(`$i$0(){${parentMake(decl)}${ready}return this}`); continue }
      if (sig.canonical) {
        parts.push(enter(ctx({ making: true, label: `constructor ${c.name}` }), () => {
          const names = params(decl.components, sig)
          const body = compact ? list(compact.block.body) : ''
          return `${sig.js}(${names}){${body}${names.map((x, i) => `this.${c.fields.get(decl.components[i].name).js}=${x};`).join('')}return this}`
        }))
        continue
      }
      parts.push(enter(ctx({ making: true, generics: sig.generics, label: `constructor ${c.name}` }), () => {
        const names = params(sig.node.value.params, sig)
        const { body } = sig.node.value.body
        const first = body[0]?.type === 'ExpressionStatement' && body[0].expression.type === 'CallExpression' && /^(This|Super)/.test(body[0].expression.callee.type) ? body[0].expression : null
        const chained = first?.callee.type === 'ThisExpression'
        const kept = hoisted
        hoisted = []
        const begin = first ? `${mark(body[0])}${ex(first).js};` : parentMake(sig.node)
        const rest = list(first ? body.slice(1) : body)
        const lets = hoisted.length ? `let ${hoisted};` : ''
        hoisted = kept
        return `${sig.js}(${names}){${me}${framed(c.name, `${lets}${begin}${chained ? '' : ready}${rest}`)}return this}`
      }))
    }
    for (const m of decl.body.body) if (m.type === 'MethodDefinition' && m.kind === 'method' && m.value.body) parts.push(method(c, m, ctx, me))
    for (const m of c.methods) if (m.accessor) parts.push(`${m.js}(){return this.${c.fields.get(m.name).js}}`)
    if (c.kind === 'record') parts.push(`$keys(){return [${decl.components.map(p => { const f = c.fields.get(p.name); return `[${q(f.js)},${q(f.t.n)},${q(p.name)}]` })}]}`)
    if (c.kind === 'enum') parts.push(`static $all=[];static $values(){return $of("ref",[...${c.js}.$all])}static $valueOf(n){return $enumOf(${c.js}.$all,n,${q(c.name)})}`)
    // The library calls user methods by their plain names, always with boxed values.
    for (const m of c.methods) if (!m.static && !m.accessor && !m.abstract && m.node) { const b = bridge(c, m); if (b) parts.push(b) }
    out.push(`const ${c.js}={${q(c.name || 'Main')}:class extends ${base}{${parts.join('')}}}[${q(c.name || 'Main')}];`)
    const faces = c.faces.filter(f => f.c).map(f => f.c.js)
    if (faces.length) out.push(`$mix(${c.js},[${faces}]);`)
    for (const [name, f] of c.fields) if (f.static) out.push(`let ${f.js}=${f.enum ? 'null' : zero(f.t)};`)
    enter(ctx({ static: true, making: true, label: `class ${c.name}` }), () => {
      c.constants?.forEach((k, i) => {
        const n = { type: 'NewExpression', typ: { n: c.name }, arguments: k.arguments, body: k.body, callee: k.name, loc: k.name.loc }
        const f = c.fields.get(k.name.name)
        const kept = c.kind
        const made = k.body ? anonymous(n, { n: c.name, c }).js : (() => { const r = pick(c.makes.map(m => ({ m, map: {} })), k.arguments, n, `constructor ${c.name}`); return `$id(new ${c.js}(),${q(k.name.name)},${i}).${r.m.js}(${r.js})` })()
        c.kind = kept
        statics.push(`${f.js}=${k.body ? `$id(${made},${q(k.name.name)},${i})` : made};${c.js}.$all.push(${f.js});`)
      })
      for (const m of decl.body.body) {
        if (m.type === 'FieldDeclaration' && m.mods.has('static')) {
          for (const d of m.declarations) {
            const f = c.fields.get(d.id.name)
            if (!d.init) continue
            const e = d.init.type === 'ArrayExpression' ? EX.ArrayExpression(d.init, f.t) : ex(d.init, f.t)
            if (f.final && (prim(f.t) || f.t.n === 'String') && e.value !== undefined) f.constant = e.value
            statics.push(`${mark(d)}${f.js}=${conv(e, f.t, d.init)};`)
          }
        }
        if (m.type === 'Initializer' && m.mods.has('static')) statics.push(`{${block(m.block)}}`)
      }
    })
    ;[cls, fn] = kept
    c.statics = statics.join('')
    return out.join('') + (c.local ? c.statics : '')
  }

  function method (c, m, ctx, me) {
    const { sig } = m
    return enter(ctx({ static: sig.static, returns: sig.returns, generics: sig.generics, label: `method ${sig.name}(${sig.params.map(show)})` }), () => {
      const names = params(m.value.params, sig)
      if (sig.returns.n !== 'void' && completes(m.value.body)) { const lines = source.slice(0, m.end).split('\n').length; fail('missing return statement', { line: source === code ? lines : 1 }) }
      return `${sig.static ? 'static ' : ''}${sig.js}(${names}){${sig.static ? '' : me}${framed(sig.name, block(m.value.body))}}`
    })
  }

  function bridge (c, m) {
    const seen = []
    const walk = t => { for (const s of supers(t)) { if (!s.c && lib[s.n]) seen.push(s); walk(s) } }
    walk({ n: c.name, c, a: c.vars.map(v => c.generics[v]) })
    if (!seen.some(s => s.n === 'Object')) seen.push(OBJECT)
    for (const s of seen) {
      const map = {}
      lib[s.n].vars.forEach((v, i) => { map[v] = s.a?.[i] || ANY })
      const l = lib[s.n].methods.find(x => x.name === m.name && x.params.length === m.params.length)
      if (!l) continue
      const names = m.params.map((_, i) => `$${i}`)
      const back = subst(l.returns, map)
      const inner = `this.${m.js}(${names.map((x, i) => { const given = subst(l.params[i], map); return prim(m.params[i]) && !prim(given) ? conv({ js: x, t: ANY }, m.params[i]) : x })})`
      return `${l.js}(${names}){return ${prim(m.returns) && !prim(back) && back.n !== 'void' ? wrap(inner, m.returns) : inner}}`
    }
    return ''
  }

  function localClass (decl) {
    if (decl.cls) return decl.cls
    const c = outline(decl, cls, true)
    c.static = false
    const s = scopes.at(-1)
    ;(s.classes ||= new Map()).set(c.name, c)
    signatures(c); members(c); checkComplete(c)
    return c
  }
  function anonymous (n, t) {
    const isFace = t.c ? t.c.kind === 'interface' : INTERFACES.has(t.n)
    const decl = { type: 'ClassDeclaration', id: { name: '' }, kind: 'class', mods: new Set(), generics: [], components: null, base: null, faces: [], body: n.body, loc: n.loc }
    const c = outline(decl, cls, true)
    c.static = false
    c.name = ''
    sign(c, () => { if (isFace) c.faces = [t]; else c.base = t })
    members(c)
    c.makes = [{ js: '$i$0', params: [], implicit: true }]
    let start = ''
    if (!isFace) {
      const map = {}
      ;(t.c ? t.c.vars : lib[t.n].vars).forEach((v, i) => { map[v] = t.a?.[i] || ANY })
      const makes = t.c ? t.c.makes : lib[t.n].makes
      const r = pick(makes.map(m => ({ m, map })), n.arguments, n, `constructor ${t.n}`)
      start = `.${t.c ? r.m.js : r.m.js ? '$i_' + r.m.js : '$i'}(${r.js})`
    }
    checkComplete(c)
    const js = classJs(c)
    const hasInit = js.includes(`$f${c.js}(){`)
    return { js: `$anon(${(() => `(()=>{${js}return ${c.js}})()`)()},$k=>new $k(${t.c && !t.c.static && !t.c.local ? self(t.c.outer) || 'null' : ''})${start},${hasInit ? q('$f' + c.js) : 'null'})`, t }
  }

  // ---- the whole program
  const outside = []
  function gather (body) {
    for (const s of body) {
      if (s.type === 'ClassDeclaration') { if (classes.has(s.id.name)) fail(`duplicate class: ${s.id.name}`, s); const c = outline(s, top); c.static = true; classes.set(c.name, c) } else if (s.type === 'MethodDefinition') top.decl.body.body.push(s)
      else outside.push(s)
    }
  }
  top.decl = { kind: 'class', mods: new Set(), generics: [], faces: [], base: null, body: { body: [], constants: [] }, loc: { start: { line: 1 } } }
  gather(tree.body)
  // Variables outside a class belong to the program, so functions can use them too.
  for (const s of outside) {
    if (s.type === 'VariableDeclaration' && s.declarations.every(d => d.typ.n !== 'var')) {
      top.decl.body.body.push({ ...s, type: 'FieldDeclaration', mods: new Set(['static', ...(s.final ? ['final'] : [])]), loose: true })
    }
  }
  const extra = Object.keys(NODES).filter(n => !classes.has(n) && (new RegExp(`\\b${n}\\b`).test(code)))
  const preludes = extra.map(n => { const [d] = parser(NODES[n]).program().body; const c = outline(d, top); c.static = true; classes.set(n, c); c.prelude = true; return c })
  all.push(top)
  for (const c of all) signatures(c)
  for (const c of all) { const seen = new Set(); for (let b = c; b; b = b.base?.c) { if (seen.has(b)) fail('cyclic inheritance', c.decl); seen.add(b) } }
  for (const c of all) members(c)
  const program = [...all]
  for (const c of program) checkComplete(c)

  // Parents first, then the classes built on them.
  const order = []
  const visit = c => { if (order.includes(c) || !program.includes(c)) return; parents(c).forEach(visit); order.push(c) }
  program.filter(c => c !== top).forEach(visit)
  const bodies = order.map(c => {
    if (!preludes.includes(c)) return classJs(c)
    ;[recording, source] = [false, NODES[c.name]]
    const js = classJs(c)
    ;[recording, source] = [true, code]
    return js
  })
  const fields = top.decl.body.body.filter(m => m.loose)
  top.decl.body.body = top.decl.body.body.filter(m => !m.loose)
  const topJs = classJs(top)
  cls = top
  const outerCtx = { static: true, depth: 0, label: 'your code', returns: null, making: false }
  // Loose statements run from top to bottom.
  const flow = enter(outerCtx, () => {
    const kept = hoisted
    hoisted = []
    const js = outside.map((s, i) => {
      if (i && !completes(outside[i - 1])) fail('unreachable statement', s)
      const f = fields.find(x => x.start === s.start && x.type === 'FieldDeclaration')
      if (!f) return statement(s)
      const at = mark(s)
      return at + s.declarations.map(d => { if (!d.init) return ''; const v = top.fields.get(d.id.name); return `${v.js}=${d.init.type === 'ArrayExpression' ? EX.ArrayExpression(d.init, v.t).js : to(d.init, v.t)};` }).join('')
    }).join('')
    const lets = hoisted.length ? `let ${hoisted};` : ''
    hoisted = kept
    return lets + js
  })
  for (const { v, node, how } of captured) if (v.writes > 1) fail(`local variables referenced from ${how} must be final or effectively final: ${v.name}`, node)
  checkAssigned(tree, fail)
  const main = program.filter(c => !preludes.includes(c)).flatMap(c => c.methods.filter(m => m.name === 'main' && (!m.params.length || (m.params.length === 1 && array(m.params[0]))) && (m.static || c.makes.some(x => !x.params.length))))[0]

  return {
    js: `let $t;${bodies.join('')}${topJs}${order.map(c => c.statics).join('')}/*run*/${flow}`,
    tables, pointers, textual, tree, main, top, classes: program.filter(c => c !== top && !preludes.includes(c)), loose: outside.length,
    mainJs: main && `${main.static ? main.cls.js : `new ${main.cls.js}().$i$0()`}.${main.js}(${main.params.length ? '$of("ref",[])' : ''})`,
    // One expression from the boxes under the code, such as search([1, 2], 2).
    expression (text, { want, n } = {}) {
      const node = parser(text, { friendly: true }).only()
      const kept = [recording, source, friendly]
      ;[recording, source, friendly] = [false, text, true]
      try {
        return enter(outerCtx, () => {
          hoisted = []
          if (n) declare('n', INT, node, { set: true })
          const lets = () => hoisted.length ? fail('instanceof with a name can’t be used in this box', node) : ''
          const e = ex(node, want)
          lets()
          if (want) return { js: prim(want) ? wrap(conv(e, want, node), want) : conv(e, want, node), t: want }
          if (e.t.n === 'void' && node.type === 'CallExpression' && node.arguments.length) {
            // A method that changes its input gives nothing back, so the changed input is the answer.
            const target = chosen(node)
            if (target && !prim(target)) {
              const arg = conv(ex(node.arguments[0], target), target, node.arguments[0])
              const slot = { type: 'Identifier', name: '$first', start: node.start, end: node.end, loc: node.loc }
              declare('$first', target, node, { set: true })
              return { js: `(($first$)=>(${ex({ ...node, arguments: [slot, ...node.arguments.slice(1)] }).js},$first$))(${arg})`, t: target }
            }
          }
          return { js: e.t.n === 'lit' ? conv(e, T('List'), node) : prim(e.t) ? wrap(e.js, e.t) : e.js, t: e.t }
        })
      } finally { [recording, source, friendly] = kept }
    }
  }

  function chosen (node) {
    const { callee } = node
    const c = callee.type === 'Identifier' ? { c: top, n: 'Main' } : typeName(callee.object) || ex(callee.object).t
    const name = callee.name || callee.property.name
    const all = c.c ? methodsOf(c, name).filter(o => o.m.cls && o.m.params.length === node.arguments.length) : []
    return all.length === 1 ? subst(all[0].m.params[0], all[0].map) : null
  }
}
const STRING_METHODS = Object.fromEntries(lib.String.methods.concat(lib.CharSequence.methods).map(m => [m.js, 1]))
