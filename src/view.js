// Draws one recorded step. Everything shown comes from the recording.
export function h (tag, className, ...kids) {
  const el = document.createElement(tag)
  if (className) el.className = className
  el.append(...kids.filter(k => k !== null && k !== undefined))
  return el
}

// Turns ⟦code⟧ inside a sentence into code.
export const rich = text => text.split(/⟦([\s\S]*?)⟧/).map((part, i) => i % 2 ? h('code', '', part) : part)

const field = (o, key) => o.items.find(([k]) => k === key)?.[1]
const has = (o, key) => o.k === 'o' && o.items.some(([k]) => k === key)
const isTree = v => v.k === 'o' && has(v, 'left') && has(v, 'right')
const isList = v => v.k === 'o' && has(v, 'next')
const payload = v => v.items.filter(([k, x]) => !['left', 'right', 'next', 'prev'].includes(k) && x.k === 'p').map(([, x]) => x.v).join(' ') || '●'

export function brief (v, depth = 0) {
  if (!v) return ''
  if (v.k === 'p') return v.v
  if (v.k === 'ref') return '↺'
  if (v.k === 'more' || depth > 3) return '…'
  const dots = v.n > v.items.length ? ', …' : ''
  if (v.k === 'a') return `[${v.items.map(x => brief(x, depth + 1)).join(', ')}${dots}]`
  if (v.k === 's') return `{${v.items.map(x => brief(x, depth + 1)).join(', ')}${dots}}`
  if (v.k === 'm') return `{${v.items.map(([a, b]) => `${brief(a, depth + 1)} → ${brief(b, depth + 1)}`).join(', ')}${dots}}`
  if (v.name === 'pair' || v.name === 'tuple') return `{${v.items.map(([, x]) => brief(x, depth + 1)).join(', ')}}`
  if (isList(v)) return listNodes(v).nodes.map(payload).join(' → ')
  return `{ ${v.items.map(([k, x]) => `${k}: ${brief(x, depth + 1)}`).join(', ')} }`
}

function listNodes (v) {
  const nodes = []
  while (v && v.k === 'o') { nodes.push(v); v = field(v, 'next') }
  return { nodes, tail: v }
}

function drawTree (v) {
  if (!v || v.k !== 'o') return h('div', 'leaf', v?.k === 'ref' ? '↺' : '')
  const kids = [field(v, 'left'), field(v, 'right')]
  const el = h('div', 'tree', h('span', 'node', payload(v)))
  if (kids.some(k => k?.k === 'o' || k?.k === 'ref')) el.append(h('div', 'kids', ...kids.map(drawTree)))
  return el
}

function draw (v, old, marks) {
  if (v.k === 'p') return h('span', 'value' + (old && old.v !== v.v ? ' fresh' : ''), v.v)
  if (v.k === 'ref') return h('span', 'value', '↺ loops back')
  if (v.k === 'more') return h('span', 'value', '…')
  if (v.k === 'a') {
    if (v.items.length && v.items.every(x => x.k === 'a')) {
      return h('div', 'grid', ...v.items.map((row, r) => h('div', 'cells', ...row.items.map((x, c) => {
        const was = old?.k === 'a' ? old.items[r]?.items?.[c] : null
        const cell = h('span', 'cell' + (old && brief(was) !== brief(x) ? ' fresh' : ''), brief(x))
        if (marks.rows?.includes(r) && marks.cols?.includes(c)) cell.classList.add('here')
        return cell
      }))))
    }
    const el = h('div', 'cells', ...v.items.map((x, i) => {
      const names = marks.at?.[i]
      return h('span', 'slot', h('span', 'cell one' + (old && brief(old.items?.[i]) !== brief(x) ? ' fresh' : '') + (names ? ' here' : ''), brief(x)), h('span', 'index', names ? names.join(' ') : String(i)))
    }))
    if (!v.items.length) el.append(h('span', 'empty', 'empty'))
    if (v.n > v.items.length) el.append(h('span', 'empty', `+${v.n - v.items.length} more`))
    return el
  }
  if (v.k === 's' || v.k === 'm') {
    const before = new Set(old?.items?.map(x => v.k === 's' ? brief(x) : brief(x[0]) + brief(x[1])))
    const el = h('div', 'bag', ...v.items.map(x => {
      const key = v.k === 's' ? brief(x) : brief(x[0]) + brief(x[1])
      return h('span', 'chip' + (old && !before.has(key) ? ' fresh' : ''), v.k === 's' ? key : `${brief(x[0])} → ${brief(x[1])}`)
    }))
    if (!v.items.length) el.append(h('span', 'empty', 'empty'))
    if (v.n > v.items.length) el.append(h('span', 'empty', `+${v.n - v.items.length} more`))
    return el
  }
  if (isTree(v)) return drawTree(v)
  if (isList(v)) {
    const { nodes, tail } = listNodes(v)
    return h('div', 'chain', ...nodes.flatMap(n => [h('span', 'node', payload(n)), h('span', 'arrow', '→')]), h('span', 'end', tail?.k === 'ref' ? '↺ loops back' : tail?.k === 'more' ? '…' : 'null'))
  }
  return h('div', 'bag', ...v.items.map(([k, x]) => h('span', 'chip', `${k}: ${brief(x)}`)))
}

const count = (n, one, many = one + 's') => `${n.toLocaleString('en-US')} ${n === 1 ? one : many}`
function describe (v) {
  if (v.k === 'p') return v.t === 'number' ? 'a number' : v.t === 'char' ? 'one letter or symbol' : /^(true|false)$/i.test(v.v) ? 'true or false' : /^(null|undefined|None)$/.test(v.v) ? 'nothing' : /^['"]/.test(v.v) ? 'text' : 'a value'
  if (v.k === 'a') return v.items.length && v.items.every(x => x.k === 'a') ? `a list of ${count(v.n, 'row')}` : v.n ? `a list of ${count(v.n, 'item')}` : 'an empty list'
  if (v.k === 's') return v.n ? `a set of ${count(v.n, 'value')}, each kept once` : 'an empty set'
  if (v.k === 'm') return v.n ? `a map of ${count(v.n, 'pair')}: key → value` : 'an empty map'
  if (v.k !== 'o') return ''
  return isTree(v) ? 'a tree: each circle can have a left and a right branch' : isList(v) ? 'a linked list: each item points to the next' : 'an object'
}

export function drawStep (step, before, pointers) {
  const vars = new Map(step.vars)
  const sameCall = before && before.stack.length === step.stack.length
  const old = new Map(sameCall ? before.vars : [])
  const number = name => { const v = vars.get(name); return v?.k === 'p' && v.t === 'number' ? Number(v.v) : null }
  const small = []
  const large = []
  const ints = [...vars.keys()].filter(n => number(n) !== null)
  for (const [name, v] of vars) {
    const marks = {}
    if (v.k === 'a') {
      const used = pointers[name] || []
      const near = used.length ? ints.filter(n => used.includes(n) || ['lo', 'hi', 'left', 'right', 'low', 'high', 'start', 'end', 'mid'].includes(n)) : []
      marks.at = {}
      for (const n of near) (marks.at[number(n)] ||= []).push(n)
      marks.rows = used.map(number)
      marks.cols = ints.filter(n => !used.includes(n)).map(number)
    }
    const changed = sameCall && old.has(name) && brief(old.get(name)) !== brief(v)
    const isNew = sameCall && !old.has(name)
    const row = h('div', 'var' + (changed || isNew ? ' changed' : ''), h('div', 'name', h('b', '', name), h('span', '', describe(v))), draw(v, old.get(name), marks))
    ;(v.k === 'p' ? small : large).push(row)
  }
  return h('div', 'vars', small.length ? h('div', 'small', ...small) : null, ...large)
}

export function changes (step, before) {
  if (!before || before.stack.length !== step.stack.length) return []
  const old = new Map(before.vars)
  return step.vars.flatMap(([name, v]) => {
    const now = brief(v)
    const was = old.has(name) ? brief(old.get(name)) : null
    if (now === was) return []
    if (now.length > 40) return [`⟦${name}⟧ changed`]
    return [was === null ? `⟦${name}⟧ is now ⟦${now || 'empty'}⟧` : `⟦${name}⟧ went from ⟦${was || 'empty'}⟧ to ⟦${now || 'empty'}⟧`]
  })
}
