import assert from 'node:assert/strict'
import test from 'node:test'
import { Frustum, Matrix4, PerspectiveCamera, Scene, Vector3 } from 'three'
import { heightAt, createEnvironment, railDistance } from './index.ts'
import { routeLength, sampleTrack } from '../railway/route.ts'
import { inletDistance } from '../coast.ts'
import { docks, elevation, landing, waterside } from '../valley/harbor.ts'
import { fishRow } from '../valley/walk.ts'
import { canal } from '../coast.ts'
import { tour } from '../director/tour.ts'

test('repeated height samples, level town, open water and clear approach', () => {
  const landmarks = [[0, 0], [0, 28], [-190, -125], [190, 115], [0, 280], [-150, 244], [-410, -600]]
  const sample = () => landmarks.map(([x, z]) => heightAt(x, z, 1225))
  const first = sample()
  assert.deepEqual(first, sample())
  assert.deepEqual(first.slice(0, 5), [0, 0, 0, 0, -8])
  assert.ok(first[5] > 0 && first[6] > 40)
  assert.ok(first[6] !== heightAt(-410, -600, 67))
  for (let x = -510; x <= 555; x += 5) {
    for (let z = 165; z <= 340; z += 5) {
      const y = heightAt(x, z)
      if (z>288 && x>=-132 && x<=122) continue // the near camera ridge
      if (x >= -65 && x <= 125) assert.equal(y, -8)
      assert.ok(y < (x < 0 ? 14 : 12))
    }
  }
})

test('opening saddle leaves sky above the tree and room for rail traffic below the ridge', () => {
  function skyline(xSlope) {
    let pitch = -Infinity
    for (let d=650; d<2000; d+=4) {
      pitch = Math.max(pitch,(heightAt(xSlope*d,410-d)-66)/d)
    }
    return pitch
  }
  assert.ok(skyline(0)<.05)
  assert.ok(skyline(-.6)>skyline(0)+.015)
  assert.ok(skyline(.5)>skyline(0)+.015)
  assert.ok(Math.abs(heightAt(-38,337)-22)<1)
  for (let x=-160; x<160; x+=2) {
    assert.ok(heightAt(x,280+.24*x)<14)
  }
})

test('quality thins the same forest; a reload never duplicates snow', () => {
  const camera = new PerspectiveCamera(36, 16/9, .12, 3200)
  tour(camera, 0)
  camera.updateMatrixWorld()
  const frustum = new Frustum().setFromProjectionMatrix(
    new Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse))
  const ctx = { camera, scene: new Scene(), seed: 1225, clock: { time: 0 } }
  function load(quality) {
    const part = createEnvironment(ctx, quality)
    const objects = ctx.scene.children[0].children
    const emitters = objects.filter(o => o.isPoints)
    assert.equal(emitters.length, 1)
    const flakes = emitters[0].geometry.getAttribute('position')
    const p = new Vector3(), matrix = new Matrix4()
    let trees = 0, treesInFrame = 0, snowInFrame = 0
    const samples = [], framing = []
    for (const stand of objects.filter(o => o.isInstancedMesh)) {
      trees += stand.count
      for (let i = 0; i < stand.count; i++) {
        stand.getMatrixAt(i, matrix)
        if (!i) samples.push(matrix.toArray())
        p.setFromMatrixPosition(matrix)
        assert.ok(Math.abs(p.z-280-.24*p.x) >= 6)
        if (frustum.containsPoint(p)) treesInFrame++
        if (/^(Framing|Viaduct) firs$/.test(stand.name)) {
          const tip = new Vector3(0, 1, 0).applyMatrix4(matrix).project(camera)
          framing.push({ tip, foot: p.clone() })
        }
      }
    }
    // The near spruce runs out of the top left; its neighbour ends below the peaks.
    const [near, second] = framing
    assert.ok(near.tip.x < -.85 && near.tip.x > -1.5 && near.tip.y > 1, `Near spruce: ${near.tip.toArray()}`)
    assert.ok(second.tip.x < -.62 && second.tip.x > -.85 && second.tip.y < .8, `Second spruce: ${second.tip.toArray()}`)
    assert.ok(framing.every(({ foot }) => foot.y >= heightAt(foot.x, foot.z) - .5 || foot.x > 90))
    // Match the shader's wrapping volume at t=0. These are candidates before depth testing.
    for (let i = 0; i < flakes.count; i++) {
      p.fromBufferAttribute(flakes, i)
      p.x += .54 * Math.sin(p.y)
      p.z += .36 * Math.cos(p.y)
      p.sub(camera.position)
      for (const key of ['x', 'y', 'z']) p[key] = ((p[key]+120)%240+240)%240-120
      if (p.length() < 105 && p.length() > 1 && frustum.containsPoint(p.add(camera.position))) snowInFrame++
    }
    part.update(22, 0)
    assert.equal(emitters[0].material.uniforms.time.value, 22)
    part.dispose()
    assert.equal(ctx.scene.children.length, 0)
    console.log({ quality, trees, treesInFrame, snow: flakes.count, snowInFrame })
    return { samples, trees, treesInFrame, snow: flakes.count, snowInFrame }
  }
  const high = load('high'), low = load('low')
  assert.ok(high.trees >= 5000 && high.snow >= 100000)
  assert.ok(high.treesInFrame > low.treesInFrame && high.snowInFrame > low.snowInFrame)
  assert.deepEqual(low.samples, high.samples)
  assert.deepEqual(load('high'), high)
})

test('the ridge camera clears the near spruces and cornice in both directions', () => {
  const camera = new PerspectiveCamera(36, 16/9), scene = new Scene(), matrix = new Matrix4()
  const part = createEnvironment({ camera, scene, seed: 1225, clock: { time: 0 } }, 'low')
  const trees = []
  for (const stand of scene.children[0].children.filter(o => /^(Framing|Viaduct) firs$/.test(o.name))) for (let i = 0; i < stand.count; i++) {
    stand.getMatrixAt(i, matrix)
    const e = matrix.elements
    trees.push({ x: e[12], y: e[13], z: e[14], h: e[5], width: Math.hypot(e[0], e[2]) })
  }
  part.dispose()
  assert.equal(trees.length, 4)
  for (let t = 66; t < 111; t += .1) {
    tour(camera, t % 90)
    const { x, y, z } = camera.position
    assert.ok(y > heightAt(x, z) + 1.2, `Buried at ${t.toFixed(1)}`)
    for (const tree of trees) {
      const u = Math.max(0, (y - tree.y) / tree.h)
      if (u > 1.02) continue
      const reach = tree.width * .24 * Math.max(0, 1.05 - u)
      assert.ok(Math.hypot(x - tree.x, z - tree.z) > reach + 3, `Branches at ${t.toFixed(1)}`)
    }
  }
})

test('the opening shows a jagged skyline under a clear strip of sky', () => {
  const camera = new PerspectiveCamera(36, 16/9)
  tour(camera, 0)
  camera.updateMatrixWorld()
  const tops = []
  for (let i = 0; i < 64; i++) {
    const ray = new Vector3((i + .5) / 32 - 1, .9, .5).unproject(camera).sub(camera.position)
    const flat = Math.hypot(ray.x, ray.z)
    let top = 1
    for (let d = 300; d < 2300; d += 8) {
      const x = camera.position.x + ray.x / flat * d, z = camera.position.z + ray.z / flat * d
      top = Math.min(top, (1 - new Vector3(x, heightAt(x, z), z).project(camera).y) / 2)
    }
    tops.push(Math.max(0, top))
  }
  const sky = tops.reduce((a, b) => a + b) / tops.length
  assert.ok(sky > .06 && sky < .09, `Sky: ${sky}`)
  assert.ok(Math.max(...tops) - Math.min(...tops) > .05)
})

test('the north-east cove cuts a short beach and leaves the old town level', () => {
  let water = 0, level = 0
  for (let x = -188; x <= 188; x += 2) for (let z = -123; z <= 113; z += 2) {
    const d = inletDistance(x, z), y = heightAt(x, z)
    if (d <= 0) { assert.equal(Math.abs(y), 0, `Dip at ${x}, ${z}`); level++ }
    else if (d >= 6) { assert.equal(y, -8); water++ }
    else assert.ok(y <= 0 && y >= -8)
  }
  assert.ok(water > 1000 && level > 10000)
  // Walk into the cove. The bank must never rise again.
  let last = 0
  for (let x = 60; x < 185; x += .5) {
    const y = heightAt(x, -90)
    assert.ok(y <= last && last - y < 1.6, `Step at ${x}`)
    last = y
  }
})

test('the town mesh follows the cove without a seam or excess detail', () => {
  const scene = new Scene()
  const part = createEnvironment({ scene, seed: 1225, clock: { time: 0 } }, 'low')
  const land = scene.children[0].children[2].geometry
  const p = land.getAttribute('position'), index = land.index
  // Compare the drawn faces with the surface used by the street planners.
  let area = 0, faces = 0, error = 0, total = 0
  for (let i = 0; i < index.count; i += 3) {
    const [a, b, c] = [0, 1, 2].map(k => new Vector3().fromBufferAttribute(p, index.getX(i + k)))
    const mid = a.clone().add(b).add(c).divideScalar(3)
    if (mid.x < 60 || mid.x > 188 || mid.z < -123 || mid.z > 20) continue
    // Loose rocks along the tideline share this draw but stand off the surface.
    if ([a, b, c].some(v => Math.abs(Math.max(v.y, -8) - heightAt(v.x, v.z)) > .01)) continue
    faces++
    const miss = Math.abs(Math.max(mid.y, -8) - heightAt(mid.x, mid.z))
    error = Math.max(error, miss)
    total += miss
    if (Math.max(a.y, b.y, c.y) === 0 && Math.min(a.y, b.y, c.y) === 0)
      area += Math.abs((b.x-a.x)*(c.z-a.z) - (c.x-a.x)*(b.z-a.z)) / 2
  }
  let expected = 0
  for (let x = 60.5; x < 188; x++) for (let z = -122.5; z < 20; z++) if (inletDistance(x, z) <= 0) expected++
  part.dispose()
  assert.ok(area > expected * .85 && area < expected * 1.03, `Level ground ${area} of ${expected}`)
  assert.ok(faces < 9000, `Cove faces: ${faces}`)
  // The bank drops 12 m in 6 m, so single faces on its tight bends cut corners.
  assert.ok(error < 2.5 && total / faces < .12, `Surface error: ${error}, mean ${total / faces}`)
})

test('water drift closes on the flight and on the full train lap', () => {
  const scene = new Scene()
  const part = createEnvironment({ scene, seed: 1225, clock: { time: 0 } }, 'low')
  const water = scene.children[0].children.find(o => o.material.uniforms?.inlet)
  const shader = water.material.fragmentShader
  // The only uses of the clock are angles with a whole number of turns.
  const rates = [...shader.matchAll(/time\s*\*\s*([\d.]+)/g)].map(m => Number(m[1]))
  assert.equal([...shader.matchAll(/\btime\b/g)].length, rates.length + 1)
  assert.ok(rates.length >= 2)
  for (const rate of rates) assert.ok(Math.abs(rate*360/(2*Math.PI) - Math.round(rate*360/(2*Math.PI))) < 1e-6)
  const swell = rates.find(rate => rate > .1)
  assert.ok(Math.abs(swell*90/(2*Math.PI) - 2) < 1e-6)

  // Ice hugs the built terraces: they are shore in the lookup, not open water.
  const { data, width } = water.material.uniforms.inlet.value.image
  const range = (x, z) => data[4*(Math.floor((z+180)/2)*width + Math.floor((x+216)/2))]
  for (const [x, z] of waterside) if (elevation(x, z) > -7.9) assert.equal(range(x, z), 0, `Terrace ${x}, ${z}`)
  assert.ok(range(57, 190) > 30)
  part.dispose()
})

test('water highlights stand under the piers, sheds and canal bridge that were built', () => {
  const scene = new Scene()
  const part = createEnvironment({ scene, seed: 1225, clock: { time: 0 } }, 'low')
  const lights = scene.children[0].children.find(o => o.material.uniforms?.sources).material.uniforms.sources.value
  const nearest = (x, z) => Math.min(...lights.map(l => Math.hypot(l.x - x, l.z - z)))
  for (const { x, length } of docks) assert.ok(nearest(x, landing(x) + 13.1 + length) < .1, `Pier ${x}`)
  for (const [x, z, s] of waterside) assert.ok(nearest(x, z) < 5.5 * s, `Cabin ${x}`)
  for (const [x, z, , s] of fishRow) assert.ok(nearest(x, z) < 5.5 * s, `Fish shed ${x}`)
  const { west, east } = canal(85)
  assert.equal(lights.filter(l => l.z < 90 && l.x > west && l.x < east).length, 4)
  for (const light of lights) assert.ok(light.y > 0 && light.y < 13)
  part.dispose()
})

test('no tree or branch reaches the surveyed track at either quality', () => {
  // The lookup agrees with a direct search along the rails.
  for (const [x, z] of [[0, 280], [103, 314], [120, 300], [230, 330], [-150, 250]]) {
    let direct = 26
    for (let s = 0; s < routeLength; s += .5) {
      const p = sampleTrack(s).position
      direct = Math.min(direct, Math.hypot(x - p.x, z - p.z))
    }
    assert.ok(Math.abs(railDistance(x, z) - direct) < .6, `${x}, ${z}`)
  }
  for (const quality of ['high', 'low']) {
    const scene = new Scene(), matrix = new Matrix4()
    const part = createEnvironment({ scene, seed: 1225, clock: { time: 0 } }, quality)
    for (const stand of scene.children[0].children.filter(o => o.isInstancedMesh)) for (let i = 0; i < stand.count; i++) {
      stand.getMatrixAt(i, matrix)
      const e = matrix.elements, reach = .24 * Math.hypot(e[0], e[2])
      const gap = railDistance(e[12], e[14])
      assert.ok(gap >= 6 && gap > reach + 2, `${quality} ${stand.name} ${e[12].toFixed(1)}, ${e[14].toFixed(1)}: ${gap.toFixed(1)}`)
    }
    part.dispose()
  }
})

test('foreground firs and drifts stay clear of the flight camera through the loop', () => {
  const scene = new Scene()
  createEnvironment({ scene, seed: 1225, clock: { time: 0 } }, 'low')
  const near = [], matrix = new Matrix4()
  for (const mesh of scene.children[0].children) {
    if (!/^(Framing|Broken|Windward) firs$|^Foreground crowns$/.test(mesh.name)) continue
    const position = mesh.geometry.getAttribute('position')
    for (let i=0; i<mesh.count; i++) {
      mesh.getMatrixAt(i,matrix)
      for (let k=0; k<position.count; k++) near.push(new Vector3().fromBufferAttribute(position,k).applyMatrix4(matrix))
    }
  }
  assert.ok(near.length>0)
  const camera = new PerspectiveCamera(36,16/9,.12,3200)
  for (let t=80; t<=96; t+=.25) {
    tour(camera,t%90)
    const { x, y, z } = camera.position
    assert.ok(near.every(p => p.distanceToSquared(camera.position)>36), `fir within 6 m at ${t%90}`)
    assert.ok(heightAt(x,z)<y-6, `ground within 6 m at ${t%90}`)
  }
})

test('foreground drifts taper into the overlook without a sheer edge', () => {
  for (let x=15; x<115; x+=.5) for (let z=330; z<415; z+=.5) {
    const y = heightAt(x,z), step = Math.max(Math.abs(heightAt(x+.5,z)-y),Math.abs(heightAt(x,z+.5)-y))
    assert.ok(step<9, `${step.toFixed(1)} m step at ${x},${z}`)
  }
})
