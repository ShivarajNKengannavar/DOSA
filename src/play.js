import { basicSetup, EditorView } from 'codemirror'
import { EditorState, StateEffect, StateField, RangeSetBuilder } from '@codemirror/state'
import { Decoration, GutterMarker, gutter } from '@codemirror/view'
import { javascript } from '@codemirror/lang-javascript'
import { HighlightStyle, syntaxHighlighting } from '@codemirror/language'
import { tags } from '@lezer/highlight'
import { recipes, applyTry } from './recipes.js'
import { drawStep, changes, brief, h } from './view.js'
import { createPan } from './pan.js'
import './play.css'

/* global WORKER_SOURCE */
const $ = id => document.getElementById(id)
const STORE = 'dosa.v1'
const FIELDS = ['call', 'expect', 'grow']
const state = { recipe: 'duplicate', run: null, growth: null, at: 0, playing: false, order: null, previous: null }

let pan = { cook () {} }
try { pan = createPan($('pan')) } catch { $('pan').hidden = true }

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

const editor = new EditorView({
  parent: $('editor'),
  state: EditorState.create({
    extensions: [
      basicSetup, javascript(), syntaxHighlighting(colours), marks,
      gutter({ class: 'counts', lineMarker: (view, block) => { const n = view.state.field(marks).hits[view.state.doc.lineAt(block.from).number]; return n ? new Count(n) : null }, lineMarkerChange: u => u.transactions.some(t => t.effects.some(e => e.is(setMarks))) }),
      EditorView.contentAttributes.of({ 'aria-label': 'Your code' }),
      EditorView.updateListener.of(u => { if (u.docChanged) changed() })
    ]
  })
})
const code = () => editor.state.doc.toString()
const setCode = text => editor.dispatch({ changes: { from: 0, to: editor.state.doc.length, insert: text } })

let worker = null
let job = 0
let debounce = 0
let guard = 0
let patience = 0

function freshWorker () {
  worker?.terminate()
  worker = new Worker(URL.createObjectURL(new Blob([WORKER_SOURCE], { type: 'text/javascript' })))
  worker.onmessage = ({ data }) => {
    if (data.id !== job) return
    if (data.run) receive(data.run)
    if ('growth' in data) { clearTimeout(guard); worker.busy = false; receiveGrowth(data.growth) }
  }
}

function changed () {
  save()
  pause()
  clearTimeout(debounce)
  debounce = setTimeout(cook, 220)
}

function cook () {
  if (!worker || worker.busy) freshWorker()
  job++
  worker.busy = true
  clearTimeout(guard)
  guard = setTimeout(() => {
    freshWorker()
    if (state.waiting) receive({ status: 'stuck', steps: [], hits: {}, total: 0, frozen: [], logs: [], pointers: {} })
    else receiveGrowth({ problem: 'it took too long to measure' })
  }, 9000)
  state.waiting = true
  worker.postMessage({ id: job, code: code(), call: $('call').value, expect: $('expect').value, grow: $('grow').value })
}

const HEAT = { '1': 1, 'log n': 1, n: 1, 'n log n': 1, 'n²': 2, 'n³': 2, '2ⁿ': 2 }

function receive (run) {
  state.waiting = false
  clearTimeout(patience)
  if (run.status === 'syntax') {
    worker.busy = false
    clearTimeout(guard)
    say('typing', 'Still typing…', '')
    document.body.classList.add('stale')
    pan.cook(0)
    patience = setTimeout(() => {
      say('typing', run.field ? 'One of the boxes under your code isn’t finished' : `Can’t read line ${run.line} yet`, run.message)
      if (!run.field) editor.dispatch({ effects: setMarks.of({ line: run.line, kind: 'bad', hits: {} }) })
    }, 1300)
    return
  }
  document.body.classList.remove('stale')
  state.run = run
  const call = $('call').value.trim() || 'Your code'
  const failed = { wrong: 1, stuck: 1, error: 1 }[run.status]
  if (run.status === 'pass') say('good', 'Works', `${call} gave ${brief(run.got)}`)
  if (run.status === 'done') say('good', 'Finished', $('call').value.trim() ? `${call} gave ${brief(run.got)}` : 'Your code ran to the end')
  if (run.status === 'wrong') say('bad', 'Wrong answer', `Expected ${brief(run.want)}, got ${brief(run.got)}`)
  if (run.status === 'error') say('bad', `Broke on line ${run.line}`, run.message)
  if (run.status === 'stuck') {
    say('bad', 'Never finishes', run.deep
      ? 'The function keeps calling itself and never stops.'
      : `Stopped after ${(run.ops || 200000).toLocaleString('en-US')} steps. ${run.frozen.length ? `${run.frozen.join(', ')} stopped changing.` : ''}`)
  }
  if (failed) {
    worker.busy = false
    clearTimeout(guard)
    pan.cook(2)
    setOrder(null)
    state.growth = null
    drawGrowth()
  }
  state.at = failed ? Math.max(0, run.steps.length - 1) : 0
  $('logs').replaceChildren(...run.logs.slice(0, 50).map(line => h('div', '', line.map(x => brief(x)).join(' '))))
  $('output').hidden = !run.logs.length
  drawAt()
}

function receiveGrowth (growth) {
  worker.busy = false
  clearTimeout(guard)
  state.growth = growth
  setOrder(growth?.time || null)
  if (state.run && ['pass', 'done'].includes(state.run.status)) {
    pan.cook(HEAT[growth?.time] ?? 1)
    if (HEAT[growth?.time] === 2) $('status-title').textContent = 'Works, but it gets slow with big inputs'
  }
  drawGrowth()
}

function setOrder (order) {
  if (order && state.order && order !== state.order) state.previous = state.order
  if (order) state.order = order
  $('order').textContent = order ? `O(${order})` : 'O(?)'
  $('order').dataset.heat = order ? HEAT[order] : 0
  $('was').textContent = order && state.previous && state.previous !== order ? `It was O(${state.previous}) before your change.` : ''
}

function say (kind, title, detail) {
  $('status').className = kind
  $('status-title').textContent = title
  $('status-detail').textContent = detail
}

const MEANING = {
  '1': 'Double the input: the same work.',
  'log n': 'Double the input: just a little more work.',
  n: 'Double the input: 2× the work.',
  'n log n': 'Double the input: a bit over 2× the work.',
  'n²': 'Double the input: 4× the work.',
  'n³': 'Double the input: 8× the work.',
  '2ⁿ': 'Every few extra items double the work.'
}

function drawGrowth () {
  const g = state.growth
  const ok = g?.points?.length > 1
  $('chart').style.visibility = ok ? 'visible' : 'hidden'
  if (!ok) {
    const failed = state.run && ['wrong', 'error', 'stuck'].includes(state.run.status)
    $('meaning').textContent = g?.problem ? `Couldn’t measure growth: ${g.problem}` : state.run?.status === 'error' || state.run?.status === 'stuck' ? 'Fix the code and I’ll measure how the work grows.' : failed ? 'Measuring…' : 'Fill in “Try bigger inputs” to measure how the work grows.'
    $('space').textContent = ''
    return
  }
  const last = g.points.at(-1)
  const path = key => {
    const top = Math.max(...g.points.map(p => p[key]), 1)
    return g.points.map((p, i) => `${i ? 'L' : 'M'}${(6 + p.n / last.n * 228).toFixed(1)} ${(82 - p[key] / top * 74).toFixed(1)}`).join('')
  }
  $('time-line').setAttribute('d', path('ops'))
  $('time-line').dataset.heat = HEAT[g.time] ?? 0
  $('chart-end').textContent = `n = ${last.n.toLocaleString('en-US')}`
  $('meaning').textContent = (g.time ? MEANING[g.time] : 'The growth doesn’t match a common shape.') + ` ${last.ops.toLocaleString('en-US')} steps at n = ${last.n.toLocaleString('en-US')}.`
  $('space').textContent = g.space ? `Extra memory: O(${g.space})` : ''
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
  $('stage').replaceChildren(step.vars.length ? drawStep(step, before, run.pointers) : h('p', 'hint', 'No variables yet.'))
}

let timer = 0
function pause () {
  state.playing = false
  clearInterval(timer)
  $('play').textContent = 'Play'
}
function go (to) {
  if (!state.run?.steps.length) return
  state.at = Math.max(0, Math.min(state.run.steps.length - 1, to))
  drawAt()
}
$('play').onclick = () => {
  if (state.playing) return pause()
  if (!state.run?.steps.length) return
  if (state.at >= state.run.steps.length - 1) go(0)
  state.playing = true
  $('play').textContent = 'Pause'
  timer = setInterval(() => { go(state.at + 1); if (state.at >= state.run.steps.length - 1) pause() }, Number($('speed').value))
}
$('speed').onchange = () => { if (state.playing) { pause(); $('play').click() } }
$('back').onclick = () => { pause(); go(state.at - 1) }
$('next').onclick = () => { pause(); go(state.at + 1) }
$('slider').oninput = e => { pause(); go(Number(e.target.value)) }

function drawTries () {
  const recipe = recipes.find(r => r.id === state.recipe)
  $('tries').replaceChildren(...recipe.tries.map(t => {
    const b = h('button', 'try', t.label)
    b.type = 'button'
    b.onclick = () => {
      const next = applyTry(recipe.code, t)
      setCode(next)
      const line = [...next.split('\n').entries()].find(([i, l]) => l !== recipe.code.split('\n')[i])?.[0]
      if (line !== undefined) editor.dispatch({ effects: EditorView.scrollIntoView(editor.state.doc.line(line + 1).from, { y: 'center' }) })
    }
    return b
  }))
  $('try-row').hidden = !recipe.tries.length
}

function open (doc) {
  state.recipe = recipes.some(r => r.id === doc.recipe) ? doc.recipe : 'blank'
  state.order = state.previous = null
  $('recipe').value = state.recipe
  for (const f of FIELDS) $(f).value = String(doc[f] ?? '')
  $('notes').value = String(doc.notes ?? '')
  setCode(String(doc.code ?? ''))
  drawTries()
  changed()
}

const doc = () => ({ app: 'dosa', version: 1, recipe: state.recipe, code: code(), call: $('call').value, expect: $('expect').value, grow: $('grow').value, notes: $('notes').value })
const read = () => { try { return JSON.parse(localStorage.getItem(STORE)) || {} } catch { return {} } }
function save () {
  try {
    const all = read()
    localStorage.setItem(STORE, JSON.stringify({ last: state.recipe, docs: { ...all.docs, [state.recipe]: doc() } }))
    $('saved').textContent = 'Saved on this laptop'
  } catch { $('saved').textContent = 'Can’t autosave here. Use Save file.' }
}

$('recipe').append(...recipes.map(r => new Option(r.name, r.id)))
$('recipe').onchange = e => { const r = recipes.find(x => x.id === e.target.value); open(read().docs?.[r.id] || { ...r, recipe: r.id }) }
$('reset').onclick = () => { const r = recipes.find(x => x.id === state.recipe); open({ ...r, recipe: r.id, notes: $('notes').value }) }
for (const f of FIELDS) $(f).oninput = changed
$('notes').oninput = save
$('save').onclick = () => {
  const a = h('a')
  a.href = URL.createObjectURL(new Blob([JSON.stringify(doc(), null, 2)], { type: 'application/json' }))
  a.download = `${state.recipe}.dosa.json`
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
    open(saved)
  } catch { say('bad', 'Couldn’t open that file', 'Choose a file that DOSA saved, ending in .dosa.json') }
}

const saved = read()
const first = recipes.find(r => r.id === saved.last) || recipes[0]
open(saved.docs?.[first.id] || { ...first, recipe: first.id })
