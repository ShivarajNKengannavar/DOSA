import { parse, parseExpressionAt } from 'acorn'

const isFunction = n => /Function/.test(n.type)
const isLoop = n => /^(For|While|DoWhile)/.test(n.type)
const children = node => Object.entries(node).flatMap(([key, v]) =>
  key === 'loc' ? [] : Array.isArray(v) ? v.filter(x => x?.type) : v?.type ? [v] : [])

function patternNames (p) {
  if (!p) return []
  switch (p.type) {
    case 'Identifier': return [p.name]
    case 'ObjectPattern': return p.properties.flatMap(q => patternNames(q.value || q.argument))
    case 'ArrayPattern': return p.elements.flatMap(patternNames)
    case 'AssignmentPattern': return patternNames(p.left)
    case 'RestElement': return patternNames(p.argument)
    default: return []
  }
}

const blockNames = list => list.flatMap(s =>
  s.type === 'VariableDeclaration' && s.kind !== 'var' ? s.declarations.flatMap(d => patternNames(d.id)) : [])

function varNames (node) {
  if (isFunction(node)) return []
  const own = node.type === 'VariableDeclaration' && node.kind === 'var' ? node.declarations.flatMap(d => patternNames(d.id)) : []
  return own.concat(children(node).flatMap(varNames))
}

// Adds a recorder call before every statement and loop check, leaving the user's own code untouched.
export function instrument (code) {
  const tree = parse(code, { ecmaVersion: 'latest', locations: true })
  const opens = new Map()
  const closes = new Map()
  const tables = []
  const pointers = {}
  const put = (map, at, text) => map.set(at, (map.get(at) || '') + text)

  function step (node, scope) {
    const names = [...new Set(scope)]
    const id = tables.push(names) - 1
    const read = names.map((n, i) => `k===${i}?${n}:`).join('')
    return `__s(${node.loc.start.line},${id},k=>${read}void 0)`
  }

  function body (node, scope, tick) {
    if (node.type === 'BlockStatement') {
      if (tick) put(opens, node.start + 1, tick + ';')
      visit(node, scope)
      return
    }
    put(opens, node.start, '{' + (tick ? tick + ';' : ''))
    statement(node, scope)
    put(closes, node.end, '}')
  }

  function statement (node, scope) {
    if (/^(Expression|Return|If|Throw|Break|Continue|Switch)Statement$|^VariableDeclaration$/.test(node.type)) put(opens, node.start, step(node, scope) + ';')
    visit(node, scope)
  }

  function enterFunction (node, scope, name) {
    const label = JSON.stringify(node.id?.name || name || 'callback')
    const inner = [...node.params.flatMap(patternNames), ...varNames(node.body), ...scope]
    node.params.forEach(p => visit(p, inner))
    if (node.body.type === 'BlockStatement') {
      put(opens, node.body.start + 1, `__in(${label});try{`)
      visit(node.body, inner)
      put(closes, node.body.end - 1, '}finally{__out()}')
    } else if (node.async) {
      visit(node.body, inner)
    } else {
      put(opens, node.body.start, `__f(${label},()=>(${step(node.body, inner)},`)
      visit(node.body, inner)
      put(closes, node.body.end, '))')
    }
  }

  function visit (node, scope, name) {
    if (isFunction(node)) return enterFunction(node, scope, name)
    if (node.type === 'Program' || node.type === 'BlockStatement' || node.type === 'StaticBlock') {
      const inner = [...blockNames(node.body), ...scope]
      return node.body.forEach(s => statement(s, inner))
    }
    if (node.type === 'SwitchStatement') {
      visit(node.discriminant, scope)
      const inner = [...blockNames(node.cases.flatMap(c => c.consequent)), ...scope]
      return node.cases.forEach(c => { if (c.test) visit(c.test, inner); c.consequent.forEach(s => statement(s, inner)) })
    }
    if (node.type === 'IfStatement') {
      visit(node.test, scope)
      body(node.consequent, scope)
      if (node.alternate) body(node.alternate, scope)
      return
    }
    if (isLoop(node)) {
      const head = node.init || node.left
      const inner = head?.type === 'VariableDeclaration' ? [...head.declarations.flatMap(d => patternNames(d.id)), ...scope] : scope
      for (const part of [node.init, node.left, node.right, node.update]) if (part) visit(part, inner)
      if (node.test) {
        put(opens, node.test.start, `(${step(node.test, inner)},(`)
        visit(node.test, inner)
        put(closes, node.test.end, '))')
      }
      return body(node.body, inner, node.test ? null : step(node, inner))
    }
    if (node.type === 'SpreadElement') {
      put(opens, node.argument.start, '__sp(')
      visit(node.argument, scope)
      return put(closes, node.argument.end, ')')
    }
    if (node.type === 'MemberExpression' && node.computed && node.object.type === 'Identifier' && node.property.type === 'Identifier') {
      (pointers[node.object.name] ||= []).push(node.property.name)
    }
    const label = node.type === 'VariableDeclarator' ? node.id.name : node.type === 'Property' || node.type === 'MethodDefinition' ? node.key.name : node.type === 'AssignmentExpression' ? node.left.name || node.left.property?.name : null
    children(node).forEach(c => visit(c, scope, label))
  }

  visit(tree, varNames(tree))
  let js = ''
  for (let i = 0; i <= code.length; i++) js += (closes.get(i) || '') + (opens.get(i) || '') + (code[i] ?? '')
  return { js, tables, pointers: Object.fromEntries(Object.entries(pointers).map(([k, v]) => [k, [...new Set(v)]])) }
}

export function checkExpression (text) {
  const node = parseExpressionAt(text, 0, { ecmaVersion: 'latest' })
  if (text.slice(node.end).replace(/;\s*$/, '').trim()) throw new SyntaxError('Only one expression fits here')
  return text.slice(0, node.end)
}
