import test from 'node:test'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { taste, tools } from './kitchen.js'

// What was printed, as one text.
const printed = run => run.logs.map(l => l.map(x => x.t === 'string' ? JSON.parse(x.v) : x.v).join(' ')).join('\n').trim()
const cpp = body => `#include <bits/stdc++.h>\nusing namespace std;\nint main() { ${body} }`
const java = body => `import java.util.*;\nimport java.io.*;\npublic class Main { public static void main(String[] args) throws IOException { ${body} } }`

const RUNS = [
  ['cpp', 'cin into a list', cpp('int n; cin >> n; vector<int> a(n); for (int& x : a) cin >> x; cout << accumulate(a.begin(), a.end(), 0);'), '3\n1 2 3', '6'],
  ['cpp', 'getline after a number', cpp('int n; cin >> n; cin.ignore(); string s; getline(cin, s); cout << n << "[" << s << "]";'), '3\na b c', '3[a b c]'],
  ['cpp', 'scanf', cpp('char s[20]; char c; int a; double d; scanf("%s %c %d %lf", s, &c, &a, &d); printf("%s-%c-%d-%.1f", s, c, a, d);'), 'hi x 5 2.5', 'hi-x-5-2.5'],
  ['cpp', 'reading until nothing is left', cpp('long long x, s = 0; while (cin >> x) s += x; cout << s;'), '1 2\n3', '6'],
  ['cpp', 'eof reads the last value twice, as in real C++', cpp('int x; while (!cin.eof()) { cin >> x; cout << x << " "; }'), '1 2', '1 2 2'],
  ['cpp', 'long words from a text stream', 'int main() { stringstream ss(string(1000, \'a\')); string s; ss >> s; cout << s.size(); }', '', '1000'],
  ['java', 'Scanner', java('Scanner sc = new Scanner(System.in); int n = sc.nextInt(); long s = 0; while (n-- > 0) s += sc.nextLong(); System.out.println(s);'), '3\n1 2 3', '6'],
  ['java', 'nextLine right after nextInt gives the rest of the line', java('Scanner sc = new Scanner(System.in); int n = sc.nextInt(); System.out.println(n + "[" + sc.nextLine() + "]" + sc.nextLine());'), '3\nhello you', '3[]hello you'],
  ['java', 'BufferedReader and StringTokenizer', java('BufferedReader br = new BufferedReader(new InputStreamReader(System.in)); int n = Integer.parseInt(br.readLine()); StringTokenizer st = new StringTokenizer(br.readLine()); int s = 0; while (st.hasMoreTokens()) s += Integer.parseInt(st.nextToken()); PrintWriter out = new PrintWriter(System.out); out.println(n + " " + s); out.flush();'), '2\n4 5', '2 9'],
  ['java', 'a PrintWriter that is never flushed prints nothing', java('new PrintWriter(System.out).println("lost"); System.out.println("kept");'), '', 'kept'],
  ['java', 'try with resources closes last to first', 'class R implements AutoCloseable { String n; R(String n) { this.n = n; } public void close() { System.out.print(n); } } public class Main { public static void main(String[] a) { try (R x = new R("a"); R y = new R("b")) { throw new RuntimeException("!"); } catch (RuntimeException e) { System.out.print(e.getMessage()); } finally { System.out.print("."); } } }', '', 'ba!.'],
  ['js', 'prompt', 'const n = Number(prompt()); console.log(n * 2)', '21', '42'],
  ['js', 'readFileSync(0)', "const [n, ...a] = require('fs').readFileSync(0, 'utf8').split(/\\s+/).map(Number); console.log(n, a[0])", '2 9', '2 9']
]
for (const [lang, name, code, typed, want] of RUNS) test(`${lang} reads: ${name}`, async () => { assert.equal(printed((await taste(lang, { code, typed })).run), want) })

const PICKS = [
  ['cpp', cpp('int n; cin >> n; vector<int> a(n); for (int& x : a) cin >> x; int s = 0; for (int x : a) for (int y : a) s += x * y; cout << s;'), '5\n4 2 5 1 3', 'n²', 'n'],
  ['cpp', cpp('int n, m; cin >> n >> m; vector<vector<int>> g(n + 1); while (m--) { int a, b; cin >> a >> b; g[a].push_back(b); } cout << g[1].size();'), '5 4\n1 2\n1 3\n2 4\n2 5', 'n', 'n'],
  ['cpp', cpp('string s; cin >> s; bool ok = true; for (int i = 0, j = s.size() - 1; i < j; i++, j--) if (s[i] != s[j]) { ok = false; break; } cout << ok;'), 'banana', 'n', 'n'],
  ['java', java('Scanner sc = new Scanner(System.in); int n = sc.nextInt(); long f = 1; for (int i = 2; i <= n; i++) f *= i; System.out.println(f);'), '6', 'n', '1'],
  ['js', 'const n = parseInt(prompt())\nlet s = 0\nfor (let i = 0; i < n; i++) s += i\nconsole.log(s)', '6', 'n', '1']
]
for (const [lang, code, text, time, space] of PICKS) {
  test(`${lang} gets typed input picked: ${JSON.stringify(text)}`, async () => {
    const { run, growth } = await taste(lang, { code })
    assert.equal(run.pickedTyped, text)
    assert.deepEqual([growth.time, growth.space], [time, space])
  })
}

test('nothing fits: the page asks for typed input', async () => {
  const { run } = await taste('cpp', { code: cpp('string a, b, c, d; cin >> a >> b >> c >> d; if (a != "zebra") throw runtime_error("no");') })
  assert.equal(run.status, 'asks')
  const quiet = await taste('java', { code: java('try { new Scanner(System.in).nextInt(); } catch (Exception e) { } throw new RuntimeException();') })
  assert.equal(quiet.run.status, 'asks')
})
test('a whole program is checked by what it prints', async () => {
  const code = cpp('int a, b; cin >> a >> b; cout << a + b << endl << a * b;')
  assert.equal((await taste('cpp', { code, typed: '3 4', expect: '7\n12' })).run.status, 'pass')
  assert.equal((await taste('cpp', { code, typed: '3 4', expect: '7 13' })).run.status, 'wrong')
})
test('typed text the code can’t use is pointed out', async () => {
  const code = cpp('int a = 5, b = 6; cin >> a >> b; cout << a << b;')
  assert.deepEqual((await taste('cpp', { code, typed: '1 x' })).run.typed.trouble.bad, 'x')
  assert.ok((await taste('cpp', { code, typed: '1' })).run.typed.trouble.short)
  assert.ok((await taste('cpp', { code, typed: '1 2 3' })).run.typed.left)
  const bad = await taste('java', { code: java('System.out.println(new Scanner(System.in).nextInt());'), typed: 'abc' })
  assert.match(bad.run.message, /^InputMismatchException/)
})
test('lines that read are explained', () => {
  const says = (lang, code, line) => tools[lang].analyze(code).lines[line]
  assert.match(says('cpp', 'int main() {\nint a, b;\ncin >> a >> b;\n}', 3), /Read the next typed values into ⟦a⟧ and ⟦b⟧/)
  assert.match(says('cpp', 'int main() {\nint x;\nwhile (cin >> x) x++;\n}', 3), /there is something typed to read into ⟦x⟧/)
  assert.match(says('java', 'void f() {\nScanner sc = new Scanner(System.in);\nint n = sc.nextInt();\n}', 3), /Read the next typed whole number and call it ⟦n⟧/)
  assert.match(says('js', 'const n = Number(prompt())', 1), /Read the next typed line as a number and call it ⟦n⟧/)
})

// The right answers in test/typed come from JDK 25 and clang++.
for (const [lang, file] of [['java', 'In.java'], ['cpp', 'in.cpp']]) {
  test(`${lang} reads typed input just like the real one`, () => {
    const file_ = name => readFileSync(new URL(`typed/${name}`, import.meta.url), 'utf8')
    const r = tools[lang].cook(file_(file), '', '', file_('typed.txt'))
    assert.equal(r.kind, 'done')
    assert.equal(r.logs.map(l => l.map(x => x.t === 'string' ? JSON.parse(x.v) : x.v).join(' ')).join('\n') + '\n', file_(`${lang}.txt`))
  })
}
