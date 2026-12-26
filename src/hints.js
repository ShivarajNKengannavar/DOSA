// Short notes on symbols and built-ins a beginner may not have met.
const BOTH = [[/[^%]%[^%=]/, '⟦%⟧ gives what is left over after dividing.']]
const HINTS = {
  js: [
    ...BOTH,
    [/Math\.floor\(/, '⟦Math.floor⟧ rounds down to a whole number.'],
    [/Math\.max\(/, '⟦Math.max⟧ picks the biggest value.'],
    [/Math\.min\(/, '⟦Math.min⟧ picks the smallest value.'],
    [/\bInfinity\b/, '⟦Infinity⟧ is bigger than every number.'],
    [/\.slice\(/, '⟦slice⟧ copies part of a list or text.'],
    [/\.\.\./, '⟦...⟧ lays out every item one by one.'],
    [/\.map\(/, '⟦map⟧ makes a new list by changing each item.'],
    [/\.fill\(/, '⟦fill⟧ puts the same value in every place.'],
    [/\s\?\s[^:]+:/, '⟦a ? b : c⟧ means: if a is true use b, otherwise use c.']
  ],
  java: [
    ...BOTH,
    [/\/ \d+\b(?![.\d])/, 'Between whole numbers, ⟦/⟧ drops anything after the decimal point.'],
    [/\.charAt\(/, '⟦charAt⟧ reads one letter by its position, counted from 0.'],
    [/- ''/, 'Letters are stored as numbers, so taking away a letter gives its distance from it.'],
    [/\.getOrDefault\(/, '⟦getOrDefault⟧ looks up a key, and uses the second value if the key is missing.'],
    [/Math\.max\(/, '⟦Math.max⟧ picks the biggest value.'],
    [/Math\.min\(/, '⟦Math.min⟧ picks the smallest value.'],
    [/MAX_VALUE/, '⟦MAX_VALUE⟧ is the biggest number this type can hold.'],
    [/MIN_VALUE/, '⟦MIN_VALUE⟧ is the smallest number this type can hold.'],
    [/copyOfRange\(/, '⟦copyOfRange⟧ copies from the first position up to, but not including, the second.'],
    [/\bnew \w+\[(?!0\])\w[^\]]*\]/, 'A new array starts full of zeros (or ⟦false⟧ or ⟦null⟧), and its size never changes.'],
    [/\((int|long|double|char)\) ?[\w(]/, 'A type in brackets turns the value into that type.'],
    [/->/, '⟦->⟧ makes a small function: inputs on the left, what to do on the right.'],
    [/\s\?\s[^:]+:/, '⟦a ? b : c⟧ means: if a is true use b, otherwise use c.']
  ],
  cpp: [
    ...BOTH,
    [/\/ \d+\b(?![.\d])/, 'Between whole numbers, ⟦/⟧ drops anything after the decimal point.'],
    [/- ''/, 'Letters are stored as numbers, so taking away a letter gives its distance from it.'],
    [/\)\s*\{?\s*\w+\s*&\w|\w[\w<>]*& ?\w+[,)]/, 'The ⟦&⟧ means the function works on the original, not on a copy.'],
    [/\w->\w/, '⟦->⟧ follows a pointer to the object and reads something inside it.'],
    [/(^|[^\w)\]] ?)\*\w+(?=[ ;)=.+-])(?!\w)/, 'A ⟦*⟧ in front of a pointer means the value it points to.'],
    [/\bauto\b/, '⟦auto⟧ lets C++ work out the type by itself.'],
    [/\[[&=]?[\w, &=]*\]\s*\(/, '⟦[ ](...) { }⟧ makes a small function. The square brackets say which outside variables it can use: ⟦&⟧ means the originals, ⟦=⟧ means copies.'],
    [/\bINT_MAX\b/, '⟦INT_MAX⟧ is the biggest number an ⟦int⟧ can hold.'],
    [/\bINT_MIN\b/, '⟦INT_MIN⟧ is the smallest number an ⟦int⟧ can hold.'],
    [/\bmax\(/, '⟦max⟧ picks the bigger value.'],
    [/\bmin\(/, '⟦min⟧ picks the smaller value.'],
    [/\bmove\(/, '⟦move⟧ hands a value over instead of copying it.'],
    [/\.substr\(/, '⟦substr(a, b)⟧ copies b letters, starting at position a.'],
    [/\bnpos\b/, '⟦npos⟧ is what ⟦find⟧ gives back when there is no match.'],
    [/\s\?\s[^:]+:/, '⟦a ? b : c⟧ means: if a is true use b, otherwise use c.']
  ],
  py: [
    ...BOTH,
    [/[^/]\/\/[^/]/, '⟦//⟧ divides and rounds down to a whole number.'],
    [/\bmax\(/, '⟦max⟧ picks the biggest value.'],
    [/\bmin\(/, '⟦min⟧ picks the smallest value.'],
    [/\binf\b/, '⟦inf⟧ is bigger than every number.'],
    [/\[[^\][]*:[^\][]*\]/, '⟦[a:b]⟧ copies the items from position a up to, but not including, b.'],
    [/\.get\(/, '⟦get⟧ looks up a key without breaking if it is missing.'],
    [/[[({].*\bfor\b.*\bin\b/, 'A loop inside brackets builds the whole result in one line.'],
    [/\S if .+ else /, '⟦b if a else c⟧ means: if a is true use b, otherwise use c.']
  ]
}

export function addHints (lines, code, lang) {
  const rows = code.split('\n')
  const out = {}
  for (const n in lines) {
    const row = (rows[n - 1] || '').replace(/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'/g, m => m[0] + m[0]).replace(lang === 'py' ? /#.*/ : /\/\/.*/, '')
    out[n] = [lines[n], ...HINTS[lang].filter(([test]) => test.test(row)).slice(0, 2).map(([, text]) => text)].join(' ')
  }
  return out
}
