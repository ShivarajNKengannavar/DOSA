import { runCode, measureGrowth } from './engine.js'

const post = self.postMessage.bind(self)
self.onmessage = ({ data }) => {
  const run = runCode(data)
  post({ id: data.id, run })
  if (['syntax', 'error', 'stuck'].includes(run.status)) return
  try {
    post({ id: data.id, growth: measureGrowth(data) })
  } catch (e) {
    post({ id: data.id, growth: { problem: e.message } })
  }
}
