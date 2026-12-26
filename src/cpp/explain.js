// The parts of an explanation that only C++ needs. Each function gives a sentence, or nothing when the shared words fit.
const KINDS = {
  vector: ['list', 'A vector grows by itself as items are added.'],
  string: ['text'],
  unordered_map: ['map', 'A map remembers a value for each key.'],
  map: ['map', 'This kind of map keeps its keys in order.'],
  multimap: ['map', 'This kind of map can hold the same key more than once.'],
  unordered_set: ['set', 'A set keeps each value only once.'],
  set: ['set', 'A set keeps each value only once, and this kind keeps them in order.'],
  multiset: ['set', 'This kind of set keeps its items in order and allows repeats.'],
  stack: ['stack', 'The last item in is the first one out.'],
  queue: ['queue', 'The first item in is the first one out.'],
  deque: ['deque', 'Items can go in and out at both ends.'],
  list: ['linked list', 'Each item knows the one before it and the one after it.'],
  priority_queue: ['priority queue', 'It always hands out the biggest item first, unless told otherwise.'],
  stringstream: ['text stream', 'Pieces can be written into it and read out of it.'],
  unique_ptr: ['smart pointer', 'It frees its memory by itself.'],
  shared_ptr: ['smart pointer', 'It frees its memory by itself once nobody uses it.']
}
const HEADERS = { iostream: 'printing', vector: '⟦vector⟧, a list that can grow', string: '⟦string⟧, which holds text', algorithm: 'ready-made steps such as ⟦sort⟧ and ⟦max⟧', map: '⟦map⟧, which remembers a value for each key', unordered_map: '⟦unordered_map⟧, a fast map', set: '⟦set⟧, which keeps each value once', unordered_set: '⟦unordered_set⟧, a fast set', queue: '⟦queue⟧ and ⟦priority_queue⟧', stack: '⟦stack⟧', cmath: 'maths such as ⟦sqrt⟧ and ⟦pow⟧', climits: 'limits such as ⟦INT_MAX⟧', memory: 'smart pointers', functional: '⟦function⟧ and ⟦greater⟧', numeric: 'ready-made sums such as ⟦accumulate⟧', iomanip: 'ways to lay out printed numbers', sstream: '⟦stringstream⟧', cstring: 'tools for plain C text', list: '⟦list⟧, a linked list', deque: '⟦deque⟧', array: '⟦array⟧', bitset: '⟦bitset⟧', cstdio: '⟦printf⟧' }
const TAKE = { pop_back: 'last', pop_front: 'first' }
const ALGOS = {
  sort: 'Sort', stable_sort: 'Sort', reverse: 'Turn back to front:', fill: 'Fill', iota: 'Number'
}

export function cppWords (code, { c, and, method, isFunction }) {
  const strip = s => s.slice(1, -1)
  // v.begin(), v.end() reads as all of v.
  const whole = args => args.length >= 2 && ['begin', 'rbegin'].includes(method(args[0])) && ['end', 'rend'].includes(method(args[1])) && c(args[0].callee.object) === c(args[1].callee.object) ? c(args[0].callee.object) : null
  const printed = n => {
    const parts = []
    while (n?.type === 'BinaryExpression' && n.operator === '<<' && !n.paren) { parts.unshift(n.right); n = n.left }
    return n?.type === 'Identifier' && ['cout', 'cerr'].includes(n.name) && parts.length ? parts : null
  }
  // cin >> a >> b gives a and b.
  const typed = n => {
    const parts = []
    while (n?.type === 'BinaryExpression' && n.operator === '>>') { parts.unshift(n.right); n = n.left }
    return n?.type === 'Identifier' && n.name === 'cin' && parts.length ? parts.filter(p => p.name !== 'ws').map(c) : null
  }
  const lineIn = n => n?.type === 'CallExpression' && n.callee.name === 'getline' && c(n.arguments[0] || n).startsWith('⟦cin')
  const NEWLINE = p => p.name === 'endl' || (p.type === 'Literal' && (p.value === '\n' || p.value === 10 || String(p.value) === '10' || strip(c(p)) === '"\\n"'))
  const pointer = t => t?.ptr || (t?.of === undefined && t?.n === 'auto' && false)

  return {
    cond (n) {
      const isNull = x => x.type === 'Literal' && x.kind === 'null'
      if (n.type === 'VariableDeclaration') { const d = n.declarations[0]; return `${c(d.init)}, kept as ${c(d.id)}, gives something` }
      if (n.type === 'BinaryExpression' && isNull(n.right)) return `${c(n.left)} ${n.operator === '!=' ? 'points to something' : 'points to nothing'}`
      if (n.type === 'BinaryExpression' && ['==', '!='].includes(n.operator) && method(n.left) === 'find' && method(n.right) === 'end' && n.left.arguments[0]) return `${c(n.left.callee.object)} ${n.operator === '==' ? 'does not contain' : 'contains'} ${c(n.left.arguments[0])}`
      if (typed(n)?.length) return `there is something typed to read into ${and(typed(n))}`
      if (lineIn(n)) return `there is another typed line to read into ${c(n.arguments[1])}`
      const yes = method(n)
      if (yes === 'empty') return `${c(n.callee.object)} is empty`
      if (yes === 'count' && n.arguments.length === 1) return `${c(n.callee.object)} contains ${c(n.arguments[0])}`
      if (n.type === 'UnaryExpression' && n.operator === '!') {
        const a = n.argument
        if (method(a) === 'empty') return `${c(a.callee.object)} is not empty`
        if (method(a) === 'count' && a.arguments.length === 1) return `${c(a.callee.object)} does not contain ${c(a.arguments[0])}`
        if (['Identifier', 'MemberExpression'].includes(a.type)) return `${c(a)} is false, zero or points to nothing`
      }
      if (['Identifier', 'MemberExpression'].includes(n.type)) return `${c(n)} is true, not zero, or points to something`
      return null
    },

    store (d, v, start) {
      if (!d.typ) {
        const name = c(d)
        if (v?.type === 'Literal' && v.kind === 'null') return `${start ? 'Start' : 'Set'} ${name} ${start ? 'as' : 'to'} ${c(v)}, so it points to nothing.`
        if (v?.type === 'NewExpression') return `Make ${c(v)} in memory and point ${name} at it. It stays there until ⟦delete⟧ is used.`
        if (d.type === 'UnaryExpression' && d.operator === '*') return `Follow the pointer ${c(d.argument)} and change what it points to into ${c(v)}.`
        return null
      }
      const { typ } = d
      if (d.id.type === 'ArrayPattern') return `Take ${c(d.init)} apart and call its pieces ${and(d.id.names.map(c))}.`
      const name = c(d.id)
      const kind = typ.n && !typ.of && KINDS[typ.n]
      const args = v?.type === 'Construct' && v.declared ? v.arguments : null
      const bare = !v || (args && !args.length) || (v.type === 'ArrayExpression' && !v.elements.length)
      if (typ.arr) {
        const sizes = []
        for (let t = typ; t.arr; t = t.arr) sizes.push(t.size ? c(t.size) : null)
        if (!v) return sizes.length > 1 ? `Make a grid called ${name} with ${sizes.join(' by ')} places. The places hold leftovers until they are set.` : `Make an array called ${name} with ${sizes[0]} places. The places hold leftovers until they are set.`
        return bare ? `Make an array called ${name}${sizes[0] ? ` with ${sizes.join(' by ')} places` : ''}, all zero.` : v.type === 'Literal' ? `Make an array of letters called ${name}, holding ${c(v)}.` : `Make ${sizes.length > 1 ? 'a grid' : 'an array'} called ${name}, holding ${c(v)}.`
      }
      if (typ.ref && v && !isFunction(v)) return `Let ${name} be another name for ${c(args ? args[0] : v)}. Nothing is copied${typ.ref.cv ? ', and it can only be looked at' : ', so changing one changes both'}.`
      if (v?.type === 'Literal' && v.kind === 'null') return `Make a pointer called ${name} that points to nothing yet.`
      if (typ.ptr && v?.type === 'UnaryExpression' && v.operator === '&') return `Make ${name} point at ${c(v.argument)}.`
      if (v?.type === 'NewExpression' && /^(int|long|double|float|char|bool|string)$/.test(v.callee.name) && v.arguments.length === 1) return `Make an ⟦${v.callee.name}⟧ holding ${c(v.arguments[0])} in memory, with ${name} pointing at it. It stays there until ⟦delete⟧ is used.`.replace(/an (⟦(?!int))/, 'a $1')
      if (v?.type === 'NewExpression') return `Make ${c(v)} in memory, with ${name} pointing at it. It stays there until ⟦delete⟧ is used.`
      if (v?.type === 'NewArray') return `Make an array of ${c(v.sizes[0])} places in memory, with ${name} pointing at its start. It stays there until ⟦delete[]⟧ is used.`
      if (typ.ptr && !v) return `Make a pointer called ${name}. It points nowhere safe until it is set.`
      if (typ.n === 'priority_queue' && bare && /\bgreater\s*</.test(code.slice(code.lastIndexOf('\n', d.id.start) + 1, d.id.start))) return `Make an empty priority queue called ${name}. ⟦greater⟧ makes it hand out the smallest item first. Without it, the biggest comes first.`
      if (kind && bare) return typ.n.endsWith('_ptr') ? `Make a smart pointer called ${name} that points to nothing yet. ${kind[1]}` : `Make an empty ${kind[0]} called ${name}.${kind[1] ? ' ' + kind[1] : ''}`
      if (args) {
        if (v.brace && kind) return `Make a ${kind[0]} called ${name}, holding ${and(args.map(c))}.`
        if (typ.n === 'vector' && whole(args)) return `Make a list called ${name} from everything in ${whole(args)}.`
        if (typ.n === 'vector' && args.length === 2 && args[1].type === 'Construct' && args[1].typ?.n === 'vector' && !args[1].brace) return `Make a grid called ${name} with ${c(args[0])} rows and ${c(args[1].arguments[0])} columns, all ${args[1].arguments[1] ? c(args[1].arguments[1]) : 'zero'}.`
        if (typ.n === 'vector' && args.length === 1) return `Make a list called ${name} with ${c(args[0])} places, all ${['int', 'll', 'double'].includes(typ.a?.[0]?.n) ? 'zero' : 'empty'}.`
        if (typ.n === 'vector' && args.length === 2) return `Make a list called ${name} with ${c(args[0])} places, all ${c(args[1])}.`
        return args.length ? `Make a ${kind ? kind[0] : `⟦${typ.n || 'value'}⟧`} called ${name} from ${and(args.map(c))}.` : null
      }
      if (v?.type === 'ArrayExpression') return `Make a ${kind ? kind[0] : `⟦${typ.n || 'value'}⟧`} called ${name}, holding ${c(v)}.`
      if (v && method(v) === 'size' && !v.arguments.length) return `Count the items in ${c(v.callee.object)} and call that ${name}.`
      if (v && ['top', 'front', 'back'].includes(method(v)) && !v.arguments.length) return `Read the ${{ top: 'top', front: 'first', back: 'last' }[method(v)]} item of ${c(v.callee.object)} and call it ${name}. It stays where it is.`
      if (v && ['begin', 'end', 'find', 'lower_bound', 'upper_bound'].includes(method(v))) return `Keep a position in ${c(v.callee.object)}, found with ${c(v)}, and call it ${name}.`
      if (!v && !typ.n?.match(/^(int|ll|double|float|char|bool|short|uint|ull|size_t|auto)$/)) return `Make a ⟦${typ.n}⟧ called ${name}.`
      if (!v) return `Make a variable called ${name}. It holds leftovers until it is given a value.`
      return null
    },

    express (n) {
      const parts = printed(n)
      if (parts) {
        const line = parts.length > 0 && NEWLINE(parts.at(-1))
        const shown = parts.filter(p => p !== parts.at(-1) || !line).filter(p => !['fixed', 'boolalpha', 'left', 'right', 'hex', 'dec'].includes(p.name) && !['setprecision', 'setw', 'setfill'].includes(p.callee?.name)).map(c)
        const formed = parts.some(p => p.callee?.name === 'setprecision' || p.callee?.name === 'setw')
        if (!shown.length) return line ? 'Finish this printed line, so the next one starts below it.' : 'Choose how the next numbers are printed.'
        return `Print ${and(shown)}${formed ? ', laid out as asked' : ''}${line ? ', then start a new line' : ''}.`
      }
      const into = typed(n)
      if (into) return into.length ? `Read the next typed ${into.length > 1 ? 'values' : 'value'} into ${and(into)}.` : 'Skip the spaces that come next.'
      if (lineIn(n)) return `Read the next typed line into ${c(n.arguments[1])}.`
      if (n.type === 'BinaryExpression' && n.operator === '>>') return `Read the next piece of ${c(n.left)} into ${c(n.right)}.`
      if (n.type === 'BinaryExpression' && n.operator === '<<') return `Write ${c(n.right)} into ${c(n.left)}.`
      if (n.type === 'DeleteExpression') return `Give the memory behind ${c(n.argument)} back. ${c(n.argument)} must not be used after this.`
      if (n.type === 'AssignmentExpression' && n.operator === '=') return this.store(n.left, n.right, false)
      if (n.type === 'AssignmentExpression' && n.operator === '>>=') return `Halve ${c(n.left)} ${c(n.right)} ${c(n.right) === '⟦1⟧' ? 'time' : 'times'}, dropping any remainder.`
      if (n.type !== 'CallExpression') return null
      const name = method(n)
      const args = n.arguments.map(c)
      if (name === 'sync_with_stdio' || name === 'tie' || /sync_with_stdio/.test(c(n))) return 'Make reading and printing faster. The answer stays the same.'
      if (n.callee.name === 'scanf') return `Read typed values, laid out as ${args[0]}, into ${and(args.slice(1).map(a => a.replace('⟦&', '⟦')))}.`
      if (name) {
        const on = c(n.callee.object)
        if (on === '⟦cin⟧' && name === 'ignore') return 'Skip what is left before the next line, such as the Enter key after a number.'
        if (!args.length && TAKE[name]) return `Take the ${TAKE[name]} item off ${on}.`
        if (!args.length && name === 'pop') return `Take the next item off ${on}. ⟦pop⟧ doesn’t give it back, so read it first.`
        if (name === 'push_back' || name === 'emplace_back') return `Add ${and(args)} to the end of ${on}.`
        if (name === 'push_front' || name === 'emplace_front') return `Add ${and(args)} to the front of ${on}.`
        if (name === 'push' || name === 'emplace') return `Put ${and(args)} into ${on}.`
        if (name === 'insert' && args.length === 1) return `Add ${args[0]} to ${on}.`
        if (name === 'insert' && args.length === 2) return `Add ${args[1]} to ${on} at the position ${args[0]}.`
        if (name === 'erase' && args.length === 1) return `Remove ${args[0]} from ${on}.`
        if (name === 'clear') return `Empty ${on}.`
        if (name === 'resize') return `Change ${on} to have ${args[0]} places.`
        return `Call ${c(n)}.`
      }
      const f = n.callee.name
      if (f === 'swap' && args.length === 2) return `Swap ${args[0]} and ${args[1]}.`
      if (f === 'printf') return `Print ${args[0]}${args.length > 1 ? `, with ${and(args.slice(1))} filled in where the ⟦%⟧ signs are` : ''}.`
      const all = whole(n.arguments)
      if (all && ALGOS[f]) return f === 'sort' || f === 'stable_sort' ? `Sort ${all} in place${args[2] ? `, in the order set by ${args[2]}` : ', smallest first'}.` : f === 'fill' ? `Fill ${all} with ${args[2]}.` : f === 'iota' ? `Number the places of ${all}, starting from ${args[2]}.` : `Turn ${all} back to front.`
      return null
    },

    simple (n) {
      if (n.type === 'ThrowStatement' && !n.argument) return 'Pass the same error on.'
      if (n.type === 'ReturnStatement' && n.argument?.type === 'ArrayExpression' && !n.argument.elements.length) return 'Give back an empty result and leave this function.'
      if (n.type === 'ReturnStatement' && n.argument?.kind === 'null') return 'Give back a pointer to nothing and leave this function.'
      return null
    },

    declare (n) {
      if (n.type === 'EnumDeclaration') return `List every value ${n.id ? c(n.id) : 'this type'} can have: ${and(n.items.map(i => c(i.name)))}.`
      if (n.type === 'TypeAlias') return `Give a type the shorter name ${c(n.id)}.`
      if (n.type === 'ClassDeclaration' && n.forward) return `Promise that ${c(n.id)} will be described later.`
      if (n.type === 'ClassDeclaration') return `Describe a kind of object called ${c(n.id)}${n.template ? `, for any type ⟦${n.template[0]?.name}⟧` : ''}${n.bases?.length ? `, built on ${and(n.bases.map(b => `⟦${b.n}⟧`))}` : ''}.`
      const f = n.value || n
      const id = (n.key || n.id)?.name
      if (n.kind === 'constructor') return `Say how a new ⟦${id}⟧ is made${f.params.length ? ` from ${and(f.params.map(c))}` : ''}.${n.inits?.length ? ' The part after ⟦:⟧ fills in its fields first.' : ''}`
      if (n.kind === 'destructor') return 'Say what happens when an object of this kind goes away.'
      if (/^operator/.test(id)) return id === 'operator convert' ? 'Say how an object of this kind turns into another type.' : `Say what ⟦${id.slice(8)}⟧ means for this kind of object.`
      if (id === 'main') return 'The program starts here and runs these lines from top to bottom.'
      if (!f.body) return n.pure ? `Promise a function called ⟦${id}⟧. Classes built on this one say what it does.` : `Promise a function called ⟦${id}⟧. Its lines come later.`
      return `Set up a function called ⟦${id}⟧${f.params.length ? ` that takes ${and(f.params.filter(p => p.name).map(c))}` : ''}${n.template ? `, for any type ⟦${n.template[0]?.name}⟧` : ''}. Nothing in it runs until it is called.`
    },

    // Lines that sit outside the tree.
    outside (add) {
      code.split('\n').forEach((row, i) => {
        const line = i + 1
        const h = /^\s*#\s*include\s*[<"](.+?)[>"]/.exec(row)
        if (h) add(line, h[1] === 'bits/stdc++.h' ? 'Bring in every ready-made tool C++ has.' : `Bring in ${HEADERS[h[1]] || `the tools in ⟦${h[1]}⟧`}.`)
        else if (/^\s*using\s+namespace\s+std\s*;/.test(row)) add(line, 'Let the code say ⟦vector⟧ or ⟦cout⟧ instead of ⟦std::vector⟧ and ⟦std::cout⟧.')
        const d = /^\s*#\s*define\s+(\w+)/.exec(row)
        if (d) add(line, `Replace ⟦${d[1]}⟧ with the text after it, everywhere below.`)
      })
    }
  }
}
