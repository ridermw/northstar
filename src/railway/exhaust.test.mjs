import assert from 'node:assert/strict'
import test from 'node:test'
import { Group, PerspectiveCamera, Vector3 } from 'three'
import { buildEffects } from './effects.ts'
import { trainPose } from './route.ts'
import { STACK_X } from './train.ts'
import { tour } from '../director/tour.ts'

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
      const stack = color.count - 4
      const billow = stack - 8 * 11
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
    for (let i = 0; i < position.count - 4; i += 8) {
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
