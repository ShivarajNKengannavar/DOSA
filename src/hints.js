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
    const row = (rows[n - 1] || '').replace(/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'/g, '""').replace(lang === 'py' ? /#.*/ : /\/\/.*/, '')
    out[n] = [lines[n], ...HINTS[lang].filter(([test]) => test.test(row)).slice(0, 2).map(([, text]) => text)].join(' ')
  }
  return out
}
