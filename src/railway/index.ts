import * as THREE from 'three'
import type { Context, Part } from '../core/types'
import { surface } from '../materials.ts'
import { buildEffects } from './effects.ts'
import { buildTrain } from './train.ts'
import { buildRailway } from './viaduct.ts'

export { trainPose, sampleTrack, routeLength, bridgeCross, bridgeStation } from './route.ts'

// The train, bridge geometry, exhaust and reduced-mode textures are original.
// The high-detail stone scans come from the shared Poly Haven CC0 library.
export function createRailway(ctx: Context): Part {
  const root = new THREE.Group()
  root.name = 'Railway'
  buildRailway(root, ctx.seed, { walls: surface('stone'), lining: surface('granite') })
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
          if (object.material.map && !object.material.userData.sharedMaps) resources.add(object.material.map)
        }
      })
      for (const resource of resources) resource.dispose()
    },
  }
}
