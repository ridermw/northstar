import * as THREE from 'three'
import type { Context, Part } from '../core/types'
import { buildEffects } from './effects.ts'
import { buildTrain } from './train.ts'
import { buildRailway } from './viaduct.ts'

export { trainPose, sampleTrack, routeLength } from './route.ts'

// All models, masonry and exhaust textures are original procedural artwork
// generated here for Northstar. No external asset files or licenses are used.
export function createRailway(ctx: Context): Part {
  const root = new THREE.Group()
  root.name = 'Railway'
  buildRailway(root, ctx.seed)
  const train = buildTrain(root, ctx.seed)
  const exhaust = buildEffects(root, train.engine, ctx.camera, ctx.seed)
  ctx.scene.add(root)
  function update(t: number) {
    train.update(t)
    exhaust(t)
  }
  update(ctx.clock.time)
  return {
    update,
    dispose() {
      ctx.scene.remove(root)
      const resources = new Set<{ dispose(): void }>()
      root.traverse(object => {
        if (object instanceof THREE.InstancedMesh) resources.add(object)
        if (object instanceof THREE.Mesh) resources.add(object.geometry)
        if (object instanceof THREE.Mesh || object instanceof THREE.Sprite) {
          resources.add(object.material)
          if (object.material.map) resources.add(object.material.map)
        }
      })
      for (const resource of resources) resource.dispose()
    },
  }
}
