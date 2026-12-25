import assert from 'node:assert/strict'
import test from 'node:test'
import { Frustum, Matrix4, PerspectiveCamera, Scene, Vector3 } from 'three'
import { heightAt, createEnvironment } from './index.ts'
import { tour } from '../director/tour.ts'

test('repeated height samples, level town, open water and clear approach', () => {
  const landmarks = [[0, 0], [0, 28], [-190, -125], [190, 115], [0, 280], [-150, 244], [-410, -600]]
  const sample = () => landmarks.map(([x, z]) => heightAt(x, z, 1225))
  const first = sample()
  assert.deepEqual(first, sample())
  assert.deepEqual(first.slice(0, 5), [0, 0, 0, 0, -8])
  assert.ok(first[5] > 0 && first[6] > 120)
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
  assert.ok(skyline(-.39)>skyline(0)+.065)
  assert.ok(skyline(.25)>skyline(0)+.035)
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
    const samples = []
    for (const stand of objects.filter(o => o.isInstancedMesh)) {
      trees += stand.count
      for (let i = 0; i < stand.count; i++) {
        stand.getMatrixAt(i, matrix)
        if (!i) samples.push(matrix.toArray())
        p.setFromMatrixPosition(matrix)
        assert.ok(Math.abs(p.z-280-.24*p.x) >= 6)
        if (frustum.containsPoint(p)) treesInFrame++
        if (stand.name === 'Framing firs') {
          const tip = new Vector3(0, 1, 0).applyMatrix4(matrix).project(camera)
          if (p.x < 0) {
            assert.ok(tip.x < -.69 && tip.x > -1.1, `Opening left frame: ${tip.x}`)
            assert.ok(tip.y < 1 && tip.y > -.66)
          } else assert.ok(tip.x>.82 && tip.y<-.7, `Opening lower right: ${tip.toArray()}`)
        }
      }
    }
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
