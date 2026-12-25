import assert from 'node:assert/strict'
import test from 'node:test'
import { Group, Matrix4, Texture, Vector3 } from 'three'
import { loadSurfaces } from '../materials.ts'
import { BRIDGE_HALF, CAR_OFFSETS, PERIOD, bridgeCross, locomotiveDistance, sampleTrack, speed } from './route.ts'
import { buildTrain } from './train.ts'

function rollingStock() {
  const root = new Group()
  const train = buildTrain(root, 1225)
  const cars = CAR_OFFSETS.map((_, i) => root.getObjectByName(i === 0 ? 'Locomotive' : i === 1 ? 'Tender' : `Coach ${i - 1}`))
  return { root, cars, pose(t) { train.update(t); root.updateMatrixWorld() } }
}

// Monotone chain on actual mesh vertices, including buffers, bellows, roof,
// running gear and the pilot. Exclude only the links between adjacent bodies.
function carHull(car, previous) {
  const points = previous.slice(), inverse = car.matrixWorld.clone().invert()
  const matrix = new Matrix4(), point = new Vector3()
  car.traverse(mesh => {
    if (!mesh.isMesh) return
    const vertices = mesh.geometry.attributes.position
    const local = new Matrix4().multiplyMatrices(inverse, mesh.matrixWorld)
    for (let i = 0; i < (mesh.isInstancedMesh ? mesh.count : 1); i++) {
      if (mesh.isInstancedMesh) mesh.getMatrixAt(i, matrix)
      else matrix.identity()
      matrix.premultiply(local)
      for (let j = 0; j < vertices.count; j++) {
        point.fromBufferAttribute(vertices, j).applyMatrix4(matrix)
        points.push({ x: point.x, z: point.z })
      }
    }
  })
  points.sort((a, b) => a.x - b.x || a.z - b.z)
  function chain() {
    const out = []
    for (const p of points) {
      while (out.length > 1) {
        const a = out.at(-2), b = out.at(-1)
        if ((b.x - a.x) * (p.z - a.z) > (b.z - a.z) * (p.x - a.x)) break
        out.pop()
      }
      out.push(p)
    }
    return out.slice(0, -1)
  }
  const lower = chain()
  points.reverse()
  return lower.concat(chain())
}

function reach(hull, f, axis, sign) {
  const along = f.dot(axis), across = f.x * axis.z - f.z * axis.x
  let max = -Infinity
  for (const p of hull) max = Math.max(max, sign * (p.x * along + p.z * across))
  return max
}

for (const low of [true, false]) {
  test(`rendered ${low ? 'low' : 'high'} detail vehicle hulls clear across the lap`, async t => {
    const bank = loadSurfaces(low, { loadAsync: async () => new Texture() })
    t.after(() => bank.dispose())
    await bank.ready
    const { cars, pose } = rollingStock()
    assert.equal(Boolean(cars[0].getObjectByName('Locomotive platework')), !low)
    // Union moving parts across a full crank revolution and both signs of
    // curvature. The rigid ends must still separate with this larger hull.
    const hulls = cars.map(() => [])
    for (const time of [0, 6, 15, 45, 180]) {
      pose(time)
      for (const [i, car] of cars.entries()) hulls[i] = carHull(car, hulls[i])
    }
    for (let phase = 1; phase < 8; phase++) {
      pose(phase * Math.PI * 0.895 / (4 * speed))
      hulls[0] = carHull(cars[0], hulls[0])
    }
    let minimum = Infinity, overhang = 0, approachGap = Infinity
    for (let tick = 0; tick < PERIOD * 20; tick++) {
      const d = locomotiveDistance(tick / 20)
      const poses = CAR_OFFSETS.map(offset => sampleTrack(d - offset))
      for (let i = 1; i < cars.length; i++) {
        const a = poses[i - 1], b = poses[i]
        const axis = a.position.clone().sub(b.position), distance = axis.length()
        axis.normalize()
        const gap = distance - reach(hulls[i - 1], a.forward, axis, -1) - reach(hulls[i], b.forward, axis, 1)
        minimum = Math.min(minimum, gap)
        if (d - CAR_OFFSETS[i] >= 53 && d - CAR_OFFSETS[i - 1] <= BRIDGE_HALF) approachGap = Math.min(approachGap, gap)
      }
      if (d > BRIDGE_HALF + 85) continue
      for (const [i, { position, forward }] of poses.entries()) {
        if (d - CAR_OFFSETS[i] > BRIDGE_HALF + 8) continue
        for (const { x, z } of hulls[i]) {
          const cross = bridgeCross(position.x + x * forward.x - z * forward.z, position.z + x * forward.z + z * forward.x)
          overhang = Math.max(overhang, Math.abs(cross))
        }
      }
    }
    t.diagnostic(`Minimum separation across lap: ${(minimum * 1000).toFixed(1)} mm; on bridge: ${(approachGap * 1000).toFixed(1)} mm; swept half-width: ${overhang.toFixed(3)} m`)
    assert.ok(minimum > 0.08)
    assert.ok(approachGap > 0.09)
    assert.ok(overhang < 2.18, 'body crosses inner snow lip')
  })
}

test('drawbars meet both sockets and every wheel tread remains over its own rail', t => {
  const { root, cars, pose } = rollingStock()
  pose(0)
  const links = root.getObjectByName('Drawbars')
  const matrix = new Matrix4(), point = new Vector3(), socket = new Vector3()
  const wheels = []
  // Identify the load-bearing cylinders in their straight-track rest pose.
  for (const [index, car] of cars.entries()) {
    for (const mesh of car.children) {
      if (!mesh.isInstancedMesh || mesh.geometry.type !== 'CylinderGeometry') continue
      for (let i = 0; i < mesh.count; i++) {
        mesh.getMatrixAt(i, matrix)
        const e = matrix.elements, radius = Math.abs(e[0])
        if (radius < 0.48 || Math.abs(radius - e[13]) > 1e-5 || Math.abs(e[6]) < 0.2) continue
        wheels.push({ index, mesh, i, x: e[12], side: Math.sign(e[14]), radius, width: Math.abs(e[6]) })
      }
    }
  }
  assert.equal(wheels.length, 18 + 6 * 8)
  assert.equal(links.count, cars.length - 1)
  let minimum = Infinity, maxTruckError = 0, minCosine = 1
  for (let tick = 0; tick < PERIOD * 5; tick++) {
    const time = tick / 5, distance = locomotiveDistance(time)
    pose(time)
    for (let i = 0; i < links.count; i++) {
      links.getMatrixAt(i, matrix)
      for (const end of [-1, 1]) {
        const index = end === 1 ? i : i + 1
        const face = index === 0 ? 7.465 : index === 1 ? 3.92 : 6.14
        socket.set(-end * (face - 0.18), 0.98, 0).applyMatrix4(cars[index].matrixWorld)
        point.set(0.5 * end, 0, 0).applyMatrix4(matrix)
        assert.ok(point.distanceTo(socket) < 0.00005)
        const dir = point.set(1, 0, 0).transformDirection(matrix)
        minCosine = Math.min(minCosine, dir.dot(socket.set(1, 0, 0).transformDirection(cars[index].matrixWorld)))
      }
    }
    for (const { index, mesh, i, x, side, radius, width } of wheels) {
      mesh.getMatrixAt(i, matrix)
      point.setFromMatrixPosition(matrix).applyMatrix4(mesh.matrixWorld)
      const { position, forward } = sampleTrack(distance - CAR_OFFSETS[index] + x)
      point.sub(position)
      assert.ok(Math.abs(point.y - radius) < 1e-5)
      const error = Math.abs(forward.x * point.z - forward.z * point.x - 1.03 * side)
      if (radius < 0.6) maxTruckError = Math.max(maxTruckError, error)
      // Allow for the chord error of the 2.87 m rail sections (under 9 mm).
      minimum = Math.min(minimum, Math.min(0.17, width / 2 + 0.085 - error - 0.009))
    }
  }
  t.diagnostic(`Truck offset ${(maxTruckError * 1000).toFixed(1)} mm; minimum tread overlap ${(minimum * 1000).toFixed(1)} mm; link angle ${(Math.acos(minCosine) * 180 / Math.PI).toFixed(1)} degrees`)
  assert.ok(minCosine > Math.cos(Math.PI / 8))
  assert.ok(maxTruckError < 0.004)
  assert.ok(minimum > 0.10)
})

test('truck and drawbar transforms survive reverse seeks, bends and the lap boundary', () => {
  const { root, pose } = rollingStock()
  function snapshot(time) {
    pose(time)
    const transforms = []
    root.traverse(mesh => {
      if (!mesh.isInstancedMesh) return
      transforms.push(...mesh.instanceMatrix.array)
    })
    return transforms
  }
  const start = snapshot(0), approach = snapshot(13.5)
  assert.notDeepEqual(start, approach)
  snapshot(180)
  assert.deepEqual(snapshot(13.5), approach)
  assert.deepEqual(snapshot(PERIOD), start)
  const previous = snapshot(PERIOD - 0.0001)
  assert.ok(previous.every((v, i) => Math.abs(v - start[i]) < 0.002))
})
