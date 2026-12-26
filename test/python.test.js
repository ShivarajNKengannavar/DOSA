import test from 'node:test'
import assert from 'node:assert/strict'
import { recipesIn, taste, tools } from './kitchen.js'
import { loadPython } from './python.js'

tools.py = await loadPython()
recipesIn('py')

const text = run => run.logs.map(l => l.map(x => x.v).join(' ')).join('\n')
const READS = [
  ['input', 'n = int(input())\na = list(map(int, input().split()))\nprint(sum(a[:n]))', '3\n1 2 3', '6'],
  ['sys.stdin.readline', 'import sys\ninput = sys.stdin.readline\nprint(int(input()) + int(input()))', '4\n5', '9'],
  ['every line of sys.stdin', "import sys\nfor row in sys.stdin:\n    print(row.strip()[::-1], end=' ')\nprint('.')", 'ab\ncd', 'ba dc .'],
  ['sys.stdin.read and sys.stdout.write', "import sys\na = sys.stdin.read().split()\nsys.stdout.write(str(len(a)) + '\\n')", 'a b\nc', '3'],
  ['open(0)', 'print(len(open(0).read().split()))', 'a b', '2'],
  ['until EOFError', 'c = 0\nwhile True:\n    try: input()\n    except EOFError: break\n    c += 1\nprint(c)', 'a\nb\nc', '3']
]
for (const [name, code, typed, want] of READS) test(`python reads: ${name}`, async () => { assert.equal(text((await taste('py', { code, typed })).run), want) })
test('python gets typed input picked, measured and checked', async () => {
  const code = 'n = int(input())\na = list(map(int, input().split()))\nb = 0\nfor x in a:\n    for y in a:\n        b += x > y\nprint(b)'
  const { run, growth } = await taste('py', { code, expect: '10' })
  assert.deepEqual([run.status, run.pickedTyped, growth.time], ['pass', '5\n4 2 5 1 3', 'n²'])
  assert.match(run.lines[1], /Read the next typed line as a number and call it ⟦n⟧/)
  assert.match((await taste('py', { code: 'input()\ninput()', typed: 'x' })).run.message, /^EOFError/)
  assert.equal((await taste('py', { code: "try: input()\nexcept Exception: pass\nraise ValueError('no')" })).run.status, 'asks')
})
