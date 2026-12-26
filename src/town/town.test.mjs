import assert from 'node:assert/strict'
import test from 'node:test'
import { Matrix4, Raycaster, Scene, ShaderLib, Texture, Vector3 } from 'three'
import { loadSurfaces } from '../materials.ts'
import { createTown } from './index.ts'
import { TownKit } from './batches.ts'
import { northLanterns, northShore, northTerraces } from './district.ts'
import { createEmbankment } from '../embankment.ts'
import { railDistance } from '../environment/index.ts'
import { greatFir, spread } from './fir.ts'
import { inletDistance } from '../coast.ts'
import { annexLots, chapel, clearOfInlet, clearOfRoutes, hall, marketLots, overlaps, plazaRadius, streetLamps, townLots, treeRadius } from './layout.ts'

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
  assert.ok(children.length <= 24)
  assert.equal(children.filter(obj => obj.isPoints).length, 1)
  const lamps = children.find(obj => obj.isPoints).geometry.getAttribute('position')
  for (let i = 0; i < lamps.count; i++) {
    const radius = Math.hypot(lamps.getX(i), lamps.getZ(i))
    assert.ok(radius <= treeRadius || radius >= plazaRadius)
  }
  const triangles = children.reduce((n, obj) => obj.isInstancedMesh
    ? n + obj.count * (obj.geometry.index?.count ?? obj.geometry.getAttribute('position').count) / 3 : n, 0)
  assert.ok(triangles < 335000, `town geometry: ${triangles} triangles`)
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

function firScene(seed) {
  const scene = new Scene(), kit = new TownKit()
  greatFir(kit, seed)
  const part = kit.finish(scene, { domElement: { height: 1080 } })
  return { part, children: scene.children[0].children }
}

function vertices(mesh, index) {
  const matrix = new Matrix4(), out = []
  mesh.getMatrixAt(index, matrix)
  const p = mesh.geometry.getAttribute('position')
  for (let i = 0; i < p.count; i++) out.push(new Vector3().fromBufferAttribute(p, i).applyMatrix4(matrix))
  return out
}

test('fir boughs reach the snow all round and taper to the leader', () => {
  const { part, children } = firScene(1225)
  const needles = children.filter(o => o.isInstancedMesh && o.material.alphaTest === 0.36)
  assert.equal(needles.length, 3)
  const skirt = new Set()
  for (const mesh of needles) for (let i = 0; i < mesh.count; i++) for (const v of vertices(mesh, i)) {
    const r = Math.hypot(v.x, v.z)
    assert.ok(r <= treeRadius, `needle at radius ${r}`)
    if (v.y < 0.6 && r > 13) skirt.add(Math.floor((Math.atan2(v.x, v.z) + Math.PI) / (Math.PI / 12)) % 24)
  }
  assert.equal(skirt.size, 24)
  for (let y = 1; y < 79; y++) assert.ok(spread(y) < spread(y - 1) + 0.03)
  part.dispose()
})

test('presents rest on the snow and pin lights leave dark gaps', () => {
  for (const seed of [0, 1225]) {
    const { part, children } = firScene(seed)
    const boxes = children.find(o => o.isInstancedMesh && o.geometry.type === 'BoxGeometry')
    let grounded = 0
    for (let i = 0; i < boxes.count; i++) {
      const v = vertices(boxes, i)
      const bottom = Math.min(...v.map(p => p.y)), top = Math.max(...v.map(p => p.y))
      const width = v[0].distanceTo(v[5])
      if (width < 0.5 || top > 1.6) continue
      if (Math.abs(bottom) < 0.02) grounded++
      assert.ok(v.every(p => Math.hypot(p.x, p.z) < treeRadius))
    }
    assert.ok(grounded >= 30, `${grounded} grounded faces`)
    const lamps = children.find(o => o.isPoints).geometry
    const at = lamps.getAttribute('position'), size = lamps.getAttribute('lamp')
    const cells = new Set()
    for (let i = 0; i < at.count; i++) {
      if (at.getY(i) > 79) continue
      assert.ok(at.getY(i) > 0 && size.getX(i) < 3)
      if (at.getY(i) < 60) cells.add(`${Math.floor(at.getY(i) / 2)}:${Math.floor((Math.atan2(at.getX(i), at.getZ(i)) + Math.PI) / (Math.PI / 24))}`)
    }
    const coverage = cells.size / (30 * 48)
    assert.ok(coverage > 0.35 && coverage < 0.92, `lit cells ${coverage}`)
    part.dispose()
  }
})

test('many town roofs have an off-centre ridge while every slope still meets its walls', () => {
  const scene = new Scene()
  const town = createTown({ scene, seed: 1225, renderer: { domElement: { height: 1080 } } })
  const gables = scene.children[0].children.find(o => o.isInstancedMesh && !o.geometry.index
    && o.geometry.getAttribute('position').count === 6)
  const a = new Matrix4(), b = new Matrix4(), size = new Vector3(), other = new Vector3()
  const ridge = new Vector3(), opposite = new Vector3()
  let uneven = 0
  assert.equal(gables.count % 2, 0)
  for (let i = 0; i < gables.count; i += 2) {
    gables.getMatrixAt(i, a)
    gables.getMatrixAt(i + 1, b)
    size.setFromMatrixScale(a)
    other.setFromMatrixScale(b)
    // Both halves share the ridge line and height, whatever their widths.
    assert.ok(ridge.setFromMatrixPosition(a).distanceTo(opposite.setFromMatrixPosition(b)) < 1e-4)
    assert.ok(Math.abs(size.y - other.y) < 1e-4 && Math.min(size.x, other.x) > 0.5)
    if (Math.max(size.x, other.x) / Math.min(size.x, other.x) > 1.15) uneven++
  }
  assert.ok(uneven > 120, `${uneven} asymmetrical roofs of ${gables.count / 2}`)
  town.dispose()
})

test('full detail borrows the shared maps without extra draws and never disposes them', async () => {
  const context = scene => ({ scene, seed: 1225, renderer: { domElement: { height: 1080 } } })
  const plain = new Scene()
  const low = createTown(context(plain))
  const count = plain.children[0].children.length
  low.dispose()
  const loaded = []
  let freed = 0
  const bank = loadSurfaces(false, { loadAsync: async () => {
    const map = new Texture()
    map.addEventListener('dispose', () => freed++)
    loaded.push(map)
    return map
  } })
  await bank.ready
  try {
    const scene = new Scene(), town = createTown(context(scene))
    const { children } = scene.children[0]
    assert.equal(children.length, count)
    const materials = new Set(children.map(o => o.material).filter(m => m.isMeshStandardMaterial))
    assert.equal(materials.size, 4)
    for (const material of materials) {
      const { vertexShader, fragmentShader } = ShaderLib.physical
      const shader = { uniforms: {}, vertexShader, fragmentShader }
      material.onBeforeCompile(shader, {})
      const maps = Object.values(shader.uniforms).map(u => u.value)
      assert.equal(maps.length, 5)
      assert.ok(maps.every(map => loaded.includes(map)))
      // Each hook must survive in the current Three.js shader source.
      assert.match(shader.vertexShader, /finish = vec3/)
      assert.match(shader.fragmentShader, /textureGrad\(grainColor/)
      assert.match(shader.fragmentShader, /normal = relief\(/)
    }
    town.dispose()
    assert.equal(freed, 0)
  } finally {
    bank.dispose()
  }
})

test('every parcel has a contact shadow on the snow inside the reserve', () => {
  const kit = new TownKit(), contacts = greatFir(kit, 1225)
  assert.ok(contacts.length >= 30)
  for (const { x, z, w, d } of contacts) assert.ok(Math.hypot(x, z) + Math.hypot(w, d) / 2 < treeRadius)
})

test('the north-east cove stays open while the streets around it remain', () => {
  assert.ok(!clearOfInlet({ x: 150, z: -40, halfX: 5, halfZ: 5 }))
  for (const seed of [0, 1, 1225, 65535]) {
    const houses = townLots(seed)
    const buildings = [hall, chapel, ...houses, ...marketLots(houses), ...annexLots(houses, seed)]
    assert.ok(houses.length >= 135, `${houses.length} houses`)
    // A finer walk than the filter catches a lip curving between its samples.
    for (const { x, z, halfX, halfZ } of buildings) {
      for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) {
        assert.ok(inletDistance(x + halfX * i / 4, z + halfZ * j / 4) < -1.5, `building over the lip at ${x}, ${z}`)
      }
    }
    assert.ok(houses.some(h => h.z < -60 && h.x > 30 && h.x < 76))
    // Later buildings check the water themselves, even beside a flooded host.
    const wet = { ...houses[0], x: 150, z: -40 }
    assert.ok([...marketLots([wet]), ...annexLots([...houses, wet], seed)].every(clearOfInlet))
  }
})

test('street lamps stand on open snow, spaced along the lanes', () => {
  for (const seed of [0, 1, 1225, 65535]) {
    const houses = townLots(seed), lamps = streetLamps(houses, seed)
    const buildings = [hall, chapel, ...houses, ...marketLots(houses), ...annexLots(houses, seed)]
    assert.ok(lamps.length >= 50, `${lamps.length} lamps`)
    for (const [i, { x, z }] of lamps.entries()) {
      const post = { x, z, halfX: 0.3, halfZ: 0.3 }
      assert.ok(Math.hypot(x, z) > plazaRadius && Math.min(Math.abs(x), Math.abs(z)) > 5)
      assert.ok(clearOfInlet(post) && z < 108)
      assert.ok(!buildings.some(lot => overlaps(lot, post)))
      assert.ok(!lamps.slice(i + 1).some(other => Math.hypot(other.x - x, other.z - z) < 10))
    }
  }
})

test('a fifth to a third of the town windows are unlit, without emptying the square', () => {
  const scene = new Scene()
  const town = createTown({ scene, seed: 1225, renderer: { domElement: { height: 1080 } } })
  const panes = scene.children[0].children.find(o => o.isInstancedMesh && o.geometry.type === 'PlaneGeometry'
    && o.material.map && !o.material.transparent && !o.material.alphaTest)
  const matrix = new Matrix4(), at = new Vector3(), color = panes.instanceColor.array
  const square = [], back = [], all = []
  for (let i = 0; i < panes.count; i++) {
    panes.getMatrixAt(i, matrix)
    at.setFromMatrixPosition(matrix)
    const unlit = Number(color[i * 3] < color[i * 3 + 2])
    all.push(unlit)
    if (Math.hypot(at.x, at.z) < 75) square.push(unlit)
    else if (Math.abs(at.x) > 75) back.push(unlit)
  }
  const share = list => list.reduce((sum, n) => sum + n, 0) / list.length
  assert.ok(share(all) > 0.2 && share(all) < 0.34, `${share(all)} unlit`)
  assert.ok(share(square) < share(back) - 0.1, `${share(square)} square, ${share(back)} back`)
  town.dispose()
})

test('hearth light warms opaque town surfaces without scene lights or extra draws', () => {
  const scene = new Scene()
  const town = createTown({ scene, seed: 1225, renderer: { domElement: { height: 1080 } } })
  const { children } = scene.children[0]
  assert.ok(!children.some(o => o.isLight))
  const warmed = new Set(children.map(o => o.material).filter(m => m.customProgramCacheKey().startsWith('town-hearth|')))
  assert.ok(warmed.size >= 4, `${warmed.size} warmed materials`)
  for (const material of warmed) {
    assert.equal(material.alphaTest, 0)
    const { vertexShader, fragmentShader } = ShaderLib.lambert
    const shader = { uniforms: {}, vertexShader, fragmentShader }
    material.onBeforeCompile(shader, {})
    assert.match(shader.vertexShader, /hearthAt = /)
    assert.match(shader.fragmentShader, /totalEmissiveRadiance \+= diffuseColor\.rgb \* hearth\(\)/)
  }
  town.dispose()
})

test('ordinary houses are built small and infill stands on its own ground', () => {
  for (const seed of [0, 1, 1225, 65535]) {
    const houses = townLots(seed), wings = annexLots(houses, seed)
    const mean = list => list.reduce((sum, h) => sum + h.scale, 0) / list.length
    assert.ok(houses.every(h => h.scale >= 0.74 && h.scale <= 0.93))
    assert.ok(mean(houses.filter(h => h.z > 0)) < mean(houses.filter(h => h.z < 0)) - 0.03)
    const infill = wings.filter(w => !w.hosts.length)
    assert.ok(infill.length >= 70, `${infill.length} cottages`)
    const others = [hall, chapel, ...houses, ...marketLots(houses), ...wings.filter(w => w.hosts.length)]
    for (const [i, lot] of infill.entries()) {
      assert.ok(clearOfInlet(lot) && clearOfRoutes(lot))
      assert.ok(![...others, ...infill.slice(i + 1)].some(other => overlaps(lot, other)))
    }
  }
})

test('the far terraces are seated on the drawn railway bank, clear of its pines and track', () => {
  const ray = new Raycaster(), down = new Vector3(0, -1, 0)
  for (const seed of [0, 1, 1225]) {
    const scene = new Scene(), trees = []
    const bank = createEmbankment({ scene, seed }, trees)
    const land = scene.children[0].children[0]
    const drawn = (x, z) => {
      ray.set(new Vector3(x, 200, z), down)
      return ray.intersectObject(land)[0].point.y
    }
    const { ground } = northShore(seed), lots = northTerraces(seed)
    assert.ok(lots.filter(l => l.upper).length >= 30 && lots.filter(l => !l.upper).length >= 60)
    for (const [i, lot] of lots.entries()) {
      const { x, z, halfX, halfZ } = lot
      assert.ok(x - halfX >= -185 && x + halfX <= 64 && z - halfZ >= -235 && z + halfZ <= -125)
      assert.ok(railDistance(x, z) - Math.hypot(halfX, halfZ) > 12)
      assert.ok(Math.abs(drawn(x, z) - ground(x, z)) < 0.02)
      // The basement reaches the ground at every corner.
      for (const a of [-0.9, 0.9]) for (const b of [-0.9, 0.9]) assert.ok(drawn(x + a * halfX, z + b * halfZ) > lot.foot)
      assert.ok(lot.floor > -6.5 && lot.floor < 29)
      assert.ok(!lots.slice(i + 1).some(other => overlaps(lot, other)))
      assert.ok(!trees.some(t => Math.abs(t.x - x) < halfX && Math.abs(t.z - z) < halfZ))
    }
    for (const { x, y, z } of northLanterns(seed, lots)) assert.ok(Math.abs(drawn(x, z) - y) < 0.02)
    bank.dispose()
  }
})
