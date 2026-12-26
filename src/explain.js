import { parse } from 'acorn'
import { cppWords } from './cpp/explain.js'

const isFunction = n => /Function/.test(n?.type)
const COMPARE = { '===': 'equals', '==': 'equals', '!==': 'is different from', '!=': 'is different from', '<': 'is less than', '>': 'is greater than', '<=': 'is at most', '>=': 'is at least' }
const HAS = ['has', 'includes', 'contains', 'containsKey']
const EMPTY = [
  [/^(Linked|Tree)?(Hash)?Set$/, 'set', 'A set keeps each value only once.'],
  [/^(Linked)?HashMap$/, 'map', 'A map remembers a value for each key.'],
  [/^TreeMap$/, 'map', 'This kind of map keeps its keys in order.'],
  [/^PriorityQueue$/, 'priority queue', 'It always hands out the smallest item first, unless told otherwise.'],
  [/^ArrayDeque$/, 'stack or queue', 'Items can go in and out at both ends.'],
  [/^Stack$/, 'stack', 'The last item in is the first one out.'],
  [/^(ArrayList|LinkedList)$/, 'list'],
  [/^StringBuilder$/, 'text builder', 'It joins pieces of text without copying them each time.']
]
const JAVA_TAKES = { pop: 'top', poll: 'next', pollFirst: 'first', removeFirst: 'first', pollLast: 'last', removeLast: 'last' }
const lower = s => s[0] === '⟦' ? s : s[0].toLowerCase() + s.slice(1)

// Says what each line does in plain words. Code inside a sentence is wrapped in ⟦ ⟧.
export function explain (code, tree = parse(code, { ecmaVersion: 'latest', locations: true })) {
  const lines = {}
  const c = n => {
    const text = code.slice(n.start, n.end).replace(/\s+/g, ' ')
    return `⟦${text.length > 70 ? text.slice(0, 69) + '…' : text}⟧`
  }
  const java = !!tree.java
  const add = (node, text) => { const l = node.loc.start.line; lines[l] = lines[l] ? `${lines[l]} ${text}` : text }
  const and = list => list.length < 2 ? list.join('') : `${list.slice(0, -1).join(', ')} and ${list.at(-1)}`
  const method = n => n?.type === 'CallExpression' && n.callee.type === 'MemberExpression' && !n.callee.computed ? n.callee.property.name : null

  const cpp = tree.cpp && cppWords(code, { c, and, method, isFunction })

  function cond (n) {
    if (n.type === 'LogicalExpression' && ['&&', '||'].includes(n.operator)) {
      const mixed = [n.left, n.right].some(x => x.type === 'LogicalExpression' && x.operator !== n.operator)
      if (!mixed) return `${cond(n.left)}, ${n.operator === '&&' ? 'and' : 'or'} ${cond(n.right)}`
    }
    const own = cpp && cpp.cond(n)
    if (own) return own
    if (n.type === 'BinaryExpression' && java && n.right.value === null && n.right.type === 'Literal') return `${c(n.left)} is ${n.operator === '!=' ? 'not ' : ''}⟦null⟧`
    if (n.type === 'BinaryExpression' && COMPARE[n.operator]) return `${c(n.left)} ${COMPARE[n.operator]} ${c(n.right)}`
    if (java && /^hasNext/.test(method(n)) && taps.includes(n.callee.object?.name)) return `there is ${{ hasNextInt: 'another whole number', hasNextLine: 'another line' }[method(n)] || 'something more'} to read`
    if (java && method(n) === 'isEmpty') return `${c(n.callee.object)} is empty`
    if (java && method(n) === 'equals' && n.arguments[0]) return `${c(n.callee.object)} equals ${c(n.arguments[0])}`
    if (HAS.includes(method(n)) && n.arguments[0]) return `${c(n.callee.object)} contains ${c(n.arguments[0])}`
    if (n.type === 'UnaryExpression' && n.operator === '!') {
      const a = n.argument
      if (java && method(a) === 'isEmpty') return `${c(a.callee.object)} is not empty`
      if (java && method(a) === 'equals') return `${c(a.callee.object)} is different from ${c(a.arguments[0])}`
      if (java && a.type === 'Identifier') return `${c(a)} is false`
      if (HAS.includes(method(a)) && a.arguments[0]) return `${c(a.callee.object)} does not contain ${c(a.arguments[0])}`
      if (['Identifier', 'MemberExpression'].includes(a.type)) return `${c(a)} is empty, zero or false`
      return `${c(a)} is false`
    }
    if (java || cpp) return `${c(n)} is true`
    if (n.type === 'MemberExpression' && ['length', 'size'].includes(n.property.name)) return `${c(n)} is not zero`
    if (n.type === 'Identifier' || n.type === 'MemberExpression') return `${c(n)} is not empty, zero or false`
    return `${c(n)} is true`
  }

  const defined = (name, f) => `Set up a function called ⟦${name}⟧${f.params.length ? ` that takes ${and(f.params.map(c))}` : ''}. Nothing in it runs until it is called.`

  // Reading what the user types, in Java and JavaScript.
  const READS = { nextInt: 'whole number', nextLong: 'whole number', nextDouble: 'number', nextBoolean: 'true or false', nextLine: 'line', readLine: 'line', read: 'letter' }
  const taps = java ? [...code.matchAll(/\b(?:Scanner|BufferedReader)\s+(\w+)/g)].map(m => m[1]) : []
  function reads (v) {
    if (!v) return null
    if (java) {
      if (v.type === 'CallExpression' && taps.includes(v.callee.object?.name) && !v.arguments.length && (READS[method(v)] || method(v) === 'next')) return `the next typed ${READS[method(v)] || 'word'}`
      const inner = v.type === 'CallExpression' && v.arguments.length === 1 && /^parse(Int|Long|Double)$/.test(method(v)) && (method(v.arguments[0]) === 'trim' ? v.arguments[0].callee.object : v.arguments[0])
      return inner && reads(inner) ? `${reads(inner)} as a number` : null
    }
    if (cpp) return null
    if (v.type === 'CallExpression' && v.callee.name === 'prompt') return 'the next typed line'
    if (v.type === 'CallExpression' && /^(Number|parseInt|parseFloat)$/.test(v.callee.name) && reads(v.arguments[0])) return `${reads(v.arguments[0])} as a number`
    if (v.type === 'UnaryExpression' && v.operator === '+' && reads(v.argument)) return `${reads(v.argument)} as a number`
    return method(v) === 'readFileSync' ? 'everything that was typed' : null
  }

  function store (target, v, start) {
    const name = c(target)
    if (reads(v)) return `Read ${reads(v)}${target.type === 'MemberExpression' ? ` into ${name}` : ` and call it ${name}`}.`
    if (java && v?.type === 'NewExpression' && /^(Scanner|BufferedReader)$/.test(v.callee.name) && /System\.in/.test(c(v))) return `Get ready to read what the user types, using ${name}.`
    if (java && v?.type === 'NewExpression' && v.callee.name === 'StringTokenizer') return `Cut ${c(v.arguments[0])} into words, handed out one at a time by ${name}.`
    if (!v) return `Make a variable called ${name}, with nothing in it yet.`
    if (isFunction(v)) return defined(name.slice(1, -1), v) + (v.body.type === 'BlockStatement' ? '' : ` It gives back ${c(v.body)}.`)
    if (v.type === 'NewExpression' && !v.arguments.length && v.callee.name === 'Set') return `Make an empty set called ${name}. A set keeps each value only once.`
    if ((v.type === 'NewExpression' && !v.arguments.length && v.callee.name === 'Map') || (v.type === 'ObjectExpression' && !v.properties.length)) return `Make an empty map called ${name}. A map remembers a value for each key.`
    if (v.type === 'ArrayExpression' && !v.elements.length) return `Make an empty list called ${name}.`
    if (java) {
      const kind = v.type === 'NewExpression' && !v.arguments.length && !v.body && EMPTY.find(([test]) => test.test(v.callee.name))
      if (kind) return `Make an empty ${kind[1]} called ${name}.${kind[2] ? ' ' + kind[2] : ''}`
      if (v.type === 'NewArray' && v.sizes.length && !v.init) return v.sizes.length > 1 ? `Make a grid called ${name} with ${v.sizes.map(c).join(' by ')} places.` : `Make an array called ${name} with ${c(v.sizes[0])} ${v.sizes[0].value === 1 ? 'place' : 'places'}.`
      if (JAVA_TAKES[method(v)] && !v.arguments.length) return `Take the ${JAVA_TAKES[method(v)]} item off ${c(v.callee.object)} and call it ${name}.`
      if (method(v) === 'charAt' && v.arguments.length === 1) return `Read the letter at position ${c(v.arguments[0])} of ${c(v.callee.object)} and call it ${name}.`
      if (start && ['NewArray', 'NewExpression'].includes(v.type)) return `Make ${c(v)} and call it ${name}.`
    }
    if (method(v) === 'pop') return `Take the last item off ${c(v.callee.object)} and call it ${name}.`
    if (method(v) === 'shift') return `Take the first item off ${c(v.callee.object)} and call it ${name}.`
    if (v.type === 'Literal' && v.value === null) return `${start ? 'Start' : 'Set'} ${name} ${start ? 'as' : 'to'} ⟦null⟧, which means nothing.`
    if (v.type === 'Literal') return `${start ? 'Start' : 'Set'} ${name} ${start ? 'at' : 'to'} ${c(v)}.`
    if (!start) return target.type === 'MemberExpression' ? `Put ${c(v)} into ${name}.` : `Change ${name} to ${c(v)}.`
    if (v.type === 'CallExpression' && v.callee.type === 'Identifier') return `Call ${c(v)} and keep its answer as ${name}.`
    if (['Identifier', 'MemberExpression'].includes(v.type)) return `Read ${c(v)} and call it ${name}.`
    if (['ArrayExpression', 'ObjectExpression', 'NewExpression'].includes(v.type)) return `Make ${c(v)} and call it ${name}.`
    return `Work out ${c(v)} and call it ${name}.`
  }

  function express (n) {
    const own = cpp && cpp.express(n)
    if (own) return own
    if (reads(n)) return `Read ${reads(n)} and don’t keep it.`
    if (n.type === 'UpdateExpression') return n.operator === '++' ? `Add 1 to ${c(n.argument)}.` : `Take 1 away from ${c(n.argument)}.`
    if (n.type === 'AssignmentExpression') {
      const [a, b] = [n.left, n.right]
      if (a.type === 'ArrayPattern' && b.type === 'ArrayExpression' && a.elements.length === 2 && b.elements.length === 2 && c(a.elements[0]) === c(b.elements[1]) && c(a.elements[1]) === c(b.elements[0])) return `Swap ${c(a.elements[0])} and ${c(a.elements[1])}.`
      if (n.operator === '=') return store(a, b, false)
      if (n.operator === '+=') return `Add ${c(b)} to ${c(a)}.`
      if (n.operator === '-=') return `Take ${c(b)} away from ${c(a)}.`
      if (n.operator === '*=') return `Multiply ${c(a)} by ${c(b)}.`
      return `Update ${c(a)}: ${c(n)}.`
    }
    if (n.type === 'CallExpression') {
      const args = n.arguments.map(c)
      const on = n.callee.type === 'MemberExpression' ? c(n.callee.object) : ''
      if (on === '⟦System.out⟧') return method(n) === 'print' ? `Print ${and(args)} without starting a new line.` : `Print ${and(args) || 'an empty line'}.`
      if (java) {
        const name = method(n)
        if (['⟦Arrays⟧', '⟦Collections⟧'].includes(on)) {
          if (name === 'sort') return `Sort ${args[0]} in place${args[1] ? `, in the order set by ${args[1]}` : ''}.`
          if (name === 'reverse') return `Turn ${args[0]} back to front.`
          if (name === 'fill' && args.length === 2) return `Fill ${args[0]} with ${args[1]}.`
          if (name === 'swap') return `Swap the items at positions ${args[1]} and ${args[2]} of ${args[0]}.`
          return `Call ${c(n)}.`
        }
        if (n.callee.type === 'Super') return 'Set up the parts that come from the parent class.'
        if (n.callee.type === 'ThisExpression') return 'Hand over to another way of making this object.'
        if (args.length === 0 && JAVA_TAKES[name]) return `Take the ${JAVA_TAKES[name]} item off ${on}.`
        if (args.length === 1 && name === 'push') return `Put ${args[0]} on top of ${on}.`
        if (args.length === 1 && ['offer', 'addLast', 'offerLast', 'append'].includes(name)) return `Add ${args[0]} to the end of ${on}.`
        if (args.length === 1 && ['addFirst', 'offerFirst'].includes(name)) return `Add ${args[0]} to the front of ${on}.`
        if (args.length === 2 && name === 'put') return `Remember ${args[1]} in ${on} under the key ${args[0]}.`
        if (args.length === 2 && name === 'add') return `Add ${args[1]} to ${on} at position ${args[0]}. Every item after it moves along.`
        if (args.length === 1 && name === 'remove') return `Remove ${args[0]} from ${on}.`
      }
      if (on === '⟦console⟧') return `Print ${and(args) || 'an empty line'}.`
      switch (args.length || ['pop', 'shift', 'sort', 'reverse', 'clear'].includes(method(n)) ? method(n) : '') {
        case 'push': return `Add ${and(args)} to the end of ${on}.`
        case 'unshift': return `Add ${and(args)} to the front of ${on}. Every other item has to move along.`
        case 'add': return `Add ${args[0]} to ${on}.`
        case 'set': return args[1] ? `Remember ${args[1]} in ${on} under the key ${args[0]}.` : `Run ${c(n)}.`
        case 'delete': return `Remove ${args[0]} from ${on}.`
        case 'pop': return `Take the last item off ${on}.`
        case 'shift': return `Take the first item off ${on}. Every other item has to move along.`
        case 'sort': return `Sort ${on} in place.`
        case 'reverse': return `Turn ${on} back to front.`
      }
      return `Call ${c(n)}.`
    }
    return `Run ${c(n)}.`
  }

  const SIMPLE = /^(Return|Break|Continue|Throw|Expression|Yield)Statement$/
  function simple (n) {
    const own = cpp && cpp.simple(n)
    if (own) return own
    if (n.type === 'ReturnStatement') return n.argument ? `Give back ${c(n.argument)} and leave this function.` : 'Leave this function.'
    if (n.type === 'YieldStatement') return `Use ${c(n.argument)} as the result.`
    if (n.type === 'BreakStatement') return 'Stop the loop here.'
    if (n.type === 'ContinueStatement') return 'Skip the rest and start the next round of the loop.'
    if (n.type === 'ThrowStatement') return `Stop with an error: ${c(n.argument)}.`
    return express(n.expression)
  }

  function inside (f) {
    if (f?.body?.type === 'BlockStatement') f.body.body.forEach(s => visit(s))
  }

  const oneLine = n => n.body.type !== 'BlockStatement' && n.body.loc.start.line === n.loc.start.line
  const round = n => visit(n.body, oneLine(n) ? 'Each round, ' : '')

  function visit (n, before = '') {
    const say = text => add(n, before ? before + lower(text) : text)
    if (cpp && /^(Function|Class|Enum)Declaration$|^MethodDefinition$|^TypeAlias$/.test(n.type)) {
      say(cpp.declare(n))
      if (n.type === 'ClassDeclaration') return n.body?.body.forEach(m => visit(m))
      return inside(n.value || n)
    }
    if (SIMPLE.test(n.type)) {
      say(simple(n))
      if (n.expression?.arguments) n.expression.arguments.filter(isFunction).forEach(inside)
      return
    }
    switch (n.type) {
      case 'BlockStatement': return n.body.forEach(s => visit(s))
      case 'VariableDeclaration':
        for (const d of n.declarations) { add(d, (cpp && cpp.store(d, d.init, true)) || store(d.id, d.init, true)); if (isFunction(d.init)) inside(d.init) }
        return
      case 'FunctionDeclaration': say(defined(n.id.name, n)); return inside(n)
      case 'MethodDefinition':
        say(n.kind === 'constructor' ? `Say how a new object is made${n.value.params.length ? `, from ${and(n.value.params.map(c))}` : ''}. This runs each time ⟦new⟧ is used.` : n.value.body ? defined(n.key.name, n.value) : `Promise a function called ⟦${n.key.name}⟧. Other classes say what it does.`)
        return inside(n.value)
      case 'FieldDeclaration':
        for (const d of n.declarations) add(d, d.init ? (cpp && cpp.store(d, d.init, true)) || store(d.id, d.init, true) : `Every object of this class has its own ${c(d.id)}.`)
        return
      case 'Initializer': case 'Compact': return visit(n.block)
      case 'ClassDeclaration':
        if (java) {
          say({ record: `Describe a small fixed group of values called ⟦${n.id.name}⟧.`, enum: `List every value a ⟦${n.id.name}⟧ can have.`, interface: `List what every ⟦${n.id.name}⟧ must be able to do.` }[n.kind] || `Describe a kind of object called ⟦${n.id.name}⟧.`)
          return n.body.body.forEach(m => visit(m))
        }
        say(`Describe a kind of object called ⟦${n.id.name}⟧.`)
        for (const m of n.body.body) if (isFunction(m.value)) { add(m, defined(m.key.name || m.key.value, m.value)); inside(m.value) }
        return
      case 'IfStatement': {
        const same = SIMPLE.test(n.consequent.type) && n.consequent.loc.start.line === n.loc.start.line
        say(`Check whether ${cond(n.test)}. ` + (same ? `If so, ${lower(simple(n.consequent))}` : 'The lines inside run only if this is true.'))
        if (n.init) add(n, `First, ${lower(n.init.type === 'ExpressionStatement' ? express(n.init.expression) : store(n.init.declarations[0].id, n.init.declarations[0].init, true))}`)
        if (!same) visit(n.consequent)
        if (n.alternate) visit(n.alternate, n.alternate.type === 'BlockStatement' ? '' : 'Otherwise, ')
        return
      }
      case 'WhileStatement': say(n.test.value === true ? 'Keep repeating the lines inside until something in them stops the loop.' : oneLine(n) ? `Loop: repeat for as long as ${cond(n.test)}.` : `Keep repeating the lines inside for as long as ${cond(n.test)}.`); return round(n)
      case 'DoWhileStatement': say(`Do the lines inside once, then repeat for as long as ${cond(n.test)}.`); return visit(n.body)
      case 'ForStatement': {
        const d = n.init?.type === 'VariableDeclaration' && n.init.declarations.length === 1 && n.init.declarations[0]
        const start = d && d.init ? `Loop: ${c(d.id)} starts at ${c(d.init)}. ` : 'Loop. '
        say(start + (n.test ? `Repeat for as long as ${cond(n.test)}.` : 'Repeat until something inside stops it.') + (n.update ? ` After each round, ${lower(n.update.type === 'SequenceExpression' ? `run ${c(n.update)}.` : express(n.update))}` : ''))
        return round(n)
      }
      case 'ForOfStatement': say(`Take each item of ${c(n.right)} in turn and call it ${c(n.left.declarations?.[0].id || n.left)}.`); return round(n)
      case 'ForInStatement': say(`Take each key of ${c(n.right)} in turn and call it ${c(n.left.declarations?.[0].id || n.left)}.`); return round(n)
      case 'SwitchStatement': say(`Look at ${c(n.discriminant)} and jump to the matching case.`); return n.cases.forEach(k => k.consequent.forEach(s => visit(s)))
      case 'TryStatement':
        if (n.closes) { say(`⟦${n.closes}⟧ is closed by itself once the lines inside are done.`); return visit(n.block) }
        say('Try the lines inside. If one breaks, carry on from the ⟦catch⟧ part.')
        if (cpp) for (const h of n.handlers) add(h, h.typ ? `If ${h.param ? `an error of this kind was thrown, call it ${c(h.param)}` : 'an error of this kind was thrown, carry on here'}.` : 'Any other error lands here.')
        return [n.block, ...(n.handlers || [n.handler]).map(h => h?.body), n.finalizer].forEach(b => b && visit(b))
      case 'LabeledStatement': return visit(n.body)
    }
  }
  tree.body.forEach(s => visit(s))
  if (cpp) {
    const loose = tree.body.find(s => s.loose)
    if (loose) add(loose, 'Real C++ needs this inside ⟦int main() { }⟧. DOSA runs it anyway.')
    cpp.outside((line, text) => { lines[line] ||= text })
  }
  return lines
}
