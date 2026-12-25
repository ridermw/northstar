import assert from 'node:assert/strict'
import test from 'node:test'
import { Group, Matrix4, Texture, Vector3 } from 'three'
import { buildRailway } from './viaduct.ts'
import { BRIDGE_HALF, RAIL_Y } from './route.ts'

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
  for (let i = 0; i < position.count; i++) {
    assert.ok(Math.abs(position.getZ(i)) > 2.1)
    // Arch caps sit below 27.5 m. Only hanging ice reaches into this band.
    if (position.getY(i) > 27.5 && position.getY(i) < RAIL_Y - 1.5) lowTips++
  }
  assert.ok(lowTips > 5)
  mantle.geometry.computeBoundingBox()
  const { min, max } = mantle.geometry.boundingBox
  assert.ok(min.x <= -BRIDGE_HALF + 0.001 && max.x >= BRIDGE_HALF - 0.001)
  assert.ok(max.y > RAIL_Y)
})
