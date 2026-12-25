import assert from 'node:assert/strict'
import test from 'node:test'
import { Group, PerspectiveCamera, Vector3 } from 'three'
import { buildEffects } from './effects.ts'
import { trainPose } from './route.ts'
import { STACK_X } from './train.ts'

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
