import test from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { javaTool } from '../src/java-tool.js'
import { recipesIn, taste } from './kitchen.js'

recipesIn('java')

// Each program was run by a real JDK 25, and its output saved next to it.
const jdk = new URL('./java/', import.meta.url)
for (const f of readdirSync(jdk).filter(f => f.endsWith('.java'))) {
  test(`java prints what the real JDK prints: ${f}`, () => {
    const r = javaTool.cook(readFileSync(new URL(f, jdk), 'utf8'), '', '')
    assert.equal(r.kind, 'done', r.message)
    assert.equal(r.logs.map(l => l[0].v).join('\n').trimEnd(), readFileSync(new URL(f.replace('.java', '.txt'), jdk), 'utf8').trimEnd())
  })
}

test('java mistakes are caught before the code runs', async () => {
  for (const [code, line, message] of [
    ['int a = 5\nint b = 6;', 1, /';' expected/],
    ['int x = 1;\nint y = 2.5;', 2, /lossy conversion from double to int/],
    ['int f() { }', 1, /missing return statement/],
    ['int x = y;', 1, /cannot find symbol: variable y/],
    ['int x;\nif (args) { }', 2, /./],
    ['class A { void f() { int n = 0; Runnable r = () -> System.out.println(n); n++; } }', 1, /final/],
    ['class A { void f() { int x; System.out.println(x); } }', 1, /initialized/],
    ['int f(int n) {\n  int x;\n  if (n > 1) x = 2;\n  return x;\n}', 4, /x might not have been initialized/],
    ['int f(int n) {\n  int x;\n  while (n > 1) { x = 2; n--; }\n  return x;\n}', 4, /x might not/],
    ['int f(int n) {\n  int x;\n  switch (n) { case 1: x = 1; break; case 2: x = 2; }\n  return x;\n}', 4, /x might not/],
    ['int f(int n) {\n  int x;\n  try { x = n / 2; } catch (Exception e) { }\n  return x;\n}', 4, /x might not/]
  ]) {
    const { run } = await taste('java', { code })
    assert.equal(run.status, 'syntax', code)
    assert.equal(run.line, line, code)
    assert.match(run.message, message)
  }
  assert.equal((await taste('java', { code: 'while (true) { }' })).run.status, 'stuck')
  assert.equal((await taste('java', { code: 'int f(int n) { return f(n + 1); }' })).run.status, 'stuck')
})

test('java accepts a variable that always gets its value in time', () => {
  for (const code of [
    'int f(int n) { int x; if (n > 1) x = 2; else x = 3; return x; }',
    'int f(int n) { int x; if (n > 1) x = 2; else return 0; return x; }',
    'int f(int n) { int x; while (true) { if (n-- < 1) { x = 4; break; } } return x; }',
    'int f(int n) { int x; switch (n) { case 1: x = 1; break; default: x = 2; } return x; }',
    'int f(int n) { int x; switch (n) { case 1 -> x = 1; default -> throw new RuntimeException(); } return x; }',
    'int f(int n) { int x; try { x = n / 2; } catch (Exception e) { x = 0; } return x; }',
    'int f(int n) { int x; try { n++; } finally { x = 0; } return x; }',
    'int f(int n) { int x; if (n > 1 && (x = n) > 2) return x; return 0; }',
    'int f(int n) { int x; do { x = n--; } while (n > 0); return x; }',
    'int f(int n) { int x, y; x = y = 4; for (int i; n > 0; n--) { i = n; x += i; } return x + y; }',
    'int f(int n) { int x = switch (n) { case 1 -> { int y; y = 2; yield y; } default -> 3; }; return x; }',
    'int f(int n) { int t; out: { if (n > 1) { t = 1; break out; } t = 2; } return t; }'
  ]) assert.equal(javaTool.analyze(code).message, undefined, code)
})

test('java explanations fit java', async () => {
  const { lines } = (await taste('java', { code: 'Map<String, Integer> m = new HashMap<>();\nm.put("a", 1);\nQueue<int[]> q = new PriorityQueue<>();\nif (!q.isEmpty()) q.poll();\nString s = "a";\nif (s == "b") System.out.println(s);\nint[] a = new int[3];\nboolean ok = s.equals("a");\nclass P {\n  int v = 1;\n  P(int v) { this.v = v; }\n}' })).run
  assert.deepEqual(Object.values(lines), [
    'Make an empty map called ⟦m⟧. A map remembers a value for each key.',
    'Remember ⟦1⟧ in ⟦m⟧ under the key ⟦"a"⟧.',
    'Make an empty priority queue called ⟦q⟧. It always hands out the smallest item first, unless told otherwise.',
    'Check whether ⟦q⟧ is not empty. If so, take the next item off ⟦q⟧.',
    'Start ⟦s⟧ at ⟦"a"⟧.',
    'Check whether ⟦s⟧ equals ⟦"b"⟧. If so, print ⟦s⟧. Careful: real Java compares two Strings with ⟦==⟧ as objects, so it can say false for the same text. Use ⟦equals⟧.',
    'Make an array called ⟦a⟧ with ⟦3⟧ places. A new array starts full of zeros (or ⟦false⟧ or ⟦null⟧), and its size never changes.',
    'Work out ⟦s.equals("a")⟧ and call it ⟦ok⟧.',
    'Describe a kind of object called ⟦P⟧.',
    'Start ⟦v⟧ at ⟦1⟧.',
    'Say how a new object is made, from ⟦v⟧. This runs each time ⟦new⟧ is used. Put ⟦v⟧ into ⟦this.v⟧.'
  ])
})
