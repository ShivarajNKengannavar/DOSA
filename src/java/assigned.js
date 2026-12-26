// Java refuses to read a variable that might not have a value yet, even on a path that never runs.
// `open` holds the variables without a value so far. It is null where the code can't be reached.
const both = (a, b) => a === null ? b : b === null ? a : new Set([...a, ...b])
const SKIP = new Set(['loc', 'typ', 'cls', 'sig', 'mods', 'returns', 'label', 'property', 'types', 'param'])

export function checkAssigned (tree, fail) {
  let exits = []
  const leave = (test, open) => { const e = exits.findLast(test); if (e) e.open = both(e.open, open) }
  const within = (exit, run) => { exits.push({ open: null, ...exit }); const after = run(); const e = exits.pop(); return both(after, e.open) }
  const alone = run => { const kept = exits; exits = []; run(); exits = kept }

  function read (n, open) {
    if (!n || typeof n !== 'object') return open
    if (Array.isArray(n)) return n.reduce((o, x) => read(x, o), open)
    switch (n.type) {
      case 'Identifier':
        if (open?.has(n.name)) fail(`variable ${n.name} might not have been initialized`, n)
        return open
      case 'MemberExpression': { const o = read(n.object, open); return n.computed ? read(n.property, o) : o }
      case 'CallExpression': return read(n.arguments, n.callee.type === 'Identifier' ? open : read(n.callee, open))
      case 'NewExpression': { const o = read(n.arguments, read(n.outer, open)); if (n.body) type(n.body); return o }
      case 'AssignmentExpression': {
        if (n.left.type !== 'Identifier' || n.operator !== '=') return read(n.right, read(n.left, open))
        const o = read(n.right, open)
        return o?.has(n.left.name) ? new Set([...o].filter(x => x !== n.left.name)) : o
      }
      case 'LogicalExpression': case 'ConditionalExpression': { const [a, b] = test(n, open); return both(a, b) }
      case 'UnaryExpression': if (n.operator === '!') { const [a, b] = test(n, open); return both(a, b) } break
      case 'ArrowFunctionExpression': {
        const inner = open && new Set([...open].filter(x => !n.params.some(p => p.name === x)))
        alone(() => n.body.type === 'BlockStatement' ? run(n.body, inner) : read(n.body, inner))
        return open
      }
      case 'SwitchExpression': return choose(n, open, true)
      case 'Literal': case 'ClassLiteral': case 'TypeName': return open
      case 'InstanceOf': return read(n.left, open)
    }
    for (const k in n) if (!SKIP.has(k) && n[k] && typeof n[k] === 'object') open = read(n[k], open)
    return open
  }

  // What is still open when the condition is true, and when it is false.
  function test (n, open) {
    if (n.type === 'Literal' && n.kind === 'boolean') return n.value ? [open, null] : [null, open]
    if (n.type === 'UnaryExpression' && n.operator === '!') return test(n.argument, open).reverse()
    if (n.type === 'LogicalExpression') {
      const [yes, no] = test(n.left, open)
      if (n.operator === '&&') { const [a, b] = test(n.right, yes); return [a, both(no, b)] }
      const [a, b] = test(n.right, no)
      return [both(yes, a), b]
    }
    if (n.type === 'ConditionalExpression') {
      const [yes, no] = test(n.test, open)
      const [a, b] = test(n.consequent, yes)
      const [c, d] = test(n.alternate, no)
      return [both(a, c), both(b, d)]
    }
    const o = read(n, open)
    return [o, o]
  }

  function choose (n, open, value) {
    const start = read(n.discriminant, open)
    const after = within(value ? { value } : { plain: true }, () => {
      let last = null
      for (const c of n.cases) {
        last = n.arrow ? both(last, list(c.consequent, start)) : list(c.consequent, both(start, last))
      }
      return value ? null : last
    })
    return value || n.cases.some(c => c.other) ? after : both(after, start)
  }

  function list (body, open) {
    const names = []
    for (const s of body) { open = run(s, open); if (s.type === 'VariableDeclaration') names.push(...s.declarations.map(d => d.id.name)) }
    return open && names.length ? new Set([...open].filter(x => !names.includes(x))) : open
  }

  function loop (name, n, start) {
    let no = null
    return within({ plain: true, loop: true, name }, () => {
      if (n.type === 'DoWhileStatement') {
        const end = within({ next: true, name }, () => run(n.body, start))
        no = test(n.test, end)[1]
      } else if (n.type === 'ForOfStatement') {
        no = read(n.right, start)
        within({ next: true, name }, () => run(n.body, no))
      } else {
        const [yes, stop] = n.test ? test(n.test, start) : [start, null]
        no = stop
        const end = within({ next: true, name }, () => run(n.body, yes))
        if (n.update) read(n.update, end)
      }
      return no
    })
  }

  function run (n, open, name) {
    if (!n) return open
    switch (n.type) {
      case 'BlockStatement': return list(n.body, open)
      case 'VariableDeclaration':
        for (const d of n.declarations) {
          open = read(d.init, open)
          if (open && !d.init) open = new Set([...open, d.id.name])
        }
        return open
      case 'ExpressionStatement': return read(n.expression, open)
      case 'IfStatement': { const [yes, no] = test(n.test, open); return both(run(n.consequent, yes), n.alternate ? run(n.alternate, no) : no) }
      case 'WhileStatement': case 'DoWhileStatement': case 'ForOfStatement': return loop(name, n, open)
      case 'ForStatement': {
        const own = n.init?.type === 'VariableDeclaration' ? n.init.declarations.map(d => d.id.name) : []
        const after = loop(name, n, n.init ? own.length ? run(n.init, open) : read(n.init, open) : open)
        return after && new Set([...after].filter(x => !own.includes(x)))
      }
      case 'LabeledStatement': return within({ name: n.label.name }, () => run(n.body, open, n.label.name))
      case 'ReturnStatement': case 'ThrowStatement': read(n.argument, open); return null
      case 'YieldStatement': leave(e => e.value, read(n.argument, open)); return null
      case 'BreakStatement': leave(e => n.label ? e.name === n.label.name && !e.next && !e.loop : e.plain, open); return null
      case 'ContinueStatement': leave(e => e.next && (!n.label || e.name === n.label.name), open); return null
      case 'SwitchStatement': return choose(n, open, false)
      case 'TryStatement': {
        let after = run(n.block, open)
        for (const h of n.handlers) after = both(after, run(h.body, open))
        if (!n.finalizer) return after
        const last = run(n.finalizer, open)
        return after && last && new Set([...after].filter(x => last.has(x)))
      }
      case 'ClassDeclaration': type(n.body); return open
    }
    return open
  }

  function type (body) {
    for (const m of body.body || body) member(m)
    for (const c of body.constants || []) if (c.body) type(c.body)
  }
  function member (m) {
    if (m.type === 'MethodDefinition') alone(() => run(m.value.body, new Set()))
    else if (m.type === 'Initializer' || m.type === 'Compact') alone(() => run(m.block, new Set()))
    else if (m.type === 'ClassDeclaration') type(m.body)
    else if (m.type === 'FieldDeclaration') alone(() => m.declarations.forEach(d => read(d.init, new Set())))
  }
  type(tree.body)
}
