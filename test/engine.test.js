import test from 'node:test'
import assert from 'node:assert/strict'
import { jsTool } from '../src/engine.js'
import { cook } from '../src/session.js'
import { recipes, triesFor, applyTry, forLang } from '../src/recipes.js'
import { loadPython } from './python.js'

const tools = { js: jsTool, py: await loadPython() }
async function taste (lang, doc) {
  const out = {}
  await cook(tools[lang], { lang, ...doc }, m => Object.assign(out, m))
  return out
}

for (const lang of ['js', 'py']) {
  for (const r of recipes) {
    const doc = { code: r[lang], call: forLang(r.call, lang), expect: forLang(r.expect, lang), grow: r.grow }
    test(`${lang} ${r.name}: right, O(${r.time}) time, O(${r.space}) space`, async () => {
      const { run, growth } = await taste(lang, doc)
      assert.equal(run.status, 'pass', run.message)
      assert.deepEqual([growth.time, growth.space], [r.time, r.space], JSON.stringify(growth))
    })
    for (const t of triesFor(r, lang)) {
      test(`${lang} ${r.name}, "${t.label}": ${t.then}`, async () => {
        const { run, growth } = await taste(lang, { ...doc, code: applyTry(r[lang], t, lang) })
        if (['wrong', 'stuck', 'error'].includes(t.then)) return assert.equal(run.status, t.then, run.message)
        assert.equal(run.status, 'pass', run.message)
        assert.equal(growth.time, t.then)
        if (t.space) assert.equal(growth.space, t.space)
      })
    }
  }
}

// What a visitor might type on a blank page, with every box left empty.
const blank = [
  ['js', 'function f(a) { let t = 0; for (const x of a) for (const y of a) t += x * y; return t }', 'n²', '1'],
  ['js', 'const nums = [4, 1, 3];\nlet max = 0;\nfor (const x of nums) if (x > max) max = x;\nconsole.log(max);', 'n', '1'],
  ['js', 'let n = 5; let s = 0; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) s++;', 'n²', '1'],
  ['js', 'const twice = arr => arr.map(x => x * 2)', 'n', 'n'],
  ['js', 'function reverseWords(s) { return s.split("").reverse().join("") }', 'n', null],
  ['js', 'class Solution { search(nums, target) { let l = 0, r = nums.length - 1; while (l <= r) { const m = (l + r) >> 1; if (nums[m] === target) return m; if (nums[m] < target) l = m + 1; else r = m - 1 } return -1 } }', 'log n', '1'],
  ['js', 'function count(root) { return root ? 1 + count(root.left) + count(root.right) : 0 }', 'n', 'log n'],
  ['js', 'function add(a, b) { return a + b }', '1', '1'],
  ['js', 'function helper(x) { return x * 2 }\nfunction main(nums) { return nums.map(helper) }\nconsole.log(main([1, 2]))', 'n', 'n'],
  ['py', 'def f(a):\n    t = 0\n    for x in a:\n        for y in a:\n            t += x * y\n    return t', 'n²', '1'],
  ['py', 'nums = [4, 1, 3]\nbest = 0\nfor x in nums:\n    if x > best:\n        best = x\nprint(best)', 'n', '1'],
  ['py', 'class Solution:\n    def twoSum(self, nums: List[int], target: int) -> List[int]:\n        for i in range(len(nums)):\n            for j in range(i + 1, len(nums)):\n                if nums[i] + nums[j] == -target:\n                    return [i, j]\n        return []', 'n²', '1'],
  ['py', 'def total(nums):\n    return sum([x * 2 for x in nums])', 'n', null],
  ['py', 'def count(root):\n    return 1 + count(root.left) + count(root.right) if root else 0', 'n', 'log n'],
  ['py', '@lru_cache(None)\ndef fib(n):\n    return n if n < 2 else fib(n - 1) + fib(n - 2)', 'n', null],
  ['py', 'n = 5\ntotal = 0\nfor i in range(n):\n    total += i', 'n', '1']
]
for (const [lang, code, time, space] of blank) {
  test(`${lang} blank page: ${code.slice(0, 46).replace(/\n/g, ' ')}`, async () => {
    const { run, growth } = await taste(lang, { code })
    assert.equal(run.status, 'done', run.message)
    assert.equal(growth.time, time, JSON.stringify(growth))
    if (space) assert.equal(growth.space, space, JSON.stringify(growth))
  })
}

test('recording never changes what the code does', () => {
  const cases = [
    ['outer: for (let i = 0; i < 3; i++) { for (let j = 0; j < 3; j++) { if (j === 1) continue outer; if (i === 2) break outer } }\nvar z = 5', 'z'],
    ['let a = 1\nlet b = 2\n;[a, b] = [b, a]', 'a * 10 + b'],
    ['const f = x => ({ y: x * 2 })', 'f(4).y'],
    ['function* g() { yield 1; yield 2 }', '[...g()].length'],
    ['class A { #v = 3; get v() { return this.#v } static make() { return new A() } }', 'A.make().v'],
    ['let n = 0; do n++; while (n < 4)', 'n'],
    ['function s(x) { switch (x) { case 1: let q = 9; return q; default: return 0 } }', 's(1)'],
    ['const range = 4', 'range'],
    ['function k(x) { if (x) return 1; else if (x === 0) return 2; else return 3 }', 'k(0) + k(null)'],
    ['const fs = []; for (let i = 0; i < 3; i++) fs.push(() => i)', 'fs[0]() + fs[2]()'],
    ['function d({ a, b: [c = 7] }, ...rest) { return a + c + rest.length }', 'd({ a: 1, b: [] }, 1, 2)'],
    ['let t = 0; try { null.x } catch { t = 1 } finally { t += 5 }', 't'],
    ['const o = { sum(...n) { return n.reduce((p, q) => p + q, 0) } }', 'o.sum(...[1, 2, 3])']
  ]
  for (const [code, call] of cases) {
    const real = new Function(`${code}\n;return (${call})`)() // eslint-disable-line no-new-func
    const r = jsTool.cook(code, call, '')
    assert.equal(r.got?.v, String(real), code + ' ' + r.message)
  }
  const py = [
    ['x = [i for i in range(5) if i % 2]', 'x', '[1, 3]'],
    ['a, *b = [1, 2, 3]', 'b[::-1]', '[3, 2]'],
    ['def g():\n    yield 1\n    yield 2', 'g()', '[1, 2]'],
    ['class P:\n    def __init__(self): self.v = 3\n    def __add__(self, o): return self.v + o', 'P() + 4', '7'],
    ['d = defaultdict(list)\nd[1].append(2)', 'dict(d)', '{1: [2]}'],
    ['try:\n    1 / 0\nexcept ZeroDivisionError:\n    t = "caught"\nfinally:\n    t += "!"', 't', '"caught!"'],
    ['s = "a,b".split(",")\ns.insert(0, "z")\nq = s.pop(0) + s.pop()', 'q', '"zb"'],
    ['x = 5\nok = 3 not in [1, 2] and 2 in (2, 3) and "b" in "abc"', 'ok', 'True'],
    ['import heapq\nh = [3, 1, 2]\nheapq.heapify(h)\nfirst = heapq.heappop(h)', 'first + min(4, 9)', '5']
  ]
  for (const [code, call, want] of py) {
    const r = tools.py.cook(code, call, want)
    assert.equal(r.same, true, code + ' ' + JSON.stringify(r).slice(0, 300))
  }
})

test('endless loops stop, even inside try/catch, and name what stood still', async () => {
  const r = (await taste('js', { code: 'let lo = 0\nlet spins = 0\nwhile (lo < 5) { spins++ }' })).run
  assert.equal(r.status, 'stuck')
  assert.deepEqual(r.frozen, ['lo'])
  for (const [lang, code] of [['js', 'while (true) { try { let x = 1 } catch {} }'], ['js', 'for (;;);'], ['py', 'while True:\n    try:\n        x = 1\n    except:\n        pass'], ['py', 'def f(n):\n    return f(n + 1)']]) {
    assert.equal((await taste(lang, { code })).run.status, 'stuck', code)
  }
  assert.equal((await taste('py', { code: 'x = 1 + 1' })).run.status, 'done', 'Python still works afterwards')
})

test('errors carry the line, and built-ins are restored', async () => {
  const before = Array.prototype.includes
  const js = (await taste('js', { code: 'let a = null;\n\na.b = 1;' })).run
  assert.deepEqual([js.status, js.line], ['error', 3])
  const py = (await taste('py', { code: 'a = 1\n\nb = a + c' })).run
  assert.deepEqual([py.status, py.line], ['error', 3])
  assert.match(py.message, /NameError/)
  assert.equal((await taste('js', { code: 'let a = ;' })).run.status, 'syntax')
  assert.equal((await taste('py', { code: 'def f(:' })).run.status, 'syntax')
  assert.equal(Array.prototype.includes, before)
})

for (const lang of ['js', 'py']) {
  test(`${lang}: every line that runs is explained, in every recipe and every change to it`, () => {
    for (const r of recipes) {
      for (const code of [r[lang], ...triesFor(r, lang).map(t => applyTry(r[lang], t, lang))]) {
        const { lines } = tools[lang].analyze(code)
        const { hits } = tools[lang].cook(code, forLang(r.call, lang), '')
        for (const line of Object.keys(hits)) assert.ok(lines[line], `${r.name}, line ${line}`)
      }
    }
  })
}

test('explanations say what the code says', async () => {
  const lines = async (lang, code) => Object.values((await taste(lang, { code })).run.lines)
  assert.deepEqual(await lines('js', 'let i = 7\nwhile (i > 5) i--\nif (i % 2 && !(i > 9)) i += 3\nelse i = 0;\n[1].forEach(x => {\n  i = x\n})'), [
    'Start ⟦i⟧ at ⟦7⟧.',
    'Loop: repeat for as long as ⟦i⟧ is greater than ⟦5⟧. Each round, take 1 away from ⟦i⟧.',
    'Check whether ⟦i % 2⟧ is true, and ⟦i > 9⟧ is false. If so, add ⟦3⟧ to ⟦i⟧. ⟦%⟧ gives what is left over after dividing.',
    'Otherwise, set ⟦i⟧ to ⟦0⟧.',
    'Call ⟦[1].forEach(x => { i = x })⟧.',
    'Change ⟦i⟧ to ⟦x⟧.'
  ])
  assert.deepEqual(await lines('py', 'a = [3, 1]\na[0], a[1] = a[1], a[0]\nfor i in range(4, 0, -2):\n    print(i // 2)\nx = "a % b"'), [
    'Make ⟦[3, 1]⟧ and call it ⟦a⟧.',
    'Swap ⟦a[0]⟧ and ⟦a[1]⟧.',
    'Loop: count ⟦i⟧ from ⟦4⟧ in steps of ⟦-2⟧, stopping before ⟦0⟧.',
    'Print ⟦i // 2⟧. ⟦//⟧ divides and rounds down to a whole number.',
    'Start ⟦x⟧ at ⟦"a % b"⟧.'
  ])
})

test('a line counts once each time it runs, and space includes the last item', async () => {
  const r = recipes.find(x => x.id === 'duplicate')
  const { run, growth } = await taste('js', { code: r.js, call: r.call, grow: r.grow })
  assert.deepEqual(run.hits, { 2: 1, 3: 5, 4: 5, 5: 4 })
  assert.equal(growth.points.at(-1).space, 1025)
  assert.deepEqual((await taste('py', { code: '' })).run.steps, [])
})
