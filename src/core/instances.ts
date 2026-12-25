import {
  DynamicDrawUsage, Frustum, InstancedBufferAttribute, InstancedMesh,
  Matrix4, MeshBasicMaterial, MeshLambertMaterial, Sphere,
} from 'three'
import type { Context } from './types'

type Batch = { prepare(view: Matrix4): void; restore(): void }

// A stand of firs can span the entire valley. The renderer rejects the stand
// as a unit, so even a narrow shot normally submits every tree in the stand.
function batch(mesh: InstancedMesh): Batch | undefined {
  const { geometry, material, instanceMatrix, instanceColor } = mesh
  if (!(material instanceof MeshLambertMaterial || material instanceof MeshBasicMaterial) ||
      material.transparent || !mesh.frustumCulled || instanceColor?.itemSize !== 3 || mesh.morphTexture ||
      instanceMatrix.usage === DynamicDrawUsage || instanceColor.usage === DynamicDrawUsage ||
      mesh.count * (geometry.index?.count ?? geometry.attributes.position?.count ?? 0) < 30_000 ||
      Object.values(geometry.attributes).some(a => a instanceof InstancedBufferAttribute)) return

  const matrices = instanceMatrix.array, colors = instanceColor.array
  if (!(matrices instanceof Float32Array && colors instanceof Float32Array)) return
  const packed = new Float32Array(matrices.length), tints = new Float32Array(colors.length)
  if (!geometry.boundingSphere) geometry.computeBoundingSphere()
  const bounds = geometry.boundingSphere!
  // Do not let the renderer cache a partial batch as the full bounding sphere.
  if (!mesh.boundingSphere) mesh.computeBoundingSphere()
  const clip = new Matrix4(), matrix = new Matrix4(), frustum = new Frustum(), sphere = new Sphere()
  let count = 0
  return {
    prepare(view: Matrix4) {
      // Leave replaced buffers and partial uploads to their animation owner.
      if (!mesh.visible || mesh.geometry !== geometry || mesh.material !== material ||
          mesh.instanceMatrix !== instanceMatrix || mesh.instanceColor !== instanceColor ||
          instanceMatrix.array !== matrices || instanceColor.array !== colors ||
          instanceMatrix.updateRanges.length || instanceColor.updateRanges.length) return
      frustum.setFromProjectionMatrix(clip.multiplyMatrices(view, mesh.matrixWorld))
      count = mesh.count
      let kept = 0
      for (let i = 0; i < count; i++) {
        mesh.getMatrixAt(i, matrix)
        sphere.center.copy(bounds.center).applyMatrix4(matrix)
        const e = matrix.elements
        // Frobenius norm bounds the stretch even under shear.
        sphere.radius = bounds.radius * Math.sqrt(
          e[0]**2 + e[1]**2 + e[2]**2 + e[4]**2 + e[5]**2 + e[6]**2 + e[8]**2 + e[9]**2 + e[10]**2)
        if (!frustum.intersectsSphere(sphere)) continue
        for (let j = 0; j < 16; j++) packed[kept * 16 + j] = matrices[i * 16 + j]
        for (let j = 0; j < 3; j++) tints[kept * 3 + j] = colors[i * 3 + j]
        kept++
      }
      if (kept === count) return
      mesh.count = kept
      instanceMatrix.array = packed
      instanceColor.array = tints
      instanceMatrix.needsUpdate = instanceColor.needsUpdate = true
    },
    restore() {
      if (instanceMatrix.array !== packed) return
      mesh.count = count
      instanceMatrix.array = matrices
      instanceColor.array = colors
      instanceMatrix.needsUpdate = instanceColor.needsUpdate = true
    },
  }
}

export function createCulledDraw({ scene, camera, renderer }: Context) {
  const view = new Matrix4()
  const batches: Batch[] = []
  scene.traverse(object => {
    if (object instanceof InstancedMesh) {
      const entry = batch(object)
      if (entry) batches.push(entry)
    }
  })
  return () => {
    view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
    scene.updateMatrixWorld()
    try {
      for (const entry of batches) entry.prepare(view)
      renderer.render(scene, camera)
    } finally {
      for (const entry of batches) entry.restore()
    }
  }
}
