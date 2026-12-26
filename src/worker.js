import { jsTool } from './engine.js'
import { cook } from './session.js'

const post = self.postMessage.bind(self)
let newest = 0
self.onmessage = async ({ data }) => {
  newest = data.id
  await cook(jsTool, data, m => post({ id: data.id, ...m }), () => newest !== data.id)
  post({ id: data.id, finished: true })
}
