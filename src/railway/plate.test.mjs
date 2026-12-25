import assert from 'node:assert/strict'
import test from 'node:test'
import { PerspectiveCamera, Scene, Texture } from 'three'
import { loadSurfaces, surface } from '../materials.ts'
import { createRailway } from './index.ts'

test('the boiler and tender borrow iron at sheet scale without changing or disposing the shared maps', async () => {
  const bank = loadSurfaces(false, { loadAsync: async () => new Texture() })
  await bank.ready
  const disposal = []
  const maps = ['iron', 'granite', 'stone'].flatMap(key => Object.values(surface(key)))
  for (const map of maps) map.addEventListener('dispose', () => disposal.push(map.uuid))
  const scene = new Scene()
  const railway = createRailway({ scene, camera: new PerspectiveCamera(), seed: 1225, clock: { time: 0 } })
  for (const name of ['Locomotive', 'Tender']) {
    const mesh = scene.getObjectByName(`${name} platework`)
    assert.equal(mesh.parent.name, name)
    assert.equal(mesh.material.map, surface('iron').color)
    assert.equal(mesh.material.normalMap, surface('iron').normal)
    assert.equal(mesh.material.roughnessMap, surface('iron').arm)
    const { position, uv } = mesh.geometry.attributes
    assert.equal(position.count, uv.count)
    assert.ok(uv.array.every(Number.isFinite))
    const extent = Math.max(...uv.array)
    assert.ok(Math.abs(extent - (name === 'Tender' ? 7.66 : 10.42) / 2) < 1e-5)
  }
  for (let i = 1; i <= 5; i++) assert.ok(scene.getObjectByName(`Coach ${i}`))
  railway.dispose()
  assert.equal(disposal.length, 0)
  for (const map of maps) assert.deepEqual(map.repeat.toArray(), [1, 1])
  bank.dispose()
  assert.equal(disposal.length, maps.length)
})
