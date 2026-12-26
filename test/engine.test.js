import test from 'node:test'
import assert from 'node:assert/strict'
import { runCode, measureGrowth } from '../src/engine.js'
import { recipes, applyTry } from '../src/recipes.js'

for (const r of recipes) {
  test(`${r.name}: right answer, O(${r.order})`, () => {
    const out = runCode(r)
    assert.equal(out.status, r.expect ? 'pass' : 'done', out.message)
    assert.equal(measureGrowth(r).time, r.order)
  })
  for (const change of r.tries) {
    test(`${r.name}, "${change.label}": ${change.then}`, () => {
      const code = applyTry(r.code, change)
      assert.ok(code, 'the change applies')
      const out = runCode({ ...r, code })
      if (['wrong', 'stuck', 'error'].includes(change.then)) return assert.equal(out.status, change.then, out.message)
      assert.equal(out.status, 'pass')
      const growth = measureGrowth({ ...r, code })
      assert.equal(growth.time, change.then)
      if (change.space) assert.equal(growth.space, change.space)
    })
  }
}

const value = (code, call) => {
  const r = runCode({ code, call })
  assert.equal(r.status, 'done', r.message)
  return r.got.v ?? JSON.stringify(r.got)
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
    ['let t = ""; try { null.x } catch { t = "caught" } finally { t += "!" }', 't'],
    ['const o = { sum(...n) { return n.reduce((p, q) => p + q, 0) } }', 'o.sum(...[1, 2, 3])']
  ]
  for (const [code, call] of cases) {
    const real = new Function(`${code}\n;return (${call})`)() // eslint-disable-line no-new-func
    assert.equal(value(code, call), typeof real === 'string' ? JSON.stringify(real) : String(real), code)
  }
})

test('infinite loops stop, even inside try/catch, and name what stood still', () => {
  const r = runCode({ code: 'let lo = 0\nlet spins = 0\nwhile (lo < 5) { spins++ }' })
  assert.equal(r.status, 'stuck')
  assert.deepEqual(r.frozen, ['lo'])
  assert.equal(runCode({ code: 'while (true) { try { let x = 1 } catch {} }' }).status, 'stuck')
  assert.equal(runCode({ code: 'for (;;);' }).status, 'stuck')
})

test('errors carry the line, and built-ins are restored', () => {
  const before = Array.prototype.includes
  const bad = runCode({ code: 'let a = null;\n\na.b = 1;' })
  assert.equal(bad.status, 'error')
  assert.equal(bad.line, 3)
  assert.equal(runCode({ code: 'let a = ;' }).status, 'syntax')
  assert.equal(Array.prototype.includes, before)
})

test('extra space is measured without counting the input', () => {
  assert.equal(measureGrowth(recipes.find(r => r.id === 'duplicate')).space, 'n')
  assert.equal(measureGrowth(recipes.find(r => r.id === 'bubble')).space, '1')
  assert.equal(measureGrowth(recipes.find(r => r.id === 'grid')).space, 'n²')
})
