import test from 'node:test'
import assert from 'node:assert/strict'
import { jsTool } from '../src/engine.js'
import { javaTool } from '../src/java-tool.js'
import { cppTool } from '../src/cpp-tool.js'
import { cook } from '../src/session.js'
import { recipes, triesFor, applyTry, forLang } from '../src/recipes.js'

// Each language has its own test file, so they run side by side. Python is only loaded where it is needed.
export const tools = { js: jsTool, java: javaTool, cpp: cppTool }
export async function taste (lang, doc) {
  const out = {}
  await cook(tools[lang], { lang, ...doc }, m => Object.assign(out, m))
  return out
}

export const recipesIn = lang => {
  for (const r of recipes) {
    const doc = { code: r[lang], call: forLang(r.call, lang), expect: forLang(r.expect, lang), grow: r.grow }
    test(`${lang} ${r.name}: right, O(${r.time}) time, O(${r.space}) space`, async () => {
      const { run, growth } = await taste(lang, doc)
      assert.equal(run.status, 'pass', run.message)
      assert.deepEqual([growth.time, growth.space], [r.time, r.space], JSON.stringify(growth))
    })
    for (const t of triesFor(r, lang)) {
      test(`${lang} ${r.name}, "${t.label}": ${t.then}`, async () => {
        const { run, growth } = await taste(lang, { ...doc, code: applyTry(r[lang], t, lang) })
        if (['wrong', 'stuck', 'error'].includes(t.then)) return assert.equal(run.status, t.then, run.message)
        assert.equal(run.status, 'pass', run.message)
        assert.equal(growth.time, t.then)
        if (t.space) assert.equal(growth.space, t.space)
      })
    }
  }

  test(`${lang}: every line that runs is explained, in every recipe and every change to it`, () => {
    for (const r of recipes) {
      for (const code of [r[lang], ...triesFor(r, lang).map(t => applyTry(r[lang], t, lang))]) {
        const { lines } = tools[lang].analyze(code)
        const { hits } = tools[lang].cook(code, forLang(r.call, lang), '')
        for (const line of Object.keys(hits)) assert.ok(lines[line], `${r.name}, line ${line}`)
      }
    }
  })
}
