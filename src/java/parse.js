// Reads Java and returns a tree shaped like the JavaScript one, with types added, so both languages share explanations.
const KEYWORDS = new Set('abstract assert boolean break byte case catch char class const continue default do double else enum extends final finally float for goto if implements import instanceof int interface long native new package private protected public return short static strictfp super switch synchronized this throw throws transient try void volatile while true false null'.split(' '))
export const PRIMS = new Set(['int', 'long', 'double', 'float', 'char', 'boolean', 'byte', 'short'])
const MODS = new Set(['public', 'private', 'protected', 'static', 'final', 'abstract', 'native', 'synchronized', 'transient', 'volatile', 'strictfp', 'default', 'sealed'])
const OPS = ['>>>=', '<<=', '>>=', '...', '->', '::', '++', '--', '&&', '||', '==', '!=', '<=', '>=', '+=', '-=', '*=', '/=', '&=', '|=', '^=', '%=', '<<']
const ESC = { n: '\n', t: '\t', r: '\r', b: '\b', f: '\f', s: ' ', '0': '\0', '"': '"', "'": "'", '\\': '\\' }

export class JavaError extends Error {
  constructor (message, line) { super(message); this.loc = { line } }
}

export function lex (code) {
  const out = []
  let i = 0
  let line = 1
  const fail = m => { throw new JavaError(m, line) }
  const escape = () => {
    const c = code[++i]
    if (c === 'u') { while (code[i + 1] === 'u') i++; const h = code.slice(i + 1, i + 5); i += 5; return String.fromCharCode(parseInt(h, 16)) }
    if (/[0-7]/.test(c)) { const m = /^[0-3]?[0-7]{1,2}/.exec(code.slice(i))[0]; i += m.length; return String.fromCharCode(parseInt(m, 8)) }
    if (!(c in ESC)) fail('illegal escape character')
    i++
    return ESC[c]
  }
  while (i < code.length) {
    const c = code[i]
    if (c === '\n') { line++; i++; continue }
    if (/\s/.test(c)) { i++; continue }
    if (code.startsWith('//', i)) { while (i < code.length && code[i] !== '\n') i++; continue }
    if (code.startsWith('/*', i)) {
      const end = code.indexOf('*/', i + 2)
      if (end < 0) fail('unterminated comment')
      line += code.slice(i, end).split('\n').length - 1
      i = end + 2
      continue
    }
    const t = { start: i, line }
    if (/[A-Za-z_$\u0080-\uffff]/.test(c)) {
      const m = /^[\w$\u0080-\uffff]+/.exec(code.slice(i, i + 200))[0]
      i += m.length
      Object.assign(t, { k: KEYWORDS.has(m) ? 'key' : 'id', v: m })
    } else if (/\d/.test(c) || (c === '.' && /\d/.test(code[i + 1]))) {
      const m = /^(0[xX][\da-fA-F_]+[lL]?|0[bB][01_]+[lL]?|(?:\d[\d_]*)?\.?\d*(?:[\d_]*)(?:[eE][+-]?\d+)?[lLfFdD]?)/.exec(code.slice(i, i + 80))[0]
      i += m.length
      const raw = m.replace(/_/g, '')
      const radix = /^0[xXbB]/.test(raw)
      if (!radix && (/[.fFdD]$/.test(raw) || /[.eE]/.test(raw))) {
        Object.assign(t, { k: 'num', type: /[fF]$/.test(raw) ? 'float' : 'double', v: parseFloat(raw) })
      } else {
        const long = /[lL]$/.test(raw)
        const digits = raw.replace(/[lL]$/, '')
        const v = BigInt(!radix && /^0[0-7]+$/.test(digits) ? '0o' + digits.slice(1) : digits)
        if (v > (long ? (radix ? 2n ** 64n : 2n ** 63n) : (radix ? 2n ** 32n - 1n : 2n ** 31n))) fail('integer number too large')
        Object.assign(t, { k: 'num', type: long ? 'long' : 'int', v: long ? BigInt.asIntN(64, v) : radix ? Number(BigInt.asIntN(32, v)) : Number(v) })
      }
    } else if (code.startsWith('"""', i)) {
      const end = code.indexOf('"""', i + 3)
      if (end < 0) fail('unclosed text block')
      const body = code.slice(code.indexOf('\n', i) + 1, end)
      const rows = body.split('\n')
      const pad = Math.min(...rows.filter((r, k) => r.trim() || k === rows.length - 1).map(r => /^ */.exec(r)[0].length))
      const text = rows.map((r, k) => k === rows.length - 1 ? r.slice(pad) : r.slice(pad).trimEnd()).join('\n')
      Object.assign(t, { k: 'str', v: text.replace(/\\\n/g, '').replace(/\\([nt"\\s])/g, (m, e) => ESC[e]) })
      line += code.slice(i, end).split('\n').length - 1
      i = end + 3
    } else if (c === '"' || c === "'") {
      let s = ''
      i++
      while (code[i] !== c) {
        if (i >= code.length || code[i] === '\n') fail(c === '"' ? 'unclosed string literal' : 'unclosed character literal')
        s += code[i] === '\\' ? escape() : code[i++]
      }
      i++
      if (c === "'" && s.length !== 1) fail(s.length ? 'unclosed character literal' : 'empty character literal')
      Object.assign(t, c === '"' ? { k: 'str', v: s } : { k: 'chr', v: s.charCodeAt(0) })
    } else {
      const op = OPS.find(o => code.startsWith(o, i)) || c
      if (!/^[-+*/%=<>!&|^~?:;,.(){}[\]@]/.test(op)) fail(`illegal character: '${c}'`)
      i += op.length
      Object.assign(t, { k: 'op', v: op })
    }
    t.end = i
    out.push(t)
  }
  out.push({ k: 'eof', v: '', start: i, end: i, line })
  return out
}

const LEVELS = [['||'], ['&&'], ['|'], ['^'], ['&'], ['==', '!='], ['<', '>', '<=', '>=', 'instanceof'], ['<<', '>>', '>>>'], ['+', '-'], ['*', '/', '%']]
const ASSIGN = new Set(['=', '+=', '-=', '*=', '/=', '%=', '&=', '|=', '^=', '<<=', '>>=', '>>>='])

// `friendly` also accepts [1, 2] as a list, for the boxes under the code.
export function parser (code, { friendly = false } = {}) {
  const toks = lex(code)
  let p = 0
  const peek = (n = 0) => toks[Math.min(p + n, toks.length - 1)]
  const is = (v, n = 0) => { const t = peek(n); return t.v === v && (t.k === 'op' || t.k === 'key' || t.k === 'id') }
  const next = () => { const t = peek(); if (p < toks.length - 1) p++; return t }
  const fail = (m, t = peek()) => { throw new JavaError(m, t.line) }
  const eat = v => is(v) && next()
  const want = v => is(v) ? next() : fail(peek().k === 'eof' ? 'reached end of file while parsing' : `'${v}' expected`, peek().k === 'eof' || !p ? peek() : toks[p - 1])
  const id = () => peek().k === 'id' ? next() : fail('<identifier> expected')
  const node = (type, from, extra) => ({ type, start: from.start, end: toks[p - 1].end, loc: { start: { line: from.line ?? from.loc.start.line } }, ...extra })
  const ident = t => ({ type: 'Identifier', name: t.v, start: t.start, end: t.end, loc: { start: { line: t.line } } })
  const attempt = f => { const at = p; try { const r = f(); if (r) return r } catch (e) { if (!(e instanceof JavaError)) throw e } p = at; return null }

  function typeArgs () {
    want('<')
    const args = []
    while (!is('>')) {
      annotations()
      if (eat('?')) { if (eat('extends')) args.push(type()); else { if (eat('super')) args.push(type()); else args.push({ n: '?' }) } } else args.push(type())
      if (!eat(',')) break
    }
    want('>')
    return args
  }
  function type () {
    annotations()
    const t = peek()
    let out
    if (PRIMS.has(t.v) || t.v === 'void') { next(); out = { n: t.v } } else {
      let name = id().v
      let a = is('<') ? typeArgs() : undefined
      while (is('.') && peek(1).k === 'id') { next(); const part = id().v; name = /^[a-z]/.test(name) ? part : name + '.' + part; if (is('<')) a = typeArgs() }
      if (name.startsWith('Map.')) name = name.slice(4)
      out = { n: name, a }
    }
    out.line = t.line
    while (is('[') && is(']', 1)) { next(); next(); out = { n: '[]', of: out, line: t.line } }
    return out
  }
  const dims = t => { while (is('[') && is(']', 1)) { next(); next(); t = { n: '[]', of: t } } return t }

  function annotations () {
    while (is('@') && !is('interface', 1)) {
      next(); id()
      while (eat('.')) id()
      if (is('(')) { let depth = 0; do { if (is('(')) depth++; if (is(')')) depth--; next() } while (depth && peek().k !== 'eof') }
    }
  }
  function modifiers () {
    const mods = new Set()
    for (;;) {
      annotations()
      if (is('non') && is('-', 1)) { next(); next(); next(); continue }
      if (!MODS.has(peek().v) || (is('default') && (is(':', 1) || is('->', 1))) || (is('sealed') && peek(1).k !== 'key' && peek(1).k !== 'id')) break
      if (is('synchronized') && is('(', 1)) break
      mods.add(next().v)
    }
    return mods
  }

  // ---- expressions
  const expression = () => {
    const from = peek()
    const arrow = lambda()
    if (arrow) return arrow
    const left = ternary()
    if (peek().k === 'op' && ASSIGN.has(peek().v)) {
      const operator = next().v
      if (!['Identifier', 'MemberExpression'].includes(left.type)) fail('unexpected type: a variable is needed on the left of =', from)
      const right = is('{') ? arrayInit() : expression()
      return node('AssignmentExpression', from, { operator, left, right })
    }
    return left
  }

  function ternary () {
    const from = peek()
    const test = binary(0)
    if (!eat('?')) return test
    const consequent = lambda() || ternary()
    want(':')
    const alternate = lambda() || ternary()
    return node('ConditionalExpression', from, { test, consequent, alternate })
  }

  function operator (level) {
    const t = peek()
    if (t.k !== 'op' && t.v !== 'instanceof') return null
    if (t.v === '>') {
      let n = 1
      while (is('>', n) && peek(n).start === peek(n - 1).end) n++
      const v = '>'.repeat(n)
      return LEVELS[level].includes(v) ? { v, n } : null
    }
    return LEVELS[level].includes(t.v) ? { v: t.v, n: 1 } : null
  }

  function binary (level) {
    if (level === LEVELS.length) return unary()
    const from = peek()
    let left = binary(level + 1)
    for (let op; (op = operator(level));) {
      for (let k = 0; k < op.n; k++) next()
      if (op.v === 'instanceof') {
        eat('final')
        const typ = type()
        if (is('(')) fail('DOSA can’t take records apart with instanceof yet')
        const bind = peek().k === 'id' ? ident(next()) : null
        left = node('InstanceOf', from, { left, typ, bind })
        continue
      }
      const right = binary(level + 1)
      left = node(op.v === '&&' || op.v === '||' ? 'LogicalExpression' : 'BinaryExpression', from, { operator: op.v, left, right })
    }
    return left
  }

  function unary () {
    const from = peek()
    if (from.k === 'op' && ['+', '-', '!', '~'].includes(from.v)) {
      next()
      const argument = unary()
      if (from.v === '-' && argument.type === 'Literal' && typeof argument.value !== 'string' && argument.kind !== 'char') return node('Literal', from, { kind: argument.kind, value: argument.kind === 'long' ? BigInt.asIntN(64, -argument.value) : -argument.value })
      return node('UnaryExpression', from, { operator: from.v, argument, prefix: true })
    }
    if (from.k === 'op' && (from.v === '++' || from.v === '--')) {
      next()
      const argument = unary()
      return node('UpdateExpression', from, { operator: from.v, argument, prefix: true })
    }
    if (is('(')) {
      const cast = attempt(() => {
        next()
        const typ = type()
        while (eat('&')) type()
        if (!eat(')')) return null
        const t = peek()
        const prim = PRIMS.has(typ.n)
        const ok = prim ? true : ['id', 'str', 'chr', 'num'].includes(t.k) || ['(', '!', '~'].includes(t.v) || ['new', 'this', 'super', 'true', 'false', 'null', 'switch'].includes(t.v)
        if (!ok || is('->')) return null
        return { typ }
      })
      if (cast) {
        const argument = lambda() || unary()
        return node('CastExpression', from, { typ: cast.typ, argument })
      }
    }
    return postfix()
  }

  function postfix () {
    const from = peek()
    let e = primary()
    for (;;) {
      if (is('.')) {
        next()
        if (is('<')) typeArgs()
        if (is('new')) { const n = creator(); n.outer = e; e = n; continue }
        if (is('class')) { next(); e = node('ClassLiteral', from, { of: e }); continue }
        const property = is('this') || is('super') ? { ...ident(next()) } : ident(id())
        e = node('MemberExpression', from, { object: e, property, computed: false })
        if (is('(')) e = node('CallExpression', from, { callee: e, arguments: args(), end: 0 })
        e.end = toks[p - 1].end
      } else if (is('[')) {
        next()
        const property = expression()
        want(']')
        e = node('MemberExpression', from, { object: e, property, computed: true })
      } else if (is('++') || is('--')) {
        const operator = next().v
        e = node('UpdateExpression', from, { operator, argument: e, prefix: false })
      } else if (is('::')) {
        next()
        const name = is('new') ? next().v : id().v
        e = node('MethodRef', from, { object: e, name })
      } else return e
    }
  }

  function args () {
    want('(')
    const out = []
    while (!is(')')) { out.push(expression()); if (!eat(',')) break }
    want(')')
    return out
  }

  function arrayInit () {
    const from = want('{')
    const elements = []
    while (!is('}')) { elements.push(is('{') ? arrayInit() : expression()); if (!eat(',')) break }
    want('}')
    return node('ArrayExpression', from, { elements })
  }

  function creator () {
    const from = want('new')
    annotations()
    const t = peek()
    let typ
    if (PRIMS.has(t.v)) { next(); typ = { n: t.v } } else {
      let name = id().v
      let a
      const some = () => { if (is('<')) { if (is('>', 1)) { next(); next(); a = 'infer' } else a = typeArgs() } }
      some()
      while (eat('.')) { const part = id().v; name = /^[a-z]/.test(name) ? part : name + '.' + part; some() }
      typ = { n: name, a }
    }
    typ.line = t.line
    if (is('[')) {
      const sizes = []
      let depth = 0
      while (is('[')) { next(); if (eat(']')) { depth++; continue } if (depth) fail("']' expected"); sizes.push(expression()); want(']') }
      const init = is('{') ? arrayInit() : null
      if (!init && !sizes.length) fail('array dimension missing')
      return node('NewArray', from, { typ, sizes, depth, init })
    }
    const callee = { type: 'Identifier', name: typ.n, start: t.start, end: t.end, loc: { start: { line: t.line } } }
    if (!is('(')) fail("'(' or '[' expected")
    const list = args()
    const body = is('{') ? classBody('', 'class') : null
    return node('NewExpression', from, { callee, typ, arguments: list, body })
  }

  function lambda () {
    const from = peek()
    let params = null
    if (from.k === 'id' && is('->', 1)) params = [ident(next())]
    else if (is('(')) {
      let depth = 0
      let n = 0
      do { if (is('(', n)) depth++; if (is(')', n)) depth--; n++ } while (depth && peek(n).k !== 'eof')
      if (!is('->', n)) return null
      next()
      params = []
      while (!is(')')) {
        if (peek().k === 'id' && (is(',', 1) || is(')', 1))) params.push(ident(next()))
        else { modifiers(); const typ = type(); params.push({ ...ident(id()), typ: typ.n === 'var' ? undefined : typ }) }
        if (!eat(',')) break
      }
      want(')')
    } else return null
    want('->')
    const body = is('{') ? block() : expression()
    return node('ArrowFunctionExpression', from, { params, body })
  }

  function primary () {
    const t = peek()
    const lit = (kind, value) => { next(); return node('Literal', t, { kind, value }) }
    if (t.k === 'num') {
      if (t.type === 'int' && t.v === 2147483648 && !(p && toks[p - 1].v === '-')) fail('integer number too large')
      return lit(t.type, t.v)
    }
    if (t.k === 'str') return lit('String', t.v)
    if (t.k === 'chr') return lit('char', t.v)
    if (is('true') || is('false')) return lit('boolean', t.v === 'true')
    if (is('null')) return lit('null', null)
    if (is('(')) { next(); const e = expression(); want(')'); return { ...e, paren: true, start: t.start, end: toks[p - 1].end } }
    if (is('new')) return creator()
    if (is('switch')) return switchNode(true)
    if (is('this') || is('super')) {
      next()
      const self = node(t.v === 'this' ? 'ThisExpression' : 'Super', t, {})
      return is('(') ? node('CallExpression', t, { callee: self, arguments: args() }) : self
    }
    if (friendly && is('[')) {
      next()
      const elements = []
      while (!is(']')) { elements.push(expression()); if (!eat(',')) break }
      want(']')
      return node('ListLiteral', t, { elements })
    }
    if (PRIMS.has(t.v)) {
      const typ = type()
      if (is('::')) return node('TypeName', t, { typ })
      fail(t.v === 'int' ? "'.class' expected" : 'illegal start of expression', t)
    }
    if (t.k === 'id') {
      const ref = attempt(() => { const typ = type(); return is('::') && (typ.a || typ.n === '[]') ? node('TypeName', t, { typ }) : null })
      if (ref) return ref
      next()
      const name = ident(t)
      return is('(') ? node('CallExpression', t, { callee: name, arguments: args() }) : name
    }
    return fail(t.k === 'eof' ? 'reached end of file while parsing' : 'illegal start of expression')
  }

  // ---- statements
  function block () {
    const from = want('{')
    const body = []
    while (!is('}')) { if (peek().k === 'eof') fail('reached end of file while parsing'); body.push(statement()) }
    want('}')
    return node('BlockStatement', from, { body })
  }

  function declarators (typ, from) {
    const declarations = []
    do {
      const at = id()
      const name = ident(at)
      const t = dims(typ)
      const init = eat('=') ? is('{') ? arrayInit() : expression() : null
      declarations.push(node('VariableDeclarator', at, { id: name, init, typ: t }))
    } while (eat(','))
    return node('VariableDeclaration', from, { kind: 'let', declarations })
  }
  const startsDeclaration = () => {
    if (PRIMS.has(peek().v)) return !is('.', 1) && !is('::', 1) && !is('[', 1) ? true : attemptOnly(() => type() && peek().k === 'id')
    return peek().k === 'id' && attemptOnly(() => type() && peek().k === 'id' && (['=', ';', ',', ':', '['].includes(peek(1).v) || peek(1).line > peek().line || peek(1).k === 'eof'))
  }
  const attemptOnly = f => { const at = p; try { return !!f() } catch (e) { if (e instanceof JavaError) return false; throw e } finally { p = at } }
  const isClass = (n = 0) => is('class', n) || is('interface', n) || is('enum', n) || (is('record', n) && peek(n + 1).k === 'id' && (is('(', n + 2) || is('<', n + 2)))

  function statement () {
    const from = peek()
    if (is('{')) return block()
    if (eat(';')) return node('EmptyStatement', from, {})
    if (from.k === 'id' && is(':', 1)) { next(); next(); return node('LabeledStatement', from, { label: ident(from), body: statement() }) }
    if (is('final') || is('abstract') || is('static') || is('@') || isClass()) {
      const mods = modifiers()
      if (isClass()) return classDeclaration(mods, from)
      const d = declarators(type(), from)
      d.final = true
      want(';')
      return d
    }
    switch (from.k === 'key' || from.v === 'yield' ? from.v : '') {
      case 'if': {
        next(); want('(')
        const test = expression()
        want(')')
        const consequent = statement()
        const alternate = eat('else') ? statement() : null
        if (from.v === 'if' && consequent.type === 'VariableDeclaration') fail('variable declaration not allowed here', consequent.loc.start)
        return node('IfStatement', from, { test, consequent, alternate })
      }
      case 'while': { next(); want('('); const test = expression(); want(')'); return node('WhileStatement', from, { test, body: statement() }) }
      case 'do': { next(); const body = statement(); want('while'); want('('); const test = expression(); want(')'); want(';'); return node('DoWhileStatement', from, { test, body }) }
      case 'for': return forLoop()
      case 'return': { next(); const argument = is(';') ? null : expression(); want(';'); return node('ReturnStatement', from, { argument }) }
      case 'break': case 'continue': { next(); const label = peek().k === 'id' ? ident(next()) : null; want(';'); return node(from.v === 'break' ? 'BreakStatement' : 'ContinueStatement', from, { label }) }
      case 'yield': if (is('=', 1) || is('.', 1) || is('(', 1) || is('++', 1) || is('--', 1)) break; { next(); const argument = expression(); want(';'); return node('YieldStatement', from, { argument }) }
      case 'throw': { next(); const argument = expression(); want(';'); return node('ThrowStatement', from, { argument }) }
      case 'switch': { const s = switchNode(false); if (!is('.')) return s; break }
      case 'try': return tryStatement()
      case 'synchronized': { next(); want('('); expression(); want(')'); return block() }
      case 'assert': { next(); expression(); if (eat(':')) expression(); want(';'); return node('EmptyStatement', from, {}) }
      case 'else': return fail("illegal start of type: 'else' without 'if'")
      case 'case': case 'default': return fail(`orphaned ${from.v}`)
    }
    if (startsDeclaration()) { const d = declarators(type(), from); want(';'); return d }
    const expr = expression()
    if (!['AssignmentExpression', 'UpdateExpression', 'CallExpression', 'NewExpression'].includes(expr.type) || expr.paren) fail('not a statement', from)
    want(';')
    return node('ExpressionStatement', from, { expression: expr })
  }

  function forLoop () {
    const from = next()
    want('(')
    const each = attempt(() => { modifiers(); const typ = type(); const name = ident(id()); return eat(':') ? { typ, name } : null })
    if (each) {
      const right = expression()
      want(')')
      const left = { type: 'VariableDeclaration', kind: 'let', declarations: [{ type: 'VariableDeclarator', id: each.name, init: null, typ: each.typ, loc: { start: { line: from.line } } }] }
      return node('ForOfStatement', from, { left, right, body: statement() })
    }
    let init = null
    const list = () => { const at = peek(); const expressions = [expression()]; while (eat(',')) expressions.push(expression()); return expressions.length === 1 ? expressions[0] : node('SequenceExpression', at, { expressions }) }
    if (!is(';')) { modifiers(); init = startsDeclaration() ? declarators(type(), peek()) : list() }
    want(';')
    const test = is(';') ? null : expression()
    want(';')
    const update = is(')') ? null : list()
    want(')')
    return node('ForStatement', from, { init, test, update, body: statement() })
  }

  function switchNode (value) {
    const from = want('switch')
    want('(')
    const discriminant = expression()
    want(')')
    want('{')
    const cases = []
    let arrow = false
    while (!is('}')) {
      const at = peek()
      const tests = []
      let other = false
      if (eat('default')) other = true
      else {
        want('case')
        do {
          if (eat('default')) other = true
          else if (peek().k === 'id' && peek(1).k === 'id' && !is('when', 1)) fail('DOSA can’t match on types inside switch yet')
          else tests.push(ternary())
        } while (eat(','))
      }
      const consequent = []
      if (eat('->')) {
        arrow = true
        if (is('{') || is('throw')) consequent.push(statement())
        else { const e = peek(); const x = expression(); want(';'); consequent.push(node(value ? 'YieldStatement' : 'ExpressionStatement', e, value ? { argument: x } : { expression: x })) }
      } else {
        want(':')
        while (!is('case') && !is('default') && !is('}')) consequent.push(statement())
      }
      cases.push(node('SwitchCase', at, { tests, test: tests[0] || null, other, consequent }))
    }
    want('}')
    return node(value ? 'SwitchExpression' : 'SwitchStatement', from, { discriminant, cases, arrow })
  }

  function tryStatement () {
    const from = next()
    // try (Scanner in = ...) { } closes what it opened, whatever happens inside.
    const opened = []
    if (eat('(')) {
      while (!is(')')) {
        const at = peek()
        if (peek(1).v === ')' || peek(1).v === ';') { opened.push({ at, name: id().v }) } else {
          modifiers()
          const typ = type()
          const name = id()
          want('=')
          const init = expression()
          opened.push({ at, name: name.v, made: node('VariableDeclaration', at, { kind: 'let', declarations: [node('VariableDeclarator', name, { id: ident(name), init, typ })] }) })
        }
        if (!eat(';')) break
      }
      want(')')
    }
    let body = block()
    for (const { at, name, made } of opened.reverse()) {
      const close = node('ExpressionStatement', at, { expression: node('CallExpression', at, { callee: node('MemberExpression', at, { object: ident({ ...at, v: name }), property: ident({ ...at, v: 'close' }), computed: false }), arguments: [] }) })
      const safe = node('TryStatement', at, { block: body, handlers: [], finalizer: node('BlockStatement', at, { body: [close] }), closes: name })
      body = node('BlockStatement', at, { body: [...(made ? [made] : []), safe] })
    }
    const handlers = []
    while (is('catch')) {
      const at = next()
      want('(')
      modifiers()
      const types = [type()]
      while (eat('|')) types.push(type())
      const param = ident(id())
      want(')')
      handlers.push(node('CatchClause', at, { types, param, body: block() }))
    }
    const finalizer = eat('finally') ? block() : null
    if (opened.length && !handlers.length && !finalizer) return body
    if (!handlers.length && !finalizer) fail("'try' without 'catch' or 'finally'", from)
    return node('TryStatement', from, { block: body, handlers, handler: handlers[0], finalizer })
  }

  // ---- classes
  function typeParams () {
    const out = []
    want('<')
    while (!is('>')) { const name = id().v; let bound; if (eat('extends')) { bound = type(); while (eat('&')) type() } out.push({ name, bound }); if (!eat(',')) break }
    want('>')
    return out
  }

  function params () {
    want('(')
    const out = []
    while (!is(')')) {
      modifiers()
      let typ = type()
      const rest = !!eat('...')
      if (rest) typ = { n: '[]', of: typ }
      const name = ident(id())
      out.push({ ...name, typ: dims(typ), rest })
      if (!eat(',')) break
    }
    want(')')
    return out
  }

  function classDeclaration (mods, from) {
    const kind = next().v
    const name = ident(id())
    const generics = is('<') ? typeParams() : []
    const components = kind === 'record' ? params() : null
    let base = null
    let faces = []
    const types = () => { const l = [type()]; while (eat(',')) l.push(type()); return l }
    if (eat('extends')) { if (kind === 'interface') faces = types(); else base = type() }
    if (eat('implements')) faces = types()
    if (is('permits')) { next(); types() }
    const body = classBody(name.name, kind)
    return node('ClassDeclaration', from, { id: name, kind, mods, generics, components, base, faces, body })
  }

  function classBody (className, kind) {
    const from = want('{')
    const body = []
    const constants = []
    if (kind === 'enum') {
      while (peek().k === 'id' || is('@')) {
        annotations()
        const t = id()
        const list = is('(') ? args() : []
        constants.push({ name: ident(t), arguments: list, body: is('{') ? classBody('', 'class') : null })
        if (!eat(',')) break
      }
      if (!is('}')) want(';')
    }
    while (!is('}')) {
      if (peek().k === 'eof') fail('reached end of file while parsing')
      if (eat(';')) continue
      body.push(member(className, kind))
    }
    want('}')
    return { ...node('ClassBody', from, { body }), constants }
  }

  function method (from, mods, generics, returns, name) {
    const list = params()
    returns = dims(returns)
    if (eat('throws')) { type(); while (eat(',')) type() }
    const body = is('{') ? block() : (want(';'), null)
    const value = node('FunctionExpression', from, { params: list, body })
    return node('MethodDefinition', from, { kind: name ? 'method' : 'constructor', key: name || { type: 'Identifier', name: 'constructor' }, value, mods, generics, returns })
  }

  function member (className, kind) {
    const from = peek()
    if (is('{')) return node('Initializer', from, { block: block(), mods: new Set() })
    if (is('static') && is('{', 1)) { next(); return node('Initializer', from, { block: block(), mods: new Set(['static']) }) }
    const mods = modifiers()
    if (kind === 'interface' && !mods.has('default') && !mods.has('static') && !mods.has('private')) mods.add('abstract')
    if (isClass()) return classDeclaration(mods, from)
    const generics = is('<') ? typeParams() : []
    if (peek().v === className && is('(', 1)) { next(); return method(from, mods, generics, { n: 'void' }, null) }
    if (kind === 'record' && peek().v === className && is('{', 1)) { next(); return node('Compact', from, { block: block(), mods }) }
    const returns = type()
    if (is('(')) fail('invalid method declaration; return type required', from)
    if (is('(', 1)) return method(from, mods, generics, returns, ident(id()))
    if (kind === 'interface') mods.add('static')
    const d = declarators(returns, from)
    want(';')
    return { ...d, type: 'FieldDeclaration', mods }
  }

  // Methods and plain statements may sit outside a class, as in a Java 25 compact file or jshell.
  function program () {
    const body = []
    while (is('package') || is('import')) { while (!is(';') && peek().k !== 'eof') next(); want(';') }
    while (peek().k !== 'eof') {
      if (eat(';')) continue
      const from = peek()
      const method = attemptOnly(() => { modifiers(); if (is('<')) typeParams(); type(); id(); return is('(') })
      const klass = attemptOnly(() => { modifiers(); return isClass() })
      if (klass || method) body.push(member('', 'class'))
      else if (is('static')) { const mods = modifiers(); const d = declarators(type(), from); want(';'); body.push({ ...d, mods }) } else if (is('private') || is('public')) { modifiers(); const d = declarators(type(), from); want(';'); body.push(d) } else body.push(statement())
    }
    return { type: 'Program', body, java: true }
  }

  return { program, only () { const e = expression(); eat(';'); if (peek().k !== 'eof') fail('Only one expression fits here'); return e } }
}
