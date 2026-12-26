import test from 'node:test'
import assert from 'node:assert/strict'
import { countSlow, countFast, unique } from '../src/count.js'

test('the numbers shown in the intro are real', () => {
  assert.equal(countSlow(unique(1000)), 499500)
  assert.equal(countFast(unique(1000)), 1000)
})

test('double the input: 4x the work, then 2x', () => {
  assert.equal(Math.round(countSlow(unique(2000)) / countSlow(unique(1000))), 4)
  assert.equal(countFast(unique(2000)) / countFast(unique(1000)), 2)
})
