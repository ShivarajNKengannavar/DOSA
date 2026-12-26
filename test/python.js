import { readFileSync } from 'node:fs'
import { loadPyodide } from 'pyodide'
import { pythonTool } from '../src/python-tool.js'

export const loadPython = async () => pythonTool(await loadPyodide(), readFileSync(new URL('../src/py/dosa.py', import.meta.url), 'utf8'))
