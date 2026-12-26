import test from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { cppTool } from '../src/cpp-tool.js'
import { recipesIn, taste } from './kitchen.js'

recipesIn('cpp')

// Each program was built by a real clang++ (C++20), and its output saved next to it.
const real = new URL('./cpp/', import.meta.url)
for (const f of readdirSync(real).filter(f => f.endsWith('.cpp'))) {
  test(`c++ prints what clang++ prints: ${f}`, () => {
    const r = cppTool.cook(readFileSync(new URL(f, real), 'utf8'), '', '')
    assert.equal(r.kind, 'done', r.message)
    assert.equal(r.logs.map(l => l[0].v).join('\n').trimEnd(), readFileSync(new URL(f.replace('.cpp', '.txt'), real), 'utf8').trimEnd())
  })
}

test('c++ mistakes are caught before the code runs', async () => {
  for (const [code, line, message] of [
    ['int a = 5\nint b = 6;', 1, /expected ';'/],
    ['int x = 1;\nint y = z;', 2, /undeclared identifier 'z'/],
    ['int f() { return "a"; }', 1, /cannot/],
    ['vector<int> v;\nv.push(1);', 2, /no member named 'push'/],
    ['int main() {\n  const int n = 3;\n  n++;\n}', 3, /const/],
    ['class A { int x = 1; };\nint f() { A a; return a.x; }', 2, /private/],
    ['vectr<int> v;', 1, /unknown type name 'vectr'/],
    ['struct P { int x; };\nint main() {\n  set<P> s;\n  s.insert(P{1});\n}', 3, /'P' has no operator</]
  ]) {
    const { run } = await taste('cpp', { code })
    assert.equal(run.status, 'syntax', code)
    assert.equal(run.line, line, code)
    assert.match(run.message, message)
  }
})

test('c++ stops where real C++ would read bad memory', async () => {
  for (const code of [
    'vector<int> v = {1, 2};\nint x = v[2];',
    'int* p = new int(4);\ndelete p;\nint x = *p;',
    'int* p = new int(4);\ndelete p;\ndelete p;',
    'ListNode* p = nullptr;\nint x = p->val;',
    'int main() {\n  int x;\n  int y = x + 1;\n}',
    'stack<int> s;\ns.pop();',
    'int a = 0;\nint b = 5 / a;'
  ]) {
    const { run } = await taste('cpp', { code })
    assert.equal(run.status, 'error', code)
    assert.ok(run.message && !/undefined|Cannot read/.test(run.message), run.message)
  }
  assert.equal((await taste('cpp', { code: 'int main() { while (true) { } }' })).run.status, 'stuck')
  assert.equal((await taste('cpp', { code: 'int f(int n) { return f(n + 1); }' })).run.status, 'stuck')
})

test('an empty c++ page is quiet', async () => {
  assert.deepEqual((await taste('cpp', { code: '' })).run.steps, [])
})

test('c++ explanations fit c++', async () => {
  const { lines } = (await taste('cpp', { code: 'int main() {\npriority_queue<int, vector<int>, greater<int>> q;\nint* p = new int(4);\n*p = 5;\ndelete p;\nvector<int> a(3, 0);\nint& r = a[0];\nfor (auto& x : a) x *= 2;\nsort(a.begin(), a.end());\n}' })).run
  assert.deepEqual(Object.values(lines), [
    'The program starts here and runs these lines from top to bottom.',
    'Make an empty priority queue called ⟦q⟧. ⟦greater⟧ makes it hand out the smallest item first. Without it, the biggest comes first.',
    'Make an ⟦int⟧ holding ⟦4⟧ in memory, with ⟦p⟧ pointing at it. It stays there until ⟦delete⟧ is used.',
    'Follow the pointer ⟦p⟧ and change what it points to into ⟦5⟧. A ⟦*⟧ in front of a pointer means the value it points to.',
    'Give the memory behind ⟦p⟧ back. ⟦p⟧ must not be used after this.',
    'Make a list called ⟦a⟧ with ⟦3⟧ places, all ⟦0⟧.',
    'Let ⟦r⟧ be another name for ⟦a[0]⟧. Nothing is copied, so changing one changes both.',
    'Take each item of ⟦a⟧ in turn and call it ⟦x⟧. Each round, multiply ⟦x⟧ by ⟦2⟧. ⟦auto⟧ lets C++ work out the type by itself.',
    'Sort ⟦a⟧ in place, smallest first.'
  ])
})

test('several parents: unclear names and doubled parents are explained', async () => {
  const says = async code => (await taste('cpp', { code })).run.message
  assert.match(await says('struct A { int x; }; struct B { int x; }; struct C : A, B {}; int main() { C c; c.x = 1; }'), /'x' found in multiple base classes/)
  assert.match(await says('struct N { int id; }; struct L : N {}; struct R : N {}; struct B : L, R {}; int main() { B b; }'), /two copies of 'N'.*virtual public N/s)
  assert.match(await says('int main() { optional<int> x; cout << *x; }'), /this optional is empty/)
})
