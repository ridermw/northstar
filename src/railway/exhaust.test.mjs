import assert from 'node:assert/strict'
import test from 'node:test'
import { Group, PerspectiveCamera, Vector3 } from 'three'
import { buildEffects } from './effects.ts'
import { trainPose } from './route.ts'
import { STACK_X, STACK_Y } from './train.ts'
import { tour } from '../director/tour.ts'

test('transparent train effects sort at the same depth after a seek as on a fresh load', () => {
  const camera = new PerspectiveCamera(36, 16 / 9), root = new Group()
  const update = buildEffects(root, new Group(), camera, 1225)
  const meshes = ['Rail glints', 'Lamp scattering', 'Chimney exhaust'].map(name => root.getObjectByName(name))
  for (const t of [0, 5, 15, 90, 174, 292, 0]) {
    tour(camera, t)
    update(t)
    for (const mesh of meshes) {
      // The renderer caches its sort centre on the first draw, even with culling off.
      const geometry = mesh.geometry
      if (!geometry.boundingSphere) geometry.computeBoundingSphere()
      const sorted = geometry.boundingSphere.center.clone()
      geometry.computeBoundingSphere()
      assert.ok(sorted.distanceTo(geometry.boundingSphere.center) < .0001, `${mesh.name} at ${t}s`)
    }
  }
})

test('the silver trail lifts over the coaches without forming a solid bank at the crossing', () => {
  const root = new Group(), camera = new PerspectiveCamera(36, 16 / 9)
  const update = buildEffects(root, new Group(), camera, 1225)
  const { position, color } = root.getObjectByName('Chimney exhaust').geometry.attributes
  const point = new Vector3(), opposite = new Vector3()
  for (const time of [0, 5, 10, 13, 15, 16, 17, 18]) {
    tour(camera, time)
    update(time)
    const { position: engine, forward } = trainPose(time)
    let height = 0, opacity = 0, count = 0
    for (let i = 0; i < position.count; i += 8) {
      point.fromBufferAttribute(position, i).lerp(opposite.fromBufferAttribute(position, i + 2), 0.5).sub(engine)
      const behind = STACK_X - point.dot(forward)
      if (behind < 20 || behind > 60) continue
      const alpha = color.getW(i)
      assert.ok(alpha >= 0 && alpha <= 1)
      height += (point.y - STACK_Y) * alpha
      opacity += alpha
      count++
    }
    assert.ok(count > 30)
    if (time <= 5) assert.ok(height / opacity > 9.25, `low plume at ${time}s`)
    if (time >= 13) assert.ok(opacity / count < 0.05, `thick crossing haze at ${time}s`)
  }
})

test('each visible puff clears the stack as the engine moves, including at the station', () => {
  const root = new Group(), camera = new PerspectiveCamera(36, 16 / 9)
  const update = buildEffects(root, new Group(), camera, 1225)
  const { position, color } = root.getObjectByName('Chimney exhaust').geometry.attributes
  function fresh(time) {
    update(time)
    const { position: mouth, forward } = trainPose(time)
    mouth.addScaledVector(forward, STACK_X)
    mouth.y += STACK_Y
    const puffs = new Map()
    for (let i = 0; i < position.count; i += 4) {
      const center = new Vector3().fromBufferAttribute(position, i)
        .lerp(new Vector3().fromBufferAttribute(position, i + 2), .5).sub(mouth)
      if (color.getW(i) > .002 && center.length() < 1.6) puffs.set(i, center)
    }
    return puffs
  }
  for (const start of [0, 10, 15, 41.5, 90, 180, 270, 359.9]) {
    // Stay within one emission interval so each index identifies the same puff.
    const before = fresh(start + .02), after = fresh(start + .08)
    assert.ok(before.size && after.size, `no exhaust at ${start}s`)
    for (const [i, center] of before) {
      const next = after.get(i)
      if (next) assert.ok(center.distanceTo(next) > .05, `puff ${i / 4} stuck to stack at ${start}s`)
    }
  }
})

test('the close pass thins steam in view depth while leaving every billow in place', () => {
  const root = new Group(), camera = new PerspectiveCamera(36, 16 / 9)
  const update = buildEffects(root, new Group(), camera, 1225)
  const { position, color } = root.getObjectByName('Chimney exhaust').geometry.attributes
  for (const time of [0, 5, 10, 15, 16, 17, 18]) {
    tour(camera, time)
    update(time)
    const points = position.array.slice(), tones = color.array.slice()
    const sight = camera.getWorldDirection(new Vector3())
    camera.position.addScaledVector(sight, -120)
    update(time)
    assert.deepEqual(position.array, points)
    if (time <= 10) assert.deepEqual(color.array, tones)
    else {
      // Exactly on a birth tick, the previous pair is the first full emission.
      const stack = color.count - 16
      const billow = stack - 8 * 9
      assert.ok(tones[4 * billow + 3] < color.getW(billow) * 0.65)
      assert.ok(tones[4 * stack + 3] > color.getW(stack) * 0.7)
    }
  }
})

test('silver exhaust reaches the rear coaches and thins over the eastern inlet', () => {
  const root = new Group()
  const update = buildEffects(root, new Group(), new PerspectiveCamera(), 1225)
  const { position, color } = root.getObjectByName('Chimney exhaust').geometry.attributes
  const point = new Vector3(), opposite = new Vector3()
  for (const time of [0, 5, 10, 13, 15]) {
    update(time)
    const { position: engine, forward } = trainPose(time)
    let near = 0, tail = 0, n = 0
    for (let i = 0; i < position.count; i += 8) {
      point.fromBufferAttribute(position, i).lerp(opposite.fromBufferAttribute(position, i + 2), 0.5)
      const distance = STACK_X - point.sub(engine).dot(forward)
      assert.ok(color.getZ(i) > color.getX(i))
      if (distance < 8) near = Math.max(near, color.getW(i))
      if (distance > 52 && distance < 74) {
        tail += color.getW(i)
        n++
      }
    }
    assert.ok(near > 0.65)
    assert.ok(n > 12)
    if (time <= 10) assert.ok(tail / n > 0.03, `short plume at ${time}s`)
    else assert.ok(tail / n < 0.045, `opaque trailing steam at ${time}s`)
  }
})
