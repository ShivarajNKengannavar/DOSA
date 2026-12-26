import { recipesIn, tools } from './kitchen.js'
import { loadPython } from './python.js'

tools.py = await loadPython()
recipesIn('py')
