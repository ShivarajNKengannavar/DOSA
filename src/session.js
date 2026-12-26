import { fit } from './fit.js'
import { plan, scale } from './auto.js'
import { addHints } from './hints.js'

// Names the variables that stood still while the code was going round in circles.
function frozenNames (steps) {
  const tail = steps.slice(-120)
  if (tail.length < 120) return []
  const still = list => ([name, v]) => v.k === 'p' && list.every(s => {
    const hit = s.vars.find(x => x[0] === name)
    return !hit || hit[1].v === v.v
  })
  const frozen = tail.at(-1).vars.filter(still(tail))
  const moved = frozen.filter(x => !still(steps)(x))
  return (moved.length ? moved : frozen).map(x => x[0])
}

function judge (raw, pointers) {
  if (raw.kind === 'syntax') return { status: 'syntax', field: raw.field, message: raw.message }
  const out = { steps: raw.steps, hits: raw.hits, total: raw.recorded, ops: raw.ops, logs: raw.logs, line: raw.line, pointers }
  if (raw.kind === 'halt' || raw.kind === 'recursion') return { ...out, status: 'stuck', frozen: frozenNames(raw.steps), deep: raw.kind === 'recursion' || raw.steps.at(-1)?.stack.length > 500 }
  if (raw.kind === 'error') return { ...out, status: 'error', message: raw.message }
  return { ...out, got: raw.got, want: raw.want, status: raw.want ? raw.same ? 'pass' : 'wrong' : 'done' }
}

const pause = () => new Promise(resolve => setTimeout(resolve, 0))

async function sample (probe, sizes, stale) {
  const points = []
  for (const n of sizes) {
    await pause()
    if (stale()) return null
    const r = probe(n)
    if (r.kind === 'halt' || r.kind === 'recursion') return { points, broke: n }
    if (r.kind !== 'done') throw new Error(r.message || 'this input did not work')
    points.push({ n, ops: r.ops, space: r.space })
  }
  return { points, broke: null }
}

export async function growth (probe, stale = () => false) {
  let got = await sample(probe, [16, 32, 64, 128, 256, 512, 1024], stale)
  const dense = got && got.points.length < 4
  if (dense) got = await sample(probe, Array.from({ length: 22 }, (_, i) => i + 3), stale)
  if (!got) return null
  const { points } = got
  if (points.length < 4) return { ...got, time: null, space: null }
  return { ...got, time: fit(points.map(p => [p.n, p.ops]), dense), space: fit(points.map(p => [p.n, p.space]), dense) }
}

// One piece of code from start to finish. `tool` is the JavaScript or the Python recorder.
export async function cook (tool, { lang, code, call = '', expect = '', grow = '' }, post, stale = () => false) {
  const info = tool.analyze(code)
  if (info.syntax) return post({ run: { status: 'syntax', line: info.line, message: info.message } })
  call = call.trim()
  grow = grow.trim().replace(/^\(?n\)?\s*=>\s*|^lambda\s+n\s*:\s*/, '')
  const plans = plan(info, lang)
  const picked = {}
  let best = 0
  let run
  if (!call && plans.length && !info.callsOwn) {
    const tried = []
    for (const p of plans) {
      tried.push(judge(tool.cook(code, p.run, ''), info.pointers))
      if (tried.at(-1).status === 'done') break
    }
    best = Math.max(0, tried.findIndex(t => t.status === 'done'))
    run = tried[best]
    picked.call = plans[best].run
  } else run = judge(tool.cook(code, call, expect.trim()), info.pointers)
  post({ run: { ...run, picked: picked.call, lines: addHints(info.lines, code, lang) } })
  if (['syntax', 'error', 'stuck'].includes(run.status)) return

  const attempts = []
  if (grow) attempts.push({ how: `Measured with ${grow}`, probe: n => tool.probe(code, grow, n) })
  else if (plans.length) for (const p of [plans[best], ...plans.filter((_, i) => i !== best)]) attempts.push({ how: `Measured with ${p.grow}`, grow: p.grow, hard: p.hard, probe: n => tool.probe(code, p.grow, n) })
  else {
    const bigger = scale(code, info.literals)
    if (bigger) attempts.push({ how: `Measured by making ${bigger.names.join(' and ')} ${bigger.kind === 'int' ? 'bigger' : 'longer'}`, probe: n => tool.probe(bigger.at(n), '', n) })
  }
  if (!attempts.length) return post({ growth: { nothing: true } })
  let problem
  for (const { how, grow, hard, probe } of attempts) {
    try {
      const g = await growth(probe, stale)
      if (!g) return
      // A search that stops early by luck shows no pattern, so look for something that isn't there.
      if (!g.time && !g.broke && hard && hard !== grow) {
        const slow = await growth(n => tool.probe(code, hard, n), stale).catch(() => ({}))
        if (!slow) return
        if (slow.time) return post({ growth: { ...slow, how: `Measured with ${hard}, looking for something that isn’t there`, picked: hard } })
      }
      return post({ growth: { ...g, how, picked: grow } })
    } catch (e) { problem ||= e.message }
  }
  post({ growth: { problem } })
}
