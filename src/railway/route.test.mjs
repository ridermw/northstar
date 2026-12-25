import assert from 'node:assert/strict'
import test from 'node:test'
import { PerspectiveCamera, Scene, Vector3 } from 'three'
import { createRailway } from './index.ts'
import { lamps, STACK_X, STACK_Y } from './train.ts'
import { BRIDGE_HALF, CAR_OFFSETS, PERIOD, bridgeCross, bridgeStation, locomotiveDistance, routeLength, sampleTrack, speed, trainPose } from './route.ts'

test('the full consist starts centered on the level viaduct and fits for twelve seconds', () => {
  const center = sampleTrack(locomotiveDistance(0) - 36)
  assert.ok(center.position.distanceTo(new Vector3(4, 30, 280.96)) < 1e-9)
  assert.ok(locomotiveDistance(0) - 80 > -BRIDGE_HALF)
  assert.ok(locomotiveDistance(12) + 8 < BRIDGE_HALF)
  assert.equal(routeLength, 2224.2992386111987)
  assert.equal(speed, routeLength / PERIOD)
  for (let d = 53; d >= -BRIDGE_HALF; d -= 0.25) {
    const x = d / Math.hypot(1, 0.24)
    const { position, forward } = sampleTrack(d)
    assert.ok(position.distanceTo(new Vector3(x, 30, 280 + x * 0.24)) < 1e-9)
    assert.ok(forward.distanceTo(new Vector3(1, 0, 0.24).normalize()) < 1e-12)
  }
  assert.ok(trainPose(180).position.distanceTo(new Vector3(1.7876464684486564, 30, -260)) < 1e-9)
  assert.ok(trainPose(180).forward.distanceTo(new Vector3(-1, 0, 0)) < 1e-12)
})

test('station and signed cross recover both banks, every pier and the full width of the curved deck', () => {
  for (const d of [-BRIDGE_HALF, -145, 0, 27, 53, 78, 102, 124, 145, BRIDGE_HALF, 177]) {
    const { position, forward } = sampleTrack(d)
    for (let cross = -16; cross <= 16; cross += 0.25) {
      const x = position.x - forward.z * cross, z = position.z + forward.x * cross
      assert.ok(Math.abs(bridgeStation(x, z) - d) < 1e-7)
      assert.ok(Math.abs(bridgeCross(x, z) - cross) < 1e-7)
    }
  }
  const crest = sampleTrack(132).position
  assert.ok((crest.z - 280 - 0.24 * crest.x) / Math.hypot(1, 0.24) > 9)
})

test('the eastern spirals join without curvature steps, preserving the surveyed northbound line', () => {
  const ds = 0.02
  let previous = 0
  for (let i = 0; i <= 370 / ds; i++) {
    const station = 52 + i * ds
    const a = sampleTrack(station), b = sampleTrack(station + ds)
    const curvature = (a.forward.x * b.forward.z - a.forward.z * b.forward.x) / ds
    assert.ok(Math.abs(curvature) < 1 / 116, `tight radius at ${station}`)
    assert.ok(Math.abs(curvature - previous) < 0.0008 * ds, `curvature jump at ${station}`)
    previous = curvature
  }
  assert.ok(sampleTrack(422).position.distanceTo(new Vector3(330, 30, 191.83847910813842)) < 1e-9)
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

test('locomotive, rods, exhaust and light are reproduced on seek, wrap and teardown', () => {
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
      if (node.isMesh && node.material.transparent) {
        for (const attribute of Object.values(node.geometry.attributes)) state.push(...attribute.array)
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

test('puffs originate at the moving stack and rail highlights follow the bends', () => {
  const scene = new Scene()
  const part = createRailway({ scene, camera: new PerspectiveCamera(), seed: 1225, clock: { time: 0 } })
  const engine = scene.getObjectByName('Locomotive')
  const plume = scene.getObjectByName('Chimney exhaust').geometry.attributes.position
  const beam = scene.getObjectByName('Lamp scattering').geometry.attributes.position
  const track = scene.getObjectByName('Rail glints').geometry.attributes.position
  const read = (buffer, i) => new Vector3().fromBufferAttribute(buffer, i)
  const midpoint = (buffer, i, j) => read(buffer, i).lerp(read(buffer, j), 0.5)
  const lamp = lamps[0]
  for (const t of [0, 5, 10, 15, 41.53, 120.12, 180, 250, 359.999]) {
    part.update(t, 0)
    scene.updateMatrixWorld()
    const stack = new Vector3(STACK_X, STACK_Y, 0).applyMatrix4(engine.matrixWorld)
    const lens = new Vector3(lamp.x + lamp.r * 0.6, lamp.y, 0).applyMatrix4(engine.matrixWorld)
    const newest = midpoint(plume, plume.count - 8, plume.count - 6)
    if (Number.isInteger(t * 10)) assert.ok(newest.distanceTo(stack) < 0.0001)
    else assert.ok(newest.y > stack.y && newest.distanceTo(stack) < 1.25)
    assert.ok(midpoint(beam, 0, 2).distanceTo(lens) < 0.0001)
    const n = track.count / 2
    for (let i = 0; i < n; i++) {
      const { position, forward } = sampleTrack(locomotiveDistance(t) + lamp.x + 28 * i / (n - 1))
      position.y += 0.03
      assert.ok(midpoint(track, i, i + n).distanceTo(position) < 0.0001)
      assert.ok(Math.abs(read(track, i).sub(read(track, i + n)).dot(forward)) < 0.0001)
    }
  }
  // At the wrap one emission (two quads) retires, but the other billows
  // must keep the same atlas tile and advance by only one millisecond.
  const uv = scene.getObjectByName('Chimney exhaust').geometry.attributes.uv
  const prior = plume.clone(), priorUV = uv.clone()
  part.update(0, 0)
  for (let i = 0; i < plume.count - 8; i++) {
    assert.ok(read(plume, i).distanceTo(read(prior, i + 8)) < 0.02)
    assert.equal(uv.getX(i), priorUV.getX(i + 8))
    assert.equal(uv.getY(i), priorUV.getY(i + 8))
  }
  part.dispose()
})
