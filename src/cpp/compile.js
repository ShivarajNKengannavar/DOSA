// Checks C++ types and turns the code into JavaScript that records every step and behaves like C++.
import { parser, CppError } from './parse.js'
import { METHODS, EXCEPTIONS, EXC_UP, CONSTANTS } from './std.js'

const B = n => ({ k: 'b', n })
const [BOOL, CHAR, INT, UINT, LL, ULL, FLOAT, DOUBLE, VOID] = ['bool', 'char', 'int', 'uint', 'll', 'ull', 'float', 'double', 'void'].map(B)
const RANK = { bool: 0, char: 1, uchar: 1, short: 2, ushort: 2, int: 3, uint: 4, ll: 5, ull: 6, float: 7, double: 8 }
const SIZE = { bool: 1, char: 1, uchar: 1, short: 2, ushort: 2, int: 4, uint: 4, ll: 8, ull: 8, float: 4, double: 8 }
const WORDS = { ll: 'long long', ull: 'unsigned long', uint: 'unsigned int', uchar: 'unsigned char', ushort: 'unsigned short' }
const ALIAS = { size_t: 'ull', int64_t: 'll', uint64_t: 'ull', int32_t: 'int', uint32_t: 'uint', int16_t: 'short', uint16_t: 'ushort', int8_t: 'char', uint8_t: 'uchar', ptrdiff_t: 'll' }
const NULL = { k: 'null' }
const LIT = { k: 'lit' }
const P = of => ({ k: 'p', of })
const S = (n, ...a) => ({ k: 's', n, a })
const STR = S('string')
const CSTR = P({ ...CHAR, cv: true })
const q = JSON.stringify
const isB = t => t.k === 'b' && t.n !== 'void'
const isInt = t => t.k === 'b' && RANK[t.n] < 7
const isReal = t => t.k === 'b' && RANK[t.n] > 6
const isVoid = t => t.k === 'b' && t.n === 'void'
const isStr = t => t.k === 's' && t.n === 'string'
const isC = t => t.k === 'p' && t.of.k === 'b' && t.of.n === 'char'
const FUNCTORS = new Set(['greater', 'less', 'greater_equal', 'less_equal', 'plus', 'hash'])
const SMART = new Set(['unique_ptr', 'shared_ptr'])
const SEQS = new Set(['vector', 'deque', 'array', 'string', 'bitset'])
const isSmart = t => t.k === 's' && SMART.has(t.n)
// Things that live in a JavaScript object and are changed in place. Everything else is a plain value.
const isObj = t => t.k === 'c' || t.k === 'a' || t.k === 'x' || t.k === 'z' || t.k === 'o' || t.k === 'rng' || (t.k === 's' && !FUNCTORS.has(t.n) && !SMART.has(t.n) && t.n !== 'function')
const RESERVED = new Set('let var function in of delete typeof arguments eval await yield with export debugger async get set undefined NaN Infinity Math Number BigInt String Object Array Map Set Symbol name null super extends package interface implements instanceof finally import abstract final byte native transient'.split(' '))
const HELPERS = new Set(['ordered', 'range', 'descending', 'shuffled', 'word', 'brackets', 'same', 'square', 'pairs', 'graph', 'linked', 'tree', 'words'])
const NODES = {
  optional: `struct nullopt_t {};
template <typename T> class optional { public: bool on; T kept;
  optional() : on(false), kept() {} optional(nullopt_t x) : on(false), kept() {} optional(const T& x) : on(true), kept(x) {}
  bool has_value() const { return on; } explicit operator bool() const { return on; }
  T& value() { if (!on) throw bad_optional_access(); return kept; } const T& value() const { if (!on) throw bad_optional_access(); return kept; }
  T& operator*() { __filled(on); return kept; } const T& operator*() const { __filled(on); return kept; }
  T* operator->() { __filled(on); return &kept; } const T* operator->() const { __filled(on); return &kept; }
  T value_or(const T& x) const { if (on) return kept; return x; }
  void reset() { on = false; kept = T(); } T& emplace(const T& x) { on = true; kept = x; return kept; }
  bool operator==(nullopt_t x) const { return !on; } bool operator!=(nullopt_t x) const { return on; }
  bool operator==(const optional& o) const { return on == o.on && (!on || kept == o.kept); } bool operator!=(const optional& o) const { return !(*this == o); }
  bool operator<(const optional& o) const { return o.on && (!on || kept < o.kept); }
};`,
  ListNode: 'struct ListNode { int val; ListNode *next; ListNode() : val(0), next(nullptr) {} ListNode(int x) : val(x), next(nullptr) {} ListNode(int x, ListNode *next) : val(x), next(next) {} };',
  TreeNode: 'struct TreeNode { int val; TreeNode *left; TreeNode *right; TreeNode() : val(0), left(nullptr), right(nullptr) {} TreeNode(int x) : val(x), left(nullptr), right(nullptr) {} TreeNode(int x, TreeNode *left, TreeNode *right) : val(x), left(left), right(right) {} };'
}
const NPOS = 18446744073709551615n
const lit = v => typeof v === 'bigint' ? `${v}n` : Object.is(v, -0) ? '-0' : String(v)

export const show = t => {
  const c = t.cv ? 'const ' : ''
  switch (t.k) {
    case 'b': return c + (WORDS[t.n] || t.n)
    case 'p': return `${show(t.of)} *`
    case 'r': return `${show(t.of)} ${t.rv ? '&&' : '&'}`
    case 'a': return `${c}${show(t.of)}[${t.n ?? ''}]`
    case 'c': return c + t.c.show
    case 's': return c + (t.a.length ? `${t.n}<${t.a.slice(0, { map: 2, unordered_map: 2, set: 1, unordered_set: 1, priority_queue: 1, vector: 1 }[t.n]).map(x => x.k ? show(x) : x.value).join(', ')}>` : t.n)
    case 'i': return `${show(t.c)}::iterator`
    case 'f': return `${show(t.ret)} (${t.ps.map(show).join(', ')})`
    case 'e': return c + t.e.name
    case 'x': return c + t.n
    case 'l': return 'lambda'
    case 'null': return 'nullptr_t'
    case 'init': return 'initializer list'
    case 'lit': return 'list'
    case 'fn': return `function '${t.name}'`
    case 'z': return 'stringstream'
    case 'o': return 'ostream'
  }
  return t.k
}
export const key = t => {
  switch (t.k) {
    case 'b': return t.n
    case 'p': return key(t.of) + '*'
    case 'r': return key(t.of) + '&'
    case 'a': return `${key(t.of)}[${t.n}]`
    case 'c': return 'c' + t.c.id
    case 's': return `${t.n}<${t.a.map(x => x.k ? key(x) : x.value).join()}>`
    case 'i': return `it:${key(t.c)}${t.rev ? 'r' : ''}`
    case 'f': return `${key(t.ret)}(${t.ps.map(key).join()})`
    case 'e': return 'e' + t.e.id
    case 'l': return 'l' + t.l.id
    case 'x': return 'x' + t.n
  }
  return t.k
}
const same = (a, b) => key(a) === key(b)
const plain = t => t.cv ? { ...t, cv: undefined } : t
const constant = t => t.cv ? t : { ...t, cv: true }

// One letter wrong, missing, extra or swapped.
const close = (a, b) => {
  if (a.toLowerCase() === b.toLowerCase()) return true
  if (Math.abs(a.length - b.length) > 1) return false
  let i = 0
  while (i < a.length && a[i] === b[i]) i++
  return a.slice(i + 1) === b.slice(i + 1) || a.slice(i) === b.slice(i + 1) || a.slice(i + 1) === b.slice(i) || (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2))
}

export function compile (code, { friendly = false } = {}) {
  const extra = Object.keys(NODES).filter(n => new RegExp(n === 'optional' ? 'optional|nullopt' : `\\b${n}\\b`).test(code) && !new RegExp(`(struct|class)\\s+${n}\\b\\s*[{;:]`).test(code))
  const known = extra.map(n => [n, n === 'optional' ? 'template' : 'type'])
  const tree = parser(code, { friendly, names: known }).program()
  const strictStd = tree.includes && !tree.allStd
  const fail = (m, node) => { throw new CppError(m, node?.loc?.start.line ?? node?.line ?? at?.loc?.start.line ?? 1) }
  const tables = []
  const pointers = {}
  const holes = {}
  const heads = []
  const classJs = []
  const code_ = []
  const descs = new Map()
  const queue = []
  const globals = new Map()
  const functions = new Map()
  const classList = []
  const loose = tree.body.filter(s => s.loose)
  let flow = ''
  let unique = 0
  let placed = 0
  let at = null
  let recording = true
  let source = code
  let boxes = false

  const root = { types: new Map(), up: null }
  let several = false
  const newFn = extra => ({ id: ++unique, temps: [], ret: VOID, up: null, ...extra })
  const outer = newFn({ outer: true })
  let cx = { fn: outer, cls: null, env: root, scopes: [] }
  const within = (next, f) => { const kept = cx; cx = { ...cx, ...next }; try { return f() } finally { cx = kept } }
  const temp = () => { const t = `$${++unique}`; if (cx.fn.outer) heads.push(t); else cx.fn.temps.push(t); return t }
  const hole = (kind, id, get) => { holes[kind + id] = get; return `/*${kind}${id}*/` }
  const fill = s => { while (/\/\*[A-Z]\d+\*\//.test(s)) s = s.replace(/\/\*([A-Z]\d+)\*\//g, (_, k) => holes[k]()); return s }

  // ---- types
  function findType (name) {
    for (let e = cx.env; e; e = e.up) {
      if (e.types.has(name)) return e.types.get(name)
      if (e.cls) for (const c of chainOf(e.cls)) if (c.env.types.has(name)) return c.env.types.get(name)
    }
    return null
  }
  const number = (v, node) => { const e = v.value?.type ? ex(v.value) : ex(v); if (e.value === undefined || typeof e.value === 'string') fail('this size has to be known before the code runs. Use a const, or a vector', node); return Number(e.value) }
  function needStd (name, std, node) {
    if (strictStd && !std && !tree.usings.has(name) && !boxes && cx.fn && !cx.prelude) fail(`use of undeclared identifier '${name}'; did you mean 'std::${name}'?`, node)
  }

  function type (ast) {
    const t = typeOf(ast)
    return ast.cv ? constant(t) : t
  }
  function typeOf (ast) {
    if (ast.k) return ast
    if (ast.ptr) return P(type(ast.ptr))
    if (ast.ref) { const of = type(ast.ref); return of.k === 'r' ? { ...of, rv: of.rv && ast.rv } : { k: 'r', of, rv: ast.rv } }
    if (ast.arr) return { k: 'a', of: type(ast.arr), n: ast.size ? number(ast.size, ast.size) : null }
    if (ast.fn) return { k: 'f', ret: type(ast.fn), ps: ast.params.map(type) }
    if (ast.decl) { const e = ex(ast.decl); return e.t.k === 'fn' ? fnType(e) : ast.decl.type === 'Identifier' ? plain(e.t) : e.lv ? { k: 'r', of: e.t } : e.t }
    const { n } = ast
    if (ast.of) {
      const o = type(ast.of)
      if (o.k === 'c') { const hit = o.c.env.types.get(n); if (hit) return entry(hit, ast, n) }
      if (o.k === 's' || isStr(o)) {
        if (n === 'iterator' || n === 'const_iterator') return iter(o)
        if (n === 'reverse_iterator') return { ...iter(o), rev: true }
        if (n === 'value_type') return itemOf(o)
        if (n === 'size_type') return ULL
        if (n === 'key_type') return o.a[0]
        if (n === 'mapped_type') return o.a[1]
      }
      fail(`no type named '${n}' in '${show(o)}'`, ast)
    }
    if (n === 'auto') return { k: 'auto' }
    if (n in RANK || n === 'void') return B(n)
    const hit = !ast.std && findType(n)
    if (hit) return entry(hit, ast, n)
    if (n === 'nullopt_t' || n === 'optional') { const own = findType(n); if (own) return entry(own, ast, n) }
    if (ALIAS[n]) return B(ALIAS[n])
    needStd(n, ast.std, ast)
    if (n === 'string' || n === 'string_view') return STR
    if (['stringstream', 'ostringstream', 'istringstream'].includes(n)) return { k: 'z' }
    if (n === 'ostream') return { k: 'o' }
    if (EXCEPTIONS.has(n)) return { k: 'x', n }
    if (n === 'mt19937') return { k: 'rng' }
    if (n === 'istream') return { k: 'z' }
    if (['forward_list', 'ios', 'ios_base'].includes(n)) fail(`DOSA doesn’t have ${n} yet`, ast)
    if (!ast.a) { if (FUNCTORS.has(n)) return S(n); return { k: 'open', n } }
    const a = ast.a.map(x => x.value ? { value: number(x, ast) } : type(x))
    const plus = (from, make) => { for (let i = a.length; i < from; i++) a.push(make(i)) }
    switch (n) {
      case 'function': { const f = a[0]; if (f?.k !== 'f') fail('function needs a type such as function<int(int)>', ast); return S('function', f) }
      case 'initializer_list': return S('vector', a[0])
      case 'numeric_limits': return S(n, a[0])
      case 'pair': case 'map': case 'unordered_map': case 'multimap': case 'array': if (a.length < 2) fail(`too few template arguments for '${n}'`, ast)
    }
    if (n === 'map' || n === 'multimap') plus(3, () => S('less', a[0]))
    if (n === 'set' || n === 'multiset') plus(2, () => S('less', a[0]))
    if (n === 'priority_queue') { plus(2, () => S('vector', a[0])); plus(3, () => S('less', a[0])) }
    if (n === 'unordered_map') plus(3, () => S('hash', a[0]))
    if (n === 'unordered_set' || n === 'unordered_multiset') plus(2, () => S('hash', a[0]))
    for (const x of a) if (x.k === 'r') fail(`'${n}' can’t hold references`, ast)
    return S(n, ...a.map(x => x.k ? plain(x) : x))
  }
  function entry (hit, ast, n) {
    if (hit.constant !== undefined) fail(`'${n}' is a value, not a type`, ast)
    if (hit.t) return hit.t
    if (hit.alias) return within({ env: { types: new Map(), up: hit.env } }, () => { (hit.tparams || []).forEach((p, i) => cx.env.types.set(p.name, { t: type(ast.a[i]) })); return type(hit.alias) })
    const { decl } = hit
    if (!decl.tparams) return { k: 'c', c: decl.c }
    if (!ast.a) { for (let c = cx.cls; c; c = c.outer) if (c.decl === decl) return { k: 'c', c }; return { k: 'open', n, decl } }
    return { k: 'c', c: instance(decl, ast.a.map(x => x.value ? { value: number(x, ast) } : type(x)), ast) }
  }
  const iter = c => ({ k: 'i', c: plain(c), e: itemOf(c) })
  const pairOf = (a, b) => S('pair', a, b)
  function itemOf (t) {
    if (t.k === 'a' || t.k === 'p') return t.of
    if (isStr(t)) return CHAR
    if (t.k !== 's') return null
    if (['map', 'unordered_map', 'multimap'].includes(t.n)) return pairOf(t.a[0], t.a[1])
    if (t.n === 'bitset') return BOOL
    return t.a[0]
  }
  const decay = t => t.k === 'r' ? decay(t.of) : t.k === 'a' ? P(t.of) : plain(t)
  // Puts a real type where the code says auto.
  function auto (t, e, node) {
    if (t.k === 'auto') { if (e.t.k === 'fn') return fnType(e); if (e.t.k === 'init') return S('vector', decay(e.els[0]?.t || fail('auto can’t tell what {} is', node))); if (isVoid(e.t)) fail('this gives nothing back, so there is nothing to keep', node); return decay(e.t) }
    if (t.k === 'r') return { ...t, of: t.of.k === 'auto' ? (t.of.cv ? constant(e.t) : e.t) : auto(t.of, e, node) }
    if (t.k === 'p') { const d = decay(e.t); if (d.k !== 'p') fail(`variable with type 'auto *' can’t hold '${show(e.t)}'`, node); return t.of.k === 'auto' ? P(d.of) : P(auto(t.of, { t: d.of }, node)) }
    return t
  }
  const hasAuto = t => t.k === 'auto' || ((t.k === 'r' || t.k === 'p') && hasAuto(t.of))
  // Works out <...> from the values, as in vector v{1, 2} or pair p(1, 2).
  function guess (t, args, node) {
    if (t.k !== 'open') return t
    if (t.decl) {
      const d = t.decl
      for (const m of d.node.body.body.filter(m => m.kind === 'constructor' && m.params.length === args.length)) { const got = deduce(d.tparams, m.params, args, d.env); if (got) return { k: 'c', c: instance(d, got, node) } }
      fail(`no viable constructor to work out the template arguments of '${t.n}'`, node)
    }
    if (t.n === 'pair' && args.length === 2) return pairOf(decay(args[0].t), decay(args[1].t))
    if (t.n === 'tuple') return S('tuple', ...args.map(a => decay(a.t)))
    const first = args[0]
    if (first?.t.k === 's' && first.t.n === t.n) return first.t
    if (first?.t.k === 'i') return type({ n: t.n, std: true, a: [first.t.e] })
    if (first?.t.k === 'init' && first.els.length) return type({ n: t.n, std: true, a: [decay(first.els[0].t)] })
    if (t.n === 'vector' && args.length === 2) return S('vector', decay(args[1].t))
    return fail(`'${t.n}' needs its types in < >, such as ${t.n}<int>`, node)
  }

  // ---- what lib.js needs to know about a type
  const tag = t => t.k === 'b' ? (t.n === 'uchar' ? 'char' : ['char', 'double', 'float', 'bool'].includes(t.n) ? t.n : 'int') : t.k === 'e' ? 'int' : t.k === 'p' ? 'ptr' : t.k === 'i' ? 'it' : isObj(t) ? 'obj' : 'ptr'
  function desc (t) {
    t = plain(t)
    const id = key(t)
    if (descs.has(id)) return descs.get(id).name
    const d = { name: `$T${++unique}`, js: '' }
    descs.set(id, d)
    const parts = [`n:${q(isStr(t) ? 'string' : t.k === 's' && t.n === 'pair' ? 'pair' : isC(t) ? 'chars' : tag(t))}`]
    if (t.k === 'p') { if (t.of.k === 'c') parts.push(`c:()=>${t.of.c.js}`); else if (!isVoid(t.of) && t.of.k !== 'f') parts.push(`of:${desc(t.of)}`) }
    if (t.k === 'c') parts.push(`c:()=>${t.c.js}`)
    if (t.k === 's' && t.n === 'pair') parts.push(`of:[${desc(t.a[0])},${desc(t.a[1])}]`, `t:${q(t.a.map(tag))}`)
    const item = (t.k === 's' || t.k === 'a') && t.n !== 'function' && !SMART.has(t.n) && t.n !== 'tuple' && t.n !== 'pair' && itemOf(t)
    if (item) { parts.push(`of:${desc(item)}`); parts.push(`build:a=>${build(t, 'a')}`) }
    let made
    if (!attempt(() => { made = fresh(t); return true })) made = '$crash("this type has no way to be made without values")'
    parts.push(`make:()=>${made}`)
    d.js = `const ${d.name}={${parts}};`
    d.order = ++placed
    return d.name
  }
  // A container made from a JavaScript array of finished items.
  function build (t, js) {
    if (t.k === 'a') return `new $Vec(${desc(t.of)},${js},true)`
    switch (t.n) {
      case 'vector': return `new $Vec(${desc(t.a[0])},${js})`
      case 'array': return `new $Vec(${desc(t.a[0])},${js},true)`
      case 'deque': return `new $Deq(${desc(t.a[0])},${js})`
      case 'string': return `$t(${js})`
      case 'list': return `new $List(${desc(t.a[0])},${js})`
      case 'stack': return `new $Stack(${desc(t.a[0])},${js})`
      case 'queue': return `new $Queue(${desc(t.a[0])},${js})`
      case 'bitset': return `new $Bits(null,${js})`
      case 'priority_queue': return `$Heap.of(${desc(t.a[0])},${orderOf(t.a[2], t.a[0])},${js})`
    }
    return `((m,a)=>{if(m.many&&m.all)m.all([...a]);else for(const x of a)m.add_(x);return m})(${fresh(t)},${js})`
  }
  function orderOf (t, item, given) {
    if (given) return callable(given, [item, item], BOOL).js
    if (t.k === 's' && FUNCTORS.has(t.n)) return functor(t.n, item)
    if (t.k === 'c') return callable({ js: construct(t, [], null).js, t }, [item, item], BOOL).js
    return `(()=>$crash("this container was never given its comparison function"))`
  }
  function functor (n, item) {
    if (n === 'plus') return `((a,b)=>${arith('+', { js: 'a', t: item, lv: true }, { js: 'b', t: item, lv: true }).js})`
    if (n === 'hash') return '(a=>a)'
    needCompare(item, '<')
    const fast = item.k === 'b' || item.k === 'e'
    return { greater: fast ? '((a,b)=>a>b)' : '$gt', less: fast ? '((a,b)=>a<b)' : '$lt', greater_equal: '((a,b)=>!$lt(a,b))', less_equal: '((a,b)=>!$gt(a,b))' }[n]
  }
  function hashOf (t, item, node) {
    if (t.k === 'c') return callable({ js: construct(t, [], null).js, t }, [item], ULL).js
    if (t.k !== 's' || t.n !== 'hash') return `(()=>$crash("this container was never given its hash function"))`
    if (['b', 'p', 'e'].includes(item.k) || isStr(item) || isSmart(item)) return 'null'
    fail(`C++ has no ready-made hash for '${show(item)}', so it can’t be a key here. Use map or set, or write a hash`, node)
  }
  // The empty value of a type, as in int() or vector<int>().
  function fresh (t, node) {
    if (t.k === 'b') return t.n === 'bool' ? 'false' : '0'
    if (t.k === 'e') return '0'
    if (t.k === 'a') return `$Vec.raw(${desc(t.of)},${t.n ?? 0},()=>${fresh(t.of, node)})`
    if (t.k === 'c') return construct(t, [], node, { zero: true }).js
    if (t.k === 'x') return `new $Exc(${q(t.n)})`
    if (t.k === 'z') return 'new $SS()'
    if (t.k === 'rng') return 'new $Twister()'
    if (t.k !== 's' || !isObj(t)) return t.k === 'i' ? 'undefined' : 'null'
    const [a, b] = t.a
    switch (t.n) {
      case 'string': return '$t("")'
      case 'pair': return `new $Pair(${fresh(a)},${fresh(b)},${q(t.a.map(tag))})`
      case 'tuple': return `new $Tup([${t.a.map(x => fresh(x))}],${q(t.a.map(tag))})`
      case 'array': return `$Vec.of(${desc(a)},${b.value}).$fix()`
      case 'bitset': return `$Bits.make(${a.value})`
      case 'map': case 'multimap': return `new $Sorted(${desc(pairOf(a, b))},${orderOf(t.a[2], a)},{pairs:true,many:${t.n === 'multimap'},kv:${q([tag(a), tag(b)])},vt:${desc(b)}})`
      case 'set': case 'multiset': return `new $Sorted(${desc(a)},${orderOf(b, a)},{many:${t.n === 'multiset'}})`
      case 'unordered_map': return `new $Hashed(${desc(pairOf(a, b))},${hashOf(t.a[2], a, node)},{pairs:true,kv:${q([tag(a), tag(b)])},vt:${desc(b)}})`
      case 'unordered_set': case 'unordered_multiset': return `new $Hashed(${desc(a)},${hashOf(b, a, node)},{many:${t.n === 'unordered_multiset'}})`
    }
    return build(t, '[]')
  }

  // ---- number conversions
  function num (js, from, to, value) {
    if (from === to) return js
    if (value !== undefined && typeof value === 'number' && Number.isInteger(value) && to !== 'bool' && (RANK[to] > 6 || Number.isSafeInteger(value))) {
      if (RANK[to] > 6) return lit(value)
      const fits = { char: [-128, 127], uchar: [0, 255], short: [-32768, 32767], ushort: [0, 65535], int: [-2147483648, 2147483647], uint: [0, 4294967295], ll: [-Infinity, Infinity], ull: [0, Infinity] }[to]
      if (value >= fits[0] && value <= fits[1]) return lit(value)
    }
    if (to === 'bool') return `(${js}!==0)`
    if (from === 'bool') return `(${js}?1:0)`
    const wide = from === 'll' || from === 'ull'
    if (to === 'double') return wide ? `Number(${js})` : js
    if (to === 'float') return `$fr(${wide ? `Number(${js})` : js})`
    if (RANK[from] > 6) return to === 'll' ? `$d2l(${js})` : to === 'ull' ? `$u64($d2l(${js}))` : to === 'int' ? `$d2i(${js})` : num(`$i32($d2l(${js}))`, 'int', to)
    if (to === 'll') return from === 'ull' ? `$s64(${js})` : js
    if (to === 'ull') return ['uint', 'uchar', 'ushort'].includes(from) ? js : `$u64(${js})`
    const i = wide ? `$i32(${js})` : js
    if (to === 'int') return wide ? i : from === 'uint' ? `(${js}|0)` : js
    return to === 'uint' ? (['uchar', 'ushort'].includes(from) ? js : `(${i}>>>0)`) : to === 'char' ? `(${i}<<24>>24)` : to === 'uchar' ? `(${i}&255)` : to === 'short' ? (['char', 'uchar'].includes(from) ? js : `(${i}<<16>>16)`) : `(${i}&65535)`
  }
  const asB = t => t.k === 'e' && !t.e.strict ? INT : t
  const usual = (a, b) => RANK[a] > RANK[b] ? (RANK[a] < 3 ? 'int' : a) : RANK[b] < 3 ? 'int' : b

  function arith (op, a, b, node) {
    const [s, t] = [asB(a.t).n, asB(b.t).n]
    const cmp = ['<', '>', '<=', '>=', '==', '!='].includes(op)
    const shift = op === '<<' || op === '>>'
    const k = shift ? (RANK[s] < 3 ? 'int' : s) : usual(s, t)
    const x = num(a.js, s, k, a.value)
    const y = shift ? num(b.js, t, 'int', b.value) : num(b.js, t, k, b.value)
    if (cmp) {
      const value = a.value !== undefined && b.value !== undefined ? { '<': a.value < b.value, '>': a.value > b.value, '<=': a.value <= b.value, '>=': a.value >= b.value, '==': a.value === b.value, '!=': a.value !== b.value }[op] : undefined
      return { js: `(${x}${op === '==' ? '===' : op === '!=' ? '!==' : op}${y})`, t: BOOL, value }
    }
    const real = RANK[k] > 6
    if (real && ['%', '&', '|', '^', '<<', '>>'].includes(op)) fail(`invalid operands to binary expression ('${show(a.t)}' and '${show(b.t)}'). ${op === '%' ? 'For decimals use fmod' : 'It needs whole numbers'}`, node)
    let value
    if (typeof a.value === 'number' && typeof b.value === 'number') {
      const [m, n] = [a.value, b.value]
      const v = { '+': m + n, '-': m - n, '*': m * n, '/': real ? m / n : n ? Math.trunc(m / n) : undefined, '%': n ? m % n : undefined, '<<': m * 2 ** n, '&': k === 'int' ? m & n : undefined, '|': k === 'int' ? m | n : undefined }[op]
      if (v !== undefined && (real || (k === 'int' ? v === (v | 0) : Number.isSafeInteger(v) && (v >= 0 || k === 'll')))) value = k === 'float' ? Math.fround(v) : v
    }
    if (op === '/' && !real && b.value === 0) fail('division by zero', node)
    let js
    if (real) js = k === 'float' ? `$fr(${x}${op}${y})` : `(${x}${op}${y})`
    else if (k === 'll' || k === 'ull') {
      const u = k === 'ull' ? 'u' : 's'
      js = shift ? (op === '>>' ? `$shr(${x},${y})` : `$${u}shl(${x},${y})`) : '&|^'.includes(op) ? `$${u}bit(${q(op)},${x},${y})` : `$${u}${{ '+': 'add', '-': 'sub', '*': 'mul', '/': 'div', '%': 'mod' }[op]}(${x},${y})`
    } else if (k === 'uint') js = op === '*' ? `(Math.imul(${x},${y})>>>0)` : op === '/' ? `$divu(${x},${y})` : op === '%' ? `$modu(${x},${y})` : `(${x}${op === '>>' ? '>>>' : op}${y}>>>0)`
    else js = op === '*' ? `Math.imul(${x},${y})` : op === '/' ? `$div(${x},${y})` : op === '%' ? `$mod(${x},${y})` : `(${x}${op}${y}|0)`
    return { js: value !== undefined ? lit(value) : js, t: B(k), value }
  }

  // ---- values, copies and conversions
  // A value of its own: copied if somebody else still holds it.
  const own = e => e.lv && !e.moved && e.t.k === 'c' && e.t.c.noCopy ? fail(`call to deleted constructor of '${e.t.c.show}': it can’t be copied`, at) : !isObj(e.t) ? e.js : e.moved ? `$mv(${e.js})` : e.lv ? `$cp(${e.js})` : e.js
  // A class, then everything it is built on. A class with several parents lists the first parent's side first.
  const chainOf = (c, out = []) => { if (!out.includes(c)) { out.push(c); for (const { t } of c.bases) if (t.k === 'c') chainOf(t.c, out) } return out }
  const extendsC = (c, up) => chainOf(c).includes(up)
  const excOf = c => { for (const b of chainOf(c)) for (const { t } of b.bases) if (t.k === 'x') return t.n; return null }
  // The nearest class that has a name. Two unrelated parents offering it is an error, as in real C++.
  function nearest (c, has, name) {
    if (has(c)) return c
    let hit = null
    for (const { t } of c.bases) {
      const found = t.k === 'c' && nearest(t.c, has, name)
      if (!found || found === hit || (hit && extendsC(hit, found))) continue
      if (hit && !extendsC(found, hit)) { if (/^\w+$/.test(name)) fail(`member '${name}' found in multiple base classes of different types ('${hit.show}' and '${found.show}'). Say which one, such as ${hit.name}::${name}`, at); continue }
      hit = found
    }
    return hit
  }
  const excIsa = (n, up) => { for (; n; n = EXC_UP[n]) if (n === up) return true; return false }

  // How well a value fits a parameter: 0 is exact, null is impossible.
  function rank (e, to) {
    if (to.k === 'r') {
      const inner = to.of
      if (!inner.cv && !to.rv) return !e.lv && !(e.t.k === 'lit' || (e.t.k === 'b' && boxes)) ? null : e.t.cv && !boxes ? null : same(e.t, inner) || (e.t.k === 'lit') || (e.t.k === 'c' && inner.k === 'c' && extendsC(e.t.c, inner.c)) || (e.t.k === 'c' && inner.k === 'x' && excOf(e.t.c)) || (inner.k === 'o' && e.t.k === 'z') ? (same(e.t, inner) ? 0 : 1) : boxes && e.t.k === 'b' ? rank(e, inner) : null
      if (to.rv) return e.lv && !e.moved ? null : same(e.t, inner) ? 0 : rank(e, inner)
      const r = rank(e, plain(inner))
      return r === null ? null : r + 0.1
    }
    const f = e.t
    if (same(f, to)) return 0
    if (to.k === 'auto') return 5
    if (f.k === 'lit') return to.k === 'b' && !isVoid(to) ? 6 : 1
    if (f.k === 'init') {
      if (isObj(to) && to.k !== 'o') return to.k === 's' && to.n === 'vector' ? 2 : 3
      return e.els.length === 1 ? rank(e.els[0], to) : e.els.length ? null : 3
    }
    const [x, y] = [asB(f), asB(to)]
    if (isB(x) && isB(to)) return RANK[x.n] < 3 && to.n === 'int' ? 1 : x.n === 'float' && to.n === 'double' ? 1 : x.k !== f.k ? 2 : 3
    if (isB(x) && y.k === 'e') return null
    if (f.k === 'null') return ['p', 'f'].includes(to.k) || isSmart(to) || (to.k === 's' && to.n === 'function') ? 2 : null
    if (to.k === 'p') {
      if (f.k === 'a') return same(f.of, to.of) ? 0.5 : null
      if (f.k === 'p') return isVoid(to.of) ? 4 : f.of.k === 'c' && to.of.k === 'c' && extendsC(f.of.c, to.of.c) ? 3 : null
      if (f.k === 'b' && e.value === 0) return 5
      if (to.of.k === 'f') return rank(e, to.of)
      if (boxes && f.k === 's') return null
      return null
    }
    if (to.k === 'b' && to.n === 'bool') return f.k === 'p' ? 4 : f.k === 'c' && converter(f.c, to) ? 10 : null
    if (isStr(to)) return isC(f) || (f.k === 'a' && f.of.k === 'b' && f.of.n === 'char') ? 8 : f.k === 'c' && converter(f.c, to) ? 10 : null
    if (to.k === 'f' || (to.k === 's' && to.n === 'function')) { const sig = to.k === 'f' ? to : to.a[0]; if (['fn', 'l', 'c', 'f'].includes(f.k) || (f.k === 's' && (FUNCTORS.has(f.n) || f.n === 'function'))) return attempt(() => callable(e, sig.ps, sig.ret)) ? 9 : null; return null }
    if (to.k === 's' && f.k === 's' && to.n === f.n && (to.n === 'pair' || to.n === 'tuple') && to.a.length === f.a.length) return to.a.every((t, i) => rank({ js: '0', t: f.a[i], lv: true }, t) !== null) ? 7 : null
    if (to.k === 's' && to.n === 'shared_ptr' && isSmart(f)) return rank({ js: '0', t: P(f.a[0]) }, P(to.a[0]))
    if (isSmart(to) && f.k === 's' && f.n === to.n) return rank({ js: '0', t: P(f.a[0]) }, P(to.a[0]))
    if (to.k === 'x') return f.k === 'x' ? (excIsa(f.n, to.n) ? 2 : null) : f.k === 'c' && excOf(f.c) && excIsa(excOf(f.c), to.n) ? 2 : null
    if (to.k === 'o') return f.k === 'z' ? 1 : null
    if (to.k === 'i' && f.k === 'i') return f.c.k === to.c.k && same(f.e, to.e) && !f.rev === !to.rev ? 1 : null
    if (to.k === 'c') {
      if (f.k === 'c' && extendsC(f.c, to.c)) return 3
      if (busy.has(to.c)) return null
      busy.add(to.c)
      try { return to.c.makes.some(m => !m.explicit && m.params.length && accepts(m, [e])) || (f.k === 'c' && converter(f.c, to)) ? 10 : null } finally { busy.delete(to.c) }
    }
    if (f.k === 'c' && converter(f.c, to)) return 10
    return null
  }
  const busy = new Set()
  const attempt = f => { const [n, m, o] = [queue.length, code_.length, tables.length]; try { return f() || true } catch (e) { if (!(e instanceof CppError)) throw e; queue.length = n; code_.length = m; void o; return null } }
  const converter = (c, to) => methods(c, 'operator convert').find(m => { sign(m); return same(m.ret, to) || (isB(m.ret) && isB(to)) })
  const accepts = (m, args) => { sign(m); return args.length <= m.ps.length && m.params.slice(args.length).every(p => p.init) && args.every((a, i) => rank(a, m.ps[i]) !== null) }
  const cannot = (e, to, node) => fail(e.t.k === 'fn' ? `'${e.t.name}' is a function. To run it, add brackets: ${e.t.name}()` : isVoid(e.t) ? 'this gives nothing back, so there is no value to use' : `cannot convert '${show(e.t)}' to '${show(to)}'`, node)

  // The JavaScript for a value once it has been turned into the wanted type.
  function conv (e, to, node) {
    if (to.k === 'r') return bind(e, to, node)
    const f = e.t
    if (isB(f) && isB(to)) return num(e.js, f.n, to.n, e.value)
    if (f.k === 'init') return fromList(to, e, node)
    if (f.k === 'lit') return isVoid(to) ? cannot(e, to, node) : `$lit(${e.js},${desc(to)})`
    if (e.lv && !e.moved && f.k === 's' && f.n === 'unique_ptr') fail('a unique_ptr has one owner, so it can’t be copied. Hand it over with move', node)
    if (same(f, to)) return own(e)
    if (rank(e, to) === null) return cannot(e, to, node)
    if (f.k === 'e' && isB(to)) return num(e.js, 'int', to.n, e.value)
    if (f.k === 'null' || (to.k === 'p' && f.k === 'b')) return 'null'
    if (to.k === 'p') return f.k === 'a' ? `$E(${e.js}.a,0)` : to.of.k === 'f' ? conv(e, to.of, node) : e.js
    if (to.k === 'b' && f.k === 'p') return `(${e.js}!==null)`
    if (isStr(to) && f.k !== 'c') return e.text ? `$t(${chars(e.text)})` : f.k === 'a' ? `$tp($E(${e.js}.a,0))` : `$tp(${e.js})`
    if (to.k === 'f') return callable(e, to.ps, to.ret).js
    if (to.k === 's' && to.n === 'function') return callable(e, to.a[0].ps, to.a[0].ret).js
    if (to.k === 's' && to.n === 'pair') { const t = temp(); const at = k => conv({ js: `${t}.${k}`, t: f.a[k === 'first' ? 0 : 1], lv: e.lv }, to.a[k === 'first' ? 0 : 1], node); return `(${t}=${e.js},new $Pair(${at('first')},${at('second')},${q(to.a.map(tag))}))` }
    if (to.k === 's' && to.n === 'tuple') { const t = temp(); return `(${t}=${e.js},new $Tup([${to.a.map((x, i) => conv({ js: `${t}.v[${i}]`, t: f.a[i], lv: e.lv }, x, node))}],${q(to.a.map(tag))}))` }
    if (isSmart(to)) return own(e)
    if (f.k === 'c' && to.k !== 'c') { const m = converter(f.c, to); if (m) use(m); if (m) return conv({ js: `${e.js}.${m.js}()`, t: m.ret }, to, node) }
    if (to.k === 'c' && f.k === 'c' && extendsC(f.c, to.c)) return `((a,b)=>{for(const k of ${to.c.js}.$names)b[k]=$cp(a[k]);return b})(${e.js},new ${to.c.js}())`
    if (to.k === 'c') { const m = f.k === 'c' && converter(f.c, to); if (m) use(m); return m ? `${e.js}.${m.js}()` : construct(to, [e], node, { implicit: true }).js }
    return own(e)
  }
  const chars = a => a.every(c => c > 0) ? q(String.fromCharCode(...a)) : `[${a}]`

  // A parameter that is a reference: the object itself, or a place to read and write a plain value.
  function bind (e, to, node) {
    const { of } = to
    if (e.t.k === 'init' || e.t.k === 'lit') { const js = conv(e, plain(of), node); return isObj(of) || of.cv ? js : `$E([${js}],0)` }
    if (isObj(of)) {
      if (same(e.t, of) || (e.t.k === 'c' && of.k === 'c' && extendsC(e.t.c, of.c)) || (of.k === 'x' && rank(e, plain(of)) !== null) || of.k === 'o') {
        if (!of.cv && !to.rv) { if (!e.lv && !boxes) fail(`'${show(to)}' needs a variable it can change, not a temporary value`, node); if (e.t.cv && !boxes) fail(`this value is const, but '${show(to)}' could change it`, node) }
        if (to.rv && e.lv && !e.moved) fail(`'${show(to)}' only takes temporary values. Use move to hand this one over`, node)
        return e.js
      }
      if (!of.cv && !to.rv) return cannot(e, to, node)
      return conv(e, plain(of), node)
    }
    if (of.cv || to.rv) return conv(e, plain(of), node)
    if (!e.lv) { if (boxes) return `$E([${conv(e, of, node)}],0)`; fail(`'${show(to)}' needs a variable it can change, not a temporary value`, node) }
    if (!same(e.t, of)) fail(`'${show(to)}' can’t refer to a '${show(e.t)}'`, node)
    if (e.t.cv) fail(`this value is const, but '${show(to)}' could change it`, node)
    return e.ref()
  }

  function fromList (to, e, node) {
    const { els } = e
    if (to.k === 'a' || (to.k === 's' && to.n === 'array')) {
      const n = to.k === 'a' ? to.n : to.a[1].value
      const of = itemOf(to)
      let list = els
      if (to.k === 's' && els.length === 1 && els[0].t.k === 'init') list = els[0].els
      if (n !== null && list.length > n) fail(`too many values: there is room for ${n}, but ${list.length} are given`, node)
      const items = list.map(x => conv(x, of, x.node || node))
      const rest = n === null ? 0 : n - items.length
      if (rest > 64) return `((v,a)=>{for(let i=0;i<a.length;i++)v.a[i]=a[i];return v})($Vec.raw(${desc(of)},${n},()=>${fresh(of)}),[${items}])`
      for (let i = 0; i < rest; i++) items.push(fresh(of, node))
      return `new $Vec(${desc(of)},[${items}],true)`
    }
    if (!isObj(to)) { if (!els.length) return fresh(to); if (els.length > 1) fail(`'${show(to)}' holds one value, but ${els.length} are given`, node); if (isInt(to) && isReal(els[0].t)) fail(`'${show(els[0].t)}' can’t be narrowed to '${show(to)}' inside { }`, node); return conv(els[0], to, node) }
    return construct(to, els, node, { brace: true }).js
  }

  // ---- making objects
  function construct (to, args, node, { brace = false, zero = false, implicit = false } = {}) {
    const js = (text, t = to) => ({ js: text, t })
    if (to.k === 'open') to = guess(to, brace && to.n !== 'pair' && to.n !== 'tuple' && !to.decl ? [{ t: { k: 'init' }, els: args }] : args, node)
    if (to.k === 'c') return js(makeClass(to.c, args, node, { brace, zero, implicit }), to)
    if (args.length === 1 && args[0].t.k === 'lit') return js(conv(args[0], to, node), to)
    if (!isObj(to)) {
      if (!args.length) return js(fresh(to), to)
      if (args.length > 1) fail(`'${show(to)}' takes one value, not ${args.length}`, node)
      if (isSmart(to) && args[0].t.k === 'p') return js(conv(args[0], P(to.a[0]), node), to)
      return cast(to, args[0], node)
    }
    if (!args.length) return js(fresh(to, node), to)
    const inside_ = brace && args.length === 1 && args[0].t.k === 'init' && to.k === 's' && ['vector', 'deque', 'list', 'set', 'multiset', 'unordered_set'].includes(to.n) && rank(args[0], itemOf(to)) !== null
    if (args.length === 1 && !inside_ && (same(args[0].t, to) || args[0].t.k === 'init')) return args[0].t.k === 'init' ? construct(to, args[0].els, node, { brace: true }) : js(own(args[0]), to)
    const [a, b, c] = args
    const its = a.t.k === 'i' || a.t.k === 'p'
    const item = itemOf(to)
    const two = args.length > 1 && args.length < 4 && its && !a.text && same(decay(a.t), decay(b.t)) && !(brace && item && args.every(x => rank(x, item) !== null))
    const items = () => `$itemsOf(${a.js},${b.js})`
    if (to.k === 'z') return js(`new $SS(${conv(a, STR, node)})`, to)
    if (to.k === 'x') return js(`new $Exc(${q(to.n)},String(${conv(a, STR, node)}))`, to)
    if (to.k === 'rng') return js(`new $Twister(${conv(a, ULL, node)})`, to)
    const no = () => fail(`no matching constructor for '${show(to)}' from (${args.map(x => show(x.t)).join(', ')})`, node)
    if (to.k !== 's') return no()
    switch (to.n) {
      case 'string':
        if (brace && args.every(x => isB(x.t))) return js(`$t([${args.map(x => conv(x, CHAR, node))}])`, to)
        if (args.length === 1) return rank(a, to) === null ? no() : js(conv(a, to, node), to)
        if (two && !(isC(a.t) && a.text)) return js(`$tr(${a.js},${b.js})`, to)
        if (isB(asB(a.t))) return isB(b.t) ? js(`$tn(${conv(a, ULL, node)},${conv(b, CHAR, node)})`, to) : no()
        if (isC(a.t)) return js(`${conv(a, to, node)}.substr(0,${conv(b, ULL, node)})`, to)
        return js(`${a.js}.substr(${args.slice(1).map(x => conv(x, ULL, node))})`, to)
      case 'vector': case 'deque': case 'list': case 'stack': case 'queue': case 'array': {
        if (brace && !two) {
          if (to.n === 'array') return js(fromList(to, { t: { k: 'init' }, els: args }, node), to)
          if (args.every(x => rank(x, item) !== null)) return js(build(to, `[${args.map(x => conv(x, item, x.node || node))}]`), to)
        }
        if (two) return js(build(to, items()), to)
        if (to.n === 'stack' || to.n === 'queue') return a.t.k === 's' && ['vector', 'deque', 'list'].includes(a.t.n) ? js(build(to, `[...${a.js}.$copy().a]`), to) : no()
        const n = isB(asB(a.t)) && args.length < 3 ? conv(a, ULL, node) : no()
        const v = b ? borrow(b, item, node) : ''
        const made = `$Vec.of(${desc(item)},${n}${b ? ',' + v : isObj(item) || item.k !== 'b' ? '' : ''})`
        return js(to.n === 'vector' ? made : build(to, `${made}.a`), to)
      }
      case 'pair': return args.length === 2 ? js(`new $Pair(${conv(a, to.a[0], node)},${conv(b, to.a[1], node)},${q(to.a.map(tag))})`, to) : a.t.k === 's' && a.t.n === 'pair' ? js(conv(a, to, node), to) : no()
      case 'tuple': return args.length === to.a.length ? js(`new $Tup([${args.map((x, i) => conv(x, to.a[i], node))}],${q(to.a.map(tag))})`, to) : no()
      case 'bitset': return js(isStr(a.t) || isC(a.t) ? `$Bits.text(${to.a[0].value},${conv(a, STR, node)})` : `$Bits.make(${to.a[0].value},${conv(a, ULL, node)})`, to)
      case 'priority_queue': {
        const order = x => orderOf(to.a[2], to.a[0], x)
        if (two) return js(`$Heap.of(${desc(item)},${order(c)},${items()})`, to)
        if (a.t.k === 's' && a.t.n === 'vector' && !brace) return js(`$Heap.of(${desc(item)},${order()},${own(a)}.a)`, to)
        return js(`$Heap.of(${desc(item)},${order(a)}${b ? `,${own(b)}.a` : ''})`, to)
      }
    }
    // Sets and maps.
    if (two && (!brace || a.t.k === 'i')) return js(build(to, items()), to)
    if (brace) return js(build(to, `[${args.map(x => conv(x, item, x.node || node))}]`), to)
    if (args.length === 1 && ['set', 'multiset', 'map', 'multimap'].includes(to.n)) return js(`${fresh(to)}.$with(${orderOf(null, to.a[0], a)})`, to)
    if (isInt(a.t)) return js(b ? `${fresh({ ...to, a: to.a.map((x, i) => i === to.a.length - 1 ? S('hash', to.a[0]) : x) })}.$hash(${callable(b, [to.a[0]], ULL).js})` : fresh(to), to)
    return no()
  }
  // A value that is only looked at, so it doesn't need a copy.
  const borrow = (e, to, node) => isObj(to) && same(e.t, to) ? e.js : conv(e, to, node)

  function makeClass (c, args, node, { brace, zero, implicit }) {
    if (!c.done) fail(`'${c.show}' is not complete yet, so no object of it can be made here`, node)
    const pure = pureOf(c)
    if (pure && node !== undefined && !c.making) fail(`'${c.show}' is abstract: '${pure.name}' has no body yet, so no object of it can be made`, node)
    if (args.length === 1 && args[0].t.k === 'c' && args[0].t.c === c && !(args[0].moved && c.makes.some(m => m.params.length === 1 && sign(m).ps[0].rv))) return own(args[0])
    if (args.length === 1 && args[0].t.k === 'lit') return conv(args[0], { k: 'c', c }, node)
    if (args.length === 1 && args[0].t.k === 'c' && converter(args[0].t.c, { k: 'c', c })) return conv(args[0], { k: 'c', c }, node)
    if (!c.makes.length || c.onlyCopies) {
      if (!args.length) return `new ${c.js}().$c0(${zero || brace})`
      const fields = allFields(c).filter(f => !f.static)
      if (!brace && !(args.length <= fields.length && node?.type === 'Construct')) fail(`no matching constructor for '${c.show}' from (${args.map(x => show(x.t)).join(', ')})`, node)
      if (args.length > fields.length) fail(`too many values for '${c.show}': it has ${fields.length} ${fields.length === 1 ? 'field' : 'fields'}`, node)
      return `$agg(new ${c.js}().$c0(true),[${args.map((x, i) => conv(x, fields[i].t, x.node || node))}])`
    }
    const m = choose(c.makes.filter(m => !(implicit && m.explicit)), args, node, `'${c.show}'`, true)
    use(m)
    if (m.access !== 'public' && !inside(c)) fail(`the constructor of '${c.show}' is private`, node)
    return `new ${c.js}().${m.js}(${pass(m, args, node)})`
  }
  function pureOf (c) {
    const open = new Map()
    const chain = chainOf(c).reverse()
    for (const b of chain) for (const list of b.methods.values()) for (const m of list) if (m.virtual) { sign(m); const k = m.name + m.ps.map(key); if (m.pure) open.set(k, m); else open.delete(k) }
    return [...open.values()][0]
  }

  // ---- functions
  const methods = (c, name) => { const k = nearest(c, b => b.methods.has(name), name); return k ? [...k.methods.get(name)] : [] }
  // void Box<U>::put(U x), when the class calls it T.
  const renamed = m => { for (const [a, b] of m.cls?.decl.renames || []) if (!m.cls.env.types.has(a)) m.cls.env.types.set(a, m.cls.env.types.get(b)) }
  function sign (m) {
    if (m.ps) return m
    renamed(m)
    return within({ env: m.env, cls: m.cls, scopes: [], prelude: m.prelude }, () => {
      m.ps = m.params.map(p => { const t = type(p.typ); if (t.k === 'a') return P(t.of); if (isVoid(t)) fail('a parameter can’t be void', p); return hasAuto(t) ? fail("'auto' parameters only work in lambdas here", p) : t.k === 'f' ? t : t })
      m.ret = m.returns ? type(m.returns) : VOID
      if (m.ret.k === 'auto') m.ret = null
      if (m.virtual === undefined) return m
      let twin = false
      for (const b of chainOf(m.cls).slice(1)) for (const o of b.methods.get(m.name) || []) if ((sign(o), o.virtual) && o.ps.map(key).join() === m.ps.map(key).join() && !o.cv === !m.cv) { m.virtual = true; if (m.name === '~') continue; if (!twin) { twin = true; m.js = o.js } else if (o.js !== m.js) (m.cls.twins ||= new Map()).set(o.js, m.js) }
      if (m.name === '~') m.js = '$d'
      if (m.override && !m.virtual) fail(`'${m.name}' is marked override, but no parent class has a matching virtual function`, m.node)
      return m
    })
  }
  const returnOf = (m, node) => {
    sign(m)
    if (m.ret) return m.ret
    if (m.busy) fail(`'${m.name}' has an auto return type, so it can’t be used before its first return`, node)
    run(m)
    return m.ret
  }
  function deduce (tparams, params, args, env, targs = []) {
    const found = new Map()
    const types = new Map(tparams.map(p => [p.name, { t: { k: 't', n: p.name } }]))
    targs.forEach((a, i) => { if (tparams[i]) { found.set(tparams[i].name, a); types.set(tparams[i].name, a.k ? { t: a } : { constant: a.value }) } })
    const match = (p, t) => {
      if (p.k === 't') { const d = plain(t); const old = found.get(p.n); if (old) return same(old, d) || { bad: [p.n, old, d] }; found.set(p.n, d); return true }
      if (p.k === 'r') return match(p.of, t)
      if (p.k === 'p') return t.k === 'a' || t.k === 'p' ? match(p.of, t.of) : true
      if (p.k === 'a') return t.k === 'a' ? match(p.of, t.of) : true
      if (p.k === 's' && t.k === 's' && p.n === t.n) { for (let i = 0; i < p.a.length; i++) if (p.a[i].k && t.a[i]) { const r = match(p.a[i], t.a[i]); if (r !== true) return r } return true }
      if (p.k === 'pc') { if (t.k !== 'c' || t.c.decl !== p.decl) return false; for (let i = 0; i < p.a.length; i++) if (p.a[i].k) { const r = match(p.a[i], t.c.args[i]); if (r !== true) return r } return true }
      return true
    }
    return within({ env: { types, up: env, pattern: true }, scopes: [] }, () => {
      for (let i = 0; i < Math.min(params.length, args.length); i++) {
        const e = args[i]
        const p = pattern(params[i].typ)
        if (e.t.k === 'lit' || e.t.k === 'null' || (e.t.k === 'init' && p.k !== 's')) continue
        const byValue = p.k !== 'r'
        const t = e.t.k === 'fn' ? fnType(e) : e.t.k === 'init' ? S(p.n, decay(e.els[0]?.t || INT)) : byValue ? decay(e.t) : e.t
        const r = match(p, t)
        if (r !== true) return r && r.bad ? Object.assign([], { bad: r.bad }) : null
      }
      const out = []
      for (const p of tparams) {
        let t = found.get(p.name)
        if (!t && p.def) t = p.def.value ? { value: number(p.def) } : type(p.def)
        if (!t) t = boxes ? INT : null
        if (!t) return null
        out.push(t)
      }
      return out
    })
  }
  // A parameter's type while its template names are still open.
  function pattern (ast) {
    if (ast.ref) return { k: 'r', of: pattern(ast.ref) }
    if (ast.ptr) return P(pattern(ast.ptr))
    if (ast.arr) return { k: 'a', of: pattern(ast.arr) }
    if (ast.a && !ast.of) { const hit = !ast.std && findType(ast.n); if (hit?.decl?.tparams) return { k: 'pc', decl: hit.decl, a: ast.a.map(x => x.value ? {} : pattern(x)) }; if (!hit && ast.n !== 'function') return S(ast.n, ...ast.a.map(x => x.value ? {} : pattern(x))) }
    if (ast.a || ast.of || ast.fn) return { k: 'any' }
    return type(ast)
  }

  function choose (list, args, node, name, making) {
    let best = null
    let bad = null
    for (let m of list) {
      const min = m.params.filter(p => !p.init).length
      if (args.length < min || args.length > m.params.length) continue
      if (m.tparams) {
        const got = deduce(m.tparams, m.params, args, m.env, m.targs)
        if (!got || got.bad) { bad = got?.bad || bad; continue }
        m = instantiate(m, got)
      }
      sign(m)
      let sum = m.generic ? 0.01 : 0
      if (m.cv) sum += 0.001
      for (let i = 0; i < args.length && sum !== null; i++) { const r = rank(args[i], m.ps[i]); sum = r === null ? null : sum + r }
      if (sum !== null && (!best || sum < best.sum)) best = { m, sum }
    }
    if (best) { if (best.m.deleted) fail(`${name} was deleted, so it can’t be used`, node); return best.m }
    if (bad) fail(`no matching function for call to ${name}: '${bad[0]}' would have to be both '${show(bad[1])}' and '${show(bad[2])}'`, node)
    if (list.length === 1 && !list[0].tparams) {
      const m = sign(list[0])
      const min = m.params.filter(p => !p.init).length
      if (args.length < min || args.length > m.ps.length) fail(`${name} takes ${min === m.ps.length ? min : `${min} to ${m.ps.length}`} ${m.ps.length === 1 ? 'value' : 'values'}, but ${args.length} ${args.length === 1 ? 'is' : 'are'} given`, node)
      args.forEach((a, i) => { if (rank(a, m.ps[i]) === null) conv(a, m.ps[i], a.node || node) })
    }
    return fail(`no matching ${making ? 'constructor' : 'function'} for ${name} with (${args.map(a => show(a.t)).join(', ')})`, node)
  }
  function instantiate (m, targs) {
    const k = targs.map(t => t.k ? key(t) : t.value).join()
    m.made ||= new Map()
    if (m.made.has(k)) return m.made.get(k)
    const env = { types: new Map(m.tparams.map((p, i) => [p.name, targs[i].k ? { t: targs[i] } : { constant: targs[i].value }])), up: m.env }
    const f = { ...m, tparams: null, generic: true, made: null, env, ps: null, ret: undefined, used: false, js: `${m.js}_${++unique}`, inTemplate: true }
    m.made.set(k, f)
    return f
  }
  function use (m) { if (!m.used) { m.used = true; queue.push(m) } }
  const pass = (m, args, node) => m.ps.map((p, i) => i < args.length ? conv(args[i], p, args[i].node || node) : within({ env: m.env, scopes: [], cls: m.cls }, () => conv(ex(m.params[i].init), p, node))).join()

  // A call's result: a value, an object, or a place that can be written to.
  function result (js, t) {
    if (t.k !== 'r') return { js, t }
    if (isObj(t.of)) return { js, t: t.of, lv: !t.rv }
    if (t.of.cv || t.rv) return { js, t: t.of }
    return place(() => js, t.of)
  }
  const place = (ref, t) => isObj(t) ? { js: `$g(${ref()})`, t, lv: true, ref } : { js: `$g(${ref()})`, t, lv: true, ref, set: x => `$p(${ref()},${x})` }

  function fnType (e) { const list = e.t.list; if (list.length !== 1 || list[0].tparams) fail(`'${e.t.name}' has several versions, so it’s not clear which one is meant`, e.node); const m = sign(list[0]); return { k: 'f', ret: returnOf(m), ps: m.ps } }

  // Turns anything that can be called into a JavaScript function taking the given types.
  function callable (e, ps, want) {
    const names = ps.map((_, i) => 'abcd'[i])
    const args = ps.map((t, i) => t.k === 'r' && (isObj(t.of) || t.of.cv || t.rv) ? { js: names[i], t: t.of, lv: !t.rv } : t.k === 'r' ? { js: `$g(${names[i]})`, t: t.of, lv: true, ref: () => names[i], set: x => `$p(${names[i]},${x})` } : { js: names[i], t, lv: true, ref: () => `$E([${names[i]}],0)`, set: x => `${names[i]}=${x}` })
    const adapt = (head, params, ret) => {
      const list = params.map((p, i) => conv(args[i], p))
      const simple = list.every((x, i) => x === names[i]) && (!want || isVoid(want) || same(ret, want))
      const out = (js) => !want || isVoid(want) || same(ret, want) ? js : want.k === 'r' ? js : conv(result(js, ret), want, e.node)
      return { js: simple ? head : `((${names})=>${out(`${head}(${list})`)})`, ret }
    }
    const t = e.t
    if (t.k === 'l') {
      const v = variant(t.l, args, e.node)
      return adapt(t.l.generic ? `${e.js}.v${v.k}` : e.js, v.ps, v.ret)
    }
    if (t.k === 'fn') { const m = choose(t.list, args, e.node, `'${t.name}'`); use(m); if (m.cls && !m.static) return adapt(`((...a)=>${t.on || 'this'}.${m.js}(...a))`, m.ps, returnOf(m, e.node)); return adapt(m.js, m.ps, returnOf(m, e.node)) }
    if (t.k === 'f' || (t.k === 's' && t.n === 'function') || (t.k === 'p' && t.of.k === 'f')) { const f = t.k === 'f' ? t : t.k === 'p' ? t.of : t.a[0]; if (f.ps.length !== ps.length) fail('this function takes a different number of values', e.node); return adapt(e.js, f.ps, f.ret) }
    if (t.k === 'c') { const m = choose(methods(t.c, 'operator()'), args, e.node, `'${t.c.show}'`); use(m); const r = adapt(`$f.${m.js}`, m.ps, returnOf(m)); return { js: `($f=>(${names})=>${r.js === `$f.${m.js}` ? `$f.${m.js}(${names})` : `${r.js}(${names})`})(${e.js})`, ret: r.ret } }
    if (t.k === 's' && FUNCTORS.has(t.n)) return { js: functor(t.n, t.a[0] || plain(ps[0].k === 'r' ? ps[0].of : ps[0])), ret: t.n === 'plus' ? ps[0] : BOOL }
    if (t.k === 'std') { const r = BUILT[t.name](args, e.node); return { js: `((${names})=>${want && !isVoid(want) ? conv(r, want) : r.js})`, ret: r.t } }
    return fail(`'${show(t)}' can’t be called like a function`, e.node)
  }

  // ---- comparing objects
  const hooked = new Set()
  function needCompare (t, op, node) {
    if (t.k === 'a' || t.k === 'l') fail(`'${show(t)}' can’t be compared`, node)
    if (t.k === 's' && isObj(t)) { for (const x of t.a) if (x.k && !(x.k === 's' && FUNCTORS.has(x.n)) && !(t.n === 'priority_queue')) needCompare(x, op, node); return }
    if (t.k !== 'c' || hooked.has(t.c.id + op)) return
    hooked.add(t.c.id + op)
    const e = { js: 'this', t: { ...t, cv: true }, lv: true }
    const o = { js: 'o', t: { ...t, cv: true }, lv: true }
    const hit = overload(`operator${op === '<' ? '<' : '=='}`, [e, o], node)
    if (!hit) { hooked.delete(t.c.id + op); fail(`invalid operands to binary expression ('const ${t.c.show}' and 'const ${t.c.show}'): '${t.c.show}' has no operator${op === '<' ? '<' : '=='}`, node) }
    code_.push(`${t.c.js}.prototype.${op === '<' ? '$lt' : '$eq'}=function(o){return ${hit.js}};`)
  }
  function overload (name, args, node, soft = true) {
    const [a] = args
    const mine = a.t.k === 'c' ? methods(a.t.c, name) : []
    const free = functions.get(name) || []
    const fits = (list, args) => { let best = null; for (let m of list) { if (m.params.length !== args.length) continue; if (m.tparams) { const got = deduce(m.tparams, m.params, args, m.env); if (!got || got.bad) continue; m = instantiate(m, got) } sign(m); let sum = 0; for (let i = 0; i < args.length && sum !== null; i++) { const r = rank(args[i], m.ps[i]); sum = r === null ? null : sum + r } if (sum !== null && (!best || sum < best.sum)) best = { m, sum } } return best }
    const x = fits(mine.filter(m => m.cv || !a.t.cv), args.slice(1))
    const y = fits(free, args)
    if (!x && !y) return soft ? null : fail(`no matching ${name}`, node)
    const m = x && (!y || x.sum <= y.sum) ? x.m : y.m
    use(m)
    const r = returnOf(m, node)
    return result(m === x?.m ? `${a.js}.${m.js}(${pass(m, args.slice(1), node)})` : `${m.js}(${pass(m, args, node)})`, r)
  }

  // ---- names
  const why = n => { const s = source.slice(n.start, n.end); return s.length <= 30 && !s.includes('\n') ? q(s) : 'null' }
  const why2 = s => s === 'null' ? '' : ',' + s
  const undeclared = (name, node) => {
    const near = [...cx.scopes.flatMap(s => [...s.keys()]), ...globals.keys(), ...functions.keys(), 'cout', 'endl', 'swap', 'sort', 'reverse', 'to_string', 'abs', 'min', 'max', 'push_back'].find(k => k && k !== name && name.length > 2 && close(name, k))
    return fail(`use of undeclared identifier '${name}'${near ? `; did you mean '${near}'?` : ''}`, node)
  }
  const point = (list, i) => { const p = (pointers[list] ||= []); if (!p.includes(i)) p.push(i) }
  const push = f => within({ scopes: [...cx.scopes, new Map()], env: { types: new Map(), values: new Map(), up: cx.env } }, f)

  function declare (name, t, node, extra) {
    const scope = cx.scopes.at(-1)
    if (name && scope?.has(name)) fail(`redefinition of '${name}'`, node)
    const v = { id: ++unique, name, t, fn: cx.fn, node, ...extra }
    v.js ||= `${name}$${v.id}`
    if (name) scope.set(name, v)
    return v
  }
  // The place in the code where a variable gets a handle for pointers, if anything needs one.
  const handle = v => isObj(v.t.k === 'r' ? v.t.of : v.t) || v.t.k === 'r' ? '' : hole('P', v.id, () => v.pointed ? `const ${v.js}$p=$vr(()=>${v.js},$v=>{${v.js}=$v},${q(tag(v.t))});` : '')

  function useVar (v, node) {
    let { js } = v
    let t = v.t
    if (!v.global && v.fn !== cx.fn) {
      for (let f = cx.fn; f && f !== v.fn; f = f.up) {
        const { l } = f
        if (!l) return undeclared(v.name, node)
        const named = l.node.captures.find(c => c.name?.name === v.name && !c.init)
        const how = named ? (named.ref ? '&' : '=') : l.node.all
        if (!how) fail(`variable '${v.name}' cannot be implicitly captured in a lambda with no capture-default specified. Write [&] or [${v.name}]`, node)
        if (how === '=') {
          let c = l.caps.get(v)
          if (!c) l.caps.set(v, c = { js: `${v.name}$${++unique}`, v })
          js = c.js
          if (t.k === 'r') t = t.of
          if (!l.node.mutable) t = constant(t)
          return local({ ...v, js, copied: true, t, ref: null, part: null, set: null }, t, node)
        }
      }
    }
    return local(v, t, node)
  }
  function local (v, t, node) {
    const { js } = v
    if (t.k === 'r') {
      if (isObj(t.of)) return { js, t: t.of, lv: true, v }
      if (t.of.cv || v.asValue) return { js, t: t.of, lv: true, v, ref: () => `$E([${js}],0)`, value: v.value }
      return { ...place(() => js, t.of), v }
    }
    const e = { js: v.blank ? `$def(${js},${q(v.name)})` : js, t, lv: true, v, value: v.value, node }
    if (isObj(t)) { if (v.part) e.ref = () => v.part; return e }
    e.set = x => `${js}=${x}`
    e.ref = () => { if (v.part) return v.part; if (v.copied) return `$vr(()=>${js},$v=>{${js}=$v})`; v.pointed = true; return `${js}$p` }
    return e
  }

  const allFields = (c, seen = new Set()) => { if (seen.has(c)) return []; seen.add(c); return [...c.bases.flatMap(({ t }) => t.k === 'c' ? allFields(t.c, seen) : []), ...c.fields.values()] }
  const fieldOf = (c, name) => nearest(c, b => b.fields.has(name), name)?.fields.get(name) || null
  function inside (c) {
    for (let k = cx.cls; k; k = k.outer) if (k === c || extendsC(k, c)) return true
    return c.friends.has(cx.fn.name) || (cx.cls && c.friends.has(cx.cls.name))
  }
  const allowed = (m, name, node) => {
    if (m.access === 'public' || boxes) return
    for (let k = cx.cls; k; k = k.outer) if (k === m.cls || (m.access === 'protected' && extendsC(k, m.cls))) return
    if (!m.cls.friends.has(cx.fn.name) && !m.cls.friends.has(cx.cls?.name)) fail(`'${name}' is a ${m.access} member of '${m.cls.show}'`, node)
  }
  function field (o, f, cv, keyed) {
    const t0 = f.t.k === 'r' ? f.t.of : f.t
    const t = (cv && !f.mutable && f.t.k !== 'r') ? constant(t0) : t0
    if (f.static) return { js: f.js, t, lv: true, set: x => `${f.js}=${x}`, ref: () => `$vr(()=>${f.js},$v=>{${f.js}=$v})`, value: f.value }
    const js = `${o}.${f.js}`
    if (f.t.k === 'r' && !isObj(t) && !t.cv) return place(() => js, t)
    return { js: f.blank ? `$def(${js},${q(f.name)})` : js, t, lv: true, set: x => `${js}=${x}`, ref: () => `$E(${o},${q(f.js)})` }
  }
  // Inside a method, `this` can be left out.
  function capturesThis (node) {
    for (let f = cx.fn; f; f = f.up) if (f.l && !f.l.node.all && !f.l.node.captures.some(c => c.self)) fail("'this' cannot be implicitly captured in this context. Write [this] or [&]", node)
  }
  function member (name, node) {
    for (let k = cx.cls; k; k = k.outer) {
      const f = fieldOf(k, name)
      if (f) {
        if (!f.static) { if (k !== cx.cls || cx.fn.static) fail(`invalid use of member '${name}' in ${k !== cx.cls ? 'a nested class' : 'a static member function'}`, node); capturesThis(node) }
        return field('this', f, cx.fn.cv)
      }
      const list = methods(k, name)
      if (list.length) { if (!list.every(m => m.static)) { if (k !== cx.cls || cx.fn.static) fail(`call to non-static member function '${name}' without an object argument`, node); capturesThis(node) } return { js: '', t: { k: 'fn', name, list, on: 'this' }, node, implicit: true } }
      const e = k.env.values.get(name)
      if (e) return e
      if (name === 'what' && k === cx.cls && excOf(k) && !cx.fn.static) { capturesThis(node); return { js: '(()=>this.$what())', t: { k: 'f', ret: CSTR, ps: [] } } }
    }
    return null
  }
  function constantOf (name) {
    for (let e = cx.env; e; e = e.up) {
      const t = e.types.get(name)
      if (t?.constant !== undefined) return { js: lit(t.constant), t: typeof t.constant === 'boolean' ? BOOL : INT, value: t.constant }
      if (e.values?.has(name)) return e.values.get(name)
    }
    return null
  }
  const early = (at, node) => !boxes && !cx.prelude && source === code && at > node.start && !cx.fn.inTemplate

  function identifier (n) {
    const { name } = n
    if (!n.std) {
      for (let i = cx.scopes.length - 1; i >= 0; i--) {
        const v = cx.scopes[i].get(name)
        if (v) { if (!v.t) fail(`variable '${name}' declared with deduced type 'auto' cannot appear in its own initializer. Use function<...> instead`, n); return useVar(v, n) }
      }
      const m = member(name, n) || constantOf(name)
      if (m) return m
      const g = globals.get(name)
      if (g && !(early(g.node.start, n))) { if (!g.t) fail(`variable '${name}' cannot appear in its own initializer`, n); return { ...useVar(g, n) } }
      const list = functions.get(name)
      if (list) { if (early(Math.min(...list.map(m => m.at)), n)) undeclared(name, n); return { js: '', t: { k: 'fn', name, list }, node: n } }
    }
    const c = CONSTANTS[name]
    if (c) return { js: lit(c[1]), t: B(c[0]), value: c[1] }
    if (name === 'cout' || name === 'cerr' || name === 'clog') { needStd(name, n.std, n); return { js: name === 'cout' ? '$cout' : '$cerr', t: { k: 'o' }, lv: true } }
    if (name === 'cin') { needStd(name, n.std, n); return { js: '$cin', t: { k: 'z' }, lv: true } }
    if (name === 'nullopt' && findType('nullopt_t')) return construct(type({ n: 'nullopt_t' }), [], n)
    if (name === 'ws') return { js: '$ws', t: { k: 'man' } }
    if (name === 'EOF') return { js: '(-1)', t: INT, value: -1 }
    if (MANIP.has(name)) { needStd(name, n.std, n); return { js: `$m.${name}`, t: { k: 'man' } } }
    if ((boxes || friendly) && HELPERS.has(name)) return { js: name, t: { k: 'helper' } }
    if (BUILT[name]) { if (!BARE.has(name)) needStd(name, n.std, n); return { js: name, t: { k: 'std', name } } }
    if (['variant', 'async', 'thread', 'mutex', 'regex', 'format', 'filesystem', 'chrono', 'ranges', 'any', 'execution'].includes(name)) fail(`DOSA doesn’t have ${name} yet`, n)
    return undeclared(name, n)
  }
  const MANIP = new Set('endl flush fixed scientific defaultfloat boolalpha noboolalpha left right showpos hex oct dec'.split(' '))

  // ---- expressions. Each gives { js, t }, and lv, set and ref when it is a place that can change.
  function ex (n) {
    const f = EX[n.type]
    if (!f) fail('expected an expression', n)
    const kept = at
    at = n
    const e = f(n)
    at = kept
    e.node ||= n
    return e
  }
  const to = (n, t) => conv(ex(n), t, n)
  const list = nodes => nodes.map(ex)
  const pure = js => !/\+\+|--|[^=!<>]=[^=>]|\bnew\b|\[[^\]]*,/.test(js) && !/[\w$\])]\(/.test(js.replace(/(Math\.imul|\$(ix|def|sadd|ssub|uadd|usub|mod|div|g|E))\(/g, ' ('))
  const bad = (op, a, b, node) => fail(`invalid operands to binary expression ('${show(a.t)}' and '${show(b.t)}')`, node)

  function toBool (e, node) {
    const { t } = e
    if (t.k === 'b' && t.n === 'bool') return e.js
    if (t.k === 'z') return `$ok(${e.js})`
    if (t.k === 'null') return 'false'
    if (isSmart(t) || t.k === 'f' || (t.k === 's' && t.n === 'function')) return `(${e.js}!==null)`
    if (t.k === 'p' || isB(asB(t)) || t.k === 'c' || t.k === 'lit') return conv(e, BOOL, node)
    return fail(isVoid(t) ? 'this gives nothing back, so it can’t be a yes-or-no question' : `value of type '${show(t)}' is not contextually convertible to 'bool'`, node)
  }
  const truth = n => toBool(ex(n), n)

  const pointee = t => t.k === 'p' ? t.of : isSmart(t) ? t.a[0] : null
  const itemsOf = t => t.k === 'i' ? t.e : t.k === 'p' ? t.of : null
  const steady = t => t.k === 'i' && t.c.k === 's' && !SEQS.has(t.c.n)

  // One operator between two values.
  function oper (op, a, b, node) {
    const [x, y] = [asB(a.t), asB(b.t)]
    if (isB(x) && isB(y)) return arith(op, a, b, node)
    if (a.t.k === 'lit' || b.t.k === 'lit') fail('a list can’t be used like this in a box', node)
    if (a.t.k === 'c' || b.t.k === 'c' || (['x', 'e'].includes(a.t.k))) {
      const hit = overload('operator' + op, [a, b], node)
      if (hit) return hit
      if (op === '!=') { const eq = overload('operator==', [a, b], node); if (eq) return { js: `(!${eq.js})`, t: BOOL } }
      for (const [e, o, first] of [[a, b, true], [b, a, false]]) {
        if (e.t.k !== 'c') continue
        for (const m of methods(e.t.c, 'operator convert')) { sign(m); if (isB(m.ret) && !m.explicit) { const v = { js: conv(e, m.ret, node), t: m.ret }; return first ? oper(op, v, o, node) : oper(op, o, v, node) } }
      }
    }
    const eq = op === '==' || op === '!='
    const cmp = eq || ['<', '>', '<=', '>='].includes(op)
    const not = js => op === '!=' ? `(!${js})` : js
    if (isStr(a.t) || isStr(b.t)) {
      const s = e => isStr(e.t) || isC(e.t) || (e.t.k === 'a' && e.t.of.n === 'char')
      if (cmp && s(a) && s(b)) { const [l, r] = [borrow(a, STR, node), borrow(b, STR, node)]; return { js: eq ? not(`$eq(${l},${r})`) : `($cmp(${l},${r})${op}0)`, t: BOOL } }
      if (op === '+') {
        const char = e => e.t.k === 'b' && e.t.n === 'char'
        if (char(b)) return { js: a.lv && !a.moved ? `$cat(${a.js},$tc(${b.js}))` : `${a.js}.addC(${b.js})`, t: STR }
        if (char(a)) return { js: `$cat($tc(${a.js}),${b.js})`, t: STR }
        if (s(a) && s(b)) return { js: isStr(a.t) && (!a.lv || a.moved) ? `${a.js}.add(${borrow(b, STR, node)})` : `$cat(${borrow(a, STR, node)},${borrow(b, STR, node)})`, t: STR }
        if (isB(y) || isB(x)) fail(`invalid operands to binary expression ('${show(a.t)}' and '${show(b.t)}'). Turn the number into text with to_string`, node)
      }
      return bad(op, a, b, node)
    }
    const da = decay(a.t)
    const db = decay(b.t)
    const nul = t => t.k === 'null'
    const ptr = t => t.k === 'p' || t.k === 'f' || isSmart(t) || (t.k === 's' && t.n === 'function')
    const pj = e => e.t.k === 'a' ? `$E(${e.js}.a,0)` : e.js
    if (eq && ((nul(da) && ptr(db)) || (ptr(da) && nul(db)))) return { js: not(`(${nul(da) ? b.js : a.js}===null)`), t: BOOL }
    if (eq && da.k === 'p' && db.k === 'p') { if (!same(da, db) && !isVoid(da.of) && !isVoid(db.of) && !(da.of.k === 'c' && db.of.k === 'c')) fail(`comparison of distinct pointer types ('${show(a.t)}' and '${show(b.t)}')`, node); return { js: not(`$same(${pj(a)},${pj(b)})`), t: BOOL } }
    if (eq && isSmart(da) && isSmart(db)) return { js: not(`$same(${a.js},${b.js})`), t: BOOL }
    if (da.k === 'p' && db.k === 'p') return cmp ? { js: op === '<' ? `$plt(${pj(a)},${pj(b)})` : op === '>' ? `$plt(${pj(b)},${pj(a)})` : op === '<=' ? `(!$plt(${pj(b)},${pj(a)}))` : `(!$plt(${pj(a)},${pj(b)}))`, t: BOOL } : op === '-' ? { js: `$gap(${pj(a)},${pj(b)})`, t: LL } : bad(op, a, b, node)
    if (da.k === 'i' && db.k === 'i') {
      if (key(da.c) !== key(db.c)) return bad(op, a, b, node)
      if (eq) return { js: not(`$same(${a.js},${b.js})`), t: BOOL }
      if (steady(da)) return bad(op, a, b, node)
      return cmp ? { js: `($gap(${a.js},${b.js})${op}0)`, t: BOOL } : op === '-' ? { js: `$gap(${a.js},${b.js})`, t: LL } : bad(op, a, b, node)
    }
    if ((op === '+' || op === '-') && ['p', 'i'].includes(da.k) && isInt(y)) {
      if (steady(da)) fail(`invalid operands to binary expression ('${show(a.t)}' and '${show(b.t)}'). This iterator only moves one step at a time. Use next()`, node)
      const k = conv(b, LL, node)
      return { js: `$step(${pj(a)},${op === '-' ? `-(${k})` : k})`, t: da }
    }
    if (op === '+' && ['p', 'i'].includes(db.k) && isInt(x)) return oper(op, b, a, node)
    if (a.t.k === 'e' && same(a.t, b.t) && cmp) return { js: `(${a.js}${op === '==' ? '===' : op === '!=' ? '!==' : op}${b.js})`, t: BOOL }
    if (cmp && isObj(a.t) && same(a.t, b.t) && ['s'].includes(a.t.k)) {
      if (!eq && a.t.n.startsWith('unordered')) return bad(op, a, b, node)
      needCompare(a.t, eq ? '==' : '<', node)
      return { js: eq ? not(`$eq(${a.js},${b.js})`) : `($cmp(${a.js},${b.js})${op}0)`, t: BOOL }
    }
    if (a.t.k === 's' && a.t.n === 'bitset') { if ('&|^'.includes(op)) return { js: `${a.js}.op(${q(op)},${b.js})`, t: plain(a.t) }; if (op === '<<' || op === '>>') return { js: `${a.js}.${op === '<<' ? 'shl' : 'shr'}(${conv(b, INT, node)})`, t: plain(a.t) } }
    return bad(op, a, b, node)
  }

  const printKind = (e, node) => {
    const { t } = e
    if (t.k === 'b' && !isVoid(t)) return t.n === 'uchar' ? 'char' : ['char', 'bool', 'double', 'float', 'll'].includes(t.n) ? t.n : 'int'
    if (t.k === 'e' && !t.e.strict) return 'int'
    if (isStr(t)) return 'text'
    if (isC(t) || (t.k === 'a' && t.of.n === 'char')) return 'cstr'
    if (t.k === 'p' || t.k === 'a') return 'ptr'
    if (t.k === 's' && t.n === 'bitset') return 'bits'
    if (t.k === 'c') { for (const m of methods(t.c, 'operator convert')) { sign(m); if (!m.explicit && isB(m.ret)) return { via: m.ret } } }
    return fail(isVoid(t) ? 'this gives nothing back, so there is nothing to print' : `invalid operands to binary expression ('ostream' and '${show(t)}'). cout can’t print a whole '${t.k === 's' ? t.n : show(t)}'. Print its parts one by one`, node)
  }
  function shiftOut (s, b, node) {
    if (b.t.k === 'man') return { ...s, js: `${b.js}(${s.js})` }
    if (['c', 'e', 's', 'x'].includes(b.t.k) && !isStr(b.t)) { const hit = overload('operator<<', [{ ...s, lv: true }, b], node); if (hit) return hit }
    const k = printKind(b, node)
    if (k.via) return shiftOut(s, { js: conv(b, k.via, node), t: k.via }, node)
    return { js: `$w(${s.js},${q(k)},${b.t.k === 'a' ? `$E(${b.js}.a,0)` : b.js})`, t: s.t, lv: true }
  }
  function shiftIn (s, b, node) {
    const hit = b.t.k === 'c' && overload('operator>>', [{ ...s, lv: true }, b], node)
    if (hit) return hit
    if (b.t.k === 'man' && b.js === '$ws') return { js: `${s.js}.skip()`, t: s.t, lv: true }
    if (!b.lv || b.t.cv) fail('>> needs a variable to read into', node)
    if (b.t.k === 'a' && b.t.of.n === 'char') return { js: `$in(${s.js},"text",$v=>{$cpy($E(${b.js}.a,0),$v)})`, t: s.t, lv: true }
    const raw = b.v?.blank ? { ...b, js: b.v.js } : b
    return { js: isStr(b.t) ? `$in(${s.js},"text",$v=>{${b.js}.$set($v)})` : `$in(${s.js},${q(printKind(b, node) === 'int' && b.t.k === 'b' ? b.t.n : printKind(b, node))},$v=>{${raw.set(num('$v', 'll', b.t.n === 'char' || isReal(b.t) || b.t.n === 'bool' ? 'll' : b.t.n))}})`, t: s.t, lv: true }
  }

  // Changes a place: x = make(x).
  function change (e, make, node, post) {
    const { t } = e
    writable(e, node)
    if (!e.set) fail('expression is not assignable', node)
    if (pure(e.js) && pure(e.set(''))) {
      const next = conv(make({ ...e, lv: true }), t, node)
      if (!post) return { js: `(${e.set(next)})`, t, lv: true, set: e.set, ref: e.ref, after: true }
      const k = temp()
      return { js: `(${k}=${e.js},${e.set(next)},${k})`, t }
    }
    const r = temp()
    const now = temp()
    const next = conv(make({ js: now, t, lv: true }), t, node)
    return { js: `(${r}=${e.ref()},${now}=$g(${r}),$p(${r},${next})${post ? `,${now}` : ''})`, t }
  }
  function writable (e, node) {
    const name = e.v ? `variable '${e.v.name}' with const-qualified type '${show(e.t)}'` : `a value of const-qualified type '${show(e.t)}'`
    if (e.t.cv) fail(e.v?.copied || cx.fn.l && e.v && e.v.fn !== cx.fn ? `cannot assign to '${e.v.name}': it was captured by copy in a lambda that is not mutable. Capture it with &` : `cannot assign to ${name}`, node)
    if (!e.lv) fail('expression is not assignable', node)
  }

  function step1 (e, n, op, post) {
    const { t } = e
    const by = op === '++' ? '+' : '-'
    if (t.k === 'c') {
      const hit = overload('operator' + op, post ? [e, { js: '0', t: INT }] : [e], n)
      return hit || fail(`cannot ${op === '++' ? 'increment' : 'decrement'} value of type '${show(t)}'`, n)
    }
    post = post && !n.drop
    if (isB(t)) { if (t.n === 'bool') fail(`ISO C++ does not allow ${op} on a bool`, n); return change(e, x => arith(by, x, { js: '1', t: RANK[t.n] > 6 ? B(t.n) : INT, value: 1 }, n), n, post) }
    if (t.k === 'p' || t.k === 'i') { if (t.k === 'i' && op === '--' && t.c.k === 's' && t.c.n.startsWith('unordered')) fail(`cannot decrement value of type '${show(t)}'`, n); return change(e, x => ({ js: `$step(${x.js},${by}1)`, t }), n, post) }
    return fail(`cannot ${op === '++' ? 'increment' : 'decrement'} value of type '${show(t)}'`, n)
  }

  function assign (e, r, node) {
    const { t } = e
    if (t.k === 'c') {
      const hit = methods(t.c, 'operator=').some(m => !m.defaulted) && overload('operator=', [e, r.t.k === 'init' ? { js: conv(r, plain(t), node), t: plain(t) } : r], node)
      if (hit) return hit
      if (methods(t.c, 'operator=').some(m => m.deleted)) fail(`'${t.c.show}' can’t be assigned, because its operator= was deleted`, node)
    }
    if (t.k === 'tie') return { js: `${e.js}.$set(${own(r)})`, t: VOID }
    writable(e, node)
    if (t.k === 'a') fail(`array type '${show(t)}' is not assignable. Copy its items one by one, or use a vector`, node)
    if (isStr(t) && r.t.k === 'b' && r.t.n === 'char') return { js: `${e.js}.$set($tc(${r.js}))`, t, lv: true }
    const x = conv(r, plain(t), node)
    if (isObj(t)) return { js: `${e.js}.$set(${x})`, t, lv: true }
    if (!e.set) fail('expression is not assignable', node)
    return { js: `(${e.set(x)})`, t, lv: true, ref: e.ref, set: e.set }
  }

  // The object behind a pointer, a smart pointer or an iterator.
  function behind (e, n) {
    const { t } = e
    if (e.self) return { js: 'this', t: cx.fn.cv ? constant(t.of) : t.of, lv: true, self: true }
    const of = pointee(t)
    if (of) {
      if (isVoid(of)) fail("a 'void *' doesn’t say what it points to, so it can’t be followed", n)
      if (of.k === 'f') return e
      if (isObj(of)) return { js: `$o(${e.js}${why2(why(e.node || n))})`, t: of, lv: true, ref: () => e.js }
      const w = why2(why(e.node || n))
      return { js: `$g(${e.js}${w})`, t: of, lv: true, ref: () => e.js, set: x => `$p(${e.js},${x}${w})` }
    }
    if (t.k === 'i') return place(() => e.js, ['set', 'multiset', 'unordered_set', 'unordered_multiset'].includes(t.c.n) || t.c.cv ? constant(t.e) : t.e)
    if (t.k === 'a') return place(() => `$rx(${e.js},0)`, t.of)
    if (t.k === 'c') { const hit = overload('operator*', [e], n) || overload('operator->', [e], n); if (hit) return hit }
    return null
  }

  function dot (n) {
    const name = n.property.name
    let o
    if (n.object.type === 'ThisExpression') o = behind(ex(n.object), n)
    else {
      o = ex(n.object)
      if (n.arrow) {
        if (o.t.k === 'c') { const hit = overload('operator->', [o], n); o = hit ? behind(hit, n) || hit : fail(`member reference type '${show(o.t)}' is not a pointer; did you mean to use '.'?`, n) } else o = behind(o, n.object) || fail(`member reference type '${show(o.t)}' is not a pointer; did you mean to use '.'?`, n)
      } else if (o.t.k === 'p') fail(`member reference type '${show(o.t)}' is a pointer; did you mean to use '->'?`, n)
    }
    return { o, name }
  }
  function memberOf (o, name, n) {
    const { t } = o
    if (t.k === 'c') {
      const from = n.part ? chainOf(t.c).find(b => b.name === n.part) || fail(`'${n.part}' is not a parent of '${t.c.show}'`, n) : t.c
      const f = fieldOf(from, name)
      if (f) { allowed(f, name, n); const e = field(o.js, f, t.cv); if (!o.lv && !o.self) e.lv = isObj(e.t); return e }
      const l = methods(from, name)
      if (l.length) return { js: '', t: { k: 'fn', name, list: l, on: o.js, exact: !!n.part }, on: o, node: n }
      if (name === 'what' && excOf(t.c)) return { js: `(()=>${o.js}.$what())`, t: { k: 'f', ret: CSTR, ps: [] } }
      fail(`no member named '${name}' in '${t.c.show}'`, n)
    }
    if (t.k === 's' && t.n === 'pair' && (name === 'first' || name === 'second')) {
      const of = t.a[name === 'first' ? 0 : 1]
      const js = `${o.js}.${name}`
      return { js, t: t.cv || (t.keyed && name === 'first') ? constant(of) : of, lv: o.lv, set: x => `${js}=${x}`, ref: () => `$E(${o.js},${q(name)})` }
    }
    return fail(isB(t) || t.k === 'p' ? `member reference base type '${show(t)}' is not a structure or union` : `no member named '${name}' in '${show(plain(t))}'`, n)
  }

  const EX = {
    Identifier: identifier,
    Literal (n) {
      const { kind, value } = n
      if (kind === 'null') return { js: 'null', t: NULL }
      if (kind === 'string') {
        const text = typeof value === 'string' ? [...new TextEncoder().encode(value)].map(c => c << 24 >> 24) : value
        return n.own ? { js: `$t(${chars(text)})`, t: STR } : { js: `$cs(${chars(text)})`, t: CSTR, text }
      }
      return { js: lit(value), t: B(kind), value }
    },
    ListLiteral (n) { return { js: `[${n.elements.map(raw)}]`, t: LIT } },
    ArrayExpression (n) { return { js: '', t: { k: 'init' }, els: n.elements.map(ex) } },
    ThisExpression (n) {
      if (!cx.cls || cx.fn.static) fail("invalid use of 'this' outside of a non-static member function", n)
      capturesThis(n)
      return { js: 'this', t: P({ k: 'c', c: cx.cls }), self: true }
    },
    SequenceExpression (n) { const all = n.expressions.map((x, i) => { if (i < n.expressions.length - 1 || n.drop) x.drop = true; return ex(x) }); return { js: `(${all.map(e => e.js)})`, t: all.at(-1).t } },
    ConditionalExpression (n) {
      const c = truth(n.test)
      const [a, b] = [ex(n.consequent), ex(n.alternate)]
      if (n.alternate.type === 'ThrowExpression') return { js: `(${c}?${own(a)}:${b.js})`, t: plain(a.t) }
      if (n.consequent.type === 'ThrowExpression') return { js: `(${c}?${a.js}:${own(b)})`, t: plain(b.t) }
      const [x, y] = [asB(a.t), asB(b.t)]
      let t
      if (same(a.t, b.t)) {
        if (isObj(a.t) && a.lv && b.lv) return { js: `(${c}?${a.js}:${b.js})`, t: a.t.cv ? a.t : b.t, lv: true }
        t = isC(a.t) ? a.t : plain(a.t)
        if (!isObj(t) && a.lv && b.lv && a.set && b.set) return { js: `(${c}?${a.js}:${b.js})`, t, lv: true, set: v => `(${c}?${a.set(v)}:${b.set(v)})`, ref: () => `(${c}?${a.ref()}:${b.ref()})` }
        if (isVoid(t)) return { js: `(${c}?${a.js}:${b.js})`, t }
      } else if (isB(x) && isB(y)) { const k = usual(x.n, y.n); t = B(k) } else if (a.t.k === 'null') t = b.t; else if (b.t.k === 'null') t = a.t
      else if (rank(b, plain(a.t)) !== null) t = plain(a.t)
      else if (rank(a, plain(b.t)) !== null) t = plain(b.t)
      else fail(`incompatible operand types ('${show(a.t)}' and '${show(b.t)}')`, n)
      return { js: `(${c}?${conv(a, t, n)}:${conv(b, t, n)})`, t }
    },
    LogicalExpression (n) { return { js: `(${truth(n.left)}${n.operator}${truth(n.right)})`, t: BOOL } },
    BinaryExpression (n) {
      const a = ex(n.left)
      const op = n.operator
      if (op === '<<' && (a.t.k === 'o' || a.t.k === 'z')) return shiftOut(a, ex(n.right), n)
      if (op === '>>' && a.t.k === 'z') return shiftIn(a, ex(n.right), n)
      return oper(op, a, ex(n.right), n)
    },
    UnaryExpression (n) {
      const op = n.operator
      if (op === '&') {
        const e = ex(n.argument)
        if (e.t.k === 'fn') return e
        if (!e.lv) fail(`cannot take the address of an rvalue of type '${show(e.t)}'`, n)
        if (e.self) return { js: 'this', t: P(e.t) }
        if (e.t.k === 'a') return { js: `${e.js}`, t: P(e.t) }
        return { js: e.ref ? e.ref() : e.js, t: P(e.t), address: e.v }
      }
      const e = ex(n.argument)
      if (op === '*') return behind(e, n.argument) || fail(`indirection requires pointer operand ('${show(e.t)}' invalid)`, n)
      if (e.t.k === 'c') { const hit = overload('operator' + op, [e], n); if (hit) return hit }
      if (op === '!') return { js: `(!${toBool(e, n)})`, t: BOOL }
      const t = asB(e.t)
      if (!isB(t)) fail(`invalid argument type '${show(e.t)}' to unary expression`, n)
      const k = RANK[t.n] < 3 ? 'int' : t.n
      const x = num(e.js, t.n, k, e.value)
      if (op === '+') return { js: x, t: B(k), value: e.value }
      if (op === '-') {
        const value = typeof e.value === 'number' && (RANK[k] > 6 || (k !== 'uint' && k !== 'ull' && e.value)) ? -e.value : undefined
        return { js: value !== undefined ? `(${lit(value)})` : k === 'int' ? `(-${x}|0)` : k === 'uint' ? `(-${x}>>>0)` : k === 'll' ? `$ssub(0,${x})` : k === 'ull' ? `$usub(0,${x})` : `(-${x})`, t: B(k), value }
      }
      if (RANK[k] > 6) fail(`invalid argument type '${show(e.t)}' to unary expression`, n)
      return { js: k === 'int' ? `(~${x})` : k === 'uint' ? `(~${x}>>>0)` : k === 'll' ? `$ssub(-1,${x})` : `$usub(${NPOS}n,${x})`, t: B(k) }
    },
    UpdateExpression (n) { return step1(ex(n.argument), n, n.operator, !n.prefix) },
    AssignmentExpression (n) {
      const e = ex(n.left)
      const raw = n.operator === '=' && e.v?.blank ? { ...e, js: e.v.js } : e
      if (n.operator === '=') return assign(raw, ex(n.right), n)
      const op = n.operator.slice(0, -1)
      const r = ex(n.right)
      if (e.t.k === 'c') { const hit = overload('operator' + n.operator, [e, r], n); if (hit) return hit; return assign(e, oper(op, e, r, n), n) }
      if (isStr(e.t) && op === '+') {
        writable(e, n)
        return { js: r.t.k === 'b' && r.t.n === 'char' ? `${e.js}.addC(${r.js})` : `${e.js}.add(${isB(r.t) ? bad(n.operator, e, r, n) : borrow(r, STR, n)})`, t: e.t, lv: true }
      }
      if (isObj(e.t)) return assign(e, oper(op, e, r, n), n)
      if (pure(r.js)) return change(e, x => oper(op, x, r, n), n)
      const k = temp()
      const done = change(e, x => oper(op, x, { ...r, js: k }, n), n)
      return { ...done, js: `(${k}=${r.js},${done.js})`, lv: false }
    },
    MemberExpression (n) {
      if (!n.computed) { const { o, name } = dot(n); return memberOf(o, name, n) }
      const o = ex(n.object)
      const { t } = o
      if (n.object.type === 'Identifier' && n.property.type === 'Identifier') point(n.object.name, n.property.name)
      const i = ex(n.property)
      if (t.k === 'a' || t.k === 'p' || (t.k === 's' && SEQS.has(t.n))) {
        if (!isB(asB(i.t)) || isReal(i.t)) fail(t.k === 's' ? `no viable overloaded operator[] for type '${show(t)}' with '${show(i.t)}'` : 'array subscript is not an integer', n)
        const of = t.cv ? constant(itemOf(t)) : itemOf(t)
        const ix = num(i.js, asB(i.t).n, RANK[asB(i.t).n] < 4 ? 'int' : asB(i.t).n, i.value)
        if (t.k === 'p') { const w = why2(why(n.object)); const ref = () => `$pr(${o.js},${ix}${w})`; const js = `$pi(${o.js},${ix}${w})`; return { js: isObj(of) ? `$o(${js})` : js, t: of, lv: true, ref, set: x => `$p(${ref()},${x})` } }
        return { js: `$ix(${o.js},${ix})`, t: of, lv: true, ref: () => `$rx(${o.js},${ix})`, set: x => `$sx(${o.js},${ix},${x})` }
      }
      if (t.k === 's' && (t.n === 'map' || t.n === 'unordered_map')) {
        if (t.cv) fail(`no viable overloaded operator[] for type '${show(t)}'. [] can add a key, so a const map needs at() or find()`, n)
        const k = borrow(i, t.a[0], n)
        return place(() => `${o.js}.$at(${k})`, t.a[1])
      }
      if (t.k === 'c') { const hit = overload('operator[]', [o, i], n); if (hit) return hit }
      if (t.k === 'i' && !steady(t)) return place(() => `$step(${o.js},${conv(i, LL, n)})`, t.e)
      return fail(isB(t) ? 'subscripted value is not an array, pointer, or vector' : `type '${show(t)}' does not provide a subscript operator`, n)
    },
    CallExpression: call,
    Construct (n) {
      const args = list(n.arguments)
      if (n.typ.n === 'function' && !n.typ.a && !n.typ.std) fail("'function' needs its types in < >", n)
      return construct(type(n.typ), args, n, { brace: n.brace, zero: true })
    },
    Scoped (n) {
      const name = n.property.name
      if (n.of.n === 'chrono' || n.of.n === 'this_thread') fail(`DOSA doesn’t have ${n.of.n} yet`, n)
      const t = type(n.of)
      if (t.k === 'e') { const e = t.e.items.get(name); return e || fail(`no member named '${name}' in '${t.e.name}'`, n) }
      if (isStr(t) && name === 'npos') return { js: `${NPOS}n`, t: ULL, value: NPOS }
      if (t.k === 's' && t.n === 'numeric_limits') return { t: { k: 'limits', of: t.a[0], name }, js: '' }
      if (t.k === 'c') {
        const f = fieldOf(t.c, name)
        if (f) { allowed(f, name, n); if (!f.static && !(cx.cls && extendsC(cx.cls, t.c))) fail(`invalid use of non-static data member '${name}'`, n); return field('this', f, cx.fn.cv) }
        const v = chainOf(t.c).map(c => c.env.values.get(name)).find(Boolean)
        if (v) return v
        const l = methods(t.c, name)
        if (l.length) return { js: '', t: { k: 'fn', name, list: l, on: 'this', fixed: true }, node: n }
        fail(`no member named '${name}' in '${t.c.show}'`, n)
      }
      return fail(`no member named '${name}' in '${show(t)}'`, n)
    },
    CastExpression (n) {
      const t = type(n.typ)
      const e = ex(n.argument)
      if (n.how === 'reinterpret_cast') fail('DOSA can’t follow reinterpret_cast', n)
      if (n.how === 'const_cast') { const of = t.k === 'r' ? t.of : t; return { ...e, t: of } }
      if (n.how === 'dynamic_cast') {
        const c = t.k === 'p' ? t.of.c : t.of?.c
        if (!c || !(t.k === 'p' ? e.t.of?.c : e.t.c)) fail('dynamic_cast needs a pointer or reference to a class', n)
        if (![...(t.k === 'p' ? e.t.of.c : e.t.c).methods.values()].flat().some(m => m.virtual)) fail(`'${(t.k === 'p' ? e.t.of.c : e.t.c).show}' is not polymorphic: dynamic_cast needs a virtual function`, n)
        return t.k === 'p' ? { js: `$dyn(${e.js},${c.js})`, t } : { js: `$dynr(${e.js},${c.js})`, t: t.of, lv: true }
      }
      return cast(t, e, n)
    },
    SizeOf (n) { const e = n.typ ? { t: type(n.typ) } : ex(n.argument); const v = e.text ? e.text.length + 1 : bytes(e.t, n)[0]; return { js: String(v), t: ULL, value: v } },
    NewExpression (n) {
      const t0 = type(n.typ)
      const args = list(n.arguments)
      const t = t0.k === 'auto' ? decay(args[0].t) : t0.k === 'open' ? guess(t0, args, n) : t0
      if (isObj(t)) return { js: construct(t, args, n, { brace: n.brace, zero: n.paren }).js, t: P(t) }
      return { js: `$new(${args.length || n.paren ? construct(t, args, n, { brace: n.brace }).js : 'undefined'})`, t: P(t) }
    },
    NewArray (n) {
      let t = type(n.typ)
      for (const s of n.sizes.slice(1)) t = { k: 'a', of: t, n: number(s, s) }
      const size = to(n.sizes[0], ULL)
      if (n.init) return { js: `$new(${size.replace(/^/, '').length && fromList({ k: 'a', of: t, n: ex(n.sizes[0]).value ?? null }, ex(n.init), n)}.a,true)`, t: P(t) }
      return { js: `$new($Vec.raw(${desc(t)},${size}${n.zero || isObj(t) ? `,()=>${n.zero ? fresh(t, n) : unset(t, n)}` : ''}).a,true)`, t: P(t) }
    },
    DeleteExpression (n) {
      const e = ex(n.argument)
      if (e.t.k !== 'p') fail(isSmart(e.t) ? 'a smart pointer frees its memory by itself, so delete isn’t needed' : `cannot delete expression of type '${show(e.t)}'`, n)
      return { js: `$del(${e.js},${n.many})`, t: VOID }
    },
    ThrowExpression (n) { return { js: thrown(n.argument), t: VOID } },
    ArrowFunctionExpression: lambda
  }
  // What a box says, as plain JavaScript that $lit then fits to the wanted type.
  function raw (n) {
    const e = ex(n)
    if (e.text) return q(String.fromCharCode(...e.text.map(c => c & 255)))
    if (e.t.k === 'b' && e.t.n === 'char') return `String.fromCharCode(${e.js})`
    if (e.t.k === 'lit' || e.t.k === 'b' || e.t.k === 'null') return e.js
    return fail('write plain values in this list, such as [1, 2, 3]', n)
  }

  function bytes (t, n) {
    if (isB(t)) return [SIZE[t.n], SIZE[t.n]]
    if (t.k === 'p' || t.k === 'f' || t.k === 'null') return [8, 8]
    if (t.k === 'e') return [4, 4]
    if (t.k === 'a') { const [s, a] = bytes(t.of, n); return [s * t.n, a] }
    if (t.k === 's' && ['string', 'vector', 'pair', 'array'].includes(t.n)) {
      if (t.n === 'array') { const [s, a] = bytes(t.a[0], n); return [s * t.a[1].value, a] }
      return t.n === 'pair' ? sum(t.a.map(x => bytes(x, n))) : [24, 8]
    }
    if (t.k === 'c' && !t.c.bases.length && ![...t.c.methods.values()].flat().some(m => m.virtual)) return sum([...t.c.fields.values()].filter(f => !f.static).map(f => bytes(f.t, n)))
    return fail(`the size of '${show(t)}' depends on the compiler, so DOSA doesn’t guess it`, n)
  }
  const sum = list => { let s = 0; let most = 1; for (const [b, a] of list) { s = Math.ceil(s / a) * a + b; most = Math.max(most, a) } return [Math.max(1, Math.ceil(s / most) * most), most] }

  function cast (t, e, node) {
    if (isVoid(t)) return { js: e.js, t }
    if (t.k === 'r') return t.rv ? { ...e, moved: true } : { ...e, js: bind(e, { ...t, of: e.t.k === 'c' && t.of.k === 'c' ? e.t : t.of }, node), t: t.of }
    if (t.k === 'e' && isB(asB(e.t))) return { js: num(e.js, asB(e.t).n, 'int', e.value), t, value: e.value }
    if (e.t.k === 'e' && isB(t)) return { js: num(e.js, 'int', t.n, e.value), t, value: isInt(t) ? e.value : undefined }
    if (isB(t) && isB(e.t)) { const js = conv(e, t, node); const k = /^-?\d+$/.test(js) ? Number(js) : undefined; return { js: js[0] === '-' ? `(${js})` : js, t: plain(t), value: k !== undefined && e.value !== undefined ? k : undefined } }
    if (t.k === 'b' && t.n === 'bool') return { js: toBool(e, node), t }
    if (t.k === 'p' && e.t.k === 'p') { if (!same(t, e.t) && !isVoid(t.of) && !isVoid(e.t.of) && !(t.of.k === 'c' && e.t.of.k === 'c')) fail(`DOSA can’t reread memory of type '${show(e.t.of)}' as '${show(t.of)}'`, node); return { js: e.js, t } }
    if (t.k === 'p' || !isObj(t)) return { js: conv(e, t, node), t }
    return construct(t, [e], node)
  }
  function thrown (n) {
    if (!n) return cx.caught ? `$again(${cx.caught})` : fail('throw; only works inside a catch block', n)
    const e = ex(n)
    return `$th(${own(e)},${q(isC(e.t) ? 'char*' : key(decay(e.t)))})`
  }

  // ---- calls
  function call (n) {
    const { callee } = n
    if (callee.type === 'Scoped' && callee.property.name === 'sync_with_stdio') return { js: '0', t: VOID }
    if (callee.type === 'MemberExpression' && !callee.computed) {
      if (callee.object.type === 'Identifier' && ['cin', 'cout'].includes(callee.object.name)) {
        if (callee.property.name === 'tie' || callee.property.name === 'flush') return { js: '0', t: VOID }
        if (callee.object.name === 'cout' && callee.property.name === 'precision') return { js: `$m.setprecision(${to(n.arguments[0], INT)})($cout)`, t: VOID }
      }
      const { o, name } = dot(callee)
      if (o.t.k !== 'c') return callStd(o, name, list(n.arguments), n, callee)
      const m = memberOf(o, name, callee)
      return invoke(m, list(n.arguments), n, callee.targs)
    }
    const f = ex(callee)
    return invoke(f, list(n.arguments), n, callee.targs)
  }
  function invoke (f, args, n, targs) {
    const { t } = f
    if (t.k === 'helper') return { js: `${f.js}(${n.arguments.map(raw)})`, t: LIT }
    if (t.k === 'std') return BUILT[t.name](args, n, targs?.map(x => x.value ? { value: number(x, n) } : type(x)))
    if (t.k === 'limits') { const v = limit(t.of, t.name, n); return { js: `(${lit(v)})`, t: t.of, value: v } }
    if (t.k === 'fn') {
      let all = t.list
      if (targs) { all = all.filter(m => m.tparams).map(m => { m.made ||= new Map(); return { ...m, targs: targs.map(type) } }); if (!all.length) fail(`'${t.name}' is not a template`, n) }
      const o = f.on
      const cv = o ? o.t.cv && !o.moved : f.implicit && cx.fn.cv
      if (cv) { const ok = all.filter(m => m.cv || m.static); if (!ok.length) fail(`'this' argument to member function '${t.name}' has type 'const ${all[0].cls.show}', but function is not marked const`, n); all = ok }
      let m = null
      if (!all[0].cls && BUILT[t.name]) { m = attempt(() => choose(all, args, n, `'${t.name}'`)); if (!m && (tree.allStd || tree.usings.has(t.name))) return BUILT[t.name](args, n, targs?.map(type)) }
      m ||= choose(all, args, n, `call to '${t.name}'`.replace('call to ', ''))
      if (m.cls && !m.pure) allowed(m, t.name, n)
      if (!m.body && !m.pure && !m.defaulted) fail(`undefined symbol: '${t.name}' is declared, but its body is missing`, n)
      if (t.fixed && !m.static && !(cx.cls && extendsC(cx.cls, m.cls))) fail(`call to non-static member function '${t.name}' without an object argument`, n)
      use(m)
      const r = returnOf(m, n)
      const given = pass(m, args, n)
      if (!m.cls || m.static) return result(`${m.js}(${given})`, r)
      if (t.fixed) return result(`${m.cls.js}.prototype.${m.js}.call(this${given && ',' + given})`, r)
      if (t.exact) return result(`${m.cls.js}.prototype.${m.js}.call(${t.on}${given && ',' + given})`, r)
      return result(`${t.on}.${m.js}(${given})`, r)
    }
    if (t.k === 'l') {
      const v = variant(t.l, args, n)
      const given = v.ps.map((p, i) => i < args.length ? conv(args[i], p, args[i].node || n) : conv(ex(t.l.node.params[i].init), p, n))
      return result(`(${f.js})${t.l.generic ? `.v${v.k}` : ''}(${given})`, v.ret)
    }
    if (t.k === 'f' || (t.k === 'p' && t.of.k === 'f') || (t.k === 's' && t.n === 'function')) {
      const g = t.k === 'f' ? t : t.k === 'p' ? t.of : t.a[0]
      if (args.length !== g.ps.length) fail(`this function takes ${g.ps.length} ${g.ps.length === 1 ? 'value' : 'values'}, but ${args.length} ${args.length === 1 ? 'is' : 'are'} given`, n)
      return result(`$call(${f.js},${q(f.v?.name || 'this')})(${args.map((a, i) => conv(a, g.ps[i], n))})`, g.ret)
    }
    if (t.k === 'c') { const hit = methods(t.c, 'operator()'); if (hit.length) { const m = choose(hit, args, n, `'${show(t)}'`); use(m); return result(`${f.js}.${m.js}(${pass(m, args, n)})`, returnOf(m, n)) } }
    if (t.k === 's' && FUNCTORS.has(t.n)) { if (t.n === 'hash') return { js: `$h(${borrow(args[0], t.a[0], n)}${isReal(t.a[0]) ? ',' + q(t.a[0].n) : ''})`, t: ULL }; const of = t.a[0] || plain(args[0].t); return { js: `${functor(t.n, of)}(${args.map(a => borrow(a, of, n))})`, t: t.n === 'plus' ? of : BOOL } }
    if (t.k === 'rng') return { js: `${f.js}.next()`, t: UINT }
    return fail(`called object type '${show(t)}' is not a function or function pointer`, n)
  }
  function limit (t, name, n) {
    const all = { int: [-2147483648, 2147483647], uint: [0, 4294967295], ll: [-9223372036854775808n, 9223372036854775807n], ull: [0, NPOS], double: [2.2250738585072014e-308, Number.MAX_VALUE], float: [1.1754943508222875e-38, 3.4028234663852886e38], char: [-128, 127], short: [-32768, 32767], bool: [0, 1], uchar: [0, 255], ushort: [0, 65535] }[t.n]
    if (name === 'infinity') return Infinity
    if (!all || !['max', 'min', 'lowest'].includes(name)) fail(`DOSA doesn’t have numeric_limits::${name}`, n)
    return name === 'max' ? all[1] : name === 'lowest' && isReal(t) ? -all[1] : all[0]
  }

  // A method of a standard container.
  function callStd (o, name, args, n, callee) {
    const t = plain(o.t)
    const no = () => fail(`no member named '${name}' in '${show(t)}'${t.k === 's' && t.n === 'stack' && name === 'back' ? '. A stack has top()' : ''}`, callee)
    if (t.k === 'z') {
      if (name === 'str') return args.length ? { js: `${o.js}.strSet(${borrow(args[0], STR, n)})`, t: VOID } : { js: `${o.js}.str()`, t: STR }
      if (name === 'get' && args.length === 1) { writable(args[0], n); const k = temp(); const raw = args[0].v?.blank ? { ...args[0], js: args[0].v.js } : args[0]; return { js: `(${k}=${o.js}.get(),${k}<0||(${raw.set(k)}),${o.js})`, t: { k: 'z' }, lv: true } }
      if (name === 'get') return { js: `${o.js}.get()`, t: INT }
      if (['eof', 'good', 'fail'].includes(name)) return { js: name === 'eof' ? `${o.js}.eof()` : name === 'fail' ? `(!$ok(${o.js}))` : `($ok(${o.js})&&!${o.js}.end)`, t: BOOL }
      if (name === 'peek') return { js: `${o.js}.peek()`, t: INT }
      if (name === 'ignore') return { js: `${o.js}.ignore(${args.length ? `Number(${conv(args[0], LL, n)})` : ''}${args[1] ? ',' + conv(args[1], INT, n) : ''})`, t: { k: 'z' }, lv: true }
      if (name === 'clear') return { js: `${o.js}.clear()`, t: VOID }
      return no()
    }
    if (t.k === 'x') return name === 'what' ? { js: `${o.js}.$what()`, t: CSTR } : no()
    if (isSmart(t)) {
      if (name === 'get') return { js: o.js, t: P(t.a[0]) }
      if (name === 'reset') return { js: `(${drops(t) ? dropJs(t, o.js) + ',' : ''}${o.set(args.length ? conv(args[0], P(t.a[0]), n) : 'null')})`, t: VOID }
      if (name === 'release') { const k = temp(); return { js: `(${k}=${o.js},${o.set('null')},${k})`, t: P(t.a[0]) } }
      if (name === 'use_count') fail('DOSA doesn’t count shared_ptr owners yet', n)
      return no()
    }
    if (t.k === 'i' || t.k !== 's') return fail(`member reference base type '${show(t)}' is not a structure or union`, callee)
    const all = METHODS[t.n]?.[name]
    if (!all) return no()
    const item = itemOf(t)
    const it = iter(t)
    const codes = { T: item, K: t.a[0], V: t.a[1], S: t, U: ULL, string: STR, char: CHAR, bool: BOOL, double: DOUBLE }
    const score = (a, p) => {
      if (p === 'I') return a.t.k === 'i' && same(a.t.c, t) ? 0 : null
      if (p === 'J') return a.t.k === 'i' || a.t.k === 'p' ? 0.5 : null
      if (p === 'L') return (a.t.k === 'init' && a.els.every(x => rank(x, item) !== null)) || (a.t.k === 's' && a.t.n === 'vector') ? 0.5 : null
      if (p === 'C' || p === 'F') return ['l', 'fn', 'c', 's', 'f'].includes(a.t.k) ? 0 : null
      if (p === 'S&') return same(a.t, t) && a.lv ? 0 : null
      return rank(a, codes[p.replace('~', '')])
    }
    let best = null
    for (const m of all) {
      const many = m.params.at(-1) === '*'
      if (many ? args.length < m.params.length - 1 : args.length !== m.params.length) continue
      let s = 0
      args.forEach((a, i) => { if (s === null || (many && i >= m.params.length - 1)) return; const r = score(a, m.params[i]); s = r === null ? null : s + r })
      if (s !== null && (!best || s < best.s)) best = { m, s }
    }
    if (!best) {
      const one = all.length === 1 && all[0].params.length === args.length && all[0]
      if (one) args.forEach((a, i) => { const p = codes[one.params[i]?.replace('~', '')]; if (p && rank(a, p) === null) cannot(a, p, n) })
      fail(`no matching member function for call to '${name}' on '${show(t)}' with (${args.map(a => show(a.t)).join(', ')})`, n)
    }
    const { m } = best
    if (o.t.cv && !m.looks) fail(`this '${show(t)}' is const, so ${name}() can’t change it`, n)
    if (name === 'at' && callee.object.type === 'Identifier' && n.arguments[0]?.type === 'Identifier') point(callee.object.name, n.arguments[0].name)
    if (['remove', 'unique'].includes(name)) needCompare(item, '==', n)
    const given = []
    m.params.forEach((p, i) => {
      if (p === '*') { const rest = args.slice(i); given.push(rest.length === 1 && rank(rest[0], item) !== null ? conv(rest[0], item, n) : construct(item, rest, n, { emplace: true }).js) } else if (p === 'I' || p === 'J') given.push(args[i].js)
      else if (p === 'L') given.push(args[i].t.k === 'init' ? construct(S('vector', item), args[i].els, n, { brace: true }).js : own(args[i]))
      else if (p === 'C') given.push(callable(args[i], [item, item], BOOL).js)
      else if (p === 'F') given.push(callable(args[i], [item], BOOL).js)
      else if (p === 'S&') given.push(args[i].js)
      else if (p[0] === '~') given.push(borrow(args[i], codes[p.slice(1)], n))
      else if (p === 'string' && m.js !== '$set') given.push(borrow(args[i], STR, n))
      else given.push(conv(args[i], codes[p], n))
    })
    if (name === 'sort' && !given.length) given.push(functor('less', item))
    const js = `${o.js}.${m.js}(${given})`
    const cv = o.t.cv || (t.n === 'priority_queue' && name === 'top')
    switch (m.ret) {
      case 'U': return { js, t: ULL }
      case 'int': return { js, t: INT }
      case 'double': return { js: '1', t: FLOAT }
      case 'bool': return { js, t: BOOL }
      case 'void': return { js, t: VOID }
      case 'I': return { js, t: cv ? { ...it, c: constant(t) } : it }
      case 'R': return { js, t: { ...it, rev: true } }
      case 'PIB': return { js, t: S('pair', it, BOOL) }
      case 'PII': return { js, t: S('pair', it, it) }
      case 'S': return { js, t }
      case 'S&': return { js, t, lv: true }
      case 'string': return { js, t: STR }
      case 'cstr': return { js, t: CSTR }
      case 'T*': return { js, t: P(item) }
      case 'T&': case 'V&': { const of = m.ret === 'V&' ? t.a[1] : item; return place(() => js, cv ? constant(of) : of) }
    }
    return no()
  }

  // ---- lambdas
  function lambda (n) {
    const l = { id: ++unique, node: n, caps: new Map(), inits: new Map(), variants: [], cx: { ...cx }, up: cx.fn, name: n.name || 'lambda' }
    l.generic = n.params.some(p => hasAutoAst(p.typ))
    for (const c of n.captures) {
      if (c.self) { if (!cx.cls) fail("'this' cannot be captured here", n); continue }
      if (c.init) { const e = ex(c.init); l.inits.set(c.name.name, { js: `${c.name.name}$${++unique}`, t: decay(e.t), value: conv(e, decay(e.t), n) }) } else {
        const v = cx.scopes.findLast(s => s.has(c.name.name))?.get(c.name.name)
        if (!v) { if (globals.has(c.name.name)) fail(`'${c.name.name}' cannot be captured because it does not have automatic storage duration`, n); undeclared(c.name.name, c.name) }
      }
    }
    if (!l.generic) variant(l, n.params.map(() => null), n)
    const js = hole('L', l.id, () => {
      const inner = l.generic ? `({${l.variants.map(v => `v${v.k}:${v.js}`)}})` : l.variants[0].js
      const caps = [...l.caps.values()]
      const inits = [...l.inits.values()]
      if (!caps.length && !inits.length) return l.generic ? inner : `(${inner})`
      return `((${[...caps.map(c => c.js), ...inits.map(c => c.js)]})=>(${inner}))(${[...caps.map(c => c.from), ...inits.map(c => c.value)]})`
    })
    // What each captured value is at this point.
    l.settle = () => { for (const c of l.caps.values()) if (!c.from) c.from = within(l.cx, () => { const e = useVar(c.v, n); return isObj(e.t) ? `$cp(${e.js})` : c.v.blank ? c.v.js : e.js }) }
    if (!l.generic) l.settle()
    return { js, t: { k: 'l', l } }
  }
  const hasAutoAst = t => t.n === 'auto' || (t.ref && hasAutoAst(t.ref)) || (t.ptr && hasAutoAst(t.ptr)) || (t.a || []).some(x => !x.value && hasAutoAst(x))
  function variant (l, args, node) {
    const { node: n } = l
    if (!l.generic && l.variants.length) { const v = l.variants[0]; const min = n.params.filter(p => !p.init).length; if (args.length < min || args.length > v.ps.length) fail(`this lambda takes ${v.ps.length} ${v.ps.length === 1 ? 'value' : 'values'}, but ${args.length} ${args.length === 1 ? 'is' : 'are'} given`, node); if (!v.ret) fail('a lambda with an auto return type can’t call itself before its first return', node); return v }
    if (l.generic && args.length !== n.params.length) fail(`this lambda takes ${n.params.length} values, but ${args.length} are given`, node)
    return within({ ...l.cx, scopes: [...l.cx.scopes, new Map()], fn: newFn({ l, up: l.up, name: l.name, static: l.up.static, cv: l.up.cv, inTemplate: l.up.inTemplate }), caught: null }, () => {
      const ps = n.params.map((p, i) => {
        const t = type(p.typ)
        if (!hasAuto(t)) return t.k === 'a' ? P(t.of) : t
        const a = args[i]
        if (t.k === 'r' && t.rv) return a.lv ? { k: 'r', of: a.t } : { k: 'r', of: a.t, rv: true }
        return auto(t, a, n)
      })
      const k = ps.map(key).join()
      const old = l.variants.find(v => v.key === k)
      if (old) { if (!old.ret) fail('a lambda with an auto return type can’t call itself before its first return', node); return old }
      const v = { key: k, k: l.variants.length, ps, ret: n.returns ? type(n.returns) : null }
      l.variants.push(v)
      cx.fn.ret = v.ret
      cx.fn.auto = !v.ret
      cx.fn.onRet = t => { v.ret = t }
      for (const [name, c] of l.inits) declare(name, n.mutable ? c.t : constant(c.t), n, { js: c.js })
      const kept = source
      const [names, body] = frame(l.name, n.params, ps, n.body)
      source = kept
      v.ret = cx.fn.ret || VOID
      v.js = `(${names})=>{${body}}`
      l.settle?.()
      return v
    })
  }

  // ---- functions
  // Parameters and body, with the recording around them.
  function frame (name, params, ps, body, before = '') {
    const names = params.map((p, i) => { const v = declare(p.name, ps[i], p); return v })
    const heads_ = names.map(handle).join('')
    let js = before + block(body.body, true)
    for (const v of names) if (v.t.k !== 'r' && drops(v.t)) js = guard(v, js)
    if (!isVoid(cx.fn.ret || VOID) && cx.fn.name !== 'main') js += `$crash(${q(`${cx.fn.name} ended without returning a value`)});`
    const lets = cx.fn.temps.length ? `let ${cx.fn.temps.join()};` : ''
    return [names.map(v => v.js).join(), lets + heads_ + (recording ? `__in(${q(name)});try{${js}}finally{__out()}` : js)]
  }
  function run (m) {
    if (typeof m === 'function') return m()
    if (m.ran) return
    m.ran = true
    sign(m)
    if (!m.body) return
    const kept = [recording, source, boxes]
    ;[recording, source, boxes] = [!m.prelude, m.prelude || code, false]
    within({ cls: m.cls, env: { types: new Map(), values: new Map(), up: m.env }, scopes: [new Map()], prelude: m.prelude, caught: null, fn: newFn({ name: m.kind === 'constructor' ? m.cls.name : m.name === '~' ? '~' + m.cls.name : m.name, static: m.static, cv: m.cv, ret: m.ret, auto: m.ret === null, inTemplate: m.inTemplate, m }) }, () => {
      m.busy = m.ret === null
      cx.fn.onRet = t => { m.ret = t; m.busy = false }
      let before = ''
      if (m.kind === 'constructor') {
        const mine = m.params.map((p, i) => declare(p.name, m.ps[i], p))
        before = startOf(m)
        cx.scopes.at(-1).clear()
        mine.forEach((v, i) => { m.params[i] = { ...m.params[i], js: v.js } })
      }
      const [names, body] = m.kind === 'constructor' ? (() => { const vs = m.params.map((p, i) => declare(p.name, m.ps[i], p, { js: p.js })); const holes_ = vs.map(handle).join(''); const js = before + block(m.body.body, true); const lets = cx.fn.temps.length ? `let ${cx.fn.temps.join()};` : ''; return [vs.map(v => v.js).join(), `${lets}${holes_}${recording ? `__in(${q(m.cls.name)});try{${js}}finally{__out()}` : js}return this;`] })() : frame(cx.fn.name, m.params, m.ps, m.body)
      if (m.ret === null) m.ret = cx.fn.ret || VOID
      m.busy = false
      code_.push(m.cls && !m.static ? `${m.cls.js}.prototype.${m.js}=function(${names}){${body}};` : `function ${m.js}(${names}){${body}}`)
    })
    ;[recording, source, boxes] = kept
  }
  // What a constructor sets before its body runs: the parent, then every field in order.
  function startOf (m) {
    const c = m.cls
    const inits = new Map((m.inits || []).map(i => [i.name, i]))
    const own_ = inits.get(c.name)
    if (own_) { const other = choose(c.makes, list(own_.arguments), own_, `'${c.show}'`, true); use(other); return `this.${other.js}(${pass(other, list(own_.arguments), own_)});` }
    let js = ''
    js += parents(c, m.node, base => {
      const name = base.k === 'x' ? base.n : base.c.name
      const i = inits.get(name)
      inits.delete(name)
      return i
    })
    for (const f of c.fields.values()) {
      if (f.static) continue
      const i = inits.get(f.name)
      inits.delete(f.name)
      if (f.t.k === 'r') { if (!i) fail(`the reference '${f.name}' has to be set in the constructor’s list`, m.node); js += `this.${f.js}=${bind(ex(i.arguments[0]), f.t, i)};`; continue }
      js += i ? `this.${f.js}=${f.t.k === 'a' && i.arguments.length ? fromList(f.t, { t: { k: 'init' }, els: list(i.arguments) }, i) : construct(plain(f.t), list(i.arguments), i, { brace: i.brace, zero: true }).js};` : startField(f, false)
    }
    for (const i of inits.values()) fail(`member initializer '${i.name}' does not name a non-static data member or base class`, i)
    return js
  }
  // Shared (virtual) parents first, then the others in the order they are written.
  const sharedOf = c => { const out = []; const go = k => { for (const { t, shared } of k.bases) if (t.k === 'c') { go(t.c); if (shared && !out.includes(t.c)) out.push(t.c) } }; go(c); return out }
  function parents (c, node, initFor) {
    const set = base => { const i = initFor(base); return parentOf(base, i ? list(i.arguments) : [], i || node) }
    return sharedOf(c).map(b => `if($once(this,${q(b.js)})){${set({ k: 'c', c: b })}}`).join('') + c.bases.filter(b => !b.shared).map(b => set(b.t)).join('')
  }
  function parentOf (base, args, node) {
    if (base.k === 'x') return `this.n=${q(base.n)};${args.length ? `this.m=String(${borrow(args[0], STR, node)});` : ''}`
    const b = base.c
    if (!b.makes.length) return `${b.js}.prototype.$c0.call(this,false);`
    const m = choose(b.makes, args, node, `'${b.show}'`, true)
    use(m)
    const given = pass(m, args, node)
    return `${b.js}.prototype.${m.js}.call(this${given && ',' + given});`
  }
  function startField (f, zero) {
    if (f.init) return `this.${f.js}=${valueFor(f.t, f.init, f.node)};`
    return zero ? `this.${f.js}=${fresh(f.t, f.node)};` : `this.${f.js}=${unset(f.t, f.node)};`
  }
  // A variable without a value: objects start empty, plain values start unset.
  function unset (t, node) {
    if (t.k === 'a') return `$Vec.raw(${desc(t.of)},${t.len || t.n || 0}${isObj(t.of) ? `,()=>${unset(t.of, node)}` : ''})`
    if (t.k === 's' && t.n === 'array') return `$Vec.raw(${desc(t.a[0])},${t.a[1].value}${isObj(t.a[0]) ? `,()=>${unset(t.a[0], node)}` : ''})`
    if (t.k === 'c') return construct(t, [], node).js
    return isObj(t) || isSmart(t) || t.k === 'f' || (t.k === 's' && t.n === 'function') ? fresh(t, node) : 'undefined'
  }
  const blankable = t => !isObj(t) && !isSmart(t) && t.k !== 'r' && !(t.k === 's') && t.k !== 'l'
  function valueFor (t, init, node) {
    if (init.type === 'Construct' && init.declared) {
      const args = list(init.arguments)
      if (t.k === 'a') return fromList(t, { t: { k: 'init' }, els: args }, node)
      if (t.k === 'r') return bind(args[0] || fail('a reference needs something to refer to', node), t, node)
      if (init.brace && !isObj(t)) return fromList(t, { t: { k: 'init' }, els: args }, node)
      return construct(plain(t), args, init, { brace: init.brace, zero: init.brace }).js
    }
    const e = ex(init)
    if (t.k === 'a' && e.text) { const codes = [...e.text, 0]; if (codes.length > t.n) fail('this text is too long for the array', node); while (codes.length < t.n) codes.push(0); return `new $Vec(${desc(t.of)},[${codes}],true)` }
    if (t.k === 'a' && e.t.k !== 'init') fail('array initializer must be an initializer list', node)
    return conv(e, t.k === 'r' ? t : plain(t), node)
  }

  // ---- things that clean up after themselves
  const cleans = new Map()
  function drops (t) {
    if (t.k === 'c') {
      if (cleans.has(t.c)) return cleans.get(t.c)
      cleans.set(t.c, false)
      const yes = t.c.methods.has('~') || t.c.bases.some(b => b.t.k === 'c' && drops(b.t)) || [...t.c.fields.values()].some(f => !f.static && drops(f.t))
      cleans.set(t.c, yes)
      return yes
    }
    if (isSmart(t)) { if (!t.a[0].k || !drops(t.a[0])) return false; if (t.n === 'shared_ptr') fail('DOSA doesn’t run destructors through shared_ptr yet. Use unique_ptr'); return true }
    if (t.k === 'a') return drops(t.of)
    return t.k === 's' && ['vector', 'deque', 'list', 'array'].includes(t.n) && drops(t.a[0])
  }
  function dropJs (t, js) {
    if (isSmart(t)) return `$free(${js})`
    if (t.k === 'c') return `${js}.$drop()`
    return `$drops(${js},$x=>{${dropJs(t.k === 'a' ? t.of : t.a[0], '$x')}})`
  }
  function guard (v, js) { v.guarded = true; return `let ${v.js}$k=false;try{${js}}catch($e){${v.js}$k||=$quit($e);throw $e}finally{if(!${v.js}$k){${dropJs(v.t, v.js)}}}` }

  // ---- recording
  function step (node) {
    if (!recording) return ''
    const names = []
    const reads = []
    const seen = new Set()
    const add = (name, js, t) => {
      if (!name || seen.has(name) || name[0] === '$') return
      seen.add(name)
      if (!t || t.k === 'l') return
      names.push(name)
      reads.push(['char', 'uchar', 'double', 'float'].includes(t.n) && t.k === 'b' ? `$bx(${q(tag(t))},${js})` : js)
    }
    const { l } = cx.fn
    for (let i = cx.scopes.length - 1; i >= 0; i--) {
      for (const v of [...cx.scopes[i].values()].reverse()) {
        let { js, t } = v
        if (l && v.fn !== cx.fn && !v.global) { const c = l.caps.get(v); if (c) { js = c.js; if (t?.k === 'r') t = t.of } else if (l.node.all !== '&' && !l.node.captures.some(c => c.ref && c.name?.name === v.name)) continue }
        if (!t) continue
        if (t.k === 'r') { js = isObj(t.of) || t.of.cv || v.asValue || js !== v.js ? js : `$g(${js})`; t = t.of }
        add(v.name, js, t)
      }
    }
    if (cx.cls && !cx.fn.static) for (const f of allFields(cx.cls).reverse()) if (f.t.k !== 'r') add(f.name, f.static ? f.js : `this.${f.js}`, f.t)
    for (const v of globals.values()) if (v.t && v.t.k !== 'r' && v.t.k !== 'l' && !v.t.cv) add(v.name, v.js, v.t)
    const id = tables.push(names) - 1
    return `__s(${node.loc.start.line},${id},k=>${reads.map((r, i) => `k===${i}?${r}:`).join('')}void 0)`
  }
  const mark = n => { const s = step(n); return s && s + ';' }
  const checked = (test, n) => { const s = step(n); return s ? `(${s},${test})` : test }

  // ---- statements
  const block = (body, flat) => flat ? within({ env: { types: new Map(), values: new Map(), up: cx.env } }, () => statements(body)) : push(() => statements(body))
  const inner = (n, tick = '') => `{${tick}${n.type === 'BlockStatement' ? block(n.body) : block([n])}}`
  function statements (body) {
    let js = ''
    const tails = []
    for (const s of body) {
      js += statement(s)
      if (s.type !== 'VariableDeclaration' || s.mods?.has('static')) continue
      for (const d of s.declarations) {
        const v = d.id.name && cx.scopes.at(-1).get(d.id.name)
        if (v?.t && v.t.k !== 'r' && drops(v.t)) { v.guarded = true; js += `let ${v.js}$k=false;try{`; tails.unshift(`}catch($e){${v.js}$k||=$quit($e);throw $e}finally{if(!${v.js}$k){${dropJs(v.t, v.js)}}}`) }
      }
    }
    return js + tails.join('')
  }

  function bindParts (d, e, t, node) {
    const names = d.id.names
    const ref = t.k === 'r'
    const cv = (ref ? t.of.cv : t.cv) || (ref && e.t.cv)
    if (ref && !e.lv && !t.rv && !t.of.cv) fail('a non-const reference needs something that stays, not a temporary value', node)
    const p = `$b${++unique}`
    const from = e.t
    const parts = from.k === 's' && from.n === 'pair' ? from.a.map((x, i) => [i ? 'second' : 'first', x])
      : from.k === 's' && from.n === 'tuple' ? from.a.map((x, i) => [`v[${i}]`, x, i, 'v'])
        : from.k === 'a' || (from.k === 's' && from.n === 'array') ? Array.from({ length: from.k === 'a' ? from.n : from.a[1].value }, (_, i) => [`a[${i}]`, itemOf(from), i, 'a'])
          : from.k === 'c' ? allFields(from.c).filter(f => !f.static).map(f => [f.js, f.t]) : fail(`cannot decompose type '${show(from)}'`, node)
    if (parts.length !== names.length) fail(`type '${show(from)}' decomposes into ${parts.length} ${parts.length === 1 ? 'element' : 'elements'}, but ${names.length} ${names.length === 1 ? 'name was' : 'names were'} provided`, node)
    names.forEach((n, i) => {
      const [path, x, at, list] = parts[i]
      const js = `${p}.${path}`
      declare(n.name, cv || (from.keyed && ref && !i) ? constant(x) : x, n, { js, part: list ? `$E(${p}.${list},${at})` : `$E(${p},${q(path)})` })
    })
    return `const ${p}=${ref ? e.js : own(e)};`
  }

  function declaration (d, n, mods) {
    if (d.id.type === 'ArrayPattern') { const t = type(d.typ); return bindParts(d, ex(d.init), t, d) }
    const name = d.id.name
    if (d.init?.type === 'ArrowFunctionExpression') d.init.name = name
    let t = within({ vla: true }, () => typeFor(d.typ, d))
    if (isVoid(t)) fail(`variable has incomplete type 'void'`, d)
    const isStatic = mods?.has('static')
    const v = declare(name, null, d)
    let js
    if (hasAuto(t) || t.k === 'open') {
      if (!d.init) fail(t.k === 'open' ? `'${t.n}' needs its types in < >, such as ${t.n}<int>` : `declaration of variable '${name}' with deduced type 'auto' requires an initializer`, d)
      ;[t, js] = deduced(t, d)
    } else {
      if (t.k === 'a' && t.n === null && !t.len) { if (!d.init) fail(`definition of variable with array type needs an explicit size or an initializer`, d); t = sized(t, d.init) }
      if (t.k === 'c' && !t.c.done) fail(`variable has incomplete type '${show(t)}'`, d)
      v.t = t
      if (d.init) js = valueFor(t, d.init, d)
      else {
        if (t.k === 'r') fail(`declaration of reference variable '${name}' requires an initializer`, d)
        if (t.cv && !isObj(t)) fail(`default initialization of an object of const type '${show(t)}'`, d)
        js = isStatic ? fresh(t, d) : unset(t, d)
        if (js === 'undefined') v.blank = true
      }
    }
    v.t = t
    if (t.k === 'r' && t.rv) { v.asValue = !isObj(t.of); v.t = t.of; if (v.asValue) v.asValue = false }
    if (t.cv && !isObj(t) && d.init) { const e = attempt(() => { const x = d.init.declared ? ex(d.init.arguments[0]) : ex(d.init); return x.value !== undefined && isB(x.t) && isB(t) ? { x } : null }); if (e?.x) { const c = cast(plain(t), e.x, d); if (c.value !== undefined) v.value = c.value } }
    if (isStatic) { heads.push(v.js, v.js + '$i'); v.global = true; return `if(!${v.js}$i){${v.js}$i=true;${v.js}=${js}}${handleGlobal(v)}` }
    return `let ${v.js}${js === 'undefined' ? '' : '=' + js};${handle(v)}`
  }
  const handleGlobal = v => { if (!isObj(v.t) && v.t.k !== 'r') { heads.push(`${v.js}$p`); return `${v.js}$p||=$vr(()=>${v.js},$v=>{${v.js}=$v},${q(tag(v.t))});` } return '' }
  function typeFor (ast, d) {
    if (ast.arr && ast.size) {
      const of = typeFor(ast.arr, d)
      const e = ex(ast.size)
      if (e.value === undefined || typeof e.value === 'string') { if (cx.fn.outer) fail('variable length array declaration not allowed at file scope', d); if (!isInt(asB(e.t))) fail('the size of an array has to be a whole number', d); return { k: 'a', of, n: null, len: conv(e, ULL, d) } }
      if (e.value < 0) fail(`'${d.id.name}' declared as an array with a negative size`, d)
      return { k: 'a', of, n: Number(e.value) }
    }
    return type(ast)
  }
  const sized = (t, init) => { const e = init.type === 'ArrayExpression' ? init.elements : init.declared ? init.arguments : null; const n = e ? e.length : init.kind === 'string' ? ex(init).text.length + 1 : fail('array initializer must be an initializer list', init); return { ...t, n } }
  function deduced (t, d) {
    if (t.k === 'open') { const made = d.init.type === 'Construct' ? construct(t, list(d.init.arguments), d.init, { brace: d.init.brace }) : (() => { const e = ex(d.init); const g = guess(t, [e], d); return { js: conv(e, g, d), t: g } })(); return [made.t, made.js] }
    const e = d.init.type === 'Construct' && d.init.declared ? ex(d.init.arguments[0]) : ex(d.init)
    const real = auto(t, e, d)
    const full = t.cv ? constant(real) : real
    if (full.k === 'r') { const r = full.rv && e.lv ? { k: 'r', of: full.of } : full; return [r, bind(e, r, d)] }
    if (full.k === 'l' && e.t.k === 'l') return [full, e.js]
    if (e.t.k === 'fn') return [full, callable(e, full.ps, full.ret).js]
    return [full, conv(e, plain(full), d)]
  }

  function returning (n) {
    const { fn } = cx
    const at = mark(n)
    if (fn.outer) fail("'return' has to be inside a function", n)
    if (!n.argument) { if (fn.auto) { fn.ret = VOID; fn.onRet?.(VOID); fn.auto = false } if (!isVoid(fn.ret)) fail(`non-void function '${fn.name}' should return a value`, n); return at + (fn.m?.kind === 'constructor' ? 'return this;' : 'return;') }
    const e = ex(n.argument)
    if (fn.auto) { fn.ret = decay(auto({ k: 'auto' }, e, n)); fn.auto = false; fn.onRet?.(fn.ret) } else if (fn.l && !fn.l.node.returns && !same(fn.ret, decay(e.t)) && e.t.k !== 'init') fail(`return type '${show(decay(e.t))}' must match previous return type '${show(fn.ret)}' when lambda expression has unspecified explicit return type`, n)
    const { ret } = fn
    if (isVoid(ret)) { if (!isVoid(e.t)) fail(`void function '${fn.name}' should not return a value`, n); return `${at}${e.js};return;` }
    const v = e.v
    const mine = v && v.fn === fn && !v.global && v.t.k !== 'r' && !v.part && !v.copied
    if (ret.k === 'r') { if (mine) fail(`reference to stack memory associated with local variable '${v.name}' returned. The variable is gone once the function ends`, n); return `${at}return ${bind(e, ret, n)};` }
    const a = e.address
    if (a && a.fn === fn && !a.global && a.t.k !== 'r') fail(`address of stack memory associated with local variable '${a.name}' returned. The variable is gone once the function ends`, n)
    if (mine && (isObj(ret) || isSmart(ret)) && same(e.t, ret)) return `${at}return ${v.guarded || drops(v.t) ? `(${v.js}$k=true,${v.js})` : v.js};`
    return `${at}return ${conv(mine && isSmart(e.t) ? { ...e, lv: false } : e, plain(ret), n)};`
  }

  function eachOf (n) {
    const d = n.left.declarations[0]
    const e = ex(n.right)
    const from = e.t.k === 'init' ? { js: construct(S('vector', decay(e.els[0]?.t || INT)), e.els, n, { brace: true }).js, t: S('vector', decay(e.els[0]?.t || INT)), lv: true } : e
    const { t } = from
    const id = ++unique
    const [a, i] = [`$a${id}`, `$i${id}`]
    return push(() => {
      let head
      let item
      if (t.k === 'a' || (t.k === 's' && SEQS.has(t.n) && t.n !== 'bitset')) {
        const of = t.cv ? constant(itemOf(t)) : itemOf(t)
        head = `const ${a}=${from.js}.a,${a}n=${a}.length;for(let ${i}=0;${i}<${a}n;${i}++)`
        item = { js: `$ei(${a},${i})`, t: of, lv: true, ref: () => `$E(${a},${i})` }
      } else if (t.k === 's' && ['list', 'set', 'map', 'multiset', 'multimap', 'unordered_map', 'unordered_set', 'unordered_multiset'].includes(t.n)) {
        const of = itemOf(t)
        const pairs = t.n.endsWith('map')
        head = `const ${a}=${from.js};for(let ${i}=${a}.begin(),${a}n=${a}.end();!$same(${i},${a}n);${i}=${i}.add(1))`
        item = { js: `$g(${i})`, t: pairs ? { ...of, keyed: true, cv: t.cv } : t.n === 'list' && !t.cv ? of : constant(of), lv: true, ref: () => i }
      } else if (t.k === 'c' && methods(t.c, 'begin').length) {
        const go = name => invoke({ js: '', t: { k: 'fn', name, list: methods(t.c, name), on: a }, on: { t } }, [], n)
        const b = go('begin')
        const end = go('end')
        const it = { js: i, t: decay(b.t), lv: true, set: x => `${i}=${x}`, ref: () => fail('this iterator can’t be used here', n) }
        head = `const ${a}=${from.js};for(let ${i}=${b.js},${a}n=${end.js};${oper('!=', it, { ...it, js: a + 'n' }, n).js};${step1(it, { drop: true, loc: n.loc }, '++', false).js})`
        item = behind(it, n)
      } else fail(`invalid range expression of type '${show(t)}'; no viable 'begin' function available`, n)
      let bindJs
      if (d.id.type === 'ArrayPattern') bindJs = bindParts(d, item, type(d.typ), n)
      else {
        const vt = auto(type(d.typ), item, n)
        const full = d.typ.cv ? constant(vt) : vt
        const real = full.k === 'r' && full.rv ? { k: 'r', of: item.t } : full.k === 'r' && item.t.cv && hasAutoAst(d.typ) ? { k: 'r', of: item.t } : full
        const v = declare(d.id.name, real, n)
        bindJs = `let ${v.js}=${conv(item, real.k === 'r' ? real : plain(real), n)};${handle(v)}`
      }
      const body = inner(n.body, bindJs + mark(n))
      return `{${head}${body}}`
    })
  }

  function statement (n) {
    at = n
    switch (n.type) {
      case 'EmptyStatement': return ';'
      case 'BlockStatement': return `{${block(n.body)}}`
      case 'ClassDeclaration': case 'EnumDeclaration': case 'TypeAlias': case 'FunctionDeclaration':
        if (n.type === 'FunctionDeclaration') fail('a function can’t be written inside another function. Use a lambda', n)
        register(n, cx.env, null)
        return ''
      case 'VariableDeclaration': return mark(n) + n.declarations.map(d => declaration(d, n, n.mods)).join('')
      case 'ExpressionStatement': {
        const at = mark(n)
        n.expression.drop = true
        const e = ex(n.expression)
        if (['fn', 'std', 'man', 'helper'].includes(e.t.k)) fail(e.t.k === 'fn' ? `'${e.t.name}' is only named here, not called. Add brackets: ${e.t.name}()` : 'this does nothing by itself', n)
        return `${at}${!e.lv && isObj(e.t) && drops(e.t) ? dropJs(e.t, e.js) : e.js};`
      }
      case 'IfStatement': return push(() => {
        const init = n.init ? statement(n.init) : ''
        if (n.test.type === 'VariableDeclaration') { const js = init + statement(n.test); const v = cx.scopes.at(-1).get(n.test.declarations[0].id.name); return `{${js}if(${toBool(local(v, v.t, n), n)})${inner(n.consequent)}${n.alternate ? 'else' + inner(n.alternate) : ''}}` }
        const js = `${mark(n)}if(${truth(n.test)})${inner(n.consequent)}${n.alternate ? 'else' + inner(n.alternate) : ''}`
        return init ? `{${init}${js}}` : `${js}\n`
      })
      case 'WhileStatement': return push(() => {
        if (n.test.type === 'VariableDeclaration') { const js = statement(n.test); const v = cx.scopes.at(-1).get(n.test.declarations[0].id.name); return `for(;;){${js}if(!(${toBool(local(v, v.t, n), n)}))break;${inner(n.body)}}` }
        return `while(${checked(truth(n.test), { loc: n.test.loc })})${inner(n.body)}`
      })
      case 'DoWhileStatement': { const body = inner(n.body); return `do${body}while(${checked(truth(n.test), { loc: n.test.loc })});` }
      case 'ForStatement': return push(() => {
        let init = ''
        if (n.init) {
          if (n.init.type === 'VariableDeclaration') init = n.init.declarations.map(d => declaration(d, n.init)).join('')
          else { n.init.drop = true; init = ex(n.init).js + ';' }
        }
        const test = n.test ? checked(truth(n.test), { loc: n.test.loc }) : ''
        if (n.update) n.update.drop = true
        const update = n.update ? ex(n.update).js : ''
        return `{${init}for(;${test};${update})${inner(n.body, n.test ? '' : mark(n))}}`
      })
      case 'ForOfStatement': return eachOf(n)
      case 'ReturnStatement': return returning(n)
      case 'BreakStatement': return `${mark(n)}break;`
      case 'ContinueStatement': return `${mark(n)}continue;`
      case 'ThrowStatement': { const at = mark(n); return `${at}${thrown(n.argument)};` }
      case 'SwitchStatement': return push(() => {
        const at = mark(n)
        const e = ex(n.discriminant)
        if (!isInt(asB(e.t)) && e.t.k !== 'e') fail(`statement requires expression of integer type ('${show(e.t)}' invalid). switch works on whole numbers, characters and enums`, n)
        const seen = new Set()
        const cases = n.cases.map(c => {
          let head = 'default:'
          if (c.test) {
            const v = ex(c.test)
            if (v.value === undefined) fail('a case has to be a fixed value', c)
            if (seen.has(v.value)) fail(`duplicate case value '${source.slice(c.test.start, c.test.end)}'`, c)
            seen.add(v.value)
            head = `case ${e.t.k === 'e' ? conv(v, e.t, c) : num(v.js, asB(v.t).n, asB(e.t).n, v.value)}:`
          }
          return head + statements(c.consequent)
        })
        return `${at}switch(${e.js}){${cases.join('')}}`
      })
      case 'TryStatement': {
        const body = block(n.block.body)
        const id = ++unique
        const [e, c] = [`$e${id}`, `$c${id}`]
        let js = ''
        for (const h of n.handlers) {
          js += push(() => {
            const t = h.typ && type(h.typ)
            const of = t && (t.k === 'r' ? t.of : t)
            const test = !of ? 'true' : of.k === 'x' ? `$isa(${c}.value,${q(of.n)})` : of.k === 'c' ? `$kin(${c}.value,${of.c.js})` : `${c}.key===${q(isC(of) ? 'char*' : key(plain(of)))}`
            const v = h.param && declare(h.param.name, t.k === 'r' ? (isObj(of) ? t : of) : t, h)
            return `if(${test}){${v ? `let ${v.js}=${t.k === 'r' ? `${c}.value` : `$cp(${c}.value)`};${handle(v)}` : ''}${within({ caught: c }, () => mark(h) + block(h.body.body))}}else `
          })
        }
        return `${mark(n)}try{${body}}catch(${e}){const ${c}=$caught(${e});${js}throw ${e}}`
      }
    }
    return fail('DOSA can’t read this statement', n)
  }

  // ---- classes, enums and names for types
  function register (n, env, outer_) {
    if (n.type === 'TypeAlias') { env.types.set(n.id.name, n.template ? { alias: n.typ, tparams: n.template, env } : { t: within({ env }, () => type(n.typ)) }); return }
    if (n.type === 'EnumDeclaration') {
      const e = { id: ++unique, name: n.id?.name || '(unnamed enum)', strict: n.strict, items: new Map() }
      const t = { k: 'e', e }
      if (n.id) env.types.set(n.id.name, { t })
      let next = 0
      within({ env }, () => { for (const i of n.items) {
        const v = i.value ? number(i.value, i.name) : next
        const item = { js: v < 0 ? `(${v})` : String(v), t, value: v }
        next = v + 1
        e.items.set(i.name.name, item)
        ;(env.values ||= new Map()).set(n.strict ? `${e.name}::${i.name.name}` : i.name.name, item)
      } })
      return
    }
    const name = n.id.name
    const old = env.types.get(name)?.decl
    if (old && !old.node.forward && !n.forward) fail(`redefinition of '${name}'`, n)
    if (old && n.forward) return
    const decl = old || { name, env, outer: outer_, made: new Map() }
    decl.node = n
    decl.tparams = n.template || decl.tparams || null
    decl.prelude = cx.prelude
    env.types.set(name, { decl })
    if (decl.tparams) return
    decl.c ||= shell(decl, [])
    if (!n.forward) build_(decl.c)
  }
  function shell (decl, args) {
    const id = ++unique
    const c = { id, js: `C$${/^\w+$/.test(decl.name) ? decl.name : 'x'}$${id}`, name: decl.name, show: decl.name + (args.length ? `<${args.map(a => a.k ? show(a) : a.value).join(', ')}>` : ''), decl, args, outer: decl.outer, fields: new Map(), methods: new Map(), makes: [], friends: new Set(), base: null, bases: [], twins: null, done: false }
    c.env = { types: new Map(), values: new Map(), up: decl.env, cls: c }
    ;(decl.tparams || []).forEach((p, i) => c.env.types.set(p.name, args[i].k ? { t: args[i] } : { constant: args[i].value }))
    return c
  }
  function instance (decl, args, node) {
    const all = [...args]
    if (args.length > decl.tparams.length) fail(`too many template arguments for '${decl.name}'`, node)
    decl.tparams.forEach((p, i) => { if (i >= all.length) { if (!p.def) fail(`too few template arguments for '${decl.name}'`, node); all.push(p.def.value ? { value: number(p.def) } : type(p.def)) } })
    const k = all.map(a => a.k ? key(a) : a.value).join()
    if (decl.made.has(k)) return decl.made.get(k)
    if (decl.node.forward) fail(`implicit instantiation of undefined template '${decl.name}'`, node)
    if (decl.made.size > 60) fail(`'${decl.name}' keeps asking for new versions of itself`, node)
    const c = shell(decl, all)
    decl.made.set(k, c)
    build_(c)
    return c
  }
  function makeM (n, c, env) {
    const ctor = n.kind === 'constructor'
    const name = c ? (n.key || n.id).name : n.id.name
    const id = ++unique
    return { id, name, node: n, kind: n.kind, params: [...n.params], body: n.body, returns: n.returns, env, cls: c, static: !!n.static || !c, virtual: c ? !!n.virtual : undefined, pure: n.pure, override: n.override, cv: n.cv, explicit: n.explicit, access: n.access || 'public', tparams: n.template || null, inits: n.inits, defaulted: n.defaulted, deleted: n.deleted, prelude: cx.prelude, at: n.start, inTemplate: !!(n.template || c?.decl.tparams), js: ctor ? `$c${id}` : name === '~' ? '$d' : `${name.replace(/\W+/g, '_')}$${id}` }
  }
  function build_ (c) {
    const { node: n, prelude } = c.decl
    const later = []
    within({ cls: c, env: c.env, scopes: [], fn: outer, prelude }, () => {
      for (const b of n.bases || []) {
        const t = type(b)
        if (t.k === 'c' && !t.c.done) fail(`base class has incomplete type`, n)
        if (t.k !== 'c' && t.k !== 'x') fail(`DOSA can’t build a class on '${show(t)}'`, n)
        if (c.bases.some(o => key(o.t) === key(t))) fail(`base class '${show(t)}' specified more than once as a direct base class`, n)
        c.bases.push({ t, shared: b.shared })
      }
      // JavaScript classes have one parent, so the first one leads. An error type has to lead if there is one.
      c.base = (c.bases.find(b => b.t.k === 'x' || excOf(b.t.c)) || c.bases[0])?.t
      if (c.bases.length > 1) {
        const met = new Map()
        const go = k => { for (const { t, shared } of k.bases) if (t.k === 'c') { if (met.has(t.c)) { if (!shared || !met.get(t.c)) fail(`'${c.name}' gets two copies of '${t.c.show}', one through each parent. Write “virtual public ${t.c.show}” in the classes between them, so they share one`, n); continue } met.set(t.c, !!shared); go(t.c) } }
        go(c)
      }
      for (const m of n.body.body) {
        if (['ClassDeclaration', 'EnumDeclaration', 'TypeAlias'].includes(m.type)) { register(m, c.env, c); continue }
        if (m.type === 'FieldDeclaration') {
          for (const d of m.declarations) {
            const t = type(d.typ)
            const name = d.id.name
            const st = m.mods?.has('static')
            if (c.fields.has(name)) fail(`duplicate member '${name}'`, d)
            if (t.k === 'auto') fail("'auto' is not allowed in a class member", d)
            if (!st && t.k === 'c' && !t.c.done) fail(`field has incomplete type '${show(t)}'`, d)
            const f = { name, t, init: d.init, node: d, static: st, access: m.access, cls: c, mutable: m.mods?.has('mutable'), js: st ? `${c.js}$${name}` : (several || fieldOf(c, name) || ['constructor', 'prototype', '__proto__', 'n', 'm'].includes(name)) ? `${name}$${++unique}` : name }
            c.fields.set(name, f)
            if (st) { heads.push(f.js); if (d.init && t.cv && isB(t)) { const v = attempt(() => { const e = ex(d.init.declared ? d.init.arguments[0] : d.init); return e.value !== undefined ? { v: cast(plain(t), e, d).value } : null }); if (v?.v !== undefined) f.value = v.v } later.push(f) }
          }
          continue
        }
        if (m.type !== 'MethodDefinition') continue
        if (m.friend) { c.friends.add(m.key.name); addFunction({ ...m, id: m.key, friend: false }, c.env, m.template); continue }
        const f = makeM(m, c, c.env)
        if (m.kind === 'constructor') {
          const same_ = f.params.length === 1 && !f.tparams && (() => { const t = m.params[0].typ; return t.ref && t.ref.n === c.name })()
          if (same_) { c.onlyCopies ??= true; const rv = m.params[0].typ.rv; if (f.deleted && !rv) c.noCopy = true; if (f.defaulted || f.deleted) continue; if (rv) c.mover = f; else c.copier = f } else { c.onlyCopies = false; if (f.defaulted) { f.js = '$c0'; f.used = true } }
          c.makes.push(f)
          continue
        }
        if (f.name === '~' && f.defaulted) continue
        if (f.name === 'operator=' && f.deleted) c.noAssign = true
        ;(c.methods.get(f.name) || c.methods.set(f.name, []).get(f.name)).push(f)
      }
    })
    if (c.onlyCopies) c.onlyCopies = c.makes.length === 0 ? false : true
    const user = c.makes.filter(m => m !== c.copier && m !== c.mover && m.js !== '$c0')
    const plainMade = !c.makes.length || c.makes.some(m => m.js === '$c0')
    for (const f of c.fields.values()) f.blank = !f.static && !f.init && blankable(f.t) && (plainMade || !user.every(m => m.inits?.some(i => i.name === f.name || i.name === c.name)))
    c.done = true
    const mine = [...c.fields.values()].filter(f => !f.static)
    const names = allFields(c).filter(f => !f.static)
    const exc = excOf(c)
    classJs.push(`class ${c.js} extends ${c.base?.k === 'c' ? c.base.c.js : c.base ? '$ObjX' : '$Obj'}{}${c.js}.$name=${q(c.show)};${c.js}.$names=${q(names.map(f => f.js))};${c.js}.$tags=${q(names.map(f => tag(f.t.k === 'r' ? f.t.of : f.t)))};${c.js}.$own=${q(names.filter(f => isObj(f.t)).map(f => f.js))};${c.js}.$links=${q(names.filter(f => pointee(f.t)?.c === c).map(f => f.js))};`)
    if (c.decl.prelude && c.name === 'optional') classJs.push(`${c.js}.prototype.$view=function(){return this.on?{only:[${q(tag(c.args[0]))},this.kept]}:{p:'empty'}};${c.js}.$opt=()=>${desc(c.args[0])};`)
    if (exc) classJs.push(`${c.js}.prototype.$exc=function(){return ${q(exc)}};`)
    // Bodies wait until everything has been declared.
    queue.push(() => {
      const kept = [recording, source]
      ;[recording, source] = [false, prelude || code]
      within({ cls: c, env: { types: new Map(), values: new Map(), up: c.env }, scopes: [new Map()], prelude, fn: newFn({ name: c.name }) }, () => {
        const parent = plainMade ? parents(c, c.decl.node, () => null) : ''
        const fields = zero => mine.map(f => f.t.k === 'r' ? '' : startField(f, zero)).join('')
        if (plainMade) { const [b, z] = [fields(false), fields(true)]; code_.push(`${c.js}.prototype.$c0=function(zero){${cx.fn.temps.length ? `let ${cx.fn.temps};` : ''}${parent}${b === z ? b : `if(zero){${z}}else{${b}}`}return this};`) }
        if (c.copier) { use(c.copier); code_.push(`${c.js}.prototype.$copy=function(){return new ${c.js}().${c.copier.js}(this)};`) }
        if (c.mover) { use(c.mover); code_.push(`${c.js}.prototype.$take=function(){return new ${c.js}().${c.mover.js}(this)};`) }
        if (drops({ k: 'c', c })) { const d = c.methods.get('~')?.[0]; code_.push(`${c.js}.prototype.$drop=function(inner){${d ? `${c.js}.prototype.$d.call(this);` : ''}${[...mine].reverse().filter(f => drops(f.t)).map(f => dropJs(f.t, `this.${f.js}`) + ';').join('')}${[...c.bases].reverse().filter(b => !b.shared && b.t.k === 'c' && drops(b.t)).map(b => `${b.t.c.js}.prototype.$drop.call(this,true);`).join('')}${(x => x && `if(!inner){${x}}`)(sharedOf(c).reverse().filter(b => drops({ k: 'c', c: b })).map(b => `${b.js}.prototype.$drop.call(this,true);`).join(''))}};`) }
        const w = methods(c, 'what').find(m => m.cls === c)
        if (w && exc) { use(w); code_.push(`${c.js}.prototype.$what=function(){return this.${w.js}()};`) }
      })
      ;[recording, source] = kept
    })
    for (const f of later) queue.unshift(() => within({ cls: c, env: { types: new Map(), values: new Map(), up: c.env }, scopes: [new Map()], prelude, fn: outer }, () => { if (f.init || !f.outside) statics.push(`${f.js}=${f.init ? valueFor(f.t, f.init, f.node) : fresh(f.t, f.node)};`) }))
    for (const m of [...[...c.methods.values()].flat(), ...c.makes]) if (!m.tparams && (!c.decl.tparams || m.virtual || m.name === '~' || m === c.copier)) queue.push(() => use(m))
    classList.push(c)
  }
  const statics = []

  function addFunction (n, env, template) {
    const f = makeM({ ...n, template: template || n.template }, null, env)
    f.static = true
    if (n.friend === false && !n.body) return
    const all = functions.get(f.name) || functions.set(f.name, []).get(f.name)
    // A first line without a body, and the full function later on, are one function.
    const twin = all.find(o => o.params.length === f.params.length && !o.tparams === !f.tparams && (o.tparams ? o.params.every((p, i) => shape(p.typ) === shape(f.params[i].typ)) : attempt(() => sign(o).ps.map(key).join() === sign(f).ps.map(key).join() ? { yes: 1 } : null)?.yes))
    if (twin) {
      if (twin.body && f.body) fail(`redefinition of '${f.name}'`, n)
      if (f.body) { const defaults = twin.params; f.params = f.params.map((p, i) => p.init ? p : { ...p, init: defaults[i].init }); Object.assign(twin, { ...f, js: twin.js, at: twin.at, ps: null, ret: undefined }) }
      return
    }
    all.push(f)
    if (!f.tparams) queue.push(() => { if (f.body || twin?.body) use(f) })
  }
  const shape = t => !t ? '' : t.ref ? shape(t.ref) + '&' : t.ptr ? shape(t.ptr) + '*' : t.n + (t.a || []).map(x => x.value ? '#' : shape(x))
  // void Stack::push(int x) { ... }, written after the class.
  function outsideBody (n) {
    const hit = findType(n.owner)
    if (!hit?.decl) fail(`use of undeclared identifier '${n.owner}'`, n)
    const { decl } = hit
    if (n.type === 'VariableDeclaration') { for (const d of n.declarations) { if (decl.tparams) { const own = decl.node.body.body.flatMap(b => b.declarations || []).find(x => x.id?.name === d.id.name); if (own) { own.init = d.init; own.outside = true; continue } } const f = decl.c?.fields.get(d.id.name) || fail(`no member named '${d.id.name}' in '${n.owner}'`, d); f.init = d.init; f.outside = false } return }
    const same_ = m => m.type === 'MethodDefinition' && m.key.name === n.id.name && m.kind === n.kind && m.params.length === n.params.length && !m.cv === !n.cv
    const all = decl.node.body.body.filter(same_)
    const m = all.length > 1 ? all.find(m => m.params.every((p, i) => shape(p.typ) === shape(n.params[i].typ))) : all[0]
    if (!m) fail(`out-of-line definition of '${n.id.name === '~' ? '~' + n.owner : n.id.name}' does not match any declaration in '${n.owner}'`, n)
    if (m.body) fail(`redefinition of '${n.id.name}'`, n)
    const params = n.params.map((p, i) => ({ ...p, init: m.params[i].init }))
    Object.assign(m, { body: n.body, params, inits: n.inits })
    const names = decl.tparams && n.template ? decl.tparams.map((p, i) => [n.template[i]?.name, p.name]).filter(([a, b]) => a && a !== b) : []
    for (const c of decl.c ? [decl.c] : decl.made.values()) for (const f of [...[...c.methods.values()].flat(), ...c.makes]) if (f.node.start === m.start && f.name === n.id.name) Object.assign(f, { body: n.body, params: [...params], inits: n.inits, ps: null, ret: undefined })
    if (names.length) decl.renames = names
  }

  // ---- ready-made functions
  const BARE = new Set('__filled printf scanf getchar puts putchar abs labs llabs fabs sqrt cbrt pow floor ceil round trunc log log2 log10 exp sin cos tan asin acos atan atan2 fmod hypot isalpha isdigit isalnum isspace isupper islower ispunct isxdigit toupper tolower atoi atof strlen strcmp strcpy strcat strncpy memset memcpy rand srand time clock assert exit malloc free lround llround isnan isinf __gcd __builtin_popcount __builtin_popcountll __builtin_clz __builtin_ctz __builtin_clzll __builtin_ctzll'.split(' '))
  const arity = (args, min, max, name, n) => { if (args.length < min || args.length > max) fail(`no matching function for call to '${name}': it takes ${min === max ? min : `${min} to ${max}`} ${max === 1 ? 'value' : 'values'}, but ${args.length} ${args.length === 1 ? 'is' : 'are'} given`, n) }
  const lessOf = (t, f, n) => f ? callable(f, [t, t], BOOL).js : (needCompare(t, '<', n), functor('less', t))
  const eqOf = (t, n) => needCompare(t, '==', n)
  const mathOf = (name, js, two) => (args, n) => {
    arity(args, two ? 2 : 1, two ? 2 : 1, name, n)
    for (const a of args) if (!isB(asB(a.t))) fail(`no matching function for call to '${name}' with '${show(a.t)}'`, n)
    const f = args.every(a => a.t.n === 'float')
    const r = js(...args.map(a => num(a.js, asB(a.t).n, 'double', a.value)))
    return { js: f ? `$fr(${r})` : r, t: f ? FLOAT : DOUBLE }
  }
  const extreme = (name, flip) => (args, n, targs) => {
    arity(args, 1, 3, name, n)
    const pick = flip ? '$min' : '$max'
    if (args[0].t.k === 'init' || (args.length === 1 && args[0].t.k === 's')) {
      const els = args[0].els
      if (!els?.length) fail(`no matching function for call to '${name}'`, n)
      const t = targs?.[0] || decay(els[0].t)
      for (const e of els) if (!targs && !same(decay(e.t), t)) fail(`no matching function for call to '${name}': the values are both '${show(t)}' and '${show(decay(e.t))}'. Make them one type`, n)
      return { js: `[${els.map(e => conv(e, t, n))}].reduce((a,b)=>${pick}(a,b,${lessOf(t, args[1], n)}))`, t }
    }
    arity(args, 2, 3, name, n)
    const [a, b] = args
    const t = targs?.[0] || decay(a.t)
    if (!targs && !same(t, decay(b.t))) fail(`no matching function for call to '${name}': one value is '${show(t)}' and the other is '${show(decay(b.t))}'. Make them one type, for example with ${name}<${show(isB(t) && isB(b.t) ? B(usual(t.n, b.t.n)) : t)}>(...)`, n)
    const value = typeof a.value === 'number' && typeof b.value === 'number' && !args[2] ? (flip ? Math.min(a.value, b.value) : Math.max(a.value, b.value)) : undefined
    if (isB(t) && !args[2]) return { js: value !== undefined ? (value < 0 ? `(${lit(value)})` : lit(value)) : t.n === 'int' || t.n === 'char' || t.n === 'uint' ? `Math.${flip ? 'min' : 'max'}(${conv(a, t, n)},${conv(b, t, n)})` : `${pick}n(${conv(a, t, n)},${conv(b, t, n)})`, t, value }
    const lt = lessOf(t, args[2], n)
    return { js: `${pick}(${borrow(a, t, n)},${borrow(b, t, n)},${lt})`, t, lv: isObj(t) }
  }
  // Each algorithm: what it takes, then what it gives back.
  // b, e a range; c, d a second range; o where to write; l an order; v an item; V a total; f a test on an item; g any function; q an equality; k a count; ? means it can be left out.
  const ALGOS = {
    sort: 'b e l?=void!', stable_sort: 'b e l?=void!sort', partial_sort: 'b c e l?=void!', nth_element: 'b c e l?=void!', is_sorted: 'b e l?=bool', reverse: 'b e=void', rotate: 'b c e=b',
    max_element: 'b e l?=b', min_element: 'b e l?=b', minmax_element: 'b e l?=bb', find: 'b e v=b', find_if: 'b e f=b', find_if_not: 'b e f=b', count: 'b e v=LL', count_if: 'b e f=LL', all_of: 'b e f=bool', any_of: 'b e f=bool', none_of: 'b e f=bool',
    for_each: 'b e G=void', lower_bound: 'b e v l?=b', upper_bound: 'b e v l?=b', equal_range: 'b e v l?=bb', binary_search: 'b e v l?=bool', accumulate: 'b e V A?=V', partial_sum: 'b e o A?=o', inner_product: 'b e c V=V', iota: 'b e v=void', fill: 'b e v=void', fill_n: 'b k v=void', unique: 'b e q?=b', remove: 'b e v=b', remove_if: 'b e f=b', replace: 'b e v v=void',
    partition: 'b e f=b', stable_partition: 'b e f=b!partition', copy: 'b e o=o', copy_if: 'b e o f=o', transform: 'b e o g=o', merge: 'b e c d o l?=o', set_union: 'b e c d o l?=o', set_intersection: 'b e c d o l?=o', set_difference: 'b e c d o l?=o', equal: 'b e c=bool', next_permutation: 'b e l?=bool', prev_permutation: 'b e l?=bool', make_heap: 'b e l?=void', push_heap: 'b e l?=void', pop_heap: 'b e l?=void', distance: 'b e=LL', iter_swap: 'b c=void', swap_ranges: 'b e c=void'
  }
  function algorithm (name, spec, args, n) {
    let [takes, gives] = spec.split('=')
    let js = name
    let random = false
    if (gives.includes('!')) { const [g, other] = gives.split('!'); gives = g; js = other || name; random = !other || other === 'sort' }
    takes = takes.split(' ')
    if (name === 'transform' && args.length === 5) { takes = ['b', 'e', 'c', 'o', 'g']; js = 'transform2' }
    arity(args, takes.filter(t => !t.endsWith('?')).length, takes.length, name, n)
    const first = args[0]
    const item = itemsOf(decay(first.t))
    if (!item) fail(`no matching function for call to '${name}': it needs the start and the end of a range, such as v.begin(), v.end()`, n)
    if (takes[1] === 'e' && !same(decay(args[1].t), decay(first.t))) fail(`no matching function for call to '${name}': the start and the end of the range have different types`, n)
    if (random && steady(first.t)) fail(`invalid operands to binary expression: ${name} needs items it can jump between, and '${show(first.t.c)}' can’t do that.${first.t.c.n === 'list' ? ' Use its own sort()' : ' It is already in order or has none'}`, n)
    if (first.t.k === 'i' && ['set', 'map', 'multiset', 'unordered_set', 'unordered_map'].includes(first.t.c.n) && ['reverse', 'fill', 'unique', 'remove', 'remove_if', 'rotate', 'next_permutation'].includes(name)) fail(`${name} can’t change the items of a '${show(first.t.c)}'`, n)
    const pj = (e, t) => t.k === 'a' ? `$E(${e.js}.a,0)` : e.js
    const second = takes.includes('c') && itemsOf(decay(args[takes.indexOf('c')].t))
    let total = null
    let extra = ''
    const given = takes.map((k, i) => {
      const a = args[i]
      k = k.replace('?', '')
      if (!a) return k === 'l' ? lessOf(item, null, n) : k === 'q' ? (eqOf(item, n), '$eq') : k === 'A' ? `((a,b)=>${conv(oper('+', { js: 'a', t: total || item }, { js: 'b', t: item, lv: true }, n), total || item, n)})` : ''
      if ('becdo'.includes(k)) { if (k === 'o' && a.t.k === 'back') return a.js; if (!itemsOf(decay(a.t))) fail(`${name} needs a position here, such as v.begin()`, n); return pj(a, a.t) }
      switch (k) {
        case 'l': return callable(a, [item, item], BOOL).js
        case 'v': if (['find', 'count', 'remove', 'replace'].includes(name)) eqOf(item, n); if (['lower_bound', 'upper_bound'].includes(name) && args[3] && !same(decay(a.t), item)) return own(a); return borrow(a, item, n)
        case 'V': total = decay(a.t); return conv(a, total, n)
        case 'f': return callable(a, [item], BOOL).js
        case 'G': return callable(a, [{ k: 'r', of: item }], VOID).js
        case 'g': { const r = callable(a, takes.includes('c') ? [item, second] : [item], args[takes.indexOf('o')].t.item || itemsOf(decay(args[takes.indexOf('o')].t))); return r.js }
        case 'A': return callable(a, [total || item, item], total || item).js
        case 'q': return callable(a, [item, item], BOOL).js
        case 'k': return conv(a, LL, n)
      }
      return a.js
    })
    if (name === 'lower_bound' && args[3] && !same(decay(args[2].t), item)) given[3] = callable(args[3], [item, decay(args[2].t)], BOOL).js
    if (name === 'upper_bound' && args[3] && !same(decay(args[2].t), item)) given[3] = callable(args[3], [decay(args[2].t), item], BOOL).js
    if (name === 'inner_product') extra = `,((v,a,b)=>${conv(oper('+', { js: 'v', t: total }, oper('*', { js: 'a', t: item, lv: true }, { js: 'b', t: second, lv: true }, n), n), total, n)})`
    if (name === 'iota') extra = `,(a=>${conv(oper('+', { js: 'a', t: item }, { js: '1', t: INT, value: 1 }, n), item, n)})`
    if (name === 'for_each' && !isObj(item) && !item.cv) extra = ',true'
    if (['set_union', 'set_intersection', 'set_difference', 'equal'].includes(name)) eqOf(item, n)
    const out = `$a.${js}(${given}${extra})`
    const back = decay(first.t)
    const o = takes.indexOf('o')
    return { js: out, t: { void: VOID, bool: BOOL, LL, b: back, bb: S('pair', back, back), V: total, o: o >= 0 ? args[o].t : VOID }[gives] }
  }
  const chars1 = (name, test) => (args, n) => { arity(args, 1, 1, name, n); return { js: test(conv(args[0], INT, n)), t: INT } }
  const bitsOf = (name, js, wide) => (args, n) => { arity(args, 1, 1, name, n); return { js: js(conv(args[0], wide ? ULL : UINT, n)), t: INT } }
  const textTo = (name, kind, t) => (args, n) => { arity(args, 1, 3, name, n); const s = borrow(args[0], STR, n); return { js: args[2] ? `$base(${s},${conv(args[2], INT, n)},${q(name)})` : `$num(${s},${q(kind)},${q(name)})`, t } }
  const text = (e, n) => borrow(e, STR, n)
  const reach = (name) => (args, n) => {
    arity(args, 1, 1, name, n)
    const [a] = args
    const end = name.endsWith('end')
    if (a.t.k === 'a') return { js: `$E(${a.js}.a,${end ? a.t.n : 0})`, t: P(a.t.of) }
    return callStd(a, name, [], n, { object: {}, property: {} })
  }
  const BUILT = {
    __filled: args => ({ js: `(${args[0].js}||$crash("this optional is empty, so there is nothing to read"))`, t: VOID }),
    make_optional: (args, n) => construct({ k: 'c', c: instance(findType('optional').decl, [decay(args[0].t)], n) }, args, n),
    abs: (args, n) => { arity(args, 1, 1, 'abs', n); const t = asB(args[0].t); if (!isB(t)) fail(`no matching function for call to 'abs' with '${show(args[0].t)}'`, n); if (t.n === 'uint' || t.n === 'ull') fail("call to 'abs' is ambiguous: an unsigned value is never negative", n); const k = RANK[t.n] < 4 ? 'int' : t.n; const x = num(args[0].js, t.n, k, args[0].value); return { js: k === 'int' ? `(Math.abs(${x})|0)` : k === 'll' ? `$abs(${x})` : `Math.abs(${x})`, t: B(k) } },
    max: extreme('max'), min: extreme('min', true),
    minmax: (args, n) => { const t = decay(args[0].t); const [a, b] = [BUILT.min(args, n), BUILT.max(args, n)]; return { js: `new $Pair(${conv(a, t, n)},${conv(b, t, n)},${q([tag(t), tag(t)])})`, t: pairOf(t, t) } },
    swap: (args, n) => {
      arity(args, 2, 2, 'swap', n)
      const [a, b] = args
      if (!a.lv || !b.lv) { if (a.t.k !== 's') fail("no matching function for call to 'swap': it needs two variables, not temporary values", n) }
      if (!same(a.t, b.t)) fail(`no matching function for call to 'swap': the two values are '${show(a.t)}' and '${show(b.t)}'`, n)
      writable(a, n); writable(b, n)
      return { js: isObj(a.t) ? `$swap(${a.js},${b.js})` : `$a.iter_swap(${a.ref()},${b.ref()})`, t: VOID }
    },
    exchange: (args, n) => { const [a, b] = args; const k = temp(); writable(a, n); return { js: `(${k}=${isObj(a.t) ? `$mv(${a.js})` : a.js},${assign(a, b, n).js},${k})`, t: plain(a.t) } },
    move: (args, n) => { if (args.length === 3) return algorithm('copy', ALGOS.copy, args, n); arity(args, 1, 1, 'move', n); const [a] = args; if (isSmart(a.t) && a.set) { const k = temp(); return { js: `(${k}=${a.js},${a.set('null')},${k})`, t: plain(a.t) } } return { ...a, moved: !a.t.cv, set: null } },
    forward: (args) => ({ ...args[0] }),
    ref: args => args[0], cref: args => args[0],
    make_pair: (args, n) => { arity(args, 2, 2, 'make_pair', n); return construct(pairOf(decay(args[0].t), decay(args[1].t)), args, n) },
    make_tuple: (args, n) => construct(S('tuple', ...args.map(a => decay(a.t))), args, n),
    tie: (args) => ({ js: `$tie([${args.map(a => a.t.name === 'ignore' ? 'null' : isObj(a.t) ? `{a:[${a.js}],i:0}` : a.ref())}])`, t: { k: 'tie' }, lv: true }),
    ignore: () => fail('ignore only works inside tie(...)'),
    get: (args, n, targs) => {
      const [o] = args
      const i = targs?.[0]?.value
      if (i === undefined) fail('get needs a position, such as get<0>(t)', n)
      const { t } = o
      if (t.k === 's' && t.n === 'pair') return memberOf(o, i ? 'second' : 'first', n)
      if (t.k !== 's' || !['tuple', 'array'].includes(t.n)) fail(`no matching function for call to 'get' with '${show(t)}'`, n)
      if (t.n === 'array') return place(() => `$rx(${o.js},${i})`, t.a[0])
      if (i >= t.a.length) fail(`tuple index ${i} is out of range: it has ${t.a.length} values`, n)
      const js = `${o.js}.v[${i}]`
      return { js, t: t.cv ? constant(t.a[i]) : t.a[i], lv: o.lv, set: x => `${js}=${x}`, ref: () => `$E(${o.js}.v,${i})` }
    },
    make_unique: (args, n, targs) => { if (!targs) fail('make_unique needs its type, such as make_unique<int>(5)', n); const [t] = targs; return { js: isObj(t) ? construct(t, args, n).js : `$new(${args.length ? conv(args[0], t, n) : fresh(t)})`, t: S('unique_ptr', t) } },
    make_shared: (args, n, targs) => ({ ...BUILT.make_unique(args, n, targs), t: S('shared_ptr', targs[0]) }),
    begin: reach('begin'), end: reach('end'), rbegin: reach('rbegin'), rend: reach('rend'),
    size: (args, n) => args[0].t.k === 'a' ? { js: String(args[0].t.n), t: ULL, value: args[0].t.n } : callStd(args[0], 'size', [], n, { object: {}, property: {} }),
    ssize: (args, n) => ({ js: BUILT.size(args, n).js, t: LL }),
    next: (args, n) => ({ js: `$step(${args[0].js},${args[1] ? conv(args[1], LL, n) : 1})`, t: plain(args[0].t) }),
    prev: (args, n) => ({ js: `$step(${args[0].js},-(${args[1] ? conv(args[1], LL, n) : 1}))`, t: plain(args[0].t) }),
    advance: (args, n) => ({ js: `(${args[0].set(`$step(${args[0].js},${conv(args[1], LL, n)})`)})`, t: VOID }),
    back_inserter: (args, n) => ({ js: `$a.back(${args[0].js},"push_back")`, t: { k: 'back', item: itemOf(args[0].t) || fail('back_inserter needs a container', n) } }),
    front_inserter: args => ({ js: `$a.back(${args[0].js},"push_front")`, t: { k: 'back', item: itemOf(args[0].t) } }),
    inserter: args => ({ js: ['vector', 'string', 'deque', 'list'].includes(args[0].t.n) ? `$a.back(${args[0].js},"push_back")` : `$a.back(${args[0].js},"add_")`, t: { k: 'back', item: itemOf(args[0].t) } }),
    clamp: (args, n) => { const t = decay(args[0].t); const [v, lo, hi] = args.map(a => conv(a, t, n)); return { js: `$min($max(${v},${lo},$lt),${hi},$lt)`, t } },
    gcd: (args, n) => { arity(args, 2, 2, 'gcd', n); const t = B(usual(asB(args[0].t).n, asB(args[1].t).n)); return { js: `$gcd(${args.map(a => conv(a, t, n))})`, t } },
    lcm: (args, n) => { const g = BUILT.gcd(args, n); const [a, b] = args.map(x => ({ js: conv(x, g.t, n), t: g.t })); return arith('*', arith('/', a, g, n), b, n) },
    pow: mathOf('pow', (a, b) => `$pow(${a},${b})`, true), fmod: mathOf('fmod', (a, b) => `(${a}%${b})`, true), hypot: mathOf('hypot', (a, b) => `Math.hypot(${a},${b})`, true), atan2: mathOf('atan2', (a, b) => `Math.atan2(${a},${b})`, true), fmax: mathOf('fmax', (a, b) => `Math.max(${a},${b})`, true), fmin: mathOf('fmin', (a, b) => `Math.min(${a},${b})`, true),
    round: mathOf('round', a => `$round(${a})`),
    lround: (args, n) => ({ js: `$d2l($round(${conv(args[0], DOUBLE, n)}))`, t: LL }),
    isnan: (args, n) => ({ js: `Number.isNaN(${conv(args[0], DOUBLE, n)})`, t: BOOL }),
    isinf: (args, n) => ({ js: `$inf(${conv(args[0], DOUBLE, n)})`, t: BOOL }),
    stoi: textTo('stoi', 'int', INT), stol: textTo('stol', 'll', LL), stoll: textTo('stoll', 'll', LL), stoull: textTo('stoull', 'll', ULL), stoul: textTo('stoul', 'll', ULL), stod: textTo('stod', 'double', DOUBLE), stof: textTo('stof', 'double', FLOAT),
    to_string: (args, n) => { arity(args, 1, 1, 'to_string', n); const t = asB(args[0].t); if (!isB(t)) fail(`no matching function for call to 'to_string' with '${show(args[0].t)}'${isStr(args[0].t) || isC(args[0].t) ? '. It is already text' : ''}`, n); return { js: `$toS(${q(t.n)},${args[0].js})`, t: STR } },
    isalpha: chars1('isalpha', c => `$is.alpha(${c})`), isdigit: chars1('isdigit', c => `$is.digit(${c})`), isalnum: chars1('isalnum', c => `$is.alnum(${c})`), isspace: chars1('isspace', c => `$is.space(${c})`), isupper: chars1('isupper', c => `$is.upper(${c})`), islower: chars1('islower', c => `$is.lower(${c})`), ispunct: chars1('ispunct', c => `$is.punct(${c})`), isxdigit: chars1('isxdigit', c => `$is.xdigit(${c})`),
    toupper: chars1('toupper', c => `$is.toUpper(${c})`), tolower: chars1('tolower', c => `$is.toLower(${c})`),
    atoi: (args, n) => ({ js: `$i32($rd(new $SS(${text(args[0], n)}),"ll"))`, t: INT }),
    strlen: (args, n) => { arity(args, 1, 1, 'strlen', n); return { js: `$strlen(${conv(args[0], CSTR, n)})`, t: ULL } },
    strcmp: (args, n) => ({ js: `$cmp(${text(args[0], n)},${text(args[1], n)})`, t: INT }),
    strcpy: (args, n) => ({ js: `$cpy(${conv(args[0], P(CHAR), n)},${text(args[1], n)})`, t: P(CHAR) }),
    memset: (args, n) => { arity(args, 3, 3, 'memset', n); const [p, v, c] = args; const of = itemOf(decay(p.t)); let base = of; while (base?.k === 'a') base = base.of; if (!base || !isB(base)) fail('memset works on arrays of plain values', n); if (v.value !== 0 && v.value !== -1 && !['char', 'bool', 'uchar'].includes(base.n)) fail('memset sets every byte, so for numbers only 0 and -1 give what you expect. Use fill', n); return { js: `$memset(${conv(p, P(of), n)},${conv(v, base, n)},${conv(c, ULL, n)},${bytes(of, n)[0]})`, t: VOID } },
    rand: () => ({ js: '$rand()', t: INT }), srand: (args, n) => ({ js: `$srand(${conv(args[0], UINT, n)})`, t: VOID }), time: () => ({ js: '1700000000', t: LL }), clock: () => ({ js: '0', t: ULL }),
    printf: (args, n) => { if (!args.length || !(isC(args[0].t))) fail('printf starts with a text in quotes', n); return { js: `$print(${args[0].js},[${args.slice(1).map(a => `{v:${a.t.k === 'a' ? `$E(${a.js}.a,0)` : a.js},t:${q(isStr(a.t) ? 'text' : isC(a.t) || (a.t.k === 'a' && a.t.of.n === 'char') ? 'cstr' : a.t.k === 'b' ? a.t.n : show(a.t))}}`)}])`, t: INT } },
    scanf: (args, n) => { if (!args.length || !(isC(args[0].t))) fail('scanf starts with a text in quotes', n); return { js: `$scanf(${args[0].js},[${args.slice(1).map(a => { if (a.t.k === 'a') return `{v:$E(${a.js}.a,0),t:${q(show(a.t.of))}}`; if (a.t.k !== 'p') fail('scanf needs to know where to put the value. Write & in front of the variable', a.node || n); return `{v:${a.js},t:${q(a.t.of.k === 'b' ? a.t.of.n : show(a.t.of))}}` })}])`, t: INT } },
    getchar: () => ({ js: '$cin.get()', t: INT }),
    puts: (args, n) => ({ js: `$w($w($cout,"cstr",${conv(args[0], CSTR, n)}),"char",10)`, t: INT }),
    putchar: (args, n) => ({ js: `$w($cout,"char",${conv(args[0], INT, n)})`, t: INT }),
    getline: (args, n) => { arity(args, 2, 3, 'getline', n); if (args[0].t.k !== 'z') fail('getline reads from cin or a stringstream', n); return { js: `$line(${args[0].js},${args[1].js}${args[2] ? ',' + conv(args[2], CHAR, n) : ''})`, t: { k: 'z' }, lv: true } },
    setprecision: (args, n) => ({ js: `$m.setprecision(${conv(args[0], INT, n)})`, t: { k: 'man' } }), setw: (args, n) => ({ js: `$m.setw(${conv(args[0], INT, n)})`, t: { k: 'man' } }), setfill: (args, n) => ({ js: `$m.setfill(${conv(args[0], CHAR, n)})`, t: { k: 'man' } }),
    assert: (args, n) => ({ js: `$assert(${toBool(args[0], n)},${q(source.slice(n.arguments[0].start, n.arguments[0].end))})`, t: VOID }),
    exit: () => fail('DOSA can’t follow exit(). Use return'), malloc: (a, n) => fail('DOSA doesn’t have malloc. Use new, or a vector', n), free: (a, n) => fail('DOSA doesn’t have free. Use delete', n),
    __builtin_popcount: bitsOf('__builtin_popcount', x => `$pop(${x})`), __builtin_popcountll: bitsOf('__builtin_popcountll', x => `$pop(${x})`, true),
    __builtin_clz: bitsOf('__builtin_clz', x => `Math.clz32(${x})`), __builtin_ctz: bitsOf('__builtin_ctz', x => `$ctz(${x})`), __builtin_ctzll: bitsOf('__builtin_ctzll', x => `$ctz(${x})`, true), __builtin_clzll: bitsOf('__builtin_clzll', x => `$clz(${x})`, true)
  }
  for (const f of ['sqrt', 'cbrt', 'floor', 'ceil', 'trunc', 'log', 'log2', 'log10', 'exp', 'sin', 'cos', 'tan', 'asin', 'acos', 'atan']) BUILT[f] = mathOf(f, a => `Math.${f}(${a})`)
  BUILT.fabs = mathOf('fabs', a => `Math.abs(${a})`)
  BUILT.popcount = BUILT.__builtin_popcountll
  BUILT.llabs = BUILT.labs = BUILT.abs
  BUILT.__gcd = BUILT.gcd
  BUILT.llround = BUILT.lround
  BUILT.make_reverse_iterator = undefined
  for (const [name, spec] of Object.entries(ALGOS)) BUILT[name] = (args, n) => algorithm(name, spec, args, n)

  // ---- the whole program
  const lookFor = list => list.some(n => n.type === 'ClassDeclaration' && ((n.bases?.length > 1) || lookFor(n.body?.body || [])))
  several = lookFor(tree.body)
  for (const name of extra) { cx.prelude = NODES[name]; for (const n of parser(NODES[name]).program().body) register(n, root, null); cx.prelude = undefined }
  root.values = new Map()
  const top = []
  for (const n of tree.body) {
    if (n.owner) { outsideBody(n); continue }
    if (['ClassDeclaration', 'EnumDeclaration', 'TypeAlias'].includes(n.type)) { register(n, root, null); continue }
    if (n.type === 'FunctionDeclaration') { addFunction(n, root); continue }
    top.push(n)
    if (n.type !== 'VariableDeclaration') continue
    for (const d of n.declarations) {
      for (const id of d.id.names || [d.id]) {
        if (globals.has(id.name)) fail(`redefinition of '${id.name}'`, d)
        const v = { id: ++unique, name: id.name, t: null, fn: outer, node: n, global: true, js: `${id.name}$${unique}` }
        globals.set(id.name, v)
      }
      const v = d.id.name && globals.get(d.id.name)
      if (!v) continue
      let t = typeFor(d.typ, d)
      if (isVoid(t)) fail("variable has incomplete type 'void'", d)
      if (t.k === 'a' && t.n === null) t = sized(t, d.init || fail('definition of variable with array type needs an explicit size or an initializer', d))
      if (hasAuto(t) || t.k === 'open') { v.open = t; continue }
      v.t = t
      if (d.typ.cv && isB(t) && d.init) v.value = attempt(() => { const e = ex(d.init.declared ? d.init.arguments[0] : d.init); return e.value !== undefined ? { v: cast(plain(t), e, d).value } : null })?.v
    }
  }
  const main = functions.get('main')?.[0]
  recording = !main
  for (const n of top) {
    if (n.type !== 'VariableDeclaration') { recording = true; flow += within({ scopes: [] }, () => statement(n)); recording = !main; continue }
    flow += mark(n)
    for (const d of n.declarations) {
      if (d.id.type === 'ArrayPattern') {
        const js = push(() => { const js = bindParts(d, ex(d.init), type(d.typ), d); for (const [k, v] of cx.scopes.at(-1)) Object.assign(globals.get(k), { ...v, global: true, node: n }); return js })
        const p = /^const (\S+?)=/.exec(js)[1]
        heads.push(p)
        flow += js.replace('const ', '')
        continue
      }
      const v = globals.get(d.id.name)
      if (d.init?.type === 'ArrowFunctionExpression') d.init.name = v.name
      let js
      if (v.open) { if (!d.init) fail(`declaration of variable '${v.name}' with deduced type 'auto' requires an initializer`, d);[v.t, js] = deduced(v.open, d) } else {
        if (!d.init && v.t.k === 'r') fail(`declaration of reference variable '${v.name}' requires an initializer`, d)
        if (!d.init && v.t.cv && !isObj(v.t)) fail(`default initialization of an object of const type '${show(v.t)}'`, d)
        js = d.init ? valueFor(v.t, d.init, d) : v.t.k === 'c' ? construct(v.t, [], d, { zero: true }).js : fresh(v.t, d)
      }
      heads.push(v.js)
      flow += `${v.js}=${js};${handleGlobal(v)}`
    }
  }
  recording = true
  const work = () => { while (queue.length) run(queue.shift()) }
  work()

  const joined = () => fill([...descs.values()].sort((a, b) => a.order - b.order).map(d => d.js).join(''))
  // Types, classes and helpers first, then functions, then whatever runs.
  let made = null
  const assemble = () => {
    const mixes = classList.filter(c => c.bases.length > 1 || c.twins).map(c => `$mix(${c.js},[${c.bases.map(b => b.t).filter(t => t.k === 'c' && t !== c.base).map(t => t.c.js)}],${q([...c.twins || []])},[${chainOf(c).slice(1).map(b => b.js)}]);`).join('')
    const parts = [classJs.join(''), code_.map(fill).join('') + mixes, statics.map(fill).join(''), fill(flow)]
    const types = joined()
    return `let ${[...new Set(['$t0', ...heads])].join()};${parts[0]}${types}${parts[1]}${parts[2]}/*run*/${parts[3]}`
  }
  made = assemble()
  const visible = (t, js) => ['char', 'uchar', 'double', 'float'].includes(t.n) && t.k === 'b' ? `$bx(${q(tag(t))},${js})` : js

  const program = {
    js: made, tables, pointers, tree, main, loose: loose.length + (main ? 0 : top.length),
    functions: [...functions.values()].flat().filter(f => f.body && !f.prelude && f !== main),
    classes: classList.filter(c => !c.decl.prelude), sign,
    mainJs: main && `${main.js}(${main.ps.length ? '1,null' : ''})`,
    // One expression from the boxes under the code, such as search([1, 2], 2).
    expression (text, { want, n } = {}) {
      const node = parser(text, { friendly: true, names: [...tree.names, ...known, ...classList.map(c => [c.name, c.decl.tparams ? 'template' : 'type'])] }).only()
      const kept = [recording, source, boxes]
      ;[recording, source, boxes] = [false, text, true]
      try {
        return within({ scopes: [new Map()], fn: newFn({ name: 'box' }), env: { types: new Map(), values: new Map(), up: root } }, () => {
          if (n) declare('n', INT, node, { js: 'n' })
          const e = ex(node)
          const done = (js, t) => {
            recording = true; boxes = false; source = code
            work()
            program.js = assemble()
            const lets = cx.fn.temps.length ? `(()=>{let ${cx.fn.temps};return ${fill(js)}})()` : fill(js)
            program.js = assemble()
            return { js: lets, t }
          }
          if (want) return done(visible(want, conv(e, want, node)), want)
          if (isVoid(e.t) && node.type === 'CallExpression' && node.arguments.length) {
            // A function that changes its input gives nothing back, so the changed input is the answer.
            const target = chosen(node)
            if (target) {
              const slot = { type: 'Identifier', name: '$first', start: node.start, end: node.end, loc: node.loc }
              const arg = conv(ex(node.arguments[0]), target, node)
              const v = declare('$first', target, node)
              const js = ex({ ...node, arguments: [slot, ...node.arguments.slice(1)] }).js
              return done(`((${v.js})=>{${handle(v)}${js};return ${v.js}})(${arg})`, target)
            }
          }
          if (e.t.k === 'fn') cannot(e, INT, node)
          if (e.text) return done(`$t(${chars(e.text)})`, STR)
          if (e.t.k === 'init') return done(`[${node.elements.map(raw)}]`, LIT)
          return done(visible(e.t, e.t.k === 'l' ? 'null' : e.js), plain(e.t))
        })
      } finally { [recording, source, boxes] = kept }
    }
  }
  function chosen (node) {
    const { callee } = node
    const f = ex(callee)
    if (f.t.k !== 'fn') return null
    const all = f.t.list.filter(m => m.params.length === node.arguments.length)
    if (all.length !== 1) return null
    let [m] = all
    if (m.tparams) { const got = deduce(m.tparams, m.params, list(node.arguments), m.env); if (!got || got.bad) return null; m = instantiate(m, got) }
    const t = sign(m).ps[0]
    const of = t.k === 'r' ? t.of : t
    return isObj(of) || of.k === 'p' || (t.k === 'r' && !of.cv) ? plain(of) : null
  }
  return program
}
