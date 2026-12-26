export function pythonTool (pyodide, source) {
  pyodide.FS.writeFile('/home/pyodide/dosa.py', source)
  const dosa = pyodide.pyimport('dosa')
  const ask = f => (...args) => JSON.parse(f(...args))
  return {
    analyze: ask(dosa.analyze),
    cook: (code, call, expect, typed = '') => JSON.parse(dosa.cook(code, call, expect, typed)),
    probe: (code, call, n, typed = '') => JSON.parse(dosa.probe(code, call, n, 400000, 500, typed))
  }
}
