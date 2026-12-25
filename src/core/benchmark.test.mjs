import assert from 'node:assert/strict'
import test from 'node:test'
import { storyProgress } from './benchmark.mjs'

const frames = (...times) => times.map(time => ({ time }))

test('town elapsed time handles camera and engine wraps without adding a train lap', () => {
  const expected = { period: 90, storyStart: 89.75, storyEnd: .25, advanced: .5 }
  assert.deepEqual(storyProgress(89.75, frames(90, 90.25)), expected)
  assert.deepEqual(storyProgress(179.75, frames(180, 180.25), 'tour'), expected)
  assert.deepEqual(storyProgress(359.75, frames(0, .25)), expected)
  assert.deepEqual(storyProgress(89.75, frames(0, .25)), expected)
})

test('train uses 360 seconds and retains multiple full laps', () => {
  const rows = Array.from({ length: 2880 }, (_, i) => ({ time: (359.75 + (i + 1) / 4) % 360 }))
  assert.deepEqual(storyProgress(359.75, rows, 'train'), {
    period: 360, storyStart: 359.75, storyEnd: 359.75, advanced: 720,
  })
  assert.equal(storyProgress(359.75, rows).advanced, 720)
})
