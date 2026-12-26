import { h } from './view.js'

const STOPS = [
  ['.code', 'Your code goes here', 'Type or paste anything. DOSA runs it again each time you pause, so there is no Run button. The switch at the top picks JavaScript, Python, Java or C++.'],
  ['.fields', 'What DOSA runs', '“Run this” is the line that starts your code. Leave it empty and DOSA picks an input for you. In “It should give” you can write the right answer, and DOSA checks it. If your code reads typed input, one more box appears for it.'],
  ['#status', 'Did it work?', 'This says whether your code worked, gave a wrong answer, broke, or never finished. The dosa agrees: golden is good, burnt means wrong or slow.'],
  ['#costs', 'What it costs', 'Time is how much work your code does. Space is how much it has to remember. Both describe what happens as the input gets bigger.'],
  ['#ch-steps', 'Watch it run', 'This replays your code one line at a time and shows every variable. The same line lights up in your code. Use the buttons, or the arrow keys and Space.'],
  ['#ch-lines', 'What each line does', 'Every line in plain words, with how many times it ran.'],
  ['#ch-time', 'Proof, not guesswork', 'DOSA runs your code with bigger and bigger inputs and counts the steps. Here are the real numbers. Space has its own chapter just below.'],
  ['#ch-guide', 'If a word is new', 'Every Big O and every word on this page is explained here.'],
  ['#browse', 'Need an idea?', 'The menu has 28 ready recipes. Your own pages are kept there too.']
]

export function startTour () {
  const back = document.activeElement
  const stops = STOPS.filter(([q]) => document.querySelector(q)?.offsetParent)
  const light = h('div', 'spot')
  const title = h('h2')
  const text = h('p')
  const count = h('span', 'tour-count')
  const button = (label, act, cls = '') => { const b = h('button', cls, label); b.type = 'button'; b.onclick = act; return b }
  const prev = button('Back', () => show(at - 1))
  const next = button('Next', () => at === stops.length - 1 ? close() : show(at + 1), 'solid')
  const card = h('div', 'tour', title, text, h('div', 'tour-foot', count, button('Close', () => close()), prev, next))
  card.setAttribute('role', 'dialog')
  card.setAttribute('aria-modal', 'true')
  card.setAttribute('aria-label', 'Tour')
  document.body.append(light, card)
  let at = 0

  function place () {
    const el = document.querySelector(stops[at][0])
    const box = el.getBoundingClientRect()
    const gap = parseFloat(getComputedStyle(el).paddingTop)
    const top = Math.max(10, box.top - 12 + (el.matches('.chapter') ? gap - 14 : 0))
    const bottom = Math.min(innerHeight - 10, box.bottom + 12)
    const left = Math.max(8, box.left - 12)
    const right = Math.min(innerWidth - 8, box.right + 12)
    Object.assign(light.style, { top: `${top}px`, left: `${left}px`, width: `${right - left}px`, height: `${bottom - top}px` })
    const w = card.offsetWidth
    const tall = card.offsetHeight
    let x = Math.min(Math.max(16, left), innerWidth - w - 16)
    let y
    if (bottom + tall + 20 < innerHeight) y = bottom + 16
    else if (top - tall - 16 > 0) y = top - tall - 16
    else {
      y = innerHeight - tall - 24
      if (left - w - 20 > 0) x = left - w - 20
      else if (right + w + 20 < innerWidth) x = right + 20
    }
    Object.assign(card.style, { left: `${x}px`, top: `${y}px` })
  }
  function show (i) {
    at = i
    title.textContent = stops[i][1]
    text.textContent = stops[i][2]
    count.textContent = `${i + 1} of ${stops.length}`
    prev.disabled = i === 0
    next.textContent = i === stops.length - 1 ? 'Start cooking' : 'Next'
    const el = document.querySelector(stops[i][0])
    if (el.closest('.code, header')) scrollTo({ top: innerWidth > 1000 || el.closest('header') ? 0 : el.getBoundingClientRect().top + scrollY - 90, behavior: 'instant' })
    else if (el.matches('.chapter')) el.scrollIntoView({ behavior: 'instant' })
    else scrollTo({ top: el.getBoundingClientRect().top + scrollY - (el.offsetHeight > innerHeight * 0.6 ? 90 : innerHeight * 0.28), behavior: 'instant' })
    place()
    next.focus({ preventScroll: true })
  }
  const keys = e => {
    e.stopPropagation()
    if (e.key === 'Escape') close()
    if (e.key === 'ArrowRight') next.click()
    if (e.key === 'ArrowLeft') prev.click()
    if (e.key === 'Tab') {
      const all = [...card.querySelectorAll('button:not(:disabled)')]
      e.preventDefault()
      all[(all.indexOf(document.activeElement) + (e.shiftKey ? -1 : 1) + all.length) % all.length].focus()
    }
  }
  function close () {
    light.remove()
    card.remove()
    removeEventListener('keydown', keys, true)
    removeEventListener('resize', place)
    removeEventListener('scroll', place)
    scrollTo({ top: 0, behavior: 'instant' })
    back?.focus({ preventScroll: true })
  }
  addEventListener('keydown', keys, true)
  addEventListener('resize', place)
  addEventListener('scroll', place)
  show(0)
}
