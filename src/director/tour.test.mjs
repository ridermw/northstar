import assert from 'node:assert/strict'
import test from 'node:test'
import { PerspectiveCamera, Vector3 } from 'three'
import { trainPose } from '../railway/route.ts'
import { createDirector } from './index.ts'
import { followTrain, tour } from './tour.ts'

const camera = new PerspectiveCamera(36, 16 / 9)

function readFrame() {
  const { x, y, z } = camera.position
  const dir = camera.getWorldDirection(new Vector3())
  return [x, y, z, dir.x, dir.y, dir.z, camera.fov]
}

function frame(t) {
  tour(camera, t)
  return readFrame()
}

function visible(x, y, z) {
  const p = new Vector3(x, y, z).project(camera)
  assert.ok(Math.max(Math.abs(p.x), Math.abs(p.y)) < 0.95 && Math.abs(p.z) <= 1,
    `outside frame: ${x}, ${y}, ${z}`)
}

test('the opening, square and handoff are repeatable after pause, seek and wrap', () => {
  const opening = frame(0)
  assert.deepEqual(opening.slice(0, 3), [32, 79, 417])
  assert.equal(camera.fov, 37)
  const centre = new Vector3(-53, -18, 0).project(camera)
  assert.ok(Math.hypot(centre.x, centre.y) < 1e-10)
  visible(0, 83, 0)
  visible(39, 33, 289)
  const handoff = frame(60)
  visible(-3.15, 0.75, 28.33)
  visible(0, 0, 28.2)
  visible(0, 2.2, 28)
  assert.deepEqual(frame(60), handoff)
  frame(30)
  visible(0, 0, 0)
  visible(0, 83, 0)
  assert.deepEqual(frame(330), handoff)
  assert.deepEqual(frame(90), opening)
  assert.deepEqual(frame(360), opening)
})

test('velocity and acceleration match across all 30 joins including the seam', () => {
  const h = 0.001
  for (let t = 3; t <= 90; t += 3) {
    const [a, b, c, d, e] = [-2, -1, 0, 1, 2].map(i => frame(t + i * h))
    for (let k = 0; k < c.length; k++) {
      const left = (3 * c[k] - 4 * b[k] + a[k]) / (2 * h)
      const right = (4 * d[k] - 3 * c[k] - e[k]) / (2 * h)
      assert.ok(Math.abs(left - right) < 0.0001, `velocity at ${t}s, channel ${k}`)
      const change = (a[k] - 2 * b[k] + 2 * d[k] - e[k]) / (h * h)
      assert.ok(Math.abs(change) < 0.06, `acceleration at ${t}s, channel ${k}`)
    }
  }
})

test('named shots cut directly and tour rejoins at the current clock time', () => {
  const clock = { time: 0, paused: true }
  const director = createDirector({ camera, clock })
  assert.equal(director.mode, 'tour')
  for (const [mode, t] of [['reveal', 0], ['square', 30], ['santa', 60]]) {
    const expected = frame(t)
    clock.time = 12.25
    frame(clock.time)
    director.go(mode)
    assert.equal(director.mode, mode)
    assert.deepEqual(readFrame(), expected)
    director.update(clock.time, 0.1)
    assert.deepEqual(readFrame(), expected)
  }
  director.go('train')
  assert.equal(camera.position.y, 38)
  clock.time = 174
  director.go('tour')
  assert.equal(camera.position.z, 355)
  assert.equal(clock.time, 174)
  assert.ok(clock.paused)
})

test('dolly stays clear of the roof, train, tree and spectator envelopes', () => {
  for (let i = 0; i < 90 * 60; i++) {
    const [x, y, z] = frame(i / 60)
    const radius = Math.hypot(x, z)
    assert.ok(y > 1.5 && radius > 18)
    if (radius >= 54) assert.ok(y > 27)
    if (Math.abs(z - 280 - 0.24 * x) < 3) assert.ok(y > 40)
    if (y < 3) assert.ok(Math.abs(x) < 3 && z > 32)
  }
})

test('follow keeps the nose and cab inside both wide and portrait frames through a lap', () => {
  for (const aspect of [16 / 9, 9 / 16]) {
    camera.aspect = aspect
    camera.updateProjectionMatrix()
    for (let t = 0; t <= 360; t++) {
      const pose = trainPose(t)
      followTrain(camera, pose)
      camera.updateMatrixWorld()
      const { position: p, forward: f } = pose
      for (const offset of [-7, 8]) visible(p.x + f.x * offset, p.y + 3, p.z + f.z * offset)
    }
  }
})
