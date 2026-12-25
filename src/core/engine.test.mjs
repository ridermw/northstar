import assert from 'node:assert/strict'
import test from 'node:test'
import { Group, Vector3 } from 'three'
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
  assert.equal(renderer.renders, frames.length)
  stop()
  assert.equal(scene.children.length, 0)
  assert.equal(renderer.frame, null)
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
