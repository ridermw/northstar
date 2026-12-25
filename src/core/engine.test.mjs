import assert from 'node:assert/strict'
import test from 'node:test'
import { BoxGeometry, Color, DynamicDrawUsage, Group, InstancedMesh, Matrix4, MeshLambertMaterial, Vector3 } from 'three'
import { createClock, PERIOD } from './clock.ts'
import { createContext, resize, run } from './engine.ts'

function fixture(search = '') {
  const renderer = {
    renders: 0,
    setAnimationLoop(frame) { this.frame = frame },
    render() { this.renders++ },
    setPixelRatio(dpr) { this.dpr = dpr },
    setSize(width, height) { this.size = [width, height] },
  }
  return createContext(renderer, new URLSearchParams(search))
}

test('no modules: default camera, fallback scene and resize without extra frames', () => {
  const ctx = fixture()
  const { scene, renderer, camera, clock } = ctx
  assert.equal(ctx.seed, 1225)
  assert.equal(scene.fog, null)
  assert.deepEqual(camera.position.toArray(), [0, 58, 410])
  assert.deepEqual([camera.fov, camera.near, camera.far], [36, 0.12, 3200])
  const target = new Vector3(0, 12, 0).sub(camera.position).normalize()
  assert.ok(camera.getWorldDirection(new Vector3()).distanceTo(target) < 1e-10)
  const stop = run(ctx, {}, assert.fail)
  assert.equal(scene.children.length, 1)
  renderer.frame(90_000)
  assert.equal(clock.time, 0)
  resize(ctx, 0, 0, 1)
  assert.equal(camera.aspect, 1)
  resize(ctx, 800, 600, 1.5)
  assert.equal(camera.aspect, 4 / 3)
  assert.deepEqual(renderer.size, [800, 600])
  assert.equal(renderer.dpr, 1.5)
  assert.equal(renderer.renders, 1)
  stop()
  assert.equal(renderer.frame, null)
  assert.equal(scene.children.length, 0)
})

test('one module: stable poses across seeks, paused dt, resume, wrap and teardown', () => {
  const ctx = fixture('?t=65.25&paused=1')
  const { scene, renderer, clock } = ctx
  const object = new Group()
  scene.add(object)
  const frames = []
  const stop = run(ctx, {
    update(t, dt) {
      frames.push([t, dt])
      object.position.set(Math.cos(t), 2 * t, Math.sin(t))
    },
    dispose() { object.removeFromParent() },
  }, assert.fail)
  assert.equal(scene.children.length, 1)
  renderer.frame(5000)
  const pose = object.position.clone()
  renderer.frame(5016)
  clock.seek(120)
  renderer.frame(5032)
  assert.ok(!pose.equals(object.position))
  clock.seek(65.25)
  renderer.frame(5048)
  assert.ok(pose.equals(object.position))
  clock.seek(359.95)
  clock.paused = false
  renderer.frame(5098)
  renderer.frame(9999)
  assert.deepEqual(frames, [
    [65.25, 0], [65.25, 0.016], [120, 0.016], [65.25, 0.016], [0, 0.05], [0.1, 0.1],
  ])
  assert.equal(renderer.renders, frames.length - 1)
  stop()
  assert.equal(scene.children.length, 0)
  assert.equal(renderer.frame, null)
})

test('paused frames still tick but redraw only on seek, pose, lens or resize', () => {
  const ctx = fixture('paused=1')
  const { renderer, camera, clock } = ctx
  let updates = 0
  let train = false
  const stop = run(ctx, { update() {
    updates++
    camera.position.x = train ? 42 : 0
    camera.lookAt(0, 12, 0)
  } }, assert.fail)
  function check(expected) {
    renderer.frame(updates * 16)
    renderer.frame(updates * 16)
    assert.equal(renderer.renders, expected)
  }
  check(1)
  clock.seek(22)
  check(2)
  train = true
  check(3)
  camera.fov += 5
  camera.updateProjectionMatrix()
  check(4)
  resize(ctx, 800, 600, 1)
  check(5)
  resize(ctx, 800, 600, 1.5)
  check(6)
  clock.paused = false
  check(8)
  clock.paused = true
  check(8)
  assert.equal(updates, 16)
  stop()
})

test('seeks wrap negative times and reject non-finite input', () => {
  const clock = createClock(new URLSearchParams('t=oops'))
  assert.equal(clock.time, 0)
  clock.seek(-0.25)
  assert.equal(clock.time, 359.75)
  clock.seek(2 * PERIOD + 12)
  clock.seek(Infinity)
  assert.equal(clock.time, 12)
})

test('sustained slow playback advances, but pauses, seeks and isolated stalls reset the step limit', () => {
  const ctx = fixture('t=359.5')
  const { renderer, clock } = ctx
  const stop = run(ctx, {}, assert.fail)
  for (let i = 0; i <= 5; i++) renderer.frame(i * 200)
  assert.ok(Math.abs(clock.time - .3) < 1e-10)
  renderer.frame(2200)
  assert.ok(Math.abs(clock.time - .3 - 1 / 3) < 1e-10)
  clock.seek(60)
  renderer.frame(4200)
  assert.equal(clock.time, 60.1)
  clock.paused = true
  for (let i = 5; i <= 10; i++) renderer.frame(i * 1000)
  assert.equal(clock.time, 60.1)
  clock.paused = false
  renderer.frame(20_000)
  assert.equal(clock.time, 60.2)
  stop()
})

test('tab visibility rebases even when no callbacks arrive while hidden', () => {
  const ctx = fixture()
  const { renderer, clock } = ctx
  const page = new EventTarget()
  renderer.domElement = { ownerDocument: page }
  const setHidden = hidden => {
    page.hidden = hidden
    page.dispatchEvent(new Event('visibilitychange'))
  }
  const stop = run(ctx, {}, assert.fail)
  renderer.frame(0)
  renderer.frame(32)
  setHidden(true)
  renderer.frame(3500)
  assert.equal(renderer.renders, 2)
  setHidden(false)
  renderer.frame(30_000)
  assert.equal(clock.time, .032)
  setHidden(true)
  setHidden(false)
  renderer.frame(180_000)
  assert.equal(clock.time, .032)
  renderer.frame(180_016)
  assert.equal(clock.time, .048)
  stop()
})

function stand(ctx) {
  const trees = new InstancedMesh(new BoxGeometry(), new MeshLambertMaterial(), 1000)
  const group = new Group()
  group.position.x = 1000
  group.add(trees)
  ctx.scene.add(group)
  const matrix = new Matrix4(), color = new Color()
  for (let i = 0; i < trees.count; i++) {
    trees.setMatrixAt(i, matrix.setPosition(i === 900 ? -1000 : 0, 0, 0))
    trees.setColorAt(i, color.setScalar(i))
  }
  return trees
}

test('slow playback submits only in-frame instances, then restores full review on pause and recovery', () => {
  const ctx = fixture()
  const { renderer, clock } = ctx
  const trees = stand(ctx), moving = stand(ctx), partial = stand(ctx)
  moving.instanceMatrix.setUsage(DynamicDrawUsage)
  partial.instanceMatrix.addUpdateRange(16, 16)
  const draws = []
  renderer.render = () => {
    assert.equal(moving.count, 1000)
    assert.equal(partial.count, 1000)
    draws.push([trees.count, trees.instanceMatrix.array[12], trees.instanceColor.array[0]])
  }
  const stop = run(ctx, {}, assert.fail)
  for (let i = 0; i <= 5; i++) renderer.frame(i * 100)
  assert.deepEqual(draws[4], [1000, 0, 0])
  assert.deepEqual(draws[5], [1, -1000, 900])
  assert.equal(trees.count, 1000)
  assert.equal(trees.instanceColor.array[0], 0)
  trees.parent.position.x = 0
  renderer.frame(550)
  assert.deepEqual(draws[6], [999, 0, 0])
  clock.paused = true
  renderer.frame(600)
  renderer.frame(700)
  assert.equal(draws.length, 8)
  assert.deepEqual(draws[7], [1000, 0, 0])
  clock.paused = false
  for (let i = 1; i <= 120; i++) renderer.frame(700 + i * 16)
  assert.deepEqual(draws.at(-2), [999, 0, 0])
  assert.deepEqual(draws.at(-1), [1000, 0, 0])
  stop()
})

test('adaptive=0 leaves full batches alone, and a failed draw restores the source arrays', () => {
  for (const adaptive of [0, 1]) {
    const ctx = fixture()
    const trees = stand(ctx)
    const { renderer } = ctx
    const source = [trees.instanceMatrix.array, trees.instanceColor.array]
    let failed = false
    renderer.render = () => { if (trees.count < 1000) throw new Error('draw failed') }
    const stop = run(ctx, {}, error => {
      assert.equal(error.message, 'draw failed')
      failed = true
    }, new URLSearchParams(`adaptive=${adaptive}&fx=off`))
    for (let i = 0; i <= 5; i++) renderer.frame(i * 100)
    assert.equal(failed, !!adaptive)
    assert.equal(trees.count, 1000)
    assert.equal(trees.instanceMatrix.array, source[0])
    assert.equal(trees.instanceColor.array, source[1])
    stop()
  }
})

test('a failed update stops the loop before presenting an invalid frame', () => {
  const ctx = fixture()
  const error = new Error('update failed')
  const errors = []
  const stop = run(ctx, { update() { throw error } }, value => errors.push(value))
  ctx.renderer.frame(0)
  assert.deepEqual(errors, [error])
  assert.equal(ctx.renderer.frame, null)
  assert.equal(ctx.renderer.renders, 0)
  stop()
})

test('low quality and fx=off render straight to the canvas', () => {
  for (const query of ['quality=low', 'fx=off']) {
    const ctx = fixture()
    const stop = run(ctx, {}, assert.fail, new URLSearchParams(query))
    ctx.renderer.frame(0)
    assert.equal(ctx.renderer.renders, 1)
    stop()
  }
})

function finishFixture() {
  const ctx = fixture()
  const outputs = []
  Object.assign(ctx.renderer, {
    domElement: { width: 802, height: 605 },
    capabilities: { maxTextureSize: 4096 },
    info: { autoReset: true, calls: 0 },
    autoClear: true,
    state: { activeTexture(unit) { this.unit = unit } },
    getContext: () => ({ getError: () => 0, NO_ERROR: 0, TEXTURE0: 33984 }),
    copyFramebufferToTexture(texture) {
      assert.equal(this.state.unit, 33984)
      this.copy = texture
    },
    setRenderTarget(target) { this.target = target },
    render(object) {
      this.state.unit = 33985
      if (this.info.autoReset) this.info.calls = 0
      this.info.calls += object === ctx.scene ? 35 : 1
      outputs.push(this.target ? [this.target.width, this.target.height] : 'canvas')
    },
  })
  return { ctx, outputs }
}

test('finish counts the world, resizes quarter buffers and frees resources', () => {
  const { ctx, outputs } = finishFixture()
  const { renderer } = ctx
  let updates = 0
  ctx.clock.paused = true
  const stop = run(ctx, { update() { updates++ } }, assert.fail, new URLSearchParams())
  renderer.frame(0)
  renderer.frame(8)
  assert.equal(renderer.info.calls, 38)
  assert.equal(renderer.info.autoReset, true)
  assert.equal(renderer.autoClear, true)
  const firstCopy = renderer.copy
  ctx.clock.seek(5)
  renderer.frame(12)
  assert.equal(renderer.copy, firstCopy)
  let disposals = 0
  renderer.copy.addEventListener('dispose', () => disposals++)
  renderer.domElement.width = 640
  resize(ctx, 640, 605, 1)
  renderer.frame(16)
  assert.equal(renderer.copy.image.width, 640)
  assert.equal(renderer.info.calls, 38)
  assert.equal(updates, 4)
  assert.deepEqual(outputs, [
    'canvas', [201, 152], [201, 152], 'canvas',
    'canvas', [201, 152], [201, 152], 'canvas',
    'canvas', [160, 152], [160, 152], 'canvas',
  ])
  renderer.copy.addEventListener('dispose', () => disposals++)
  stop()
  assert.equal(disposals, 2)
})

test('a failed finish leaves the forward image intact and bypasses later passes', t => {
  const { ctx, outputs } = finishFixture()
  const { renderer } = ctx
  const warn = t.mock.method(console, 'warn', () => {})
  renderer.getContext = () => ({ getError: () => 1285, NO_ERROR: 0, TEXTURE0: 33984 })
  const stop = run(ctx, {}, assert.fail, new URLSearchParams())
  renderer.frame(0)
  renderer.frame(16)
  assert.equal(warn.mock.callCount(), 1)
  assert.equal(renderer.target, null)
  assert.equal(renderer.info.calls, 35)
  assert.equal(renderer.autoClear, true)
  assert.deepEqual(outputs, ['canvas', [201, 152], [201, 152], 'canvas'])
  stop()
})
