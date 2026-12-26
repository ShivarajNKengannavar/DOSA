// Reads C++ and returns a tree shaped like the JavaScript one, with types added, so every language shares explanations.
const KEYWORDS = new Set('alignas auto bool break case catch char class const constexpr const_cast continue decltype default delete do double dynamic_cast else enum explicit extern false float for friend goto if inline int long mutable namespace new noexcept nullptr operator private protected public register reinterpret_cast return short signed sizeof static static_cast struct switch template this throw true try typedef typename union unsigned using virtual void volatile while'.split(' '))
const BUILTIN = new Set(['int', 'long', 'short', 'char', 'bool', 'float', 'double', 'void', 'signed', 'unsigned', 'auto'])
const MODS = new Set(['static', 'inline', 'constexpr', 'extern', 'virtual', 'explicit', 'friend', 'mutable', 'register', 'volatile'])
const CASTS = new Set(['static_cast', 'const_cast', 'reinterpret_cast', 'dynamic_cast'])
export const TEMPLATES = new Set('vector deque list map unordered_map set unordered_set multiset multimap pair tuple stack queue priority_queue array bitset function unique_ptr shared_ptr greater less numeric_limits hash initializer_list greater_equal less_equal plus optional unordered_multiset forward_list'.split(' '))
export const PLAIN = new Set('string stringstream ostringstream istringstream ostream istream size_t int64_t uint64_t int32_t uint32_t int16_t uint16_t int8_t uint8_t ptrdiff_t string_view exception runtime_error logic_error invalid_argument out_of_range overflow_error underflow_error domain_error length_error range_error bad_alloc bad_optional_access mt19937 ios ios_base'.split(' '))
const CALLS = new Set('make_pair make_unique make_shared make_tuple get max min swap accumulate move forward'.split(' '))
const OPS = ['<<=', '...', '->', '::', '++', '--', '&&', '||', '==', '!=', '<=', '+=', '-=', '*=', '/=', '&=', '|=', '^=', '%=', '<<']
const ESC = { n: 10, t: 9, r: 13, b: 8, f: 12, a: 7, v: 11, '"': 34, "'": 39, '\\': 92, '?': 63 }

export class CppError extends Error {
  constructor (message, line) { super(message); this.loc = { line } }
}
const whole = v => v >= -9007199254740991n && v <= 9007199254740991n ? Number(v) : v

function lex (code) {
  const out = []
  const macros = new Map()
  let includes = false
  let i = 0
  let line = 1
  const fail = m => { throw new CppError(m, line) }
  const escape = () => {
    const c = code[++i]
    if (c === 'x') { const m = /^[\da-fA-F]{1,2}/.exec(code.slice(i + 1))?.[0] || fail('\\x used with no following hex digits'); i += 1 + m.length; return parseInt(m, 16) << 24 >> 24 }
    if (/[0-7]/.test(c)) { const m = /^[0-7]{1,3}/.exec(code.slice(i, i + 3))[0]; i += m.length; return parseInt(m, 8) << 24 >> 24 }
    if (!(c in ESC)) fail(`unknown escape sequence '\\${c}'`)
    i++
    return ESC[c]
  }
  const bytes = c => [...new TextEncoder().encode(c)].map(b => b << 24 >> 24)
  function scan (stop) {
    const list = []
    let fresh = true
    while (i < code.length) {
      const c = code[i]
      if (c === '\n') { if (stop) break; line++; i++; fresh = true; continue }
      if (c === '\\' && /^\\\r?\n/.test(code.slice(i, i + 3))) { i = code.indexOf('\n', i) + 1; line++; continue }
      if (/\s/.test(c)) { i++; continue }
      if (code.startsWith('//', i)) { while (i < code.length && code[i] !== '\n') i++; continue }
      if (code.startsWith('/*', i)) {
        const end = code.indexOf('*/', i + 2)
        if (end < 0) fail('unterminated /* comment')
        line += code.slice(i, end).split('\n').length - 1
        i = end + 2
        continue
      }
      if (c === '#' && fresh) { directive(); continue }
      fresh = false
      const t = { start: i, line }
      if (/[A-Za-z_]/.test(c)) {
        const m = /^\w+/.exec(code.slice(i, i + 200))[0]
        i += m.length
        Object.assign(t, { k: KEYWORDS.has(m) ? 'key' : 'id', v: { and: '&&', or: '||', not: '!' }[m] || m })
        if (t.v !== m) t.k = 'op'
      } else if (/\d/.test(c) || (c === '.' && /\d/.test(code[i + 1]))) {
        const m = /^(0[xX][\da-fA-F']+|0[bB][01']+|[\d']*\.?[\d']*(?:[eE][+-]?\d+)?)([a-zA-Z]*)/.exec(code.slice(i, i + 80))
        i += m[0].length
        const raw = m[1].replace(/'/g, '')
        const tail = m[2].toLowerCase()
        if (!/^0[xb]/i.test(raw) && (/[.eE]/.test(raw) || tail === 'f')) {
          if (!['', 'f', 'l'].includes(tail)) fail(`invalid suffix '${m[2]}' on floating constant`)
          Object.assign(t, { k: 'num', type: tail === 'f' ? 'float' : 'double', v: tail === 'f' ? Math.fround(parseFloat(raw)) : parseFloat(raw) })
        } else {
          if (!/^(u?l{0,2}|l{1,2}u)$/.test(tail)) fail(`invalid suffix '${m[2]}' on integer constant`)
          const v = BigInt(/^0\d+$/.test(raw) ? '0o' + raw.slice(1) : raw)
          const [u, l] = [tail.includes('u'), tail.includes('l')]
          const based = /^0./.test(raw)
          const type = !u && !l && v < 2n ** 31n ? 'int' : !l && (u || based) && v < 2n ** 32n ? 'uint' : !u && v < 2n ** 63n ? 'll' : 'ull'
          if (v >= 2n ** 64n) fail('integer literal is too large to be represented in any integer type')
          Object.assign(t, { k: 'num', type, v: whole(v) })
        }
      } else if (c === '"' || c === "'") {
        const s = []
        i++
        while (code[i] !== c) {
          if (i >= code.length || code[i] === '\n') fail(`missing terminating '${c}' character`)
          if (code[i] === '\\') s.push(escape())
          else { const ch = String.fromCodePoint(code.codePointAt(i)); s.push(...bytes(ch)); i += ch.length }
        }
        i++
        if (c === "'" && !s.length) fail('empty character constant')
        if (c === "'" && s.length > 1) fail('a character constant holds one character. For text, use double quotes')
        const last = list.at(-1)
        if (c === '"' && last?.k === 'str') { last.v = [...last.v, ...s]; last.end = i; continue }
        const own = c === '"' && code[i] === 's' && !/\w/.test(code[i + 1] || '')
        if (own) i++
        Object.assign(t, c === '"' ? { k: 'str', v: s, own } : { k: 'chr', v: s[0] })
      } else {
        const op = OPS.find(o => code.startsWith(o, i)) || c
        if (!/^[-+*/%=<>!&|^~?:;,.(){}[\]]/.test(op)) fail(`unexpected character '${String.fromCodePoint(code.codePointAt(i))}'`)
        i += op.length
        Object.assign(t, { k: 'op', v: op })
      }
      t.end = i
      list.push(t)
    }
    return list
  }
  function directive () {
    const m = /^#\s*(\w*)[ \t]*/.exec(code.slice(i, i + 200))
    if (m?.[1] === 'define') {
      i += m[0].length
      const name = /^\w+/.exec(code.slice(i, i + 100))?.[0] || fail('macro name missing')
      i += name.length
      let params = null
      if (code[i] === '(') { const end = code.indexOf(')', i); params = code.slice(i + 1, end).split(',').map(s => s.trim()).filter(Boolean); i = end + 1 }
      macros.set(name, { params, body: scan(true) })
      return
    }
    if (m?.[1] === 'ifdef' && !macros.has(/^\w+/.exec(code.slice(i + m[0].length))?.[0])) {
      const end = /^[ \t]*#\s*(else|endif)/m.exec(code.slice(i))
      const skipped = code.slice(i, end ? i + end.index : code.length)
      line += skipped.split('\n').length - 1
      i += skipped.length
    }
    if (m?.[1] === 'include') includes = true
    else if (!['pragma', 'ifndef', 'ifdef', 'else', 'endif', 'undef', ''].includes(m?.[1])) fail(`DOSA can’t follow #${m[1]}`)
    while (i < code.length && code[i] !== '\n') { if (code[i] === '\\') { line++; i = code.indexOf('\n', i) } i++ }
  }
  function expand (list, used) {
    const done = []
    for (let k = 0; k < list.length; k++) {
      const t = list[k]
      const m = t.k === 'id' && !used.includes(t.v) && macros.get(t.v)
      if (!m || (m.params && list[k + 1]?.v !== '(')) { done.push(t); continue }
      const args = {}
      let end = t.end
      if (m.params) {
        let depth = 0
        let arg = []
        const all = []
        for (k += 1; k < list.length; k++) {
          const v = list[k].k === 'op' ? list[k].v : ''
          if ('([{'.includes(v) && v) depth++
          if (')]}'.includes(v) && v) depth--
          if (!depth) break
          if (v === ',' && depth === 1) { all.push(arg); arg = [] } else if (depth > 1 || v !== '(') arg.push(list[k])
        }
        all.push(arg)
        end = list[k]?.end ?? end
        m.params.forEach((p, n) => { args[p === '...' ? '__VA_ARGS__' : p] = expand(p === '...' ? all.slice(n).flatMap((a, x) => x ? [{ k: 'op', v: ',', start: t.start, end, line: t.line }, ...a] : a) : all[n] || [], used) })
      }
      const body = m.body.flatMap(b => b.k === 'id' && args[b.v] ? args[b.v] : [{ ...b, start: t.start, end, line: t.line }])
      done.push(...expand(body, [...used, t.v]))
    }
    return done
  }
  const all = expand(scan(false), [])
  // `std::` only matters when it is missing.
  const toks = []
  for (let k = 0; k < all.length; k++) {
    if (all[k].v === 'std' && all[k + 1]?.v === '::' && all[k - 1]?.v !== 'namespace') { const t = all[k + 2]; if (t) toks.push({ ...t, start: all[k].start, std: true }); k += 2; continue }
    toks.push(all[k])
  }
  toks.push({ k: 'eof', v: '', start: i, end: i, line })
  return { toks, includes }
}

const LEVELS = [['||'], ['&&'], ['|'], ['^'], ['&'], ['==', '!='], ['<', '>', '<=', '>='], ['<<', '>>'], ['+', '-'], ['*', '/', '%']]
const ASSIGN = new Set(['=', '+=', '-=', '*=', '/=', '%=', '&=', '|=', '^=', '<<=', '>>='])

// `friendly` also accepts [1, 2] as a list, for the boxes under the code.
export function parser (code, { friendly = false, names: known = [] } = {}) {
  const { toks, includes } = lex(code)
  let p = 0
  let noGreater = 0
  const scopes = [new Map(known)]
  const usings = new Set()
  let allStd = false
  let className = null

  const peek = (n = 0) => toks[Math.min(p + n, toks.length - 1)]
  const is = (v, n = 0) => { const t = peek(n); return t.v === v && t.k !== 'str' && t.k !== 'num' && t.k !== 'chr' }
  const next = () => { const t = peek(); if (p < toks.length - 1) p++; return t }
  const fail = (m, t = peek()) => { throw new CppError(m, t.line) }
  const eat = v => is(v) && next()
  const want = v => is(v) ? next() : fail(peek().k === 'eof' ? `expected '${v}' before the end of the code` : v === ';' ? "expected ';'" : `expected '${v}'`, peek().k === 'eof' || !p ? peek() : toks[p - 1])
  const id = () => peek().k === 'id' ? next() : fail(peek().k === 'key' ? `expected a name, but '${peek().v}' is a reserved word` : 'expected a name')
  const node = (type, from, extra) => ({ type, start: from.start, end: toks[p - 1]?.end ?? 0, loc: { start: { line: from.line ?? from.loc.start.line } }, ...extra })
  const ident = t => ({ type: 'Identifier', name: t.v, std: t.std, start: t.start, end: t.end, loc: { start: { line: t.line } } })
  const attempt = f => { const at = p; const g = noGreater; try { const r = f(); if (r) return r } catch (e) { if (!(e instanceof CppError)) throw e } p = at; noGreater = g; return null }
  const look = f => { const at = p; const g = noGreater; try { return f() } catch (e) { if (e instanceof CppError) return false; throw e } finally { p = at; noGreater = g } }

  const name = (n, kind) => { scopes.at(-1).set(n, kind) }
  const kindOf = t => {
    if (t.k !== 'id') return null
    for (let k = scopes.length - 1; k >= 0; k--) if (scopes[k].has(t.v) && !t.std) return scopes[k].get(t.v)
    return TEMPLATES.has(t.v) ? 'template' : PLAIN.has(t.v) ? 'type' : null
  }
  const scoped = f => { scopes.push(new Map()); try { return f() } finally { scopes.pop() } }
  const isType = (n = 0) => { const t = peek(n); return t.k === 'key' ? BUILTIN.has(t.v) || MODS.has(t.v) || ['const', 'struct', 'class', 'enum', 'union', 'typename', 'decltype'].includes(t.v) : ['type', 'template'].includes(kindOf(t)) }

  // ---- types
  function typeArgs () {
    want('<')
    const args = []
    while (!is('>')) {
      const asType = isType() && attempt(() => { const t = typeId(); return (is(',') || is('>')) && t })
      if (asType) args.push(asType)
      else { noGreater++; args.push({ value: binary(7) }); noGreater-- }
      if (!eat(',')) break
    }
    want('>')
    return args
  }
  function specifier () {
    const from = peek()
    const mods = new Set()
    let cv = false
    let typ = null
    const words = []
    for (;;) {
      const t = peek()
      if (t.k === 'key' && MODS.has(t.v)) { mods.add(next().v); if (t.v === 'constexpr') cv = true; continue }
      if (eat('const')) { cv = true; continue }
      if (typ) break
      if (t.k === 'key' && BUILTIN.has(t.v)) { words.push(next().v); continue }
      if (words.length) break
      if (eat('typename')) continue
      if (eat('decltype')) { want('('); const e = expression(); want(')'); typ = { decl: e }; continue }
      if ((is('struct') || is('class') || is('enum') || is('union')) && peek(1).k === 'id' && kindOf(peek(1))) { next(); continue }
      if (['type', 'template'].includes(kindOf(t))) { typ = named(); continue }
      break
    }
    if (words.length) {
      const has = w => words.includes(w)
      const longs = words.filter(w => w === 'long').length
      const u = has('unsigned')
      const n = has('auto') ? 'auto' : has('double') ? 'double' : has('float') ? 'float' : has('void') ? 'void' : has('bool') ? 'bool' : has('char') ? (u ? 'uchar' : 'char') : has('short') ? (u ? 'ushort' : 'short') : longs ? (u ? 'ull' : 'll') : u ? 'uint' : 'int'
      typ = { n }
    }
    if (!typ) fail(t0(peek()))
    return { typ: { ...typ, cv: cv || undefined, line: from.line }, mods, from }
  }
  const t0 = t => t.k === 'eof' ? 'the code ends too early' : t.k === 'id' ? `unknown type name '${t.v}'` : `expected a type, but found '${t.v}'`
  function named () {
    const t = id()
    let typ = { n: t.v, std: t.std, at: t.start }
    if (is('<')) typ.a = typeArgs()
    while (is('::') && (peek(1).k === 'id' || is('template', 1)) && !(className !== null && false)) {
      if (look(() => { next(); id(); return is('(') || is('::') === false && !['id', 'op'].includes(peek().k) })) break
      const at = p
      next()
      const part = id()
      if (is('(')) { p = at; break }
      typ = { n: part.v, of: typ, a: is('<') ? typeArgs() : undefined }
    }
    return typ
  }
  function pointers (typ) {
    for (;;) {
      if (eat('*')) { typ = { ptr: typ }; while (eat('const')) typ.cv = true } else if (is('&') || is('&&')) typ = { ref: typ, rv: next().v === '&&' }
      else return typ
    }
  }
  // A type with no name, as in vector<int*> or a cast.
  function typeId () {
    let typ = pointers(specifier().typ)
    if (is('(')) { const params = paramTypes(); typ = { fn: typ, params } }
    return typ
  }
  function paramTypes () {
    want('(')
    const out = []
    while (!is(')')) { const t = pointers(specifier().typ); if (peek().k === 'id') next(); out.push(t); if (!eat(',')) break }
    want(')')
    return out
  }

  function params () {
    want('(')
    const out = []
    if (is('void') && is(')', 1)) next()
    while (!is(')')) {
      const from = peek()
      const spec = specifier()
      const d = declarator(spec.typ, true)
      const init = eat('=') ? (is('{') ? initList() : assignment()) : null
      const n = d.name || { type: 'Identifier', name: '', start: from.start, end: toks[p - 1].end, loc: { start: { line: from.line } } }
      out.push({ ...n, typ: d.typ, init })
      if (d.name) name(d.name.name, 'var')
      if (!eat(',')) break
    }
    want(')')
    return out
  }

  // Everything around a name: stars, ampersands, sizes.
  function declarator (typ, loose = false) {
    typ = pointers(typ)
    if (is('(') && is('*', 1)) {
      next(); next()
      const n = ident(id())
      want(')')
      return { typ: { fn: typ, params: paramTypes() }, name: n }
    }
    let n = null
    if (peek().k === 'id') n = ident(next())
    else if (!loose) fail(peek().k === 'key' ? `expected a name, but '${peek().v}' is a reserved word` : 'expected a name')
    const sizes = []
    while (is('[')) { next(); sizes.push(is(']') ? null : expression()); want(']') }
    for (const s of sizes.reverse()) typ = { arr: typ, size: s }
    return { typ, name: n }
  }

  // ---- expressions
  function expression () {
    const from = peek()
    const first = assignment()
    if (!is(',')) return first
    const expressions = [first]
    while (eat(',')) expressions.push(assignment())
    return node('SequenceExpression', from, { expressions })
  }
  function assignment () {
    const from = peek()
    if (is('throw')) { next(); return node('ThrowExpression', from, { argument: assignment() }) }
    const left = ternary()
    let op = peek().k === 'op' && peek().v
    if (op === '>' && is('>', 1) && is('=', 2) && peek(2).start === peek().start + 2) { next(); next(); op = '>>=' }
    if (ASSIGN.has(op)) {
      next()
      const right = is('{') ? initList() : assignment()
      return node('AssignmentExpression', from, { operator: op, left, right })
    }
    return left
  }
  function ternary () {
    const from = peek()
    const test = binary(0)
    if (!eat('?')) return test
    const g = noGreater
    noGreater = 0
    const consequent = expression()
    want(':')
    noGreater = g
    return node('ConditionalExpression', from, { test, consequent, alternate: assignment() })
  }
  function operator (level) {
    const t = peek()
    if (t.k !== 'op') return null
    if (t.v === '>') {
      const near = n => peek(n).start === peek(n - 1).start + 1
      const v = is('>', 1) && near(1) ? (is('=', 2) && near(2) ? '>>=' : '>>') : is('=', 1) && near(1) ? '>=' : '>'
      if (noGreater && v !== '>=') return null
      return LEVELS[level].includes(v) ? { v, n: v.length } : null
    }
    return LEVELS[level].includes(t.v) ? { v: t.v, n: 1 } : null
  }
  function binary (level) {
    if (level === LEVELS.length) return unary()
    const from = peek()
    let left = binary(level + 1)
    for (let op; (op = operator(level));) {
      const at = peek()
      for (let k = 0; k < op.n; k++) next()
      const right = binary(level + 1)
      left = node(op.v === '&&' || op.v === '||' ? 'LogicalExpression' : 'BinaryExpression', from, { operator: op.v, left, right, opLine: at.line })
    }
    return left
  }
  function unary () {
    const from = peek()
    if (from.k === 'op' && ['+', '-', '!', '~', '*', '&'].includes(from.v)) {
      next()
      const argument = unary()
      return node('UnaryExpression', from, { operator: from.v, argument, prefix: true })
    }
    if (from.k === 'op' && (from.v === '++' || from.v === '--')) { next(); return node('UpdateExpression', from, { operator: from.v, argument: unary(), prefix: true }) }
    if (eat('sizeof')) {
      if (is('(') && isType(1)) { const t = attempt(() => { next(); const t = typeId(); want(')'); return t }); if (t) return node('SizeOf', from, { typ: t }) }
      return node('SizeOf', from, { argument: unary() })
    }
    if (is('new')) return creator()
    if (eat('delete')) {
      const many = !!(is('[') && next() && want(']'))
      return node('DeleteExpression', from, { many, argument: unary() })
    }
    if (is('(') && isType(1)) {
      const cast = attempt(() => { next(); const t = typeId(); want(')'); return !['.', '->', '[', ')', ';', ','].includes(peek().v) && t })
      if (cast) return node('CastExpression', from, { typ: cast, argument: unary() })
    }
    return postfix()
  }
  function creator () {
    const from = want('new')
    let typ = specifier().typ
    while (eat('*')) typ = { ptr: typ }
    if (is('[')) {
      const sizes = []
      while (eat('[')) { sizes.push(expression()); want(']') }
      const zero = is('(') ? !!(next() && want(')')) : false
      const init = is('{') ? initList() : null
      return node('NewArray', from, { typ, sizes, zero, init })
    }
    const paren = is('(') || is('{')
    const brace = is('{')
    return node('NewExpression', from, { typ, callee: { name: typ.n }, paren, brace, arguments: brace ? initList().elements : paren ? args() : [] })
  }
  function postfix () {
    const from = peek()
    let e = primary()
    for (;;) {
      if (is('.') || is('->')) {
        const arrow = next().v === '->'
        eat('template')
        const t = is('~') ? (next(), { ...id(), v: '~' }) : is('operator') ? { ...next(), v: operatorName() } : id()
        const property = ident(t)
        // x.Parent::name says which parent's part is meant.
        let part
        let own = property
        while (eat('::')) { part = own.name; own = ident(is('~') ? (next(), { ...id(), v: '~' }) : id()) }
        const targs = is('<') && CALLS.has(own.name) ? typeArgs() : undefined
        e = node('MemberExpression', from, { object: e, property: own, computed: false, arrow, targs, part })
      } else if (is('[')) {
        next()
        const g = noGreater
        noGreater = 0
        const property = is('{') ? initList() : expression()
        noGreater = g
        want(']')
        e = node('MemberExpression', from, { object: e, property, computed: true })
      } else if (is('(')) {
        const list = args()
        e = node('CallExpression', from, { callee: e, arguments: list })
      } else if (is('++') || is('--')) e = node('UpdateExpression', from, { operator: next().v, argument: e, prefix: false })
      else {
        if (e.end === 0) e.end = toks[p - 1].end
        return e
      }
    }
  }
  function args () {
    want('(')
    const g = noGreater
    noGreater = 0
    const out = []
    while (!is(')')) { out.push(is('{') ? initList() : assignment()); if (!eat(',')) break }
    want(')')
    noGreater = g
    return out
  }
  function initList () {
    const from = want('{')
    const g = noGreater
    noGreater = 0
    const elements = []
    while (!is('}')) {
      if (is('.') && peek(1).k === 'id' && is('=', 2)) fail('DOSA can’t read named fields such as .x = 1 yet. Give the values in order')
      elements.push(is('{') ? initList() : assignment())
      if (!eat(',')) break
    }
    want('}')
    noGreater = g
    return node('ArrayExpression', from, { elements })
  }
  function lambda () {
    const from = want('[')
    const captures = []
    let all = null
    while (!is(']')) {
      if (is('=') || (is('&') && (is(',', 1) || is(']', 1)))) all = next().v
      else if (eat('*')) { next(); captures.push({ self: true }) } else if (eat('this')) captures.push({ self: true })
      else {
        const ref = !!eat('&')
        const n = ident(id())
        captures.push({ name: n, ref, init: eat('=') ? assignment() : null })
      }
      if (!eat(',')) break
    }
    want(']')
    return scoped(() => {
      const list = is('(') ? params() : []
      const mutable = !!eat('mutable')
      eat('constexpr'); eat('noexcept')
      const returns = eat('->') ? typeId() : null
      const g = noGreater
      noGreater = 0
      const body = block()
      noGreater = g
      return node('ArrowFunctionExpression', from, { params: list, body, captures, all, mutable, returns })
    })
  }

  function primary () {
    const t = peek()
    const lit = (kind, value) => { next(); return node('Literal', t, { kind, value }) }
    if (t.k === 'num') return lit(t.type, t.v)
    if (t.k === 'str') return { ...lit('string', t.v), own: t.own }
    if (t.k === 'chr') return lit('char', t.v)
    if (is('true') || is('false')) return lit('bool', t.v === 'true')
    if (is('nullptr') || (t.k === 'id' && t.v === 'NULL') || (friendly && t.v === 'null')) return lit('null', null)
    if (is('this')) { next(); return node('ThisExpression', t, {}) }
    if (is('(')) {
      next()
      const g = noGreater
      noGreater = 0
      const e = expression()
      noGreater = g
      want(')')
      return { ...e, paren: true, start: t.start, end: toks[p - 1].end }
    }
    if (is('[')) {
      if (friendly && !look(() => lambda())) {
        next()
        const elements = []
        while (!is(']')) { elements.push(assignment()); if (!eat(',')) break }
        want(']')
        return node('ListLiteral', t, { elements })
      }
      return lambda()
    }
    if (friendly && is('{')) return node('ListLiteral', t, { elements: initList().elements })
    if (t.k === 'key' && CASTS.has(t.v)) {
      next(); want('<')
      const typ = typeId()
      want('>'); want('(')
      const argument = expression()
      want(')')
      return node('CastExpression', t, { typ, argument, how: t.v })
    }
    if (is('::')) { next(); return primary() }
    if (isType()) {
      const typ = is('typename') ? (next(), named()) : BUILTIN.has(peek().v) ? specifier().typ : named()
      if (is('::')) {
        next()
        const prop = is('~') ? fail('expected a name') : is('operator') ? { ...next(), v: operatorName() } : id()
        return node('Scoped', t, { of: typ, property: ident(prop) })
      }
      if (is('(') || is('{')) {
        const brace = is('{')
        return node('Construct', t, { typ, brace, arguments: brace ? initList().elements : args() })
      }
      if (typ.of && !typ.a) return node('Scoped', t, { of: typ.of, property: { type: 'Identifier', name: typ.n, start: t.start, end: toks[p - 1].end, loc: { start: { line: t.line } } } })
      fail(`'${typ.n}' is a type, so it can’t be used as a value here`, t)
    }
    if (t.k === 'id') {
      next()
      const kind = kindOf(t)
      let targs
      if (is('<') && (kind === 'generic' || (CALLS.has(t.v) && kind !== 'var'))) targs = attempt(() => { const a = typeArgs(); return is('(') && a }) || undefined
      if (is('::') && peek(1).k === 'id') { next(); const prop = id(); return node('Scoped', t, { of: { n: t.v }, property: ident(prop) }) }
      return { ...ident(t), end: toks[p - 1].end, targs }
    }
    return fail(t.k === 'eof' ? 'the code ends too early' : `expected an expression, but found '${t.v}'`)
  }

  // ---- statements
  function block () {
    const from = want('{')
    return scoped(() => {
      const body = []
      while (!is('}')) { if (peek().k === 'eof') fail("expected '}' before the end of the code"); body.push(statement()) }
      want('}')
      return node('BlockStatement', from, { body })
    })
  }
  const isDeclaration = () => isType() && look(() => {
    const plain = peek().k === 'key'
    const s = specifier()
    if (is('(') && !is('*', 1)) return false
    if (is('{') || is('::') || is(')') || is('.')) return false
    if (s.typ.n === 'auto') return true
    pointers(s.typ)
    if (is('(') && is('*', 1)) return true
    if (peek().k !== 'id') return plain
    next()
    return plain || ['=', ';', ',', '(', '{', '[', ':', ')'].includes(peek().v) || peek().k !== 'op'
  })

  function declarators (spec) {
    const { typ, from } = spec
    const declarations = []
    do {
      const at = peek()
      if (typ.n === 'auto' && (is('[') || ((is('&') || is('&&')) && is('[', 1)))) {
        const t = is('[') ? typ : pointers(typ)
        const start = next()
        const names = []
        while (!is(']')) { const n = ident(id()); names.push(n); name(n.name, 'var'); if (!eat(',')) break }
        want(']')
        const pattern = node('ArrayPattern', start, { names })
        const init = eat('=') ? (is('{') ? initList() : assignment()) : is('{') ? initList().elements[0] : is('(') ? args()[0] : is(':') ? null : fail("expected '='")
        declarations.push(node('VariableDeclarator', start, { id: pattern, init, typ: t }))
        continue
      }
      const d = declarator(typ)
      name(d.name.name, 'var')
      let init = null
      if (eat('=')) init = is('{') ? initList() : assignment()
      else if (is('(')) {
        const start = peek()
        if (is(')', 1)) fail(`empty brackets make '${d.name.name}' a function, not a variable. Remove the ()`)
        init = node('Construct', start, { typ: null, arguments: args(), declared: true })
      } else if (is('{')) { const start = peek(); const l = initList(); init = node('Construct', start, { typ: null, brace: true, arguments: l.elements, declared: true }) }
      declarations.push(node('VariableDeclarator', at, { id: d.name, init, typ: d.typ }))
    } while (eat(','))
    return node('VariableDeclaration', from, { kind: 'let', declarations, mods: spec.mods })
  }

  // An if or while may declare a variable first.
  function condition () {
    want('(')
    let init = null
    let test
    if (isDeclaration()) {
      const d = declarators(specifier())
      if (eat(';')) { init = d; test = isDeclaration() ? declarators(specifier()) : expression() } else test = d
    } else {
      test = expression()
      if (eat(';')) { init = node('ExpressionStatement', test, { expression: test }); test = expression() }
    }
    want(')')
    return { init, test }
  }

  function statement () {
    const from = peek()
    if (is('{')) return block()
    if (eat(';')) return node('EmptyStatement', from, {})
    if (from.k === 'key') {
      switch (from.v) {
        case 'if': return scoped(() => {
          next(); eat('constexpr')
          const c = condition()
          const consequent = statement()
          const alternate = eat('else') ? statement() : null
          return node('IfStatement', from, { ...c, consequent, alternate })
        })
        case 'while': return scoped(() => { next(); const c = condition(); return node('WhileStatement', from, { test: c.test, body: statement() }) })
        case 'do': { next(); const body = statement(); want('while'); want('('); const test = expression(); want(')'); want(';'); return node('DoWhileStatement', from, { test, body }) }
        case 'for': return scoped(forLoop)
        case 'return': { next(); const argument = is(';') ? null : is('{') ? initList() : expression(); want(';'); return node('ReturnStatement', from, { argument }) }
        case 'break': case 'continue': next(); want(';'); return node(from.v === 'break' ? 'BreakStatement' : 'ContinueStatement', from, {})
        case 'throw': { next(); const argument = is(';') ? null : expression(); want(';'); return node('ThrowStatement', from, { argument }) }
        case 'switch': return switchNode()
        case 'try': return tryStatement()
        case 'goto': return fail('DOSA can’t follow goto')
        case 'else': return fail("'else' without an 'if' before it")
        case 'case': case 'default': return fail(`'${from.v}' is not inside a switch`)
        case 'using': case 'typedef': case 'template': case 'enum': return external()
        case 'struct': case 'class': case 'union': if (is('{', 1) || is('{', 2) || is(':', 2)) return external()
      }
    }
    if (isDeclaration()) { const d = declarators(specifier()); want(';'); return d }
    if (from.k === 'id' && !kindOf(from) && ((peek(1).k === 'id' && peek(1).line === from.line) || (is('<', 1) && isType(2) && peek(1).start === from.end))) fail(`unknown type name '${from.v}'`)
    const e = expression()
    want(';')
    return node('ExpressionStatement', from, { expression: e })
  }

  function forLoop () {
    const from = next()
    want('(')
    const each = isType() && attempt(() => {
      const at = peek()
      const spec = specifier()
      const typ = pointers(spec.typ)
      let n
      if (is('[')) { const s = next(); const names = []; while (!is(']')) { names.push(ident(id())); if (!eat(',')) break } want(']'); n = node('ArrayPattern', s, { names }) } else n = ident(id())
      return is(':') && next() && { typ, n, at }
    })
    if (each) {
      for (const x of each.n.names || [each.n]) name(x.name, 'var')
      const right = is('{') ? initList() : expression()
      want(')')
      const left = { type: 'VariableDeclaration', declarations: [{ type: 'VariableDeclarator', id: each.n, init: null, typ: each.typ, loc: { start: { line: from.line } } }] }
      return node('ForOfStatement', from, { left, right, body: statement() })
    }
    let init = null
    if (!is(';')) init = isDeclaration() ? declarators(specifier()) : expression()
    want(';')
    const test = is(';') ? null : expression()
    want(';')
    const update = is(')') ? null : expression()
    want(')')
    return node('ForStatement', from, { init, test, update, body: statement() })
  }

  function switchNode () {
    const from = want('switch')
    want('(')
    const discriminant = expression()
    want(')'); want('{')
    return scoped(() => {
      const cases = []
      while (!is('}')) {
        const at = peek()
        let test = null
        if (!eat('default')) { want('case'); test = ternary() }
        want(':')
        const consequent = []
        while (!is('case') && !is('default') && !is('}')) { if (peek().k === 'eof') fail("expected '}' before the end of the code"); consequent.push(statement()) }
        cases.push(node('SwitchCase', at, { test, consequent }))
      }
      want('}')
      return node('SwitchStatement', from, { discriminant, cases })
    })
  }

  function tryStatement () {
    const from = next()
    const body = block()
    const handlers = []
    while (is('catch')) {
      const at = next()
      want('(')
      handlers.push(scoped(() => {
        let typ = null
        let param = null
        if (!eat('...')) { const d = declarator(specifier().typ, true); typ = d.typ; param = d.name; if (param) name(param.name, 'var') }
        want(')')
        return node('CatchClause', at, { typ, param, body: block() })
      }))
    }
    if (!handlers.length) fail("expected 'catch' after the try block")
    return node('TryStatement', from, { block: body, handlers, handler: handlers[0], finalizer: null })
  }

  // ---- declarations outside functions, and inside classes
  function templateParams () {
    const out = []
    want('<')
    while (!is('>')) {
      if (is('typename') || is('class')) {
        next()
        if (is('...')) fail('DOSA can’t read templates with ... yet')
        const n = id().v
        name(n, 'type')
        out.push({ name: n, def: eat('=') ? typeId() : null })
      } else {
        const typ = specifier().typ
        const n = id().v
        name(n, 'var')
        noGreater++
        out.push({ name: n, value: typ, def: eat('=') ? { value: binary(7) } : null })
        noGreater--
      }
      if (!eat(',')) break
    }
    want('>')
    return out
  }
  function operatorName () {
    if (is('(')) { next(); want(')'); return 'operator()' }
    if (is('[')) { next(); want(']'); return 'operator[]' }
    if (isType()) return { convert: pointers(specifier().typ) }
    if (is('>')) { let v = next().v; while ((is('>') || is('=')) && peek().start === toks[p - 1].end) v += next().v; return 'operator' + v }
    if (peek().k === 'op') { let v = next().v; if (v === '=' && is('=') && peek().start === toks[p - 1].end) v += next().v; return 'operator' + v }
    if (is('new') || is('delete')) fail('DOSA can’t replace new and delete')
    return fail('expected an operator')
  }

  function finishFunction (from, mods, returns, nameNode, extra) {
    return scoped(() => {
      const list = params()
      const f = { static: mods.has('static'), virtual: mods.has('virtual'), explicit: mods.has('explicit'), friend: mods.has('friend'), ...extra }
      for (;;) {
        if (eat('const')) f.cv = true
        else if (eat('noexcept')) { if (is('(')) args() } else if (is('override') || is('final')) { if (next().v === 'override') f.override = true } else if (is('&') || is('&&')) next()
        else break
      }
      if (eat('->')) returns = typeId()
      if (eat('=')) {
        if (peek().v === 0 && peek().k === 'num') { next(); f.pure = true } else if (eat('default')) f.defaulted = true
        else { want('delete'); f.deleted = true }
        want(';')
      } else if (is(':') && extra.kind === 'constructor') {
        next()
        f.inits = []
        do {
          const at = peek()
          const n = peek().k === 'id' ? id() : fail('expected a field name')
          const a = is('<') ? typeArgs() : undefined
          const brace = is('{')
          f.inits.push(node('Init', at, { name: n.v, a, brace, arguments: brace ? initList().elements : args() }))
        } while (eat(','))
      }
      const body = f.pure || f.defaulted || f.deleted ? null : is('{') ? block() : (want(';'), null)
      const value = node('FunctionExpression', from, { params: list, body })
      return { ...f, id: nameNode, value, params: list, body, returns, mods }
    })
  }

  function classNode (template) {
    const from = next()
    const kind = from.v
    const n = peek().k === 'id' ? ident(next()) : { type: 'Identifier', name: `(unnamed ${p})`, start: from.start, end: from.end, loc: { start: { line: from.line } } }
    if (is('<')) fail('DOSA can’t read special cases of templates yet')
    ;(template ? scopes.at(-2) : scopes.at(-1)).set(n.name, template ? 'template' : 'type')
    if (is(';')) { return node('ClassDeclaration', from, { id: n, kind, template, forward: true }) }
    eat('final')
    const bases = []
    if (eat(':')) do { let open = kind === 'struct'; let shared = false; while (is('public') || is('private') || is('protected') || is('virtual')) { const w = next().v; if (w === 'virtual') shared = true; else open = w === 'public' } bases.push({ ...named(), open, shared }) } while (eat(','))
    want('{')
    const outer = className
    className = n.name
    const body = scoped(() => {
      scopes.at(-1).set(n.name, template ? 'template' : 'type')
      let access = kind === 'class' ? 'private' : 'public'
      const list = []
      while (!is('}')) {
        if (peek().k === 'eof') fail("expected '}' before the end of the code")
        if (eat(';')) continue
        if ((is('public') || is('private') || is('protected')) && is(':', 1)) { access = next().v; next(); continue }
        const m = external(true)
        if (m) for (const x of Array.isArray(m) ? m : [m]) list.push({ ...x, access })
      }
      want('}')
      return list
    })
    className = outer
    return node('ClassDeclaration', from, { id: n, kind, template, bases, body: { body } })
  }
  function enumNode () {
    const from = next()
    const strict = !!(eat('class') || eat('struct'))
    const n = peek().k === 'id' ? ident(next()) : null
    if (n) name(n.name, 'type')
    const under = eat(':') ? specifier().typ : null
    want('{')
    const items = []
    while (!is('}')) { const t = ident(id()); if (!strict) name(t.name, 'var'); items.push({ name: t, value: eat('=') ? ternary() : null }); if (!eat(',')) break }
    want('}')
    return node('EnumDeclaration', from, { id: n, strict, items, under })
  }

  function external (inClass = false, template = null) {
    const from = peek()
    if (eat(';')) return null
    if (is('template')) { next(); return scoped(() => { const t = templateParams(); const r = external(inClass, t); const top = scopes.at(-2); if (r?.type === 'FunctionDeclaration' && r.id) top.set(r.id.name, 'generic'); return r }) }
    if (eat('using')) {
      if (eat('namespace')) { if (id().v === 'std') allStd = true; want(';'); return null }
      if (peek().std || is('::', 1)) { if (peek().std) usings.add(next().v); else while (!is(';')) next(); want(';'); return null }
      const n = ident(id())
      ;(template ? scopes.at(-2) : scopes.at(-1)).set(n.name, template ? 'template' : 'type')
      want('=')
      const typ = typeId()
      want(';')
      return node('TypeAlias', from, { id: n, typ, template })
    }
    if (eat('typedef')) {
      const base = is('struct') && (is('{', 1) || is('{', 2)) ? classNode() : null
      const d = declarator(base ? { n: base.id.name } : specifier().typ)
      name(d.name.name, 'type')
      want(';')
      const alias = node('TypeAlias', from, { id: d.name, typ: d.typ })
      return base ? [base, alias] : alias
    }
    if (is('namespace')) {
      next()
      // Everything lives in one place here, so geo::area is simply area.
      if (peek().k === 'id') { const n = next().v; for (let k = toks.length - 2; k > p; k--) if (toks[k].v === n && toks[k].k === 'id' && toks[k + 1].v === '::') toks.splice(k, 2) }
      want('{')
      const out = []
      while (!is('}')) { if (peek().k === 'eof') fail("expected '}' before the end of the code"); const x = external(); if (x) out.push(...[x].flat()) }
      want('}')
      return out
    }
    if (peek().v === 'static_assert') { while (!is(';')) next(); next(); return null }
    if (is('enum') && !(kindOf(peek(1)) && !is('{', 2) && !is(':', 2))) {
      const e = enumNode()
      if (peek().k === 'id') { const d = declarators({ typ: { n: e.id.name }, mods: new Set(), from }); want(';'); return [e, inClass ? { ...d, type: 'FieldDeclaration' } : d] }
      want(';')
      return e
    }
    if ((is('struct') || is('class') || is('union')) && (is('{', 1) || is('{', 2) || is(':', 2) || is(';', 2) || is('final', 2) || is('<', 2))) {
      const c = classNode(template)
      if (!is(';')) { if (peek().k !== 'id' && !is('*')) fail(`expected ';' after ${c.kind}`, toks[p - 1]); const d = declarators({ typ: { n: c.id.name }, mods: new Set(), from }); want(';'); return [c, inClass ? { ...d, type: 'FieldDeclaration' } : d] }
      if (!is(';')) fail(`expected ';' after ${c.kind}`, toks[p - 1])
      next()
      return c
    }

    const mods = new Set()
    while (peek().k === 'key' && MODS.has(peek().v)) mods.add(next().v)
    // Constructors and destructors, inside the class or outside it.
    let owner = null
    const start = p
    if (peek().k === 'id' && !inClass) {
      const path = attempt(() => { const n = id().v; if (is('<')) typeArgs(); return eat('::') && { n } })
      if (path && (is('~') || (peek().v === path.n && is('(', 1)))) owner = path.n
      else p = start
    }
    const self = inClass ? className : owner
    const wrapUp = (f, type) => inClass ? node('MethodDefinition', from, { ...f, type: 'MethodDefinition', key: f.id, template }) : node(type, from, { ...f, type, owner, template })
    if (self && peek().v === self && is('(', 1)) { const n = ident(next()); return wrapUp(finishFunction(from, mods, null, { ...n, name: self }, { kind: 'constructor' }), 'FunctionDeclaration') }
    if (self && is('~')) { next(); const n = ident(id()); return wrapUp(finishFunction(from, mods, { n: 'void' }, { ...n, name: '~' }, { kind: 'destructor' }), 'FunctionDeclaration') }
    if (is('operator')) {
      const at = next()
      const op = operatorName()
      return wrapUp(finishFunction(from, mods, op.convert, { ...ident(at), name: 'operator convert' }, { kind: 'method' }), 'FunctionDeclaration')
    }

    if (peek().k === 'id' && !kindOf(peek())) fail(peek(1).v === '(' ? (inClass ? `'${peek().v}' needs a return type, such as void or int` : `'${peek().v}(...)' has to be inside a function, or needs a return type`) : t0(peek()))
    const spec = specifier()
    for (const m of mods) spec.mods.add(m)
    spec.from = from
    const typ = pointers(spec.typ)
    // A name such as Stack<T>::push belongs to a class.
    const path = attempt(() => { if (peek().k !== 'id' || !['type', 'template'].includes(kindOf(peek()))) return null; const n = id().v; if (is('<')) typeArgs(); return eat('::') && { n } })
    if (path) owner = path.n
    if (is('operator')) {
      const at = next()
      const op = operatorName()
      const n = { ...ident(at), name: op, end: toks[p - 1].end }
      return wrapUp(finishFunction(from, spec.mods, typ, n, { kind: 'method' }), 'FunctionDeclaration')
    }
    if (peek().k === 'id' && is('(', 1) && (inClass || owner || look(() => { next(); next(); return is(')') || isType() }))) {
      const n = ident(next())
      if (!owner && !inClass) name(n.name, template ? 'generic' : 'function')
      return wrapUp(finishFunction(from, spec.mods, typ, n, { kind: 'method' }), 'FunctionDeclaration')
    }
    if (owner) {
      const d = declarators({ ...spec, typ })
      want(';')
      return { ...d, owner }
    }
    p = start
    const d = declarators({ ...specifier(), from })
    for (const m of mods) d.mods.add(m)
    want(';')
    return inClass ? { ...d, type: 'FieldDeclaration' } : d
  }

  function program () {
    const body = []
    while (peek().k !== 'eof') {
      if (eat(';')) continue
      if (is('}')) fail("extra '}'")
      const from = peek()
      // Statements outside a function are not real C++, but they are handy for trying things out.
      const starts = from.k === 'key' && ['if', 'for', 'while', 'do', 'return', 'switch', 'try', 'throw', 'delete'].includes(from.v)
      const loose = starts || is('{') || is('++') || is('--') || is('*') || (from.k === 'id' && !is('::', 1) && !isType() && peek(1).k !== 'id') || (isType() && !['struct', 'class', 'enum', 'union'].includes(from.v) && !isDeclaration() && !look(() => external()))
      if (loose) { if (is('return')) fail("'return' has to be inside a function"); body.push({ ...statement(), loose: true }); continue }
      const x = external()
      if (x) body.push(...[x].flat())
    }
    return node('Program', { start: 0, line: 1 }, { body, cpp: true, includes, allStd, usings, names: scopes[0] })
  }
  return { program, only () { const e = is('{') && !friendly ? initList() : expression(); eat(';'); if (peek().k !== 'eof') fail(`unexpected '${peek().v}'`); return e } }
}
