import assert from 'node:assert/strict'
import test from 'node:test'
import { Matrix4, Scene, Vector3 } from 'three'
import { createTown } from './index.ts'
import { annexLots, chapel, clearOfRoutes, hall, marketLots, overlaps, plazaRadius, townLots, treeRadius } from './layout.ts'

test('lots have room for overhangs and keep the plaza and approach lanes open', () => {
  assert.deepEqual(townLots(1225), townLots(1225))
  for (const seed of [0, 1, 1225, 65535]) {
    const houses = townLots(seed)
    const market = marketLots(houses)
    for (const { w, d, yaw, halfX, halfZ } of houses) {
      const c = Math.abs(Math.cos(yaw)), s = Math.abs(Math.sin(yaw))
      assert.ok((w / 2 + 1) * c + (d / 2 + 1.4) * s <= halfX + 1e-8)
      assert.ok((w / 2 + 1) * s + (d / 2 + 1.4) * c <= halfZ + 1e-8)
    }
    assert.ok(market.length >= 16)
    for (const stall of market) {
      // The awning faces the origin. The lamp ring is at r=52, the crowd ends at 49.5.
      assert.ok(Math.hypot(stall.x, stall.z) - 2.23 > 55)
    }
    const buildings = [hall, chapel, ...houses, ...market]
    assert.ok(buildings.length > 150)
    for (const [i, lot] of buildings.entries()) {
      assert.ok(Math.abs(lot.x) + lot.halfX <= 185)
      assert.ok(lot.z - lot.halfZ >= -118 && lot.z + lot.halfZ <= 108)
      assert.ok(clearOfRoutes(lot))
      assert.ok(!buildings.slice(i + 1).some(other => overlaps(lot, other)))
    }
  }
})

test('the waterfront mixes gable fronts and long eaves on both sides of the approach', () => {
  for (const sign of [-1, 1]) {
    const row = townLots(1225).filter(({ x, z }) => x * sign > 0 && z > 88)
    assert.ok(row.some(l => Math.abs(Math.sin(l.yaw)) > 0.95))
    assert.ok(row.some(l => Math.abs(Math.cos(l.yaw)) > 0.95))
  }
})

test('terrace wings attach only to their hosts, leaving approach lanes and the quay open', () => {
  for (const seed of [0, 1, 1225, 65535]) {
    const houses = townLots(seed)
    const wings = annexLots(houses, seed)
    const occupied = [hall, chapel, ...houses, ...marketLots(houses)]
    assert.ok(wings.filter(w => w.z > 50 && w.hosts.length === 2).length >= 30)
    for (const wing of wings) {
      assert.ok(clearOfRoutes(wing))
      assert.ok(wing.z + wing.halfZ <= 108 && wing.z - wing.halfZ >= -118)
      assert.ok(Math.abs(wing.x) + wing.halfX <= 185)
      for (const lot of occupied) assert.equal(overlaps(wing, lot), wing.hosts.includes(lot))
      occupied.push(wing)
    }
  }
})

test('rendered vertices respect the tree reserve, clear walkways and skyline', () => {
  const scene = new Scene()
  const town = createTown({ scene, seed: 1225, renderer: { domElement: { height: 1080 } } })
  town.update(30, 0)
  const { children } = scene.children[0]
  assert.ok(children.length < 20)
  assert.equal(children.filter(obj => obj.isPoints).length, 1)
  const lamps = children.find(obj => obj.isPoints).geometry.getAttribute('position')
  for (let i = 0; i < lamps.count; i++) {
    const radius = Math.hypot(lamps.getX(i), lamps.getZ(i))
    assert.ok(radius <= treeRadius || radius >= plazaRadius)
  }
  const triangles = children.reduce((n, obj) => obj.isInstancedMesh
    ? n + obj.count * (obj.geometry.index?.count ?? obj.geometry.getAttribute('position').count) / 3 : n, 0)
  assert.ok(triangles < 315000, `town geometry: ${triangles} triangles`)
  const matrix = new Matrix4(), v = new Vector3()
  let top = 0, clock = 0, spire = 0
  // Shadow and lamp decals can extend onto a street, unlike solid geometry.
  for (const mesh of children.filter(obj => obj.isInstancedMesh && obj.material.depthWrite)) {
    const positions = mesh.geometry.getAttribute('position')
    for (let i = 0; i < mesh.count; i++) {
      mesh.getMatrixAt(i, matrix)
      for (let j = 0; j < positions.count; j++) {
        v.fromBufferAttribute(positions, j).applyMatrix4(matrix)
        const radius = Math.hypot(v.x, v.z)
        if (radius <= treeRadius) {
          top = Math.max(top, v.y)
          continue
        }
        assert.ok(radius >= plazaRadius)
        if (v.y < 4) assert.ok(Math.abs(v.z) >= 5 && Math.abs(v.x) >= 5)
        if (Math.hypot(v.x + 72, v.z + 14) < 1) clock = Math.max(clock, v.y)
        if (Math.hypot(v.x - 95, v.z - 5) < 1) spire = Math.max(spire, v.y)
      }
    }
  }
  assert.ok(Math.abs(top - 83) < 0.1)
  assert.ok(Math.abs(clock - 40) < 1)
  assert.ok(Math.abs(spire - 40) < 1)
  town.dispose()
  assert.equal(scene.children.length, 0)
})
