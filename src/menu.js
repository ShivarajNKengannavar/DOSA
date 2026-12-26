import { recipes } from './recipes.js'
import { h } from './view.js'

const $ = id => document.getElementById(id)
const ORDERS = ['1', 'log n', 'n', 'n log n', 'n²', '2ⁿ']
const ALSO = {
  linear: 'find loop scan', binary: 'halving bisect', twosum: 'pair hash map leetcode', duplicate: 'set repeated contains', insertion: 'cards', merge: 'divide conquer', quick: 'partition pivot divide',
  palindrome: 'string two pointers', anagram: 'string letters count hash', window: 'sliding window substring string', brackets: 'stack parentheses valid', list: 'pointers node', middle: 'fast slow pointers node',
  tree: 'binary height recursion dfs', inorder: 'traversal binary dfs', levels: 'traversal bfs queue binary', bfs: 'queue graph traversal', islands: 'dfs flood fill matrix', grid: 'dp unique matrix', fib: 'dp memo recursion',
  kadane: 'maximum subarray', coins: 'change dp', lcs: 'string dp table', hanoi: 'recursion', subsets: 'power set backtracking', power: 'exponent', primes: 'sieve numbers'
}

export function createMenu ({ pick, blank, pages }) {
  const dialog = $('menu')
  const want = { time: null, space: null }
  let current = null

  const row = (name, time, space, on, act) => {
    const b = h('button', 'dish' + (on ? ' on' : ''), h('span', 'dish-name', name), h('span', 'dots'), h('span', 'cost', time), h('span', 'cost', space))
    b.type = 'button'
    b.onclick = () => { dialog.close(); act() }
    return b
  }

  const head = name => h('div', 'head', h('h3', '', name), h('span', 'cost', 'Time'), h('span', 'cost', 'Space'))

  function chips (id, key) {
    $(id).replaceChildren(...ORDERS.map(o => {
      const b = h('button', want[key] === o ? 'on' : '', `O(${o})`)
      b.type = 'button'
      b.setAttribute('aria-pressed', want[key] === o)
      b.onclick = () => { want[key] = want[key] === o ? null : o; draw() }
      return b
    }))
  }

  function draw () {
    chips('want-time', 'time')
    chips('want-space', 'space')
    const words = $('find').value.toLowerCase().split(/\s+/).filter(Boolean)
    const found = recipes.filter(r => {
      const text = `${r.name} ${r.group} ${ALSO[r.id] || ''}`.toLowerCase()
      return words.every(w => text.includes(w)) && (!want.time || r.time === want.time) && (!want.space || r.space === want.space)
    })
    const open = words.length || want.time || want.space
    const own = pages().filter(p => !want.time && !want.space && words.every(w => p.title.toLowerCase().includes(w)))
    const groups = [...new Set(found.map(r => r.group))]
    const sections = groups.map(g => h('section', '', head(g), ...found.filter(r => r.group === g).map(r => row(r.name, `O(${r.time})`, `O(${r.space})`, r.id === current, () => pick(r.id)))))
    if (own.length) sections.unshift(h('section', 'own', head('Your pages'), ...own.map(p => row(p.title, p.time ? `O(${p.time})` : '', p.space ? `O(${p.space})` : '', p.id === current, () => pick(p.id)))))
    $('dishes').replaceChildren(...sections)
    $('none').hidden = sections.length > 0
    $('none-text').textContent = words.length ? `“${$('find').value.trim()}” isn’t on the menu. Write it yourself and DOSA will work out the rest.` : 'Nothing on the menu costs exactly that. Can you write one?'
    $('found').textContent = open ? `${found.length} of ${recipes.length}` : `${recipes.length} recipes`
  }

  $('find').oninput = draw
  $('find').onkeydown = e => { if (e.key === 'Enter') $('dishes').querySelector('.dish')?.click() }
  $('menu-close').onclick = () => dialog.close()
  for (const id of ['new-page', 'none-new']) $(id).onclick = () => { dialog.close(); blank() }
  dialog.onclick = e => { if (e.target === dialog) dialog.close() }
  return {
    open (id) {
      current = id
      $('find').value = ''
      want.time = want.space = null
      draw()
      dialog.showModal()
      $('find').focus()
    }
  }
}
