import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import test from 'node:test'
import { NoColorSpace, RepeatWrapping, SRGBColorSpace, Texture } from 'three'
import { loadSurfaces, surface } from '../materials.ts'

function fixture() {
  const textures = new Map(), disposed = new Map()
  const loader = {
    async loadAsync(url) {
      const map = new Texture()
      textures.set(url, map)
      map.addEventListener('dispose', () => disposed.set(map, (disposed.get(map) ?? 0) + 1))
      return map
    },
  }
  return { textures, disposed, loader }
}

test('surface maps are local, shared, colour-correct and released once', async () => {
  const { textures, disposed, loader } = fixture()
  const bank = loadSurfaces(false, loader)
  await bank.ready
  assert.equal(textures.size, 24)
  for (const url of textures.keys()) assert.ok(existsSync(new URL(url)), url)
  for (const name of ['iron', 'granite', 'stone', 'timber', 'tracks', 'powder', 'fleece', 'wool']) {
    const maps = surface(name)
    assert.equal(maps, surface(name))
    assert.equal(maps.color.colorSpace, SRGBColorSpace)
    assert.equal(maps.normal.colorSpace, NoColorSpace)
    assert.equal(maps.arm.colorSpace, NoColorSpace)
    for (const map of Object.values(maps)) assert.ok(map.wrapS === RepeatWrapping && map.wrapT === RepeatWrapping)
  }
  assert.equal(disposed.size, 0)
  bank.dispose()
  bank.dispose()
  assert.equal(disposed.size, textures.size)
  assert.ok([...disposed.values()].every(count => count === 1))
  assert.equal(surface('wool'), undefined)
})

test('reduced detail and headless geometry tests make no image requests', async () => {
  const { textures, loader } = fixture()
  for (const bank of [loadSurfaces(true, loader), loadSurfaces(false)]) {
    await bank.ready
    assert.equal(surface('granite'), undefined)
    bank.dispose()
  }
  assert.equal(textures.size, 0)
})

test('an incomplete set falls back independently without leaking its other channels', async () => {
  const { loader, disposed } = fixture()
  const bank = loadSurfaces(false, { loadAsync: url => url.includes('granite_wall-diff')
    ? Promise.reject(new Error('image unavailable')) : loader.loadAsync(url) })
  await bank.ready
  assert.ok(surface('tracks'))
  assert.equal(surface('granite'), undefined)
  assert.equal(disposed.size, 2)
  bank.dispose()
  assert.equal(disposed.size, 23)
})

test('a superseded scene cannot adopt a late image or clear its replacement', async () => {
  const { loader, disposed } = fixture()
  let resolve
  const delayed = new Promise(done => { resolve=done })
  const previous = loadSurfaces(false, { loadAsync: url => url.includes('iron') || url.includes('metal_plate_02-diff')
    ? delayed.then(() => loader.loadAsync(url)) : loader.loadAsync(url) })
  await new Promise(done => setImmediate(done))
  previous.dispose()
  await previous.ready
  assert.equal(disposed.size, 23)
  const other = loadSurfaces(false, fixture().loader)
  await other.ready
  const iron = surface('iron')
  resolve()
  await new Promise(done => setImmediate(done))
  previous.dispose()
  assert.equal(disposed.size, 24)
  assert.ok([...disposed.values()].every(count => count === 1))
  assert.ok(iron)
  assert.equal(surface('iron'), iron)
  other.dispose()
})
