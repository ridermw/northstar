import assert from 'node:assert/strict'
import test from 'node:test'
import { Group, Matrix4, Texture, Vector3 } from 'three'
import { buildRailway, inspectionLamps } from './viaduct.ts'
import { BRIDGE_HALF, RAIL_Y, bridgeCross, bridgeStation, sampleTrack } from './route.ts'

test('the vaults stay cool outside the four inspection lights', () => {
  const root = new Group()
  buildRailway(root, 1225)
  const vaults = root.getObjectByName('Viaduct vaults')
  const { color, position } = vaults.geometry.attributes
  const lamps = []
  root.traverse(mesh => {
    if (!mesh.isInstancedMesh || !mesh.material.isMeshBasicMaterial) return
    const m = new Matrix4()
    for (let i = 0; i < mesh.count; i++) {
      mesh.getMatrixAt(i, m)
      lamps.push(new Vector3().setFromMatrixPosition(m))
    }
  })
  assert.equal(lamps.length, 4)
  assert.equal(inspectionLamps.length, lamps.length)
  for (const source of inspectionLamps) {
    const p = new Vector3(source.x, source.y, source.z)
    assert.ok(lamps.some(lamp => lamp.distanceTo(p) < 0.00005))
    assert.ok(Math.abs(bridgeStation(p.x, p.z) - source.station) < 0.00001)
    assert.ok(Math.abs(bridgeCross(p.x, p.z) - source.cross) < 0.00001)
  }
  const point = new Vector3()
  const lit = new Set()
  let warm = 0
  for (let i = 0; i < color.count; i++) {
    if (color.getX(i) <= color.getZ(i)) continue
    warm++
    point.fromBufferAttribute(position, i)
    const lamp = lamps.find(l => point.distanceTo(l) < 8)
    assert.ok(lamp, `Ungrounded warm patch at ${point.toArray()}`)
    lit.add(lamp)
  }
  assert.equal(lit.size, 4)
  assert.ok(warm < color.count * 0.1)
  for (const mesh of [vaults, root.getObjectByName('Viaduct facing')]) {
    const { position, uv, normal } = mesh.geometry.attributes
    assert.equal(uv.count, position.count)
    assert.ok(uv.array.every(Number.isFinite))
    for (let i = 0; i < normal.count; i++) {
      assert.ok(Math.hypot(normal.getX(i), normal.getY(i), normal.getZ(i)) > 0.99)
    }
  }
})

test('snow bounce stays local to the lit piers, with cool gaps and bounded granite highlights', () => {
  const root = new Group()
  buildRailway(root, 1225)
  const point = new Vector3()
  for (const name of ['Viaduct facing', 'Viaduct vaults']) {
    const { position, color } = root.getObjectByName(name).geometry.attributes
    const vault = name === 'Viaduct vaults'
    const lit = new Set()
    let cool = 0, warm = 0
    for (let i = 0; i < color.count; i++) {
      const red = color.getX(i), blue = color.getZ(i)
      assert.ok(red < 62, `hot masonry at vertex ${i}`)
      if (blue > red) cool++
      if (red < 3 || red < 1.7 * blue) continue
      warm++
      point.fromBufferAttribute(position, i)
      const source = inspectionLamps.find(lamp => point.distanceTo(lamp) < (vault ? 8 : 18))
      assert.ok(source, `stray bounce on ${name} at ${point.toArray()}`)
      if (vault ? point.y > source.y : point.y < 15) lit.add(source.bay)
    }
    assert.equal(lit.size, 4, `missing ${vault ? 'underside' : 'pier'} light`)
    assert.ok(cool > color.count * (vault ? 0.9 : 0.7))
    assert.ok(warm < color.count * (vault ? 0.1 : 0.06))
  }
})

test('scans are borrowed in place, with identical bridge geometry in reduced mode', () => {
  const walls = { color: new Texture(), normal: new Texture(), arm: new Texture() }
  const lining = { color: new Texture(), normal: new Texture(), arm: new Texture() }
  const high = new Group(), low = new Group()
  buildRailway(high, 1225, { walls, lining })
  buildRailway(low, 1225)
  for (const [name, scans] of [['Viaduct facing', walls], ['Viaduct vaults', lining]]) {
    const { material, geometry } = high.getObjectByName(name)
    assert.equal(material.map, scans.color)
    assert.equal(material.normalMap, scans.normal)
    assert.equal(material.roughnessMap, scans.arm)
    assert.equal(material.aoMap, scans.arm)
    assert.ok(material.userData.sharedMaps)
    const fallback = low.getObjectByName(name)
    assert.ok(fallback.material.map.isDataTexture)
    assert.deepEqual(geometry.attributes.position.array, fallback.geometry.attributes.position.array)
  }
})

test('the frozen snow lip runs bank to bank outside the train envelope', () => {
  const root = new Group()
  buildRailway(root, 1225)
  const mantle = root.getObjectByName('Viaduct snow and icicles')
  const { position } = mantle.geometry.attributes
  assert.ok(mantle.geometry.index.array.every(i => i < position.count))
  let lowTips = 0
  const banks = [[Infinity, -Infinity], [Infinity, -Infinity]]
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i), z = position.getZ(i)
    const cross = bridgeCross(x, z), station = bridgeStation(x, z)
    assert.ok(Math.abs(cross) > 2.18 && Math.abs(cross) < 3.75)
    const bank = banks[cross < 0 ? 0 : 1]
    bank[0] = Math.min(bank[0], station)
    bank[1] = Math.max(bank[1], station)
    // Arch caps sit below 27.5 m. Only hanging ice reaches into this band.
    if (position.getY(i) > 27.5 && position.getY(i) < RAIL_Y - 1.5) lowTips++
  }
  assert.ok(lowTips > 5)
  mantle.geometry.computeBoundingBox()
  for (const [start, end] of banks) {
    assert.ok(Math.abs(start + BRIDGE_HALF) < 0.001)
    assert.ok(Math.abs(end - BRIDGE_HALF) < 0.001)
  }
  assert.ok(mantle.geometry.boundingBox.max.y > RAIL_Y)
})

test('both rail heads follow the deck survey through the eastern reversal', () => {
  const root = new Group(), m = new Matrix4(), p = new Vector3()
  buildRailway(root, 1225)
  const rails = [[], []]
  for (const mesh of root.children) {
    if (!mesh.isInstancedMesh || mesh.geometry.type !== 'BoxGeometry') continue
    for (let i = 0; i < mesh.count; i++) {
      mesh.getMatrixAt(i, m)
      const e = m.elements
      if (Math.abs(e[5] - 0.212) > 1e-6) continue
      p.setFromMatrixPosition(m)
      const d = bridgeStation(p.x, p.z), cross = bridgeCross(p.x, p.z)
      if (Math.abs(d) > BRIDGE_HALF || Math.abs(cross) > 5) continue
      assert.ok(Math.abs(Math.abs(cross) - 1.03) < 0.00005)
      assert.ok(Math.abs(p.y + e[5] / 2 - RAIL_Y) < 0.00001)
      const { forward } = sampleTrack(d)
      assert.ok(Math.abs(e[0] * forward.z - e[2] * forward.x) < 0.00001)
      rails[cross < 0 ? 0 : 1].push(d)
    }
  }
  for (const rail of rails) {
    rail.sort((a, b) => a - b)
    assert.ok(rail[0] < -BRIDGE_HALF + 2.87 && rail.at(-1) > BRIDGE_HALF - 2.87)
    for (let i = 1; i < rail.length; i++) {
      assert.ok(rail[i] - rail[i - 1] < 2.84, `rail gap at ${rail[i]}`)
    }
  }
})
