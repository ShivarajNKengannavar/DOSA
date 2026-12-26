export function pythonTool (pyodide, source) {
  pyodide.FS.writeFile('/home/pyodide/dosa.py', source)
  const dosa = pyodide.pyimport('dosa')
  const ask = f => (...args) => JSON.parse(f(...args))
  return {
    analyze: ask(dosa.analyze),
    cook: ask(dosa.cook),
    probe: (code, call, n) => JSON.parse(dosa.probe(code, call, n, 400000, 500))
  }
}
