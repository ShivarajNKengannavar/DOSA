// Works out what to feed a function, from how its code uses each parameter. Used when the boxes are left empty.
const TESTS = {
  string: /^\.(charCodeAt|charAt|toLowerCase|toUpperCase|split|substring|lower|upper|isalpha|isalnum|isdigit|strip)$/,
  listy: /^(\[\]|each|\.(length|push|pop|sort|map|filter|forEach|reduce|slice|append|includes|indexOf|size))$/
}

export function kindOf ({ name, kind, uses = [], hint = '' }) {
  if (kind) return kind
  const has = u => uses.includes(u)
  if (/ListNode/.test(hint) || has('.next')) return 'linked'
  if (/TreeNode/.test(hint) || has('.left') || has('.right')) return 'tree'
  if (/^(graph|adj|adjacency|neighbou?rs)$/i.test(name) || has('each[]')) return 'graph'
  if (/^(edges|intervals|pairs|points)$/i.test(name)) return 'pairs'
  if (/^List\[List|^list\[list/.test(hint) || has('[][]')) return 'grid'
  if (/^str$/.test(hint) || uses.some(u => TESTS.string.test(u)) || /^(s|t|str|string|text|word|word1|word2|text1|text2|sentence|pattern)$/i.test(name)) return 'word'
  if (/^list|^List/.test(hint) || uses.some(u => TESTS.listy.test(u))) return 'list'
  if (/^(head|l1|l2)$/i.test(name)) return 'linked'
  if (/^(root|node)$/i.test(name)) return 'tree'
  if (/^(arr|array|nums|numbers|list|items|values|data|prices|heights)$/i.test(name) && !/^(int|float)$/.test(hint)) return 'list'
  return 'int'
}

const HELPER = { linked: 'linked', tree: 'tree', graph: 'graph', grid: 'square', pairs: 'pairs' }
const FIXED = { words: ['["eat", "tea", "tan", "ate", "nat"]', 'words(n)'], flag: ['true', 'true'], letter: ["'a'", "'a'"], none: ['null', 'null'] }
const SMALL = { linked: 5, tree: 7, graph: 5, grid: 3, pairs: 3 }

function build (fn, kinds, lang) {
  const sorted = /search|bisect|sorted/i.test(fn.name)
  const boxed = kinds.some(k => k !== 'int')
  const run = []
  const grow = []
  const hard = []
  fn.params.forEach((p, i) => {
    const kind = kinds[i]
    let pair
    if (kind === 'list') pair = sorted ? ['[1, 3, 4, 7, 9]', 'ordered(n)'] : ['[4, 2, 5, 1, 3]', 'shuffled(n)']
    else if (kind === 'word') pair = ['"banana"', 'word(n)']
    else if (kind === 'none' && lang === 'cpp') pair = ['{}', '{}']
    else if (FIXED[kind]) pair = FIXED[kind]
    else if (HELPER[kind]) pair = [`${HELPER[kind]}(${SMALL[kind]})`, `${HELPER[kind]}(n)`]
    else if (!boxed) pair = ['6', 'n']
    else if (/^(lo|low|left|l|start|begin|i|src|source|from|r|c|row|col|u|v|node)$/i.test(p.name)) pair = ['0', '0']
    else if (/^(hi|high|right|end|r)$/i.test(p.name)) pair = ['4', 'n - 1']
    else if (/^(n|size|length|len|count)$/i.test(p.name)) pair = ['5', 'n']
    else if (/^(k|steps|window|w|times)$/i.test(p.name)) pair = ['2', { py: 'n // 2', java: 'n / 2', cpp: 'n / 2' }[lang] || 'Math.floor(n / 2)']
    else pair = ['3', 'n']
    run.push(pair[0])
    grow.push(pair[1])
    // Something that isn't there makes a search look everywhere, which is its slowest case.
    hard.push(kind === 'int' && boxed && /^(target|goal|key|val|value|x|needle|sum)$/i.test(p.name) ? '-1' : pair[1])
  })
  const head = fn.head || (fn.owner ? `${lang === 'py' ? '' : 'new '}${fn.owner}().${fn.name}` : fn.name)
  return { run: `${head}(${run.join(', ')})`, grow: `${head}(${grow.join(', ')})`, hard: `${head}(${hard.join(', ')})` }
}

// The best guess first, then a few alternatives in case the code rejects it.
export function plan (info, lang) {
  const fn = [...info.functions].reverse().find(f => !f.helper) || info.functions.at(-1)
  if (!fn) return []
  const kinds = fn.params.map(kindOf)
  const swap = (from, to) => kinds.map(k => k === from ? to : k)
  const all = [kinds, swap('list', 'word'), swap('int', 'list'), swap('list', 'grid'), swap('list', 'int'), swap('word', 'list')]
  const seen = new Set()
  return all.map(k => build(fn, k, lang)).filter(c => !seen.has(c.run) && seen.add(c.run))
}

// With no function to call, the lists or numbers written in the code are made bigger instead.
export function scale (code, literals) {
  const pick = ['list', 'word', 'int'].map(k => literals.filter(l => l.kind === k)).find(x => x.length)
  if (!pick) return null
  const chosen = pick[0].kind === 'int' ? [pick.find(l => /^(n|size|limit|num|count|max|k)$/i.test(l.name)) || pick[0]] : pick
  const starts = [0]
  for (let i = 0; i < code.length; i++) if (code[i] === '\n') starts.push(i + 1)
  const offset = (line, col) => starts[line - 1] + col
  const spots = chosen.map(l => l.at.length === 4 ? { ...l, from: offset(l.at[0], l.at[1]), to: offset(l.at[2], l.at[3]) } : { ...l, from: l.at[0], to: l.at[1] })
    .sort((a, b) => b.from - a.from)
  const maker = { list: 'shuffled', word: 'word' }
  return {
    names: chosen.map(l => l.name),
    kind: pick[0].kind,
    at: n => spots.reduce((c, s) => c.slice(0, s.from) + (s.kind === 'int' ? n : `${maker[s.kind]}(${n})`) + c.slice(s.to), code)
  }
}
