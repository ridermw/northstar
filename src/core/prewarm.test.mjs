import assert from 'node:assert/strict'
import test from 'node:test'
import { Texture } from 'three'
import { loadSurfaces, surface } from '../materials.ts'
import { createContext, run } from './engine.ts'
import { createSurfacePrewarm } from './prewarm.ts'

async function fixture(t, missing = '') {
  const bank = loadSurfaces(false, { async loadAsync(url) {
    if (missing && url.includes(missing)) throw new Error('missing map')
    return new Texture()
  } })
  await bank.ready
  t.after(() => bank.dispose())
  const page = new EventTarget()
  const renderer = {
    domElement: { ownerDocument: page },
    properties: new WeakSet(),
    draws: 0, uploads: [], lost: false,
    setAnimationLoop(fn) { this.frame = fn },
    getContext() { return { isContextLost: () => this.lost } },
    initTexture(texture) { this.uploads.push(texture); this.properties.add(texture) },
    render() { this.draws++ },
  }
  const ctx = createContext(renderer, new URLSearchParams('paused=1&t=174'))
  return { ctx, renderer, page }
}

test('idle frames warm the bridge before fabrics without advancing or redrawing', async t => {
  const { ctx, renderer, page } = await fixture(t)
  const expected = ['stone', 'granite', 'fleece', 'wool'].flatMap(name => {
    const set = surface(name)
    return [set.arm, set.normal, set.color]
  })
  const stop = run(ctx, {}, assert.fail)
  renderer.frame(0)
  assert.equal(renderer.draws, 1)
  assert.deepEqual(renderer.uploads, [])
  page.hidden = true
  for (let i = 1; i <= 20; i++) renderer.frame(i * 16)
  assert.deepEqual(renderer.uploads, [])
  page.hidden = false
  for (let i = 1; i <= 30; i++) {
    renderer.frame((20 + i) * 16)
    assert.deepEqual(renderer.uploads, expected.slice(0, Math.floor(i / 2)))
  }
  assert.equal(renderer.draws, 1)
  assert.equal(ctx.clock.time, 174)
  stop()
})

test('skip maps already submitted by a draw and defer work during context loss', async t => {
  const { renderer } = await fixture(t, 'knitted_fleece')
  const step = createSurfacePrewarm(renderer)
  renderer.lost = true
  for (let i = 0; i < 8; i++) assert.equal(step(), false)
  assert.deepEqual(renderer.uploads, [])
  renderer.lost = false
  for (const texture of Object.values(surface('stone'))) renderer.properties.add(texture)
  assert.equal(step(), false)
  assert.deepEqual(renderer.uploads, [surface('granite').arm])
  renderer.properties.add(surface('granite').normal)
  step()
  assert.equal(step(), true)
  assert.deepEqual(renderer.uploads, [surface('granite').arm, surface('granite').color])
})

test('missing sets, low detail and teardown do not initiate extra uploads', async t => {
  const { ctx, renderer } = await fixture(t, 'stone_brick_wall_001-diff')
  const low = run(ctx, {}, assert.fail, new URLSearchParams('quality=low'))
  for (let i = 0; i < 20; i++) renderer.frame(i * 16)
  low()
  assert.deepEqual(renderer.uploads, [])
  const stop = run(ctx, {}, assert.fail)
  for (let i = 0; i < 3; i++) renderer.frame(i * 16)
  assert.deepEqual(renderer.uploads, [surface('granite').arm])
  stop()
  assert.equal(renderer.frame, null)
})

test('queues stay with their renderer and never adopt a replacement bank', async t => {
  const first = await fixture(t, 'granite_wall')
  const stone = surface('stone')
  const step = createSurfacePrewarm(first.renderer)
  const second = await fixture(t, 'stone_brick_wall')
  const granite = surface('granite')
  const replacement = createSurfacePrewarm(second.renderer)
  for (let i = 0; i < 7; i++) { step(); replacement() }
  assert.deepEqual(first.renderer.uploads, [stone.arm, stone.normal, stone.color])
  assert.deepEqual(second.renderer.uploads, [granite.arm, granite.normal, granite.color])
  const empty = await fixture(t, '.webp')
  assert.equal(createSurfacePrewarm(empty.renderer), undefined)
})

test('a partial fabric bank never warms the unused partner', async t => {
  for (const missing of ['knitted_fleece-arm', 'wool_boucle-diff']) {
    const { renderer } = await fixture(t, missing)
    const step = createSurfacePrewarm(renderer)
    for (let i = 0; i < 12; i++) assert.equal(step(), false)
    assert.equal(step(), true)
    assert.equal(renderer.uploads.length, 6)
    assert.equal(renderer.uploads.at(-1), surface('granite').color)
  }
})

test('speculative failure retires the queue, not the playback loop', async t => {
  const { ctx, renderer } = await fixture(t)
  const warn = t.mock.method(console, 'warn', () => {})
  renderer.initTexture = () => { throw new Error('upload failed') }
  ctx.clock.paused = false
  const stop = run(ctx, {}, assert.fail)
  for (let i = 0; i < 20; i++) renderer.frame(i * 16)
  assert.equal(warn.mock.callCount(), 1)
  assert.equal(renderer.draws, 20)
  stop()
})
