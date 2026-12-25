import assert from 'node:assert/strict'
import test from 'node:test'
import { PerspectiveCamera, Vector3 } from 'three'
import { heightAt } from '../environment/index.ts'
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

function trainPoint(t, offset, height) {
  const { position, forward } = trainPose(t)
  return [position.x + forward.x * offset, position.y + height, position.z + forward.z * offset]
}

test('16:9 ridge view leaves sky over the town and room for the whole consist', () => {
  frame(0)
  function uv(x, y, z) {
    const p = new Vector3(x, y, z).project(camera)
    return [(1 + p.x) / 2, (1 - p.y) / 2]
  }
  const [starX, starY] = uv(0, 79.7, 0)
  const [footX, footY] = uv(0, 0, 0)
  const [noseX, noseY] = uv(...trainPoint(0, 8, 2))
  // Pose study 8 balances the skyline against the separation between quay and deck.
  const [tailX, tailY] = uv(...trainPoint(0, -80, 2))
  assert.ok(Math.hypot(starX - 0.63, starY - 0.17) < 0.01)
  assert.ok(Math.abs(footX - starX) < 0.01 && footY - starY > 0.23 && footY - starY < 0.28)
  assert.ok(Math.hypot(noseX - 0.53, noseY - 0.65) < 0.01)
  assert.ok(Math.hypot(tailX - 0.22, tailY - 0.51) < 0.01)
  assert.ok(Math.abs(noseX - tailX - 0.30) < 0.01)
  const [leftX, leftY] = uv(...trainPoint(0, -80, 0))
  const [rightX, rightY] = uv(...trainPoint(0, 8, 0))
  const slope = (rightY - leftY) / ((rightX - leftX) * camera.aspect)
  assert.ok(slope > 0.27 && slope < 0.32)
  assert.ok(rightY - uv(0, 0, 115)[1] > 0.13)

  // Estimate the visible sky by projecting the highest ridge in each screen column.
  const skyline = Array(80).fill(1)
  const { x, z } = camera.position
  const direction = camera.getWorldDirection(new Vector3())
  const bearing = Math.atan2(direction.x, -direction.z)
  for (let i = -100; i <= 100; i++) {
    const angle = bearing + i / 100
    for (let d = 600; d <= 2200; d += 12) {
      const px = x + Math.sin(angle) * d, pz = z - Math.cos(angle) * d
      const [u, v] = uv(px, heightAt(px, pz), pz)
      if (u < 0 || u >= 1) continue
      const column = Math.floor(u * skyline.length)
      skyline[column] = Math.min(skyline[column], Math.max(0, v))
    }
  }
  assert.ok(skyline.every(v => v < 1))
  const sky = skyline.reduce((sum, v) => sum + v, 0) / skyline.length
  assert.ok(sky >= 0.065 && sky <= 0.12, `sky fraction: ${sky}`)
})

test('the opening, square and handoff are repeatable after pause, seek and wrap', () => {
  const opening = frame(0)
  assert.deepEqual(opening.slice(0, 3), [82, 74, 385])
  assert.equal(camera.fov, 47)
  const centre = new Vector3(-80, -39, 0).project(camera)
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

test('the push into the square keeps the whole tree in view through 36 seconds', () => {
  let previous = 0
  for (let i = 30 * 60; i <= 36 * 60; i++) {
    frame(i / 60)
    visible(0, 83, 0)
    visible(0, 0, 0)
    const top = new Vector3(0, 83, 0).project(camera)
    const foot = new Vector3(0, 0, 0).project(camera)
    const height = (top.y - foot.y) / 2
    assert.ok(height >= previous, `tree shrank at ${i / 60}s`)
    if (i === 33 * 60) assert.ok(height > 0.85)
    previous = height
  }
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
  const train = readFrame()
  followTrain(camera, trainPose(clock.time), clock.time)
  assert.deepEqual(readFrame(), train)
  clock.time = 174
  director.go('tour')
  assert.equal(camera.position.z, 337)
  assert.equal(clock.time, 174)
  assert.ok(clock.paused)
})

test('dolly stays clear of the roof, train, tree and spectator envelopes', () => {
  for (let i = 0; i < 90 * 60; i++) {
    const [x, y, z] = frame(i / 60)
    const radius = Math.hypot(x, z)
    assert.ok(y > 1.5 && radius > 18)
    if (radius >= 54) assert.ok(y > 27)
    if (Math.abs(z - 280 - 0.24 * x) < 9) assert.ok(y > 45)
    if (y < 3) assert.ok(Math.abs(x) < 3 && z > 32)
  }
})

test('the star and locomotive stay in shot from the return over the ridge to the low pass', () => {
  for (const aspect of [9 / 16, 1, 4 / 3, 16 / 9]) {
    camera.aspect = aspect
    camera.updateProjectionMatrix()
    for (let i = -5 * 60; i <= 16 * 60; i++) {
      const t = i / 60
      frame(90 + t)
      visible(0, 83, 0)
      visible(...trainPoint(t, -7, 5))
      visible(...trainPoint(t, 8, 0))
    }
  }
  frame(15)
  const { position, forward } = trainPose(15)
  const delta = camera.position.clone().sub(position)
  assert.ok(camera.position.y < 40 && delta.length() < 32 && delta.dot(forward) > 15)
})

test('follow keeps cab and nose in frame without backing into scenery on narrow screens', () => {
  for (const aspect of [9 / 16, 1, 1.65, 16 / 9]) {
    camera.aspect = aspect
    camera.updateProjectionMatrix()
    let opening
    for (let i = 0; i <= 3600; i++) {
      const t = i / 10
      const pose = trainPose(t)
      followTrain(camera, pose, t)
      camera.updateMatrixWorld()
      const { position: p, forward: f } = pose
      const { x, y, z } = camera.position
      const side = (z - p.z) * f.x - (x - p.x) * f.z
      assert.ok(side >= 13 && side <= 25 && Math.hypot(x - p.x, z - p.z) <= 27 && y >= 38)
      for (const offset of [-7, 8]) visible(p.x + f.x * offset, p.y + 3, p.z + f.z * offset)
      if (t === 0) opening = readFrame()
      if (t === 360) assert.deepEqual(readFrame(), opening)
    }
  }
})
