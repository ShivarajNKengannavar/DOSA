// What the user types while a program runs. One reader is shared by every language.
export class Asks extends Error {
  constructor () { super('the code is waiting for something to be typed') }
}

export class Typed {
  constructor (text = '') {
    this.text = text.replace(/\r\n?/g, '\n')
    if (this.text && !this.text.endsWith('\n')) this.text += '\n'
    this.at = 0
    this.asked = 0
    this.blank = !this.text.trim()
    this.trouble = null
    this.missed = 0
  }

  // Called before every read. Nothing typed at all means the page should ask for it.
  ask () {
    this.asked++
    if (this.blank) throw new Asks()
  }

  line () {
    this.ask()
    if (this.at >= this.text.length) { this.missed++; return null }
    const end = this.text.indexOf('\n', this.at)
    const row = this.text.slice(this.at, end)
    this.at = end + 1
    return row
  }

  report () { return { asked: this.asked, left: !!this.text.slice(this.at).trim(), trouble: this.trouble, missed: this.missed } }
}

const LETTERS = 'abcdefghijklmnopqrstuvwxyz'
const letters = n => Array.from({ length: n }, (_, i) => LETTERS[i % 26]).join('')
export function mixed (n) {
  const a = Array.from({ length: n }, (_, i) => i)
  let seed = 7
  for (let i = n - 1; i > 0; i--) { seed = (seed * 16807) % 2147483647; const j = seed % (i + 1); [a[i], a[j]] = [a[j], a[i]] }
  return a
}
const grid = (r, c) => Array.from({ length: r }, (_, i) => Array.from({ length: c }, (_, j) => (i * c + j) % 10).join(' ')).join('\n')
// Every number is written equally wide (000042), so a longer list doesn't also mean longer numbers.
const wide = x => String(x).padStart(6, '0')
const row = (n, by = ' ') => mixed(n).map(wide).join(by)
const edges = n => Array.from({ length: n - 1 }, (_, i) => `${wide((i + 2) >> 1)} ${wide(i + 2)}`).join('\n')
const whole = x => /^\d+$/.test(x)
const number = x => /^-?\d+(\.\d+)?$/.test(x)

// The usual ways typed input is laid out. `fits` spots a layout from its rows, and `make` builds a bigger one.
const SHAPES = [
  { say: 'a longer word', small: 'banana', make: letters, hard: n => 'a'.repeat(n), words: true, fits: r => r.length === 1 && r[0].length === 1 && !number(r[0][0]) },
  { say: 'two longer words', small: 'listen\nsilent', make: n => `${letters(n)}\n${letters(n)}`, hard: n => `${'a'.repeat(n)}\n${'a'.repeat(n)}`, words: true, fits: r => r.length === 2 && r.every(x => x.length === 1 && !number(x[0])) },
  { say: 'a longer line of words', small: 'the cat saw the dog', make: n => Array.from({ length: n }, (_, i) => letters(3 + i % 3)).join(' '), words: true, fits: r => r.length === 1 && r[0].length > 1 && r[0].every(x => !number(x)) },
  { say: 'a size, then a longer list', small: '5\n4 2 5 1 3', make: n => `${n}\n${row(n)}`, fits: r => r.length === 2 && r[0].length === 1 && whole(r[0][0]) && r[1].length === +r[0][0] && r[1].every(number) },
  { say: 'a size, then more numbers, one on each line', small: '5\n4\n2\n5\n1\n3', make: n => `${n}\n${row(n, '\n')}`, fits: r => r.length > 2 && r.every(x => x.length === 1 && number(x[0])) && r.length === +r[0][0] + 1 },
  { say: 'a size and a number, then a longer list', small: '5 3\n4 2 5 1 3', make: n => `${n} ${n >> 1}\n${row(n)}`, fits: r => r.length === 2 && r[0].length === 2 && r[0].every(number) && r[1].length === +r[0][0] && r[1].every(number) },
  { say: 'a size, a longer list, then a number', small: '5\n4 2 5 1 3\n3', make: n => `${n}\n${row(n)}\n${n >> 1}`, fits: r => r.length === 3 && r[0].length === 1 && r[1].length === +r[0][0] && r[1].every(number) && r[2].length === 1 && number(r[2][0]) },
  { say: 'more connected points', small: '5 4\n1 2\n1 3\n2 4\n2 5', make: n => `${n} ${n - 1}\n${edges(n)}`, fits: r => r.length > 2 && r[0].length === 2 && r.length === +r[0][1] + 1 && r.slice(1).every(x => x.length === 2 && x.every(whole)) },
  { say: 'a bigger grid', small: '3 3\n0 1 2\n3 4 5\n6 7 8', make: n => `${n} ${n}\n${grid(n, n)}`, fits: r => r.length > 1 && r[0].length === 2 && r.length === +r[0][0] + 1 && r.slice(1).every(x => x.length === +r[0][1] && x.every(number)) },
  { say: 'a bigger square grid', small: '3\n0 1 2\n3 4 5\n6 7 8', make: n => `${n}\n${grid(n, n)}`, fits: r => r.length > 1 && r[0].length === 1 && r.length === +r[0][0] + 1 && r.slice(1).every(x => x.length === +r[0][0] && x.every(number)) },
  { say: 'one test with a longer list', small: '1\n5\n4 2 5 1 3', make: n => `1\n${n}\n${row(n)}`, fits: r => r.length === 3 && r[0][0] === '1' && r[1].length === 1 && r[2].length === +r[1][0] && r[2].every(number) },
  { say: 'a longer line of numbers', open: true, small: '4 2 5 1 3', make: n => row(n), fits: r => r.length === 1 && r[0].length > 2 && r[0].every(number) },
  { say: 'a longer line of numbers, then a number', small: '4 2 5 1 3\n3', make: n => `${row(n)}\n${n >> 1}`, fits: r => r.length === 2 && r[0].length > 2 && r[1].length === 1 && r.flat().every(number) },
  { say: 'a bigger number', small: '6', make: n => String(n), fits: r => r.length === 1 && r[0].length === 1 && number(r[0][0]) },
  { say: 'two bigger numbers', small: '4 3', make: n => `${n} ${n - 1}`, fits: r => r.length === 1 && r[0].length === 2 && r[0].every(number) },
  { say: 'two bigger numbers', small: '4\n3', make: n => `${n}\n${n - 1}`, fits: r => r.length === 2 && r.every(x => x.length === 1 && number(x[0])) },
  { say: 'a longer word and a number', small: 'banana\n3', make: n => `${letters(n)}\n${n >> 1}`, words: true, fits: r => r.length === 2 && r.every(x => x.length === 1) && !number(r[0][0]) && number(r[1][0]) }
]
export const samples = SHAPES
export const shapeOf = text => { const rows = text.trim().split(/\s*\n\s*/).map(r => r.split(/\s+/)); return SHAPES.find(s => s.fits(rows)) || null }
