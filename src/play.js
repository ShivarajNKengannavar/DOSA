import { basicSetup, EditorView } from 'codemirror'
import { Compartment, EditorState, StateEffect, StateField, RangeSetBuilder } from '@codemirror/state'
import { Decoration, GutterMarker, gutter } from '@codemirror/view'
import { javascript } from '@codemirror/lang-javascript'
import { cpp } from '@codemirror/lang-cpp'
import { java } from '@codemirror/lang-java'
import { python } from '@codemirror/lang-python'
import { HighlightStyle, syntaxHighlighting, indentUnit } from '@codemirror/language'
import { tags } from '@lezer/highlight'
import { recipes, applyTry, triesFor, forLang, swapFor } from './recipes.js'
import { drawStep, changes, brief, h, rich } from './view.js'
import { drawCost, drawGuide, drawMakers } from './cost.js'
import { bigO, GLOSSARY, ORDERS, plain } from './words.js'
import { startTour } from './tour.js'
import { createHero } from './hero.js'
import { createRide } from './towers.js'
import { glide } from './glide.js'
import { createMenu } from './menu.js'
import { choose } from './popover.js'
import './play.css'

/* global WORKER_SOURCE */
const $ = id => document.getElementById(id)
const STORE = 'dosa.v2'
const FIELDS = ['call', 'expect', 'grow', 'typed']
const state = { id: 'duplicate', lang: 'js', goal: {}, speed: 600, zoom: 1, run: null, growth: null, at: 0, playing: false, order: null, previous: null }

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
  { tag: [tags.typeName, tags.standard(tags.typeName), tags.className], color: '#7fe0cf' },
  { tag: tags.definition(tags.variableName), color: '#fff3dc' }
])

const language = new Compartment()
const NAMES = { js: 'JavaScript', py: 'Python', java: 'Java', cpp: 'C++' }
const speak = lang => ({ js: [javascript(), indentUnit.of('  ')], py: [python(), indentUnit.of('    ')], java: [java(), indentUnit.of('    ')], cpp: [cpp(), indentUnit.of('    ')] })[lang]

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
const cooks = { js: { worker: null, busy: false }, java: { worker: null, busy: false }, cpp: { worker: null, busy: false }, py: { worker: null, busy: false, ready: false } }

const blob = text => URL.createObjectURL(new Blob([text], { type: 'text/javascript' }))

function hire (lang) {
  const c = cooks[lang]
  c.worker?.terminate()
  c.busy = c.ready = false
  c.worker = new Worker(blob(lang === 'py' ? window.DOSA_PYTHON.worker : WORKER_SOURCE))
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

// Long code gets tighter lines, and the boxes fold away while the replay is on screen.
const sizeUp = () => document.body.classList.toggle('long', editor.state.doc.lines > 18)

function changed () {
  sizeUp()
  drawTries()
  save()
  pause()
  clearTimeout(debounce)
  debounce = setTimeout(cook, 220)
}

async function cook () {
  const { lang } = state
  const c = cooks[lang]
  if (lang === 'py' && !c.ready) {
    say('typing', 'Warming up Python…', 'Only the first time takes a moment.', '')
    if (c.worker) return
    try { await getPython() } catch (e) { return say('bad', 'Python couldn’t start', e.message) }
    if (!c.worker) hire('py')
    return
  }
  // JavaScript, Java and C++ restart instantly. Python is slow to start, so it finishes its current run and takes the newest code.
  if (lang !== 'py' && (!c.worker || c.busy)) hire(lang)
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
  c.worker.postMessage({ id: job, lang, code: code(), call: $('call').value, expect: $('expect').value, grow: $('grow').value, typed: $('typed').value })
}

const HEAT = { '1': 1, 'log n': 1, n: 1, 'n log n': 1, 'n²': 2, 'n³': 2, '2ⁿ': 2 }

function receive (run) {
  state.waiting = false
  clearTimeout(patience)
  if (run.status === 'syntax') {
    say('typing', 'Still typing…', '', 'DOSA waits until your code is complete, then runs it.')
    document.body.classList.add('stale')
    hero.cook(0)
    patience = setTimeout(() => {
      say('typing', run.field ? 'One of the boxes under your code isn’t finished' : run.line ? `Can’t read line ${run.line} yet` : 'Can’t read this yet', run.message, /cannot|lossy|might not|missing return|effectively final|given types|dereferenced|operand|undeclared|no member|no matching|unknown type|redefinition|private|const/.test(run.message) && ['java', 'cpp'].includes(state.lang) ? `${NAMES[state.lang]} checks names and types before it runs anything, so nothing has run yet.` : 'Something is unfinished or misspelt, such as a missing bracket or quote. DOSA runs your code as soon as it can read it.')
      if (!run.field && run.line) editor.dispatch({ effects: setMarks.of({ line: run.line, kind: 'bad', hits: {} }) })
    }, 1300)
    return
  }
  document.body.classList.remove('stale')
  document.body.classList.toggle('no-code', !code().trim())
  state.run = run
  state.zoom = 1
  const call = $('call').value.trim() || run.picked || ''
  $('call').placeholder = run.picked ? run.picked : ''
  $('call-label').textContent = run.picked ? 'Run this (picked for you)' : 'Run this'
  drawTyped(run)
  const failed = { wrong: 1, stuck: 1, error: 1 }[run.status]
  const got = run.printed ? 'it printed' : 'got'
  const ran = call ? `DOSA ran ⟦${call}⟧` : 'DOSA ran your code'
  if (!code().trim()) say('typing', 'Write some code', 'Type or paste anything on this page.', 'DOSA runs it as you type, then shows every step, the time and the space.')
  else if (run.status === 'pass') say('good', 'It works', `${ran} and ${got} ⟦${brief(run.got)}⟧, which is the right answer.`, badRead(run.typed))
  else if (run.status === 'done' && !run.total) say('typing', 'Nothing has run yet', 'DOSA read your code, but nothing in it was called.', 'Call your code in the “Run this” box' + ({ java: ', or add a ⟦main⟧ method.', cpp: ', or add a ⟦main⟧ function.' }[state.lang] || '.'))
  else if (run.status === 'done') say('good', 'It runs', call && run.got ? `${ran} and got ⟦${brief(run.got)}⟧.` : run.logs.length ? `${ran} and it printed ⟦${printedText(run.logs)}⟧.` : `${ran} to the end.`, badRead(run.typed) || `Nothing went wrong. To have the answer checked too, fill in “${$('expect-label').textContent}”.`)
  else if (run.status === 'asks') say('typing', 'Your code is waiting for something typed', 'It reads what a user types while it runs. Fill in “What the user types”, below your code.', 'Write it just as you would in a terminal, one line under another.')
  else if (run.status === 'wrong') say('bad', 'Wrong answer', `${ran} and ${got} ⟦${brief(run.got)}⟧. It should be ⟦${brief(run.want)}⟧.`, 'The code ran to the end, so nothing is misspelt. The logic is off. Go back through the steps to find where it first goes wrong.')
  else if (run.status === 'error') say('bad', run.line ? `It broke on line ${run.line}` : 'It broke before it started', run.message, plain(run.message, run.typed))
  else if (run.status === 'stuck') {
    say('bad', 'It never finishes', run.deep
      ? 'The function keeps calling itself and never stops.'
      : `DOSA stopped it after ${(run.ops || 200000).toLocaleString('en-US')} steps.${run.frozen.length ? ` ⟦${run.frozen.join(', ')}⟧ stopped changing.` : ''}`, run.deep ? 'Every function that calls itself needs a case where it stops.' : 'Something in the loop has to change each round, until the loop’s check says stop.')
  }
  if (failed || run.status === 'asks') {
    hero.cook(failed ? 2 : 0)
    state.growth = null
    setOrder(null)
    drawGrowth()
  }
  state.at = failed ? Math.max(0, run.steps.length - 1) : 0
  drawAt()
  drawLines()
}

function receiveGrowth (growth) {
  state.growth = growth
  setOrder(growth?.time || null)
  if (state.run && ['pass', 'done'].includes(state.run.status)) {
    hero.cook(HEAT[growth?.time] ?? 1)
    if (HEAT[growth?.time] === 2) $('status-title').textContent = 'It works, but big inputs make it slow'
  }
  drawGrowth()
  save()
}

function setOrder (order) {
  if (order && state.order && order !== state.order) state.previous = state.order
  if (order) state.order = order
  $('order').textContent = order ? `O(${order})` : 'O(?)'
  hero.spell(order)
  $('was').textContent = order && state.previous && state.previous !== order ? `Before your change, the time was O(${state.previous}).` : ''
  drawCosts()
}

function drawCosts () {
  $('costs').classList.remove('measuring')
  for (const key of ['time', 'space']) {
    const now = state.growth?.[key]
    const goal = state.goal[key]
    const word = bigO(now)
    const met = goal && now && ORDERS.indexOf(now) <= ORDERS.indexOf(goal)
    $(key).textContent = now ? `O(${now})` : 'O(?)'
    $(`${key}-means`).replaceChildren(word ? `Say “${word.say}”. ${word[key]}` : key === 'time' ? 'How much work your code does as the input grows.' : 'How much extra your code has to remember as the input grows.',
      ...(goal && now ? [h('em', met ? 'met' : 'missed', met ? `Goal O(${goal}) reached` : `Goal O(${goal}) not reached`)] : []))
    const body = drawCost(key, state.growth, goal, v => {
      state.goal = { ...state.goal, [key]: v || undefined }
      drawCosts()
      save()
      $(`${key}-body`).querySelector('.goals .on, .goals button').focus({ preventScroll: true })
    }, growBox)
    $(`${key}-body`).replaceChildren(...(body || (key === 'time' ? [growBox] : [])))
  }
  $('guide').replaceChildren(...drawGuide(state.growth?.time, state.growth?.space))
}
$('ride').append(createRide())
const growBox = $('grow-box')
growBox.hidden = false

// The box for typed input only shows up when the code reads some.
function drawTyped (run) {
  const { typed, pickedTyped = '' } = run || {}
  const own = $('typed').value
  $('typed-box').hidden = !typed?.asked && !own.trim()
  $('typed-box').parentElement.classList.toggle('three', !$('typed-box').hidden)
  $('typed').placeholder = pickedTyped
  $('typed').rows = Math.min(6, Math.max(1, (own || pickedTyped).trimEnd().split('\n').length))
  $('typed-label').textContent = pickedTyped ? 'What the user types (picked for you)' : 'What the user types'
  $('typed-note').textContent = own.trim() && !typed?.asked ? 'your code didn’t read any of this' : typed?.left && !pickedTyped ? 'your code didn’t read all of this' : 'just as in a terminal'
  $('expect-label').textContent = run && !run.picked && !$('call').value.trim() && (typed?.asked || run.logs?.length) ? 'It should print' : 'It should give'
}
const printedText = logs => { const s = logs.slice(0, 9).map(l => l.map(x => brief(x)).join(' ')).join(' ').trim(); return s.length > 60 ? s.slice(0, 59) + '…' : s || ' ' }
// C++ carries on after a failed read, which can hide a mistake.
const badRead = t => t?.trouble ? t.trouble.short ? 'Careful: the code tried to read more than was typed. C++ doesn’t stop there. The variable just keeps its old value.' : `Careful: ⟦${t.trouble.bad.slice(0, 30)}⟧ isn’t what the code tried to read. C++ doesn’t stop there. Nothing more is read, and a number becomes 0.` : ''

function say (kind, title, detail = '', help = '') {
  $('status').className = kind
  $('status-title').textContent = title
  $('status-detail').replaceChildren(...rich(detail))
  $('status-help').replaceChildren(...rich(help))
}

function drawGrowth () {
  const g = state.growth
  const ok = g?.points?.length > 1
  const status = state.run?.status
  const why = ok ? '' : g?.problem ? `DOSA couldn’t measure this: ${g.problem}` : ['wrong', 'error', 'stuck'].includes(status) ? 'DOSA only measures code that works. Fix it and the numbers appear here.' : ['asks'].includes(status) ? 'DOSA can measure this once your code has something to read.' : g?.unknown ? 'DOSA can’t tell how to make a bigger version of what was typed. Try a common layout, such as a size on the first line and that many numbers on the next.' : g?.nothing ? 'There is nothing here that can get bigger. Add a list, some text or a number, or write a function.' : 'Measuring…'
  for (const id of ['meaning', 'space-meaning']) { $(id).textContent = why; $(id).hidden = ok }
  if (ok) $('grow').placeholder = g.picked || ''
  growBox.classList.toggle('off', !!state.run?.typed?.asked && !$('call').value.trim())
}

function drawLines () {
  const { hits = {}, lines = {} } = state.run || {}
  const most = Math.max(0, ...Object.values(hits))
  $('lines').replaceChildren(...code().split('\n').flatMap((text, i) => {
    const n = i + 1
    if (!lines[n] && !hits[n]) return []
    const times = hits[n] || 0
    const setup = !times && /^(Set up a function|Describe a|Every object|Say how|Promise a|List )/.test(lines[n] || '')
    const top = times === most && most > 1
    const bar = h('i')
    bar.style.width = `${most ? Math.max(times ? 4 : 0, times / most * 100) : 0}%`
    const b = h('button', top ? 'top' : '', h('span', 'no', String(n)),
      h('span', 'what', h('code', '', text.trim()), h('span', '', ...rich(lines[n] || 'Part of the line above.'))),
      h('span', 'times', h('b', '', setup ? '' : `${times.toLocaleString('en-US')}×`), setup ? null : h('span', 'track', bar), h('small', '', setup ? 'just sets it up' : top ? 'ran the most' : times ? '' : 'never ran')))
    b.type = 'button'
    b.title = 'Go to the first time this line ran'
    b.onclick = () => { const at = state.run.steps.findIndex(x => x.line === n); if (at >= 0) { pause(); go(at); $('ch-steps').scrollIntoView() } }
    return [h('li', '', b)]
  }))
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
  $('where').textContent = n ? `Step ${(state.at + 1).toLocaleString('en-US')} of ${n.toLocaleString('en-US')}` : 'Nothing ran yet'
  $('calls').hidden = $('stage-title').hidden = $('line-no').hidden = $('line-code').hidden = !step
  for (const id of ['doing', 'now', 'news', 'legend']) $(id).replaceChildren()
  if (!step) return $('stage').replaceChildren(h('p', 'hint', 'There are no steps to show yet.'))
  const last = state.at === n - 1
  const bad = last && ['error', 'stuck'].includes(run.status) && run.total <= n
  const line = bad ? run.line : step.line
  editor.dispatch({ effects: setMarks.of({ line, kind: bad ? 'bad' : 'step', hits: run.hits }) })

  const text = editor.state.doc.lines >= line ? editor.state.doc.line(line).text : ''
  $('line-no').textContent = `Line ${line}`
  $('line-code').textContent = text.trim()
  $('doing').replaceChildren(...rich(run.lines?.[line] || `Run ⟦${text.trim()}⟧.`))
  const words = new Set(text.match(/[A-Za-z_$][\w$]*/g))
  const used = step.vars.filter(([k, v]) => words.has(k) && v.k === 'p' && v.v.length < 30).slice(0, 4)
  $('now').replaceChildren(...rich(used.length ? `Right now, ${used.map(([k, v]) => `⟦${k}⟧ is ⟦${v.v}⟧`).join(', ')}.` : ''))
  const news = changes(step, before)
  const after = bad ? 'The code stopped here.' : last ? run.total > n ? `DOSA keeps the first ${n.toLocaleString('en-US')} of ${run.total.toLocaleString('en-US')} steps, so the replay ends here.` : 'This is the last step.' : ''
  $('news').replaceChildren(...rich([news.length ? `Since the last step, ${news.join(', and ')}.` : '', after].filter(Boolean).join(' ')))

  const stack = step.stack.slice(1)
  const shown = stack.length > 4 ? [`${stack.length - 3} more`, ...stack.slice(-3)] : stack
  $('stack').replaceChildren(...(shown.length ? shown : ['your main code']).map(f => h('li', '', f)))
  $('calls-note').textContent = stack.length > 1 ? `${stack.length} calls open, inside` : 'Inside'
  $('calls').title = stack.length > 1 ? 'Each call waits for the one to its right to finish.' : ''
  const settle = state.drawn?.run === run && Math.abs(state.drawn.at - state.at) === 1 ? glide($('stage'), Math.min(440, state.playing ? state.speed * 0.75 : 440)) : null
  state.drawn = { run, at: state.at }
  $('stage').replaceChildren(step.vars.length ? drawStep(step, before, run.pointers) : h('p', 'hint', 'Nothing yet. Variables appear here as soon as your code makes them.'))
  const logs = last ? run.logs : run.logs.slice(0, step.logs ?? run.logs.length)
  $('output').hidden = !logs.length
  $('logs').replaceChildren(...logs.slice(-50).map(line => h('div', '', line.map(x => brief(x)).join(' '))))
  $('logs').scrollTop = 1e6
  fit()
  settle?.()
  const has = q => $('stage').querySelector(q)
  $('legend').replaceChildren(...[
    has('.fresh, .changed .value') && ['fresh', 'Just changed'],
    has('.here') && ['here', 'A variable points here'],
    has('.index') && ['pos', 'Position, from 0']
  ].filter(Boolean).map(([c, t]) => h('li', '', h('i', c, c === 'pos' ? '0' : ''), t)))
}

// Makes the whole drawing fit its space. It only ever shrinks during one run, so nothing jumps while playing.
function fit () {
  const box = $('stage')
  const el = box.firstElementChild
  if (!el) return
  for (const z of [1, 0.92, 0.84, 0.76, 0.7]) {
    if (z > state.zoom) continue
    state.zoom = z
    el.style.zoom = z
    if (box.scrollHeight <= box.clientHeight + 1 && box.scrollWidth <= box.clientWidth + 1) return shade()
  }
  shade()
  // Still too big: keep whatever just changed in sight.
  const spot = box.querySelector('.fresh, .changed, .here')
  if (!spot) return
  const [a, b] = [spot.getBoundingClientRect(), box.getBoundingClientRect()]
  if (a.top < b.top || a.bottom > b.bottom) box.scrollTop += a.top - b.top - 40
  if (a.left < b.left || a.right > b.right) box.scrollLeft += a.left - b.left - 40
}
// A soft edge shows that there is more below.
const shade = () => { const b = $('stage'); b.classList.toggle('more', b.scrollTop + b.clientHeight < b.scrollHeight - 4) }
$('stage').addEventListener('scroll', shade, { passive: true })
new ResizeObserver(() => { state.zoom = 1; fit() }).observe($('stage'))

// The code panel uses all the height there is, also once the header has scrolled away.
const stretch = () => document.documentElement.style.setProperty('--top', `${Math.max(20, Math.round($('ch-answer').parentElement.getBoundingClientRect().top))}px`)
addEventListener('scroll', stretch, { passive: true })
addEventListener('resize', stretch)
stretch()

// Using the player brings all of it into view.
function showPlayer () {
  const { top, bottom } = document.querySelector('.board').getBoundingClientRect()
  if (top < 70 || bottom > innerHeight) $('ch-steps').scrollIntoView()
}

let timer = 0
function pause () {
  state.playing = false
  clearInterval(timer)
  $('play').classList.remove('on')
  $('play-label').textContent = 'Play'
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
  const near = Math.min(3 * (bottom - top), box.clientHeight / 4)
  if (top - near < box.scrollTop || bottom + near > box.scrollTop + box.clientHeight) box.scrollTo({ top: Math.max(0, top - box.clientHeight * 0.4), behavior: state.playing && state.speed > 200 ? 'smooth' : 'instant' })
}
$('play').onclick = () => {
  if (state.playing) return pause()
  if (!state.run?.steps.length) return
  showPlayer()
  if (state.at >= state.run.steps.length - 1) go(0)
  state.playing = true
  $('play').classList.add('on')
  $('play-label').textContent = 'Pause'
  timer = setInterval(() => { go(state.at + 1); if (state.at >= state.run.steps.length - 1) pause() }, state.speed)
}
for (const b of $('speed').children) {
  b.onclick = () => {
    state.speed = Number(b.dataset.ms)
    for (const x of $('speed').children) x.setAttribute('aria-pressed', x === b)
    if (state.playing) { pause(); $('play').click() }
  }
}
$('back').onclick = () => { showPlayer(); pause(); go(state.at - 1) }
$('next').onclick = () => { showPlayer(); pause(); go(state.at + 1) }
$('slider').oninput = e => { pause(); go(Number(e.target.value)) }

const STARTER = { js: '', py: '', java: '', cpp: '' }
const recipeOf = id => recipes.find(r => r.id === id)

function drawTries () {
  const recipe = recipeOf(state.id)
  const tries = recipe ? triesFor(recipe, state.lang) : []
  const original = recipe?.[state.lang]
  $('tries').replaceChildren(...tries.map(t => {
    const next = applyTry(original, t, state.lang)
    const on = code() === next
    const [from, to] = swapFor(t, state.lang)
    const line = original.slice(0, original.indexOf(from)).split('\n').length
    const b = h('button', on ? '' : 'solid', on ? 'Put it back' : 'Try this')
    b.type = 'button'
    b.onclick = () => {
      setCode(on ? original : next)
      follow(line)
      if (!on) $('ch-answer').scrollIntoView()
    }
    return h('div', 'panel try' + (on ? ' on' : ''), h('h3', '', t.label), h('p', 'fine', `Line ${line}`),
      h('div', 'swap', h('span', '', 'Now'), h('code', '', from.trim()), h('span', '', 'Becomes'), to.trim() ? h('code', '', to.trim()) : h('em', '', 'nothing, the line is removed')), b)
  }))
  const hide = !tries.length
  $('ch-break').hidden = document.querySelector('[href="#ch-break"]').hidden = hide
}

const fresh = (id, lang) => {
  const r = recipeOf(id)
  return r ? { code: r[lang], call: forLang(r.call, lang), expect: forLang(r.expect, lang), grow: r.grow } : { code: STARTER[lang] }
}
const JAVA_NAME = /\b(?:class|record)\s+(?!Solution\b|Main\b)([A-Z]\w*)|^\s*(?:(?:public|private|static|final)\s+)*[\w.]+(?:<[\w<>, .]+>)?(?:\[\])*\s+(?!main\b)([a-z]\w*)\s*\([^)]*\)\s*\{/m
const CPP_NAME = /\b(?:class|struct)\s+(?!Solution\b|ListNode\b|TreeNode\b|Node\b)([A-Z]\w*)|^\s*(?:(?:static|inline|const|unsigned|long)\s+)*[\w:]+(?:<[\w<>, :*]+>)?[\s*&]+(?!main\b)([a-z]\w*)\s*\([^)]*\)\s*\{/m
const typedName = text => { const m = (state.lang === 'cpp' ? CPP_NAME : JAVA_NAME).exec(text || ''); return m && (m[1] || m[2]) }
const titleOf = (id, text) => recipeOf(id)?.name || /(?:function|def)\s+(\w+)/.exec(text || '')?.[1] || /(?:const|let)\s+(\w+)\s*=\s*(?:\(|\w+\s*=>)/.exec(text || '')?.[1] || typedName(text) || 'Untitled page'

function open (id, lang, doc = read().docs?.[`${id}:${lang}`] || fresh(id, lang)) {
  Object.assign(state, { id, lang, order: null, previous: null, goal: doc.goal || {}, growth: null, run: null })
  for (const f of FIELDS) { $(f).value = String(doc[f] ?? ''); $(f).placeholder = '' }
  $('call-label').textContent = 'Run this'
  drawTyped()
  $('notes').value = String(doc.notes ?? '')
  for (const b of $('lang').children) b.setAttribute('aria-pressed', b.dataset.lang === lang)
  editor.dispatch({ effects: [language.reconfigure(speak(lang)), setMarks.of({ hits: {} })] })
  setCode(String(doc.code ?? ''))
  for (const el of [$('stage'), $('stack'), $('logs')]) el.replaceChildren()
  for (const id of ['news', 'where', 'doing', 'now', 'lines', 'legend', 'line-no', 'line-code']) $(id).replaceChildren()
  $('output').hidden = true
  setOrder(null)
  drawGrowth()
  changed()
  if (!code().trim()) editor.focus()
}

const doc = () => ({ app: 'dosa', version: 2, id: state.id, lang: state.lang, code: code(), call: $('call').value, expect: $('expect').value, grow: $('grow').value, typed: $('typed').value, notes: $('notes').value, goal: state.goal, title: titleOf(state.id, code()), time: state.growth?.time, space: state.growth?.space })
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
    $('saved').textContent = 'Saved here'
  } catch { $('saved').textContent = 'Can’t save here. Use Files.' }
}

const pages = () => Object.entries(read().docs || {}).filter(([k, d]) => k.startsWith('page-') && d.code?.trim())
  .map(([k, d]) => ({ id: k, title: `${titleOf('', d.code)}${k.endsWith(':js') ? '' : ` (${NAMES[k.split(':')[1]]})`}`, time: d.time, space: d.space }))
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
function saveFile () {
  const a = h('a')
  a.href = URL.createObjectURL(new Blob([JSON.stringify(doc(), null, 2)], { type: 'application/json' }))
  a.download = `${titleOf(state.id, code()).toLowerCase().replace(/\W+/g, '-')}.dosa.json`
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}
$('files').onclick = e => choose(e.currentTarget, [
  { value: 'save', label: 'Save to a file', hint: 'Keeps a copy on your computer' },
  { value: 'open', label: 'Open a file', hint: 'One you saved from DOSA earlier' }
], null, v => v === 'save' ? saveFile() : $('file').click())
$('unfold').onclick = () => document.body.classList.add('unfolded')
$('tour').onclick = startTour
$('glossary').append(...GLOSSARY.map(([word, text]) => h('div', '', h('dt', '', word), h('dd', '', text))))
$('makers').append(...drawMakers())

// Marks the chapter being read.
const links = [...$('chapters').children]
const mark = () => {
  const now = links.filter(a => !a.hidden && document.querySelector(a.hash).offsetParent && document.querySelector(a.hash).getBoundingClientRect().top < innerHeight * 0.4).at(-1) || links[0]
  if (now.hasAttribute('aria-current')) return
  for (const a of links) a.toggleAttribute('aria-current', a === now)
  document.body.classList.toggle('watching', now.hash === '#ch-steps')
  document.body.classList.remove('unfolded')
  setTimeout(() => state.run?.steps[state.at] && follow(state.run.steps[state.at].line), 60)
  $('chapters').scrollLeft = now.offsetLeft - $('chapters').clientWidth / 2 + now.offsetWidth / 2
}
addEventListener('scroll', mark, { passive: true })
mark()
$('file').onchange = async e => {
  const file = e.target.files[0]
  e.target.value = ''
  if (!file) return
  try {
    const saved = JSON.parse(await file.text())
    if (saved.app !== 'dosa') throw new Error()
    newPage()
    open(state.id, NAMES[saved.lang] ? saved.lang : 'js', saved)
  } catch { say('bad', 'Couldn’t open that file', 'Choose a file that DOSA saved. Its name ends in .dosa.json.') }
}

const [lastId, lastLang] = read().last || ['duplicate', 'js']
open(lastId, NAMES[lastLang] ? lastLang : 'js')
