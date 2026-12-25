import assert from 'node:assert/strict'
import test from 'node:test'
import { Matrix4, PerspectiveCamera, Scene, Vector3 } from 'three'
import { createEmbankment } from '../embankment.ts'
import { followTrain } from '../director/tour.ts'
import { trainPose } from './route.ts'

test('station clears the westbound train and frames the clock from the follow camera', () => {
  const scene = new Scene()
  const bank = createEmbankment({ scene, seed: 1225 }, [])
  scene.updateMatrixWorld()
  const station = scene.getObjectByName('Northstar station')
  const clock = station.getObjectByName('Platform clock')
  const instance = new Matrix4(), vertex = new Vector3()
  let nearestZ = Infinity, meshes = 0
  station.traverse(mesh => {
    if (!mesh.isMesh) return
    meshes++
    if (!mesh.material.depthWrite) return
    const position = mesh.geometry.getAttribute('position')
    const count = mesh.isInstancedMesh ? mesh.count : 1
    instance.identity()
    for (let i = 0; i < count; i++) {
      if (mesh.isInstancedMesh) mesh.getMatrixAt(i, instance)
      for (let j = 0; j < position.count; j++) {
        vertex.fromBufferAttribute(position, j).applyMatrix4(instance).applyMatrix4(mesh.matrixWorld)
        nearestZ = Math.min(nearestZ, vertex.z)
      }
    }
  })
  assert.ok(meshes <= 12, `${meshes} station meshes`)
  const camera = new PerspectiveCamera(40, 16 / 9)
  for (let t = 172; t <= 190; t += 0.25) {
    const pose = trainPose(t)
    followTrain(camera, pose, t)
    camera.updateMatrixWorld()
    assert.ok(nearestZ - pose.position.z - 1.94 > 0.7, `platform clearance at ${t}s`)
    assert.ok(camera.position.z < nearestZ - 10)
    if (t < 179.5 || t > 184) continue
    const rim = [[0, 1.32], [0, -1.32], [-1.32, 0], [1.32, 0]].map(([x, y]) =>
      new Vector3(x, y, 0.3).applyMatrix4(clock.matrixWorld).project(camera))
    for (const point of rim) assert.ok(Math.max(Math.abs(point.x), Math.abs(point.y), Math.abs(point.z)) < 1)
    assert.ok((rim[0].y - rim[1].y) * 225 > 40, `dial below 40 px at 800x450, ${t}s`)
    assert.ok((rim[3].x - rim[2].x) * 400 > 30, `dial too oblique at ${t}s`)
  }
  bank.dispose()
  assert.equal(scene.children.length, 0)
})
