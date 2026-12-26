import { h, rich } from './view.js'
import { createStacks } from './towers.js'
import { bigO, BIGO, ORDERS, MAKERS } from './words.js'

const NS = 'http://www.w3.org/2000/svg'
const num = x => x.toLocaleString('en-US')
const s = (tag, attrs, text) => {
  const el = document.createElementNS(NS, tag)
  for (const k in attrs) el.setAttribute(k, attrs[k])
  if (text !== undefined) el.textContent = text
  return el
}

// A smooth line that passes through every measured point and never dips below them.
function curve (pts) {
  const slope = pts.slice(1).map((p, i) => (p[1] - pts[i][1]) / (p[0] - pts[i][0]))
  const tangent = pts.map((_, i) => {
    const l = slope[i - 1] ?? slope[i]
    const r = slope[i] ?? slope[i - 1]
    return l * r <= 0 ? 0 : 2 * l * r / (l + r)
  })
  return pts.slice(1).reduce((d, [x, y], i) => {
    const [px, py] = pts[i]
    const third = (x - px) / 3
    return `${d}C${[px + third, py + tangent[i] * third, x - third, y - tangent[i + 1] * third, x, y].map(v => v.toFixed(1)).join(' ')}`
  }, `M${pts[0].map(v => v.toFixed(1)).join(' ')}`)
}

function chart (points, of, what, slow) {
  const svg = s('svg', { viewBox: '0 0 640 330', class: 'chart' + (slow ? ' slow' : ''), role: 'img', 'aria-label': `Chart of ${what} as the input grows. The table below has the same numbers.` })
  const last = points.at(-1)
  const top = Math.max(1, ...points.map(of))
  const pts = points.map(p => [20 + p.n / last.n * 560, 270 - of(p) / top * 200])
  const line = curve(pts)
  svg.append(
    s('text', { x: 20, y: 22, class: 'axis' }, `↑ ${what}`),
    s('path', { d: `${line}L${pts.at(-1)[0]} 270L${pts[0][0]} 270Z`, class: 'area' }),
    s('path', { d: 'M20 270H620', class: 'base' }),
    s('path', { d: line, class: 'curve' }),
    ...pts.map(([x, y]) => s('circle', { cx: x, cy: y, r: 5 })),
    s('text', { x: pts.at(-1)[0], y: pts.at(-1)[1] - 16, 'text-anchor': 'end', class: 'peak' }, num(of(last))),
    s('text', { x: 20, y: 304, class: 'axis' }, 'size of the input, n →'),
    s('text', { x: pts.at(-1)[0], y: 304, 'text-anchor': 'end', class: 'axis' }, `n = ${num(last.n)}`)
  )
  return svg
}

const KINDS = {
  time: { one: 'step', many: 'steps', of: p => p.ops, what: 'steps taken', column: 'Steps taken' },
  space: { one: 'extra value', many: 'extra values', of: p => p.space, what: 'extra values kept', column: 'Extra values kept' }
}

const stacks = {}
export function drawCost (key, growth, goal, setGoal, grow) {
  const { of, one, many, what, column } = KINDS[key]
  const o = growth?.[key]
  const word = bigO(o)
  const points = growth?.points || []
  if (points.length < 2) return null
  const doubling = points.length > 1 && points[1].n === points[0].n * 2
  const shown = doubling ? points : points.slice(-7)
  const goals = h('div', 'goals', ...ORDERS.map(x => {
    const b = h('button', x === goal ? 'on' : '', `O(${x})`)
    b.type = 'button'
    b.setAttribute('aria-pressed', x === goal)
    b.onclick = () => setGoal(x === goal ? null : x)
    return b
  }))
  const met = o && goal && ORDERS.indexOf(o) <= ORDERS.indexOf(goal)
  const verdict = !goal ? 'Pick the cost you are aiming for. DOSA tells you when your code reaches it.'
    : !o ? 'Goal set. DOSA will check it when your code works.'
      : met ? `Goal reached. Your code is O(${o})${o === goal ? '' : `, which is even better than O(${goal})`}.`
        : `Not yet. Your code is O(${o}), which grows faster than your goal of O(${goal}).`
  const slow = ['n²', 'n³', '2ⁿ'].includes(o)
  const tower = (stacks[key] ||= createStacks())
  tower.show(shown.slice(-7), of, one, many, doubling, slow)
  const body = [
    h('div', 'big', h('b', '', o ? `O(${o})` : 'O(?)'), h('p', '', word ? word[key] : 'The measurements don’t match one clear pattern.')),
    tower.el,
    h('div', 'panel',
      chart(points, of, what, slow),
      h('table', 'runs',
        h('thead', '', h('tr', '', h('th', '', 'Input size (n)'), h('th', '', column), h('th', '', doubling ? 'Each time n doubles' : 'With 1 more item'))),
        h('tbody', '', ...shown.map((p, i) => {
          const was = i ? of(shown[i - 1]) : null
          const now = of(p)
          return h('tr', '', h('td', '', num(p.n)), h('td', '', num(now)), h('td', '', was === null ? 'first run' : now === was ? 'no change' : was ? `about ${(now / was).toFixed(1).replace('.0', '')} times as many` : `up from 0`))
        }))),
      h('p', 'fine', key === 'time'
        ? `These are ${points.length} real runs of your code. A step is one line running, or one item a built-in has to go through. The pattern is a strong estimate, not a mathematical proof.`
        : 'This counts items in the lists, sets, maps and text your code makes, plus one for each function call that is open. Single numbers and the input you gave are not counted.')
    ),
    h('div', 'goal-box', h('h3', '', `Set a ${key} goal`), goals, h('p', 'verdict' + (o && goal ? met ? ' met' : ' missed' : ''), verdict))
  ]
  if (key === 'time') body.splice(3, 0, grow)
  return body
}

export function drawGuide (time, space) {
  return BIGO.map(b => h('li', b.o === time || b.o === space ? 'on' : '',
    h('b', '', `O(${b.o})`),
    h('div', '', h('strong', '', b.like), h('span', '', `Say “${b.say}”. Also called ${b.name}. With 1,000 items: ${b.at[0].toLowerCase() + b.at.slice(1)}.`)),
    h('div', 'yours', b.o === time ? h('em', '', 'Your time') : null, b.o === space ? h('em', '', 'Your space') : null)))
}

export const drawMakers = () => MAKERS.map(([code, text]) => h('li', '', ...rich(`⟦${code}⟧ ${text}`)))
