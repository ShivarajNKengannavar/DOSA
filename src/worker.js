import { jsTool } from './engine.js'
import { javaTool } from './java-tool.js'
import { cook } from './session.js'

const post = self.postMessage.bind(self)
let newest = 0
self.onmessage = async ({ data }) => {
  newest = data.id
  await cook(data.lang === 'java' ? javaTool : jsTool, data, m => post({ id: data.id, ...m }), () => newest !== data.id)
  post({ id: data.id, finished: true })
}
