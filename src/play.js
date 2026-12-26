import { basicSetup, EditorView } from 'codemirror'
import { Compartment, EditorState, StateEffect, StateField, RangeSetBuilder } from '@codemirror/state'
import { Decoration, GutterMarker, gutter } from '@codemirror/view'
import { javascript } from '@codemirror/lang-javascript'
import { python } from '@codemirror/lang-python'
import { HighlightStyle, syntaxHighlighting, indentUnit } from '@codemirror/language'
import { tags } from '@lezer/highlight'
import { recipes, applyTry, triesFor, forLang } from './recipes.js'
import { drawStep, changes, brief, h } from './view.js'
import { createHero } from './hero.js'
import { createMenu } from './menu.js'
import { choose } from './popover.js'
import './play.css'

/* global WORKER_SOURCE */
const $ = id => document.getElementById(id)
const STORE = 'dosa.v2'
const FIELDS = ['call', 'expect', 'grow']
const state = { id: 'duplicate', lang: 'js', goal: {}, speed: 400, tall: 0, run: null, growth: null, at: 0, playing: false, order: null, previous: null }

let hero = { cook () {}, spell () {} }
try { hero = createHero($('hero')) } catch { document.body.classList.add('flat') }

const setMarks = StateEffect.define()
class Count extends GutterMarker {
  constructor (n) { super(); this.n = n }
  eq (other) { return other.n === this.n }
  toDOM () { return document.createTextNode(this.n > 999 ? Math.round(this.n / 1000) + 'k×' : this.n + '×') }
}
const marks = StateField.define({
  create: () => ({ lines: Decoration.none, hits: {} }),
  update (value, tr) {
    for (const e of tr.effects) {
      if (!e.is(setMarks)) continue
      const b = new RangeSetBuilder()
      const { line, kind, hits } = e.value
      if (line && line <= tr.state.doc.lines) b.add(tr.state.doc.line(line).from, tr.state.doc.line(line).from, Decoration.line({ class: 'at-' + kind }))
      return { lines: b.finish(), hits: hits || {} }
    }
    return tr.docChanged ? { lines: value.lines.map(tr.changes), hits: value.hits } : value
  },
  provide: f => EditorView.decorations.from(f, v => v.lines)
})

const colours = HighlightStyle.define([
  { tag: [tags.keyword, tags.controlKeyword, tags.definitionKeyword], color: '#ff9d6b' },
  { tag: [tags.string, tags.special(tags.string)], color: '#9fdc8c' },
  { tag: [tags.number, tags.bool, tags.null], color: '#ffd166' },
  { tag: tags.comment, color: '#a08c7d', fontStyle: 'italic' },
  { tag: [tags.function(tags.variableName), tags.function(tags.propertyName)], color: '#8fd3ff' },
  { tag: tags.definition(tags.variableName), color: '#fff3dc' }
])

const language = new Compartment()
const speak = lang => lang === 'py' ? [python(), indentUnit.of('    ')] : [javascript(), indentUnit.of('  ')]

const editor = new EditorView({
  parent: $('editor'),
  state: EditorState.create({
    extensions: [
      basicSetup, language.of(speak('js')), syntaxHighlighting(colours), marks,
      gutter({ class: 'counts', lineMarker: (view, block) => { const n = view.state.field(marks).hits[view.state.doc.lineAt(block.from).number]; return n ? new Count(n) : null }, lineMarkerChange: u => u.transactions.some(t => t.effects.some(e => e.is(setMarks))) }),
      EditorView.contentAttributes.of({ 'aria-label': 'Your code' }),
      EditorView.updateListener.of(u => { if (u.docChanged) changed() })
    ]
  })
})
const code = () => editor.state.doc.toString()
const setCode = text => editor.dispatch({ changes: { from: 0, to: editor.state.doc.length, insert: text } })

let job = 0
let debounce = 0
let guard = 0
let patience = 0
const cooks = { js: { worker: null, busy: false }, py: { worker: null, busy: false, ready: false } }

const blob = text => URL.createObjectURL(new Blob([text], { type: 'text/javascript' }))

function hire (lang) {
  const c = cooks[lang]
  c.worker?.terminate()
  c.busy = c.ready = false
  c.worker = lang === 'js' ? new Worker(blob(WORKER_SOURCE)) : new Worker(blob(window.DOSA_PYTHON.worker))
  if (lang === 'py') c.worker.postMessage({ parts: window.DOSA_PYTHON.parts })
  if (lang === 'py') c.worker.onerror = e => { if (!c.ready) say('bad', 'Python couldn’t start', e.message || 'This browser may be too old.') }
  c.worker.onmessage = ({ data }) => {
    if (data.ready) { c.ready = true; if (state.lang === 'py') cook() }
    if (data.failed) say('bad', 'Python couldn’t start', data.failed)
    if (data.crashed) { hire(lang); if (state.waiting) receive(tooLong()); else receiveGrowth({ problem: 'the runs got too deep' }) }
    if (data.id !== job) return
    if (data.run) receive(data.run)
    if ('growth' in data) receiveGrowth(data.growth)
    if (data.finished) { c.busy = false; clearTimeout(guard) }
  }
}

const tooLong = () => ({ status: 'stuck', steps: [], hits: {}, total: 0, frozen: [], logs: [], pointers: {} })

let fetching = null
function getPython () {
  if (window.DOSA_PYTHON) return Promise.resolve()
  return (fetching ||= new Promise((resolve, reject) => {
    const tag = document.createElement('script')
    tag.src = 'dist/python.js'
    tag.onload = resolve
    tag.onerror = () => { fetching = null; reject(new Error('dist/python.js is missing')) }
    document.head.append(tag)
  }))
}

function changed () {
  save()
  pause()
  clearTimeout(debounce)
  debounce = setTimeout(cook, 220)
}

async function cook () {
  const { lang } = state
  const c = cooks[lang]
  if (lang === 'py' && !c.ready) {
    say('typing', 'Warming up Python…', 'Only the first time takes a moment.')
    if (c.worker) return
    try { await getPython() } catch (e) { return say('bad', 'Python couldn’t start', e.message) }
    if (!c.worker) hire('py')
    return
  }
  // JavaScript restarts instantly. Python is slow to start, so it finishes its current run and takes the newest code.
  if (lang === 'js' && (!c.worker || c.busy)) hire('js')
  job++
  c.busy = true
  clearTimeout(guard)
  guard = setTimeout(() => {
    hire(lang)
    if (state.waiting) receive(tooLong())
    else receiveGrowth({ problem: 'it took too long to measure' })
  }, 12000)
  state.waiting = true
  $('costs').classList.add('measuring')
  c.worker.postMessage({ id: job, lang, code: code(), call: $('call').value, expect: $('expect').value, grow: $('grow').value })
}

const HEAT = { '1': 1, 'log n': 1, n: 1, 'n log n': 1, 'n²': 2, 'n³': 2, '2ⁿ': 2 }

function receive (run) {
  state.waiting = false
  clearTimeout(patience)
  if (run.status === 'syntax') {
    say('typing', 'Still typing…', '')
    document.body.classList.add('stale')
    hero.cook(0)
    patience = setTimeout(() => {
      say('typing', run.field ? 'One of the boxes under your code isn’t finished' : run.line ? `Can’t read line ${run.line} yet` : 'Can’t read this yet', run.message)
      if (!run.field && run.line) editor.dispatch({ effects: setMarks.of({ line: run.line, kind: 'bad', hits: {} }) })
    }, 1300)
    return
  }
  document.body.classList.remove('stale')
  state.run = run
  state.tall = 0
  const call = $('call').value.trim() || run.picked || ''
  $('call').placeholder = run.picked ? run.picked : 'function(input)'
  $('call-label').textContent = run.picked ? 'Run this (picked for you)' : 'Run this'
  const failed = { wrong: 1, stuck: 1, error: 1 }[run.status]
  if (run.status === 'pass') say('good', 'Works', `${call} gave ${brief(run.got)}`)
  if (run.status === 'done') say('good', 'Finished', call ? `${call} gave ${brief(run.got)}` : 'Your code ran to the end')
  if (run.status === 'wrong') say('bad', 'Wrong answer', `Expected ${brief(run.want)}, got ${brief(run.got)}`)
  if (run.status === 'error') say('bad', run.line ? `Broke on line ${run.line}` : 'Broke before it started', run.message)
  if (run.status === 'stuck') {
    say('bad', 'Never finishes', run.deep
      ? 'The function keeps calling itself and never stops.'
      : `Stopped after ${(run.ops || 200000).toLocaleString('en-US')} steps. ${run.frozen.length ? `${run.frozen.join(', ')} stopped changing.` : ''}`)
  }
  if (failed) {
    hero.cook(2)
    state.growth = null
    setOrder(null)
    drawGrowth()
  }
  state.at = failed ? Math.max(0, run.steps.length - 1) : 0
  $('logs').replaceChildren(...run.logs.slice(0, 50).map(line => h('div', '', line.map(x => brief(x)).join(' '))))
  $('output').hidden = !run.logs.length
  drawAt()
}

function receiveGrowth (growth) {
  state.growth = growth
  setOrder(growth?.time || null)
  if (state.run && ['pass', 'done'].includes(state.run.status)) {
    hero.cook(HEAT[growth?.time] ?? 1)
    if (HEAT[growth?.time] === 2) $('status-title').textContent = 'Works, but it gets slow with big inputs'
  }
  drawGrowth()
  save()
}

function setOrder (order) {
  if (order && state.order && order !== state.order) state.previous = state.order
  if (order) state.order = order
  $('order').textContent = order ? `O(${order})` : 'O(?)'
  hero.spell(order)
  $('was').textContent = order && state.previous && state.previous !== order ? `It was O(${state.previous}) time before your change.` : ''
  drawCosts()
}

const ORDERS = ['1', 'log n', 'n', 'n log n', 'n²', 'n³', '2ⁿ']

function drawCosts () {
  $('costs').classList.remove('measuring')
  for (const key of ['time', 'space']) {
    const now = state.growth?.[key]
    const goal = state.goal[key]
    $(key).textContent = now ? `O(${now})` : 'O(?)'
    const met = goal && now && ORDERS.indexOf(now) <= ORDERS.indexOf(goal)
    const button = $(`${key}-goal`)
    button.className = 'goal ' + (goal ? now ? met ? 'met' : 'missed' : 'set' : '')
    button.textContent = goal ? met ? `Goal O(${goal}) met` : `Goal O(${goal})` : 'Set a goal'
  }
}

for (const key of ['time', 'space']) {
  $(`${key}-goal`).onclick = e => choose(e.currentTarget, [{ value: '', label: 'No goal' }, ...ORDERS.map(o => ({ value: o, label: `O(${o})` }))], state.goal[key] || '', v => {
    state.goal = { ...state.goal, [key]: v || undefined }
    drawCosts()
    save()
  })
}

function say (kind, title, detail) {
  $('status').className = kind
  $('status-title').textContent = title
  $('status-detail').textContent = detail
}

const DOUBLE = { '1': 'Same work', 'log n': 'Barely more', n: '2× work', 'n log n': 'Just over 2×', 'n²': '4× work', 'n³': '8× work', '2ⁿ': 'Explodes' }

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

function drawGrowth () {
  const g = state.growth
  const ok = g?.points?.length > 1
  $('measured').hidden = !ok
  $('meaning').hidden = ok
  if (!ok) {
    const status = state.run?.status
    $('meaning').textContent = g?.problem ? `Couldn’t measure growth: ${g.problem}` : ['wrong', 'error', 'stuck'].includes(status) ? 'Fix the code to see how its work grows.' : g?.nothing ? 'Add a list or a number, or write a function, and the cost appears here.' : 'Measuring…'
    return
  }
  const last = g.points.at(-1)
  const n = last.n.toLocaleString('en-US')
  const top = Math.max(...g.points.map(p => p.ops))
  const pts = g.points.map(p => [8 + p.n / last.n * 284, 104 - p.ops / top * 92])
  const line = curve(pts)
  $('chart').dataset.heat = HEAT[g.time] ?? 0
  $('time-line').setAttribute('d', line)
  $('time-area').setAttribute('d', `${line}L${pts.at(-1)[0]} 104L${pts[0][0]} 104Z`)
  $('dots').replaceChildren(...pts.map(([x, y]) => {
    const dot = document.createElementNS('http://www.w3.org/2000/svg', 'circle')
    for (const [k, v] of [['cx', x], ['cy', y], ['r', 3.4]]) dot.setAttribute(k, v)
    return dot
  }))
  $('chart-end').textContent = `n = ${n}`
  $('steps').textContent = last.ops.toLocaleString('en-US')
  $('steps-label').textContent = `steps at n = ${n}`
  $('double').textContent = DOUBLE[g.time] || 'Unclear'
  $('how').textContent = `${g.how}. ${g.points.length} real runs, so a strong estimate, not a proof.`
  $('grow').placeholder = g.picked ? g.picked : 'picked for you'
}

function drawAt () {
  const run = state.run
  if (!run) return
  const n = run.steps.length
  const step = run.steps[state.at]
  const before = run.steps[state.at - 1]
  $('slider').max = Math.max(0, n - 1)
  $('slider').value = state.at
  $('slider').disabled = n < 2
  $('slider').style.setProperty('--at', n > 1 ? state.at / (n - 1) : 0)
  const more = run.total > n ? ` (first ${n.toLocaleString('en-US')} of ${run.total.toLocaleString('en-US')})` : ''
  $('where').textContent = n ? `Step ${(state.at + 1).toLocaleString('en-US')} of ${n.toLocaleString('en-US')}${more}` : 'Nothing ran yet'
  if (!step) return $('stage').replaceChildren(h('p', 'hint', 'No steps to show.'))
  const last = state.at === n - 1
  const bad = last && ['error', 'stuck'].includes(run.status) && run.total <= n
  editor.dispatch({ effects: setMarks.of({ line: bad ? run.line : step.line, kind: bad ? 'bad' : 'step', hits: run.hits }) })
  const news = changes(step, before)
  $('news').textContent = `About to run line ${step.line}.` + (news.length ? ` Just changed: ${news.join(', ')}` : '')
  const stack = step.stack.slice(1)
  const shown = stack.length > 7 ? [`${stack.length - 6} more`, ...stack.slice(-6)] : stack
  $('stack').replaceChildren(...shown.map(f => h('li', '', f)))
  $('stage').style.minHeight = state.tall + 'px'
  $('stage').replaceChildren(step.vars.length ? drawStep(step, before, run.pointers) : h('p', 'hint', 'No variables yet.'))
  state.tall = Math.max(state.tall, $('stage').offsetHeight)
}

let timer = 0
function pause () {
  state.playing = false
  clearInterval(timer)
  $('play').classList.remove('on')
  $('play').setAttribute('aria-label', 'Play')
}
function go (to) {
  if (!state.run?.steps.length) return
  state.at = Math.max(0, Math.min(state.run.steps.length - 1, to))
  drawAt()
  follow(state.run.steps[state.at].line)
}
// Scrolls only the editor, never the page.
function follow (line) {
  if (line > editor.state.doc.lines) return
  const { top, bottom } = editor.lineBlockAt(editor.state.doc.line(line).from)
  const box = editor.scrollDOM
  if (top < box.scrollTop) box.scrollTop = top - 30
  else if (bottom + 12 > box.scrollTop + box.clientHeight) box.scrollTop = bottom + 30 - box.clientHeight
}
$('play').onclick = () => {
  if (state.playing) return pause()
  if (!state.run?.steps.length) return
  if (state.at >= state.run.steps.length - 1) go(0)
  state.playing = true
  $('play').classList.add('on')
  $('play').setAttribute('aria-label', 'Pause')
  timer = setInterval(() => { go(state.at + 1); if (state.at >= state.run.steps.length - 1) pause() }, state.speed)
}
for (const b of $('speed').children) {
  b.onclick = () => {
    state.speed = Number(b.dataset.ms)
    for (const x of $('speed').children) x.setAttribute('aria-pressed', x === b)
    if (state.playing) { pause(); $('play').click() }
  }
}
$('back').onclick = () => { pause(); go(state.at - 1) }
$('next').onclick = () => { pause(); go(state.at + 1) }
$('slider').oninput = e => { pause(); go(Number(e.target.value)) }

const STARTER = { js: '', py: '' }
const recipeOf = id => recipes.find(r => r.id === id)

function drawTries () {
  const recipe = recipeOf(state.id)
  const tries = recipe ? triesFor(recipe, state.lang) : []
  $('tries').replaceChildren(...tries.map(t => {
    const b = h('button', 'try', t.label)
    b.type = 'button'
    b.onclick = () => {
      const original = recipe[state.lang]
      const next = applyTry(original, t, state.lang)
      setCode(next)
      const line = next.split('\n').findIndex((l, i) => l !== original.split('\n')[i])
      if (line >= 0) follow(line + 1)
    }
    return b
  }))
  $('try-row').hidden = !tries.length
}

const fresh = (id, lang) => {
  const r = recipeOf(id)
  return r ? { code: r[lang], call: forLang(r.call, lang), expect: forLang(r.expect, lang), grow: r.grow } : { code: STARTER[lang] }
}
const titleOf = (id, text) => recipeOf(id)?.name || /(?:function|def)\s+(\w+)/.exec(text || '')?.[1] || /(?:const|let)\s+(\w+)\s*=\s*(?:\(|\w+\s*=>)/.exec(text || '')?.[1] || 'Untitled page'

function open (id, lang, doc = read().docs?.[`${id}:${lang}`] || fresh(id, lang)) {
  Object.assign(state, { id, lang, order: null, previous: null, goal: doc.goal || {}, growth: null, run: null })
  for (const f of FIELDS) { $(f).value = String(doc[f] ?? ''); $(f).placeholder = '' }
  $('call-label').textContent = 'Run this'
  $('expect').placeholder = 'optional'
  $('notes').value = String(doc.notes ?? '')
  for (const b of $('lang').children) b.setAttribute('aria-pressed', b.dataset.lang === lang)
  editor.dispatch({ effects: [language.reconfigure(speak(lang)), setMarks.of({ hits: {} })] })
  setCode(String(doc.code ?? ''))
  for (const el of [$('stage'), $('stack'), $('logs')]) el.replaceChildren()
  $('news').textContent = $('where').textContent = ''
  $('output').hidden = true
  drawTries()
  setOrder(null)
  drawGrowth()
  changed()
  if (!code().trim()) editor.focus()
}

const doc = () => ({ app: 'dosa', version: 2, id: state.id, lang: state.lang, code: code(), call: $('call').value, expect: $('expect').value, grow: $('grow').value, notes: $('notes').value, goal: state.goal, title: titleOf(state.id, code()), time: state.growth?.time, space: state.growth?.space })
function read () {
  try {
    const now = JSON.parse(localStorage.getItem(STORE))
    if (now) return now
    // Work saved by the first version, which had one language and one blank page.
    const old = JSON.parse(localStorage.getItem('dosa.v1'))
    const docs = {}
    for (const [id, d] of Object.entries(old?.docs || {})) if (!['list', 'tree'].includes(id)) docs[`${id === 'blank' ? 'page-1' : id}:js`] = d
    return { docs }
  } catch { return {} }
}
function save () {
  $('title').textContent = titleOf(state.id, code())
  try {
    const all = read()
    localStorage.setItem(STORE, JSON.stringify({ last: [state.id, state.lang], docs: { ...all.docs, [`${state.id}:${state.lang}`]: doc() } }))
    $('saved').textContent = 'Saved'
  } catch { $('saved').textContent = 'Can’t autosave here. Use Save file.' }
}

const pages = () => Object.entries(read().docs || {}).filter(([k, d]) => k.startsWith('page-') && d.code?.trim())
  .map(([k, d]) => ({ id: k, title: `${titleOf('', d.code)}${k.endsWith(':py') ? ' (Python)' : ''}`, time: d.time, space: d.space }))
const newPage = () => {
  const taken = Object.keys(read().docs || {}).map(k => Number(/^page-(\d+)/.exec(k)?.[1] || 0))
  open(`page-${Math.max(0, ...taken) + 1}`, state.lang)
}
const menu = createMenu({ blank: newPage, pages, pick: id => { const [name, lang] = id.split(':'); open(name, lang || state.lang) } })
$('browse').onclick = () => menu.open(recipeOf(state.id) ? state.id : `${state.id}:${state.lang}`)
$('blank').onclick = newPage
for (const b of $('lang').children) b.onclick = () => { if (b.dataset.lang !== state.lang) open(state.id, b.dataset.lang) }

document.addEventListener('keydown', e => {
  if (e.target.closest('input, textarea, button, a, summary, dialog, .choices, .cm-editor') || e.metaKey || e.ctrlKey || e.altKey) return
  const act = { ArrowLeft: 'back', ArrowRight: 'next', ' ': 'play' }[e.key]
  if (act) { e.preventDefault(); $(act).click() }
})

$('reset').onclick = () => open(state.id, state.lang, { ...fresh(state.id, state.lang), notes: $('notes').value, goal: state.goal })
for (const f of FIELDS) $(f).oninput = changed
$('notes').oninput = save
$('save').onclick = () => {
  const a = h('a')
  a.href = URL.createObjectURL(new Blob([JSON.stringify(doc(), null, 2)], { type: 'application/json' }))
  a.download = `${titleOf(state.id, code()).toLowerCase().replace(/\W+/g, '-')}.dosa.json`
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}
$('open').onclick = () => $('file').click()
$('file').onchange = async e => {
  const file = e.target.files[0]
  e.target.value = ''
  if (!file) return
  try {
    const saved = JSON.parse(await file.text())
    if (saved.app !== 'dosa') throw new Error()
    newPage()
    open(state.id, saved.lang === 'py' ? 'py' : 'js', saved)
  } catch { say('bad', 'Couldn’t open that file', 'Choose a file that DOSA saved, ending in .dosa.json') }
}

const [lastId, lastLang] = read().last || ['duplicate', 'js']
open(lastId, lastLang)
