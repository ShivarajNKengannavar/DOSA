import { h } from './view.js'

let shut = null

// A small list of choices under a button, with arrow keys, Escape and click-away.
export function choose (button, options, current, pick) {
  if (shut) { const same = shut.button === button; shut(); if (same) return }
  const list = h('div', 'choices')
  list.setAttribute('role', 'listbox')
  list.setAttribute('aria-label', button.getAttribute('aria-label') || button.textContent)
  const items = options.map(o => {
    const b = h('button', o.value === current ? 'on' : '', h('span', '', o.label), o.hint ? h('small', '', o.hint) : null)
    b.type = 'button'
    b.setAttribute('role', 'option')
    b.setAttribute('aria-selected', o.value === current)
    b.onclick = () => { shut(); button.focus(); pick(o.value) }
    return b
  })
  list.append(...items)
  document.body.append(list)
  const box = button.getBoundingClientRect()
  list.style.top = `${Math.min(box.bottom + 8 + scrollY, scrollY + innerHeight - list.offsetHeight - 12)}px`
  list.style.left = `${Math.max(12, Math.min(box.right - list.offsetWidth, innerWidth - list.offsetWidth - 12))}px`
  button.setAttribute('aria-expanded', 'true')
  const away = e => { if (!list.contains(e.target) && !button.contains(e.target)) shut() }
  const keys = e => {
    if (e.key === 'Escape') { shut(); button.focus() }
    const step = { ArrowDown: 1, ArrowUp: -1 }[e.key]
    if (!step) return
    e.preventDefault()
    items[(items.indexOf(document.activeElement) + step + items.length) % items.length].focus()
  }
  document.addEventListener('pointerdown', away)
  document.addEventListener('keydown', keys)
  shut = () => {
    list.remove()
    button.setAttribute('aria-expanded', 'false')
    document.removeEventListener('pointerdown', away)
    document.removeEventListener('keydown', keys)
    shut = null
  }
  shut.button = button
  ;(items.find(b => b.classList.contains('on')) || items[0]).focus()
}
