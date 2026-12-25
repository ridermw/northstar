import assert from 'node:assert/strict'
import test from 'node:test'
import { PerspectiveCamera, Scene, Vector3 } from 'three'
import { createRailway } from './index.ts'
import { BRIDGE_HALF, CAR_OFFSETS, PERIOD, locomotiveDistance, routeLength, sampleTrack, speed, trainPose } from './route.ts'

test('the full consist starts centered on the level viaduct and fits for twelve seconds', () => {
  const center = sampleTrack(locomotiveDistance(0) - 36)
  assert.ok(center.position.distanceTo(new Vector3(4, 30, 280.96)) < 1e-9)
  assert.ok(locomotiveDistance(0) - 80 > -BRIDGE_HALF)
  assert.ok(locomotiveDistance(12) + 8 < BRIDGE_HALF)
  assert.ok(speed >= 5 && speed <= 7)
  for (let x = -160; x <= 160; x += 5) {
    const { position, forward } = sampleTrack(x * Math.hypot(1, 0.24))
    assert.ok(position.distanceTo(new Vector3(x, 30, 280 + x * 0.24)) < 1e-9)
    assert.ok(forward.x > 0.97)
  }
})

test('arc length, tangent, town clearance and velocity hold through all bends and the seam', () => {
  assert.deepEqual(trainPose(0), trainPose(360))
  assert.equal(PERIOD, 360)
  for (let d = 0; d <= routeLength; d += 0.25) {
    const { position, forward } = sampleTrack(d)
    const delta = sampleTrack(d + 0.01).position.sub(sampleTrack(d - 0.01).position)
    assert.ok(Math.abs(delta.length() - 0.02) < 1e-8)
    assert.ok(delta.normalize().distanceTo(forward) < 0.0001)
    assert.ok(Math.abs(position.x) > 214 || position.z < -174 || position.z > 129)
    assert.equal(position.y, 30)
  }
})

test('spaced bodies on independent tangents clear each other throughout the circuit', () => {
  const halfLengths = [7.49, 3.92, 6.2, 6.2, 6.2, 6.2, 6.2]
  const along = (f, axis, halfLength) => halfLength * f.dot(axis) + 1.94 * Math.abs(f.x * axis.z - f.z * axis.x)
  for (let t = 0; t < PERIOD; t += 0.1) {
    const cars = CAR_OFFSETS.map(offset => sampleTrack(locomotiveDistance(t) - offset))
    for (let i = 1; i < cars.length; i++) {
      const a = cars[i - 1], b = cars[i]
      const axis = a.position.clone().sub(b.position)
      const length = axis.length()
      axis.normalize()
      assert.ok(Math.abs(length - (CAR_OFFSETS[i] - CAR_OFFSETS[i - 1])) < 0.01)
      const gap = length - along(a.forward, axis, halfLengths[i - 1]) - along(b.forward, axis, halfLengths[i])
      assert.ok(gap > 0.08, `Body clearance ${gap} m at t=${t}`)
    }
  }
})

test('locomotive, rods and steam are reproduced on seek, wrap and teardown', () => {
  const scene = new Scene()
  const part = createRailway({ scene, camera: new PerspectiveCamera(), seed: 1225, clock: { time: 0 } })
  const engine = scene.getObjectByName('Locomotive')
  function snapshot(time) {
    part.update(time, 0)
    scene.updateMatrixWorld()
    assert.ok(engine.position.distanceTo(trainPose(time).position) < 1e-9)
    const state = []
    scene.traverse(node => {
      if (node.isGroup || node.isMesh) state.push(...node.matrixWorld.elements)
      if (node.isInstancedMesh && node.parent === engine) state.push(...node.instanceMatrix.array)
      if (node.isMesh && node.material.transparent && node.geometry.attributes.color) {
        state.push(...node.geometry.attributes.position.array, ...node.geometry.attributes.color.array)
      }
    })
    return state
  }
  const start = snapshot(0), bend = snapshot(41.5)
  assert.notDeepEqual(start, bend)
  assert.deepEqual(snapshot(360), start)
  assert.deepEqual(snapshot(41.5), bend)
  part.dispose()
  assert.equal(scene.children.length, 0)
})
